/**
 * The closed loop, at its smallest honest size: what the log says, and what the next session
 * should do about it.
 *
 * This module is pure and has no model. It reads the prescription the plan already made, the
 * last thing the user actually logged, and the two facts that can stop a progression (an area
 * they marked, equipment they do not own). It returns one conservative action and the reason
 * for it, in all six languages.
 *
 * The rules are deliberately narrow, and they are the app's own words turned into behaviour:
 *
 *   - every set at the prescribed reps, on the prescribed number of sets -> one equipment step
 *   - fewer sets than prescribed                                      -> add the sets first
 *   - reps under the target                                           -> hold the weight
 *   - reps well under the target                                      -> hold, one set off
 *   - no weight recorded                                              -> nothing to build on
 *   - three weeks or more since the last session                      -> repeat, do not add
 *   - bodyweight and holds                                            -> reps or seconds, never load
 *   - a marked area or missing equipment                              -> no progression at all
 *
 * A weight only ever moves up by the smallest step the equipment can express, using the same
 * `roundToStep` and the same implement increments the load model already ships. Nothing here
 * prescribes a starting weight: that is `lib/taz/load.ts`'s job, and this module never invents
 * one. When the log has no weight, the answer says so instead of guessing.
 */
import { roundToStep } from "../taz/load"
import { EQUIPMENT_MAP, carriesLoad, type LoadModel } from "../taz/equipment"
import type { Lang } from "../taz/i18n"
import { progressionTextAll, type ProgressionKey } from "./progression-strings"

export type NextAction = ProgressionKey

/** What the module needs to know about the movement. A subset of the coaching knowledge row. */
export interface ProgressionExercise {
  id: string
  unit: "reps" | "seconds"
  /** the equipment items the movement needs, from the knowledge base */
  needs: readonly string[]
  /** the joint loads it carries, from the knowledge base */
  jointLoad: readonly string[]
}

/** What it needs to know about the person. */
export interface ProgressionProfile {
  /** every equipment item they have, including "bodyweight" */
  equipment: readonly string[]
  /** joint loads an injury has blocked, as the engine computes them */
  blockedJoints: readonly string[]
  /** a clinician's ceiling, when the screening recorded one */
  ceilingKg?: number
}

/** The plan's own numbers for this movement today. */
export interface ProgressionPrescription {
  sets: number
  reps: number
}

/**
 * One line of the workout log. The stored load is `weightKg`, in kilograms, written once whatever
 * unit the lifter typed it in; `loadKg` is the older field and is still read so a log written
 * before the equipment model keeps its meaning. Older entries have neither, which is valid.
 */
export interface ProgressionLog {
  exerciseId: string
  at: number
  sets: number
  reps: number
  unit?: "reps" | "seconds"
  weightKg?: number
  loadKg?: number
}

export interface NextSession {
  action: NextAction
  /** the weight to use next time, when the answer has one */
  loadKg?: number
  /** the reps (or seconds) to aim for next time */
  reps?: number
  /** the sets to do next time, when it differs from the prescription */
  sets?: number
  /** the smallest step this equipment can express, for the card's "one step" wording */
  stepKg?: number
  daysSince?: number
  reason: Record<Lang, string>
}

/** Three weeks without the movement is a break, not a missed week. */
export const BREAK_DAYS = 21
/** A hold gains time in this increment, and stops here. */
export const HOLD_STEP_SECONDS = 5
export const HOLD_MAX_SECONDS = 60
/** Bodyweight gains one rep at a time, and never runs away from the target. */
export const BODYWEIGHT_MAX_ABOVE_TARGET = 5
/**
 * The largest single jump a session may take, as a fraction of the weight already handled.
 * A rack step is not a progression: 5 kg on a 40 kg lift is 12.5%, and the conservative answer
 * to "the next plate is a big jump" is a rep, not the plate. 10% is the top of the range
 * coaching guidance puts on a load increase; the equipment's own step is the floor.
 */
export const MAX_JUMP_FRACTION = 0.1

/** "Well under target" for the ease rule. */
export const EASE_GAP_REPS = 3

const DAY_MS = 86400000

/**
 * The same equipment set the engine builds: bodyweight always, the gym tier implies its own
 * kit. Kept here so the module can refuse a movement on its own, and checked against the
 * engine's behaviour by the test.
 */
export function equipmentFor(mode: "home" | "gym", items: readonly string[] = []): string[] {
  const set = new Set<string>(["bodyweight", ...items])
  if (mode === "gym") {
    for (const item of ["machine", "bench", "barbell", "dumbbell", "pullup_bar"]) set.add(item)
  }
  return [...set]
}

/**
 * The joint loads the marked areas block, exactly as the engine computes them: a region's
 * severity selects the rule, and the rule names the load.
 */
export function blockedJointsFrom(
  injuries: readonly { region: string; severity: "mild" | "moderate" | "severe" }[],
  contraindications: readonly { jointLoad: string; regions: readonly string[] }[],
): string[] {
  const marked = new Set(injuries.map((i) => i.region))
  const blocked = new Set<string>()
  for (const rule of contraindications) {
    if (rule.regions.some((r) => marked.has(r))) blocked.add(rule.jointLoad)
  }
  return [...blocked]
}

/** Does this movement take an external load at all? */
/**
 * The implement models a movement's needs name. The needs are canonical equipment ids now, so the
 * answer comes from the item's own load model; the three old names stay mapped because a coaching
 * knowledge file written before the equipment model still carries them.
 */
const LEGACY_MODEL: Record<string, LoadModel> = { barbell: "barbell_total", dumbbell: "dumbbell_per_hand", machine: "machine_stack" }

function modelsOf(ex: ProgressionExercise): LoadModel[] {
  const out: LoadModel[] = []
  for (const need of ex.needs) {
    const model = EQUIPMENT_MAP[need]?.load ?? LEGACY_MODEL[need]
    if (model && !out.includes(model)) out.push(model)
  }
  return out
}

export function isLoaded(ex: ProgressionExercise): boolean {
  return modelsOf(ex).some((model) => carriesLoad(model))
}

/** The smallest step the movement's implement can express. Same numbers as the load model. */
export function stepFor(ex: ProgressionExercise): number {
  const models = modelsOf(ex)
  // a bar moves by a plate pair, a stack by its pin: the same numbers the load model states
  if (models.includes("barbell_total") || models.includes("machine_stack")) return 5
  return 2.5
}

/** The most recent log line for one movement, or undefined when it has never been logged. */
export function lastLogFor<T extends ProgressionLog>(
  logs: readonly T[],
  exerciseId: string,
): T | undefined {
  let best: T | undefined
  for (const line of logs) {
    if (line.exerciseId !== exerciseId) continue
    if (!best || line.at > best.at) best = line
  }
  return best
}

/** True when the prescription and the log are talking about the same thing. */
function complete(line: ProgressionLog, ex: ProgressionExercise): boolean {
  if (!Number.isFinite(line.at)) return false
  if (!(line.sets > 0) || !(line.reps > 0)) return false
  if (line.unit !== undefined && line.unit !== ex.unit) return false
  return true
}

function usableLoad(line: ProgressionLog): number | undefined {
  const stored = typeof line.weightKg === "number" && Number.isFinite(line.weightKg) ? line.weightKg : line.loadKg
  if (typeof stored !== "number" || !Number.isFinite(stored)) return undefined
  return stored > 0 ? stored : undefined
}

/**
 * The one decision: hold, progress, or refuse, with the sentence that explains it.
 * `now` is injectable so the break rule can be tested without waiting three weeks.
 */
export function nextSession(
  ex: ProgressionExercise,
  profile: ProgressionProfile,
  rx: ProgressionPrescription,
  last: ProgressionLog | undefined,
  now: number = Date.now(),
): NextSession {
  const sets = Math.max(1, Math.round(rx.sets))
  const reps = Math.max(1, Math.round(rx.reps))
  const step = stepFor(ex)
  const say = (action: NextAction, vars: Record<string, string | number>) =>
    ({ action, reason: progressionTextAll(action, vars) })

  // 1. Equipment the user does not own: there is no prescription to progress.
  const missing = ex.needs.filter((n) => n !== "bodyweight" && !profile.equipment.includes(n))
  if (missing.length > 0) return say("unavailable", {})

  // 2. A marked area: the plan has already swapped the movement, so a number here would be a lie.
  if (ex.jointLoad.some((l) => profile.blockedJoints.includes(l))) return say("blocked", {})

  // 3. Nothing logged yet: the plan's numbers stand, and the log is what starts the loop.
  if (!last) return say("first_time", { sets, reps })

  // 4. A line that cannot be compared (empty, or logged in the other unit).
  if (!complete(last, ex)) return say("incomplete_log", { sets: last.sets, reps: last.reps })

  const daysSince = Math.max(0, Math.floor((now - last.at) / DAY_MS))

  // 5. Bodyweight and holds progress in reps or seconds, never in load.
  if (ex.unit === "seconds") {
    const done = Math.round(last.reps)
    const next = done >= reps ? Math.min(HOLD_MAX_SECONDS, done + HOLD_STEP_SECONDS) : done
    return { ...say("hold_seconds", { done, target: reps, next }), reps: next }
  }

  if (!isLoaded(ex)) {
    const done = Math.round(last.reps)
    if (done >= reps) {
      const next = Math.min(reps + BODYWEIGHT_MAX_ABOVE_TARGET, done + 1)
      return { ...say("bodyweight_add_rep", { done, next }), reps: next, sets }
    }
    return { ...say("bodyweight_hold", { done, reps }), reps, sets }
  }

  // 6. Loaded movements: a weight is required before anything can progress.
  const loadKg = usableLoad(last)
  if (loadKg === undefined) {
    return { ...say("no_load_logged", {}), sets, reps, stepKg: step }
  }

  // 7. Three weeks off: repeat the session at the weight that was already handled.
  if (daysSince >= BREAK_DAYS) {
    return {
      ...say("return_after_break", { days: daysSince, sets, reps, load: loadKg }),
      loadKg, reps, sets, stepKg: step, daysSince,
    }
  }

  // 8. Fewer sets than prescribed: the missing sets come before the missing weight.
  if (Math.round(last.sets) < sets) {
    return {
      ...say("hold_missing_set", { done: Math.round(last.sets), sets, load: loadKg }),
      loadKg, reps, sets, stepKg: step, daysSince,
    }
  }

  // 9. Every set at the target: one step up, if that step is a sane jump, or the ceiling.
  if (Math.round(last.reps) >= reps) {
    let next = roundToStep(loadKg + step, step)
    if (next - loadKg > loadKg * MAX_JUMP_FRACTION + 1e-9) {
      return {
        ...say("hold_jump", { load: loadKg }),
        loadKg, reps: reps + 1, sets, stepKg: step, daysSince,
      }
    }
    const ceiling = profile.ceilingKg
    if (ceiling !== undefined && ceiling > 0 && next > ceiling) {
      next = roundToStep(ceiling, step)
      return {
        ...say("capped", { ceiling, next }),
        loadKg: next, reps, sets, stepKg: step, daysSince,
      }
    }
    return {
      ...say("add_load", { sets, done: Math.round(last.reps), load: loadKg, next }),
      loadKg: next, reps, sets, stepKg: step, daysSince,
    }
  }

  // 10. Well under the target: hold the weight and take a set off rather than adding work.
  if (Math.round(last.reps) <= reps - EASE_GAP_REPS) {
    const eased = Math.max(1, sets - 1)
    return {
      ...say("ease", { done: Math.round(last.reps), load: loadKg }),
      loadKg, reps, sets: eased, stepKg: step, daysSince,
    }
  }

  // 11. Between: hold the weight, aim for the target reps.
  return {
    ...say("hold_reps", { load: loadKg, reps }),
    loadKg, reps, sets, stepKg: step, daysSince,
  }
}

/** The one-line record of the last session, for the card: "3 × 12 · 40 kg". */
export function describeLast(
  last: ProgressionLog,
  unitLabel: (u: "reps" | "seconds") => string,
  kgLabel = "kg",
): string {
  const load = usableLoad(last)
  const work = `\u2066${Math.round(last.sets)} × ${Math.round(last.reps)}${unitLabel(last.unit ?? "reps")}\u2069`
  return load === undefined ? work : `${work} · ${load} ${kgLabel}`
}
