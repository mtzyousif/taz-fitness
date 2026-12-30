/**
 * The equipment with no owner, written down.
 *
 * The equipment model fixed the first defect it found: a gym user was granted all twelve machines
 * and three cable stations as one item. What it did not fix, and cannot fix by adding items, is
 * that the catalogue and the equipment list do not line up in two directions. This file is the
 * record of both, so the gap is a known entry in the data rather than a silent grant:
 *
 *  1. PIECES THE EXERCISES NAME THAT NO ITEM CARRIES. A movement's instructions tell the user to
 *     put their feet on a chair or their hands on the floor. Nothing in EQUIPMENT owns a chair or
 *     a floor, and nothing should: they are in every room, and requiring them would hide a push-up
 *     from everyone. They are listed here so the omission reads as a decision.
 *
 *  2. ITEMS NO MOVEMENT NEEDS. Eight of the forty items are named by no movement's `needs` or
 *     `optional`. Three are deliberate - the floor, the adjustable dumbbell equivalence, and the
 *     collars modifier. Five are not: a 1-inch home bar, a women's Olympic bar, an adjustable
 *     bench, a squat stand and a functional trainer are real kit that no movement accepts, so a
 *     user who owns only those is told they are missing the men's Olympic bar, the flat bench, the
 *     power rack and the low pulley. That is the same defect as granting everything, in the other
 *     direction: silently DENIED instead of silently granted. Nothing here changes behaviour; the
 *     entry is the evidence for the fix.
 *
 * The lists are checked against the live tables in tests/equipment-orphans.test.ts, so an item or a
 * movement added later fails the test until this record is updated. Nothing in the app imports the
 * data below; it is a record, not a rule.
 */
import { EQUIPMENT, type EquipmentId } from "./equipment"
import { EXERCISE_EQUIPMENT } from "./exercise-equipment"

/** A piece the exercise set names in its own words, with no item that could own it. */
export interface UnownedPiece {
  /** what the instructions call it */
  piece: string
  /** the movements whose text names it */
  movements: string[]
  /** why no item carries it, or what it would take to carry one */
  why: string
}

export const UNOWNED_PIECES: UnownedPiece[] = [
  {
    piece: "the floor",
    movements: ["pushup", "scapulapushup", "pikepushup", "declinepushup", "superman", "bearcrawl", "splitsquat", "barbelldeadlift", "hyperextension"],
    why: "In every room. Requiring it would gate a push-up behind an item nobody fails to own, and the plan would read as if the movement needed kit.",
  },
  {
    piece: "a chair",
    movements: ["chairdip", "benchdip", "declinepushup"],
    why: "A household substitute for bench_flat. Both dips and the decline push-up carry bench_flat as `optional` and nothing as `needs`, so a chair and a bench are interchangeable and neither gates the movement.",
  },
  {
    piece: "a table edge, a sofa or a bed",
    movements: ["inverselegcurl"],
    why: "The heels hook under anything at bench height. bench_flat is `optional` on the movement for exactly this reason; a separate item would be a toggle that changes nothing.",
  },
]

/**
 * Why an item is named by no movement. Five entries are deliberate; the four marked GAP are the
 * ones that deny a user kit they actually own.
 */
export interface UnneededItem {
  id: EquipmentId
  kind: "deliberate" | "gap"
  why: string
}

export const UNNEEDED_ITEMS: UnneededItem[] = [
  { id: "bodyweight", kind: "deliberate", why: "The floor. satisfies() returns true for it, so no movement has to name it." },
  { id: "dumbbells_adjustable", kind: "deliberate", why: "No movement names the adjustable kind: they name dumbbells_fixed and EQUIVALENT makes an adjustable set satisfy it. That is the intended shape, not a gap." },
  { id: "barbell_standard_1in", kind: "gap", why: "Every barbell movement names barbell_olympic_men. A lifter with a 1-inch home bar and its plates is told they are missing a bar they have, which is the most likely kit in a home gym." },
  { id: "barbell_olympic_women", kind: "gap", why: "Every barbell movement names the men's 20 kg bar. A lifter with only a 15 kg bar is told they are missing a bar they have. The fix is a bar equivalence in EQUIVALENT, not a new item." },
  { id: "bench_adjustable", kind: "gap", why: "dbbenchpress, dbfly and dbpullover all name bench_flat. An adjustable bench set flat does the same job, so the same movement is denied to a user who owns one." },
  { id: "rack_squat_stand", kind: "gap", why: "barbellsquat and invertedrow name rack_power. A squat stand holds a bar at the same height and is not accepted." },
  { id: "cable_functional", kind: "gap", why: "cablerow needs cable_low and cablepushdown needs cable_high. A functional trainer with two adjustable pulleys can do both and is accepted for neither." },
  { id: "collars_iwf", kind: "deliberate", why: "A modifier (`modifier: true`) that never unlocks a movement on its own; it changes the collar load model, not access." },
]

/** Every item the live table names that no movement's needs or optional lists carry. */
export function itemsNoMovementNeeds(): EquipmentId[] {
  const named = new Set<string>()
  for (const row of Object.values(EXERCISE_EQUIPMENT)) {
    for (const id of row.needs) named.add(id)
    for (const id of row.optional ?? []) named.add(id)
  }
  return EQUIPMENT.map((e) => e.id).filter((id) => !named.has(id))
}

/** The movements that name a piece in their own text, by the piece's own wording. */
export function movementsNamingPiece(piece: UnownedPiece): string[] {
  return piece.movements.filter((id) => id in EXERCISE_EQUIPMENT)
}

/** One line per gap, for a log line or a build report. Empty means the record matches the data. */
export function unownedReport(): string[] {
  const lines: string[] = []
  const live = new Set(itemsNoMovementNeeds())
  for (const entry of UNNEEDED_ITEMS) {
    if (live.has(entry.id) && entry.kind === "gap") lines.push(`gap: ${entry.id} - ${entry.why}`)
  }
  for (const id of live) {
    if (!UNNEEDED_ITEMS.some((entry) => entry.id === id)) lines.push(`unrecorded: ${id} is named by no movement and is not in this log`)
  }
  for (const piece of UNOWNED_PIECES) lines.push(`no item: ${piece.piece} - ${piece.movements.length} movements`)
  return lines
}
