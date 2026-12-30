/**
 * The coaching engine: pure functions over the knowledge base.
 *
 * It makes the decisions a coach makes - split, exercise selection, sets, reps, rest, effort,
 * deload timing, calorie and macro targets - and returns the reason for each one. No coaching
 * sentence lives in the code; every explanation is produced from the knowledge data.
 */
import {
  EXERCISES, getExercise, injuryMap, loadInputFrom, weeksTraining, ownedEquipment,
  type Profile, type RegionId,
} from "@/lib/taz/data"
import { planRepRange } from "@/lib/taz/load"
import {
  EFFORT_BASE, EFFORT_FIRST_EXPOSURE_DELTA, EFFORT_LATE_POSITION_AFTER,
  EFFORT_LATE_POSITION_DELTA, EFFORT_MAX, EFFORT_MIN, EFFORT_ROLE_DELTA, FINISHER_POOL,
  HOLD_BY_MOVEMENT, HOLD_SECONDS, MAX_MOVEMENTS, NOT_PRESCRIBABLE, PATTERNS, ROLE_SETS, SET_RANGE,
  type Pattern,
} from "./plan-tables"
import type { Lang } from "@/lib/taz/i18n"
import type { EquipmentId } from "@/lib/taz/equipment"
import { equipmentNeedsFor } from "@/lib/taz/exercise-equipment"
import {
  DEFAULT_KNOWLEDGE, type CoachKnowledge, type ExerciseRole, type JointLoad,
  type KnowledgeExercise, type RolePrescription, type VolumeLandmark,
} from "./knowledge"
import type { Exercise, Goal, Level, PlanAnswers } from "@/lib/taz/data"
import { LAYER_REGION, type MuscleLayer } from "@/lib/taz/muscles"
import { leadingLayers, plannedLayerSets } from "@/lib/taz/segmental"

export const DEFAULT_ANSWERS: PlanAnswers = {
  goal: "general",
  daysPerWeek: 3,
  sessionMinutes: 45,
  experience: "beginner",
  sleepHours: 7,
  activity: "moderate",
  diet: "none",
}

export interface ProgramExercise {
  id: string
  sets: number
  reps: number
  unit: "reps" | "seconds"
  restSec: number
  rpe: number
}

export interface ProgramDay {
  index: number
  /** 0 = Sunday … 6 = Saturday: which calendar day this session sits on */
  weekday: number
  label: string
  focus: RegionId[]
  /** the main work: primary lifts, accessories and core */
  exercises: ProgramExercise[]
  /** conditioning, always last and never counted as a main lift */
  finishers: ProgramExercise[]
}

export interface NutritionPlan {
  kcal: number
  /** the protein sources the interview's diet answer selects. It changes these and never the
   *  numbers, which is exactly what the question promises. */
  proteinSources: Record<Lang, string>
  proteinG: number
  fatG: number
  carbsG: number
  maintenanceKcal: number
  ratePerWeekKg: number
}

export interface Reason {
  /** stable id so the UI can translate the heading, with the engine's numbers inside */
  key: string
  text: Record<Lang, string>
}

export interface Program {
  knowledgeVersion: number
  /** 1-based week since the profile was created */
  weekIndex: number
  deload: boolean
  answers: PlanAnswers
  days: ProgramDay[]
  /** 7 entries, sessions placed on the chosen days */
  week: Array<{ rest: boolean; ids: string[] }>
  nutrition: NutritionPlan
  reasons: Reason[]
  weeklySets: Record<string, number>
  deloadEveryWeeks: number
}

const FOCUS: Record<string, RegionId[]> = {
  full: ["chest", "back", "quads", "core", "neck_shoulders", "glutes", "hamstrings", "calves"],
  upper: ["chest", "back", "neck_shoulders", "arms"],
  lower: ["quads", "hamstrings", "glutes", "calves", "core"],
  push: ["chest", "neck_shoulders", "arms"],
  pull: ["back", "arms"],
  legs: ["quads", "hamstrings", "glutes", "calves"],
}

/** Which weekdays carry sessions, for each weekly frequency. */
const WEEK_LAYOUT: Record<number, number[]> = {
  2: [1, 4],
  3: [0, 2, 4],
  4: [0, 1, 3, 4],
  5: [0, 1, 2, 4, 5],
  6: [0, 1, 2, 3, 4, 5],
}

const LEVEL_RANK: Record<Level, number> = { beginner: 0, intermediate: 1, advanced: 2 }
const EXERCISE_LEVEL: Record<string, Level> = EXERCISES.reduce((m, e) => {
  m[e.id] = e.difficulty
  return m
}, {} as Record<string, Level>)

/**
 * What this profile owns, from the items it ticked. A gym mode is not evidence: the app used to
 * grant machine, bench, barbell, dumbbell and pull-up bar to every gym user, which is how a plan
 * came to prescribe a leg press in a gym that has none.
 */
function equipmentItems(p: Profile): Set<EquipmentId> {
  return new Set<EquipmentId>(["bodyweight", ...ownedEquipment(p)])
}

function blockedLoads(p: Profile, k: CoachKnowledge): Set<JointLoad> {
  const injuries = injuryMap(p)
  const blocked = new Set<JointLoad>()
  for (const rule of k.contraindications) {
    for (const region of rule.regions) {
      if (injuries.has(region)) blocked.add(rule.jointLoad)
    }
  }
  return blocked
}

function usable(e: KnowledgeExercise, p: Profile, k: CoachKnowledge, items: Set<EquipmentId>, blocked: Set<JointLoad>): boolean {
  if (!equipmentNeedsFor(e.id).every((n) => n === "bodyweight" || items.has(n))) return false
  if ((LEVEL_RANK[EXERCISE_LEVEL[e.id] ?? "beginner"] ?? 0) > (LEVEL_RANK[p.level] ?? 0)) return false
  if (e.jointLoad.some((l) => blocked.has(l))) return false
  return Boolean(getExercise(e.id))
}

/**
 * Every exercise this profile can actually do, as the plan would pick them. The load tool
 * uses this so it never offers a weight for a bar the user does not own, or for a movement
 * an injury has ruled out.
 */
export function exercisesForProfile(p: Profile, k: CoachKnowledge): Exercise[] {
  const items = equipmentItems(p)
  const blocked = blockedLoads(p, k)
  const out: Exercise[] = []
  for (const e of k.exercises) {
    if (!usable(e, p, k, items, blocked)) continue
    const ex = getExercise(e.id)
    if (ex) out.push(ex)
  }
  return out
}

/**
 * The effort a movement is prescribed at. The level sets the base; the role moves it (the day's
 * primary movement is the hardest prescribed effort), a movement the person has not done before
 * sits lower because nobody knows their effort on an unfamiliar lift, and later movements in the
 * session sit lower again. It answers "why 6 and not 7" for a named movement in a named position.
 */
export function effortFor(
  level: Level,
  role: ExerciseRole,
  position: number,
  firstExposure: boolean,
): number {
  // "The primary movement of the day" is one movement, not every movement the catalogue calls
  // primary: the first one carries the top effort and the rest sit below it.
  const effective: ExerciseRole = role === "primary" && position > 0 ? "accessory" : role
  let v = (EFFORT_BASE[level] ?? EFFORT_BASE.beginner) + (EFFORT_ROLE_DELTA[effective] ?? 0)
  if (firstExposure) v += EFFORT_FIRST_EXPOSURE_DELTA
  // Position inside the session matters on its own: the same accessory is a harder ask as the
  // second movement than as the fourth, so each step after the first costs half a point, up to
  // the table's own late-position floor.
  if (position > 0) v -= 0.5 * Math.min(position, 2)
  if (position > EFFORT_LATE_POSITION_AFTER) v += EFFORT_LATE_POSITION_DELTA
  return Math.max(EFFORT_MIN, Math.min(EFFORT_MAX, Math.round(v * 2) / 2))
}

/** Sets for a role, inside the guideline range for the level. */
export function setsFor(level: Level, role: ExerciseRole, landmarkMax: number): number {
  const [lo, hi] = SET_RANGE[level] ?? SET_RANGE.beginner
  const want = Math.round(landmarkMax * (ROLE_SETS[role] ?? 0.75))
  return Math.max(lo, Math.min(hi, want))
}

/**
 * The exercises this profile can actually do. When an injury or missing equipment rules one
 * out, its declared alternatives are tried in order, which is how a knee problem turns a squat
 * into a leg extension instead of silently dropping the pattern.
 */
function available(k: CoachKnowledge, p: Profile, role?: ExerciseRole): KnowledgeExercise[] {
  const items = equipmentItems(p)
  const blocked = blockedLoads(p, k)
  const out: KnowledgeExercise[] = []
  const seen = new Set<string>()
  const push = (e: KnowledgeExercise) => {
    if (seen.has(e.id)) return
    if (role && e.role !== role) return
    seen.add(e.id)
    out.push(e)
  }
  for (const e of k.exercises) {
    if (usable(e, p, k, items, blocked)) { push(e); continue }
    // A substitute may sit at a different role - an incline push-up is the honest stand-in for a
    // push-up even though it is prescribed as an accessory - but conditioning never stands in for
    // a lift: it is a finisher and is chosen separately.
    for (const altId of e.alternatives) {
      const alt = k.exercises.find((x) => x.id === altId)
      if (alt && alt.role !== "conditioning" && usable(alt, p, k, items, blocked)) { push(alt); break }
    }
  }
  return out
}

function sessionsFor(answers: PlanAnswers): number {
  const template = DEFAULT_KNOWLEDGE.templates.find((t) => t.daysPerWeek === answers.daysPerWeek)
  const base = template?.daysPerWeek ?? 3
  // Under seven hours of sleep, one hard session comes off rather than piling volume on a body
  // that is not recovering.
  return answers.sleepHours < 7 ? Math.max(2, base - 1) : base
}

/**
 * Movements per session. The old ladder was 2 to 5, which on a three-day beginner plan gave direct
 * work to five of the 22 layers and left the major groups below the level band: the volume was
 * spread over too few muscles rather than being too small. The target is one movement per major
 * pattern, 2 to 3 sets each, which is 6 to 8 movements and 18 to 24 sets a session - inside the
 * per-exercise cap the plan already enforces.
 */
function exercisesPerSession(minutes: number): number {
  if (minutes <= 30) return 6
  if (minutes <= 45) return 6
  if (minutes <= 60) return 7
  return 8
}

function pickForDay(
  focus: RegionId[],
  pool: KnowledgeExercise[],
  count: number,
  usage: Map<string, number>,
  level: Level,
): KnowledgeExercise[] {
  // Picked greedily, one movement at a time, because the day's own picks change what the next
  // pick is worth: after a squat, another squat-pattern movement is worth less than a hinge.
  // Reuse across the week is allowed (a heavily injured gym user may have four usable
  // movements), but it costs, so the week does not repeat the same session four times.
  const out: KnowledgeExercise[] = []
  const taken = new Set<string>()
  const pickedToday = new Map<RegionId, number>()
  const caps = MAX_MOVEMENTS[level] ?? MAX_MOVEMENTS.beginner
  const byPattern = new Map<Pattern, number>()
  const patternOf = (e: KnowledgeExercise): Pattern | undefined => PATTERNS[e.id]
  const allowed = (e: KnowledgeExercise): boolean => {
    const p = patternOf(e)
    if (!p) return true
    return (byPattern.get(p) ?? 0) < (caps[p] ?? 99)
  }

  const scoreOf = (e: KnowledgeExercise): number => {
    const primaryHit = focus.includes(e.primary) ? 2 : 0
    const secondaryHits = e.secondary.filter((r) => focus.includes(r)).length
    const relevance = primaryHit + secondaryHits
    // A compound only gets its bonus once the movement is relevant to the day at all;
    // otherwise every compound in the catalogue would qualify for every day.
    if (relevance === 0) return 0
    const used = usage.get(e.id) ?? 0
    const sameMuscle = pickedToday.get(e.primary) ?? 0
    return relevance + (e.compound ? 1 : 0) - used * 1.5 - sameMuscle * 2
  }

  while (out.length < count) {
    let best: KnowledgeExercise | null = null
    let bestScore = 0
    for (const e of pool) {
      if (taken.has(e.id)) continue
      if (!allowed(e)) continue
      const score = scoreOf(e)
      if (score <= 0) continue
      const better = score > bestScore
        || (score === bestScore && best !== null && (usage.get(e.id) ?? 0) < (usage.get(best.id) ?? 0))
      if (!best || better) { best = e; bestScore = score }
    }
    if (!best) break
    out.push(best)
    taken.add(best.id)
    pickedToday.set(best.primary, (pickedToday.get(best.primary) ?? 0) + 1)
    const bp = patternOf(best)
    if (bp) byPattern.set(bp, (byPattern.get(bp) ?? 0) + 1)
  }

  // The balance rule, enforced on the session rather than checked afterwards: pulling must at
  // least match pressing. If the greedy pass left more presses than pulls, the last press is
  // swapped for the best available pull; if there is no pull left, the press is dropped, because
  // a push-only session is worse than a short one.
  const countOf = (p: Pattern) => out.filter((e) => patternOf(e) === p).length
  let guard = 0
  while (countOf("press") > countOf("pull") && guard++ < 6) {
    const lastPress = [...out].reverse().find((e) => patternOf(e) === "press")
    if (!lastPress) break
    const replacement = pool
      .filter((e) => patternOf(e) === "pull" && !taken.has(e.id))
      .sort((x, y) => (usage.get(x.id) ?? 0) - (usage.get(y.id) ?? 0))[0]
    if (replacement) {
      const at = out.indexOf(lastPress)
      out[at] = replacement
      taken.delete(lastPress.id)
      taken.add(replacement.id)
    } else {
      out.splice(out.indexOf(lastPress), 1)
      taken.delete(lastPress.id)
    }
  }

  // A day is allowed to be short when the focus genuinely has little left. Only an empty
  // session falls back to the whole pool.
  if (out.length === 0) {
    for (const e of pool) {
      if (out.length >= count) break
      out.push(e)
    }
  }
  return out
}

/**
 * How one exercise is prescribed. This is per exercise and per role, not one number per day:
 * a primary lift gets the goal's rep range and the most sets, an accessory gets more reps and
 * fewer sets at a lower effort, a hold is timed, and conditioning is short and easy.
 */
function prescribe(
  ke: KnowledgeExercise,
  ex: Exercise,
  role: ExerciseRole,
  answers: PlanAnswers,
  landmark: { maxSetsPerSession: number },
  knowledge: CoachKnowledge,
  goalRpe: number,
  repRange: [number, number],
  position = 0,
): ProgramExercise {
  const rx: RolePrescription = knowledge.prescription[role]
  // The load module owns the range (see planRepRange): the level decides it, the goal only
  // narrows it where the level can carry the narrower range.
  const [repMin, repMax] = repRange
  const timed = rx.timed || ex.unit === "seconds"
  const sets = Math.max(2, Math.round(landmark.maxSetsPerSession * rx.setFactor))
  // The module owns the range, so the role cannot extend it: the role chooses a position INSIDE
  // the range (the day's primary movement at the bottom of it, everything else at the top),
  // which is why an accessory is 12 and not 16. Isometrics are not rep-counted at all; they take
  // their duration from the hold table.
  const reps = timed
    ? (HOLD_BY_MOVEMENT[ke.id] ?? HOLD_SECONDS[role] ?? (ex.unit === "seconds" ? ex.defaultReps : 30))
    : (role === "primary" && position === 0 ? repMin : repMax)
  const baseRest = knowledge.progression.restSeconds[answers.goal]
  const restSec = role === "primary" ? baseRest
    : role === "accessory" ? Math.round(baseRest * 0.75)
    : role === "core" ? 60
    : 45
  const rpe = Math.max(5, Math.round((goalRpe - rx.rpeOffset) * 2) / 2)
  return {
    id: ke.id,
    sets,
    reps: timed ? reps : Math.max(repMin, reps),
    unit: timed ? "seconds" : "reps",
    restSec,
    rpe,
  }
}

/** The groups the knowledge names a band for: the ones that carry the compound lifts. */
const MAJOR_GROUPS: RegionId[] = ["quads", "glutes", "back", "chest"]

/**
 * A group is the figure's own region for a muscle layer, which is the unit the level band is
 * named for: back is lats, rhomboids and lower-back together, neck and shoulders is five layers.
 */
function groupOf(layer: MuscleLayer): string {
  return LAYER_REGION[layer] ?? layer
}

/** True when the movement leads with a layer that belongs to a group the band names. */
function leadsMajorGroup(ke: KnowledgeExercise): boolean {
  const ex = getExercise(ke.id)
  if (!ex) return false
  return leadingLayers(ex).some((layer) => MAJOR_GROUPS.includes(groupOf(layer) as RegionId))
}

/** A day's pressing and pulling sets, by the same pattern map the selection uses. */
function pressPull(day: ProgramDay): { press: number; pull: number } {
  let press = 0
  let pull = 0
  for (const rx of day.exercises) {
    const pattern = PATTERNS[rx.id]
    if (pattern === "press") press += rx.sets
    else if (pattern === "pull") pull += rx.sets
  }
  return { press, pull }
}

/**
 * The level band is a GROUP band, and nothing enforced it: sets were only ever assigned per
 * movement and never added up per group, so the beginner three-day plan carried 11 direct sets on
 * the quads and 15 on the back against a major-group band top of 9.
 *
 * The repair runs on the week once it is built, in two steps that keep its total: sets come off
 * the groups above the band top, taking from the movement carrying the most sets there, and go
 * back to the groups still under their floor. So capping a group cannot make the week thinner than
 * the band asks for. A set that cannot be placed - every group already at its floor, no movement
 * with room, or the only candidate would turn a balanced session into a pressing one - stays off,
 * and the counts are returned so the caller can see what the band cost.
 */
function capGroupVolume(days: ProgramDay[], landmark: VolumeLandmark): { taken: number; returned: number } {
  const cap = landmark.majorGroupSets[1]
  const [minSets, maxSets] = SET_RANGE[landmark.level] ?? SET_RANGE.beginner
  const floorOf = (group: string): number =>
    MAJOR_GROUPS.includes(group as RegionId) ? landmark.majorGroupSets[0] : landmark.setsPerWeek[0]
  const groupsOf = (rx: ProgramExercise): string[] => {
    const ex = getExercise(rx.id)
    return ex ? [...new Set(leadingLayers(ex).map(groupOf))] : []
  }
  const totals = (): Map<string, number> => {
    const byGroup = new Map<string, number>()
    for (const [layer, n] of plannedLayerSets({ days })) {
      const group = groupOf(layer)
      byGroup.set(group, (byGroup.get(group) ?? 0) + n)
    }
    return byGroup
  }
  const everyMovement = (): ProgramExercise[] => days.flatMap((day) => day.exercises)

  // 1. off the groups above the band top. A beginner may take a movement to one set, which is the
  //    untrained end of the cited per-exercise range (2-4 for everyone above that); below it the
  //    only way off the band would be to drop a movement, which the week does not do here.
  // A beginner may take a movement to one set - the untrained end of the cited 2-4 range - because
  // otherwise a 3-set movement blocked by the balance rule hides a 2-set one that is not.
  const hardFloor = landmark.level === "beginner" ? 1 : minSets
  const stuck = new Set<string>()
  let taken = 0
  for (let guard = 0; guard < 200; guard++) {
    const byGroup = totals()
    let worst: string | null = null
    for (const group of MAJOR_GROUPS) {
      const n = byGroup.get(group) ?? 0
      if (stuck.has(group)) continue
      if (n > cap && (worst === null || n > (byGroup.get(worst) ?? 0))) worst = group
    }
    if (worst === null) break
    const donor = everyMovement()
      .filter((rx) => rx.sets > hardFloor && groupsOf(rx).includes(worst as string))
      // Pulling at least matches pressing is the session's own rule, so a set never comes off a
      // pull that would leave the day pressing more than it pulls. When that blocks the group, the
      // next-largest movement there is tried, and the group is only marked stuck when none is left.
      .filter((rx) => {
        if (PATTERNS[rx.id] !== "pull") return true
        const day = days.find((d) => d.exercises.includes(rx))
        if (!day) return true
        const { press, pull } = pressPull(day)
        return pull - 1 >= press
      })
      // On a tie the set comes off a movement that is not a pull, so the pull that carries the
      // group's own pattern keeps its sets and the accessory gives the last one up.
      .sort((x, y) => y.sets - x.sets || (PATTERNS[x.id] === "pull" ? 1 : 0) - (PATTERNS[y.id] === "pull" ? 1 : 0))[0]
    if (!donor) { stuck.add(worst); continue }
    donor.sets -= 1
    taken++
  }

  // 2. back to the groups still under their floor, never past a ceiling
  let returned = 0
  for (let i = 0; i < taken; i++) {
    const byGroup = totals()
    let neediest: string | null = null
    for (const [group, n] of byGroup) {
      const deficit = floorOf(group) - n
      if (deficit > 0 && (neediest === null || deficit > floorOf(neediest) - (byGroup.get(neediest) ?? 0))) {
        neediest = group
      }
    }
    if (neediest === null) break
    const receiver = everyMovement()
      .filter((rx) => rx.sets < maxSets && groupsOf(rx).includes(neediest as string))
      .filter((rx) => groupsOf(rx).every((group) => (byGroup.get(group) ?? 0) < cap))
      .filter((rx) => {
        if (PATTERNS[rx.id] !== "press") return true
        const day = days.find((d) => d.exercises.includes(rx))
        if (!day) return true
        const { press, pull } = pressPull(day)
        return pull >= press + 1
      })
      .sort((x, y) => x.sets - y.sets)[0]
    if (!receiver) continue
    receiver.sets += 1
    returned++
  }
  return { taken, returned }
}

export function buildProgram(
  answers: PlanAnswers,
  profile: Profile,
  knowledge: CoachKnowledge = DEFAULT_KNOWLEDGE,
): Program {
  const a: PlanAnswers = { ...DEFAULT_ANSWERS, ...answers, experience: profile.level, goal: profile.goal }
  const landmark = knowledge.volume.find((v) => v.level === a.experience) ?? knowledge.volume[0]
  const sessions = Math.min(sessionsFor(a), Math.max(2, a.daysPerWeek))
  const template = knowledge.templates.find((t) => t.daysPerWeek === sessions)
    ?? knowledge.templates.find((t) => t.daysPerWeek === 3)
    ?? knowledge.templates[0]
  // Conditioning is a finisher, never a main lift: it is chosen separately below.
  const pool = available(knowledge, profile).filter((e) => e.role !== "conditioning")
  const perSession = Math.min(exercisesPerSession(a.sessionMinutes), Math.max(pool.length, 1))
  const repRange = planRepRange(loadInputFrom(profile, weeksTraining(profile)), a.goal)
  const [repMin, repMax] = repRange
  const rest = knowledge.progression.restSeconds[a.goal]
  let rpe = knowledge.progression.rpe[a.experience]
  if (a.sleepHours < 7) rpe = Math.max(5, rpe - 0.5)

  const setsPerExercise = Math.min(
    landmark.maxSetsPerSession,
    Math.max(2, Math.round(landmark.setsPerWeek[1] / Math.max(1, Math.round(sessions * 0.6)))),
  )

  const conditioningPool = available(knowledge, profile, "conditioning")
  const weekIndex = Math.max(1, Math.floor((Date.now() - (profile.createdAt || Date.now())) / (7 * 86400000)) + 1)
  const deload = weekIndex % knowledge.progression.deloadEveryWeeks === 0
  const deloadFactor = deload ? knowledge.progression.deloadSetFactor : 1

  const days: ProgramDay[] = []
  const usage = new Map<string, number>()
  const conditioningUsage = new Map<string, number>()
  for (let i = 0; i < sessions; i++) {
    const label = template?.split[i] ?? "full"
    const focus = FOCUS[label] ?? FOCUS.full
    const picks = pickForDay(focus, pool, perSession, usage, a.experience)
    for (const p of picks) usage.set(p.id, (usage.get(p.id) ?? 0) + 1)
    // The user's own adjustments, applied where the plan is built rather than promised in a
    // message: "make it easier" takes a set off and 20% off the reps, "make it harder" adds a
    // set. Bounded so a button cannot walk the plan outside the guideline ceiling.
    const setDelta = Math.max(-1, Math.min(1, profile.plan?.setDelta ?? 0))
    const exercises = picks.map((ke, position) => {
      const ex = getExercise(ke.id) as Exercise
      const pe = prescribe(ke, ex, ke.role, a, landmark, knowledge, rpe, repRange, position)
      // Sets from the role's share of the level's range, effort from the effort table: the
      // position and whether this is a first exposure are inputs, not decoration.
      const firstExposure = (usage.get(ke.id) ?? 0) === 0
      // A beginner trains a major group once a day, and the group's band tops out at 9 over three
      // sessions - so three sets a session IS that group's week, and a fourth set on the day's
      // primary put the week over the top on its own. The cap is per movement and per session; the
      // group total is still enforced on the finished week by capGroupVolume.
      const setsBase = setsFor(a.experience, ke.role, landmark.maxSetsPerSession)
      const majorOnceADay = a.experience === "beginner" && ke.role === "primary" && leadsMajorGroup(ke)
      const sets = Math.max(2, Math.round(Math.min(setsBase, majorOnceADay ? 3 : setsBase) * deloadFactor))
      const reps = Math.max(4, Math.round(pe.reps * deloadFactor))
      return {
        ...pe,
        sets: Math.max(1, Math.min(4, sets + setDelta)),
        // "Easier" takes a set off and leaves the reps where the module put them: fewer reps at
        // the same load is a heavier set, not an easier one, and stepping outside the range
        // would hand the decision back to the button.
        reps,
        rpe: effortFor(a.experience, ke.role, position, firstExposure),
      }
    })
    // one conditioning finisher, rotated so the same one does not land every session
    let finishers: ProgramExercise[] = []
    const finisherPool = conditioningPool.filter((e) => FINISHER_POOL.includes(e.id))
    if (finisherPool.length > 0) {
      const next = finisherPool
        .slice()
        .sort((x, y) => (conditioningUsage.get(x.id) ?? 0) - (conditioningUsage.get(y.id) ?? 0))[0]
      if (next) {
        const ex = getExercise(next.id) as Exercise
        const pe = prescribe(next, ex, "conditioning", a, landmark, knowledge, rpe, repRange)
        finishers = [{ ...pe, sets: Math.max(2, Math.round(pe.sets * deloadFactor)) }]
        conditioningUsage.set(next.id, (conditioningUsage.get(next.id) ?? 0) + 1)
      }
      // "Add cardio" means a second conditioning piece on every training day, and it only
      // claims that when a second one actually exists for this profile's equipment.
      if (profile.plan?.cardio) {
        const second = finisherPool
          .filter((x) => !finishers.some((f) => f.id === x.id))
          .sort((x, y) => (conditioningUsage.get(x.id) ?? 0) - (conditioningUsage.get(y.id) ?? 0))[0]
        if (second) {
          const ex = getExercise(second.id) as Exercise
          const pe = prescribe(second, ex, "conditioning", a, landmark, knowledge, rpe, repRange)
          finishers = [...finishers, { ...pe, sets: Math.max(2, Math.round(pe.sets * deloadFactor)) }]
          conditioningUsage.set(second.id, (conditioningUsage.get(second.id) ?? 0) + 1)
        }
      }
    }
    // Name the day by what it actually trains: an injured lower body can leave a "lower" day
    // that is really upper work, and calling it lower would be a lie.
    const UPPER: RegionId[] = ["chest", "back", "neck_shoulders", "arms"]
    const LOWER: RegionId[] = ["quads", "hamstrings", "glutes", "calves", "feet"]
    const primaries = picks.map((x) => x.primary)
    const upperCount = primaries.filter((r) => UPPER.includes(r)).length
    const lowerCount = primaries.filter((r) => LOWER.includes(r)).length
    // Core and conditioning work on either day, so they do not decide the name.
    const effective = picks.length === 0 ? label
      : lowerCount === 0 && upperCount > 0 ? "upper"
      : upperCount === 0 && lowerCount > 0 ? "lower"
      : "full"
    days.push({ index: i, weekday: (WEEK_LAYOUT[sessions] ?? WEEK_LAYOUT[3])[i] ?? i, label: effective, focus, exercises, finishers })
  }

  // The band is per group, so it is enforced on the finished week, before anything reads it.
  capGroupVolume(days, landmark)

  const layout = WEEK_LAYOUT[sessions] ?? WEEK_LAYOUT[3]
  const week = Array.from({ length: 7 }, (_, d) => {
    const slot = layout.indexOf(d)
    if (slot === -1) return { rest: true, ids: [] as string[] }
    const day = days[slot]
    return { rest: false, ids: [...(day?.exercises ?? []), ...(day?.finishers ?? [])].map((e) => e.id) }
  })

  const weeklySets: Record<string, number> = {}
  for (const day of days) {
    for (const pe of day.exercises) {
      const ke = knowledge.exercises.find((e) => e.id === pe.id)
      if (!ke) continue
      weeklySets[ke.primary] = (weeklySets[ke.primary] ?? 0) + pe.sets
      for (const s of ke.secondary) weeklySets[s] = (weeklySets[s] ?? 0) + Math.round(pe.sets * 0.5)
    }
  }

  const nutrition = nutritionPlan(a, profile, knowledge)

  const reasons: Reason[] = []
  const tpl = knowledge.templates.find((t) => t.daysPerWeek === sessions)
  if (tpl) reasons.push({ key: "split", text: tpl.note })
  if (a.sleepHours < 7) {
    reasons.push({
      key: "sleep",
      text: {
        en: `You sleep about ${a.sleepHours} h, so the plan runs ${sessions} sessions instead of ${a.daysPerWeek} and the effort ceiling is RPE ${rpe}.`,
        ar: `بتنام حوالي ${a.sleepHours} ساعة، فالخطة ${sessions} جلسات بدل ${a.daysPerWeek} وسقف المجهود RPE ${rpe}.`,
        zh: `你大约睡 ${a.sleepHours} 小时，所以计划改为 ${sessions} 次而不是 ${a.daysPerWeek} 次，强度上限为 RPE ${rpe}。`,
        es: `Duermes unas ${a.sleepHours} h, así que el plan baja a ${sessions} sesiones en vez de ${a.daysPerWeek} y el esfuerzo máximo es RPE ${rpe}.`,
        hi: `आप लगभग ${a.sleepHours} घंटे सोते हैं, इसलिए प्लान ${a.daysPerWeek} के बजाय ${sessions} सत्र करता है और अधिकतम प्रयास RPE ${rpe} है।`,
        fr: `Vous dormez environ ${a.sleepHours} h : le plan passe à ${sessions} séances au lieu de ${a.daysPerWeek} et le plafond d'effort est RPE ${rpe}.`,
      },
    })
  }
  reasons.push({
    key: "reps",
    text: {
      en: `${a.goal === "strength" ? "Strength" : a.goal === "fat_loss" ? "Fat loss" : a.goal === "endurance" ? "Endurance" : "General fitness"} sets the rep range to ${repMin}-${repMax} with ${rest} s rest and RPE ${rpe}.`,
      ar: `${a.goal === "strength" ? "القوة" : a.goal === "fat_loss" ? "خسارة الدهون" : a.goal === "endurance" ? "التحمّل" : "اللياقة العامة"} بتحدد التكرارات ${repMin}-${repMax} وراحة ${rest} ثانية وRPE ${rpe}.`,
      zh: `目标决定次数范围 ${repMin}-${repMax}，休息 ${rest} 秒，RPE ${rpe}。`,
      es: `El objetivo fija ${repMin}-${repMax} repeticiones, ${rest} s de descanso y RPE ${rpe}.`,
      hi: `लक्ष्य ${repMin}-${repMax} रेप्स, ${rest} सेकंड आराम और RPE ${rpe} तय करता है।`,
      fr: `L'objectif fixe ${repMin}-${repMax} répétitions, ${rest} s de repos et RPE ${rpe}.`,
    },
  })
  // The level id is English in the data model; the sentence is not. Each language gets its own
  // word, so an Arabic reason never says "في مستوى intermediate".
  const levelWord: Record<string, string> = {
    en: a.experience === "beginner" ? "beginner" : a.experience === "advanced" ? "advanced" : "intermediate",
    ar: a.experience === "beginner" ? "مبتدئ" : a.experience === "advanced" ? "متقدم" : "متوسط",
    zh: a.experience === "beginner" ? "初学者" : a.experience === "advanced" ? "高级" : "中级",
    es: a.experience === "beginner" ? "principiante" : a.experience === "advanced" ? "avanzado" : "intermedio",
    hi: a.experience === "beginner" ? "शुरुआती" : a.experience === "advanced" ? "उन्नत" : "मध्यम",
    fr: a.experience === "beginner" ? "débutant" : a.experience === "advanced" ? "avancé" : "intermédiaire",
  }
  reasons.push({
    key: "volume",
    text: {
      en: `At ${levelWord.en} level the productive range is ${landmark.setsPerWeek[0]}-${landmark.setsPerWeek[1]} sets per muscle per week: ${setsPerExercise} sets on the main lifts, fewer on accessories, and a shorter timed effort to finish.`,
      ar: `في مستوى ${levelWord.ar} المدى المفيد ${landmark.setsPerWeek[0]}-${landmark.setsPerWeek[1]} مجموعة لكل عضلة أسبوعيًا: ${setsPerExercise} مجموعات على التمارين الأساسية، وأقل على المساعدة، ومجهود قصير بالوقت في الآخر.`,
      zh: `${levelWord.zh} 水平的有效范围是每块肌肉每周 ${landmark.setsPerWeek[0]}-${landmark.setsPerWeek[1]} 组：主项 ${setsPerExercise} 组，辅助动作更少，最后加一段计时短练。`,
      es: `En nivel ${levelWord.es} el rango productivo es ${landmark.setsPerWeek[0]}-${landmark.setsPerWeek[1]} series por músculo y semana: ${setsPerExercise} en los básicos, menos en los accesorios y un remate corto por tiempo.`,
      hi: `${levelWord.hi} स्तर पर प्रति मांसपेशी प्रति सप्ताह ${landmark.setsPerWeek[0]}-${landmark.setsPerWeek[1]} सेट उपयोगी है: मुख्य लिफ्ट पर ${setsPerExercise} सेट, सहायक पर कम, और अंत में थोड़ा समय-आधारित काम।`,
      fr: `Au niveau ${levelWord.fr}, la fourchette productive est de ${landmark.setsPerWeek[0]}-${landmark.setsPerWeek[1]} séries par muscle et par semaine : ${setsPerExercise} séries sur les mouvements principaux, moins sur les accessoires, et un finish court en durée.`,
    },
  })
  reasons.push({ key: "progression", text: knowledge.progression.note })
  const blocked = blockedLoads(profile, knowledge)
  if (blocked.size > 0) {
    const notes = knowledge.contraindications.filter((c) => blocked.has(c.jointLoad)).map((c) => c.note)
    reasons.push({
      key: "injury",
      text: {
        en: `${notes.map((n) => n.en).join(" ")} Nothing here treats an injury - if pain persists, see a physiotherapist or doctor.`,
        ar: `${notes.map((n) => n.ar).join(" ")} مفيش هنا علاج لإصابة — لو الألم مستمر، راجع دكتور أو أخصائي علاج طبيعي.`,
        zh: `${notes.map((n) => n.zh).join(" ")} 这里不治疗伤病——若疼痛持续，请就医。`,
        es: `${notes.map((n) => n.es).join(" ")} Nada de esto trata una lesión: si el dolor sigue, consulta a un fisioterapeuta o médico.`,
        hi: `${notes.map((n) => n.hi).join(" ")} यहाँ कोई चोट का इलाज नहीं है — दर्द बना रहे तो डॉक्टर या फ़िज़ियोथेरेपिस्ट से मिलें।`,
        fr: `${notes.map((n) => n.fr).join(" ")} Rien ici ne soigne une blessure : si la douleur persiste, consultez un kinésithérapeute ou un médecin.`,
      },
    })
  }
  reasons.push({ key: "nutrition", text: knowledge.nutrition.note })
  reasons.push({
    key: "deload",
    text: {
      en: deload
        ? `Week ${((weekIndex - 1) % knowledge.progression.deloadEveryWeeks) + 1} of the block is the deload: sets are cut to ${Math.round(knowledge.progression.deloadSetFactor * 100)}% with technique unchanged.`
        : `Week ${((weekIndex - 1) % knowledge.progression.deloadEveryWeeks) + 1} of a ${knowledge.progression.deloadEveryWeeks}-week block: normal volume. The last week of each block cuts sets to ${Math.round(knowledge.progression.deloadSetFactor * 100)}%.`,
      ar: `كل ${knowledge.progression.deloadEveryWeeks} أسابيع، قلّل المجموعات لـ${Math.round(knowledge.progression.deloadSetFactor * 100)}٪ وحافظ على الأداء.`,
      zh: `每第 ${knowledge.progression.deloadEveryWeeks} 周把组数降到 ${Math.round(knowledge.progression.deloadSetFactor * 100)}%，保持动作质量。`,
      es: `Cada ${knowledge.progression.deloadEveryWeeks}.ª semana baja las series al ${Math.round(knowledge.progression.deloadSetFactor * 100)}% y cuida la técnica.`,
      hi: `हर ${knowledge.progression.deloadEveryWeeks}वें हफ़्ते सेट ${Math.round(knowledge.progression.deloadSetFactor * 100)}% कर दें और तकनीक बनाए रखें।`,
      fr: `Toutes les ${knowledge.progression.deloadEveryWeeks}e semaines, réduisez les séries à ${Math.round(knowledge.progression.deloadSetFactor * 100)} % en gardant la technique.`,
    },
  })

  return {
    knowledgeVersion: knowledge.version,
    weekIndex,
    deload,
    answers: a,
    days,
    week,
    nutrition,
    reasons,
    weeklySets,
    deloadEveryWeeks: knowledge.progression.deloadEveryWeeks,
  }
}

export function nutritionPlan(answers: PlanAnswers, profile: Profile, knowledge: CoachKnowledge): NutritionPlan {
  const n = knowledge.nutrition
  const kg = Math.min(350, Math.max(25, profile.weight || 70))
  const maintenance = Math.round(kg * n.kcalPerKg[answers.activity])
  const rate = n.targetRate[answers.goal]
  const kcal = Math.round(maintenance + (rate * 7700) / 7)
  const proteinG = Math.round(kg * n.proteinPerKg[answers.goal])
  const fatG = Math.round(kg * n.fatPerKg)
  const carbsG = Math.max(0, Math.round((kcal - proteinG * 4 - fatG * 9) / 4))
  const proteinSources: Record<Lang, string> =
    answers.diet === "vegan"
      ? {
          en: "Protein sources: legumes, soy, seitan, nuts and seeds.",
          ar: "مصادر البروتين: بقوليات، صويا، سيتان، مكسرات وبذور.",
          zh: "蛋白质来源：豆类、大豆、面筋、坚果和种子。",
          es: "Fuentes de proteína: legumbres, soja, seitán, frutos secos y semillas.",
          hi: "प्रोटीन स्रोत: दालें, सोया, सीतान, मेवे और बीज।",
          fr: "Sources de protéines : légumineuses, soja, seitan, noix et graines.",
        }
      : answers.diet === "vegetarian"
        ? {
            en: "Protein sources: eggs, dairy, legumes and soy.",
            ar: "مصادر البروتين: بيض، ألبان، بقوليات وصويا.",
            zh: "蛋白质来源：鸡蛋、乳制品、豆类和大豆。",
            es: "Fuentes de proteína: huevos, lácteos, legumbres y soja.",
            hi: "प्रोटीन स्रोत: अंडे, दूध, दालें और सोया।",
            fr: "Sources de protéines : œufs, laitages, légumineuses et soja.",
          }
        : {
            en: "Protein sources: poultry, fish, eggs, dairy and legumes.",
            ar: "مصادر البروتين: دواجن، سمك، بيض، ألبان وبقوليات.",
            zh: "蛋白质来源：禽肉、鱼、鸡蛋、乳制品和豆类。",
            es: "Fuentes de proteína: aves, pescado, huevos, lácteos y legumbres.",
            hi: "प्रोटीन स्रोत: पोल्ट्री, मछली, अंडे, दूध और दालें।",
            fr: "Sources de protéines : volaille, poisson, œufs, laitages et légumineuses.",
          }
  return { kcal, proteinG, fatG, carbsG, maintenanceKcal: maintenance, ratePerWeekKg: rate, proteinSources }
}
