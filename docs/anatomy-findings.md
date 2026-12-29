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
anywhere in frame, while the manifest defines a bar for both. A man closing his hands on nothing.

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
