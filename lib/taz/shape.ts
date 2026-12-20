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
 * The band changes the plan far more than the load: the load adjustment is worth 20-29% of the
 * opening set and survives exactly one session, because the calibration set replaces the prior
 * with the user's own number. The exercise selection change lasts months. So the screen is not
 * designed around moving the weight.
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
  /** waist width of the diagram silhouette, as a fraction of shoulder width */
  diagram: number
  label: Record<Lang, string>
}

export const BODY_SHAPES: ShapeBand[] = [
  {
    id: "lean",
    diagram: 0.58,
    label: { en: "Lean", ar: "بنية خفيفة", zh: "偏瘦", es: "Delgado", hi: "दुबली बनावट", fr: "Mince" },
  },
  {
    id: "average",
    diagram: 0.72,
    label: { en: "Average", ar: "بنية متوسطة", zh: "匀称", es: "Media", hi: "सामान्य बनावट", fr: "Moyenne" },
  },
  {
    id: "heavier",
    diagram: 0.86,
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
