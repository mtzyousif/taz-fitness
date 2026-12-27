/**
 * The unowned-equipment log.
 *
 * The library and the plan drop a movement the user's kit cannot do, which is correct - but until
 * now they dropped it silently. Someone who ticked nothing, or ticked half their gym, saw a shorter
 * list and a shorter plan with no way to learn why: the omission looked like a bug or a missing
 * feature. This module is the record of what was left out and what would bring it back, computed
 * from the same requirement table the filter uses, so the explanation cannot drift from the
 * behaviour it explains.
 *
 * It reports equipment only. A movement excluded by the user's level or by an injury is not an
 * equipment exclusion and must not be blamed on their kit.
 */
import type { EquipmentId } from "./equipment"
import { EXERCISES } from "./data"
import { exerciseEquipment } from "./exercise-equipment"

export interface EquipmentExclusion {
  exerciseId: string
  /** everything the movement needs */
  needs: EquipmentId[]
  /** the part of it the user does not own, which is the reason it is missing */
  missing: EquipmentId[]
}

export interface EquipmentUnlock {
  item: EquipmentId
  /** movements that item alone would open, everything else about them already owned */
  unlocks: number
}

export interface ExclusionReport {
  /** movements the library holds but this kit cannot do, and why */
  excluded: EquipmentExclusion[]
  /** the items that would open movements on their own, biggest first */
  unlocks: EquipmentUnlock[]
  /** how many movements are out of reach */
  total: number
}

/** Every movement the user's equipment rules out, with what is missing. */
export function equipmentExclusions(owned: readonly EquipmentId[]): EquipmentExclusion[] {
  const out: EquipmentExclusion[] = []
  for (const exercise of EXERCISES) {
    const needs = exerciseEquipment(exercise.id).needs.filter((n) => n !== "bodyweight")
    if (needs.length === 0) continue
    const missing = needs.filter((n) => !owned.includes(n))
    if (missing.length === 0) continue
    out.push({ exerciseId: exercise.id, needs, missing })
  }
  return out
}

/**
 * One item, one click: the items whose absence is the only thing standing between the user and a
 * movement. A pair of items that only work together (a bar and a rack) is not counted for either
 * on its own, which is why this counts sole missing items rather than "needs this item".
 */
export function equipmentUnlocks(owned: readonly EquipmentId[]): EquipmentUnlock[] {
  const counts = new Map<EquipmentId, number>()
  for (const ex of equipmentExclusions(owned)) {
    if (ex.missing.length !== 1) continue
    const item = ex.missing[0]
    counts.set(item, (counts.get(item) ?? 0) + 1)
  }
  return Array.from(counts.entries())
    .map(([item, unlocks]) => ({ item, unlocks }))
    .sort((a, b) => b.unlocks - a.unlocks)
}

export function exclusionReport(owned: readonly EquipmentId[]): ExclusionReport {
  const excluded = equipmentExclusions(owned)
  return { excluded, unlocks: equipmentUnlocks(owned), total: excluded.length }
}

/**
 * The part of the log that bears on a set of body regions, which is how a session's own omissions
 * are explained: a lower-body day that leaves out the leg press is worth saying out loud.
 */
export function exclusionsForRegions(
  report: ExclusionReport,
  regions: readonly string[],
): EquipmentExclusion[] {
  if (regions.length === 0) return report.excluded
  const wanted = new Set(regions)
  return report.excluded.filter((ex) => {
    const exercise = EXERCISES.find((e) => e.id === ex.exerciseId)
    return Boolean(exercise?.regions.some((r) => wanted.has(r)))
  })
}
