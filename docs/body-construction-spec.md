# Body construction specification

What a body built from scratch has to satisfy, written after the 29 December correction work so a rebuild
inherits every result we trust and none of the artifacts we inherited.

Two things this document is not. It is not a corrections list: the eight corrections were a way to reach a
set of numbers on a mesh that was already wrong, and a build should hit those numbers by construction. And
it is not a wish list: every row below is either BINDING, meaning a build that misses it is not accepted,
or validation-only, meaning it is recorded and watched but nothing is fitted to it.

Status of the current mesh: it is the corrected kitbash on branch `fix/body-proportions-corrections`,
commit 32e2d6f, and it is what ships unless a rebuild lands. It meets every binding row below. It cannot
meet the construction rows in section 3, and that is why the rebuild exists.

---

## 1. Binding targets

Units are millimetres unless stated. Tolerance is the acceptance window on the built mesh, measured with
`tools/body-corrections/` (section 5), at the level and definition given.

| # | Measure | Target | Tolerance | Level / definition | Source |
|---|---|---|---|---|---|
| 1 | Stature | 1715.99 | ±0.5 | Lowest vertex to crown, rest pose | ANSUR athletic subset mean scaled to H=1716; the figure's own established stature |
| 2 | Chest depth | 228.1 | ±0.5 | Anteroposterior extent of the torso section at y 1.2575 (fullest chest) | ANSUR II point mean at fullest chest |
| 3 | Chest breadth | 296.8 | ±0.5 | Mediolateral extent of the same section | ANSUR II p95, chosen to sit inside the band |
| 4 | Neck girth | 372.2 | ±1.0 | Convex-hull perimeter at the infrathyroid surface level, y 1.475 | ANSUR II point mean |
| 5 | Thigh girth | 572.3 | ±1.0 | Convex-hull perimeter of one thigh at the gluteal-furrow level, y 0.873 | ANSUR II point mean |
| 6 | Calf girth | 365.2 | ±1.0 | Convex-hull perimeter at the calf's widest section | ANSUR II point mean |
| 7 | Head length | 194.1 | ±0.5 | Glabella to opisthocranion on the midsagittal contour | ANSUR II point mean |
| 8 | Head breadth | 149.1 | ±0.5 | Maximum mediolateral span at y 1.640 | ANSUR II point mean |
| 9 | Head height | 232.1 | ±0.5 | Menton to crown, vertical | ANSUR II point mean |
| 10 | Upper arm length | 326.2 | ±1.0 | Skin acromion to skin radiale, tracked as material points | ANSUR II point mean |
| 11 | Chest girth | within 898.4-1039.0 | band | Convex-hull perimeter at y 1.2575 | ANSUR II athletic p5-p95 |
| 12 | Bideltoid breadth | 445.7-509.7, target 478.3 | band | Widest horizontal span across the deltoids, y 1.318 | ANSUR II athletic p5-p95 |
| 13 | Waist girth | 788.4 | ±2.0 | Convex-hull perimeter at the navel level, y 1.000 | ANSUR II point mean, currently inside band |
| 14 | Waist depth | 213.4 | ±2.0 | Anteroposterior extent at y 1.000 | ANSUR II point mean |
| 15 | Hip girth | 877.3-1009.2 | band | Convex-hull perimeter at the widest buttock section, y 0.876 | ANSUR II athletic p5-p95 |
| 16 | Hip breadth | 296.3-347.6 | band | Mediolateral span at the same section | ANSUR II athletic p5-p95 |
| 17 | Biacromial breadth | 373.0-431.6 | band, not a fit target | Distance between the two skin points nearest the scapular bone points | ANSUR II athletic p5-p95 |
| 18 | Trochanterion-tibial length | 385.7 | ±5.0 | Skin trochanterion to skin tibiale, vertical | ANSUR II; currently 38 mm under and inside the band by 3 mm |

Rows 1-10 are the numbers the current body was corrected to, and a rebuild must hit them by construction
rather than by deformation. Rows 11-18 are watched but not fitted.

### 1.1 The shoulder is muscle, not bone

Biacromial is 303.5 against a 373.0-431.6 band: 69.5 mm below p5 and a skeletal property of the rig, not
of the surface. Reaching it by moving skin was considered and refused, because it would put the skin
acromion about 49 mm off the bone that defines it and shrink its separation from the deltoid silhouette by
57 mm a side. **A build must not manufacture shoulder width by displacing skin landmarks away from
skeleton.** If shoulder width is to change it changes by moving the skeleton or by building a wider
skeleton, which is a rig decision, not a surface one.

Bideltoid is muscle and is the legitimate lever. The reference turnaround measures 32.0 per cent of height
where ANSUR measures 29.0, roughly ANSUR's 90th percentile, and this body's 494.9 sits inside the band and
below both. A build may raise deltoid mass toward the reference without touching the acromion or the
ribcage, and must then re-check the axilla and the armhole, because widening the deltoid changes the
geometry bordering them.

### 1.2 Arm length: the data wins

The reference turnaround puts the fingertips at 41 per cent of height where ANSUR puts them at 37, so the
reference's arms are about 8 per cent short of the data. The current body follows the data and was
corrected 9.3 mm shorter at the upper arm. **A build follows ANSUR here.** The reference is followed on
rendering, not on this dimension.

### 1.3 The forearm and wrist: build on the bone, report the measurement

Radiale-stylion cannot be measured on the current mesh skin-to-skin: the nearest skin vertex to the wrist
joint is 95.5 mm away and the forearm geometry does not reach the wrist. Mirroring the left hand bone puts
the radiale about 249 mm from the right wrist joint against a 261.2 target, and forcing 261.2 would put the
wrist surface at least 12 mm past the bone that has to drive it. **Build the wrist on the bone and report
the radiale-stylion obtained. Do not force the target.**

### 1.4 What the reference turnaround adds

Measured by the reference agent from the user's second reel against ANSUR II male 50th percentile at the
same stature: crotch 48 per cent of height against ANSUR's 48, acromion 79 per cent against 82, deltoid
32.0 against 29.0, fingertips 41 against 37. The comparison sheet is
`docs/renders/body-2026-12-29/f6-proportions-ansur-comparison.png`.

The proportions are close to ANSUR rather than a departure from it; the stylisation lives in the rendering
- cel shading, exaggerated definition, fibre lines, veins - and in broader shoulders and shorter arms.
Crotch height matching means the leg/torso split is not something to invent.

### 1.5 Reference bands used

ANSUR II athletic subset: male, age 20-32, BMI 21.5-26.5, n=990, mean stature 1757.338 mm, scaled to
H=1716 mm. Bands (p5-p95): biacromial 373.0-431.6, bideltoid 445.7-509.7, chest breadth 250.0-296.8,
chest girth 898.4-1039.0, chest depth 204.1-251.0, waist girth 747.4-917.4, waist depth 181.6-229.5,
buttock circumference 877.3-1009.2, hip breadth 296.3-347.6, neck circumference 350.0-395.5, flexed biceps
296.3-367.2, flexed forearm 267.6-315.0, thigh 522.4-622.0, calf 334.9-397.4.

Sources: `https://tools.openlab.psu.edu/publicData/ANSUR_II_MALE_Public.csv` and the ANSUR II Measurer's
Handbook `https://tools.openlab.psu.edu/publicData/ANSURII-TR11-017.pdf`.

---

## 2. Validation-only rows

Recorded so a build is checked against them, never fitted to them.

| Row | Value on the current body | Why it is not a target |
|---|---|---|
| Chest girth at the fullest level | 912.9 | A consequence, not a target: depth -32.1 and breadth -3.9 act on the same section, so the perimeter has to fall. 980.4 cannot coexist with those two numbers. Inside the band. |
| Nipple-line chest girth and depth | 906.9 / 251.5 | Pose and level proxy only; ANSUR's chest circumference is the fullest chest, not the nipple line |
| Narrowest waist | 776.5 at y 1.033 | A different level from the navel row |
| Narrowest neck | 352.6 at y 1.485 | A different level from the infrathyroid row |
| Relaxed upper-arm and forearm girths | 384.7 / 356.3 | The ANSUR targets are flexed; the rest pose cannot reproduce them |
| Widest thigh section | 587.8 at y 0.866 | A different level from the furrow row |
| Hip girth and breadth after the thigh correction | 936.2 / 340.7 | Both inside the band; they move because the hip section cuts the same skin as the furrow correction 3 mm below it |

---

## 3. Artifacts a build must not inherit

Each is a defect of the current mesh with the measurement that proves it. A build that reproduces any of
these has not fixed anything.

**3.1 The body is a kitbash of about 40 butted section pieces.** 44 open boundary loops, with ring seams at
the neck, both wrists, both ankles and the waist, plus a vertical midline seam. Evidence: boundary-edge
enumeration over the index buffer, drawn in `docs/renders/body-2026-12-29/` and reproduced by
`tools/body-corrections/armhole.py`.

**3.2 The arm and the torso are separate open shells.** The arm shell ends in an 80-vertex open edge; the
torso has its own boundary - and it has two, not one: a 66-vertex front panel and a 62-vertex back panel
that butt at the midline, so the torso is not a single shell with an armhole cut in it. Measured on the
current body: 44 open loops, 2,788 boundary vertices, three loops per armpit. The arm's ring is oblique,
spanning y 951 to 1341 mm, and the nearest-neighbour gap to either torso loop is 0.0 mm at the closest pair
and 121 mm on average, so there is no one-to-one correspondence to move the arm ring along. At rest the two boundary loops are 8.8 to 24.5 mm apart. Two open overlapping
shells cannot produce a closed envelope through deformation, and no weight painting fixes it. A build must
produce **one continuous outer skin surface through the shoulder and axilla**, with the axilla shaped as a
shallow concavity rather than a flat bridge: blind stitching of the existing loops pinches under abduction,
gets the shoulder silhouette wrong, over-stretches the fold and lets the upper arm self-intersect the
torso.

**3.3 The armpit sheet is that slit opening.** At 96 degrees of abduction the arm shell's lengthwise slit
opens and its inside reads as a flat panel from the upper arm toward the waist. 18 of the 80 slit vertices
carry rib weight (worst 0.85, Rib6, at (-0.14, 1.26, -0.02)) and 175 vertices mesh-wide carry both rib and
arm weight - a transition band, not continuity. At the app's default camera this reads as roughly 52 by 17
px on a 380 px canvas (4.83 mm per pixel), so it is a smudge at phone size and a clear defect in a 1000 px
diagnostic render.

**3.4 The skeleton is fragmented.** Bone chains are parented to the Armature root rather than to each
other: the cervical bones C1-C8 and the ribcage sit on their own chains, so rotating or translating Hips
does not carry the thorax. `RightLeg` is a leaf while the shin runs `Knee.r` -> `Tibia.r` -> `RightFoot`.
`RightForeArm` is a leaf marker with no children while the forearm runs `RightArm` -> `Radius.r` ->
`RightHand`, so **the elbow joint is `Radius.r`**. A build must ship a connected, anatomically ordered
skeleton, or every hand-built pose and every retarget will keep failing in new ways.

**3.5 Rig-to-surface landmark mismatches.** The `Thyroid cartilage` bone point sits at y 1.50801, where the
surface is head and jaw, not neck; the neck measurement therefore uses a surface level (y 1.475), not the
bone. The radiale skin point is 19.8 mm off the Radius bone, and the acromion skin point 12.1 mm off the
scapular bone. A build should place rig landmarks close enough to the surface that a projection is stable
under a few millimetres of deformation.

**3.6 Landmark projection is unstable under deformation.** After a 9.3 mm arm correction a different vertex
became the nearest surface point to the Radius bone and a fresh projection read 345.9 mm, a 20 mm error
that looks like the arm growing. Landmarks must be tracked as barycentric material points on a fixed
reference triangle; a fresh nearest-surface projection is validation only.

**3.7 The hand (reported by the hand agent, not re-measured here).** Two interleaved shells and a
133-vertex wrist sleeve; the arm piece ends 87 mm proximal of the hand bone; mirrored digit labels and bone
names; the hand carries a displacement and a rotation relative to its bone. A build must produce one hand
shell, correctly labelled, whose surface reaches its bones, with left and right naming that is not mirrored
by accident.

**3.8 Seams are duplicated vertices, not shared ones.** 1524 coincident vertex pairs at 0.05 mm, all of
them UV or normal splits within one surface, all carrying identical weights. A build should not need
duplicated vertices for UV splits where the surface is meant to be continuous.

---

## 4. What the build must preserve

These are what make the rebuild hard. Verified against the repository, not quoted from memory.

**Freeze the contracts before any geometry exists.** Every failure in this work came from discovering a
construction fact after the geometry was already made, and a checksum taken first is the only thing that
stops that happening again. So step 0 of the build, before a single vertex moves: print and archive the
checksums over nodes, joints, hierarchy, rest transforms, inverse bind matrices and mesh-node transforms,
and archive the 173 authored clips, the 55 shipped clips, the 442 muscle-node identities, the layer
mappings and the garment-loading code. Those archives are what every later stage is certified against.

- **The skeleton contract, absolute and checksummed:** 250 joints, 252 nodes, node names, node hierarchy,
  rest transforms, inverse bind matrices and the mesh-node transforms, byte-for-byte. The surface is fitted
  to the rig, never the rig to the surface, and inverse binds are never recalculated from a newly positioned
  skeleton. Keeping the clip files while changing their skeleton's rest-space relationship is not genuine
  compatibility.
- **The index buffer is free.** It is not part of the identity contract, and it is the one thing that gives.
- **The vertex count is a target, not a contract.** 12,010 vertices and 21,160 triangles are a comparison
  line. A correct surface is the point of the rebuild; the count was only ever a proxy for the muscle mask,
  and the mask is now provably regenerable. The arithmetic that forces this: a closed 21,160-triangle
  manifold has exactly 10,582 distinct positions by Euler, so 12,010 is only reachable on a closed manifold
  by keeping 1,428 split vertices, which are the same splits counted as the 1,524 coincident seam pairs. A
  byte-identical index buffer is mathematically incompatible with the continuous topology sections 3 and 6
  require, so the topology change is permitted explicitly here.
- **The mask is regenerated, and accepted by test rather than by count.** `tools/bake-shell-muscles.mjs`
  writes the per-vertex layer table (six bytes per vertex: three layer ids, three weights) and the viewer
  throws if the bin does not match the vertex count. The bake was proven on the current body: against the
  base at `36c5fca` it reproduces the shipped `shell-muscles.bin` byte for byte, 72,060 of 72,060, and
  against the corrected body at `32e2d6f` it is 98.02 % identical with 749 of 12,010 vertices relabelled.
  Acceptance is that all 22 layers light the right place on the right side, not that any count matches.
- **Counts prove nothing about topology.** A matching vertex and triangle count says nothing about whether
  the surface is continuous, so the new index buffer must be inspected for connectivity, manifoldness and
  boundary edges and the result printed.
- **Skin data:** JOINTS_0, WEIGHTS_0 and the inverse bind matrices are what the clips and the muscle layers
  depend on. The app already harmonises the weights of coincident vertices at load
  (`harmoniseSeamWeights`, 4 mm, three passes) and averages normals across them (`smoothSeamNormals`), so a
  build must not treat either as a fix it still owes.
- **Clips:** 173 authored in `public/anatomy/manifest.json`, 55 shipped in `public/anatomy/clips/`. Each
  clip's tracks are named for this rig's bones. **The 55 shipped clips are the acceptance contract and are
  all tested, not a sample**; the 173 authored are the source inventory, and the remaining 118 must stay
  compatible with the preserved skeleton.
- **Muscle layers:** 191 muscles over 442 muscle nodes, 344 of them mapped to one of 22 app layers, 98
  unlayered (bones and connective tissue), joined by `lib/taz/anatomy-layer-map.json` and generated into
  `lib/taz/anatomy-rig-index.json` by `npm run build:anatomy`. A build must keep the node names the layer
  map joins on, or the layer map and every highlight breaks.
- **Licence:** the model and clips are CC BY-SA 4.0, derived from Z-Anatomy (CC BY-SA 4.0) and BodyParts3D
  (CC BY-SA 2.1 JP); the fitted body is an adaptation of muscle.fyi's CC BY-SA 4.0 surface, so it is
  released under the same licence. Attribution must stay in `public/anatomy/LICENSE-model.md`, `NOTICE` and
  the `/anatomy/` page, and any modified model must be shared under the same licence.
- **The garment pipeline:** the shorts are not a garment in any file. `buildShorts` takes the fitted
  body's own triangles in the hip band, y = 1.02 down to 0.55, pushes them out 12 mm along their normals,
  closes the selection and adds a 6 mm hem flange, then skins the result with the skin's own indices and
  weights. The rig's own shorts are loaded and discarded because they do not fit. **So the garment is the
  surface:** a rebuilt hip band is a rebuilt garment, and the hip band must be measured and rendered on v2
  the same way the body is, with the waist and hem heights left where the app expects them. A renamed or
  reordered skeleton breaks the shorts silently, and the failure looks like a rendering bug rather than a
  rig one.
- **The shared bind matrix:** all 250 joints share one bind matrix at rest (measured max deviation
  7.6e-07), so the file's rest pose and bind pose coincide exactly. A build must print that common matrix
  and the mesh node's world matrix and keep both: if rest and bind stopped coinciding, the body would be
  deformed before any clip plays and bones a clip does not key would hold that distortion.
- **App look:** look 1 is the default - body #c08d6b, hemi #fff1e0 / #2a2119 at 0.72, key #fff0dc at 1.3
  from (2.4, 3.2, 3), fill 0.42, rim 0, exposure 1.0 - and a rebuild has to render correctly under it.

---

## 5. The measurement script

Every target above is produced by one script so that whatever body exists can be measured reproducibly.
`tools/body-corrections/measure.py` with `geom.py`, `fields.py`, `landmarks.py` and `compare.py`:

- **Fixed landmark vertex indices** on the reference mesh (36c5fca): acromion 4707, left acromion 10804,
  radiale 3285. `landmarks.py` upgrades these to barycentric material points on a fixed reference triangle
  and carries them through every deformation; the vertex indices remain the anchor that identifies them.
- **Sections** are exact mesh/plane intersections projected to XZ, with the convex-hull perimeter as girth
  and the axis extents as breadth and depth. Torso sections exclude vertices weighted to the arm chain.
- **All 18 published measurements reproduce within 0.05 mm** on the unmodified 36c5fca mesh before any
  correction, which is the proof that the method, not just the numbers, is sound.

A target no script can reproduce is not a target. If a number cannot be produced by this script, it is
either a validation-only row or it does not belong in this document.

---

## 6. Acceptance

1. Every binding row in section 1 measured on the built mesh, at the level and definition given, inside
   tolerance.
2. Skeleton contract verified against the step-0 checksums: nodes, joints, names, hierarchy, rest
   transforms, inverse bind matrices and mesh-node transforms byte-identical; 250 joints and 252 nodes.
   POSITION, NORMAL and the index buffer are free to differ; the vertex and triangle counts are reported
   against 12,010 / 21,160 as a comparison line, not gated on.
3. The new index buffer inspected and printed: connected components, non-manifold edges, boundary edges,
   and the boundary loops that remain, each with its vertex count. Zero boundary loops in the regions meant
   to be continuous, and a stated reason for every loop that is kept.
4. Deformation test through **all 55 shipped clips**, with the frames that load the changed regions read
   closely - lateral raise, jumping-jack, shoulder press, back squat, lat pulldown, russian twist - looking
   for a crease, a pinch, a candy-wrapper twist or a collapse, not only at rest. The 118 authored clips
   that do not ship must still resolve against the preserved skeleton.
5. The regenerated mask tested by eye on all 22 layers, each lighting the right place on the right side.
6. One continuous skin surface through the shoulder and axilla, with the boundary-loop and coincidence
   counts in section 3.1 and 3.8 at zero for the regions that are meant to be continuous.
7. Front and side orthographic renders at 1 px = 1.79 mm with the floor at y=0, before and after, so any
   two bodies can be compared at the same scale.
