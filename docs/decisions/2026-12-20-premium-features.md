# Decision: the premium tier's five features, and two of them gate a part, not a screen

Date: 2026-12-20. Decided by the owner; recorded by the build lane before the entitlement
layer exists, so the keys do not drift from the design.

## The five features, as the screens name them

| Key (to be declared in the entitlement layer) | Arabic | English | Gate |
| --- | --- | --- | --- |
| `load_calculator` | وزن التمرين | load calculator | whole feature - built |
| `bmi_with_shape` | BMI مقروء على توزيع جسمك | BMI read against the shape band | **partial** - the number is free, the reading is paid |
| `segmental` | تحليل الأجزاء | body composition, segmental | whole feature - the training reading is built (`lib/taz/segmental.ts`); composition itself needs a measurement the app does not hold |
| `adaptive_plan` | الخطة اللي بتتغيّر | the plan that changes (monthly review is its second surface) | whole feature - built (`adaptivePlanView`) |
| `injury_plan` | التمرين حوالين الإصابة | training around an injury | **partial** - the single swap is free, the rebuilt plan is paid and built (`injuryPlanView`) |

## Why two of the five are not whole-feature gates

- **Safety is never behind a paywall.** The single exercise swap that protects an injured
  region stays free. What is paid is the plan rebuilt around the injury.
- **The gate sits on the value added, not the card.** BMI's number is arithmetic and stays
  free and visible; the sentence that pairs it with the user's own distribution is the paid
  part.

## What this means for the layer's shape

A single "is this feature on" answer is not enough. The layer needs to answer for a *surface*
within a feature as well as for the feature, so the caller asks about the thing it is about
to show. Build for that from the start; if the shape is wrong, it should fail a test rather
than a release.

## Standing constraints

- No prices anywhere. The owner has not decided them, so the app does not imply them.
- The default resolves to entitled for every profile, so the gates are live from the start
  and flipping the default later is a data change, not a refactor.
- No screen reads subscription state directly; screens ask the layer.

## Update, 2026-12-21: a declared surface must have an implementation

`injury_plan` and `adaptive_plan` were declared here before anything produced them. Both are now
implemented in `lib/taz/premium.ts` - the rebuilt plan as a difference from the plan without the
injury, and the plan's change record (deload week plus the two plan adjustments) - and
`SURFACE_IMPL` names the module and export behind every declared surface. That table is typed
`Record<SurfaceKey, ...>`, so declaring a surface without naming an implementation fails `tsc`
(TS2741), and `npm run check:premium` fails if a named export does not resolve to a function.
