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

---

# Third handover, 29 December 2026: what was tried, what shipped, and why the shoulder stops here

## The answer to the question the file opens with

The shoulder was never a hole. The arm is a closed capsule welded to the torso along the top of the
shoulder, overlapping a torso that is complete underneath it. Deleting the arm island's triangles
leaves a smooth torso where the armpit was, so there is nothing behind the plate but torso.

What is visible is the arm shell's rim, standing off the chest and meeting it at a sharp angle
(crease angle 2 to 20 degrees along most of the seam, 180 being flat). The dark line under it is a
20 mm void between two closed surfaces, and the plate is the rim's own fold.

## What was tried, in order, with the outcome

1. **Push the inner wall into the torso** (overlap, as most character meshes are built). 108
   vertices, median push 34 mm, max 62 mm: 3.5 pixels of the frame changed. The plate's vertices sit
   30 to 60 mm from the torso and were not in reach.
2. **Push straight at the midline**, 133 vertices, up to 89 mm: the armpit crumpled into folds and
   the plate stayed.
3. **Skirt the rim** - duplicate the rim ring, push the copy inward, bridge with a band. Built on
   both sides: 59 vertices and 116 triangles per side, vertex count 12,010 to 12,128, mask and
   relief grown in step (72,768 and 145,536 bytes). This closes the 20 mm void, which is real and
   worth having, and it changes 132 pixels. **It cannot touch the plate, and this is the sentence to
   remember: a skirt leaves every existing vertex where it was, so by construction it cannot change a
   silhouette.**
4. **Soften the normals across the rim** (viewer-side, geometry untouched, 1,283 normals averaged
   over a 50 mm band). 11 pixels of the frame changed at 390. **Reverted.** At 390 the plate reads by
   its outline against the background and against the torso, and a normal cannot move an outline.
   The change is not in the tree; the numbers are here so nobody tries it again.

## The trade, in the words it was decided in

A shoulder that is 80 per cent right and a submission that is finished beats a shoulder that is 95
per cent right and a video that is not cut. The remaining fix is a re-sculpt of the shoulder, which
was ruled out because it moves a limb's volume and the vendored clips cannot be re-derived. Do not
reopen this before the submission.

## The default week, printed rather than remembered

`tools/print-default-week.mjs` runs `buildWeekPlan(DEFAULT_PROFILE)`:
level beginner, goal general, equipment home. Five training days, three slots a day, two rest days,
15 slots and 15 distinct exercises:

    pushup, squat, plank / jumpingjack, glutebridge, bandrow / chairdip, superman, calfraise
    / rest / deadbug, gobletsquat, dbrow / inclinpushup, stepup, closegrippushup / rest

None of the gym names in the video list (bench press, pull-up, deadlift, cable row, machine shoulder
press) appears in it. The default user never meets them unless they switch equipment to gym, which
also changes the pool, the difficulty ceiling and the cardio swap.

## The deletion test, and why the plate cannot be deleted

`tools/delete-plate.mjs` deletes only the arm faces that are hidden from every one of ten view
directions (the camera presets plus a margin above, below and to each side). Strict by construction:
one visible ray keeps a face.

- Arm faces below the weld that face the torso: **2,306**.
- Hidden from all ten directions: **166**. The other **2,140 (93 per cent) are visible from at least
  one direction, and the plate is among them.**

Deleting the 166 changes 4.5 pixels in the goblet squat, 47 in the pushup and 93 in the plank, with
no see-through anywhere. So the deletion is safe and does nothing: the plate is not a hidden wall
behind which the torso waits. It is the visible surface itself, and a face you can see cannot be
deleted without opening a hole to the background.

That closes the last cheap instrument. The plate is the arm's own shape meeting the torso at a sharp
angle, and removing it is a re-sculpt, which is out of scope by decision.

---

# Decisions, 29 December 2026 - read this section first

These are decisions, not findings. They were made with the numbers in this document in front of
them, and they are the state of the body work.

**1. The plate at the armpit is the arm's own visible surface. It stays.** It is not a defect of
assembly, a hole, a tear, a weight problem or faceting. It is the arm capsule's rim meeting a torso
that is complete underneath it. The only remaining fix is a re-sculpt of the shoulder, which is ruled
out because it moves a limb's volume and the vendored clips cannot be re-derived. Six instruments
were tried - bury, taper, push, skirt, normal smoothing, deleting hidden faces - and their numbers
are in this file so nobody spends a day rediscovering that each one misses.

**2. The skirt is in on both shoulders and closes a real 20 mm void.** 59 vertices and 116 triangles
per side, 12,010 to 12,128 vertices, mask and relief grown in step. It is **not** a fix for the plate
and must never be described as one: a skirt leaves every existing vertex where it was, so by
construction it cannot change a silhouette.

**3. The trade, in the words it was decided in:** a shoulder that is 80 per cent right and a
submission that is finished beats a shoulder that is 95 per cent right and a video that is not cut.

**And the sentence that saves the next agent a day:** the body is a kitbash of separate closed parts,
so at any joint where two parts meet there may be a rim standing proud of a complete surface
underneath. That is the model's construction, not a bug to hunt, and the armpit is simply where it is
most visible. Expect it again at the next joint; do not spend a day on it.

## Visibility at 390 across the default week

Rendered on the skirted body, app camera (not pinned), mid-clip, 390 wide, no zoom. Fifteen
exercises, `tools/render/shot.mjs --ex <id> --frac 0.5 --w 390`.

The armpit plate reads at 390 in: **jumpingjack** (arms overhead, both shoulders), **gobletsquat**,
**pushup**, **plank**, **closegrippushup**, **bandrow**. It does not read in squat, glutebridge,
chairdip, superman, calfraise, deadbug, dbrow, inclinpushup, stepup.

The elbow, hip and knee rims do not read as a hard edge or a slit in any of the fifteen at 390, and
the hip is under the shorts in all of them. On this evidence the other joints get no skirt.

Two of the fifteen have no clip and render in the rest pose: **superman** and **inclinpushup**
(`clipForExercise` returns null for both). They are therefore not evidence either way, and they are a
gap in the week in their own right - a default-week exercise with no animation.

## Where the skirted body actually is, and how to install it

The branch still ships the original `public/anatomy/body.fitted.glb`. The skirted body was built and
rendered but **not installed**, deliberately: the gate (`node tools/gate.mjs`) refuses to run without
a build, and a full build cannot complete in this sandbox, so the body change could not be verified
against the gate before being committed. An unverified body change on a branch is worse than a
documented command.

To install it, with the artefacts this session produced:

    node tools/add-arm-skirt.mjs --side left --depth 0.05 \
      --out /tmp/skirtL.glb --mask /tmp/maskL.bin --relief /tmp/reliefL.bin
    node tools/add-arm-skirt.mjs --side right --depth 0.05 \
      --in /tmp/skirtL.glb --mask-in /tmp/maskL.bin --relief-in /tmp/reliefL.bin \
      --out public/anatomy/body.fitted.glb \
      --mask public/anatomy/shell-muscles.bin --relief public/anatomy/body-relief.bin

Then build, then run the gate. Expected: 12,128 vertices, 21,392 triangles, mask 72,768 bytes,
relief 145,536 bytes. The two length checks in the viewer are what catch a mistake here - the mask
throws, the relief logs and bails - so a body installed without its bins renders plain and says so in
the console.

The rendered artefacts from this session are `/downloads/body.skirt.glb`,
`/downloads/shell-muscles.skirt.bin`, `/downloads/body-relief.skirt.bin`, and the harness serves them
in place of the shipped ones with `--body`, `--mask` and `--relief`, which is how every comparison in
this document was made without touching the app.

## One line that outlives the shoulder

The fifteen-exercise visibility render is what surfaced two default-week exercises with no clip
(superman, inclinpushup), which is a broken screen and a far worse defect than the plate. **A render
pass at 390 across the whole default week should be a standing check before any release, not a
one-off.** The harness for it is `tools/render/shot.mjs` plus `tools/print-default-week.mjs`, and
between them they cover the whole loop in about a minute.

## Final state of this branch, 29 December 2026

`try/muscle-relief`, eight commits, nothing pushed, nothing tagged, nothing merged. The shipped body
is unchanged. The app code is unchanged: the one viewer change made during this work (softening the
shoulder normals) was measured at 11 pixels of difference and reverted. The skirted body exists as an
artefact and as two commands in this document, deliberately not installed - it closes a void that is
invisible at 390, and it was not worth a body-file change and a verification cycle in the last week
before the deadline.

## The unlayered band on the outer arm: a known systematic gap, measured and left alone

Asked whether the unlayered triceps vertices are a deliberate seam or a hole. Measured, they are
neither: they are a systematic band produced by the bake's own rule.

- In the arm region (|x| >= 0.15, y 0.95 to 1.34) there are 1,097 vertices and **371 of them carry no
  layer (33.8 per cent)**. They form one contiguous band at the limb's outer edge, |x| 0.30 to 0.39.
- They are mirrored: the arm-bone-dominant slice of the band comes out as exactly two groups of 31,
  one per arm, positions identical to three decimals.
- Cause: `bake-shell-muscles.mjs` assigns a layer only when a muscle vertex is within 50 mm, and the
  muscle cloud does not reach the limb's lateral border, so those vertices fall through to id 0.

**Rendered at 390 with the highlight on and it does not read as a stripe.** closegrippushup (triceps
0.85, the only triceps-primary exercise in the default week) and dbrow (biceps 0.4 - there is no
biceps-primary exercise in the default week at all; the biceps is secondary in both rowing
movements). At 390 the highlight itself is subtle and the band sits at the silhouette, edge-on, which
is the least legible place for it. Left alone by decision, to be revisited with the skirt after
5 January.

**Do not fix it by lowering the 50 mm cutoff.** 59 per cent of the body is deliberately unlayered
skin; a global change would repaint hands, feet and skull. If it is ever fixed, the safe form is a
nearest-label fill: for each unlayered vertex whose one-ring majority is a single layer, copy that
layer, two or three passes, and nothing else. That touches the 371 arm vertices plus whatever the
same rule finds at the calf and glute edges, and needs the mask re-baked and both length checks re-run.
