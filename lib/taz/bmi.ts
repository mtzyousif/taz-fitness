/**
 * BMI, and the reading of it against the body-shape band.
 *
 * Two things live here and they are gated differently on purpose:
 *
 *  - the NUMBER is arithmetic. Weight over height squared, nothing inferred, free to everyone.
 *  - the READING is the product. BMI cannot tell a 95 kg man who has trained for five years from
 *    a 95 kg man who has not, so the same number means different things at different builds. That
 *    sentence is what the premium surface sells, and it is the only place the shape band is read
 *    for this purpose (see docs/decisions/2026-12-20-shape-band-jobs.md).
 *
 * What this file refuses to do: print a body-fat percentage, call anyone healthy or unhealthy, or
 * present a band as a diagnosis. BMI is a population screening ratio, and the copy says so.
 */
import { bmi, type LoadInput } from "./load"

export type BmiBand = "under" | "normal" | "over" | "obese"

export interface BmiResult {
  /** the number, or null when height or weight is missing */
  value: number | null
  band: BmiBand | null
  /** the arithmetic that produced it, so the card can show it */
  terms: { weightKg: number; heightM: number } | null
}

/**
 * World Health Organization cut-offs, in kg/m². They are population screening bands, not a
 * statement about an individual, and the copy never presents them as one.
 */
export const BMI_CUTOFFS = { under: 18.5, over: 25, obese: 30 } as const

export function bmiBand(value: number): BmiBand {
  if (value < BMI_CUTOFFS.under) return "under"
  if (value < BMI_CUTOFFS.over) return "normal"
  if (value < BMI_CUTOFFS.obese) return "over"
  return "obese"
}

export function computeBmi(input: LoadInput): BmiResult {
  const h = input.body.heightCm
  const value = bmi(input)
  if (value === null || !h) return { value: null, band: null, terms: null }
  const rounded = Math.round(value * 10) / 10
  return { value: rounded, band: bmiBand(rounded), terms: { weightKg: input.weightKg, heightM: Math.round(h) / 100 } }
}

export type ReadingKey =
  | "normal_lean"
  | "normal_average"
  | "normal_heavier"
  | "over_average"
  | "over_heavier"
  | "over_lean"
  | "obese_heavier"
  | "obese_lean"
  | "under_lean"
  | "under_heavier"

/**
 * The reading: what the same number means at this build. The shape band is the input that makes
 * a normal BMI with a heavier build a different message from a normal BMI with a lean one, and
 * a BMI over 30 with a lean band a different message again - which is the case the band exists to
 * protect, because a muscular build reads as obese on the number alone.
 */
export function readingFor(band: BmiBand, shape: "lean" | "average" | "heavier" | undefined): ReadingKey {
  const s = shape ?? "average"
  if (band === "under") return s === "heavier" ? "under_heavier" : "under_lean"
  if (band === "normal") {
    if (s === "lean") return "normal_lean"
    if (s === "heavier") return "normal_heavier"
    return "normal_average"
  }
  if (band === "over") {
    if (s === "lean") return "over_lean"
    if (s === "heavier") return "over_heavier"
    return "over_average"
  }
  return s === "lean" ? "obese_lean" : "obese_heavier"
}
