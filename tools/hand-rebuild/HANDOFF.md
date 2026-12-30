
## 19:17 CORRECTION, read before rebuilding: the ARM skin is displaced too, not just the hand
Measured on the original mesh (body.fitted.glb), left side, right within 2 mm:
- The arm mesh's tube (radius 41-57 mm about its own centre) has its centre 68 mm off the forearm
  bone axis at the elbow, drifting to 103 mm at the distal end. Radial distance of the 198 forearm
  vertices to the elbow->wrist line: min 1.1 mm, p10 21.8, median 106.0, max 144.9 mm - the bone axis
  runs along one edge of the tube, not down its middle.
- The arm's distal cap centroid is 125.0 mm from the wrist joint (the hand region's wrist centre was
  122.3 mm from it). So the arm and the hand carry the same displacement, growing distally: the whole
  distal arm skin is registered to a different armature pose.
- Anchors that are NOT displaced: elbow joint 4.6 mm from the nearest mesh vertex, knee 5.6 mm,
  shoulder 27 mm. The offset grows along the forearm toward the wrist.
So "rebuild the distal forearm taper on the bone axis" is not enough by itself: the arm's centre line
has to come onto the bones as well, which means a graded registration of the whole arm from the
armhole (where it must stay welded to the torso) to the wrist, not a taper of the last 10 cm.
Consequence for the specialist's plan: the fixed reference cannot be "proximal forearm to u = 100 mm
untouched" if the goal is skin-on-bone, because the proximal forearm is 68 mm off its bone too. Two
readings, and this needs a decision: (a) skin-on-bone everywhere, so the whole arm is graded onto the
bones and the armhole takes the shear; or (b) keep the arm where it is and accept a skin that is off
its bones by 68-103 mm, which is only visible where the skin must contact something (the hands on the
bar, which is the actual complaint).

### Two rebuild attempts, both measured, neither accepted
- step2b v1 (sections re-laid on the bone axis, radii rescaled): axis 0.98 deg, ulna distance preserved
  3.3 mm, but the radius scaling was driven by a mean radius of 96.9 mm (the band included outliers),
  so band volumes collapsed to 0.09-0.28 of the original. Rejected.
- step2b v2 (one graded translation per side, weight 0 at the arm's proximal end and 1 at the cap,
  D = 100.9 mm): axis 3.04 deg (target <= 15), but the sleeve/arm overlap opened from min 0.00 /
  mean 41.88 mm to min 6.63 / mean 45.99 mm, the ulna surface distance went 3.3 -> 9.87 mm, and the
  last band's volume ratio blew up to 2.95 because the falloff shears the cap. Rejected.
- What v2 shows is the shape of the right answer: a graded translation, no rotation, with a FLAT top
  over the distal 6-8 cm so the cap translates rigidly (that is what preserved the seam exactly in
  step 2), decaying to zero at the armhole. Neither attempt is committed as a body; only the numbers.
- Scripts: `step2b.py` (v2 as described), `body.step2b.glb` is the v2 export and is NOT accepted.

## 19:23 step 2c (route (a), the specialist's method) and a structural finding that stops it
`step2c.py` builds the graded transverse field from the measured per-station offset between the
skin's centreline and the bone axis (not one global vector), transverse only, constant over the
distal 75 mm, weights welded as before. Results on the left (right within 1 mm):
- forearm centreline offset from the bone axis after the field: 5.9, 3.4, 2.9, 7.2, 7.6, 1.2, 5.0,
  then 63.9 and 75.6 mm in the last two stations. Band volume ratios 0.99-1.04 (target 0.95-1.05).
- centreline vs bone axis: 20.97 deg (target 5). Cap not rigid: 23 of its 28 vertices did not move.
  Ulna surface distance 3.3 -> 14.65 mm. Sleeve overlap min 0.00 -> 12.23 mm.
- With a geodesic weight from the armhole instead of u, the armhole pins perfectly (0.000 mm) but the
  cap stops moving entirely: 23 of 28 cap vertices sit ON the armhole loop.
WHY: **the arm component has no armhole.** Its only boundary loop is 80 vertices spanning u = -233 to
+167 mm, the whole length of the arm (400 mm), 27 of them in the cap region, bounding the shell from
the shoulder right down to the wrist. It is an open shell with a slit down its length, not a tube with
a ring at the shoulder. So "zero at the armhole" cannot be expressed as a distance from a loop, and
pinning the loop pins a line down the entire arm.
What the next run should do, in order of preference:
1. Close or re-stitch the arm shell first (the slit is an existing defect; the torso presumably has
   the matching edge) so there is a real armhole loop, then apply the specialist's field as written.
2. Or keep the u-based field but pin the loop's vertices that lie in the proximal 60 mm only, and
   let the rest of the loop move with the field - which leaves the slit as it is today.
3. Either way, verify the cap moves as one rigid block (pairwise distances unchanged) before anything
   else, because that is what keeps the sleeve overlap intact.

## 19:34 STEP 3: the arm is on its bones (body.step4.glb). Read this before touching the arm again.
Run 2 of the arm work. Fresh workspace: the previous /workspace/handfit was NOT visible, so the
scripts were recovered from the run-1 transcript and step 1 was re-run from scratch. It reproduces
exactly: left flip -1 roll 180, 101.8 deg, cost 14.59 mm; right flip +1 roll 0, 101.9 deg, 14.57 mm;
hand 195.8 mm against the rig's 188.9; rest-skin err 0.0005 mm. `body.step1.glb` is byte-equivalent in
geometry to the accepted one, and `step1_T.json` now carries the per-side (R, t) so nothing needs
re-fitting.

### STEP 1 ANSWER: stitching the arm shell is unnecessary AND impossible as specified
The arm component's single 80-vertex boundary loop is a lengthwise SLIT, and the two sides of the
slit are duplicate coincident vertices: 42 of the 80 loop vertices have another loop vertex within
0.05 mm (the loop is, in order: one side of the slit u -18..-233, around the proximal rim, back up the
other side u -231..+167, around the distal opening u 149..167, then down a third coincident edge
u 154..-3). The distal end is an OPEN ring, not a closed cap (visible in renders: you can see into
the tube).
- Consequence: a field that is a function of the axial coordinate u moves both sides of the slit by
  the same amount, so the slit cannot tear. "Zero at the armhole" only ever needed to mean "zero over
  the arm's proximal 60-70 mm", which is where the arm is buried inside the deltoid shell (comp 33/10,
  y 1.112-1.453). Pinning that region, not a loop, is what the field needs.
- Stitching would mean re-indexing one side of the slit onto the other, which changes `indices` and
  leaves orphan vertices: not allowed, and not needed. Nothing was stitched. The loop count and size
  are unchanged (1 loop, 80 vertices) after the correction, so no new boundary and no detached
  vertices.

### THE DECISION THAT MATTERS: the arm must NOT be twisted, and this is why
Applying the step-1 rigid transform graded over the arm (route (a) as written) closes the seam
exactly - ring to rim min 0.00 / p50 0.00 - but it is wrong for two independent reasons:
1. **It is a twist.** T's rotation is 101.84 deg about an axis 0.927 along the forearm axis, i.e. a
   pronation, not a re-orientation. Measured against the rig's own anatomy: the radius-ulna (coronal)
   axis is 42.5 deg in the transverse frame, and the arm's cross-section major axis is 53-58 deg in
   the forearm - consistent, 11-15 deg. After the twist it is 125-132 deg, i.e. 80 deg away from the
   coronal plane. The forearm would be rotated a quarter turn off its bones.
2. **Linear interpolation of a rotation contracts.** p -> p + w(Rp + t - p) is a scaled rotation for
   w<1: at w=0.5 and 101.8 deg the shrink factor is 0.64. Measured on the upper arm (fixed vertex
   sets): band sd 29.6/42.7 mm -> 18.7/27.7 mm, a 35 per cent crush, and edge strain down to 0.38.
   Per-band rigid residual peaked at 17.7 mm rms. That is what the earlier attempts were seeing as
   "band volumes collapsed".
So route (a) is rejected. `body.step3.glb` is that attempt, kept as evidence only.

### What body.step4.glb does (`step4.py`)
Per side, a pure per-station translation, no rotation anywhere:
- Each cross-section's centre is moved onto the bone axis: target offset 0 for the upper arm, ramping
  to the sleeve's own 27.8 mm offset over the distal forearm (u 20 -> 87 mm), then a single constant
  translation over the distal 75 mm (u >= 87 mm, 100 vertices a side) so the cap is rigid by
  construction - pairwise distances exactly unchanged, not approximately.
- Zero at the arm's proximal end (smoothstep from u = -233 mm), so the deltoid junction does not move:
  the arm's proximal 60 mm stays where it was, which is what the shoulder needs (the shoulder joint is
  a recorded skeleton limit, 27 mm, not fixed here).
- Offsets are measured per 20 mm band with a bounding-box centre (the vertex centroid is unusable: it
  swings 40 mm between adjacent 10 mm bands because the sampling is uneven and the slit duplicates
  vertices), smoothed with a 3-band moving average and interpolated.
- Weights welded on both sides of the seam (arm side: wrist bone by smoothstep over the last 60 mm;
  hand side: to the 54-vertex rim, smoothstep over 30 mm), so the seam rides the wrist frame. Geometry
  of the hand region untouched; only JOINTS_0/WEIGHTS_0 changed there.
- Only POSITION, NORMAL (recomputed for moved vertices only), JOINTS_0 and WEIGHTS_0 written. Vertex
  count 12010, triangles 21160, indices, ordering, bone names and IBMs unchanged; rest-skin err
  0.0005 mm; weight sums to 1.3e-7.

### Numbers, left side (right within 1 mm)
Centreline offset from the forearm bone axis, 40 mm bands, u in mm from the elbow (wrist at 246.6):
| u band | -240 | -200 | -160 | -120 | -80 | -40 | 0 | 40 | 80 | 120 | 160 |
|---|---|---|---|---|---|---|---|---|---|---|---|
| original | 44.2 | 30.0 | 24.0 | 26.9 | 44.1 | 58.4 | 71.5 | 75.1 | 78.4 | 85.5 | 84.2 |
| step 4 | 43.5 | 27.8 | 20.1 | 15.2 | 17.6 | 13.2 | **7.9** | 21.2 | 27.1 | 31.6 | 40.0 |
Elbow 71.5 -> 7.9 mm. The distal 40 mm sits at 32-40 mm on purpose: it is heading for the sleeve's
27.8 mm, and the last 75 mm is one rigid block.

Shape is preserved, unlike every previous attempt: per-band rigid residual <= 2.9 mm rms (variant A:
17.7 mm), edge strain p50 1.000 / p95 1.19 / max 1.33 / min 0.76, band areas within 3 per cent of the
original along the whole arm.

Seam, measured the way it should be - distance from the 54 sleeve-rim vertices to the arm's SURFACE
(point-to-triangle, not vertex-to-vertex; the old ring-to-nearest-arm-vertex number was meaningless):
| body | min | p50 | p90 | max |
|---|---|---|---|---|
| original | 0.00 | 0.27 | 1.86 | 4.83 |
| step 1 (accepted hand alone) | 0.01 | 1.37 | 6.91 | 12.02 |
| step 3A (twist) | 0.00 | 0.23 | 1.86 | 12.16 |
| **step 4** | **0.03** | **1.09** | **4.29** | **8.25** |
So the sleeve junction is back within a few millimetres of what was authored, without twisting the arm.

### Two acceptance criteria that cannot be met, and why - put these to the specialist
1. **"ulna surface distance back to about 3.3 mm" is impossible for a correct arm.** Ulna.l sits 1.4 mm
   from the forearm axis, i.e. the ulna origin IS the elbow joint. The original's 3.3 mm therefore
   means the elbow joint is 3.3 mm from the skin surface - the bone is poking out of the arm, because
   the skin was 68 mm off the axis. Once the skin is centred on the bone the ulna is ~40 mm from the
   surface, which is what a correct arm gives: step 4 measures Ulna 26.7 mm, Radius 29.2 mm,
   Offset.l 9.5 mm. Keeping 3.3 mm would mean keeping the defect.
2. **"forearm axis within 5 degrees" and "the ring on the sleeve rim" pull against each other.** The
   sleeve rim is 27.8 mm off the bone axis and twisted ~101.8 deg relative to the arm's cross-section,
   both residuals of the accepted hand registration. Meeting the rim exactly needs the arm twisted,
   which fails the anatomy; centring the arm on the bone leaves the sleeve 27.8 mm out. Step 4 splits
   it: on the bone to u = 87 mm, blended to the sleeve over the distal 75 mm. If the specialist wants a
   true 5-degree forearm axis, the sleeve has to be un-twisted by ~102 deg about the limb axis (it is
   a nearly cylindrical cuff, so that would barely change its appearance, but it is inside the
   accepted hand region, so it is not ours to do without a decision).

### What is NOT done yet, in order
1. **The 55-clip seam metric.** Not run in this workspace yet. `three@0.188.0` is now installed in
   `/workspace/taz-fitness/node_modules` (the clips are EXT_meshopt, so they must be decoded by
   three.js; glbio.py cannot read them). `seam_measure.mjs` from run 1 is not in this workspace - it
   has to be rewritten: load a body, play each of the 55 clips at 30 fps, skin the seam vertex sets
   with `applyBoneTransform`, and compare each to where the wrist bone's own transform carries its
   rest position. Baselines to reproduce before trusting it: body.fitted mean 14.90/17.36, p95
   48.15/57.06, max 183.9/222.0; body.step1 11.09/12.28, 29.76/32.59, 183.9/181.7; step 2 was
   0.0001/0.0001. Thresholds mean <= 1, p95 <= 2, max <= 3 mm.
2. **Deformation poses**: elbow flex/ext, pronation/supination, wrist flex/ext, radial/ulnar
   deviation, finger closure, wrist rotation with closure - checking the distal radius/ulna surface
   distance under pronation, and band volumes per pose. Then the shoulder across the exercise range.
3. The axis measure needs a better estimator than a line fit through band centroids (it is
   noise-dominated at 10 mm bands); use the 40 mm band centres above, or a cylinder fit.
4. Nothing pushed. No GitHub credential on the machine (unchanged).

### Files
`step1b.py` (re-fit + dump step1_T.json), `step4.py` (the field + export, `build()` takes U1/U0/UT0),
`meas.py`/`runmeas.py` (seam, sleeve overlap, band areas, ulna/radius, weights), `shape.py` (edge
strain, per-band rigid residual), `surfdist.py` (rim -> arm surface point-to-triangle), `gaps.py` (every
component's rim -> arm surface, the "no new gap" check), `m7.py`/`m8.py`/`m9.py` (band shape, ellipse
vs coronal axis, robust centreline), `rarm.py`/`rwrist.py`/`rbody.py` (renders). Bodies:
`body.step1.glb` (accepted hand, arm untouched), `body.step3.glb` (twist variant, evidence only),
`body.step4.glb` (this step). Renders in `tools/hand-rebuild/renders/`.

### 19:35 THE GATE: the 55-clip seam metric PASSES on body.step4.glb
Harness rewritten in this workspace (`seam_measure.mjs`, needs the repo's node_modules; three@0.188.0
installed). It loads a body with GLTFLoader + MeshoptDecoder, plays each of the 55 clips at 30 fps,
and for every seam vertex (54 sleeve-rim + 100 arm flat-zone vertices a side) measures the distance
between its skinned position (`applyBoneTransform`) and where the wrist bone's own transform carries
its rest position. 932,778 samples a side.
| body | mean L/R | p50 L/R | p95 L/R | max L/R (mm) |
|---|---|---|---|---|
| body.fitted (original) | 15.20 / 17.47 | 8.71 / 9.21 | 48.47 / 58.08 | 199.7 / 222.0 |
| body.step1 (hand only) | 11.91 / 13.08 | 8.57 / 9.09 | 32.02 / 36.20 | 199.7 / 201.7 |
| **body.step4** | **0 / 0** | **0 / 0** | **0 / 0** | **0 / 0** |
The original baselines reproduce run 1's numbers (14.90/17.36, p95 48.15/57.06, max 183.9/222.0) to
within the different vertex set, so the harness is trustworthy. Thresholds mean <= 1, p95 <= 2,
max <= 3: step 4 passes at zero because the flat-zone vertices are single-influence on the wrist bone.

### The one visible defect left at the wrist
In the side view the arm's open distal end is now visible from one angle: the arm ends at u = 167 and
the sleeve's proximal rim is at u = 165.5, so the arm's end sits flush with the cuff's mouth instead
of 18 mm inside it as authored, and the cuff is 27.8 mm off the bone axis, so one side of the open
ring is exposed. Fix to try first (not built): give the distal block a ~20-22 mm axial component so
the arm's end goes back inside the cuff - about 7 per cent stretch over the 320 mm ramp, and it does
not touch the seam metric. `step4.build()` already takes an `AXIAL` parameter for this; the
displacement line that would use it is not wired up yet (an edit to `step4.py` did not apply).

### 19:40 Axial fix applied: the arm's distal end is back inside the cuff
`step4.build()` now adds `AXIAL=20` mm along the bone axis, graded by the same weight, so the arm's
open distal end goes from u = 167 to u = 187 and sits inside the sleeve's mouth (the cuff spans
u 165-260) instead of flush with it. The bug in the first attempt was a unit slip: `disp` is in mm and
the axial term was added in metres, so 20 mm became 0.02 mm.
- Seam gate re-run: still 0 / 0 / 0 / 0 on both sides, 932,778 samples a side, 55 clips.
- rim -> arm surface 0.01 / 1.08 / 3.82 / 6.69 min/p50/p90/max (was 0.03 / 1.09 / 4.30 / 8.26).
- Edge strain p50 1.022 (was 1.000), p95 1.235, max 1.353, min 0.796; per-band rigid residual
  unchanged at <= 2.9 mm. The 20 mm costs about 2 per cent median strain and buys the end being
  buried; it adds length only distal of the elbow, so it does not touch the acromion-radiale
  landmark, which is measured between the shoulder and the radial head.
- The exposed ring is gone from the side render. What remains is a small patch of the arm's
  INTERIOR visible through the cuff's mouth on the medial side, because the cuff is 27.8 mm off the
  bone axis while the arm's ring is 31-50 mm in radius: on the narrow side there is a ~14 mm gap
  between the arm's surface and the cuff's wall. Closing that needs either a flared wrist or a
  re-seated sleeve, both of which are geometry decisions, not parameter tuning.

### 19:47 STEP 2 STARTED: the grip is blocked on the re-weight, and here is the number
`grip.py` builds the grip pose on the rig's bones (88/100/65 flexion at proximal/middle/distal,
thumb abducted 40, all about the MCP-row axis), skins the mesh, places a 28 mm bar on the axis
through the MCP row, solves the bar offset along the palm normal so the fingertips meet it, and
measures each fingertip against the bar's surface. It runs and it renders - but the mesh does not
follow the finger bones, so the grip is not testable yet.

Measured on body.step4.glb, left hand, the total skin weight of each digit's own vertices on that
digit's own phalanx chain:
| digit | vertices | weight on its own chain | what it is bound to instead |
|---|---|---|---|
| index (mapped 2) | 89 | **0.0 %** | thumb distal 42 %, thumb proximal 32 %, middle phalanx 15 % |
| middle (3) | 127 | **0.0 %** | thumb distal 55 %, thumb proximal 24 %, LeftThumb 12 % |
| ring (4) | 126 | **0.0 %** | thumb distal 66 %, thumb proximal 20 %, LeftThumb 12 % |
| little (mapped 5) | 123 | **4.8 %** | thumb distal 59 %, thumb proximal 23 %, LeftThumb 13 % |
| thumb (1) | 64 | 100 % | - |
The palm's 424 vertices are the same story: LeftThumb 346, thumb proximal 307, thumb distal 257,
LeftHand 207. So the whole hand is bound to the thumb chain, which is exactly the defect run 1
recorded ("three of the four fingers carry zero skin weight on any phalanx, and the vertices that do
carry weight on the fingers are bound to the thumb chain") and it was never fixed. Posing the finger
bones therefore moves nothing; the fingers follow the thumb.
This is the reason the hands never sat on the bar, and it is stage D of the original protocol, not a
grip problem. Order is fixed by the protocol itself: re-weight first, then pose.

### Re-weight plan (next run, in this order)
1. Segment the hand region by DIGIT, not by proximity: `lm3.hand_frame_mesh` already returns
   `digits` per vertex, and the 2/5 labels are swapped relative to the bones - match mesh tips to
   bone tips (direct 261 mm vs swapped 83 mm) and use the swap.
2. Per vertex, assign weights over that digit's own chain plus the wrist, by distance to the bone
   segments with a Gaussian sigma ~18 mm (`stage.reweight` already does exactly this and is in the
   repo), then 3 smoothing passes over the 9 nearest neighbours, top 4, normalise.
3. Metacarpals and palm to the wrist + carpal + metacarpal bones only, never the phalanges.
4. Validate on the exported GLB reimported: every digit's own-chain weight >= 90 per cent, thumb
   stays 100, weight sums exact, and the rest pose unchanged to 0.0005 mm.
5. Then run `grip.py` again: it is ready, and it reports the fingertip-to-bar distance for the five
   grip checks (penetration <= 1 mm, hover <= 3 mm at each fingertip and the palm contact).

The 2/5 swap is worth knowing generally: `digit_bone_names` builds chains index..little, and the
kmeans ordering in `lm3` labels them by angle, so mesh digit 2 is the little finger and mesh digit 5
is the index. Any earlier per-digit number in this handoff that used the raw labels has them swapped.

### 19:52 RE-WEIGHT DONE (body.step5.glb). The fingers are bound to their own bones.
`reweight.py`, run on body.step4. Per hand vertex the candidate bones are that digit's own chain
(mesh digit -> bone chain with the 2/5 swap applied); palm and sleeve vertices get the wrist, the
three carpal bones and the five metacarpals, never a phalanx. Weight = exp(-(d/sigma)^2) on the
distance to the bone segment, sigma 18 mm; three smoothing passes over the 9 nearest neighbours,
each blended 50/50 with the unsmoothed weights so no vertex can lose its own support; then re-masked
to the vertex's own candidate set, top 4, normalised. Thumb vertices are NOT touched.
Gates, all met on both sides:
- own-chain weight: index 100 %, middle 100 %, ring 100 %, little 100 %, thumb 100 % (was 0/0/0/4.8/100)
- thumb: 64 vertices untouched per side, still 100 % on its own chain
- rest pose unchanged: skin_rest vs positions 0.00048 mm; weight sums to 1.3e-7
- ONE-BONE TESTS (the classic failure): rotate the little finger's proximal phalanx 40 deg ->
  only that digit moves, 52.34 mm, every other digit <= 0.001 mm, the whole rest of the mesh
  0.0005 mm. Rotate the thumb's distal phalanx 40 deg -> only the thumb moves, 9.92 mm, every other
  digit <= 0.001 mm, rest of the mesh 0.0005 mm. No cross-talk in either direction.
Pose with the re-weight (`grip.py`, body.step5): fingertips come in from 133-168 mm to 50-84 mm from
the wrist - the fingers curl now.

### GRIP CHECK STATUS: not passing yet, and the reason is the bar's placement, not the weights
Five checks against a 28 mm bar on the axis through the MCP row, bar offset solved along the palm
normal (best = 0 mm):
| check | measured | limit | verdict |
|---|---|---|---|
| fingertip vs bar surface, index | +20.4 mm hover | <= 3 mm | fail |
| middle | +16.9 mm | <= 3 mm | fail |
| ring | +24.1 mm | <= 3 mm | fail |
| little | -0.4 mm penetration | <= 1 mm | pass |
| thumb tip | +102.9 mm | <= 3 mm | fail |
So the fingers curl to a fist that is TIGHTER than the bar and the thumb is nowhere near it. The
bar's offset search minimises the mean of the four fingers, which is the wrong objective: with a
fixed curl the bar has to be pushed along the palm normal until the four fingertips sit ON its
surface, and the 88/100/65 angles have to come down until they do at one bar position. That is a
2-parameter solve (bar offset along the palm normal, and a single global flexion scale on the three
angles), not a tuning sweep. Renders at this stage are too tight and the bar is occluded by the
hand from the chosen camera - the next run should frame the hand alone with the bar, from the bar's
own axis, and against a plain background.

### 19:41 Anatomical bar + thumb opposition: thumb lands, fingers do not
`grip2.py`: the bar is now fixed from the anatomy, not solved - tangent to the palm's surface at
the distal palmar crease (the palm's most-palmar vertices in a 30 mm slab just proximal of the MCP
row), its axis parallel to the MCP row, centre at that point plus one radius along the palm normal.
Palm normal = lm3's n with its sign taken from the direction the fingertips curl.
- Thumb: swing 80 deg about the axis perpendicular to the palm normal and the bar, then flexion
  1.2x of 30 deg per phalanx -> the tip lands on the bar's surface, +0.19 mm, on the far side.
- Fingers: a global flexion scale of 1.09 gives ring -0.9 mm (contact) but index +21.5, middle
  +23.4, little +21.5 mm. A per-finger first-crossing search over 0.25-1.30 finds no crossing for
  those three at all: their tips never come within a bar radius of the axis at any scale, which
  means the bar is not in their curl plane - it is off the palm's centre-line, which the render
  shows directly (the bar crosses the hand at its edge, not through the palm's middle).
- Diagnosis for the next run: two things are wrong and they are separable.
  1. The crease point is taken as the single most-palmar VERTEX of the palm slab, which lands on a
     corner of the palm's rim rather than its centre-line. Take the centroid of the vertices within
     3 mm of the plateau depth instead, and verify the bar's axis passes through the palm's
     mid-line between the index and little MCPs.
  2. The contact rule to solve against is the one that was ruled: the bar contacts the PROXIMAL
     PHALANGES of the four fingers, not their tips. So the constraint is |distance from the proximal
     phalanx's surface to the bar's surface| <= 3 mm for all four, and the fingertips must end up on
     the FAR side of the bar (their projection past the bar's axis), not at a given distance from
     it. Solving the fingertips to the surface, as I did, over-constrains a 28 mm bar.
- Renders: `gr_perp.png` (down the palm normal) and `gr_axis.png` (down the bar's axis), shipping
  skin tone #F6EAD0 on the dark stage at exposure 3.4, hand alone, no torso. They show the bar and
  the fist, and they show the bar is off the palm's centre-line - use them as diagnosis, not as the
  deliverable.

### 19:47 Bar placed on the palm's mid-line: two fingers wrap, the two end fingers are short
`grip3.py`. The crease is now the palmar-surface plateau of the palm slab RESTRICTED to the mid-line
between the index and little MCPs (|lateral offset| < 12 mm) - the earlier version took the most
palmar vertex of the whole slab, which is the palm's ulnar rim, and that is why the bar kept landing
at the hand's edge. Palm normal n from lm3; the fingers curl toward -n, so the palmar surface is the
MIN projection and the bar's centre is one radius along -n from the plateau centroid.
- CHECK 5, the bar's axis between the index and little MCPs: **PASS** (-29.0 mm and +29.6 mm along
  the row).
- CHECK 1, proximal phalanx against the bar's near side (|d| <= 3 mm, no penetration > 1 mm):
  middle +0.09, ring -0.03 mm -> contact. Index +8.8, little +11.4 mm -> short at every flexion
  scale from 0.05 to 1.30, so not a tuning problem.
- CHECK 2, fingertip past the bar's axis: middle -19.0, ring -32.8 mm -> past. Index +26.4,
  little +37.9 -> short.
- CHECK 3, thumb pad on the far side: +28.9 mm from the bar, +18.2 mm along the palm normal - it has
  NOT come across the new bar position. It was at +0.19 mm against the previous (wrongly placed)
  bar, so the thumb solve has to be redone against this one.
- CHECK 4, penetration: 0 vertices inside the bar by more than 1 mm anywhere in the hand.
Diagnosis of the two short fingers: the MCP row is an ARC, not a straight line (index x 0.2954,
little x 0.2379, and the middle MCPs sit more palmar), so a straight bar tangent to the palm at the
mid-line touches the middle two and is 9-14 mm short at the ends however they flex. A real hand
solves this by pressing the bar into the palm (the skin and the palmar pad compress, and the ends
reach by the hand's own compliance) and by the fingers not being coplanar. Options, in order:
(a) let the bar sit 6-8 mm deeper into the palm and re-run all five checks - the two middle fingers
will then penetrate unless their flexion comes down, which the per-finger solve will do;
(b) give the bar a very slight crown (it is a real bar, so it is straight - do not bend it);
(c) accept contact at the middle and ring and report the two ends as the residual, which is what a
28 mm bar on a curved palm actually gives.

### 19:48 Joint solve: all four proximal phalanges on the bar; the thumb is the last defect
`grip4.py` solves, together, the bar's depth along the palm normal and one flexion scale per finger
(coordinate descent, 5 passes), with the thumb's reach in the same objective, then reports the five
checks. Vertex groups come from the re-weight itself - a vertex belongs to a digit's proximal phalanx
if that bone is its dominant joint - so the check no longer depends on a distance heuristic.
Solution: bar 3.0 mm OUT from the crease tangent, flexion scales index 0.96, middle 0.90, ring 0.78,
little 0.51; thumb swing 96 deg, flexion 1.5.
| check | result |
|---|---|
| 1 four proximal phalanges vs the bar | +2.45 / +2.28 / +2.42 / +2.12 mm -> all in contact, PASS |
| 2 fingertips past the bar's axis | middle -18.1, ring -19.4, little -34.1 -> past; index +22.6 -> short |
| 3 thumb pad on the far side | -0.29 mm from the surface but +13.5 mm along the palm normal -> near side, FAIL |
| 4 penetration > 1 mm | 95 vertices, worst -13.24 mm |
| 5 axis between index and little MCPs | -29.0 / +29.6 mm -> PASS |
The fingers are essentially solved: all four proximal phalanges within 2.5 mm of the bar and three of
four fingertips past its axis. Everything still wrong is the THUMB: it reaches the bar but presses on
its near side and crosses through it, which is the 95 penetrating vertices.
Next: give the thumb its own opposition solve - swing axis, swing angle and flexion - with the tip's
projection along the palm normal negative (past the axis) AND distance to the surface <= 3 mm AND no
thumb vertex penetrating. The current 96 deg swing about cross(palm normal, bar axis) carries it
across the palm but not over the bar.
`g4_n.png` (down the palm normal) is the first frame that reads as a grip: fingers over the bar, hand
wrapped, thumb on the near side where the defect is.

### 19:49 Thumb solved: it comes over the bar now. Penetration is the last defect.
`thumb.py`. The fingers are frozen at the joint solve's scales (index 0.96, middle 0.90, ring 0.78,
little 0.51) and the bar at its solved depth (+3.0 mm out from the crease tangent). The thumb's swing
AXIS is now a solved parameter: a = cos(phi) * cross(palm normal, bar axis) + sin(phi) * bar axis,
so phi = 0 is the old in-plane rotation and phi = 90 is a rotation about the bar itself. Grid over
phi 0-90, swing 20-120 deg, flexion 0.4-1.8, scored on the tip's side of the bar, its distance to the
surface and the number of penetrating thumb vertices.
Solution: **phi = 10 deg, swing 115 deg, flexion 1.1**.
| check | result |
|---|---|
| 1 four proximal phalanges vs the bar | +2.45 / +2.28 / +2.42 / +2.12 mm -> PASS |
| 2 fingertips past the bar's axis | middle -18.1, ring -19.4, little -34.1 -> past; index +22.6 -> short (accepted residual) |
| 3 thumb pad on the far side | +2.15 mm from the surface, **-5.4 mm along the palm normal -> past the axis, PASS** |
| 4 penetration > 1 mm | **69 vertices, worst -9.85 mm** -> FAIL |
| 5 axis between index and little MCPs | PASS |
The thumb no longer stands up over the bar: at phi = 10 the axis is almost the old one, and what
actually fixed it was the swing going to 115 deg with the flexion down to 1.1 - the earlier solves
were flexing the thumb hard and swinging it too little, so it arrived short and folded into the bar.
Check 4 is the last defect: 14 of the 69 penetrating vertices are the thumb, the other 55 are the
palm and thenar side, which the bar's cylinder cuts because the bar sits only 3 mm off the palm's
surface at the mid-line and the palm is not flat across the bar's 28 mm width.
Next: raise the bar a few millimetres and re-solve the four finger scales with it (they are frozen
now, so they have to come back into the objective for this pass), scoring penetration first. The
target is zero vertices beyond 1 mm with the four proximal phalanges still within 3 mm.
`t_thumb.png` is the frame that shows the thumb crossing: fingers over the bar, thumb across it.

### 19:54 Check 4 is not a tolerance problem: the bar is seated in the palm's hollow and still cuts it.
Ran the ruled pass: bar depth plus the four finger scales, penetration scored first (1000x), the four
proximal phalanges within 3 mm as a constraint (200x), palm allowed 2 mm, digits 1 mm. `final.py`,
`sweep.py`, `feas.py`, `diag2.py`.
**No depth satisfies both.** The tradeoff, measured:
- at the accepted depth (3 mm out) the four proximal phalanges sit at +2.12..+2.45 mm (contact) and the
  palm is cut by **7.49 mm** at 14 vertices.
- to bring the palm inside its 2 mm allowance the bar has to move out **5.49 mm** (depth 8.5 mm). At
  8.5 mm the four proximal phalanges can no longer all reach 3 mm: best per-finger scale with that
  digit out of the bar gives index +0.7, middle +13.0, ring +2.1, little +0.0.
The parent's hypothesis, tested rather than assumed: the palm IS a hollow and the crease point IS in
it. Palmar depth across the palm's width in the crease band (most palmar = most negative, mm from the
MCP row's centre plane): ulnar end -23.9, ulnar-mid -20.9, mid-line -15.0 and -13.8, radial-mid -18.2,
radial end -12.0. So the mid-line plateau sits **11 mm behind the ulnar eminence** and the bar is not
riding a ridge. What fails is the bar's shape: a 14 mm radius tangent to a hollow whose floor is flat
within ~2 mm over +/-15 mm digs in wherever the palm curves up, and it does so on the crease's radial
half (8 of the 14 palm vertices are at lateral +15..+30 mm) and at the ulnar eminence under its end.
Where every penetrating vertex is (dominant bone, mm inside the bar's surface):
| region | vertices | worst | note |
|---|---|---|---|
| palm, crease radial half | 14 | -7.49 | lateral -15..+30, axial -9.8..0 |
| ulnar-most finger, proximal + middle phalanx | 28 | **-9.85** | lateral -45..-26, the deepest |
| middle finger, middle + distal phalanx | 13 | -6.63 | lateral +19.6..+35.0 |
| thumb, distal + proximal phalanx | 14 | -5.08 | lateral +36..+67 |
| index, ring | 0 | - | clean |
The three digit groups are a pose defect, not a shape one: the solve scales one fixed per-phalanx
ratio (0/88/100/65 deg), so each finger's PIP/DIP folds into the bar while its proximal phalanx sits
correctly 2 mm clear. Freeing the three angles per finger is the next lever and it needs no shape
change. The palm's 14 are the compression question for the specialist.

### 20:02 Per-joint angles clear the penetration and cost the wrap. Two numbers that fight.
Ruled pass with the palm at a 5 mm allowance in the crease band and the bar's tilt free to 10 deg.
`fingers.py` (per-finger grid over MCP/PIP/DIP), `thumb4.py`, `rendfinal.py`.
Best configuration: **bar depth 9.0 mm, tilt +5 deg off the MCP row**, thumb phi 10 / swing 120 /
flex 0.8, per-joint angles
| digit label | MCP | PIP | DIP |
|---|---|---|---|
| 2 | 80 | 25 | 55 |
| 3 | 77 | 55 | 62 |
| 4 | 72 | 49 | 78 |
| 5 | 55 | 15 | 55 |
Checks there: proximal phalanges +0.02 / -0.51 / +0.01 / +0.01 (contact, pass); palm 0 vertices beyond
the 5 mm allowance, worst -0.31 (pass); digits 1 to 4 clean; digit label 5 **11 vertices, worst
-5.59 mm** (fail); axis between the MCPs pass. But check 2 collapses: only 2 of 4 tips are past the
axis (+27.1 / -1.5 / -11.6 / +7.2 against +22.6 / -18.1 / -19.4 / -34.1 at the accepted pose).
**The finding:** freeing the three angles per finger fixes penetration by straightening the PIPs, and
the wrap pays for it. Palm clearance wants the bar 5.5 mm further out; finger wrap wants it in. Depth
3 mm gives the wrap and cuts the palm 7.49 mm; 9 mm clears the palm and the fingers stop wrapping.
Depth 5.5 mm, where the palm sits at exactly its 5 mm allowance, is the compromise to solve at next.
**Thumb regression:** at 9 mm the crossing is lost. Its numbers pass (tip 3.78 mm from the bar, 16.2 mm
past the axis) while the frame shows it standing alongside the bar. So "tip past the axis" is not a
sufficient check for the crossing; the pad has to land on the index's middle phalanx. Targeting that
is confounded by the digit-label swap: the two candidate middle phalanges sit 63 mm and 130 mm from
the thumb, so neither is obviously the index. Resolve the label swap by bone tip distance first.
`g_thumb.png` is the frame; it shows the defect, not a deliverable.
**Body base:** every GLB here is built on the UNCORRECTED body - branch fix/hand-rebuild off
6a9120a. None of them carries fix/body-proportions-corrections (e5bf40c). Do not let one replace the
corrected body in the app.

### 20:03 THE DIGIT-LABEL TABLE. Read this before touching any per-digit number in this file.
`labels3.py`. Name-free and rest-pose only, so no pose or solve can influence it: each label group's
most distal vertex against the thumb's, plus the group centroid's lateral position along the MCP row.
| label | lateral along the row | to the thumb's tip | to the thumb's centroid | finger |
|---|---|---|---|---|
| 5 | -56.9 mm | 79.4 mm | 64.2 mm | **index** |
| 4 | -29.1 mm | 109.8 mm | 90.2 mm | middle |
| 3 | +1.4 mm | 123.4 mm | 109.1 mm | ring |
| 2 | +38.9 mm | 147.8 mm | 137.3 mm | **little** |
Negative lateral is radial (thumb side). The nearest-to-thumb ordering is 5, 4, 3, 2 and the lateral
ordering is the same, so the labels are exactly mirrored: **label d is finger 7-d**. The bone NAMES
are mirrored too - the label that sits nearest the thumb's opposite end is named "hand-2nd finger".
Consequences for everything above:
- the residual accepted at 7:49 as "index +22.6 mm short" is the **little** finger; the index is the
  one that wraps deepest (-34.1 mm past the axis at that pose);
- the 11 penetrating vertices at -5.59 mm in the depth-9 pose are the **index**;
- the pad's named target is the index's middle phalanx, i.e. the vertices dominated by
  `Middle phalanx of hand-5th finger.l` - 24 vertices.
An assignment by bone-tip distance over all four fingers agrees (mirror 115.9 mm total against 281 mm
for the identity), but that route depends on the bone names, which are mirrored, so use this table.

### 20:04 The named thumb contact and a 28 mm bar are in conflict on this hand.
`thumb5.py`, objective = the pad's distance to the index's middle phalanx plus no thumb penetration.
Best: phi 0 deg, swing 100 deg, flex 0.4 -> **pad 0.87 mm from the index's middle phalanx**, but the
thumb's tip sits 11.72 mm outside the bar while **20 thumb vertices are 10.28 mm inside it** and 23
palm vertices are 10.66 mm inside it. The pad only reaches that phalanx with the thumb's shaft passing
through the bar: there is not enough room for the thumb to go around a 28 mm bar to reach the index's
middle phalanx from this hand's thumb base.
That is the number for the ruling. It is not a tolerance question and not a solve that needs more
iterations.

### 20:04 THE APP ALREADY SHIPS A GRIP, AND IT IS AUTHORED, NOT SOLVED.
The one thing never checked tonight: what the product actually does. `lib/taz/grip-poses.json` and
`lib/taz/grip-pose.js`, used by `components/taz/anatomy-viewer.tsx` on the shipping path.
- **Handle diameter: 28 mm** (`barbell.handleDiameter = 0.028`). The fallback primitive mesh draws a
  shaft of radius 0.0145, i.e. **29 mm** - the app's own two numbers disagree by 1 mm. The real bar
  arrives as a GLB (`BAR_PIECE`) and replaces the primitives when it loads.
- **The pose is authored**: proximal 88, middle 100, distal 65 for every finger; thumb abduction 40
  degrees about the palm normal on the CMC, then flexion 25 / 35 / 30.
- The file's own provenance note: *the vendored solver cannot close the index or middle finger on a
  28 mm handle, 2 of 5 digits at best over five handle offsets, so the solver is retired from the
  shipping path and this file is the single thing that decides where a hand goes.* That is the same
  failure reproduced all evening, recorded independently by whoever wrote the file.
- **The bar follows the hands, not the other way round.** `buildProp` lays the bar's axis through
  each palm's `palm_along` anchor - halfway between the wrist and the index knuckle - so the hands
  close on the shaft wherever the clip puts them. Solving a hand onto a bar placed at the palmar
  crease is the inverse of the shipping pipeline.
- **The thumb's spare joint exists and the app uses it**: `LeftThumb` is the CMC, and grip-pose.js
  rotates it by the abduction angle about the palm normal before any flexion. Our solve used the same
  bone as a single swing axis. That is the missing reach, and it was already in the product.
Measured anyway, with each phalanx's own axis (bone direction x palm normal) as grip-pose.js does and
the bar at the crease: fingers close far past the bar (tips -65.1 / -33.7 / -70.5 / -8.8 mm), the
proximal phalanges stand 6.2 to 20.6 mm off it, 37 vertices penetrate, worst -9.26 mm. The authored
pose is not wrong; it is authored for a bar placed between the palms, which is where the app puts it.

### 20:05 The app's bar sits 5.1 mm INSIDE the palm, and that is why the fingers float.
`appanchor.py`, reproducing the app's own configuration on the mesh: the authored pose applied with
each phalanx's own axis, and the bar's axis through the `palm_along` anchor that buildProp uses.
- wrist to the index MCP: 84.2 mm; the anchor is 55 mm along that line.
- the anchor sits **19.1 mm behind the palmar surface** at the crease, i.e. inside the palm's flesh.
- a 14 mm bar whose axis runs through that anchor therefore has its palmar surface **5.1 mm inside
  the palm**. The bar is buried, not resting on the hand.
- with the bar there, the authored pose leaves the proximal phalanges **+6.4 / +35.2 / +27.3 / +3.0 mm**
  off the bar's near side and the tips at -36.3 / +6.4 / -32.5 / +28.3. Only two digits reach past the
  axis, which is the same "2 of 5 digits" the grip-poses.json note records.
The 55 mm anchor is a fixed distance from the wrist along the wrist-to-knuckle line, not one radius off
the palmar surface, so it does not move with the bar's diameter. That is the concrete defect behind
"the hands do not sit on the bar correctly", and it is in the shipping file, not in the mesh.
**Fixed the one-line disagreement:** the fallback primitive shaft is now radius 0.014 (28 mm) in
components/taz/anatomy-viewer.tsx, matching grip-poses.json's authored 0.028 handle.

### 20:06 The bar's axis is now tangent to the palm instead of buried 5.1 mm in it.
`components/taz/anatomy-viewer.tsx`, buildProp, one place: a `palmarDirection` helper (the normal of
the plane through the three proximal knuckles, negated - grip-pose.js builds the same normal and on
this rig it is dorsal), then `PALM_SURFACE_DEPTH = 0.0191` plus `BAR_SHAFT_RADIUS = 0.014` along it,
applied to both palm points. Nothing else moved. Typecheck clean on that file.
| | axis vs the crease plateau | bar's palmar surface |
|---|---|---|
| before | +19.1 mm dorsal | 5.1 mm INSIDE the palm |
| after | -14.0 mm palmar | tangent, 0.0 mm |
The authored pose measured at the corrected position (`appfixed.py`), each phalanx's own axis:
| signs fingers/thumb | proximal little/ring/middle/index | tips | thumb tip | vertices inside |
|---|---|---|---|---|
| -1 / -1 | +19.8 +3.2 +11.5 +3.5 | -62.1 -30.7 -67.5 -5.8 | -5.9 | 45, worst -11.06 |
| +1 / -1 | +8.3 +16.4 +8.0 +21.2 | -69.4 -26.7 -65.5 -4.8 | -5.9 | 38, worst -10.36 |
**All four tips get past the axis once the bar is tangent** - the index at -5.8 / -4.8 is the marginal
one. So the "2 of 5 digits" from grip-poses.json is NOT reproduced in this configuration. What remains:
the proximal phalanges sit 3.2 to 21.2 mm off the bar's near side rather than on it, the thumb's tip is
5.9 mm inside the bar under the authored abduction, and 38 to 45 vertices are still inside, worst
-10.4, because the crease plateau is 11 mm behind the thenar and hypothenar eminences - a tangent bar
at the crease cuts the eminences however the fingers are posed.
Caveat: this is a reproduction of the authored pose on the mesh, not the app's render, and the per-side
sign convention is our reading of grip-pose.js.

### 20:07 THE SENTENCE A NEW AGENT NEEDS FIRST
**The bar was buried 5.1 mm inside the palm in the shipping build.** buildProp used the palm_along
anchor as the handle's axis; on this body that anchor sits 19.1 mm behind the palmar surface, so a
14 mm bar centred on it had its surface 5.1 mm inside the flesh. Every pose therefore looked wrong,
every solve wanted the bar 3 to 9 mm further out than the app drew it, and we spent the evening
chasing a solver that was never the problem. After the fix in commit bb06359 the axis sits 14.0 mm
palmar of the crease plateau and the bar's surface is tangent (0.0 mm inside), and all four fingertips
pass the axis where only two did before.

### 20:08 Eminence tangent measured: it clears the palm and takes the bar away from the fingers.
`emin.py`, ridges taken within the palm's own width (|lateral| <= 32 mm), then one radius out from the
more palmar of the two, axis parallel to the MCP row.
- thenar ridge, most palmar: **-22.2 mm** along the palm normal at lateral -31.1 mm
- hypothenar ridge, most palmar: **-16.8 mm** at lateral +27.6 mm
- the thenar is the more palmar, so the axis goes to **-36.2 mm** - that is **9.4 mm further out** than
  the crease-tangent axis at -26.8 mm.
Authored pose against that bar: proximal phalanges **+14.9 to +35.3 mm** off the bar's near side (the
crease tangent gave +3.5 to +21.2), tips -14.1 to -78.7 well past the axis, thumb tip 8.0 mm inside,
41 to 47 vertices inside, worst -12.3.
So the eminence tangent is NOT a free win: pushing the bar out to clear the thenar takes it 9.4 mm away
from the fingers, and the gaps grow rather than shrink. Tangent to the eminences and reachable by the
proximal phalanges are in direct conflict with the authored pose, because the thenar ridge stands
9.4 mm palmar of the crease plateau. Resolving it needs the MCPs to flex further as the bar moves out,
which is what a real hand does and which the authored pose does not do.
Caveat: my reproduction of the authored pose on the mesh, per-side sign is our reading of
grip-pose.js, and one arithmetic slip in this run's print (a distance reported from the plateau
centroid instead of from the tangent axis) means the sign chain deserves a check against the app's
render before anyone acts on it.

### 20:07 SUPERSEDED: the eminence tangent is withdrawn. Crease tangent stands.
Ruled and recorded so nobody acts on the section above: **the eminence tangent is withdrawn.** It
assumed a rigid palm. The thenar eminence is a muscle belly and compresses under a loaded bar, and the
9.4 mm measured between the thenar ridge and the crease plateau is about what a firm grip squashes. A
bar tangent at the crease with the eminences inside it is the hand pressing into the bar, not the bar
cutting the hand - and the numbers show the eminence tangent makes the grip looser, not tighter:
proximal-phalanx gaps grow from +3.5..+21.2 to +14.9..+35.3.
**Shipping state is bb06359**: axis 14.0 mm palmar of the crease plateau, bar's surface tangent at
0.0 mm, all four fingertips past the axis, eminence contact treated as compression. Do not tune
grip-poses.json and do not change the authored 88/100/65 - a real hand flexes further as the bar moves
out and the fixed ratio does not, but that is a product decision made against a render, not numbers.
The eminence measurement stays in this file only as the evidence for why it was rejected.
**Stop measuring.** Three diagnoses in a row were wrong from numbers alone; the app's render is the
next fact and it belongs to the integration agent. Next work, in order and no deviations: the arm
flare blended over the distal 25 mm with its abort conditions, the sleeve cross-section measurement,
then the rebase onto e5bf40c.

### 20:14 Diameter is NOT the lever: a thinner bar does not move the pad at all.
`pad25.py`. The authored pose at the crease tangent, bar axis one radius palmar of the plateau, at
28, 27, 26 and 25 mm, both sign conventions.
| handle | proximal little/ring/middle/index | tips | pad to the index's middle phalanx | thumb tip | inside |
|---|---|---|---|---|---|
| 28 mm | +8.3 +16.4 +8.0 +21.2 | -69.4 -26.7 -65.5 -4.8 | 58.9 mm | -5.9 | 38 |
| 27 mm | +8.6 +16.8 +8.1 +21.3 | -68.9 -26.2 -65.0 -4.3 | 58.9 mm | -5.0 | 33 |
| 26 mm | +8.9 +17.1 +8.2 +21.5 | -68.4 -25.7 -64.5 -3.8 | 58.9 mm | -4.2 | 30 |
| 25 mm | +9.2 +17.5 +8.3 +21.7 | -67.9 -25.2 -64.0 -3.3 | 58.9 mm | -3.4 | 30 |
(the -1 convention gives the same pattern with the pad at 134.3 mm)
**The pad distance is identical at every diameter** - 58.9 mm in one convention, 134.3 in the other -
because `grip-poses.json` authors the SAME thumb angles for a 28, a 32 and a 40 mm handle. The pad's
distance to the index's middle phalanx is a property of the pose alone, so no bar diameter can close
it. What the diameter does change is only the fit to the surface: the thumb's tip goes from 5.9 mm
inside at 28 mm to 3.4 mm inside at 25, and the vertices inside drop from 38 to 30.
**So the diameter question is closed: it is not the lever.** If the pad is to land on the index's
middle phalanx, the authored thumb angles have to change - or be authored per handle - and that is a
product decision against a render.
Caveat that must travel with this: which bone set is "the index's middle phalanx" carries a one-finger
uncertainty in this reproduction because the bone names are mirrored too, and the two sign conventions
disagree by 75 mm. The app's render is the only thing that settles it.

### 20:14 Authoring the thumb: with the authored fingers held, the pad cannot reach. Report it, do not fake it.
`thumbauth.py`, the instrument the next run needs: pad distance from the thumb's tip to the index's
middle phalanx (the vertices under `Middle phalanx of hand-2nd finger`, which by the label table is the
index), searched over thumbProximal / thumbMiddle / thumbDistal / abduct with the thumb held out of a
28 mm bar tangent at the crease.
- the authored pose (25/35/30, abduct 40) sits at **pad 134.3 mm** in the -1 sign convention, 58.9 mm
  in the +1 convention, and the thumb's tip is 5.9 mm inside the bar;
- the best any thumb pose reaches with the thumb out of the bar is **pad 67.1 mm** (thumb 72/0/0,
  abduct 0 - the thumb straight and pointing away), i.e. nowhere near a contact.
So **with the four-finger part of the pose held as authored, no thumb angles close the pad.** The
0.87 mm measured at 20:03 was reached only with a different, more open finger pose and with the
thumb's shaft passing through the bar.
The instrument's own calibration is the open problem: the two sign conventions differ by 75 mm on the
same pose, which is larger than any contact we are chasing. Until the app's render fixes the sign, the
absolute pad number cannot drive authoring - only comparisons within one convention can.

### 20:15 TOMORROW'S BOUNDED PLAN. Read this first.
Hard stop after the calibration plus ONE authoring attempt. The grip todo closes either way.
1. **Calibrate the pad instrument against the app's render** produced by the integration agent (review
   build, grip frame captured through the cloud browser). The two sign conventions differ by 75 mm on
   the same pose, so the absolute pad number cannot drive `grip-poses.json` until the render says which
   one is real. If the render is not there yet, say so in one line and stop - do NOT build a render
   path here; Chrome in this sandbox produces no frame at any size and that is already established.
2. **One authoring attempt.** Target: the thumb's distal pad on the index's middle phalanx, the thumb's
   shaft out of the bar. The four-finger pose may flex further if the attempt needs it - but report the
   pad distance AND the four fingertip positions afterwards, so it is visible that nothing which
   already works was broken to make the thumb work. Bring the render.
   If it cannot be done: bring the sentence that the authored four-finger pose and a thumb-over-index
   contact cannot coexist on this hand, with the numbers. We then ship the authored pose as it is and
   tell the user why. What is not acceptable is a third day of measuring.
3. Then the arm flare (blended over the distal 25 mm, abort if edge-strain p95 > 1.35 or the seam gate
   stops reading zero), the sleeve cross-section measurement, the rebase onto e5bf40c.
Deadline context: six days to submission, which also needs a demo video, a muscle map, equipment and a
publish. The grip is one element, not the project.

### 20:16 ACCEPTANCE NUMBERS for the thumb pose, ruled by the workshop. Use these, not "zero".
- **Pad-to-phalanx gap: target 0 to 2 mm, acceptance tolerance 3 mm, reject beyond 5 mm.**
- At 380 px the scale is 0.22 px per mm, so 3 mm is 0.66 px and 5 mm is 1.1 px: a gap of 3 mm or less
  reads as contact at that resolution **provided the pad is correctly oriented and visibly pressing**.
  So the target is under 3 mm with the pad pressed, not zero. Report the gap in mm AND in px.
- **Author it offline into `lib/taz/grip-poses.json`.** No runtime solve: the grip does not change
  during a rep, the diameters are finite and known, and the four-finger pose is already correct.
  Keep the four fingers untouched and change only thumbProximal / thumbMiddle / thumbDistal - the
  smallest change that works is the one that ships. (Abduction only if it is genuinely needed, and say
  so.)
- **It does not ship without the user's eyes.** The render comes to main; if it passes main's eye it
  goes to the user as ONE image - the same frame, old thumb beside new, with the measured gap in mm and
  px - before it touches a shipping branch. **Do not merge, do not push, do not put it on release.**
  Author on `fix/hand-rebuild`, render, report, stop.
- **The check is the APP's render, not this reproduction.** Three diagnoses in a row were right in the
  numbers and wrong on screen. The integration agent produces the review-build render.

### 20:27 OPEN QUESTION, and the two things not to re-litigate tomorrow.
The app render shows the hands OPEN beside the bar. Before authoring anything into
`grip-poses.json`, settle one thing: **is the authored pose being applied at all in the build that was
captured?** Test: the same frame at the default URL and with `?grip=off`; if the hands do not differ,
the grip is a silent no-op (`applyGripPose` returns false without a word when it cannot build axes, and
`public/anatomy/clips/bench-press.glb` animates 28 hand and phalanx nodes of its own, so the clip's open
hand is exactly what a before-frame looks like).
Two claims that were tested tonight and are settled - do not spend time on them again:
1. **The numbers in `grip-poses.json` are a closed fist, not an open hand.** Applying 88/100/65 per
   phalanx about each phalanx's own axis (the construction grip-pose.js uses) puts the fingertips
   49.6 to 83.5 mm from the wrist, against 164.2 to 195.8 mm at rest. The hand closes hard.
2. **The per-side sign is not the defect.** Both signs close the hand (sign +1 gives 39.3 to 75.7 mm
   from the wrist). An earlier guess that the fan shape in the crops was hyperextension from an
   inverted sign was tested and is wrong.
So if the grip IS being applied and the hand still looks open, the defect is in the axes or the bone
resolution, not in the angles and not in the sign.

### 20:37 The palm normal is DORSAL, and the placement error is not where it looked.
- **`palmNormal` in grip-pose.js comes out DORSAL on this body.** `cross(b-a, c-a)` from the proximal
  heads of digits 2, 3 and 5 equals the mesh's dorsal normal to three decimals (dot +1.000). The flip
  (one `.negate()`) is the direction fix: rendered, it curls both hands correctly for the first time.
  **Do not ship it without main's eye and then the user's** - it is a shipping-file change.
- The comment there says only "the plane through the three knuckles, which holds for every pose". It
  names a plane and never says which side is out, which is how the direction got assumed. When the fix
  lands, that comment states the side explicitly.
- **Placement, measured along the hand** (`place.py`): wrist to index knuckle 84.2 mm; the crease
  plateau centroid sits 63.4 mm along that line; `buildProp`'s palm_along anchor is a fixed 55.0 mm, so
  the anchor is 8.4 mm proximal of the crease, and after the bb06359 offset the bar's axis ends up
  **3.2 mm proximal of the crease and 14.0 mm palmar of it** - depth right, position within 3 mm.
- So the bar sitting "a hand's thickness too high" in the frame is probably **not** an anchor position
  error. The likely remainder is the wrist override: `grip-poses.json`'s `wrist["bench-press"]` carries
  `roll: 90`, and a 90 degree pronation turns the closed fist's hook away from the bar's axis. Measure
  the direction the fist's hook opens against the bar's axis before moving any constant.

### 21:06 WITHDRAWN: the dorsal-normal claim was circular. Do not cite it.
`lm3.bone_frame` builds `nb = cross(b-a, c-a)` from the same three knuckle heads that grip-pose.js's
`palmNormal` uses. So "palmNormal equals the mesh's dorsal normal, dot +1.000" compared the bone
construction against itself and was never a mesh measurement. **The flip is correct because the app's
render with it shows both hands curling properly - not because of that dot product.**
Step 1 (the printed mesh-vs-bone angle) is NOT done. The first gate failed: CPU-skinning
`public/anatomy/body.fitted.glb` in its rest pose puts vertices **4898 mm** from their raw positions, so
the inverse-bind reshape or the space convention in `reconcile3.py` is wrong. Fix the loader before
reporting any angle; an angle from a skin 5 m off is meaningless.
Also recorded: `body.fitted.glb` (the skin the app draws, `anatomy-rig.ts` MODEL_URL) has no
"Proximal phalanx of hand-3rd finger.l" - it is `LeftFingerBase`. Any bone-name logic needs that alias
on this file, exactly as grip-pose.js's own comment says.

### 21:14 THE LOADER IS FIXED AND THE GATE PASSES. The angle is 73-82 deg, with a caveat.
`bindcheck.py`, `reconcile4.py`.
- **The 4898 mm was a column-major array read as row-major.** `inverseBindMatrices` reshaped (n,4,4) must be
  TRANSPOSED: read row-major, IBM[0]'s bottom row prints [0, -1.534, 0.079, 1]; transposed it prints
  [0, 0, 0, 1]. **The bind gate:** for all 250 joints, max |jointWorld_j x IBM_j - the first| = 7.6e-07,
  so every joint shares one bind matrix, rest IS bind, B = identity, and skinned == raw (median 0.0 mm,
  std 0.0). `model.Body` needs that transpose wherever it composes inverse binds.
- **The angle:** bone normal (index knuckle - wrist) x (little knuckle - wrist) against the palm's own
  vertices by PCA = **73.3 deg**, and against three vertex-only landmarks = **81.8 deg**; both hands,
  identical to a tenth. Two routes in the same 73-82 band, so the geometry offset looks real.
- **Do not sign it off yet:** the routes disagree by 8.5 deg, and the distances are impossible - the
  wrist ring is 92.1/93.9 mm from the Hand joint and the nearest palm vertex to a knuckle is
  128.5/129.6 mm, on a hand ~190 mm long. The palm vertex selection (dominant joint = hand/metacarpal)
  is wrong on this file. Re-pin the vertices by landmark, re-print the angle and both distances; only
  then decide. If the angle stays in the 70s, the workshop's rule applies: **drop the geometry fit for
  this freeze** and take the fallback.

### 30 Dec, end of the arm work: THE ARM HAS NO ARMHOLET. Recorded as a finding, not a blocker.

**What the arm component actually is.** Its only boundary loop is **80 vertices spanning u = -233 to
+167 mm** - the full 400 mm length of the arm - and **27 of those 80 sit in the cap region**. So the
component is not a closed tube with a ring at the shoulder. It is **an open shell with a slit down its
entire length**, the two lips of the slit being what the boundary loop is made of. There is no armhole
anywhere in it.

**Why that defeated the field, three times.** A field that is zero at the armhole cannot be written as
a distance from a loop, because the loop is not at the armhole: pinning the loop pins a line down the
whole length of the arm, and any cap vertex that happens to lie on the loop can never move at all. That
is the whole explanation for **23 of the 28 cap vertices not moving**: they were pinned, not badly
weighted, and no amount of retuning the falloff could have moved them.

**What that means for the next agent.** The torso almost certainly carries the matching edge, so this
is the same class of defect as the sleeve shells - a piece of the body that is drawn closed and is not.
**Stitch a real armhole before applying any field to this arm.** Until there is a loop around the
shoulder opening and a matching loop on the torso, a shoulder field has nothing to be zero at.

**The pairing test, so nobody guesses which edges match.** For each boundary loop on the arm against
each boundary loop on the torso:

1. **Vertex count first.** A true pair matches exactly. If the counts differ the loops cannot be stitched
   without retopology, and that is the answer - do not interpolate.
2. **Register rigidly, then measure the residual.** Kabsch-align loop A onto loop B using the two loops'
   vertices in order, and report the RMS residual. A true pair sits under **0.01 mm**; a false pair is
   millimetres out even when the counts agree.
3. **Perimeter and edge-length sequence.** Compare the two loops' perimeters and the ordered sequence of
   edge lengths. A true pair matches both to floating-point noise; a false pair usually matches the
   perimeter and fails the sequence.
4. **Ordering direction.** A true pair traverses in opposite directions when seen from outside the solid.
   If both run the same way, one of them is inverted and the stitch would fold the surface.
5. **Coincidence, not similarity.** Check whether the loops are already geometrically coincident within
   0.5 mm. If they are, the mesh is stitched and only the vertex list is duplicated - then the fix is a
   **weld**, not a stitch, and the edge count of the merged surface proves it: 0 boundary edges after
   welding means the shells met exactly.

**What the arm work taught, in one sentence.** A mesh defect looks exactly like a parameter problem when
the parameter is being tuned against a surface that cannot respond to it: the numbers move a little, the
picture changes a little, and every attempt produces a plausible result, so the fault reads as "not
tuned yet" rather than "cannot be tuned" - and the way out is not a better parameter but counting the
boundary loops before touching the field.
