# The coach catalogue

The coach used to know 26 movements. It now knows 87: the original 26 plus 61
drawn from [hasaneyldrm/exercises-dataset](https://github.com/hasaneyldrm/exercises-dataset)
(1,324 exercises, MIT data). This file explains where every number and every
sentence comes from, so the catalogue can be extended without guessing.

## What the app may use from that dataset, and what it may not

| Part | Licence | Used here |
| --- | --- | --- |
| names, body part, equipment, target, synergist muscles, instruction text | MIT, © 2026 Hasan Emir Yıldırım | yes, attributed in `NOTICE` |
| `images/`, `videos/` (thumbnails, GIFs) | © Gym visual, separate written permission, **not** MIT | **no** - never downloaded, copied, embedded or referenced |

The 113 MB media archive was not fetched. The app draws its own body figure and
writes its own cues; nothing in the UI loads a file from that repository.

## The pipeline

```
data/catalogue/source/*.json          authored: six-language names and cues, difficulty, role,
                                      sets/reps, joint load, equipment, alternatives, source id
data/catalogue/dataset-extract.json   licence-clean slice of the dataset: id, name, target,
                                      synergist muscles, equipment, body part
data/catalogue/muscle-map.json        19 dataset targets -> our ten figure layers, plus the
                                      synergist vocabulary -> layer table
              |
              v  node tools/build-catalogue.mjs
lib/taz/exercises-catalogue.ts        the Exercise records the app renders
lib/coach/catalogue.ts                the coach metadata the engine selects from
              |
              v  npx tsx tools/write-knowledge.ts
public/coach/knowledge.json           the same knowledge as a static file, version 4
```

`node tools/build-catalogue.mjs` fails loudly, writing nothing, when a name or a
cue is missing a language, an alternative points at a movement that does not
exist, or a target or synergist muscle has no mapping. That is deliberate: a
silent gap would show up as English text in an Arabic app.

## The nineteen targets and our ten layers

`data/catalogue/muscle-map.json` is the only place this mapping lives. The
generator and the app both read it, so the plan and the figure cannot disagree.

| Dataset target | Figure layer(s) | Honest? |
| --- | --- | --- |
| abs | core 0.9 | exact |
| pectorals | chest 0.9 | exact |
| biceps | arms 0.85 | exact |
| triceps | arms 0.8 | exact |
| forearms | arms 0.4 | approximate: the forearm sits inside our single arms layer |
| delts | neck_shoulders 0.8 | exact |
| traps | neck_shoulders 0.5, back 0.35 | approximate: upper and mid traps split across two layers |
| levator scapulae | neck_shoulders 0.35 | approximate |
| lats | back 0.8 | exact |
| upper back | back 0.8 | exact |
| spine | back 0.5 | approximate: the erectors are inside our back layer |
| glutes | glutes 0.85 | exact |
| abductors | glutes 0.45 | approximate: the gluteal region includes the abductors |
| quads | quads 0.9 | exact |
| hamstrings | hamstrings 0.85 | exact |
| calves | calves 0.85 | exact |
| adductors | quads (planning only) | **no layer**: the viewer prints why and highlights nothing |
| serratus anterior | core, chest (planning only) | **no layer**: same |
| cardiovascular system | calves, quads, core (planning only) | **no layer**: cardio is a whole-body state, not a muscle |

A target with no layer colours nothing at all, not even its synergists: lighting
up the quads for a run would be a plausible, wrong answer. The exercise viewer
prints the reason in the reader's language instead.

## Tiers

The catalogue is home-first. The engine only prescribes a movement whose every
equipment item the profile has, and an unusable movement falls through its
declared alternatives in order.

| Tier | Movements | Examples |
| --- | --- | --- |
| body weight | 15 new (31 total) | decline push-up, split squat, air bike, scapula push-up, neck side stretch |
| pull-up bar | 2 new (3 total) | pull-up, chin-up |
| band | 11 new (12 total) | band chest press, band pulldown, band Pallof press, band hip abduction |
| dumbbell | 13 new + 3 that need a bench (17 + 3 total) | dumbbell bench press, hammer curl, single-leg deadlift, dumbbell shrug |
| barbell | 4 new + 1 that needs a bench (4 + 2 total) | barbell squat, deadlift, bent-over row, skull crusher |
| machine / cable | 12 new (15 total) | leg curl, seated calf raise, machine row, cable pushdown, stationary bike |

Home users pick what they actually own during onboarding (band, dumbbells,
pull-up bar, bench, barbell); before this change a home profile was body weight
only and never saw a band or dumbbell movement.

## Arabic, and the other five languages

Every movement the app can prescribe has a real Arabic name and a real Arabic
cue, written for this app - not machine output from the dataset, which has no
Arabic at all. The same goes for the five other languages the app already
shipped (Chinese, Spanish, Hindi, French, English).

- 87 of 87 movements have all six languages.
- 0 movements are shown in English inside an Arabic session.
- The dataset's remaining 1,263 records are **not** in the app. They would need
  Arabic and five other languages first, and the app has no "untranslated" state
  to hide behind, so shipping them would mean showing English in an Arabic app.

## Size, and swapping the file without a rebuild

| File | Before | After |
| --- | --- | --- |
| `public/coach/knowledge.json` | 32 KB (26 movements) | 54 KB (87), 10 KB gzipped |
| first load JS for `/` | 198 KB | 220 KB |

54 KB is small enough to keep the single fetch: no split, no lazy load, and the
bundled copy still renders a full plan offline on a cold start. The loader is
unchanged - a higher `version` at `/coach/knowledge.json` is adopted and cached
on the device - so publishing new coaching is still a file swap.

## Verifying a change

```bash
node tools/build-catalogue.mjs     # regenerate, fails on an incomplete record
npx tsx tools/write-knowledge.ts   # keep the static file identical to the bundle
npx tsx tools/verify-coach.ts      # 144 profile shapes, exits non-zero on a bad plan
npm run typecheck && npm run build
```

`tools/verify-coach.ts` checks that every knowledge movement exists in the
library, that every alternative resolves and that conditioning never stands in
for a lift, that no plan is empty or repeats a movement within a day, that
nothing prescribed carries a load the profile's injury blocks, and that a
movement whose target has no figure layer highlights nothing.
