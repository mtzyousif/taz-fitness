# Decision: one coverage standard for the figure - clothed

Date: 2026-12-20. Decided by the owner, on the product reviewer's recommendation.

## Decision

Every exercise figure in the catalogue is clothed. Not a mix, not per exercise: one standard
across all 87.

## Why

- Catalogue consistency: mixed bare and clothed figures across a list reads as a bug, not as
  art direction.
- Market: the app is Arabic-first for Egypt and MENA, where a bare figure across a whole
  library is a store and cultural risk.
- The product reviewer's judgement outranks the craft argument for a bare mannequin.

## Where it lives

`FIGURE_COVERAGE` in `lib/taz/figure-config.ts`. Every figure reads it; nothing per exercise
decides coverage. Changing the decision is one line there.

## What it does not decide

Coverage does not decide the drawing itself. The current SVG figure is a placeholder for the
3D pipeline; the component's props (view, primary, secondary, coverage, variant) are the
contract it must keep.
