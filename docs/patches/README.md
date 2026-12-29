# Patches that belong on another branch

`3d-viewer-palette.patch` is the 3D viewer's muscle colours, plus the release-gate
half that keeps them equal to `app/anatomy-tokens.css`. It belongs on the shipping
branch (`try/goblet-squat`), which this branch does not carry, so it travels here as
a patch rather than as a commit.

    git checkout try/goblet-squat
    git apply docs/patches/3d-viewer-palette.patch     # from a checkout that has this file
    npm run check:palette

Verified: the patch applies clean to a pristine `git archive origin/try/goblet-squat`
export, and `node tools/check-anatomy-palette.mjs` passes there afterwards. The
checker fails if the viewer's `HIGHLIGHT` and the tokens disagree, which is the
drift that produced the defect in the first place.
