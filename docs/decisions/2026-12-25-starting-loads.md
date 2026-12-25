# 2026-12-25 — The first session is a calibration, not a kilogram

The user's instruction (25 Dec, app chat): the weight must follow the trainee's level, age, sex,
target muscle and exercise type, and a machine's weight is not a dumbbell's or a bar's. Take the
standard information from training references, not personal estimates.

A first implementation (commit 0e97da6) read the equipment's standard weights — a 20 kg bar, the
lightest dumbbell on a rack — and printed them as the session's prescription, then told the user to
add a step. Review rejected it, correctly: an equipment standard describes the equipment, not what a
beginner can lift, and "add 5 kg" is a progression handed out before any performance was confirmed.

## The decision

`lib/coach/starting-load.ts` returns no starting kilogram. It returns a calibration:

| Case | Guidance |
| --- | --- |
| Barbell | the bar alone (a lighter bar if this one is too heavy), the movement rehearsed with no plates, then the smallest pair of plates at a time until the plan's reps are clean |
| Dumbbell | the lightest pair the person can control with clean form — not a fixed number, because racks differ — up one pair at a time |
| Machine | the lowest setting they can control, one increment at a time; its number is not another machine's and not a bar's or a dumbbell's |
| Band / other | the lightest resistance they can control, one step at a time |
| Bodyweight / holds | the movement; no load to set |
| The person's own measured set | that number, because it is confirmed performance — and a clinician's ceiling still caps it |

Every calibration ends with the same line: leave two or three reps in reserve, do not push to
failure on a first session. Progression stays where it was: after confirmed performance, one
equipment step, capped at 10% of the weight already handled.

## What deliberately does not happen

- **Sex does not select a bar.** No 20 kg / 15 kg split; both get the same guidance.
- **Age does not change a target.** The plan's own rep number is the target. The load model's
  existing age factors are untouched and belong to its own card, not to first-session guidance.
- **No ratio table becomes a first-session load.** The app's ratio tables have not been validated
  per population, exercise and implement for this purpose, so the starting-load module does not use
  them. The load tool keeps its own card, where the chain is shown and labelled an estimate.
- **No absolute kilogram and no unguarded increase** in any first-session sentence.

## Sources (registry: `lib/coach/starting-load-sources.ts`)

1. ACSM 2026 position stand, *Resistance Training Prescription…: An Overview of Reviews*, MSSE
   58(4):851–872 — updates the 2009 stand; load 30–100% 1RM, machine vs free weight and training to
   failure do not change hypertrophy. https://pmc.ncbi.nlm.nih.gov/articles/PMC12965823/
2. ACSM 2009 position stand, *Progression Models in Resistance Training for Healthy Adults*, MSSE
   41(3):687–708 — novice 8–12 RM; 2–10% increases once the reps are exceeded, smaller for small
   muscles. https://pubmed.ncbi.nlm.nih.gov/19204579/
3. NSCA 2019 position statement, *Resistance Training for Older Adults*, JSCR 33(8):2019–2052 —
   begin at a tolerated resistance, avoid sets to failure; machines suit beginners.
   https://pubmed.ncbi.nlm.nih.gov/31343601/
4. IWF equipment — a men's bar is 20 kg and a women's 15 kg: bars have standard weights, and gyms
   hold lighter ones, which is why the app names no bar as a beginner's weight.
   https://iwf.sport/weightlifting_/equipment/
5. StrongLifts 5×5 quick start — novices rehearse with the empty bar, add weight once it is easy,
   and use a lighter bar or dumbbells when the bar is too heavy.
   https://stronglifts.com/stronglifts-5x5/workout-program/
6. Skelcore — commercial dumbbell sets run in small fixed increments (5 lb), but the lightest pair
   and the step depend on the gym's set. https://www.skelcore.com/guides/whats-industry-standard-commercial-dumbbell
7. VPRAVA — published stack plates run 5–25 lb across 110 machines, with add-on weights; one
   machine's number is not another's. https://vprava.me/guides/weight-stack-increments

## One card on both surfaces

`components/taz/starting-card.tsx` renders the guidance on the exercise screen and inside the load
tool's no-ratio state, so the two surfaces cannot drift into two different answers.

## Also fixed in this slice

The weight field could not accept a decimal: typing `2.5` stored 25 kg, because the controlled input
rewrote "2." to "2" between keystrokes. The field now keeps the typed text and parses it; the browser
test proves `loadKg: 2.5` in storage.

## The eight-movement loophole, closed

The load tool could still print the load model's population estimate for the eight movements that
have a published ratio, and a provisional label does not stop a number being read as "what to
lift". So `personalizedNumberAllowed(basis, equipmentOwned)` now gates every user-facing number:
a number is shown only when it comes from the person's own measured set AND the movement's
equipment is actually available. A population estimate, at any level, on any implement, gets the
same calibration card the exercise screen shows, with a line saying why the estimate is not shown.
The load model itself is untouched, and its own 120 assertions still pass.

Where a plan exists, the plan's rep target is shown on the number card too ("Today's plan: 4 x 8"),
so the two surfaces cannot disagree about the target.

## Not in this slice

- No new model, no new AI claim, no change to the progression loop, no main merge, no publication.
