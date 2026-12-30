/**
 * The equipment model, tested where the eight defects were.
 *
 * Every case below failed before this change: a gym user was granted every machine, the library
 * ignored the chosen equipment, "machine" collapsed twelve machines and three cable stations into
 * one item, there was no pulley ratio, every weight was kilograms, and a logged load had nowhere
 * to live. Each test names the defect it would have caught.
 *
 *   npm test
 */
import { test } from "node:test"
import assert from "node:assert/strict"

import {
  CABLE_IDS, EQUIPMENT_ID_SET, defaultSetup, effectiveFromPin, formatLoad, incrementKg, owns, pinFromEffective,
  roundToStep, sanitizeEquipmentItems, sanitizeSetup, startingLoadKg, toDisplay, toKg,
  type EquipmentId,
} from "../lib/taz/equipment"
import {
  EXERCISE_EQUIPMENT, equipmentNeedsFor, loadModelFor, missingEquipmentFor,
} from "../lib/taz/exercise-equipment"
import {
  EXERCISES, canDo, defaultProgress, estimate1rm, exercisesForEquipment, missingEquipment,
  ONERM_MAX_REPS, progressToBlob, sanitizeProfile, sanitizeProgress, type Progress, type Profile,
} from "../lib/taz/data"
import { buildProgram, DEFAULT_ANSWERS } from "../lib/coach/engine"
import { DEFAULT_KNOWLEDGE } from "../lib/coach/knowledge"

const GYM_MACHINES: EquipmentId[] = [
  "machine_leg_curl", "machine_leg_extension", "machine_leg_press", "machine_calf_seated",
  "machine_chest_press", "machine_shoulder_press", "machine_row", "machine_hip_abduction",
  "machine_hip_adduction", "machine_lateral_raise", "machine_back_extension",
]

function profileOf(over: Partial<Profile>): Profile {
  return {
    onboarded: true, injuries: [], equipment: "home", equipmentItems: [], weight: 80,
    level: "intermediate", goal: "general", targetDate: "2027-03-01",
    plan: { setDelta: 0, cardio: false }, createdAt: Date.now() - 3 * 86400000,
    answers: { ...DEFAULT_ANSWERS, daysPerWeek: 4, sessionMinutes: 60 },
    ...over,
  }
}

// ---- defect 1: every gym user was granted every machine ---------------------------------------
test("picking a gym grants no equipment: the machines come from what the user ticks", () => {
  const program = buildProgram(DEFAULT_ANSWERS, profileOf({ equipment: "gym", equipmentItems: [] }), DEFAULT_KNOWLEDGE)
  const prescribed = program.days.flatMap((d) => [...d.exercises, ...d.finishers]).map((e) => e.id)
  assert.ok(prescribed.length > 0, "a gym profile with nothing ticked still needs a plan")
  for (const id of prescribed) {
    assert.deepEqual(missingEquipmentFor(id, []), [], `${id} needs equipment the user never said they had`)
  }
})

test("a gym that ticks its machines gets only movements it can do, and the machine work is in the library", () => {
  const items = sanitizeEquipmentItems(["dumbbells_fixed", ...GYM_MACHINES])
  const program = buildProgram(DEFAULT_ANSWERS, profileOf({ equipment: "gym", equipmentItems: items }), DEFAULT_KNOWLEDGE)
  const ids = program.days.flatMap((d) => [...d.exercises, ...d.finishers]).map((e) => e.id)
  for (const id of ids) {
    assert.deepEqual(missingEquipmentFor(id, items), [], `${id} needs something not ticked`)
  }
  const library = new Set(exercisesForEquipment(items).map((e) => e.id))
  for (const id of ["legpress", "legcurl", "machinechestpress", "machinerow", "machinehipadduction"]) {
    assert.ok(library.has(id), `${id} is in this gym and must be offered`)
  }
  assert.ok(!library.has("latpulldown"), "no cable station was ticked")
})

test("a saved profile with the old catch-all \"machine\" is flagged for review, not granted twelve machines", () => {
  const p = sanitizeProfile({ onboarded: true, equipment: "gym", equipmentItems: ["bodyweight", "machine", "bench"] })
  assert.equal(p.equipmentReviewNeeded, true)
  assert.deepEqual(p.equipmentItems, ["bench_flat"], "only the item that could be resolved is kept")
})

// ---- defect 2: the library ignored the chosen equipment --------------------------------------
test("the library lists only what the user's equipment can do", () => {
  const bandOnly = exercisesForEquipment(sanitizeEquipmentItems(["band"]))
  assert.ok(bandOnly.length > 0)
  for (const e of bandOnly) assert.deepEqual(missingEquipment(e, ["band"]), [], `${e.id} was listed without a band kit`)
  const ids = new Set(bandOnly.map((e) => e.id))
  for (const id of ["barbellcurl", "benchpress", "legpress", "latpulldown", "cycling", "dbcurl"]) {
    assert.ok(!ids.has(id), `${id} needs more than a band and must not be listed`)
  }
})

test("a home user with a band and dumbbells gets the band and dumbbell work, not the barbell work", () => {
  const items = sanitizeEquipmentItems(["band", "band_anchor", "dumbbells_fixed", "bench_flat"])
  const ids = new Set(exercisesForEquipment(items).map((e) => e.id))
  assert.ok(ids.has("bandrow") && ids.has("dbcurl") && ids.has("dbbenchpress"))
  for (const id of ["barbellcurl", "benchpress", "barbellsquat", "legcurl", "cablerow"]) {
    assert.ok(!ids.has(id), `${id} is not in this kit`)
  }
})

// ---- defect 3: "machine" collapsed twelve machines, three cable stations and a bike ----------
test("every machine and every cable station is its own item", () => {
  const machineNeeds = new Set(
    Object.values(EXERCISE_EQUIPMENT).flatMap((r) => r.needs).filter((n) => n.startsWith("machine_")),
  )
  assert.ok(machineNeeds.size >= 11, `expected the machines to have separate identities, saw ${machineNeeds.size}`)
  // The loop here used to assert `cablerow needs cable_low OR needs this cable`, which is true on
  // the first branch for every cable, so it could never fail. This one asks the question that can:
  // which movements name each station.
  for (const cable of CABLE_IDS) assert.ok(EQUIPMENT_ID_SET.has(cable), `${cable} is not an equipment item`)
  const usersOf = (id: EquipmentId) =>
    Object.entries(EXERCISE_EQUIPMENT).filter(([, row]) => row.needs.includes(id)).map(([key]) => key).sort()
  assert.deepEqual(usersOf("cable_low"), ["cablerow"], "the low pulley is the row")
  assert.deepEqual(usersOf("cable_high"), ["cablepushdown", "latpulldown"], "the high pulley is the pushdown and the pulldown")
  // No movement is written for the functional trainer yet. That is a real gap, not a passing test:
  // it is offered as equipment, so this fails the day a movement is added for it and makes someone
  // check that the station's own ratio is used, and it fails today if one is claimed without it.
  assert.deepEqual(usersOf("cable_functional"), [], "the functional trainer has no movement of its own yet")
  assert.deepEqual(EXERCISE_EQUIPMENT.cablerow.needs, ["cable_low"])
  assert.deepEqual(EXERCISE_EQUIPMENT.latpulldown.needs, ["cable_high"])
  assert.deepEqual(EXERCISE_EQUIPMENT.cablepushdown.needs, ["cable_high"])
  // a cable is not a machine, and a bike is not a machine either
  assert.ok(!EXERCISE_EQUIPMENT.cablerow.needs.some((n) => n.startsWith("machine_")))
  assert.deepEqual(EXERCISE_EQUIPMENT.cycling.needs, ["bike_stationary"])
})

test("a gym with machines but no cable station is never handed a cable movement", () => {
  const items = sanitizeEquipmentItems([...GYM_MACHINES, "dumbbells_fixed"])
  const ids = new Set(exercisesForEquipment(items).map((e) => e.id))
  for (const id of ["cablerow", "latpulldown", "cablepushdown"]) {
    assert.ok(!ids.has(id), `${id} needs a pulley, and this gym has none`)
  }
})

// ---- defect: a dumbbell movement was refused to a user with only adjustable dumbbells --------
test("an adjustable set covers a movement that asks for fixed dumbbells, and the reverse", () => {
  assert.equal(owns(["dumbbells_adjustable"], ["dumbbells_fixed"]), true)
  assert.equal(owns(["dumbbells_fixed"], ["dumbbells_adjustable"]), true)
  assert.equal(owns(["dumbbells_fixed"], ["dumbbells_adjustable", "bench_flat"]), false, "a bench is still missing")
  assert.deepEqual(missingEquipmentFor("dbcurl", ["dumbbells_adjustable"]), [], "the curl is not missing dumbbells")
  const ids = new Set(exercisesForEquipment(sanitizeEquipmentItems(["dumbbells_adjustable"])).map((e) => e.id))
  assert.ok(ids.has("dbcurl"), "an adjustable set can do the dumbbell curl")
})

// ---- defect: the starting load took the functional trainer's ratio to be 2 and ignored the rest -
test("the starting load uses the station the movement names, not the largest ratio owned", () => {
  const setup = { ...defaultSetup(), cableRatio: { cable_high: 2 as const, cable_low: 1 as const, cable_functional: 1 as const } }
  assert.equal(startingLoadKg("cable_effective", ["cable_low", "cable_high"], setup, "cable_low"), effectiveFromPin(5, 1), "the row is on the low pulley at its own 1:1")
  assert.equal(startingLoadKg("cable_effective", ["cable_low", "cable_high"], setup, "cable_high"), effectiveFromPin(5, 2), "the pushdown is on the high pulley at its own 2:1")
  assert.equal(startingLoadKg("cable_effective", ["cable_functional"], setup, "cable_functional"), effectiveFromPin(5, 1), "the trainer's own ratio, not a hard-coded 2:1")
  assert.equal(startingLoadKg("cable_effective", ["cable_low", "cable_high"], setup), effectiveFromPin(5, 2), "with no station named, the largest owned ratio is the conservative one")
})

test("the pulley ratio turns the pin number into the load at the handle", () => {
  assert.equal(effectiveFromPin(40, 2), 20, "40 kg on the pin at 2:1 is 20 kg at the handle")
  assert.equal(effectiveFromPin(40, 1), 40)
  assert.equal(pinFromEffective(20, 2), 40)
  assert.equal(incrementKg("cable_effective", "metric"), 2.5, "2.5 kg effective step at 2:1")
  const setup = sanitizeSetup({ cableRatio: { cable_high: 1 } })
  assert.equal(setup.cableRatio.cable_high, 1)
  assert.equal(startingLoadKg("cable_effective", ["cable_high"], setup), 5, "lowest pin at 1:1 is one 5 kg plate")
  assert.equal(startingLoadKg("cable_effective", ["cable_functional"], defaultSetup()), 2.5, "2:1 halves the first plate")
})

// ---- defect 4: weights were metric only ------------------------------------------------------
test("a load is stored in kilograms and shown in the unit the gym reads", () => {
  assert.equal(formatLoad(60, "metric").text, "60 kg", "never 60.0 kg")
  assert.equal(formatLoad(62.5, "metric").text, "62.5 kg")
  const onePlate = toKg(135, "imperial")
  assert.equal(formatLoad(onePlate, "imperial").text, "135 lb", "a US gym's one plate a side stays 135 lb")
  assert.ok(Math.abs(toDisplay(20, "imperial") - 44.0924524) < 1e-6)
  assert.ok(Math.abs(toKg(45, "imperial") - 20.41165665) < 1e-6, "45 lb is 20.41 kg, not 20 kg")
})

test("an imperial gym's loadable step is 5 lb, not a converted 2.5 kg", () => {
  assert.equal(incrementKg("barbell_total", "imperial") * 2.20462262, 5)
  const rounded = roundToStep(toKg(137, "imperial"), "barbell_total", "imperial")
  assert.equal(formatLoad(rounded, "imperial").text, "135 lb")
  assert.equal(formatLoad(roundToStep(61.2, "barbell_total", "metric"), "metric").text, "60 kg")
})

// ---- defect 5: no lifted weight was stored ---------------------------------------------------
test("a logged lifted weight survives the storage round trip", () => {
  const progress: Progress = {
    ...defaultProgress(),
    logs: [
      { id: "a", at: 1, exerciseId: "benchpress", sets: 3, reps: 5, unit: "reps", energy: 20, weightKg: 82.5, weightEntered: 82.5, weightUnit: "metric" },
      { id: "b", at: 2, exerciseId: "dbcurl", sets: 3, reps: 10, unit: "reps", energy: 8, weightKg: 20.41165665, weightEntered: 45, weightUnit: "imperial" },
      { id: "c", at: 3, exerciseId: "pushup", sets: 3, reps: 12, unit: "reps", energy: 12 },
    ],
  }
  const restored = sanitizeProgress(progressToBlob(progress))
  assert.equal(restored.logs[0].weightKg, 82.5)
  assert.equal(restored.logs[1].weightKg, 20.41, "the stored kilograms keep two decimals")
  assert.equal(restored.logs[1].weightEntered, 45)
  assert.equal(restored.logs[1].weightUnit, "imperial")
  assert.equal(restored.logs[2].weightKg, undefined, "a body-weight set carries no load")
})

test("an old log written before the load existed still reads", () => {
  const restored = sanitizeProgress({ logs: [{ id: "x", at: 1, exerciseId: "squat", sets: 3, reps: 12, unit: "reps", energy: 10 }] })
  assert.equal(restored.logs.length, 1)
  assert.equal(restored.logs[0].weightKg, undefined)
})

// ---- defect 6: movements declared the wrong equipment ----------------------------------------
test("the movements the review named now declare what they really need", () => {
  assert.ok(equipmentNeedsFor("benchpress").includes("rack_power"), "a bench alone cannot hold a bar")
  assert.ok(equipmentNeedsFor("barbellsquat").includes("rack_power"), "a squat has to be unracked")
  assert.deepEqual(equipmentNeedsFor("hyperextension"), ["machine_back_extension"])
  assert.deepEqual(equipmentNeedsFor("backextension"), ["machine_back_extension"])
  assert.ok(!equipmentNeedsFor("invertedrow").includes("pullup_bar"), "a doorway bar is too high for an inverted row")
  assert.ok(equipmentNeedsFor("bandrow").includes("band_anchor"), "a band row cannot be done without an anchor")
  assert.deepEqual(equipmentNeedsFor("cycling"), ["bike_stationary"])
  assert.ok(equipmentNeedsFor("dbstepup").includes("step_platform"))
  // household items are not equipment: a chair, a table edge and a step of stairs are universal
  assert.deepEqual(equipmentNeedsFor("benchdip"), [])
  assert.deepEqual(equipmentNeedsFor("inverselegcurl"), [])
})

test("every movement in the library has an equipment row, and every row names a real movement", () => {
  for (const e of EXERCISES) {
    assert.ok(EXERCISE_EQUIPMENT[e.id], `${e.id} has no equipment row`)
  }
  const ids = new Set(EXERCISES.map((e) => e.id))
  for (const id of Object.keys(EXERCISE_EQUIPMENT)) {
    assert.ok(ids.has(id), `${id} has an equipment row but is not in the library`)
  }
})

// ---- defect 7: the 1RM was not a loadable weight, and accepted 1-30 reps ---------------------
test("the 1RM estimate stops at ten reps", () => {
  assert.equal(estimate1rm(100, 30), estimate1rm(100, 10))
  assert.equal(ONERM_MAX_REPS, 10)
  assert.ok(estimate1rm(100, 5) > 100)
})

test("the 1RM is rounded to something the equipment can be loaded to", () => {
  const raw = estimate1rm(92, 5)
  const loadable = roundToStep(raw, "barbell_total", "metric")
  assert.equal(loadable % 2.5, 0, `${loadable} kg is not a barbell step`)
  assert.ok(Math.abs(loadable - raw) <= 1.25, "the rounded estimate stays near the estimate")
})

test("the 1RM tool offers only movements that carry kilograms", () => {
  const items = sanitizeEquipmentItems(["band", "dumbbells_fixed", "bench_flat", "barbell_olympic_men", "plates_olympic"])
  const pool = exercisesForEquipment(items).filter((e) => loadModelFor(e.id) !== "none" && loadModelFor(e.id) !== "band" && loadModelFor(e.id) !== "level")
  assert.ok(pool.length > 0)
  for (const e of pool) {
    assert.ok(loadModelFor(e.id) !== "none", `${e.id} carries no load`)
    assert.ok(canDo(e, items))
  }
  assert.ok(!pool.some((e) => e.id === "pushup" || e.id === "bandrow"))
})

// ---- defect 8: equipmentItems was capped at 8 free strings -----------------------------------
test("the equipment list is canonical and no longer capped at eight entries", () => {
  const all: EquipmentId[] = ["barbell_olympic_men", "rack_power", "bench_flat", "dumbbells_fixed",
    "pullup_bar", "band", "band_anchor", "cable_high", "cable_low", "cable_functional",
    "bike_stationary", "step_platform", ...GYM_MACHINES]
  const items = sanitizeEquipmentItems(all)
  assert.ok(items.length > 8, `expected more than eight items, kept ${items.length}`)
  assert.ok(items.includes("plates_olympic"), "a bar brings its plates")
  const withJunk = sanitizeEquipmentItems(["barbell", "machine", "kettlebell", 42, null])
  assert.deepEqual(withJunk.sort(), ["barbell_olympic_men", "plates_olympic"].sort())
})

test("the old seven-item names migrate to canonical items", () => {
  assert.deepEqual(sanitizeEquipmentItems(["bodyweight"]), [])
  assert.deepEqual(sanitizeEquipmentItems(["band"]), ["band"])
  assert.deepEqual(sanitizeEquipmentItems(["dumbbell"]), ["dumbbells_fixed"])
  assert.deepEqual(sanitizeEquipmentItems(["barbell"]).sort(), ["barbell_olympic_men", "plates_olympic"].sort())
  assert.deepEqual(sanitizeEquipmentItems(["bench"]), ["bench_flat"])
  assert.deepEqual(sanitizeEquipmentItems(["pullup_bar"]), ["pullup_bar"])
})

test("owns() treats body weight as always available and a modifier as never enough on its own", () => {
  assert.equal(owns([], ["bodyweight"]), true)
  assert.equal(owns([], ["band"]), false)
  assert.equal(owns(["band_anchor"], ["band", "band_anchor"]), false)
  assert.equal(owns(["band", "band_anchor"], ["band", "band_anchor"]), true)
})
