# Decision: the body-shape band has exactly two jobs, and load is not one of them

Date: 2026-12-20. Decided by the load specialist and the owner.

## Decision

The three shape bands (lean, average, heavier) do **not** move any weight, and they do
inform how BMI is read. Both halves of that sentence are recorded here, next to each other,
on purpose: they were briefly true in different combinations during the day, and the whole
point of this file is that nobody reconnects them by accident.

## What the band does

1. **Exercise selection and the plan.** A heavier band prefers supported and machine
   variations and short carries over deep axial loading (TRAINING-LOAD-SPEC §4.3). This is
   selection, not load.
2. **How BMI is read.** A BMI of 27 with a lean band and a BMI of 27 with a heavier band are
   different messages, and the BMI calculator says so instead of printing a pass.

## What the band does not do

It does not change the weight on any card, and it cannot restore a tier. BMI >= 30 drops the
prior one tier and that is the only downward adjustment in the model. The band used to cancel
that drop for a lean answer, and on one path it doubled a beginner's opening bench press.

The reasons, in the specialist's words as recorded in the commit that removed it:

- No guideline in the spec contains a body-shape-to-load formula.
- The BMI downgrade is itself labelled CONVENTION, so it cannot be defended as a rule and
  then adjusted by a second convention on top.
- The 2026 ACSM stand explicitly excludes obesity from the population it covers, so it can
  neither support nor oppose the adjustment.
- The muscular case the lean override was written for is already answered by the
  training-history question, so restoring a tier on a shape answer double-counts the same
  fact.
- The prior it would adjust is a one-session placeholder that the first logged set replaces.

## Where it lives

- The exclusion: `priorTier()` in `lib/taz/load.ts`, with the reason in its comment, and the
  assertion in `tools/load-model-check.mjs` that a lean shape cannot restore a tier.
- The selection job: `lib/coach/engine.ts` (available exercises) and the plan.
- The BMI reading: the BMI calculator, when it lands.

## Copy limits that travel with the band

Never describe it as body fat, a BMI or a health assessment; never show it back as a label on
the profile; never use it in a notification; never let it cap progression or a personal best.
It is an input to a calculation, not an identity.
