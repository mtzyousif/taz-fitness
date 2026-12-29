# Body form corrections, 29 December 2026

Eight surface corrections ordered by the workshop specialist, applied to
`public/anatomy/body.fitted.glb` on branch `fix/body-proportions-corrections`, cut from `36c5fca`.

Nothing is merged and nothing is published. `fix/body-proportions-ansur` (6a9120a) is untouched.

## What was protected

Only POSITION and NORMAL changed. TEXCOORD_0, JOINTS_0, WEIGHTS_0, indices, inverse bind matrices,
the mesh/skin/node JSON, bone names, bone hierarchy and node count are byte-identical to 36c5fca.
12,010 vertices, 21,160 triangles, 250 joints, 252 nodes, in that order. The 55 authored clips that
light muscle layers by name still bind to the same vertices.

## Method

Every number was measured on the skinned rest pose with the same method that produced the originals,
reimplemented here from the measurement agent's own scripts and verified against its 18 published
values: all 18 reproduce within 0.05 mm on the unmodified mesh before any correction was applied.

- Horizontal section at a stated height, intersected with the mesh, projected to the XZ plane,
  convex-hull perimeter as girth, X extent as breadth, Z extent as depth; torso sections exclude
  vertices weighted to the arm chain.
- Limb girths in sections perpendicular to the local rig axis.
- Head length glabella to opisthocranion on the midsagittal contour, breadth as the maximum X span
  at y = 1.640, height menton to vertex among head-weighted vertices.
- Biacromial between the skin vertices nearest the two scapular bone points; upper arm between the
  skin acromion vertex and the skin radiale vertex.

Each correction is a smooth compact-support displacement field with its own vertical window, so it
cannot reach a neighbouring region. Each amplitude was solved by secant iteration against its own
measurement, so the delivered value sits on the target rather than near it.

## The eight corrections, in the specialist's order

| # | Correction | Before | After | Target | Field |
|---|---|---|---|---|---|
| 1 | Chest depth | 260.2 | 228.1 | 228.1 | -32.1 mm in -Z on the anterior chest, full effect at the front surface, zero at mid-depth and behind; vertical window y 1.143-1.373; lateral fade 160-215 mm so the deltoid is untouched |
| 2 | Chest breadth | 300.7 | 296.8 | 296.8 | -3.9 mm inward in X on the outer chest, zero inside 55 mm of the midline; same vertical window |
| 3 | Neck girth | 408.5 | 372.2 | 372.2 | radial contraction about the section centroid at y 1.475, window 1.443-1.507 |
| 4 | Thigh girth at the gluteal-furrow level | 511.2 | 572.3 | 572.3 | radial expansion about each thigh section centroid at y 0.873; fades out at 0.800 below and 0.945 above so it runs smoothly through the hip section; bilateral |
| 5 | Calf girth at its widest | 298.6 | 365.2 | 365.2 | radial expansion about each calf section centroid at y 0.340, window +/-70 mm; bilateral |
| 6 | Head length | 204.3 | 194.1 | 194.1 | -Z compression of head-weighted vertices about z = 0.0141, faded out into the neck below y 1.52 |
| 7 | Head breadth | 159.4 | 149.1 | 149.1 | -X compression of head-weighted vertices about the midline |
| 8 | Head height | 238.9 | 232.1 | 232.1 | -Y compression of head-weighted vertices about the menton at y 1.4814 |
| 9 | Upper-arm longitudinal | 335.5 | 326.2 | 326.2 | graded shift along each arm axis, zero at the armhole, full at the radiale station, back to zero 95 mm into the forearm; bones untouched |

Steps 6-8 were re-solved once after step 8 because compressing the head vertically shortens the
glabella-to-opisthocranion y-gap: the length had drifted to 191.5 mm. The final figure carries the
three head targets exactly. The order was not changed.

## Full re-measurement, before and after

Same method, same levels. `Target` is the point target where the specialist gave one.

| Row | Level | Before | After | Delta | Target | After - target | Status |
|---|---|---|---|---|---|---|---|
| Biacromial breadth | skin acromion points | 303.5 | 303.5 | +0.0 | 401.2 | -97.7 | unchanged by ruling |
| Bideltoid breadth | y 1.318, widest X span | 494.9 | 494.9 | -0.1 | 478.3 | +16.6 | preserved |
| Chest girth, fullest | y 1.2575 | 980.4 | 912.9 | -67.4 | 967.6 | -54.7 | MOVED - see note 1 |
| Chest depth, fullest | y 1.2575 | 260.2 | 228.1 | -32.1 | 228.1 | +0.0 | corrected |
| Chest breadth, fullest | y 1.2575 | 300.7 | 296.8 | -3.9 | 296.8 | -0.0 | corrected |
| Chest girth, nipple proxy | y 1.240 | 970.6 | 907.7 | -63.0 | - | - | informational |
| Waist girth, navel | y 1.000 | 788.4 | 788.4 | +0.0 | 828.5 | -40.1 | preserved |
| Waist depth, navel | y 1.000 | 213.4 | 213.4 | +0.0 | 205.1 | +8.3 | preserved |
| Waist girth, narrowest | y 1.033 | 776.5 | 776.5 | +0.0 | - | - | informational |
| Hip girth | y 0.876 | 895.5 | 936.2 | +40.7 | 942.5 | -6.3 | MOVED - see note 2 |
| Hip breadth | y 0.876 | 325.0 | 340.7 | +15.7 | 322.2 | +18.5 | MOVED - see note 2 |
| Neck girth, infrathyroid | y 1.475 | 408.5 | 372.2 | -36.4 | 372.2 | -0.0 | corrected |
| Neck girth, narrowest | y 1.485 | 388.9 | 359.6 | -29.2 | - | - | informational, follows the correction |
| Thigh girth, gluteal furrow | y 0.873, right | 511.2 | 572.3 | +61.1 | 572.3 | -0.0 | corrected |
| Thigh girth, widest | rest pose | 530.2 | 538.3 | +8.1 | - | - | informational; widest is now y 0.866 |
| Calf girth, widest | y 0.340, right | 298.6 | 365.2 | +66.6 | 365.2 | -0.0 | corrected |
| Upper-arm girth, relaxed | perpendicular to axis | 385.4 | 386.4 | +1.1 | - | - | informational |
| Forearm girth, relaxed | perpendicular to axis | 356.4 | 356.3 | -0.1 | - | - | informational |
| Upper-arm longitudinal | acromion-radiale | 335.5 | 326.2 | -9.3 | 326.2 | +0.0 | corrected |
| Head length | glabella-opisthocranion | 204.3 | 194.1 | -10.2 | 194.1 | +0.0 | corrected |
| Head breadth | y 1.640 | 159.4 | 149.1 | -10.3 | 149.1 | +0.0 | corrected |
| Head height | menton-vertex | 238.9 | 232.1 | -6.8 | 232.1 | +0.0 | corrected |

### Note 1 - chest girth cannot be preserved
Depth -32.1 and breadth -3.9 act on the same section, so its perimeter has to fall. It lands at
912.9 mm, -67.4 below the 980.4 it started at, still inside the athletic p5-p95 band (898.4-1039.0).
No shape was invented to hold the perimeter. Depth and breadth are exactly on their numbers.

### Note 2 - the hip section shares the furrow skin, and the hip is allowed to rise
The hip section sits at y 0.876 and the furrow correction is at y 0.873, so they cut the same skin.
The first pass tapered the thigh field to zero 12 mm above the furrow to hold the hip down; that left
a hard shelf on the lateral thigh, which the render showed as a seam. Ruled out: a visible ledge
beats no number. The field now runs smoothly through the hip section and out by y 0.945, and the hip
rises with it: girth 895.5 to 936.2, breadth 325.0 to 340.7, both inside the athletic band
(877.3-1009.2 and 296.3-347.6). The ledge is gone in the render.

## Defects the numbers do not catch

Checked as edge-length distortion and per-vertex normal rotation across the corrected bands, then
looked at in the renders.

- Armpit, lat and pec-to-deltoid band: the first pass compressed edges to 0.55 of length. Widening
  the chest-depth lateral fade to 120-260 mm and running the arm shift from 200 mm along the arm
  axis brought the worst to 0.65, with normals to 23.9 degrees. It is a tighter fold at the pec and
  lat junction, not a hole, and it survives animation as a fold rather than a crease.
- Gluteal fold: with the smooth field the p99 normal rotation is 19.7 degrees. One vertex at
  (-0.07, 0.88, -0.12) still rotates 58.5 degrees where the inner-thigh weight transition meets the
  fold; it is inside the gluteal crease and does not read as a seam in the render, but it is the
  worst single spot on the body and is recorded here rather than smoothed away.
- Neck base: normals up to 16.4 degrees, no crease by measurement, but the neck now notches at
  1.475 (372.2) against 412.4 at 1.490 where the jaw overhangs. The step was there before at 40 mm;
  it reads slightly harder now.
- Head: normals rotate at most 1.1 degrees, edges 0.87-1.00. Smooth.

## One measurement artefact to know about

The radiale landmark is the skin vertex nearest the Radius bone point, 19.8 mm off it. Moving that
skin up 9.3 mm makes a different vertex the nearest one, so a fresh nearest-surface projection after
the correction reads 345.9 mm and looks like the arm got longer. The row above tracks the same two
landmark vertices as the original measurement, which is what the target refers to. Any future
re-measurement has to do the same or it will report a 20 mm error that is not there.

## Files

- `public/anatomy/body.fitted.glb` - the corrected body.
- `tools/body-corrections/` - the measurement, correction, build, verification and render scripts,
  the solved amplitudes and the auxiliary landmark data, so every number here can be reproduced.

## Deformation test, 29 December 2026

Three poses built from the rig's own bone rotations and skinned with linear blend skinning against the
250-joint skin (`tools/body-corrections/skin.py`, `poses.py`). At rest the skinning reproduces the bind
pose to 0.0004 mm, so the pipeline is sound.

**The rig is a set of independent chains parented to the Armature root, not one connected tree.** The
cervical bones C1-C8 and the ribcage sit on their own chains, so translating or rotating Hips does not
carry the thorax, and `RightLeg` has no children while the shin runs through `Knee.r` -> `Tibia.r`. A
hand-built pose has to transform every chain; the authored clips already do.

### The armhole is an open shell boundary, and it does not open

The mesh has 44 open boundary loops. The arm shell ends in an 80-vertex ring at the armhole
(centroid x -0.254, y 1.118) that is not welded to the torso shell. Measured as the point-to-triangle
gap between that ring and the torso surface:

| Pose | min | mean | max | vertices over 1 mm |
|---|---|---|---|---|
| rest | 0.01 | 0.14 | 0.62 | 0 of 80 |
| arms overhead | 0.00 | 0.14 | 0.80 | 0 of 80 |
| deep squat | 0.00 | 0.29 | 1.25 | 5 of 80 |
| twist and side bend | 0.00 | 0.19 | 1.02 | 1 of 80 |

The ring tracks the torso within about a millimetre through full overhead abduction, so the boundary
never separates. The web seen in the overhead render is stretched skin inside the arm shell where the
weights blend, not the boundary pulling away. A coordinated boundary field is therefore not built:
there is no visible opening to fix.

### Landmark rule

Track landmarks by barycentric coordinates on a fixed reference triangle: identify the landmark on the
original mesh, store its reference triangle and barycentric weights, and carry that same material point
through every deformation. Fixed vertex indices are acceptable while topology and vertex identity are
unchanged. A fresh nearest-surface projection is validation only and must never overwrite the tracked
landmark. This is why a fresh radiale projection reads 345.9 mm: it is a different landmark, not a
longer arm. The table tracks vertices 4707 and 3285 as the original measurement did.

## Authored-clip deformation test

The deformation test uses the app's own 55 exercise clips, sampled from each clip's animation data and
posed on the rig (`tools/body-corrections/analyze_clips.py`, `render_clips.py`, `ring_at_clips.py`;
the track export is `export-clips.mjs`, which needs three.js because the clips are meshopt-compressed).

**Maximum shoulder abduction reached by a shipped clip: 175.0 degrees** (dumbbell-pullover at t 2.25),
then overhead-triceps-extension 170.8, dumbbell-shoulder-press 169.3, dead-bug 168.9,
side-lying-hip-abduction 167.5, chin-up 165.7, neck-side-stretch 164.0, pull-up 159.7,
jumping-jack 159.5 at t 0.82, lat-pulldown 147.7, shoulder-press-machine 136.3, lateral-raise 96.6,
front-raise 95.6. **Maximum elbow flexion: 149.1** (hammer-curl).

Abduction is the upper arm axis (RightArm head to Radius.r head) against the torso axis (Neck1 head to
Hips head). Elbow is that upper arm axis against the Radius.r to RightHand axis. The elbow joint is
Radius.r, not RightForeArm: RightForeArm is a leaf marker with no children, while the forearm runs
RightArm -> Radius.r -> RightHand. The hip measure is unresolved: it reads RightUpLeg head to Knee.r
head, which is the right chain, but it reports 138.7 degrees for wrist-curl, so some clip animates a
bone that measure reads as a leg. Do not trust a hip number until that is traced.

### The armhole boundary, measured correctly

An earlier version of this measurement was wrong and is withdrawn. The bug: the point-to-triangle
routine took the distance to the unclamped barycentric extrapolation of every triangle as a candidate,
so a triangle whose plane passed near the point scored near zero even when the point was nowhere near
it. The clamp now only accepts the closest point when the barycentrics are inside, and edge distances
otherwise.

With that fixed: the 80-vertex open edge of the arm shell runs the length of the arm (y 0.95-1.34,
x -0.39 to -0.14), so it is not an armhole ring. Twelve of its vertices lie within 30 mm of the torso
at rest - the medial arc - with rest gaps of 8.8 to 24.5 mm. At the shipped clip frames those same
vertices sit 32.7 to 241.6 mm from the torso surface.

That is consistent with the weights: most of the medial edge is RightArm 0.80-0.98 and travels with the
arm, while five vertices among them are rib-driven (Rib6 0.27, Rib7 0.34, RightArm 0.26) and stay with
the chest. The sheet is the arm shell stretching between those five and their neighbours, not a boundary
being held together.

So the web is a weight-assignment defect at the arm-to-torso boundary: five rib-driven vertices hold
their patch of the arm shell to the chest while the rest of the edge rides the shoulder. The fix is
weight painting with a matching gradient on the torso side, on a separate branch whose identity check
permits JOINTS_0 and WEIGHTS_0 to change and nothing else.

Six frames are in `docs/renders/body-2026-12-29/clip-*.png`, rendered in look 1 from the app's
LOOK_TONES. The three non-standing clips (seated shoulder-press-machine, back-squat, russian-twist) are
not yet trustworthy as evidence about the mesh: the head and neck placement in them is more likely the
hand-built clip player than the body, most probably the same fragmented cervical chain, and the player
needs checking against the app's viewer before those frames are used to judge anything.

### The weight weld across the seam is a no-op

The cheapest proposed fix was to weld the weights across the arm shell's slit: give coincident duplicate
vertices identical weights so the seam cannot tear. Measured before doing it: 1524 coincident vertex
pairs at 0.05 mm across the whole mesh, and the L1 weight difference across every one of them is 0.00
(mean, median and max). The duplicates already carry identical weights. Welding changes nothing, and the
experiment was reverted.

So there is no divergence across the seam. The divergence is along the surface: 18 of the 80 boundary
vertices carry rib weight, all in the medial arc at y 1.21-1.27, x -0.14 to -0.16, the worst 0.85
(Rib6) at (-0.14, 1.26, -0.02), and 175 vertices mesh-wide carry both rib and arm weight. Those 18
vertices hold their patch of the arm shell to the ribcage while the rest of the edge rides the shoulder,
which is the sheet. A gradient over the 175-vertex band, with a matching weight on the torso side, is the
remaining fix; it changes how the armpit looks at rest, so the rest-pose gap belongs in its acceptance.

### Coincident vertices are not the arm-to-torso junction

The 1524 coincident vertex pairs at 0.05 mm are within-surface UV and normal seams, not the junction
between the arm shell and the torso. The junction is two different loops, 8.8 to 24.5 mm apart at rest,
which is why nothing was coincident and why welding weights across it changed nothing. Anyone repeating
the weld idea will hit the same thing: coincident pairs in this mesh are seams inside one surface.

### Landmark tracking is now barycentric (`tools/body-corrections/landmarks.py`)

A landmark is a material point on the reference mesh: the closest point on a fixed triangle, stored as a
triangle index plus barycentric weights, carried through every deformation. A fresh nearest-surface
projection is validation only and must never overwrite it.

Tracked this way, the acromion-radiale distance reads 344.14 mm on 36c5fca and 335.05 mm on the corrected
body, a change of 9.09 mm against the 9.3 mm applied. The vertex-index landmark reads 335.5 to 326.2, a
change of 9.28 mm. The two agree on the change and differ only in which material point they call the
landmark, which is the point of the rule: the tracked value does not wander to a different vertex, and a
fresh projection that reads 345.9 mm is measuring a different point, not a longer arm.

## The axilla is a topology limit inherited with the mesh

The armpit smudge is not a weighting mistake. It is what this mesh's construction can produce, and the
workshop specialist ruled on it on 29 December 2026. Recorded here in its reasoning, because the next
agent will meet it again.

**Its judgement on the architecture.** A deforming human body should have one continuous outer skin
surface through the shoulder and axilla. This mesh does not: the arm shell and the torso are two
independent open shells whose boundary loops sit 8.8 to 24.5 mm apart at rest. Two loops like that cannot
produce a closed envelope through deformation by changing weights, and the 175 vertices carrying both rib
and arm weight are a deformation transition band, not evidence of continuity. Two open overlapping shells
are not an acceptable final anatomical solution for this character.

**Its judgement on the production decision.** It would not authorise stitching the production mesh six
days before submission: vertex count and indices change, the identity check for this body fails, weights
have to be transferred onto new vertices and normals recalculated. Its distinction, worth keeping: the
correct anatomical architecture and the correct production decision under a deadline are two different
things, and here they point in opposite directions.

**If it is ever stitched, do not do it blindly.** The correct construction is a continuous skin patch with
the axilla shaped as a shallow concavity, not a flat bridge. Blind stitching pinches under abduction,
gets the shoulder silhouette wrong, over-stretches the fold and lets the upper arm self-intersect the
torso.

**What it looks like at the size a user sees it.** The app's default camera is front at (0, 1.0, 3.2)
looking at (0, 0.9, 0) with a 32 degree field of view. On a 380 px tall canvas that is 4.83 mm per pixel,
so the affected panel is about 52 by 17 px and the armpit notch 12 to 20 px: a smudge at the armpit on a
phone, not a clear sheet. It reads plainly in the diagnostic renders because those are 1000 px tall at
1.79 mm per pixel, 2.7 times finer than the phone.

That is why the work stopped where it did. A bounded weight pass may reduce the smudge; it cannot fix the
construction, and the construction is the thing that would have to change to remove it.

## The user's reference turnaround against ANSUR II

The user sent a second reference reel, and the reference agent measured its three-view turnaround against
ANSUR II male 50th percentile at the same stature. The comparison sheet is
`docs/renders/body-2026-12-29/f6-proportions-ansur-comparison.png`: magenta is measured in the reel, cyan
is ANSUR at the same stature.

**The ANSUR direction was right.** Crotch height measures 48 per cent of stature in the reel against
ANSUR's 48, so the legs match the data. The reference is close to ANSUR rather than a departure from it,
and the stylisation lives in the rendering - cel shading, exaggerated definition, fibre lines, veins - not
in the skeleton. The eight corrections move this body toward what the user is looking at, not away from
it. That answers the question a new agent will ask first.

**Deltoid width is the one real lever, for later.** The reel measures 32.0 per cent of height against
ANSUR's 29.0, roughly the ANSUR 90th percentile, and it reads as visibly broader shoulders. This body's
bideltoid is 494.9 mm, inside the band and below both. Biacromial was rightly refused because it is
skeletal and faking it would move a skin landmark off its bone; bideltoid is muscle, and muscle can be
built without moving a bone. So the open question is whether deltoid mass can be raised toward the
reference without touching the acromion or the ribcage, and what it does to the armpit and the armhole -
which is an argument for doing it after any armpit work, not before. Not started.

**Arm length is a place where the reference and the data disagree, and the data wins.** The reel's
fingertips sit at 41 per cent of height where ANSUR puts them at 37, so the reference's arms are about 8
per cent short of the data. This body was corrected 9.3 mm shorter at the upper arm, following the data.
Recorded, not acted on.

## A caught defect: the head scale was anchored at the wrong end

The first version of the head height correction anchored the vertical scale at the menton (the chin,
y 1.4814) instead of the crown. The head therefore shrank from below and took 6.8 mm off the stature:
1715.99 to 1709.19 mm, with the crown moving from y 1.72031 to 1.71349. Stature is on the do-not-touch
list, so that was a defect in a delivered file, found by checking the specialist's spec against what had
actually been written.

The fix is one line - anchor the vertical scale at the crown, so the head shrinks downward from a fixed
crown and the chin rises - and then re-solve the three head targets in order. Final state: stature
1715.99 mm, crown y 1.72031 unchanged, head length 194.1, breadth 149.1, height 232.1, neck girth at the
infrathyroid level 372.1 against the 372.2 target.

The lesson for the next agent is the anchor, not the number: a masked scale has to be anchored at the end
that must not move. Here that is the crown, because stature is fixed by it.
