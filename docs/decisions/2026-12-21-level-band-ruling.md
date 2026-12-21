# Ruling: the level band, not the plan's volume, and what follows for coverage

Date: 2026-12-21. Ruled by the prescription lane (§6.6 of the training-load spec), relayed by the
main agent. This file exists so the ruling is in the repository, not only in a conversation.

## The ruling

The knowledge base was the wrong side of the contradiction the segmental module reported. The
8-12 sets per muscle per week it carried for a beginner is a trained-lifter hypertrophy target, not
a beginner minimum. ACSM's novice recommendation is one to three sets per exercise at two to three
sessions a week, which with one exercise per muscle per session is 2-9 sets per muscle per week. On
the tested profile the plan's chest at 4 and glutes at 3 sit inside that band, and lats at 12 and
quads at 11 sit above the top of it. Nothing was under-dosed.

## What changed here

- `knowledge.volume.setsPerWeek` is now the level band: beginner 4-9, intermediate 8-15, advanced
  10-20 direct sets per muscle per week. Knowledge version 5. This is the single owner of the band;
  the plan's own explanation to the user reads from it, so the sentence and the prescription can no
  longer disagree.
- **What this table does not yet carry, and the plan fix must.** §6.6 of the training-load spec adds
  two refinements a single band per level cannot express: the beginner band is 4-9 generally but
  **6-9 for the major groups** (quads, glutes, back, chest), and coverage by level is **8 layers at
  beginner, 10 at intermediate, 12 at advanced**. Both belong in the knowledge base next to the band,
  not in the check, so the plan and the assertion read one number.
- The band has a **minimum, not a floor**. The evidence is a graded dose-response, so no layer falls
  off a cliff at the bottom of the band, and the word "floor" is gone from the code and the docs.
- `lib/taz/segmental.ts` carries the band as `targetBand` and reports `planBelowBand` against its
  bottom. On the tested profile that turns four "below range" layers into two above the band and
  three inside it.

## What is authorised and not yet built

The real defect is coverage, not volume: five of the 22 layers with direct work is too few for a
three-day beginner plan.

- **Coverage target:** 6-8 exercises per session, one per major pattern, 2-3 sets each. That lands
  at 6-9 direct sets per muscle per week and 18-24 sets per session inside the existing per-exercise
  cap. No fourth day, no longer sessions. Note the attribution: the session size is the ruling
  lane's derivation, not §6.6's text. §6.6 fixes the bands, the coverage per level and the
  distribution rule; the session size follows from those, and the plan fix is judged by them.
- **Four new constraints in the plan suite** (`tools/plan-check.mjs`), where this should have been
  caught:
  1. weekly direct sets per muscle inside the level band, failing below 4 for quads, glutes, back
     and chest, warning below 6;
  2. coverage: at least 8 muscle layers with direct work on a three-day beginner plan, 10 at
     intermediate and 12 at advanced (§6.6);
  3. distribution: no trained muscle above twice the median of the trained muscles - the assertion
     that catches lats 12 against chest 4;
  4. indirect volume counted separately, at no credit or half credit, chosen once and applied
     consistently.
- Biceps, triceps, calves, rear delts, forearms and the core may legitimately sit at 3-4 direct sets
  at this level, because they collect indirect volume from the compounds. One minimum applied to all
  22 layers would be a spreadsheet, not a prescription.

## Update, 2026-12-21: the plan fix landed, and what it did not fix

The session ladder was 2 to 5 movements; it is now 6 to 8 (30 and 45 minutes give 6, 60 gives 7,
above 60 gives 8). On the spec's own case - a three-day beginner plan - the result, measured by
`npm run check:plan`:

- **coverage 9 of the 22 layers** with direct work, against the 8 §6.6 asks for (it was 5);
- **the four major groups inside the band**: quads 11, glutes 9, back 15, chest 8, against the
  beginner band 4-9 and the major-group band 6-9. Quads and back are above the top of the band and
  are warned about, not failed, because §6.6 only makes the bottom a failure;
- **distribution**: the largest trained layer is 12 sets against a median of 8, inside the 2x rule
  (it was 12 against 4).

The three new assertions were proved by reverting the session ladder: with the old 2-to-5 ladder
they fail (coverage, band and distribution), and with the new one they pass.

**Still open, printed by the suite rather than asserted.** The intermediate and advanced three-day
plans do not meet §6.6 yet: 8 and 9 layers against 10 and 12, quads and back at 20 direct sets
against bands that start at 8 and 10, glutes at 4. The four-day intermediate plan covers 13 layers
but carries lats at 24 sets against a median of 4. Fixing that is a selection change - the greedy
pass has no notion of the weekly band, so the same compound keeps winning - and it needs its own
run with the suite to iterate against.

## Why the greedy selection cannot see the week, and why the first fix failed

Recorded because the next person will otherwise repeat it.

The selection scores one movement at a time against the day's focus regions and against how often
the movement has been used this week. It has no notion of the week's volume per muscle: a layer can
reach twice its band and nothing in the score knows. That is why a plan can pass the per-exercise
set check and still spread its volume over five muscles.

The first attempt at a fix applied the band penalty between days: the week's running sets per layer
were updated after a day's picks were final. A day could therefore push a layer from 8 direct sets to
12 in one pass, because every pick inside that day saw the pre-day number. Coverage improved exactly
as intended - intermediate from 8 layers to 10 - and the distribution rule broke for beginners, 12
sets against a median of 3.5.

It is the same class of defect as the rest of the day: a number whose owner is too coarse. The
penalty was owned by the day when it needed to be owned by the pick. The rebalance therefore belongs
inside the pick loop, with the per-session set ceiling passed in so the accounting can add the sets a
movement will actually be prescribed before the next pick is scored.

## The 2026-12-21 second ruling: the distribution rule was measuring the wrong population

Ruled by the prescription lane after the code lane reported that no greedy selection could satisfy
both the coverage target and the distribution rule at beginner level. §6.6 of the spec is rewritten
and this section records what changes.

- **Distribution is a rule about the six major groups**, not about every trained layer: quads,
  hamstrings, glutes, back, chest, shoulders. Fail when the highest major is more than twice the
  lowest. The fault the rule was written for was lats 12 against chest 4, which is a fault between
  majors; comparing every trained layer to the median of all of them let the minors at 3-4 drag the
  median down and failed any major at 8-12.
- **Three sets per movement at beginner**, not four: ACSM's novice recommendation is one to three
  sets per exercise, so four was above the guideline and the shortfall in slots was downstream of it.
- **The arithmetic that closes it**: six majors at two slots each, three sets a slot, is 6 direct
  sets per major; six minors at one slot each is 3 per minor. Eighteen slots, 54 sets, 12 layers,
  18 sets a session. Every major at 6 gives a ratio of 1.0, and chest gets its two presses inside
  its two slots.
- Sets per movement changes by level, not the structure: beginner 3, intermediate 4 with 6-8
  movements, advanced 4-5 with 7-8.

**What this means for the code, and why it is not built yet.** The greedy selection with a band
penalty per pick gets close: with the per-pick accounting and three sets at beginner it reaches 12
layers of coverage, caps the lats at 9, and brings the intermediate three-day plan to its 10 layers.
What it cannot do is hand a major group a *second* slot when that group is already at 3 sets and an
uncovered minor is worth more - which is exactly the allocation the ruling describes. That is a
structured allocation (six majors at two slots, six minors at one), not a penalty added to a greedy
score, and it needs its own run with the suite to iterate against. The code lane reverted rather than
ship a plan that met coverage while leaving chest and hamstrings at 3.

## The allocation, first attempt: what it got right and what it broke

Recorded so the next attempt starts from measurements rather than from the idea.

Built as ruled: `pickForDay` replaced by an allocation - the day's major groups get their slots in
rotation (four of six slots, each major capped at two slots a week, rotation starting at the
least-served major), then the minors fill the remaining slots from the day's focus, then the balance
pass - with a per-layer band gate on every pick and every swap.

- **Right, on the first run:** the four majors came out at exactly 6 direct sets each (quads 6,
  glutes 6, back 6, chest 6). That is the ruling's arithmetic and a majors ratio of 1.0, and it is
  the thing the greedy could not do.
- **Coverage fell to 9 layers, not 12.** The major budget spends four of six slots and the minors
  then fill from a scored list where the same few keep winning. The minors need the same allocation
  as the majors: one slot each, in rotation, over distinct layers.
- **The balance rule broke.** With the majors holding their slots, no press could be moved, so a
  session with two presses and one pull stayed that way. Letting the pass move a major's press put
  chest back to 3. The two rules need a joint answer: the pull has to come from a minor slot, which
  means the minors' allocation must know the balance requirement up front instead of a pass
  afterwards trying to repair it.
- **Two unrelated constraints fell over:** sets per exercise out of range on one profile, and a
  session with every movement at the same effort - both because the day's shape changed and the
  per-role prescription was still derived for the old shape.

Reverted. The structure is right; it is half a system.

## The scope of the next attempt, stated as three dependencies

Parked by the main agent on 2026-12-21: this is a piece of work with its own scope, not the next
patch in a queue. What the first attempt proved and what it exposed:

1. **Proven:** the allocation's first phase produces the majors the ruling asks for - 6 direct sets
   each for quads, glutes, back and chest on the beginner three-day plan, a ratio of 1.0 - which the
   greedy score could not do at any penalty.
2. **Minors must be allocated, not scored.** Coverage fell to 9 layers because the minor slots were
   still filled by a score, and the same few minors kept winning. They need the same rotation as the
   majors: one slot each, over distinct layers.
3. **Balance must be an input to both phases, not a pass afterwards.** With the majors holding their
   slots no press could be moved, so a two-press one-pull session stayed that way; letting the pass
   move a major's press put chest back to 3. The pull has to come from a minor slot chosen with the
   balance requirement known up front.
4. **Prescription must be re-derived against a day of a different shape.** Two unrelated constraints
   fell over - sets per exercise out of range on one profile, and a session with every movement at
   the same effort - because the per-role prescription still assumed the old day shape.

Three changes to the same function, each of which moves the others. Nothing of it is in the tree.
