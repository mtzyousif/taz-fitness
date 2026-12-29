# The prop follows the clip, not the exercise

Date: 29 December 2026. Status: recorded, not fixed. Revisit after 6 January.

## The defect in one line

The stage draws whatever equipment the *clip* was authored with, while the equipment pill above it
names what the *exercise* needs. When those differ, the screen states one thing and shows another.
A judge reads the screen, so this is a visible defect, not a cosmetic one.

## Mechanism

- Props are declared per clip, in `lib/taz/anatomy-rig-index.json` under `clips[slug].props`.
  `goblet-squat` carries one dumbbell, `biceps-curl` two dumbbells, `bench-press` a 2 m bar plus a
  back-pad slab, `triceps-pushdown` a short bar plus a cable pulley; `calf-raise`, `push-up` and
  `plank` carry nothing.
- The pill reads the movement's `needs` (`lib/coach/knowledge.ts`, falling back to
  `lib/coach/catalogue.ts`, rendered by `lib/taz/equipment.ts`). The exercise's own equipment never
  enters the prop path.
- One mitigation exists: when a movement has a *wired* piece in `lib/taz/equipment-set.js`
  (`MACHINE_FOR_EXERCISE` plus `wired: true`), the piece is mounted and the clip's primitive props
  stand down (`hideProps`). Eleven pieces are wired: adjustable bench, flat utility bench, iron
  plates, iso bench press, iso row, lat pulldown, leg extension, leg press 45, olympic barbell,
  seated leg curl, shoulder press. Dumbbells, power rack and cable column are **not** wired, so a
  movement whose piece is the cable column still shows the clip's own bar and cable.

## The numbers, from 36c5fca

Across the 87 ids the app can show:

- **19 visible hard mismatches** — a wrong implement actually in his hands, with no wired piece to
  replace it.
- **6 more that would mismatch but are covered** by a wired piece, so the props stand down.
- **11 soft** — only a bench or a box under him, which is often plausible (dumbbell row on a box,
  seated shoulder press on a bench).
- **10 with no clip at all**, so the 2D figure and no props.
- The rest clean.

The default week (16 slots, 12 unique movements) has **one**: Step-up, pill "Bodyweight", hands
holding a dumbbell and a box. Every other movement in the week is bodyweight with no props at all.
So the demo video is clean as long as it does not shoot Step-up.

### The 19 visible

| id | pill says | hands hold |
| --- | --- | --- |
| bandbenchpress | band | barbell |
| bandbicepscurl | band | dumbbell |
| bandpallof | band | barbell, cable |
| bandpulldown | band | barbell, cable |
| bandreversefly | band | dumbbell |
| bandshoulderpress | band | dumbbell |
| bandshrug | band | dumbbell |
| bandstifflegdeadlift | band | barbell |
| bandtricepsext | band | dumbbell |
| barbellcurl | barbell | dumbbell |
| barbellsquat | barbell | dumbbell |
| cablepushdown | machine | barbell, cable (piece is the unwired cable column) |
| cablerow | machine | barbell, cable (same) |
| inverselegcurl | — | barbell |
| lunge | — | dumbbell |
| machinelateralraise | machine | dumbbell |
| rdl | dumbbell | barbell |
| seatedcalfraise | machine | dumbbell |
| stepup | — | dumbbell |

### The 6 covered by a wired piece

latpulldown, legcurl, legextension, machinechestpress, machinerow, machineshoulderpress.

## Two things that decide the size of the job

1. **A band prop type already exists.** `band-row` uses it (`props: [{type: "band"}]`), so the nine
   band movements are not missing artwork — they are reusing dumbbell and barbell clips that were
   authored for other equipment. Most of the 19 are therefore a *clip assignment* problem, not an
   *authoring* problem.
2. **This and the stand-in mechanism are the same mechanism.** Any approximate clip shows the
   stand-in's equipment: `barbellsquat` shows a dumbbell because it plays `goblet-squat`. The
   mismatch list and the stand-in list overlap by construction, so one fix addresses both — either
   the clip is assigned correctly, or the prop is derived from `needs` instead of from the clip.

## The two directions a fix could take

- **Assign clips that match the equipment.** Cheapest, no viewer change: give each band movement a
  band clip, each dumbbell movement a dumbbell clip. Needs clip inventory that may not exist.
- **Derive the prop from `needs`, not from the clip.** One change in the viewer's prop path, and it
  removes the whole class, including stand-ins. The risk is a clip authored around a specific prop
  (the goblet squat's dumbbell sits at the chest) rendering an implement in the wrong place.

Not attempted now. Recorded so the next person starts from the count rather than from the
observation.

## Method, so the numbers can be re-derived

- `clips[slug].props` from `lib/taz/anatomy-rig-index.json`; exercise to clip from the
  `CLIP_FOR_EXERCISE` table in `lib/taz/anatomy-rig.ts`; `needs` from `lib/coach/knowledge.ts`
  (preferred) and `lib/coach/catalogue.ts` (fallback); machine coverage from
  `lib/taz/equipment-set.js`.
- Prop types are classified as implement (dumbbell, bar, band, cable, machine) or support (slab
  back-pad, box); `line` and `bodyweight` are ignored.
- Three renders confirmed the mapping end to end: bench press (pill "Barbell · Bench", bar and
  bench on screen — matches), barbell back squat (pill "Barbell", a dumbbell in his hands — the
  defect), band biceps curl (pill "Band", two dumbbells in his hands — the defect).
