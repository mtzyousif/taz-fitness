# The generated body (Anny) - what is proven, what is not

Dec 30, 2026. The body is generated from now on; this branch carries the generator, the exporter,
the ruler fix and the comparison renders.

## Proven
- `tools/rebuild/generate_anny_body.py`: Anny 0.6.2, `topology="makehuman"` (quads), phenotypes
  gender 0.0 (MakeHuman convention: 0 = male, 1 = female), age 0.45, muscle 0.90, weight 0.45,
  proportions 0.5, height solved by bisection to 1716.0 mm (height parameter 0.5577).
  19,158 vertices, 13,742 quads, 27,484 triangles, 104 bones, per-vertex weights, MakeHuman UVs.
- Watertight: 0 boundary edges, 0 non-manifold edges, 0 degenerate triangles on the single-node
  export; 77 coincident pairs (eye and mouth inserts).
- Segments from the generated skeleton at 1716 mm: upper arm 333.4 (ANSUR 326.4), forearm 242.5
  (261.5), thigh 411.4 (400.4), shank 415.9 (410.9). The forearm is the one real correction.
- `tools/rebuild/export_skinned.py` writes glTF 2.0 with 104 joint nodes, inverse bind matrices and
  top-4 weights. `tools/rebuild/verify_skinned.py` reloads the file and skins it from the file's own
  data: rest error 0.0001 mm, elbow 120 deg moves 2,241 vertices up to 186.1 mm, finger 60 deg moves
  284 vertices 19.1 mm, edge lengths unchanged (median 6.62, p99 41.07, max 62.26 mm).

## Not proven
- Not measured against the ANSUR vector as a whole: the fit is not run. The ruler's landmark rules
  select the occiput for the sellion, the calf for the malleolus, and the elbow for the stylion on a
  whole body, so fitting now would optimise a broken test.
- No clothes, no corrective shapes, no material, no muscle definition beyond the phenotype.
- No clip retargeted onto it. The gate has not been run on it.

## Ruler fixes in this branch
1. `base = len(P)` -> `base = sum(len(a) for a in P)` in `load_glb`. The old line offsets every
   primitive after the first by a handful of indices, so every group reads the wrong vertices. It
   never showed on the member files because they are single-primitive.
2. Landmark bands that assume a member file, listed in the report to the rules lead: sellion band
   0.86-0.93 H contains the back of the skull; malleolus takes max |x| of the shank (the calf);
   stylion takes the lowest vertex of the forearm region, which on a body is the elbow because the
   wrist belongs to the hand region; biacromial takes the highest vertex of a 34-vertex shoulder
   group (the clavicle cap).

## Bone naming facts the contract has to absorb
- 104 bones, root `root`; spine runs spine05 (top) to spine01 (bottom), so the chain descends.
- Hand: 4 metacarpals and 15 finger bones per hand, 19 per hand. `metacarpal1..4`; digits 2-5 hang
  off their metacarpals; digit 5 has NO metacarpal of its own and `finger5-1` is parented to
  `metacarpal4`. The thumb `finger1-1..3` hangs directly off `wrist`.
- Every digit has three finger bones, so the middle finger does have its own proximal
  (`finger3-1.L`, 33.6 mm to `finger3-2`).
- Feet: `toe1-1..2` (two bones) and `toe2..5-1..3` (three bones each).

## Round 2 (same evening): the 26 mm, the boundaries, the fit, the humerus

THE 26 MM. Anny's vertex list carries 19,158 vertices of which 13,750 are attached to a face and
5,408 are unattached helper vertices. At the exported phenotype the highest helper sits 26.1 mm above
the crown, so a bisection over ALL vertices reports 1716.0 mm for a surface of 1689.9 mm. The
bisection was reporting a parameter measured on geometry that is not the body. Fixed in
export_skinned.py: the height parameter is now solved on the attached vertices only. Both committed
files measure 1716.0 mm floor to crown when read back from the file (floor 0.000).

THE BOUNDARY EDGES, BOTH NUMBERS. As exported: 2,354 boundary edges in 17 loops - a 462-edge
longitudinal UV seam running y 88 to 1505, two 436-edge seams at x +/-497 (the arm UV islands), two
302-edge seams at the feet, and head/face loops (mouth 94, eye 56 and 38, brow 28 pairs). Welded by
position at 1e-6 m: 13,750 vertices, 0 boundary edges, 0 non-manifold edges, 0 degenerate. The
surface is closed; the vertex list carries UV splits, which glTF requires because it allows one UV
per vertex and MakeHuman's UVs are per corner. Both numbers are correct answers to different
questions and neither is a defect.

THE FIT. tools/rebuild/fit_phenotype.py, free parameters proportions and age, weight 0.45 and muscle
0.90 held, stature held at 1716.0 mm on the surface:
  unfitted: upper arm 333.4 (+7.0), forearm 242.5 (-19.0), thigh 411.4 (+11.0), shank 415.9 (+5.0)
  fitted (proportions 1.000, age 0.534, height parameter from the surface solve):
            upper arm 330.2 (+3.8) PASS, forearm 251.5 (-10.0) PASS, thigh 396.7 (-3.7) PASS,
            shank 409.0 (-1.9) PASS. Sum of squared residuals 557.0 -> 131.5.
Proportions sits at its upper bound, so the fit is at the edge of the phenotype space. The visual
cost is a lankier figure with a relatively smaller head; docs/rebuild/renders/fit_before_after_320.png
is the before and after at 320 px, same camera.

THE HUMERUS IS NOT SHORT, THE SHOULDER JOINT IS LOW. Measured on the chain: shoulder01 -> upperarm01
78.7 mm, upperarm01 -> upperarm02 73.1, upperarm02 -> lowerarm01 184.9, lowerarm01 -> lowerarm02
118.0, lowerarm02 -> wrist 124.5. So the humerus (glenohumeral centre to elbow) is 258.0 mm against
the 320 mm Drillis figure, while the acromion-side measure shoulder01 -> elbow is 336.7 against the
ANSUR 326.4. Both numbers are right; the difference is that the glenohumeral centre sits 78.7 mm from
shoulder01 where the anatomical offset is roughly 30 to 40 mm. The phenotype cannot close it: sweeping
proportions from 0 to 1 moves the humerus by -12.7 mm. It is a joint-centre placement problem, which
is what the skeleton contract re-proportions, not a limb-length problem.

VERIFICATION OF THE FITTED BODY. Rest skinning error 0.0001 mm; rigid-rotation ratio 0.999 elbow
120 deg (752.4 mm at 435 mm), 0.999 shoulder 90 deg (913.9 mm at 647 mm), 1.000 finger 60 deg,
0.997 knee 100 deg; edge lengths median 6.62, p99 40.4 to 40.9, max 62 to 65 mm.

## Round 3: the coherent parameter set, and the head edit

GENERATION PARAMETERS, recorded together as he asked (docs/rebuild/gen_params.json):
gender 0.0 (male), age 0.60, weight 0.45, muscle 0.90, proportions 1.000, height solved per build for
a 1716.0 mm surface stature (0.3957). Age cannot be expressed in years: the asset has four named age
targets (baby, child, young, old) and no year labels, and the parameter carries the growth curve and
old-age shrinkage (650.2 mm at 0.00 to 1852.4 at 0.70). It is anchored instead on limb proportions at
a fixed 1716.0 mm stature: thigh 422.5 at age 0.45, 399.2 at 0.60, 378.6 at 0.80, against a 400.4
target, so 0.60 is the setting that matches the ANSUR row.

FIT AT AGE 0.60, four of four inside tolerance: upper arm 338.8 (+12.4), forearm 260.1 (-1.4),
thigh 398.4 (-2.0), shank 420.5 (+9.6).

THE HEAD EDIT (tools/rebuild/edit_head.py, applied inside export_skinned.py under HEAD_EDIT). The
generator's head-scale local changes saturate (239.4 mm height, 169.2 breadth at -0.18), so the head
is scaled on the mesh about the skull base: 0.854 horizontal, 0.907 vertical, applied to vertices
whose dominant bone is head or eye, and to the eye bones. The height parameter is then re-solved so
the surface stature returns to 1716.0 mm.
  before: head height 246.1, breadth 175.0, 6.96 heads
  after:  head height 224.3 by the region measure, breadth 150.2, 7.65 heads (targets 223.1, 149.5, 7.70)
  the ruler reads head_breadth 150.0 against 149.5 PASS and vertex 1716.0 PASS on the committed tagged
  file; its head_height still reads 245.7 because its menton rule takes the lowest vertex of the head
  group, which reaches below the chin into the neck rim - the same band fault already reported.

VERIFY BEFORE AND AFTER THE EDIT (the condition on mesh-space edits):
  rest skinning error 0.0001 mm before and after
  rigid-rotation ratio 0.997 to 1.000 before, 0.998 to 1.000 after (elbow 120 deg 752.4 -> 786.4 mm,
  shoulder 90 deg 913.9 -> 950.6 mm, finger 60 deg 75.1 -> 78.7 mm, knee 100 deg 768.8 -> 795.0 mm)
  edge lengths median 6.62 -> 6.54 mm, p99 40.4-40.9 -> 41.4-42.2, max 62-65 -> 66-68 mm: the head
  scale stretches head-region edges by about 3 mm at the maximum, and nothing else moves.

## Round 4: foot and shank reconciled, torso base corrected

FOOT LENGTH, measured the way the pose requires - along the foot's own long axis, taken from the ankle
joint to the second metatarsal head, heel to longest toe:
  axis (unit) (-0.017, -0.282, 0.959); length 273.5 mm; heel vertex (203.0, 73.5, -62.6),
  toe vertex (177.6, 18.6, 205.9); along world z 275.5 mm. Target 263.6.
So the foot is 10 to 12 mm LONG, not 34.8 mm short, and the two numbers reconcile the moment the axis
is named: a world-axis measure on a splayed A-pose foot adds the splay. The other figure, 228.8, is
1 mm short of the ankle-to-toe distance alone, which is what it is measuring.

SHANK, joint to joint from the skeleton: knee joint (lowerleg01.L) to ankle joint (foot.L) 422.9 mm
against 410.9 (+12.0); thigh (upperleg01.L to lowerleg01.L) 404.5 against 400.4 (+4.1). No region
extremes involved, so the +25 figure must be measuring a different pair of joints.

TORSO BASE, corrected before the muscle fields go on (TORSO_EDIT in export_skinned.py):
  lateral narrowing of the spine vertices, ramped in above the iliac crest so the hips keep their
  breadth, and depth added at the waist as a Gaussian in height, 12 per cent at 1.025 m.
  before: chest breadth 288.5 (+5.6%), chest depth 228.6 (+0.2%), waist breadth 318.0 (+8.8%),
          waist depth 183.0 (-10.6%)
  after:  chest breadth 271.2 (-0.7%), chest depth 228.7 (+0.2%), waist breadth 316.7 (+8.3%),
          waist depth 203.8 (-0.5%), bicristal 258.6 PASS
  waist breadth is still 8 per cent wide, and the band it is measured in (1.025 m +/- 8 mm) cuts
  through the iliac flare, so it is not yet a clean waist measure - flagged, not tuned blind.

VERIFY AFTER THE TORSO EDIT: rest error 0.0001 mm; rigid-rotation ratios 0.998 to 1.000; edge lengths
median 6.53, p99 41.3 to 42.2, max 65.9 to 69.9 mm, so nothing collapses. Ruler on the committed
tagged file: vertex 1716.0 PASS, head_breadth 150.0 PASS, bicristal 258.6 PASS, crotch PASS,
epicondyle PASS, foot_length 275.5 PASS, acromion PASS, cervicale PASS, omphalion PASS, suprasternale
PASS.

## Round 5: the shoulder girdle lowered 32 mm

The acromion and clavicle line come down 32 mm, with the glenohumeral centre and the deltoid origin
left where they are (SHOULDER_EDIT in export_skinned.py). The displacement is a Gaussian about a point
at the acromion - shoulder01 offset 85 mm laterally and 10 mm up - with sigma 35 mm and a 90 mm
radius, applied only to vertices above the glenohumeral centre, so nothing below the joint moves.
The first two attempts missed: the centre at shoulder01 with a 75 mm radius did not reach the acromion
87 mm lateral to it, and the exported file was byte-identical in that region both times. Caught by
measuring the exported acromion rather than trusting the print that said the edit had been applied.

  acromion vertex height: 1434.0 before, 1410.5 after, target 1401.6 (+8.9, inside a 10 mm gate)
  deltoid: unchanged, outer surface still x 215.0; the joint (upperarm01) does not move
  crown 1716.0, floor 0.000, unchanged
  rest skinning error 0.0001 mm; rigid-rotation ratios 0.998 to 1.000; edge lengths median 6.53,
  p99 41.4 to 42.2, max 65.9 to 70.0 mm

The ruler's own acromion row still reads 1464.4 and biacromial 196.1 on this file because its rule
anchors to the shoulder joint, which by design has not moved; the vertex the tightened rule reads is
the 1410.5 above.

## Round 6: the arm lengthened 35 mm, and the elbow crease measured either side

ARM_EDIT in export_skinned.py stretches the arm 12.13 per cent along its own axis from the acromion to
the wrist. The hand translates rigidly and does not scale: hand length wrist to fingertip 198.3 mm
before, 195.2 after (the 3 mm is the wrist-adjacent forearm vertices moving, not the hand scaling).
Fingertip x 550.4 -> 585.3, i.e. 34.9 mm of arm.
  acromion to radiale, joint-relative bands: 273.6 -> 313.8 mm
  with fixed height bands (1390-1450 / 1170-1210): 291.1 -> 326.0 mm
The endpoint definition still moves this figure by 12 to 15 mm, so the arm is at target on one band
choice and 13 mm short on another; the bands have to be pinned before the row is graded.

VERIFY AFTER: rest error 0.0001 mm; rigid-rotation ratios 0.998 to 1.000; edge lengths median 6.53,
p99 42.7 to 43.1 (up from 41.4 to 42.2 because arm edges are now 12 per cent longer), max 65.9 to 70.2.

ELBOW CREASE, first face that inverts, driven 0 to 145 degrees (tools/rebuild/elbow_crease.py):
  axis x: 40 deg before the stretch, 45 deg after
  axis y: 60 deg before, 60 deg after
  axis z: 65 deg before, 70 deg after
So the stretch did not worsen the crease - it moved it 5 degrees later on two axes. But the elbow folds
at 40 to 70 degrees on this base against a 144.6 degree range, which is a deformation limit of the
generated mesh that no amount of stretching fixes, and the gate will fail the elbow on range.

## Round 8 — trunk subdivision, normal weld, and the ruler's density dependence

Anny build, age 0.60 / weight 0.45 / muscle 0.90 / proportions 1.000 / gender 0.0, stature 1716.0 mm surface.
Density for every number in this round: 14,930 vertices before, 18,642 after.

**Why.** The trunk that bends in all 87 movements carried 1,147 vertices (7.7% of the body) while the head carried 4,707.
Subdivision is additive: midpoint on each edge of each trunk triangle, original vertex indices, UVs and skinning untouched.

**Counts (same region map for both).** torso 1,147 -> 4,823 (25.9% of the body, 1.02x the head); head 4,707 unchanged;
hand 1,818 each, foot 1,216 each, thigh 215 -> 237 each, arm 463/534, forearm 363/458, shank 253, neck 208,
shoulder 16 each, pelvis 6. Total 14,930 -> 18,642 vertices, 27,484 -> 34,591 triangles.

**The shape did not move.** Every original vertex moves 0.000000 mm; total surface area 1.759317 m2 before and after,
difference 4.6e-09 m2. A midpoint on an edge adds a vertex without changing the surface.

**Normal weld.** Every duplicate position now shares one averaged normal; creases are kept only where the source
normals already agreed. Disagreeing pairs: 1,191 of 2,440 before, 0 of 2,440 after. 935 duplicate positions
inside hand, foot and head were welded as well, so those creases are smoothed.

**G12 on the subdivided file.** rest skinning residual 0.0001 mm, 0 unused vertices, 0 degenerate triangles, 104 joints.

**The ruler is density-dependent.** On a body whose shape is provably unchanged, measure_body_multinode.py returned
suprasternale 1390.9 -> 1396.2, omphalion 1038.9 -> 1037.7, trochanterion 935.4 -> 950.7, stylion 642.8 -> 649.9,
upper_arm 270.4 -> 265.1, head_height 245.7 -> 244.2, iliocristale 951.8 -> 1716.0 (the stature).
A landmark chosen as an extremum over a vertex set is a function of the vertex set. Every row must state its density.

**Elbow on the contract axis (round 7 follow-up).** The contract's axis is a world vector in the contract's rest pose;
carried into this body's A-pose by the minimal rotation between the two forearm directions (53.9 deg apart) it lands
79.6 deg to the forearm against 81.1 in the contract. Penetration / minimum clearance: 60 deg 0 / 35.0 mm,
90 deg 0 / 5.3, 120 deg 25.2 / 0.21, 144 deg 34.1 / 0.21. Pasting the vector without that rotation instead gives
66.1 deg to the forearm and 0 penetration - a wrong axis, not a fix.
