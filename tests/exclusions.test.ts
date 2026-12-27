/**
 * The unowned-equipment log.
 *
 * Before this existed, a movement the user's kit could not do was dropped from the library and the
 * plan with no trace: the list was simply shorter, and nothing said whether that was deliberate.
 * These tests are the ones that would have caught its absence - they assert that every omission is
 * recorded, that the record names the missing item, and that the app's own list and the log are
 * exact complements rather than two lists that could drift apart.
 */
import { test } from "node:test"
import assert from "node:assert/strict"

import {
  equipmentExclusions, equipmentUnlocks, exclusionReport, exclusionsForRegions,
} from "../lib/taz/equipment-exclusions"
import { sanitizeEquipmentItems, type EquipmentId } from "../lib/taz/equipment"
import { equipmentNeedsFor } from "../lib/taz/exercise-equipment"
import { EXERCISES, canDo, exercisesForEquipment } from "../lib/taz/data"
import { buildProgram, DEFAULT_ANSWERS } from "../lib/coach/engine"
import { DEFAULT_KNOWLEDGE } from "../lib/coach/knowledge"
import type { Profile } from "../lib/taz/data"

const KITS: Array<{ name: string; items: EquipmentId[] }> = [
  { name: "nothing", items: [] },
  { name: "band only", items: ["band"] },
  { name: "home kit", items: ["band", "band_anchor", "dumbbells_fixed", "bench_flat"] },
  { name: "gym, no cable", items: ["barbell_olympic_men", "plates_olympic", "rack_power", "bench_flat", "dumbbells_fixed"] },
]

function profileOf(items: EquipmentId[]): Profile {
  return {
    onboarded: true, injuries: [], equipment: "home", equipmentItems: items, weight: 80,
    level: "intermediate", goal: "general", targetDate: "2027-03-01",
    plan: { setDelta: 0, cardio: false }, createdAt: Date.now() - 3 * 86400000,
    answers: { ...DEFAULT_ANSWERS, daysPerWeek: 4, sessionMinutes: 60 },
  }
}

test("a user who owns nothing is told what every movement is missing", () => {
  const report = exclusionReport([])
  const needsSomething = EXERCISES.filter((e) => equipmentNeedsFor(e.id).length > 0)
  assert.equal(report.total, needsSomething.length, "every movement with a requirement must be logged")
  assert.ok(report.total > 0)
  for (const ex of report.excluded) {
    assert.ok(ex.missing.length > 0, `${ex.exerciseId} is logged with nothing missing`)
    assert.deepEqual(ex.missing, ex.needs, "with nothing owned, everything it needs is missing")
    assert.equal(canDo(EXERCISES.find((e) => e.id === ex.exerciseId)!, []), false)
  }
  // and a movement that needs nothing is never blamed on the kit
  for (const id of ["pushup", "squat", "plank", "jumpingjack"]) {
    assert.ok(!report.excluded.some((e) => e.exerciseId === id), `${id} needs nothing and must not be logged`)
  }
})

test("the log is exactly the complement of the library, for every kit", () => {
  for (const kit of KITS) {
    const items = sanitizeEquipmentItems(kit.items)
    const available = new Set(exercisesForEquipment(items).map((e) => e.id))
    const excluded = new Set(equipmentExclusions(items).map((e) => e.exerciseId))
    assert.equal(available.size + excluded.size, EXERCISES.length, `${kit.name}: lists do not add up to the library`)
    for (const id of available) assert.ok(!excluded.has(id), `${kit.name}: ${id} is both offered and logged as excluded`)
  }
})

test("adding the item the log names really does open the movements it promises", () => {
  const items: EquipmentId[] = ["dumbbells_fixed"]
  const before = new Set(exercisesForEquipment(items).map((e) => e.id))
  const top = equipmentUnlocks(items)[0]
  assert.ok(top && top.unlocks > 0, "a kit of dumbbells alone leaves movements one item away")
  const after = new Set(exercisesForEquipment(sanitizeEquipmentItems([...items, top.item])).map((e) => e.id))
  const opened = [...after].filter((id) => !before.has(id))
  assert.equal(opened.length, top.unlocks, `the log promised ${top.unlocks} and ${opened.length} opened`)
})

test("the unlocks are ordered by what they open, most first", () => {
  const unlocks = equipmentUnlocks([])
  assert.ok(unlocks.length > 0)
  for (let i = 1; i < unlocks.length; i++) {
    assert.ok(unlocks[i - 1].unlocks >= unlocks[i].unlocks, "unlocks must be sorted biggest first")
  }
  // a pull-up bar opens the pull-up and the chin-up on its own
  const pullup = unlocks.find((u) => u.item === "pullup_bar")
  assert.equal(pullup?.unlocks, 2)
  // a rack and a bar only work together, so neither claims the barbell movements alone
  assert.equal(unlocks.find((u) => u.item === "rack_power")?.unlocks ?? 0, 0)
})

test("nothing is blamed on equipment when the kit is complete", () => {
  const everything = sanitizeEquipmentItems([
    "band", "band_anchor", "dumbbells_fixed", "dumbbells_adjustable", "ez_bar", "barbell_olympic_men",
    "barbell_olympic_women", "plates_olympic", "collars_iwf", "bench_flat", "bench_adjustable",
    "rack_power", "rack_squat_stand", "pullup_bar", "machine_leg_curl", "machine_leg_extension",
    "machine_leg_press", "machine_calf_seated", "machine_chest_press", "machine_shoulder_press",
    "machine_row", "machine_hip_abduction", "machine_hip_adduction", "machine_lateral_raise",
    "machine_back_extension", "cable_high", "cable_low", "cable_functional", "bike_stationary",
    "step_platform",
  ])
  assert.equal(exclusionReport(everything).total, 0, "a full kit must leave nothing out")
})

test("the plan carries its own log, so a shorter plan can say why", () => {
  const items: EquipmentId[] = ["band"]
  const program = buildProgram(DEFAULT_ANSWERS, profileOf(items), DEFAULT_KNOWLEDGE)
  const logged = new Set(program.excluded.map((e) => e.exerciseId))
  const expected = new Set(equipmentExclusions(sanitizeEquipmentItems(items)).map((e) => e.exerciseId))
  assert.deepEqual([...logged].sort(), [...expected].sort())
  for (const ex of program.excluded) {
    assert.ok(ex.missing.length > 0, `${ex.exerciseId} is carried in the plan log with nothing missing`)
  }
  // nothing the plan actually prescribes may appear in its own exclusion log
  const prescribed = program.days.flatMap((d) => [...d.exercises, ...d.finishers]).map((e) => e.id)
  for (const id of prescribed) assert.ok(!logged.has(id), `${id} is prescribed and logged as excluded`)
})

test("the day's share of the log is the part that bears on the day's own muscles", () => {
  const report = exclusionReport(["dumbbells_fixed"])
  const lower = exclusionsForRegions(report, ["quads", "hamstrings", "glutes", "calves"])
  assert.ok(lower.length > 0)
  assert.ok(lower.length < report.total, "a day's share is smaller than the whole log")
  for (const ex of lower) {
    const exercise = EXERCISES.find((e) => e.id === ex.exerciseId)!
    assert.ok(exercise.regions.some((r) => ["quads", "hamstrings", "glutes", "calves"].includes(r)))
  }
})
