# Decision: the segmental reading reports work done, and refuses to estimate composition

Date: 2026-12-21. Built assertion-first: `tools/segmental-check.mjs` was written before
`lib/taz/segmental.ts` and its refusal cases come first in the file.

## The claim it does not make

Body composition, segmental or otherwise, needs a measurement the app does not hold: no
circumference, no skinfold, no scan. A per-region muscle-mass or body-fat figure built from
height, weight, age and a self-reported build band would be invented, not estimated, and the
figure would carry a confidence the data cannot support. So the report has no percentage, no
mass, and no left/right claim: the log does not record which side worked, so "your left arm is
behind" would be a guess in a measurement's clothes. The check fails if any key in the report
offers one, and `composition: { supported: false, needs: "measurement" }` says so in the data.

What it prints instead is the question the record can answer: for each of the 22 layers, how much
direct work the week holds, against what the plan asked for.

## The three refusals

- `no_movement` - no movement in this profile's pool leads with that layer, so the app cannot say
  anything about it. Today that is `neck`, `rhomboids`, `hip-flexors` and `shins` for a beginner
  gym profile. Printing 0 would blame the person for the catalogue's gap.
- `not_in_plan` - the library can train it, this plan does not ask for it. Nothing to measure
  against.
- `no_log` - nothing logged in the window. One absence, not 22 zeros.

A band is printed only when all three are absent: `none` (planned, nothing logged), `short`
(under the plan), `met`, `over` (above the level's productive ceiling).

## Units and owners

- A set counts toward the layers a movement **leads** with: its strongest layer, or every layer
  tied at its strongest. Work a movement only assists is reported separately and never added, so a
  push-up cannot make the triceps look trained to the plan's standard. The record's own map is the
  owner of "leads".
- "What the plan asked for" is summed from the program the app built. The plan owns its
  prescription; this file only adds it up per layer instead of per session.
- "The level's target band" is the knowledge base's landmark, passed in, never re-derived. A band
  with a minimum, not a floor: the evidence is a graded dose-response, so nothing falls off a cliff
  at the bottom of it.
- The window is seven days because every number it compares against is weekly.

## Confidence, and why nothing is ever "high"

The log stores sets and reps, not load, so the intensity of a set is unknown. The ceiling is
`moderate`, reached only with three logged sessions across a full week of history; anything thinner
is `low`. The log's own age caps it: a three-day-old log inside a seven-day window has three days
of evidence and says so (`window.coveredDays`). Three sessions in two days is `low`, and the check
asserts exactly that.

## What building it found in the plan

For a 30-year-old, 80 kg, beginner, gym, three-day profile, the plan asks for work on **5 of the 22
layers** (lats 12 sets, quads 11, chest 4, glutes 3, lower-back 3) and on **4 of those 5 it asks for
less than the productive floor** the knowledge base sets for a beginner (8-12 sets per muscle per
week). The plan's own explanation to the user states that range while prescribing 4 sets for chest.

`planBelowRange` reports that as a fact about the plan, never as a fact about the person: a met week
stays met. It is the one number here that the owner should look at, because a segmental card can
only speak about the layers a plan actually asks for.

## What would unlock a real composition estimate

A tape measurement (waist, hip, thigh, arm, chest) with a published equation, or a DEXA/BIA reading
imported. Both need a collection surface the app does not have, and neither is in this module. The
report names `measurement` as what is missing so the card can say it instead of guessing.
