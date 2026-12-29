# Handover: bridging the shoulder seam on the fitted body

Written 29 December 2026 by the figure agent, for whoever picks this up next. It assumes you know
nothing about this work. Read `docs/anatomy-findings.md` alongside it for the wider audit; this file
is only the shoulder, what has been tried, what the numbers are, and what I think will happen.

## Where the code is

- Worktree `/workspace/cand`, branch `try/muscle-relief`. Nothing is merged, nothing is pushed.
- The current body (`public/anatomy/body.fitted.glb`, 12,010 vertices, 21,160 triangles, 40
  disconnected islands) is the fallback and stays on the branch untouched. Any bridge work goes on
  a branch cut from this one.
- Gate: `node tools/gate.mjs` must stay 13 of 13. It is the only correctness gate anyone agreed to.
- Build: `npx next build --no-lint`. It takes 60-120 s. `FAST_BUILD=1` skips the type check so a
  build fits in one command window; never use it for a release build. Renders: `out/` served by any
  static server, route `/anatomy/`.

## The defect

At each shoulder the upper arm is a separate closed-ish shell that overlaps the chest instead of
joining it. Where its surface ends there is a hard free edge that reads as a flat plate with a
straight bottom edge: the "shelf" or "flap". It is visible at 390 CSS px in the goblet squat, not
only magnified, which is why it became a product problem rather than a polish one.

Measured, and this is the number that decides the approach:

- Each upper arm island is 441 vertices.
- Distance from the arm island's boundary to the chest patch's boundary: median 86.8 mm, p90 264.5
  mm, max 272.4 mm. Only 11 of 80 boundary vertices are within 1 mm of the other side.
- So there is no seam to weld. Welding needs vertices within a millimetre. This needs a bridge
  surface built across a gap of up to a quarter of a metre of model space.

## What has been tried, and why each failed

1. **Bury the boundary rim inward (commit 92a6993 documents it).** Every arm-driven boundary vertex
   moved 4 mm toward the midline: 1,366 vertices, positions only, count unchanged, gate passing.
   Result: the shelf was unchanged. Reason: the visible surface is the arm island's *outer sheet*
   standing proud of the torso, not its rim. Tucking the rim under the chest does nothing because
   the rim is not what you see. Code reverted, finding documented.
2. **Taper the arm island toward the upper arm's axis (commit bfabafe).** 3 mm at the shoulder
   joint, falling to zero by mid-upper-arm, so the elbow, forearm, hand and grip do not move. 537
   vertices move (left 311, right 226), max displacement 3.00 mm, count unchanged, gate passing. It
   is committed but **switched off**: it runs only with `taper=1` in the URL hash, so an unmarked
   render is always the untapered frame. Result under a pinned camera: no visible change at 390
   wide; the flap is identical. Do not enable it.

## How to compare two builds, which took two failures to get right

The automatic camera fits to the pose envelope, and that fit has moved between renders that should
have differed in one variable only. Every comparison made that way was worthless. The pin:

- `#cam=x,y,z,tx,ty,tz` in the URL places the camera at absolute coordinates aimed at an absolute
  target and skips the fit entirely (`CameraRig` in `components/taz/anatomy-viewer.tsx`).
- The fitted camera is published on `document.body.dataset.cam` in the same format, so a normal
  render tells you what to pin to.
- The current goblet-squat pin, at 390 wide, three-quarter:
  `#cam=1.9339,0.8665,3.0384,0.0002,0.8665,-0.0459`. It crops the head; take a fresh measurement
  if you need the whole figure in frame.
- Renderer: `/workspace/repo/frame2w.mjs`. Env: `APP_URL`, `OUT`, `TAG`, `EX` (exercise name),
  `FRAC` (fraction of the clip duration to hold), `CAM` (`front` / `three-quarter` / `side` /
  `back`), `WIDTH`, `DSF`. It prints `CAM <numbers>` at the end: check both renders print the same
  numbers before you trust a pair.

## Will the muscle colour survive a bridge? Yes, and here is the evidence

The colour is not a texture. `public/anatomy/shell-muscles.bin` holds six bytes per vertex: three
layer ids and three weights, indexed by vertex order, with `0` meaning no layer and ids 1..22
indexing `shell-layers.json` in its own alphabetical order (read 0-based and you get nonsense that
looks plausible: 7,124 unlayered instead of the true 59 per cent).

`tools/probe-bridge-layers.mjs` reads that bin and reports the ids on the two edges a bridge would
span:

- Arm side, the free edge of the arm/scapula/clavicle shells: 257 vertices, **0 unlayered**.
  neck 87, triceps 56, lateral-deltoid 40, posterior-deltoid 22, lats 16, biceps 14,
  anterior-deltoid 10, traps 10.
- Chest side, the patch where a bridge would land (|x| 0.06-0.20, y 1.20-1.45, z -0.02-0.14):
  322 vertices, **0 unlayered**. chest 148, anterior-deltoid 51, neck 44, biceps 36, serratus 16,
  obliques 13, abs 7, lats 3.
- Everywhere else on the body the free edges are 61 per cent unlayered (1,554 of 2,553) - legs and
  feet. The shoulder is the one place both sides are fully labelled.

So new bridge vertices that copy the nearest edge vertex inherit deltoid on the arm side and chest
on the chest side, and the patch will paint. Keep the countable gate anyway: every bridge vertex
must end up with a non-zero id, and the distribution must be reported. If it does not paint, that is
a worse defect than the flap and the work stops there.

## Recomputing the boundary sets

Both sets come from the index buffer, not from positions. A boundary edge is an edge with one
triangle in index space (the duplicated vertices sit at identical coordinates, so a position-space
test finds nothing). `tools/probe-arm-bury.mjs` and `tools/probe-bridge-layers.mjs` both do this;
copy the edge walk from either. The arm side is the subset whose dominant skin bone is one of
`LeftArm`, `RightArm`, `Scapulal`, `Scapular`, `Clavicle-Xl`, `Clavicle-Xr`.

Bone lookups: the skeleton is **not** a child of the skinned mesh, so `mesh.getObjectByName("LeftArm")`
returns null while `mesh.skeleton.bones.find(b => b.name === "LeftArm")` works. That difference
silently made an earlier version of the taper move zero vertices.

## The plan, as agreed

Bridge the two open boundaries on each side: roughly 600-1,000 new vertices and 2,000-4,000 new
triangles per side, then re-skin the bridge to the shoulder bones (copy weights from the nearest
existing vertices, then smooth across the join with `harmoniseSeamWeights`, which already exists in
the viewer and uses positions and skin attributes only).

Three things depend on the exact vertex ordering and all three must be re-run and re-verified:

1. The muscle shell mask (`tools/bake-shell-muscles.mjs` → `shell-muscles.bin`). It asserts
   `bytes.length === count * 6` and throws loudly, which is what you want.
2. The shorts, built from the body surface in `buildShorts`. **The clothing agent owns that mesh**
   and is mid-run on a fold fix: coordinate, do not rebuild it.
3. The relief bake (`tools/bake-body-relief.mjs` → `body-relief.bin`), applied by
   `applyMuscleRelief` before the shorts are built.

Gate for shipping: the four poses, at 390 and 640 wide, three-quarter: goblet squat and barbell
squat (standing flexion), cable row or lat pulldown (seated), bench press (supine), dumbbell row
(kneeling). Hard deadline 2 January: if the bridge is not done, re-skinned and proven on those four
poses by then, the current body ships with the flap and the work stops. The submission is the 5th.

## My judgement, as asked

I think the bridge will work, and I think it is worth one day, but I expect it to fail first on the
silhouette rather than on the paint.

Why it should work: the two boundaries are the same defect seen twice, both are fully labelled, and
the geometry between them is a plain gap with no self-intersection to resolve. A bridge strip with
two or three rings of vertices, weights interpolated from the two edges, closes it with no new
machinery - the viewer already re-skins and re-bakes on load.

What I expect to go wrong, in order of likelihood:

1. **The bridge reads as a smooth bulge where a deltoid should have a shape.** A bridge interpolates
   a flat surface across a gap; a real deltoid is a rounded mass with a crease under it. Closing the
   hole may replace a hard edge with a soft, undetailed shoulder that reads as a melted shoulder.
   That is the failure that would make me abandon it, and it is a silhouette question, so it is
   visible in one render at 390 wide.
2. **Weight blending across the gap.** The two edges are driven by different bones at different
   distances from the joint. Linear interpolation of weights across a 86 mm gap can produce a bridge
   that pinches when the arm abducts. Test at the extremes of the four poses, not mid-range.
3. **The shorts.** They are derived from the body surface and their hem is computed from hip and
   knee heights. If the bridge adds vertices to the torso, the shorts' derivation may pick up
   different boundaries near the armpit. This is the reason the clothing agent is in the loop.
4. **Vertex order.** Anything that assumes 12,010 will throw, which is good, or silently mis-index,
   which is the danger. The mask asserts; the relief bake and the shorts may not.

The one thing that would change my mind about attempting it: if a bridge test on one side, one ring
of vertices, shows the melted-shoulder silhouette, stop. Two rings will not fix a shape problem.

## Files worth knowing

- `docs/anatomy-findings.md` - the full audit, including the shelf section and the bury measurement.
- `tools/probe-body-seams.mjs` - island and boundary distances (the 86.8 mm number).
- `tools/probe-bridge-layers.mjs` - the layer ids on both edges (the 257 / 322 numbers).
- `tools/probe-arm-bury.mjs` - boundary edges and arm-dominated vertices (2,788 free edges).
- `tools/probe-arm-bones.mjs`, `tools/probe-deltoid-dominant.mjs` - bone names and which bone
  dominates the shoulder region.
- `tools/probe-deltoid-taper.mjs` - what the switched-off taper actually moves.
- `components/taz/anatomy-viewer.tsx` - `taperDeltoids` (off), `CameraRig` (pin), `buildShorts`,
  `applyMuscleRelief`, `harmoniseSeamWeights`, `attachShellMask`.

---

# Second handover, 29 December 2026: the bridge is not the surgery

Written after the first hour on this branch, before any geometry was changed. Read this before the
section above, because it corrects the diagnosis in it.

## What the previous diagnosis got wrong

"There is a hole to bridge, 11 of 80 boundary vertices within 1 mm" measured the arm island's border
against a bbox-selected chest patch, not against the vertices that border actually meets. Recomputed
from the index buffer (`tools/probe-arm-border.mjs`, `tools/probe-seam-pairs.mjs`):

- The arm island (441 v) has one border loop of 80 vertices, and **all 80 have a position twin at
  0.0 mm**; all 80 border edges have a position-matched partner triangle at 0.0 mm.
- The shoulder half of that loop (y 1.24 to 1.34) meets the scapula patch (206 v) and the clavicle /
  upper chest patch (265 v). The lower half doubles back on the arm island itself.
- **The skin weights are identical across every one of those 42 seam pairs, on both shoulders: max
  disagreement 0.000.** So the seam is position-coincident *and* weight-continuous. It cannot tear
  and it cannot slide. Anything that says it does is wrong.

## What the defect actually is

`tools/probe-shoulder-slice.mjs <y> <right|left>` cuts the body with a horizontal plane and draws
every crossed triangle, orange for the arm island and blue for the rest:

- at y = 1.280 the cut is **one** closed outline: the arm is a segment of the torso's own perimeter;
- at y = 1.220 the arm is a **separate closed loop outside the torso**, with roughly a 20 mm void
  between them.

The arm is a closed capsule welded to the torso along the top of the shoulder only. Below that weld
it hangs as its own tube with nothing behind it. The visible "plate" is the capsule's inner wall.

Supporting numbers (`tools/probe-fin-or-crease.mjs`): the crease angle across the seam is 2 to 20
degrees over most of it (180 = flat, 0 = folded back), and the arm surface is 20 mm from the nearest
torso vertex one ring (about 15 mm of surface) in from the seam, rising to 85 mm by ring 5.

So it is not a crease to fillet, and it is not a sheet standing off a torso that continues beneath.
Closing the armpit means cutting an opening in the arm capsule's inner wall and an opening in the
torso's side, then stitching - which is a bridge, but starting from two closed walls. **Cutting is
the irreversible step and no geometry has been cut.**

## The render harness, which replaces frame2w.mjs

`frame2w.mjs` is not in this bundle and the Next build cannot run in this sandbox (`node_modules/next`
is a broken partial install). Renders therefore come from `tools/render/`, which bundles the real
`AnatomyViewer` with esbuild and drives it headless:

    node /workspace/taz/bld/node_modules/.bin/esbuild tools/render/entry.jsx --bundle --format=esm \
      --jsx=automatic --tsconfig=tsconfig.json --outfile=tools/render/anatomy.bundle.js
    node tools/render/shot.mjs --ex gobletsquat --frac 0.46 --w 390 --dsf 2 \
      --pin "1.9339,0.8665,3.0384,0.0002,0.8665,-0.0459" --out /downloads/x.png

`shot.mjs` serves the repository itself and runs Chrome from `/opt/google/chrome/chrome`; the server
lives in the same process because a backgrounded server dies when the shell call returns. Fidelity
check: an unpinned goblet squat at 390 prints CAM `1.9354,0.8668,3.0384,...` against the pin above,
so it frames what the previous agent framed.

Two traps found in it:

- **The shipped `#cam` pin sets the camera position but never sets the OrbitControls target**, so a
  pinned render actually looks at (0,0,0). Every pinned comparison in this project was framed that
  way. They are still controlled (identical both sides), but the pin does not mean "aimed at the
  target it names", and a close-up cannot be made with it as shipped. The harness takes a separate
  `#tgt=x,y,z`; the shipped pin is deliberately **not** fixed, because that is a product change.
- **Device scale factor above 2 changes the framing.** For a 3x look, raise the stage width
  (`--w 1170`, same aspect) rather than the dsf.

## Committed, uncommitted, and untouched

Nothing in the app was changed. The body file is untouched. New files only: `tools/render/`,
`tools/probe-islands.mjs`, `tools/probe-bridge-topology.mjs`, `tools/probe-arm-border.mjs`,
`tools/probe-arm-border-rows.mjs`, `tools/probe-seam-weights.mjs`, `tools/probe-seam-pairs.mjs`,
`tools/probe-fin-or-crease.mjs`, `tools/probe-shoulder-slice.mjs`.
