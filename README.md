# Taz Fitness

A clean rebuild of Taz Fitness, built from the App Studio export that was registered on Pi
Testnet (`taz-fitness-1qs3`). The export is the floor, not the plan: this repository is the
base the rebuilt app grows from.

Next 15 (static export) · React 19 · Tailwind 4 · TypeScript strict.

## Routes

| Route | What it is |
| --- | --- |
| `/` | The Pi app. Requires a completed Pi sign-in; nothing renders before it. |
| `/preview` | The whole app with demo data, no Pi provider and no persistence. This is the PiNet surface, not a convenience for judges: Pi's own guidance says an app that authenticates on first visit must let visitors browse before auth. `noindex`. |
| `/privacy`, `/terms` | Static legal pages, linked from Profile. |

## The coach catalogue

The coach ships 87 movements: the original 26 plus 61 from
[hasaneyldrm/exercises-dataset](https://github.com/hasaneyldrm/exercises-dataset),
whose data is MIT. Its images and GIFs are not MIT and are not used here - the
app draws its own figure and writes its own cues. See `NOTICE` for the licence
and `docs/catalogue.md` for the muscle mapping, the equipment tiers, the
regeneration commands and the Arabic coverage.

## Commands

```bash
npm ci
npm run dev        # local development at /
npm run typecheck  # tsc --noEmit, a gate, not a suggestion
npm run build      # static export into out/
```

`npm run build` type-checks: `ignoreBuildErrors` and `ignoreDuringBuilds` are gone, so a green
build means something.

## Storage

Every read and write goes through a `StorageAdapter` (`lib/taz/storage.ts`):

- **SyncedStore** (`/` when signed in): writes to this browser's `localStorage` first, then to Pi
  user state, and merges by save time on read. A Pi backend that is slow or offline cannot take
  the user's data with it.
- **LocalStore** (`/` when a Pi session has no user-state API, and on a SoloHost install at
  `127.0.0.1`/`localhost`): device only.
- **MemoryStore** (`/preview`): nothing is saved anywhere.

A failed read at boot never falls through to "new user". The app shows a load error with a retry
instead of opening onboarding over data that is still there.

Day keys (`todayKey`, `dayOffsetKey`) use the device's local date, not UTC.

## Deployment

GitHub Pages via `.github/workflows/deploy.yml`. The build runs with
`NEXT_PUBLIC_BASE_PATH=/taz-fitness` because the site is served from a project sub-path.
`NEXT_PUBLIC_SITE_URL` sets the canonical/OG base URL.

## Behaviour that is deliberately honest

- **Browse-first.** PiNet expects a visitor to see the app before any Pi call. `/preview` is that
  route: no Pi provider, demo data held in memory, a permanent "preview — demo data" label, and it
  never claims to be signed in. `/` stays gated.
- **Streak = days you followed the plan** (trained on a training day, or rested on a rest day).
  A counter that broke on every prescribed rest day punished the user for doing what the app asked.
- **The plan's pool is pre-validated.** `safePool()` only admits exercises that exist for the
  user's equipment, sit inside their level, and are free of every injury conflict; a conflicting
  exercise is replaced only by a swap that is itself safe, otherwise dropped. The plan is not
  re-adapted downstream, so it cannot contain an equipment violation, a still-conflicting
  exercise or a duplicate. Verified by an exhaustive sweep: 49,152 profiles (2 equipment × 3
  levels × 4 goals × 2 severities × every injury subset), zero violations.
- **Nothing crashes into a blank screen.** Invalid dates are rejected by `parseDayKey`, a corrupt
  stored date falls back instead of throwing, and a root error boundary plus a route error page
  catch anything else.
- **Milestones are dates, not fake progress bars.** They show when 25/50/75/100% of the time to
  the target has passed.
- **Energy is an estimate with a stated method** (MET × 3.5 × kg / 200 × minutes), never a goal
  the user is told they failed. Weight is the only body measurement collected, and it is used.

## Status

Done and in this repository, in the order it was built:

- **The base.** The Pi gate is separated from the app, with a 12 second auth deadline, a
  translated error, retry and a preview escape; storage rewrite; local-date keys; real metadata,
  icons, manifest and Open Graph; `lang`/`dir` set before hydration; static privacy and terms; a
  not-medical-advice notice.
- **The app itself.** The Web3/NFT and fake-social surfaces are gone, the 87-exercise catalogue
  and its knowledge file (v4) are in place, the planner builds a week from the interview, session
  logging and history exist, the coach screen explains each choice, and the SVG exercise figure
  is integrated with an anatomy viewer. The copy no longer says "AI Coach" or "interactive
  models": the coach is rule-based and says so.
- **The load model** (`lib/taz/load.ts`, `lib/taz/load-tables.ts`). What the bar should weigh for
  this person on this lift, from generated tables that are re-checked against the specification's
  own reference rows (`npm run tables:check`, `npm run check:load`). Refuses a number on a health
  red flag, says "start light and log it" where no published ratio exists, and shows its own
  arithmetic on every card.
- **Weight entries.** The log is the record, the plan reads the latest entry, and a change that
  moves the plan asks first.
- **Body shape** as a three-band input, read by the plan and the figure and deliberately not by
  the load (see `docs/decisions/2026-12-20-shape-band-jobs.md`).
- **The muscle map, corrected and guarded** (`npm run check:muscles`). Five maps contradicted their
  own cues - three rows with no lats, a deadlift with no quads, a side bend led by the rectus, a
  floor back extension carrying a bench's hip extension, a hammer curl mapped as a curl - and a
  record may now state its own map instead of inheriting the dataset's
  (`docs/decisions/2026-12-21-muscle-map-corrections.md`). The check fails on an undeclared
  duplicate map, and it reported 21 of 29 assertions failing before the corrections.

In flight on `anatomy-tokens`, not on `main` and not in the published image: the load calculator,
the weight log, the body-shape input and the viewer frame. The deployed image is 1.0.2 and does
not include them.

Next: the segmental calculator (per-region readings on the muscle map, each printing what it was
computed from and how sure it is, and nothing at all where the model cannot support a number),
then the two declared premium surfaces that still have no implementation behind them, then the
statistics calendar, which is blocked on the per-day rollup and the 60-entry log cap.

## Container build (SoloHost / Pi Next)

The GitHub Pages build and the container build differ in one thing only: the base path.
Pages serves from `/taz-fitness`, so its workflow sets `NEXT_PUBLIC_BASE_PATH=/taz-fitness`.
The container serves from the root, and the `Dockerfile` pins the base path empty.

- `Dockerfile` - Node build stage running `next build` (static export), then nginx:1.30.9-alpine
  serving `out/` on port 80. Same nginx line as the Taz Trading image.
- `docker-compose.yml` - SoloHost package: one service, `pi.ui.primary: "true"`,
  `127.0.0.1:18778:80`, healthcheck.
- `config_options.yml` - install form with no fields; a static app has nothing to configure.
- `.github/workflows/docker-publish.yml` - builds and pushes `ghcr.io/mtzyousif/taz-fitness:<version>`
  from a release tag, refuses to overwrite a tag that already exists, then pulls that tag into a
  clean runner and checks the paths a judge touches (root, `/preview/`, assets, knowledge file)
  and fails on any 404 in the container log.
- `docs/demo-video-shot-list.md` - the three-minute demo video script.

The image tag is immutable by design: `1.0.3` is the current build packaged for Pi Next submission, and the workflow
will not rebuild or republish an existing tag.

### The figure

`lib/taz/anatomy-figure.ts` is the vendored 22-layer figure (front and back) from the anatomy
delivery; `app/anatomy.css` carries its palette and the three muscle states. Every exercise
record names its muscles in the same 22 canonical ids, so a layer colours the shape that
actually depicts it - `components/taz/body-figure.tsx` never guesses a neighbour. Primary is
0.6 and above, secondary 0.4 and above; a whole-body movement (running, cardio) stays neutral
with the whole-body note instead of lighting everything faintly.

### Local installs (SoloHost) and the Pi gate

Pi sign-in cannot work from `http://127.0.0.1:<port>`, the origin Pi Desktop serves a
SoloHost app from, so on exactly those two hostnames (`127.0.0.1`, `localhost`) the app
skips the gate and runs the real app on this device's `localStorage` (`LocalStore`):
first-run onboarding, the real plan, real logging, saved on that machine and nowhere else.
No account is invented and nothing claims to be signed in. Every other host - the Pages
build, Pi Browser, any real domain - keeps the gate. `/preview` is unchanged: demo data,
in memory, with its banner. See `isLocalInstallHost` in `components/pi-app.tsx`.
