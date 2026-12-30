/**
 * Check the coach against the shapes of profile the app can produce.
 *
 *   npx tsx tools/verify-coach.ts
 *
 * Every profile shape must still get a usable plan, every movement the plan names must exist in
 * the library, every injury must walk to a movement that is actually usable, and the figure must
 * never light up a region for a target it has no layer for. Exits non-zero on any failure, so it
 * can gate a release.
 */
import { buildProgram, DEFAULT_ANSWERS } from "@/lib/coach/engine"
import { DEFAULT_KNOWLEDGE } from "@/lib/coach/knowledge"
import { LAYER_REGION, figureHeat, isMuscleLayer, layerNoteForMuscles, musclesByIntensity } from "@/lib/taz/muscles"
import {
  EXERCISES, getExercise, missingEquipment, REGION_ID_SET,
  type Goal, type Injury, type Level, type Profile, type RegionId, type Severity,
} from "@/lib/taz/data"
import { EQUIPMENT_ID_SET, sanitizeEquipmentItems, type EquipmentId } from "@/lib/taz/equipment"
import { EXERCISE_EQUIPMENT, equipmentNeedsFor } from "@/lib/taz/exercise-equipment"

const GOALS: Goal[] = ["strength", "fat_loss", "endurance", "general"]
const LEVELS: Level[] = ["beginner", "intermediate", "advanced"]
const INJURIES: Injury[][] = [
  [],
  [{ region: "quads", severity: "moderate" }],
  [{ region: "neck_shoulders", severity: "severe" }],
  [{ region: "back", severity: "moderate" }, { region: "calves", severity: "mild" }],
]
const GYM_MACHINES: EquipmentId[] = [
  "machine_leg_curl", "machine_leg_extension", "machine_leg_press", "machine_calf_seated",
  "machine_chest_press", "machine_shoulder_press", "machine_row", "machine_hip_abduction",
  "machine_hip_adduction", "machine_lateral_raise", "machine_back_extension",
]
/**
 * The shapes of kit the app has to get right. "gym" is no longer a grant of everything: a gym
 * profile lists the machines it has, and a gym with no cable station is a real gym.
 */
const EQUIPMENT: Array<{ name: string; mode: "home" | "gym"; items: EquipmentId[] }> = [
  { name: "home, body weight only", mode: "home", items: [] },
  { name: "home, band only", mode: "home", items: ["band"] },
  { name: "home, band + dumbbells", mode: "home", items: ["band", "dumbbells_fixed", "bench_flat"] },
  { name: "gym, everything", mode: "gym", items: [
    "barbell_olympic_men", "plates_olympic", "rack_power", "bench_flat", "dumbbells_fixed",
    "pullup_bar", "cable_high", "cable_low", "cable_functional", "step_platform", ...GYM_MACHINES,
  ] },
  { name: "gym, machines but no cable", mode: "gym", items: [
    "barbell_olympic_men", "plates_olympic", "rack_power", "bench_flat", "dumbbells_fixed", ...GYM_MACHINES,
  ] },
]

function profile(goal: Goal, level: Level, eq: (typeof EQUIPMENT)[number], injuries: Injury[]): Profile {
  return {
    onboarded: true, injuries, equipment: eq.mode, equipmentItems: eq.items, weight: 80, level, goal,
    targetDate: "2027-03-01", plan: { setDelta: 0, cardio: false }, createdAt: Date.now() - 3 * 86400000,
    answers: { ...DEFAULT_ANSWERS, goal, experience: level, daysPerWeek: 4, sessionMinutes: 60, sleepHours: 7 },
  }
}

const failures: string[] = []
const fail = (m: string) => failures.push(m)

// --- the knowledge and the library must agree ------------------------------------------------
const roleOf = new Map(DEFAULT_KNOWLEDGE.exercises.map((e) => [e.id, e.role]))
for (const k of DEFAULT_KNOWLEDGE.exercises) {
  const ex = getExercise(k.id)
  if (!ex) fail(`knowledge movement ${k.id} has no exercise record`)
  for (const alt of k.alternatives) {
    if (!roleOf.has(alt)) fail(`${k.id}: alternative ${alt} is not in the knowledge`)
    if (!getExercise(alt)) fail(`${k.id}: alternative ${alt} has no exercise record`)
    if (roleOf.get(alt) === "conditioning" && k.role !== "conditioning") {
      fail(`${k.id}: alternative ${alt} is conditioning, which can never stand in for a lift`)
    }
  }
  if (ex) {
    for (const r of [...ex.regions, ...Object.keys(ex.heat)]) {
      if (!REGION_ID_SET.has(r)) fail(`${k.id}: region ${r} is not a body region`)
    }
    if (ex.regions.length === 0) fail(`${k.id}: no regions`)
    for (const [, v] of Object.entries(ex.heat)) if (!(v > 0 && v <= 1)) fail(`${k.id}: heat ${v} out of range`)
    // the canonical layers must be the library's, and the drawing's heat must be their collapse
    for (const layer of Object.keys(ex.muscles ?? {})) {
      if (!isMuscleLayer(layer)) fail(`${k.id}: "${layer}" is not a canonical muscle layer`)
    }
    if (ex.muscles && Object.keys(ex.muscles).length === 0) fail(`${k.id}: has no muscle layer at all`)
    const collapsed = figureHeat(ex.muscles ?? {})
    for (const [region, v] of Object.entries(collapsed)) {
      if (!REGION_ID_SET.has(region)) fail(`${k.id}: collapsed region ${region} is not a body region`)
      if (Math.abs((ex.heat[region as RegionId] ?? 0) - v) > 0.001) {
        fail(`${k.id}: heat for ${region} is ${ex.heat[region as RegionId]}, its layers collapse to ${v}`)
      }
    }
    for (const region of Object.keys(ex.heat)) {
      if (!(region in collapsed)) fail(`${k.id}: heat on ${region}, which none of its layers maps to`)
    }
    // when the strongest layer has no shape on the drawing, the screen must say so rather than
    // leave the reader guessing why that muscle is not lit
    const top = musclesByIntensity(ex.muscles ?? {})[0]
    if ((!top || !LAYER_REGION[top]) && !layerNoteForMuscles(ex.muscles ?? {}, "en")) {
      fail(`${k.id}: ${top ?? "no muscle layer"} has no shape on the drawing and the viewer prints no note`)
    }
  }
}
const dupes = EXERCISES.map((e) => e.id).filter((id, i, a) => a.indexOf(id) !== i)
if (dupes.length) fail(`duplicate exercise ids: ${dupes.join(", ")}`)

// --- every movement declares its equipment, and every declaration names a real item -----------
for (const ex of EXERCISES) {
  const row = EXERCISE_EQUIPMENT[ex.id]
  if (!row) fail(`${ex.id}: no equipment row, so nothing decides whether the user can do it`)
  for (const need of equipmentNeedsFor(ex.id)) {
    if (!EQUIPMENT_ID_SET.has(need)) fail(`${ex.id}: needs "${need}", which is not an equipment item`)
  }
}
for (const id of Object.keys(EXERCISE_EQUIPMENT)) {
  if (!getExercise(id)) fail(`equipment row for "${id}", which is not in the library`)
}

// --- a movement is never listed for equipment the user does not have --------------------------
for (const eq of EQUIPMENT) {
  const items = sanitizeEquipmentItems(eq.items)
  for (const ex of EXERCISES) {
    const missing = missingEquipment(ex, items)
    if (missing.length === 0) continue
    // the row exists and is correctly excluded; nothing to assert beyond it being flagged
    if (equipmentNeedsFor(ex.id).length === 0) fail(`${ex.id}: flagged as missing ${missing.join(", ")} but declares no requirement`)
  }
}
// the exact failure the equipment review named: a home user with only a band was shown barbell
// and machine work. Nothing in that plan may need a bar, a machine or a pulley.
const bandOnly = profile("general", "intermediate", EQUIPMENT[1], [])
for (const day of buildProgram(bandOnly.answers!, bandOnly, DEFAULT_KNOWLEDGE).days) {
  for (const pe of [...day.exercises, ...day.finishers]) {
    const missing = missingEquipment(getExercise(pe.id)!, sanitizeEquipmentItems(EQUIPMENT[1].items))
    if (missing.length > 0) fail(`band-only home: prescribed ${pe.id}, which needs ${missing.join(", ")}`)
  }
}
// a gym with machines but no cable station must never be handed a cable movement
const noCable = profile("strength", "advanced", EQUIPMENT[4], [])
for (const day of buildProgram(noCable.answers!, noCable, DEFAULT_KNOWLEDGE).days) {
  for (const pe of [...day.exercises, ...day.finishers]) {
    const needs = equipmentNeedsFor(pe.id)
    if (needs.some((n) => n === "cable_high" || n === "cable_low" || n === "cable_functional")) {
      fail(`no-cable gym: prescribed ${pe.id}, which needs a cable station`)
    }
  }
}

// --- every profile shape still gets a plan ---------------------------------------------------
let plans = 0
const seenIds = new Set<string>()
for (const goal of GOALS) for (const level of LEVELS) for (const eq of EQUIPMENT) for (const injuries of INJURIES) {
  const p = profile(goal, level, eq, injuries)
  const program = buildProgram(p.answers!, p, DEFAULT_KNOWLEDGE)
  plans++
  const label = `${goal}/${level}/${eq.name}/injuries:${injuries.map((i) => i.region).join("+") || "none"}`
  if (program.days.length === 0) fail(`${label}: no training days`)
  for (const day of program.days) {
    if (day.exercises.length === 0) fail(`${label}: empty day ${day.index}`)
    const ids = [...day.exercises, ...day.finishers].map((e) => e.id)
    if (new Set(ids).size !== ids.length) fail(`${label}: repeated movement in one day (${ids.join(", ")})`)
    for (const pe of [...day.exercises, ...day.finishers]) {
      seenIds.add(pe.id)
      if (!getExercise(pe.id)) fail(`${label}: plan names ${pe.id}, which is not in the library`)
      if (pe.sets < 1 || pe.sets > 8) fail(`${label}: ${pe.id} sets ${pe.sets}`)
      if (pe.reps < 1) fail(`${label}: ${pe.id} reps ${pe.reps}`)
      if (pe.rpe < 4 || pe.rpe > 10) fail(`${label}: ${pe.id} rpe ${pe.rpe}`)
    }
  }
  // nothing prescribed may carry a load the injury blocks
  const blocked = new Set<string>()
  for (const inj of injuries) {
    for (const rule of DEFAULT_KNOWLEDGE.contraindications) {
      if (rule.regions.includes(inj.region) && inj.severity !== "mild") blocked.add(rule.jointLoad)
    }
  }
  for (const day of program.days) for (const pe of day.exercises) {
    const ke = DEFAULT_KNOWLEDGE.exercises.find((k) => k.id === pe.id)
    for (const l of ke?.jointLoad ?? []) if (blocked.has(l)) fail(`${label}: ${pe.id} loads ${l}, which is blocked`)
  }
}

// --- an injured joint walks to the next usable movement, it does not empty the day ------------
const knee = profile("general", "beginner", EQUIPMENT[2], [{ region: "quads", severity: "severe" as Severity }])
const kneeProgram = buildProgram(knee.answers!, knee, DEFAULT_KNOWLEDGE)
const kneeIds = kneeProgram.days.flatMap((d) => d.exercises.map((e) => e.id))
if (kneeIds.length === 0) fail("severe knee injury produced no exercises at all")
for (const id of kneeIds) {
  const ke = DEFAULT_KNOWLEDGE.exercises.find((k) => k.id === id)
  if (ke?.jointLoad.includes("knee")) fail(`severe knee injury still prescribes ${id}, which loads the knee`)
}

console.log(JSON.stringify({
  knowledgeVersion: DEFAULT_KNOWLEDGE.version,
  knowledgeMovements: DEFAULT_KNOWLEDGE.exercises.length,
  libraryExercises: EXERCISES.length,
  plansChecked: plans,
  distinctMovementsPrescribed: seenIds.size,
  failures,
}, null, 1))
if (failures.length) process.exit(1)
