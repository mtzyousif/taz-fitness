/**
 * The unowned-equipment log, checked against the live tables.
 *
 * The log exists because two directions of gap are invisible in the data itself: a piece the
 * exercise text names that no item carries, and an item that no movement accepts. Each case here
 * fails the moment a movement or an item is added without the record being updated, which is the
 * point - the gap stays visible instead of drifting back into a silent grant.
 *
 *   npm test
 */
import { test } from "node:test"
import assert from "node:assert/strict"

import { EQUIPMENT_ID_SET } from "../lib/taz/equipment"
import { EXERCISE_EQUIPMENT } from "../lib/taz/exercise-equipment"
import { UNNEEDED_ITEMS, UNOWNED_PIECES, itemsNoMovementNeeds, movementsNamingPiece, unownedReport } from "../lib/taz/equipment-orphans"

test("every need a movement names is an item that exists", () => {
  for (const [id, row] of Object.entries(EXERCISE_EQUIPMENT)) {
    for (const need of [...row.needs, ...(row.optional ?? [])]) {
      assert.ok(EQUIPMENT_ID_SET.has(need), `${id} names ${need}, which is not an item`)
    }
  }
})

test("every item no movement names is recorded, and the record claims no item that is in fact named", () => {
  const live = itemsNoMovementNeeds().sort()
  const recorded = UNNEEDED_ITEMS.map((entry) => entry.id).sort()
  assert.deepEqual(recorded, live, "the unowned-equipment log and the live tables disagree")
})

test("the five gaps are recorded as gaps and not as deliberate omissions", () => {
  const gaps = UNNEEDED_ITEMS.filter((entry) => entry.kind === "gap").map((entry) => entry.id).sort()
  assert.deepEqual(gaps, ["barbell_olympic_women", "barbell_standard_1in", "bench_adjustable", "cable_functional", "rack_squat_stand"])
})

test("every movement a recorded piece names is a real movement", () => {
  for (const piece of UNOWNED_PIECES) {
    assert.ok(piece.movements.length > 0, `${piece.piece} names no movements`)
    assert.equal(movementsNamingPiece(piece).length, piece.movements.length, `${piece.piece} names a movement that does not exist`)
  }
})

test("the report lists the gaps and the pieces with no item", () => {
  const report = unownedReport()
  assert.equal(report.filter((line) => line.startsWith("gap: ")).length, 5)
  assert.equal(report.filter((line) => line.startsWith("no item: ")).length, UNOWNED_PIECES.length)
  assert.equal(report.filter((line) => line.startsWith("unrecorded: ")).length, 0)
})
