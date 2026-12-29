# Anatomy figure: measured findings

Numbers measured on the figure in this repo, not impressions. Each one was produced by a script or a
render that can be run again; the script is named where there is one.

## The body on screen

- `public/anatomy/body.fitted.glb` — 834,060 bytes, **one mesh, 12,010 vertices, 21,160 triangles**,
  252 nodes, 40 disconnected islands, zero labelled parts (no skin/muscle/garment nodes).
- Closed: welding vertices by position (2 mm cells) collapses 12,010 vertices to 10,280 ids and the
  mesh's 31,021 edges include **zero edges with only one triangle**. There are no holes and no open
  patch seams. `tools/probe-body-seams.mjs`.
- Patch boundaries are coincident to a median of 0.0 mm but the two sides are different vertices, so
  they do not share weights. Arm-island boundary to chest-patch boundary: min 0.0, median 86.8,
  p90 264.5, max 272.4 mm; only 11 of 80 within 1 mm.

## The muscle source

- `public/anatomy/body.rig.glb` — 12,931,924 bytes, 992 nodes, 741 meshes.
- Muscle meshes: **442 nodes over 191 unique muscle ids**, 677 primitives. (Not 539: that figure
  counted something else.)
- Other kinds: bone 296, head 1, garment 1, skin 1.

## The hand rig — the hard ceiling

- The body on screen has **three bones per hand**: `Hand`, `FingerBase`, `Thumb`.
- **There is no per-digit chain.** `FingerBase` drives all four fingers as one rigid group; there are
  no proximal/middle/distal phalanges for the hand in `body.fitted.glb` (the rig index lists
  `proximal-phalanx-of-second-finger-of-hand_R` and its siblings, but those name nodes in
  `body.rig.glb`, which is not the mesh on screen).
- Consequence: a grip built on this body can close the fingers as one group and oppose the thumb. It
  reads as a mitt, never as a hand wrapped around a shaft, because a wrapped grip is per-digit by
  definition — each finger has to find the bar at its own radius.
- The replacement muscle-surface model has **fifteen bones per hand**. That is the single strongest
  measured argument for the swap: it is not a matter of taste or of resolution, it is the difference
  between being able to animate a grip and not.

## Scale, which is what decides whether any of this is visible

- At the app's real viewport (390×844 CSS px, 2× device scale) the stage is 356×378 CSS px and the
  body is about **215 CSS px tall — 57% of the stage height**.
- At 85% of the stage the body is about **321 CSS px**, so a 4 mm feature on the model goes from
  under one pixel to about one and a half pixels.
- Measured effect: the 8 mm muscle relief is unreadable at 57% (front) and legible at 85% (front and
  back), same mesh, same lighting, same camera. Muscle definition here is a framing problem before it
  is a geometry problem.

## The garment

- The shorts are derived from the body's own hip-band triangles, offset outward along a smoothed
  normal field, and skinned with the body's own weights.
- At 12 mm the fabric sits on the skin; at 50 mm it detaches and floats. Both were rendered.
- The bright line along the seams was chased through eight hypotheses and none of them closed it: the
  relief (on/off identical), the offset value (12 vs 20 mm moved the fabric 8 mm with the lines
  pixel-identical), a hem lip vs a hem closed onto the skin, region-averaged offset normals, adjacency
  welded across patch seams, per-vertex 8 mm clearance, an edge map welded by position, smoothed
  normals written into the garment, and harmonising the relief across coincident vertices (1,497
  groups, largest disagreement 1.25 mm — a third of a pixel at shipped scale, against lines 2 to 3
  pixels wide).
- What survives: the lines are not holes (the body has none) and not the fabric's own normals. The
  remaining candidate is the skin's own crease at a patch boundary standing outside the fabric.

## Barbell anchors: where a prop is placed, and what a correct implementation must guarantee

Written to survive a body swap. The names below are this repo's, but the guarantees are about roles,
not names.

**What the data says.** A clip's `props[]` entry of type `bar` names the two ends of the shaft:
`joints: ["LeftHand", "RightHand"]`. A one-handed weight names a single `joint` (the goblet's
dumbbell is anchored to `Spine1`) or explicit `at` points.

**How the renderer resolves it.** `buildProp` sanitises the manifest's name (`sanitize`: spaces to
underscores, `[] . : /` dropped, because three rewrites node names on load), then `jointLookup` calls
`scene.getObjectByName` and returns that node's world position. The bar's `update` computes
`p1 = joints[0]`, `p2 = joints[1]`, and places the shaft at the midpoint oriented along `p2 - p1`.

**Where it stops being placed.** If either end fails to resolve and the spec carries no `at`
fallback, `update` returns before touching the group, so the prop stays at the scene origin with an
identity rotation - built, added to the scene, and invisible in practice. Observed on the body that
ships: `romanian-deadlift` at 30% through the clip and `deadlift` at 30% both render with no bar
anywhere in frame, while the manifest defines a bar for both. This is NOT every two-hand bar: the
bench press clip renders its bar correctly on the same build, same screen, so the fault is in those
clips or in their joints resolving, not in the two-hand anchor as a rule. A man closing his hands on nothing.

**What a correct implementation must guarantee, on any skeleton:**

1. Resolve each end by **role**, not by exact bone name: side (left/right) plus the hand/wrist role,
   through a role map, so a renamed or retargeted skeleton still resolves.
2. Place the shaft between the **palm centres** (the midpoint of wrist and knuckles), not between the
   wrists. A bar sits in the hand; anchored at the wrist it floats on the forearm.
3. If exactly one end resolves, place the bar at that hand along a documented default axis and mark
   the prop approximate, so it is visibly a fallback rather than a silent guess.
4. If neither end resolves, **do not leave an unplaced prop in the scene**. Fall back to the clip's
   authored `at` points; if there are none, drop the prop and record it on the clip so the missing
   equipment is a visible fact rather than an invisible object at the origin. Refusing the clip is the
   wrong answer: an exercise with a missing prop is still a usable animation, and a silently empty
   hand is the only genuinely unacceptable outcome.
5. A prop that is built but never positioned should be a development-time error, so this class of
   fault cannot ship again.

## Hand symmetry

The rest pose of this body is exactly mirror-symmetric across the sagittal plane. Measured on
`body.fitted.glb` for `Hand`, `FingerBase` and `Thumb` on both sides: mirrored position gap
**0.0 mm**, mirrored rotation gap **0.0°**, scale 1.000 on both. `tools/probe-hand-symmetry.mjs`.

So the goblet's bell sitting up and to one side is the **pose**, not the rig: the clip's arms are not
symmetric at that frame. Nothing about that asymmetry follows us into another body.

## Porting the shorts to another body

The shipped shorts are not an asset. They are generated at runtime by `buildShorts()` in
`components/taz/anatomy-viewer.tsx`, extracted for porting as `buildShorts.ts`. Counts, from
`tools/probe-shorts-mesh.mjs` run on `body.fitted.glb`: 1,029 body triangles selected from 697 body
vertices, producing a mesh of **841 vertices and 1,173 triangles** (697 main + a 72-edge hem ring at
2 vertices each), skinned with the body's own `skinIndex`/`skinWeight` and bound to the body's own
skeleton. Its weights reference 22 bones: RightUpLeg, LeftUpLeg, RHipJoint, LHipJoint, Hips,
Abdomen-Hips, Abdomen-L5, Abdomen-L4, Tibiar, Tibial, L5, L4, Abdomen-L3, Patellal001, Patellal,
Abdomen-L2, T12, L3, PelvicFloor-RHipJoint, Abdomen-L1, PelvicFloor-Hips, PelvicFloor-LHipJoint.

### The old body's measurements

Same space the waist and hem are written in - the mesh's local metres, which is what `buildShorts`
reads (`tools/probe-body-heights.mjs`):

| measurement | metres |
| --- | --- |
| height (mesh box) | 1.716 (y 0.004 to 1.720) |
| hip joint (`LeftUpLeg`) | 0.861 |
| `Hips` bone | 0.936 |
| knee joint (`LeftLeg` head) | 0.518 |
| patella centre (`Patellal`) | 0.455 |
| ankle (`LeftFoot`) | 0.072 |

So the waist at 1.02 m sits **0.159 m above the hip joint**, and the hem at 0.55 m sits **0.032 m
above the knee joint**. Thigh length, hip to knee, is 0.343 m: the waist is `hip + 0.464 × thigh` and
the hem is `knee + 0.093 × thigh`. Those two fractions are the portable form.

### The three body-specific assumptions

1. **Waist and hem are absolute metres.** 1.02 and 0.55 are meaningful only on a body of this
   height. Replace with the thigh-relative rule above. On a body whose hip and knee sit lower, the
   same absolute numbers ride up: on a 1.716 m body with hip 0.811 and knee 0.389, 1.02 lands
   0.209 m above the hip and 0.55 lands 0.161 m above the knee, against 0.159 and 0.032 here.
2. **The arm exclusion is a regex over bone names.** It must be a role lookup instead. A regex
   matching `arm` catches `pectoral_inner`, `pectoral_outer`, `latissimus_arm`, `teres_major_arm`,
   `coracobrachialis_arm`, `biceps_arm`, `triceps_arm`, `triceps_blade` and `coracoid` - all chest
   and shoulder - and would strip the waistband selection off the torso it is supposed to cover.
3. **Four skin influences per vertex.** `skinIndex` and `skinWeight` are read as `vec4`; a body with
   a different influence count needs the dominant-joint test rewritten, not just re-typed.

One more, specific to the replacement body: select over the **muscles primitive** (136,328 of
207,020 triangles), not the whole mesh, or the waistband follows a rib.

## The modelled shorts in body.rig.glb

`body.rig.glb` contains a second garment: a `SkinnedMesh` named `shorts` with kind `garment`,
**29,990 vertices and 60,000 triangles**. The viewer loads the file and never adds that mesh to the
scene, so today it is 60,000 triangles of dead weight in a 12.9 MB asset that every page load fetches.
It is covered by the rig's own CC BY-SA notice, so redistributing it raises no new licence question -
but it was cut for the rig body, and grafting it onto the fitted body tore at the seams, which is why
the derived garment exists at all.

## The shoulder shelf

Visible in every frame, in every pose including rest: a flat horizontal shelf at each deltoid that
juts past the arm and ends in a hard bottom edge.

Measured: the fitted body is 40 disconnected islands, and each upper arm is one of them (2 x 441
vertices). The arm island's inner boundary does not meet the torso - the distance from the arm
boundary to the chest patch boundary is median 86.8 mm, p90 264.5 mm, max 272.4 mm, and only 11 of
80 boundary vertices are within 1 mm. So the arm is a separate shell overlapping the chest, and the
shelf is its free cut edge.

Consequences: it is a topology defect in the mesh, not a deformation. The muscle relief cannot fix
it (it only moves vertices), the translucent shell is not involved (the shelf is opaque skin), and no
camera or lighting change removes it. Closing it means rebuilding the arm-to-torso join across gaps
of up to 264 mm - not a weld. It is a strong argument for a body that is one continuous surface.

### The bury experiment (measured, failed)

Attempt: pull every arm-driven boundary vertex 4 mm toward the midline. Positions only, vertex
count unchanged at 12,010, gate 13 of 13.

Reach: 2,788 edges carry a single triangle in index space. These are the island boundaries - they
look welded in position space because the duplicated vertices sit at the same coordinates. Of those
edges, 1,366 vertices are driven by an arm bone (arm, hand, finger, thumb, clavicle, humerus,
radius, ulna). All 1,366 moved.

Result: the shelf is still there in the goblet squat at 390 CSS px. The deltoid plate is marginally
less proud and its hard bottom edge is unchanged. The edge is not what is visible; the visible
surface is the arm island's outer sheet standing proud of the torso, so burying the rim only tucks
the rim under the chest.

Second finding from the same render: changing vertex positions re-frames the camera. measureFraming
fits to the model's bounds, so burying 1,366 vertices changed the bounds and the "after" frame is
larger than the "before". Any before/after pair taken with the auto-fit camera is not like for
like; the camera must be pinned for a position edit to be judged.

The cheap edit that would plausibly work is a shrink - move the whole arm island in toward the
arm's own axis - which changes arm thickness and therefore the muscle highlight and the grip. Not
done; it needs an explicit decision.
