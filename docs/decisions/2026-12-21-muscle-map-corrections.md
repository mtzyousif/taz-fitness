# Decision: five muscle maps were wrong, and a copied map is now a build failure

Date: 2026-12-21. Corrections ruled by the owner on the audit's section D; the guard's shape
decided here.

## Why this is not cosmetic

The muscle map is what the figure colours and what the app tells a user a movement works. A wrong
map is the app stating the wrong thing in its own voice, and no render quality repairs it. The
artwork batch paints the primary layer, so four of these would have shipped with the highlight on
the wrong muscle.

## What was wrong, and what each map says now

Every value uses one of the 22 ids in the figure contract; nothing invents a brachialis and
nothing names a muscle the drawing cannot paint.

| Record | Was | Now |
| --- | --- | --- |
| barbellrow | rhomboids 0.70, traps 0.40, biceps 0.40, forearms 0.35 | lats 0.70, rhomboids 0.50, biceps 0.40, posterior-deltoid 0.30, lower-back 0.30 |
| machinerow | same as barbellrow | lats 0.65, rhomboids 0.50, biceps 0.40, posterior-deltoid 0.30 |
| cablerow | same as barbellrow | lats 0.70, rhomboids 0.45, biceps 0.40, posterior-deltoid 0.30 |
| barbelldeadlift | glutes 0.85, hamstrings 0.40, lower-back 0.40 | glutes 0.80, quads 0.65, lower-back 0.60, hamstrings 0.40, forearms 0.35, traps 0.30 |
| dbsldl | same as barbelldeadlift | glutes 0.85, hamstrings 0.45, lower-back 0.35 |
| bandstifflegdeadlift | same as barbelldeadlift | hamstrings 0.85, glutes 0.60, lower-back 0.40 |
| bandpullthrough | same as barbelldeadlift | glutes 0.90, hamstrings 0.45, lower-back 0.30 |
| dbsidebend | abs 0.90, obliques 0.40 | obliques 0.90, abs 0.35 |
| russiantwist | abs 0.90, obliques 0.40 | obliques 0.85, abs 0.50 |
| hyperextension | lower-back 0.75, glutes 0.40, hamstrings 0.40 | lower-back 0.85 |
| backextension | unchanged | lower-back 0.75, glutes 0.40, hamstrings 0.40 |
| dbhammercurl | biceps 0.85, forearms 0.35 | forearms 0.70, biceps 0.60 |

Three rows had no lats while the other three rows in the same family did. The conventional
deadlift had no quads and shared one map with a single-leg hinge and two band hinges. The side bend
was led by the rectus abdominis. The floor back extension carried the bench's hip extension, which
the floor version does not have because the legs never leave the ground. The hammer curl coloured
exactly like the supinated curl.

## The mechanism: a record may state its own map

`data/catalogue/source/*.json` records may now carry a `muscles` object. When present it replaces
the map derived from the dataset target and its synergists, and **nothing is merged on top of it**
(`tools/build-catalogue.mjs`). Merging is what produced the row family's disagreement with itself:
the dataset's target cannot express "this row pulls with the lats", so the record has to be able to
say it outright.

`heat` and `regions` are still derived, from the authored map, in the same pass. The coach's
knowledge rows are unchanged: they are derived from the dataset target's planning region, which did
not move.

## The guard, and the proof it can fail

`tools/muscle-map-check.mjs`, run as `npm run check:muscles`. Run against `95fe243` before the
corrections, with the check itself in place, it reports **21 of 29 assertions failing** and exits
1. After the corrections it is green.

Its rules, each one a defect that shipped:

1. Canonical layer ids only, intensity in (0, 1], every record carries at least one layer.
2. `heat` equals the map collapsed through the figure table. It is generated; a disagreement means
   someone edited generated data by hand and the injury rules now read a different map from the one
   the figure paints.
3. No two records share a map unless the group is declared in the check with its reason (12 groups,
   listed there), and a declared group whose members are no longer identical also fails, so the list
   cannot rot into a list of excuses. All five findings were copies, so a copy is the thing to catch.
4. The five corrections as rules about the movement, not about one id: every row carries the lats;
   the conventional deadlift carries the quads and does not share a map with a hinge; the side bend
   is oblique-led and differs from the twist; the floor back extension carries no glute or hamstring
   work while the bench version keeps it; the hammer curl is forearm-led and differs from the curl.
5. The twelve corrected maps pinned exactly.

## What this does not do

The audit's section E recommends a required `cue_muscles` field on every source record plus a build
rule that each of its ids appears in the map at 0.30 or more. That is the guard that would catch a
wrong map whose cue does name the muscle, and it needs 87 records authored once. It is not done
here, and rule 3 above covers the copy case, which is the case all five findings fell into. The
keyword scan over cues stays unenforced, as the audit concluded it should: it raised 36 false
alarms for one real flag and missed four of the five errors.

## One consequence worth knowing

`heat` drives the injury rules in `lib/taz/data.ts` (`conflicts`, `mildLoad`). Two changes are
visible there, both intended:

- the floor back extension no longer conflicts with a severe hamstring injury, because it does not
  load the hamstrings. A glute injury still removes it, but through the low-back contraindication,
  not through this map; a low-back injury still removes it through its joint load.
- the barbell row's shoulder-region heat drops from 0.40 to 0.30 (traps out, posterior deltoid in),
  so a severe shoulder injury no longer conflicts with it through heat. It is still removed by its
  joint load, which lists the shoulder, so the plan does not change.
