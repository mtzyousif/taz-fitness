/**
 * Entitlements: one question, one place the feature list is declared, and no screen that knows
 * what a subscription is.
 *
 * The rule this exists to keep: a screen asks `can(profile, surface)` and gets an answer. It does
 * not read a tier, compare plan names, or know that a paid tier exists.
 *
 * This build has one tier. There is no price, no checkout and nothing a person could buy, so
 * carrying a `free`/`premium` split shipped a promise nobody could keep: every surface answered
 * yes by default, which made the free half of `can()` unreachable code and left a tier in the
 * profile that no screen could set. So the split is gone rather than disabled. `can()` answers yes
 * for every declared surface, and it is still the one question a screen asks, so bringing a paid
 * tier back is one function and one field, not a rewrite of the screens.
 *
 * Two of the five features are not whole-feature gates, and that is why the unit here is a
 * SURFACE rather than a feature:
 *
 *  - `injury_plan` splits. The single exercise swap that protects an injured region is separate
 *    from the plan rebuilt around the injury.
 *  - `bmi_with_shape` splits. The BMI number is arithmetic; the sentence that reads it against the
 *    user's own distribution is the other surface.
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

export interface SurfaceDef {
  /** the feature this surface belongs to */
  feature: FeatureKey
}

/**
 * The one declaration. A surface that is not here cannot be asked about, which is what stops a
 * screen inventing a gate of its own.
 */
export const SURFACES: Record<SurfaceKey, SurfaceDef> = {
  load_calculator: { feature: "load_calculator" },
  bmi_number: { feature: "bmi_with_shape" },
  bmi_reading: { feature: "bmi_with_shape" },
  segmental_map: { feature: "segmental" },
  adaptive_plan: { feature: "adaptive_plan" },
  injury_swap: { feature: "injury_plan" },
  injury_plan: { feature: "injury_plan" },
}

/** The single question a screen asks. One tier, so the answer is yes for every declared surface. */
export function can(_profile: Pick<Profile, "bodyShape"> | null | undefined, surface: SurfaceKey): boolean {
  return Boolean(SURFACES[surface])
}

/** For a screen that lists what a feature includes, without letting it decide anything. */
export function surfacesOf(feature: FeatureKey): SurfaceKey[] {
  return (Object.keys(SURFACES) as SurfaceKey[]).filter((s) => SURFACES[s].feature === feature)
}
