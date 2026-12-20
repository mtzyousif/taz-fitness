/**
 * Entitlements: one question, one place the feature list is declared, and no screen that knows
 * what a subscription is.
 *
 * The rule this exists to keep: a screen asks `can(profile, surface)` and gets an answer. It does
 * not read a tier, compare plan names, or know that a paid tier exists. When prices are set - and
 * they have not been, so nothing here mentions one - the change is data, not a screen rewrite.
 *
 * Two of the five features are not whole-feature gates, and that is why the unit here is a
 * SURFACE rather than a feature:
 *
 *  - `injury_plan` splits. The single exercise swap that protects an injured region stays free,
 *    because safety is never behind a paywall. The plan rebuilt around the injury is paid.
 *  - `bmi_with_shape` splits. The BMI number is arithmetic and stays free; the sentence that
 *    reads it against the user's own distribution is paid.
 *
 * The default resolves to entitled for every profile, so the gates are live from the first day
 * and turning them on later is one constant.
 */
import type { Profile } from "./data"

export type FeatureKey =
  | "load_calculator"
  | "bmi_with_shape"
  | "segmental"
  | "adaptive_plan"
  | "injury_plan"

/** A surface is the thing a screen is about to show. Screens ask about surfaces. */
export type SurfaceKey =
  | "load_calculator"
  | "bmi_number"
  | "bmi_reading"
  | "segmental_map"
  | "adaptive_plan"
  | "injury_swap"
  | "injury_plan"

export type Tier = "free" | "premium"

export interface SurfaceDef {
  /** the feature this surface belongs to */
  feature: FeatureKey
  /** the tier that unlocks it */
  tier: Tier
}

/**
 * The one declaration. A surface that is not here cannot be asked about, which is what stops a
 * screen inventing a gate of its own.
 */
export const SURFACES: Record<SurfaceKey, SurfaceDef> = {
  load_calculator: { feature: "load_calculator", tier: "premium" },
  bmi_number: { feature: "bmi_with_shape", tier: "free" },
  bmi_reading: { feature: "bmi_with_shape", tier: "premium" },
  segmental_map: { feature: "segmental", tier: "premium" },
  adaptive_plan: { feature: "adaptive_plan", tier: "premium" },
  injury_swap: { feature: "injury_plan", tier: "free" },
  injury_plan: { feature: "injury_plan", tier: "premium" },
}

/** The names the screens use, for the surfaces that need one. */
export const FEATURE_LABELS: Record<FeatureKey, { ar: string; en: string }> = {
  load_calculator: { ar: "وزن التمرين", en: "load calculator" },
  bmi_with_shape: { ar: "BMI مقروء على توزيع جسمك", en: "BMI read against your shape" },
  segmental: { ar: "تحليل الأجزاء", en: "body composition" },
  adaptive_plan: { ar: "الخطة اللي بتتغيّر", en: "the plan that changes" },
  injury_plan: { ar: "التمرين حوالين الإصابة", en: "training around an injury" },
}

/**
 * Until the owner sets a price and a checkout, every profile is entitled. Flipping this to
 * "free" is the whole of turning the tier on; no screen changes.
 */
export const DEFAULT_TIER: Tier = "premium"

export function tierOf(profile: Pick<Profile, "entitlement"> | null | undefined): Tier {
  return profile?.entitlement === "free" ? "free" : DEFAULT_TIER
}

/** The single question a screen asks. */
export function can(profile: Pick<Profile, "entitlement"> | null | undefined, surface: SurfaceKey): boolean {
  const def = SURFACES[surface]
  if (!def) return false
  if (def.tier === "free") return true
  return tierOf(profile) === "premium"
}

/** For a screen that lists what a feature includes, without letting it decide anything. */
export function surfacesOf(feature: FeatureKey): SurfaceKey[] {
  return (Object.keys(SURFACES) as SurfaceKey[]).filter((s) => SURFACES[s].feature === feature)
}
