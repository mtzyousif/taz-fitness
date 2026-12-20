/**
 * Body shape: three bands, one field, read by the plan, the exercise selection and the figure.
 *
 * The load specialist's answer (TRAINING-LOAD-SPEC §4.5) is narrower than a slider: lean,
 * average, heavier, no percentage. Height and weight already give BMI and BMI carries the
 * magnitude, so a fourth band or a number would duplicate it or invent precision the user does
 * not have.
 *
 * What the band is for. It is not a second input to the load. It is a check on the BMI rule,
 * and its most valuable job is cancelling a false positive: a muscular 95 kg man has BMI 31,
 * would be downgraded a tier and handed an easier programme, which is wrong and insulting. A
 * lean answer cancels that downgrade. The same answer catches the opposite case, someone under
 * BMI 30 carrying more fat than muscle, where a prior built on bodyweight overstates strength.
 *
 * The band does not move load at all. It did briefly, and the specialist removed it on the
 * same day: no guideline contains a body-shape-to-load formula, and on one path a lean answer
 * cancelled the BMI downgrade and doubled a beginner's opening bench. What the band does is
 * exercise selection and how BMI is read. See docs/decisions/2026-12-20-shape-band-jobs.md,
 * which records both halves so nobody reconnects them by accident.
 *
 * Copy limits, from the same section: never describe it as body fat, a BMI or a health
 * assessment; never show it back as a label on the profile; never use it in a notification;
 * never let it cap progression or a personal best; it never replaces the health questions.
 *
 * Arabic names are authored, not translated, and are still to be read by a native speaker of
 * the region before they ship. They describe build, never a condition.
 */
import type { Lang } from "@/lib/taz/i18n"

export type BodyShape = "lean" | "average" | "heavier"

export interface ShapeBand {
  id: BodyShape
  /** proportions of the picker diagram, in the 80 x 96 viewBox. They differ per band on
   *  purpose: the picture is how the user recognises themselves. */
  head: number
  shoulder: number
  waist: number
  hip: number
  limb: number
  arm: number
  leg: number
  label: Record<Lang, string>
}

export const BODY_SHAPES: ShapeBand[] = [
  {
    id: "lean",
    head: 7.5, shoulder: 29, waist: 19, hip: 24, limb: 4.5, arm: 30, leg: 8,
    label: { en: "Lean", ar: "بنية خفيفة", zh: "偏瘦", es: "Delgado", hi: "दुबली बनावट", fr: "Mince" },
  },
  {
    id: "average",
    head: 8, shoulder: 34, waist: 26, hip: 30, limb: 5.5, arm: 31, leg: 10,
    label: { en: "Average", ar: "بنية متوسطة", zh: "匀称", es: "Media", hi: "सामान्य बनावट", fr: "Moyenne" },
  },
  {
    id: "heavier",
    head: 8.5, shoulder: 40, waist: 34, hip: 38, limb: 7, arm: 32, leg: 12,
    label: { en: "Heavier", ar: "بنية أكبر", zh: "偏壮", es: "Más amplia", hi: "भारी बनावट", fr: "Plus forte" },
  },
]

/** The middle band, and the one a user who skips the question gets. Never preselect lean. */
export const DEFAULT_BODY_SHAPE: BodyShape = "average"

export function isBodyShape(v: unknown): v is BodyShape {
  return typeof v === "string" && BODY_SHAPES.some((b) => b.id === v)
}

export function shapeBand(id: BodyShape | undefined): ShapeBand {
  return BODY_SHAPES.find((b) => b.id === id) ?? BODY_SHAPES.find((b) => b.id === DEFAULT_BODY_SHAPE)!
}

export function shapeLabel(id: BodyShape | undefined, lang: Lang): string {
  const band = shapeBand(id)
  return band.label[lang] ?? band.label.en
}

/**
 * What the band does to the prior's training tier, for the load model to call.
 *
 *   0  no change: average follows the BMI rule on its own
 *  -1  one tier down: a heavier build opens lighter (§4.2)
 *
 * A lean answer cancels the BMI >= 30 downgrade, which is the case the band exists for. The
 * calibration set overrides all of this inside one session, and the user's own numbers win.
 */
export function shapeTierAdjust(shape: BodyShape | undefined): 0 | -1 {
  return shapeBand(shape).id === "heavier" ? -1 : 0
}

/**
 * The other half of the check: a lean answer cancels the BMI >= 30 downgrade. The BMI rule
 * itself belongs to the load model; this only says whether the shape answer overrides it.
 */
export function shapeCancelsBmiDowngrade(shape: BodyShape | undefined): boolean {
  return shapeBand(shape).id === "lean"
}
