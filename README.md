# Taz Fitness

A clean rebuild of Taz Fitness, built from the App Studio export that was registered on Pi
Testnet (`taz-fitness-1qs3`). The export is the floor, not the plan: this repository is the
base the rebuilt app grows from.

Next 15 (static export) · React 19 · Tailwind 4 · TypeScript strict.

## Routes

| Route | What it is |
| --- | --- |
| `/` | The Pi app. Requires a completed Pi sign-in; nothing renders before it. |
| `/preview` | The whole app with demo data, no Pi provider and no persistence. For reviewers, judges and the owner. `noindex`. |
| `/privacy`, `/terms` | Static legal pages, linked from Profile. |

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
- **LocalStore** (`/` when a Pi session has no user-state API): device only.
- **MemoryStore** (`/preview`): nothing is saved anywhere.

A failed read at boot never falls through to "new user". The app shows a load error with a retry
instead of opening onboarding over data that is still there.

Day keys (`todayKey`, `dayOffsetKey`) use the device's local date, not UTC.

## Deployment

GitHub Pages via `.github/workflows/deploy.yml`. The build runs with
`NEXT_PUBLIC_BASE_PATH=/taz-fitness` because the site is served from a project sub-path.
`NEXT_PUBLIC_SITE_URL` sets the canonical/OG base URL.

## Status

Done in this base: the Pi gate is separated from the app, a 12 second auth deadline with a
translated error, retry and a preview escape; storage rewrite; local-date keys; real metadata,
icons, manifest and Open Graph; `lang`/`dir` set before hydration; static privacy and terms; a
not-medical-advice notice.

Not done here, and tracked separately (sections B–D of the 20 Dec review): deleting the Web3/NFT
and fake-social surfaces, the new exercise schema, the planner, session logging and history, the
coach rework, and the SVG exercise visuals. The copy in the app still says "AI Coach" and
"interactive models"; both are accurate to fix in that pass.
