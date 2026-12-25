# 2026-12-25 — Starting loads: what the first session weighs, and where that number comes from

The user's instruction (25 Dec, app chat): the weight must follow the trainee's level, age, sex,
target muscle and exercise type, and a machine's weight is not a dumbbell's or a bar's. Take the
standard information from training references, not personal estimates. Their 2.5 kg / 5 kg
examples are illustrations of a light start, not a universal table.

## The decision

`lib/coach/starting-load.ts` returns one of four things, and never an invented kilogram:

| Case | Answer | Basis |
| --- | --- | --- |
| Beginner on a barbell | the empty bar: 20 kg men's, 15 kg women's (15 when unanswered) | implement floor |
| Beginner on dumbbells | 2.5 kg per hand, the lightest pair on a standard rack | implement floor |
| Any level on a machine | a calibration on the stack: lightest plate, one plate at a time, log the number | no number |
| Trained on a movement with a published ratio | the load model's own number, unchanged and still provisional | published ratio |
| No published ratio at any level | a calibration, with the plan's rep target and no number | no number |

Guards, in order: missing equipment → unavailable; a marked joint → blocked; a screening red flag
→ refer; bodyweight or timed movement → no load to set; a clinician ceiling caps any number.

## Why each part is shaped that way

- **The equipment owns the number, not the person.** A bar has a standard weight (IWF: 20 kg men's,
  15 kg women's). A rack has a standard step (5 lb / 2.5 kg). A stack does not: published plates run
  5–25 lb across 110 machines, many have add-ons, and a pulley changes what the number means. So a
  machine gets a procedure, never a converted kilogram.
- **Sex does not multiply.** The published ratio rows are already per sex; sex only decides which
  competition bar exists.
- **Age does not multiply a floor.** It changes the rep target: 10–15 for a beginner over 60 (NSCA
  2019), 6–12 under 18, otherwise 8–12 (ACSM 2009 novice). On the ratio path the load model's own
  age factor still applies, unchanged.
- **The muscle group does not scale a start.** It selects the published ratio family where one
  exists (a curl's norm is not a squat's) and it sets the size of the next step (ACSM: 2–10%, smaller
  for small muscles). It does not move the first weight.
- **A beginner does not open at the ratio estimate.** An 80 kg untrained male's squat estimate is
  30 kg; the first session opens at the 20 kg bar instead, which is what standard novice programmes
  do, and the app's own mechanism replaces the prior with the user's first logged set.
- **Below the bar, say so.** When the estimate sits under the bar, the card says the bar may be too
  heavy and points to a lighter bar or dumbbells.

## Sources (registry: `lib/coach/starting-load-sources.ts`)

1. ACSM 2026 position stand, *Resistance Training Prescription…: An Overview of Reviews*, MSSE
   58(4):851–872 — updates the 2009 stand; hypertrophy unaffected by load 30–100% 1RM or by machine
   vs free weight. https://pmc.ncbi.nlm.nih.gov/articles/PMC12965823/
2. ACSM 2009 position stand, *Progression Models in Resistance Training for Healthy Adults*, MSSE
   41(3):687–708 — novice 8–12 RM; 2–10% load increases, smaller for small muscles.
   https://pubmed.ncbi.nlm.nih.gov/19204579/
3. NSCA 2019 position statement, *Resistance Training for Older Adults*, JSCR 33(8):2019–2052 —
   beginners 10–15 reps at a lower resistance, begin at a tolerated resistance, machines suit
   beginners. https://pubmed.ncbi.nlm.nih.gov/31343601/
4. IWF equipment — men's bar 20 kg, women's bar 15 kg. https://iwf.sport/weightlifting_/equipment/
5. StrongLifts 5×5 quick start — novices start the squat, bench and press with the empty bar; a
   lighter bar or dumbbells when the bar is too heavy.
   https://stronglifts.com/stronglifts-5x5/workout-program/
6. Skelcore — industry-standard commercial dumbbell set 5–100 lb in 5 lb increments.
   https://www.skelcore.com/guides/whats-industry-standard-commercial-dumbbell
7. VPRAVA — published weight-stack plates 5–25 lb across 110 machines, add-ons, pulley ratios.
   https://vprava.me/guides/weight-stack-increments

## Also fixed in this slice

The weight field could not accept a decimal: typing `2.5` stored 25 kg, because the controlled input
rewrote "2." to "2" between keystrokes. With a 2.5 kg starting weight that is a wrong record, not a
cosmetic bug. The field now keeps the typed text and parses it, and the browser test proves
`loadKg: 2.5` in storage.

## Not in this slice

- The load tool's own card (`components/taz/load-tool.tsx`) still uses the load model's `start_light`
  state for movements with no ratio; it does not yet show the equipment-specific calibration.
- No new model, no new AI claim, no change to the progression loop, no main merge, no publication.
