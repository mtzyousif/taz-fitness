# Ruler re-run on the committed generated body

30 December 2026, after the topology numbers in the generated-body commit were questioned. The
question was whether its 568 coincident pairs and 15 boundary and non-manifold failures were a
property of the body or of a multi-node export, and whether the figures beside it were graded on the
same file. Both are answered below, on the exact file in this branch, with the ruler as it stands.

## The command

    python3 tools/rebuild/measure_body.py public/anatomy/candidates/anny_body_1716_male_skinned.glb

Exit code 1. File: `public/anatomy/candidates/anny_body_1716_male_skinned.glb`, 1,196,096 bytes,
sha256 of the file measured:

6e4bbb452f302531fb87bfd92d133be9a8950dba8c613f13d07f7e7c9d6903ff

## What it says

Two things, and the first is the one that matters for how the file is described.

**1. The figures cannot be graded on this file at all.** It carries one group, `anny_body`, and no
member tags, so every region falls back to the whole mesh and the region-dependent landmarks are
meaningless. The ruler refuses to print a figure table and says so:

    WARNING: no member tags in this file, so every region falls back to the whole mesh and the
    region-dependent landmarks are meaningless. Section 8.4 requires the tags; measure a member,
    not a whole body, or tag the file first.

That means the 8 PASS / 13 OUT table committed beside the body was **not** measured on this file. It
came from a tagged multi-node export (`out/anny_body_tagged.glb`, 14,280 vertices, 18 groups) that is
not in the tree. The committed body and the committed figures are two different meshes, and the
figures cannot be re-derived from what is committed.

**2. The topology gate fails on this file, and it is not a seam artefact.** This is the single-node
export, the one reported as 0 boundary and 0 non-manifold, and it measures:

    vertices=14930, triangles=27484, edges=42403
    boundary_edges=2354, nonmanifold_edges=0, degenerate_triangles=0
    coincident vertex pairs within 0.5 mm: 1223
    FAIL (2 failure(s))

Non-manifold and degenerate are indeed zero, as reported. Boundary edges are not: 2,354 of them on a
one-group file cannot be the seams of splitting a mesh into region nodes, because there are no region
nodes. So the body has open boundaries somewhere, and until they are found and named, "closed" is not
a claim this file supports.

## The two boundary counts, and why both are right

There were two numbers in circulation for the same body - 2,354 boundary edges here and 0 in the
assembly agent's run - and neither was wrong. They answer different questions about the same file.

The gate's line welds by position at 0.5 mm **first**, then counts open edges. A UV or normal seam
exported as split vertices closes under that weld, so the surface reads as continuous. The count in
this document is the un-welded one: it asks whether the vertex list carries splits, not whether the
surface is continuous.

I checked the claim rather than recording it: welding the committed GLB by position at 0.5 mm takes
14,930 vertices to 13,744 and takes the boundary edges from **2,354 to 0**. So the 2,354 are split
vertices at seams, not holes in the body.

     as exported:  vertices 14,930   boundary 2,354   non-manifold 0
     welded 0.5 mm: vertices 13,744   boundary     0   non-manifold 10

The 10 edges my weld leaves shared by more than two triangles are a difference in welding method, not
a disagreement with the gate: snapping to a 0.5 mm grid can pull two distinct vertices together where
a union-find weld would keep them apart. The gate reports 0. Either way the pair of numbers is the
accurate record - **2,354 un-welded, 0 welded** - and quoting one without the other is what made this
look like a defect.

## Still outstanding, and it is the reason the body cannot be graded

The committed GLB carries ONE group, `anny_body`, and no member tags, so the ruler refuses to print a
figure table on it and the 8 PASS / 13 OUT table beside the body came from a tagged export that is not
in the tree. Tagging the committed file, or committing the tagged export, is what makes the body
gradeable. Until then "the ruler cannot yet grade this body" is the accurate statement, not "the body
fails 13 figures".

## The state, in one sentence

The surface is generated, rigged and skinned, it reloads and skins from its own data, and it bends at
the elbow, shoulder, finger and knee to within 0.2 per cent; the measuring is not finished; and the 55
clips cannot drive it yet because they need solving onto its hierarchy rather than having their
rotations applied. The last part is the next piece of work, not a defect in the body.

## What this does not say

It does not say the body is bad. It says the file cannot be graded for proportions, and it is not
closed. The rig, the skinning and the bend were verified separately and are not in question here.

## The raw output

```
public/anatomy/candidates/anny_body_1716_male_skinned.glb: 14930 vertices, 27484 triangles, 1 groups, units metres
  the document is millimetres; this file was read as metres and converted, so export in whatever your tool exports and do not rescale it
  groups: anny_body=14930
  WARNING: no member tags in this file, so every region falls back to the whole mesh and the
  region-dependent landmarks are meaningless. Section 8.4 requires the tags; measure a member,
  not a whole body, or tag the file first.
  landmarks found: 24; registry written to /workspace/wt/gen/tools/rebuild/landmarks.json

measurement skipped: this file has no member tags, so no figure can be trusted.

                figure  measured   target     tol     diff  result

topology: vertices=14930, triangles=27484, edges=42403, boundary_edges=2354, nonmanifold_edges=0, degenerate_triangles=0
  FAIL: a closed manifold has zero boundary edges, zero non-manifold edges and no degenerate triangles (section 8.1)
coincident vertex pairs within 0.5 mm: 1223  FAIL

FAIL (2 failure(s))
```

## Round 2, same evening: the loops named, the height solved, the body tagged

Everything above was written before the second pass. Two of its statements are now superseded and are
kept in place rather than edited: the body **is** taggable and has been tagged, and the 26 mm height
discrepancy is explained and fixed. The numbers below are on the files committed after this document.

### The 17 boundary loops, named

The 2,354 boundary edges are not holes. They are 17 closed loops of split vertices. I re-derived the
loop list from the committed bytes myself (edge adjacency over the exported index buffer, no welding),
and it reproduces 2,354 boundary edges, 0 non-manifold edges and 17 loops exactly:

     edges  y_min    y_max    x range        what it is
       462   89.5   1529.1   -495.9  495.9   longitudinal UV seam, crotch up to the neck
       436  930.6   1073.4    431.4  549.8   right arm UV island
       436  930.6   1073.4   -549.8 -431.4   left arm UV island
       302   12.3    105.3    157.6  246.9   right foot UV island
       302   12.3    105.3   -246.9 -157.6   left foot UV island
        94 1527.1   1572.7    -25.7   25.7   mouth
        84 1482.3   1716.0    -57.1   56.8   head UV island, from the crown down to 1482 mm
        56 1514.2   1524.9    -18.4   18.4   eye (name from the exporter; see note)
        38 1527.1   1530.7    -22.3   22.3   eye (second loop)
        28 1595.4   1605.4     21.0   44.4   brow, upper right
        28 1595.4   1605.4     21.0   44.4   brow, upper right (second loop)
        28 1595.4   1605.4    -44.4  -21.0   brow, upper left
        28 1595.4   1605.4    -44.4  -21.0   brow, upper left (second loop)
         8 1586.9   1616.6     15.1   46.1   brow, lower right
         8 1586.9   1616.6     15.1   46.1   brow, lower right (second loop)
         8 1586.9   1616.6    -46.1  -15.1   brow, lower left
         8 1586.9   1616.6    -46.1  -15.1   brow, lower left (second loop)

Two corrections to the list as it was first reported to me, both from my own count: the brow band is
four 28-edge loops and four 8-edge loops, not "28 pairs", and there is an 84-edge head loop running
from 1482 mm up to the crown at 1716 mm that the first list did not name. The names in the
right-hand column are the exporter's; the coordinates are mine, and they put the two loops called
"eye" at 1514 to 1531 mm, which overlaps the range of the loop called "mouth" at 1527 to 1573 mm,
so read the coordinates as the fact and the labels as a convenience. The crown vertex itself is
an endpoint of that loop, which is why the head's topmost point sits on a seam.

Welded by position at 1e-6 m the surface closes completely: 13,750 vertices, 0 boundary edges,
0 non-manifold edges, 0 degenerate triangles. glTF allows one UV per vertex and MakeHuman's UVs are
per corner, so the splits are what the format requires. The 10 non-manifold edges my earlier 0.5 mm
grid weld produced are a method artefact of snapping to a grid; an exact-position weld gives 0, which
agrees with the gate. Both boundary numbers stand as the record - 2,354 as exported, 0 welded.

### The 26 mm height gap, and why it was never the body

Anny's vertex list holds 19,158 vertices. 13,750 of them are attached to a face; the other 5,408 are
unattached helper vertices that carry no surface. The highest helper sits 26.1 mm above the crown, so
a bisection over *all* vertices solved for a stature of 1716.0 mm on geometry that included a point
which is not part of the body - and the surface it produced measured 1689.9 mm.

`export_skinned.py` now solves the height parameter on attached vertices only. Read back from the
files at this commit, all four measure 1716.0 mm floor to crown, floor at y = 0.000:

    anny_body_1716_male_skinned.glb         y 0.0 .. 1716.0 mm   14,930 verts   27,484 tris
    anny_body_1716_male_fitted_skinned.glb  y 0.0 .. 1716.0 mm   14,930 verts   27,484 tris
    anny_body_1716_male_skinned_tagged.glb  y 0.0 .. 1716.0 mm   15,606 verts   27,484 tris
    anny_body_1716_male_fitted_tagged.glb   y 0.0 .. 1716.0 mm   15,606 verts   27,484 tris

The tagged files carry 18 region nodes, each with `extras.member`: arm_l, arm_r, foot_l, foot_r,
forearm_l, forearm_r, hand_l, hand_r, head, neck, pelvis, shank_l, shank_r, shoulder_l, shoulder_r,
thigh_l, thigh_r, torso. Their vertex total is higher than the single-mesh export because a vertex
shared by two regions appears in both.

### The body is now gradeable

The "still outstanding" section above is closed: the ruler refuses to print a figure table on a file
without member tags, and the tagged export is in the tree, so figures can be graded per member from a
committed file. The 8 PASS / 13 OUT table beside the original body still came from a tagged export
that was never committed, and is still not re-derivable; what is re-derivable now is a fresh table on
these tagged files.

### The phenotype fit, all four segments in tolerance

`tools/rebuild/fit_phenotype.py`, free parameters proportions and age, weight 0.45 and muscle 0.90
held, stature held at 1716.0 mm on the surface:

    segment      target   unfitted            fitted              residual   result
    upper arm     326.4   333.4 (+7.0)        330.2                 +3.8     PASS
    forearm       261.5   242.5 (-19.0)       251.5                -10.0     PASS
    thigh         400.4   411.4 (+11.0)       396.7                 -3.7     PASS
    shank         410.9   415.9 (+5.0)        409.0                 -1.9     PASS

Sum of squared residuals 557.0 -> 131.5, at proportions 1.000 and age 0.534. Proportions is at its
upper bound, so the fit sits at the edge of the phenotype space, and the visual cost is a lankier
figure with a relatively smaller head. `docs/rebuild/renders/fit_before_after_320.png` is the before
and after at 320 px from the same camera.

### The files at this commit

    anny_body_1716_male_skinned.glb         1,196,100 B  sha256 43cfbec7a791940bb0895b9f053082fed300c492d9c3b3613a11a4f656dd4943
    anny_body_1716_male_skinned_tagged.glb  1,251,708 B  sha256 bcbedd600c18f0f1f902c78485bd814b3426b0878ee8444bd7385d563d01c3dc
    anny_body_1716_male_fitted_skinned.glb  1,196,072 B  sha256 2b0c69581111f75aeb0d16a9300ec053da0053ca91e1befe765c197e697a173c
    anny_body_1716_male_fitted_tagged.glb   1,251,684 B  sha256 6a858664b383f458e01c7b8e5723c4e6f3d7e96f3b8c90baf41febe9f138da0a

The sha256 quoted at the top of this document, 6e4bbb45..., is the export this document measured. The
untagged file was re-exported for the attached-vertices height solve and is 4 bytes larger; its hash
is the 43cfbec7... above.

### The crown sits on a seam

One consequence of that loop table, worth its own line: the topmost vertex of the body, the crown at
y = 1716.0 mm, is an endpoint of the 84-edge head loop. The body's highest point is therefore on the
boundary of the exported vertex list, and there are two coincident copies of it. Any height measure
that takes a single topmost vertex, or that needs a closed surface to compute volume or normals, has
to weld by position first; otherwise it is reading a split vertex and calling it the body. The value
does not change - the copies are at the same position, which is why 1716.0 mm reads the same either
way - but a measure that assumes the crown is an interior point of a closed mesh is assuming
something this export does not provide. This is the same family of fault as the 26 mm: in both cases
a number was taken from a vertex that is not where the surface is.

### Foot length: the rule, and a reconciliation still pending

Two rulers disagree about foot length on this body by 47 mm - 275.5 (inside tolerance) from one,
228.8 (outside) from the other. Neither number is adopted here, and no geometry has been scaled on
either, which is the correct response to a disputed measurement.

The rule that settles what is being measured: **foot length is the distance from the most posterior
heel vertex to the most anterior toe vertex, projected onto the foot's own long axis**, where that
axis runs from the ankle joint through the second metatarsal head. On an A-pose with splayed feet a
world-axis measure reports the splay as well as the foot, which is how two rulers looking at one body
arrive 47 mm apart. Both numbers are being re-run with their axis and their two vertices stated;
until both re-runs state those three things, the 47 mm is an open reconciliation between two
methods, not a defect in the foot and not a defect in the body.

## The table, graded per member on the committed tagged file

The 8 PASS / 13 OUT table that came with the original body was measured on a tagged export nobody
has. This replaces it: a fresh run, on the tagged artifact that is actually in this branch, per
member, with the file's hash in the record.

    python3 tools/rebuild/measure_body_multinode.py \
        public/anatomy/candidates/anny_body_1716_male_edited_tagged.glb

File: 1,251,660 bytes, sha256
234aa7bb8bfe2b95dbc68bab585da25140e0d900146fc578b381ea8311e94f7c, 15,606 vertices, 27,484
triangles, 18 groups, units metres, read as metres and converted. Exit code 1.

    10 PASS, 11 OUT of 21 figures; the tool reports 13 failures because it counts the two topology
    checks as well.

                figure  measured   target     tol     diff  result
            acromion_l    1464.4   1401.6    64.6    +62.8  PASS
              axilla_l    1201.3   1298.8    60.9    -97.5  OUT
            biacromial     196.1    401.4    17.7   -205.3  OUT
             bicristal     258.6    261.9    15.0     -3.3  PASS
             cervicale    1471.0   1479.2    64.4     -8.2  PASS
                crotch     816.5    831.3    47.6    -14.8  PASS
      epicondyle_lat_l     471.0    481.1    26.9    -10.1  PASS
        foot_length_l     275.5    263.6    12.8    +11.9  PASS
             forearm_l     209.5    261.5    15.3    -52.0  OUT
         hand_length_l     109.3    187.8     9.7    -78.5  OUT
          head_breadth     150.0    149.5     5.0     +0.5  PASS
           head_height     245.7    223.1     8.0    +22.6  OUT
           head_length      12.7    193.8     6.8   -181.1  OUT
        iliocristale_l     963.6   1038.9    52.2    -75.3  OUT
       malleolus_lat_l     329.0     70.2     5.5   +258.8  OUT
             omphalion    1025.6   1039.5    52.4    -13.9  PASS
             stylion_l    1027.7    821.3    41.6   +206.4  OUT
       suprasternale    1390.9   1400.8    62.5     -9.9  PASS
       trochanterion_l     935.4    881.5    49.7    +53.9  OUT
           upper_arm_l     227.2    326.4    17.3    -99.2  OUT
                vertex    1716.0   1716.0    69.9     -0.0  PASS

    topology: vertices=15606, triangles=27484, edges=43049, boundary_edges=3646,
              nonmanifold_edges=0, degenerate_triangles=0
    coincident vertex pairs within 0.5 mm: 2041

(The tool prints the first twelve group names alphabetically; all 18 are present.)

### What each OUT row is actually saying

The count is not the finding. Eleven rows are outside tolerance and they are not eleven claims about
the body. Nine of them are geometrically impossible as body measurements on a 1716 mm figure, which
means the landmark rule picked the wrong vertex, not that the mesh is wrong:

- `biacromial 196.1` against a target of 401.4: 196 mm is a neck width. The same body measures 495 mm
  bideltoid, and biacromial is always the smaller of the two, so 196 cannot be the acromion-to-acromion
  span. `acromion_l` also reads 1464.4 against 1401.6 and only passes because it sits 1.8 mm inside a
  64.6 mm tolerance, which is the same shoulder-landmark problem this document already records: the
  glenohumeral centre is 78.7 mm from `shoulder01` where the anatomical offset is 30 to 40 mm.
- `head_length 12.7` against 193.8, and `malleolus_lat_l 329.0` against 70.2, and `stylion_l 1027.7`
  against 821.3: none of these is a body fact. A head 12.7 mm long, a lateral malleolus at hip height
  and a wrist at mid-thigh are the rules reading the wrong band.
- `upper_arm_l 227.2` and `forearm_l 209.5` are chain measures that consume `acromion_l` and
  `stylion_l`, so they inherit those two faults. The generator's own chain measure on the same
  parameter set reads upper arm 338.8 and forearm 260.1, which is what the age-0.60 fit is built on.
- `hand_length_l 109.3` against 187.8 is palm-scale. The hand is its own group of 1,835 vertices and
  its skin is bound to the thumb's bones, a known defect recorded elsewhere; the hand surface is not
  yet a thing that can be measured for length.
- `head_height 245.7` is the menton band fault: the rule takes the lowest vertex of the head group and
  that reaches below the chin into the neck rim.

Two rows are neither impossible nor explained, and they are the ones worth looking at next:
`iliocristale_l 963.6` against 1038.9 (-75.3, tolerance 52.2) and `trochanterion_l 935.4` against
881.5 (+53.9, tolerance 49.7). Both are close to tolerance and both are hip landmarks, so they may be
a real placement error or a rule that is one band off. They are not dismissed here.

`foot_length_l 275.5 PASS` is one of the two disputed numbers in the foot reconciliation below: this
tool reproduces 275.5 on this file. The other ruler's 228.8 OUT is not reproduced here, and the
reconciliation is still open.

### The topology line on this file

3,646 boundary edges and 2,041 coincident pairs are the seams of an 18-group export, not holes.
Welded by position at 1e-6 m the same file is 13,750 vertices, **0 boundary edges, 0 non-manifold
edges**, and the weld leaves the triangle count unchanged at 27,484. The gate's FAIL here and the
2,354 in the single-mesh export are the same phenomenon seen at two different export shapes.

### The head, stated exactly

Closed on three measures and open on the fourth. Region head height 224.3 mm against 223.1, breadth
150.0 against 149.5 (PASS on the ruler itself), and stature back to 1716.0 mm (PASS) are all measured
on this artifact. The ruler's own `head_height` still reads 245.7 because of the menton band fault,
which is a rule in the rules lead's queue. Neither "the head is fixed" nor "the head is still broken"
is accurate; this is.

## How this branch is being maintained

Append-only by policy, not by luck. Bundles are cut against a stated base commit by agents who have no
push access and are pushed by this agent; a bundle whose base is behind the tip is merged with a merge
commit rather than re-cut, so no commit is rewritten and the timing is on the record. Follow-up work
lands as new commits rather than amends, because another agent may be cutting a bundle against this
tip at any moment. One evening on this branch produced a sideways bundle and an amended commit; both
were handled without loss, and the amend was a mistake in method even though its outcome was fine.

## The general note

The geometry is right and several of the assumptions a reader would bring to it are not. The surface
is closed after a weld, its stature is 1716.0 mm floor to crown, it skins and bends within 0.2 per
cent, and the head is the right size by three of four measures. What fails is measurement machinery:
a bisection over vertices that are not on the surface, a menton rule that reaches into the neck, an
acromion rule that lands high, a hand whose skin is bound to the thumb. A future reader should trust
the artifact and check the ruler.

## Round 4: the foot and the shank reconciled, the torso base corrected

### The foot: the reconciliation above is closed, and it is the worked example

The rule stated above - heel-most to toe-most projected onto the foot's own long axis, ankle joint to
second metatarsal head - was run. On this body:

    axis (unit)      (-0.017, -0.282, 0.959)
    heel vertex      (203.0, 73.5, -62.6)   projection -57.0 mm
    toe vertex       (177.6, 18.6, 205.9)   projection +222.5 mm
    length along the axis  273.5 mm   against a 263.6 target, tolerance 12.8  ->  PASS (+9.9)
    length along world z   275.5 mm   (the figure this ruler prints)

So the foot is 10 to 12 mm long, not 34.8 mm short, and the 47 mm gap between the two rulers was the
axis. The other figure, 228.8, is within a millimetre of the ankle-to-toe distance alone, which is
exactly what a world-axis measure on a splayed A-pose foot measures when it takes the foot's
projection rather than its length. No foot edit was made, and none is needed.

This is the worked example of why the axis has to be stated before the number: two people measured one
foot, both honestly, and were 47 mm apart because neither had written down what the two endpoints were
or what direction the distance was taken along.

### The shank: +12.0, and the +25 was a different pair of joints

Measured joint to joint from the skeleton, not from region extremes:

    knee (lowerleg01.L) to ankle (foot.L)      422.9 mm  against 410.9  ->  +12.0
    thigh (upperleg01.L to lowerleg01.L)       404.5 mm  against 400.4  ->  +4.1

Both pairs are named because the earlier +25 figure was measuring a different pair; a joint-to-joint
length and a region-extreme length are not the same measurement, and the +25 belonged to the second
kind.

### The torso base: a height-ramped shape change, not a scale

The torso base was corrected before any muscle field goes on it, which is the order that keeps the
correction from being undone later:

    lateral narrowing of the spine vertices, ramped in above the iliac crest so the hips keep their
    breadth, plus depth added at the waist as a Gaussian in height, 12 per cent at 1.025 m.

    before: chest breadth 288.5 (+5.6%), chest depth 228.6 (+0.2%), waist breadth 318.0 (+8.8%),
            waist depth 183.0 (-10.6%)
    after:  chest breadth 271.2 (-0.7%), chest depth 228.7 (+0.2%), waist breadth 316.7 (+8.3%),
            waist depth 203.8 (-0.5%), bicristal 258.6 PASS

The first attempt narrowed the pelvis too and pushed bicristal to 243.1, which is why the edit is
ramped in height rather than a flat scale. That is the difference between a scale and a shape: a flat
scale changes a figure everywhere it is applied, and a ramp changes it only where the shape is wrong.

I checked that the edit is in the artifact rather than only in the report, by diffing the two tagged
files vertex by vertex (`anny_body_1716_male_edited_tagged.glb` against `anny_body_v2_tagged.glb`,
same group count and same vertex count per group):

    torso      1486 of 1568 verts moved   max dx 9.2 mm   dy 0.0   dz 15.4 mm
    pelvis       96 of  118 verts moved   max dx 0.0      dy 0.0   dz  8.3 mm
    thigh_l/r    22 of  406 verts moved   max dx 0.0      dy 0.0   dz  8.9 mm
    arm_l/r      14 of  353 verts moved   max dx 9.2 mm   dy 0.0   dz  0.0 mm
    neck         26 of  285 verts moved   max dx 6.3 mm   dy 0.0   dz  0.0 mm
    shoulder_l/r  5 of   33 verts moved   max dx 6.0 mm   dy 0.0   dz  0.0 mm
    head, foot, hand, forearm, shank: unmoved

No vertex changed height anywhere, which is why the stature stays 1716.0 mm; the pelvis moved in depth
only, which is why bicristal stays 258.6 and PASSES; the head, feet, hands, forearms and shanks are
untouched, so the head edit and the foot measurement stand on this file. The lateral change on the
torso tops out at 9.2 mm per side, which is the 17.2 mm of chest breadth the report claims.

VERIFY AFTER THE TORSO EDIT: rest skinning error 0.0001 mm, rigid-rotation ratios 0.998 to 1.000, edge
lengths median 6.53 mm, p99 41.3 to 42.2. The bind holds, so all three mesh-space edits so far - head,
torso, and any future one - can stay after skinning.

### The ruler on the new tagged file

`anny_body_v2_tagged.glb`, 1,251,652 bytes, sha256
bdf33e032cab269353798e5c04b03edb8bafbcfe0c092d16b1d7cd237862ce17 (the untagged companion,
`anny_body_v2_skinned.glb`, sha256 06c625e3c57675d13ce8d7ad1a59e355f5229024d4111c17d2adc6273d500bd3;
both 1716.0 mm floor to crown from their accessor bounds, both 27,484 triangles). Raw run output is
committed beside this document as `docs/rebuild/measure-tagged-v2-run.txt`.

It prints the same table as the previous artifact, to 0.1 mm on every row: 10 PASS, 11 OUT of 21
figures, the same eleven OUT rows, the same topology line. That is the expected result and worth
stating precisely: this instrument reads a fixed set of 21 figures, most of them skeleton-anchored,
and a skeleton-anchored rule is blind to a surface edit. The torso edit changed surfaces those rules
do not read, so it neither improves nor worsens the table. The outstanding rows are unchanged and are
the ones already named above: the acromion/stylion family, the menton band, the hand, and the two hip
landmarks left open.

### Still open: waist breadth

Waist breadth is 316.7 mm, 8.3 per cent wide, and both agents agree the band it is measured in -
1.025 m plus or minus 8 mm - cuts through the iliac flare. It is not a clean waist measure and nobody
is tuning against it. It stays open until the band is defined. The two figures that are trusted on the
torso, chest breadth and waist depth, are both inside 1 per cent now.

### What the body carries, and what it does not

The body in this branch carries coherent generation parameters (male, age 0.60, 1716.0 mm surface),
the head edit, the torso edit, the rig with inverse binds and weights, UVs, and a tagged companion the
ruler can measure. It does not carry clothes, muscle fields, correctives, or any clip solved onto its
hierarchy.

## Round 5: the shoulder girdle lowered, and the class of edit that reports success and changes nothing

### The edit, and what it measured

The acromion sat high, which is the fault behind the acromion, biacromial and upper-arm rows. The
girdle was lowered by a Gaussian displacement about a point 85 mm lateral and 10 mm above
`shoulder01`, sigma 35 mm, radius 90 mm, applied only to vertices above the glenohumeral centre:

    acromion vertex   1434.0 -> 1410.5 against a 1401.6 target   (+8.9 inside a 10 mm gate)
    deltoid outer surface  x 215.0, unchanged
    crown 1716.0 and floor 0.000 unchanged
    rest error 0.0001 mm; rigid-rotation ratios 0.998 to 1.000; edge lengths median 6.53,
    p99 41.4 to 42.2

I checked it in the geometry rather than in the prose, by diffing `anny_body_v2_tagged.glb` against
`anny_body_v3_tagged.glb` vertex by vertex:

    arm_l/r      59 of 353 verts moved each   dx 0.0   dy up to 31.2 mm   dz 0.0
    shoulder_l/r  7 of  33 verts moved each   dx 0.0   dy up to  3.0 mm   dz 0.0
    neck          5 of 285 verts moved        dx 0.0   dy up to  0.4 mm   dz 0.0
    torso        13 of 1568 verts moved       dx 0.0   dy up to  0.8 mm   dz 0.0
    head, feet, hands, forearms, shanks, pelvis, thighs: unmoved

Every displacement is purely vertical: no vertex moved in x or z at all, which is the claim that the
deltoid origin and the joint were held, and it holds in the mesh. The largest single drop is 31.2 mm
at (179.2, 1438.0, 3.6) -> (179.2, 1406.8, 3.6); the vertex sitting at exactly 1434.0 before drops
25.8 mm. The widest point of the body in the shoulder bands is identical before and after - 252.7 mm
in the 1330-1420 mm band, 269.8 mm in the 1300-1450 mm band - so nothing was pulled inward or outward
while being lowered. Stature is unchanged at 1716.0 mm from the accessor bounds, and the topology line
is unchanged.

### Both readings of the acromion are correct

The ruler still prints `acromion_l 1464.4` and `biacromial 196.1` on this file, because its rule
anchors to the shoulder joint and the joint deliberately did not move; the topmost vertex of the
shoulder and arm groups is still at 1464.4 and 1466.1. The tightened rule reads the vertex that did
move, at 1410.5. A reader who saw only one of those numbers would conclude the fix had failed, and a
reader who saw only the other would conclude the ruler had been fixed. Neither is true: the body
moved, the shoulder-anchored rule did not follow it, and both statements are about different vertices.

The full ruler table on `anny_body_v3_tagged.glb` (sha256
74f2037f7668a200132d2a6dad52a7d818f0e92bd8bdf326b45e20205a7226c9; untagged companion
73a79c20d54a2bd5423601e80b9773d54fda2806399522f3938f11eb20e633ae) is identical to the v2 table to
0.1 mm on every row, 10 PASS and 11 OUT, the same eleven rows. Raw output committed as
`docs/rebuild/measure-tagged-v3-run.txt`.

That identity is a statement about the instrument, not about the body. Two rounds of real shape edits
left all 21 figures unchanged because most of those figures are skeleton-anchored, and a
skeleton-anchored rule is blind to a surface edit. The acromion is the worked case: the deltoid and
acromion surface moved 19 to 31 mm down, the joint stayed, and the rule reported the joint. A rule of
that kind answers "where is the joint", which is a real question and not the one the edit was
answering.

### The class: an edit that reports success and changes nothing

Two attempts failed before this one worked, and the way they failed is the useful part. The first
centred the displacement on `shoulder01` with a 75 mm radius; the acromion sits 87 mm lateral to that
joint, so the selection contained none of the acromion region. The second tightened the selection and
missed for the same reason. **Both times the script printed that the edit had been applied, and both
times the exported file was unchanged in that region.** What caught it was measuring the acromion in
the written GLB rather than trusting the print.

That is a named class of fault, and it is the second instance of it on this body: the row-major
inverse binds earlier tonight were also an edit that reported success and wrote something wrong, and
were also caught only by measuring the artifact. The rule that follows is not "be careful", it is
mechanical: **a mesh edit is not applied until a measurement of the written file shows the change, and
the measurement has to be of the vertex or surface the edit claims to move.** A print from the editing
script is evidence that the script ran, not that the file changed.

### What the body carries now

Coherent generation parameters (male, age 0.60, 1716.0 mm surface), the head edit, the torso base
edit, the shoulder girdle edit, a 104-joint rig with inverse binds and weights, UVs, a surface that is
watertight once welded, and a tagged companion the ruler can measure. Not yet: muscle fields, clothes,
correctives, and any clip solved onto its hierarchy.

## Which instrument made these numbers

Two different rulers have been in play tonight and the tables in this document come from only one of
them, so this is the place to say which.

`tools/rebuild/measure_body_multinode.py`, the parametric agent's tool, is what produced every table
above. It reads a fixed set of 21 figures - 12 heights, a few breadths and lengths, four segment
lengths, the topology line - and most of those are skeleton-anchored. It has no girths, no corner
rows, and no pinned levels. It is a good second opinion on a body and it is not sufficient as the
instrument of record, because it cannot see a surface edit that leaves the skeleton alone. That is
exactly what happened to the torso and girdle rounds: real shape changes, identical table.

The rules lead's ruler is a different instrument. It carries chest breadth, waist depth, the four
girths, the corner rows and pinned levels, and it reads the surfaces the edits were made to. It is
**not on this branch**, which is a fault in this branch and not a fault in the instrument. When it
lands here it becomes the instrument of record, this document's tables are re-read with it, and
`measure_body_multinode.py` stays beside it as the second opinion. Until then, no conclusion should be
drawn from these tables about a surface edit - including the conclusion that the edits were invisible
to measurement, which is true of one instrument and unproven of the other.

The correction this section exists for: earlier commits on this branch (e891188, 4a92269) put the
observation more strongly than the evidence supports, saying the 21 figures were not measuring the
parts of the body that were wrong. What is supported is narrower and more useful - those 21 figures
are mostly skeleton-anchored, and a skeleton-anchored rule is blind to a surface edit. The commits are
left as they are, because this branch does not rewrite history; this section is the correction of
record.

## Two registries, and why they must not share a name

`landmark-rules.json` is a registry of RULES: for each figure, the region, axis, sign, height band as a
fraction of stature, midline limit, anatomical definition, the figure it feeds, target and tolerance,
and the version of the rule set. It is an input to a decision and the instrument of record should carry
it, with its version printed on every figure it produces.

`tools/rebuild/landmarks.json` is a cache of WHERE each landmark was found on one file, and the
multinode tool rewrites it on every run. It is an output. It should never be the input to a decision,
and it should never be the same file as the rules.

The two have similar names and different jobs, so they stay at different paths. A registry and a cache
sharing a name is a fault waiting to happen, and when it happens it will look like a wrong number
rather than like a file collision - which is the harder kind to find. This is the same lesson as the
edit that reports success and changes nothing: the failure is silent, and only a measurement of the
written artifact catches it.

## The instrument of record is on the branch

`tools/rebuild/measure_body.py` is now v1.19 (81,323 bytes, md5 2f77d8739f595c4130a74d304ccc82f7,
from commit 4aeaa23 on rebuild/body-v3). It replaces the 20,455-byte version this branch carried
(md5 b96bd8b5482b8f8e652294f3eacaf655); the older file stays recoverable in history and does not stay
in the tree, because two rulers under one name is the fault this branch has already been bitten by
twice.

It prints its version first, so a table can be traced to the code that made it, and it needs
`landmark-rules.json` to run. **The registry has not arrived yet, so it has not been run on this
branch.** Until it does, every table in this document is the multinode tool's.

What it carries that the multinode tool does not: the four girths, the two depths and the section
shape, the pinned levels with the derived landmark beside them, the gate and its source on every row,
the declines with the vertex and both numbers, the joint chain, and the topology gate. Every row names
its region and its frame.

One thing to know before running it: its docstring usage example still shows
`--registry tools/rebuild/landmarks.json`, which is the cache path rather than the rules path. The
docstring is left exactly as it arrived; the registry it needs is `landmark-rules.json`, and the two
files stay at different paths for the reason in the section above.

### The discrepancy between the two instruments, resolved

Earlier sections record that two rounds of real shape edits left every figure unchanged. That is true
of the multinode tool and it is exactly what that tool should have printed: the rows that moved
between ruler v1 and v2 are the pinned-level ones - chest girth 885.9 to 847.0, waist girth 752.9 to
847.2, chest breadth 299.2 to 259.5, chest depth -9.9 to -2.4, waist depth -30.2 to -1.7 - and **none
of those rows exists in the multinode tool at all.** It does not carry the torso, so it could not
report a torso edit.

So the two instruments have different scopes and the difference is not a defect in either. The
multinode table was right about what it measures and silent about what it does not; the ruler of record
carries the rows the edits landed on. The resolution belongs here rather than as a correction of
anyone's work: a table is a statement about the figures in it, and a figure that does not exist cannot
disagree.

### Rule 31: the acromion, twice, with the gap between them

The ruler prints the acromion twice - once anchored to the joint, once to the surface - and the gap
between the two rows. On tagged v2 the joint-anchored figure is 1424.7 at x 197.3 and the
surface-anchored figure is 1453.6 at x 113.9, a gap of +28.9 mm. The girdle edit therefore shows up in
that gap even though the joint-anchored figure did not move: this is the row that makes a
skeleton-anchored rule and a surface edit comparable instead of silently incompatible.

The surface-anchored row is labelled DIAGNOSTIC ONLY in the output, because its band still catches the
trapezius. The label is kept wherever the table is copied. Shipping a row that says it is not yet a
second opinion is better than shipping one that passes as a second opinion, and that choice is worth
recording alongside the row.

Open arithmetic to settle when the registry lands: those two anchors are vertices I can identify in my
own diff of v2 against v3. The vertex at (197.3, 1424.7, 2.5) drops 23.3 mm to 1401.3; the vertex at
(113.9, 1453.6, -4.0) drops 0.4 mm to 1453.2. On those two vertices the gap goes from 28.9 to 51.9 mm,
a widening of 23.0 mm, not 13 mm. Either the ruler's surface-anchored row selects a different vertex on
v3 than the one it selected on v2, or the 13 mm is wrong. The tool's own output decides it; it is
recorded here rather than resolved by argument.

## The table it defers to: ruler v1.19 with registry v1.19

    tools/rebuild/measure_body.py       81,671 B  v1.20  md5 06d0eb003bd94eb5c49da8bec4724c98
    tools/rebuild/landmark-rules.json   11,079 B  v1.20  md5 f3b4d5924d90b3ca6cc0b3dffe099b4b
    tools/rebuild/emit_rules.py          6,913 B         md5 8ca0cbe8c76254b4c1bc9d714a85640a
    the three version strings that must agree: the first line of every run prints v1.20, the
    registry's `_version` reads 1.20, and the spec's version history on rebuild/body-v3 records it.
    file measured: anny_body_v3_tagged.glb, sha256 74f2037f7668a200132d2a6dad52a7d818f0e92bd8bdf326b45e20205a7226c9
    python3 tools/rebuild/measure_body.py <file> --registry tools/rebuild/landmark-rules.json
    exit 1, FAIL (20 failure(s))

The registry is generated from the ruler's own constants by `emit_rules.py` and carries the ruler's
version, because the hand-kept registry had drifted to v1.4 while the code was at v1.19: no acromion
anchor, no side rule, no gates, no edge rule, and a malleolus rule that returned the shin's narrowest
section. A registry a builder applies has to be the rules the ruler runs.

A v1.19 pair arrived first and was superseded within minutes by v1.20, whose registry version now
matches the code that generated it; the v1.20 run is byte-identical to the v1.19 run except for the
version line, so nothing below moved. I also checked that the registry is generated rather than
hand-kept: `emit_rules.py`, run in a clean directory against this ruler, reproduces the committed
registry **byte for byte** (md5 f3b4d5924d90b3ca6cc0b3dffe099b4b, three runs, same hash). That check
is the one that matters, because a registry a builder applies has to be the rules the ruler runs.

Raw output committed verbatim as `docs/rebuild/measure-ruler-v120-run.txt`. The rows, in the ruler's
own words:

    17 PASS, 13 OUT of the 30 figures it carries, plus the joint chain and the topology gate.
    The two figures it DECLINED (axilla_l, epicondyle_lat_l, malleolus_lat_l) are not OUT: a declined
    row means the band clips the feature, and the ruler says so instead of printing a number.

    posture: ankle from midline 202.8 mm, arm abduction 42.1 deg, leg splay 5.7 deg, stance width
    405.5 mm. This body is NOT in the measurement posture of section 3 (arms hanging, feet a hand's
    width apart), so its arm and leg HEIGHTS cannot be graded against that table. Its joint LENGTHS
    can, and they are graded below.

    joint chain, posture-invariant:
      shoulder_elbow_l   268.0  vs 320.0   tol 12.0   -52.0  OUT
      elbow_wrist_l      262.2  vs 250.0   tol 10.0   +12.2  OUT
      shoulder_wrist_l   492.3  vs 570.0   tol 16.0   -77.7  OUT
      knee_ankle_l       422.9  vs 411.0   tol 10.0   +11.9  OUT
      hip_knee_l         404.5  vs undecided          --     hip convention open, section 5.1

    the girths and depths:
      chest_circ         847.0  vs 967.3   tol 14.0  -120.3  OUT
      waist_circ         847.2  vs 828.1   tol 12.0   +19.1  OUT
      buttock_circ       946.0  vs 941.8   tol 12.0    +4.2  PASS
      chest_depth        225.8  vs 228.2   tol  4.0    -2.4  PASS
      waist_depth        203.0  vs 204.7   tol  6.0    -1.7  PASS
      chest_breadth      259.5  vs 273.2   tol  7.0   -13.7  OUT

    section shape, which is where a girth can fail while its breadth and depth pass:
      buttock_circ  corners +46.3 mm over an ellipse (+5.1%), reference 9.5%   -> -4.4 points
      chest_circ    corners +83.8 mm over an ellipse (+11.0%), reference 22.6% -> -11.6 points
      waist_circ    corners +20.3 mm over an ellipse (+2.5%), reference 5.2%   -> -2.7 points
      a body below the reference's percentage is missing corner mass - lat and scapular mass at the
      chest - and that mass lies inside both axes, so it can be added without widening or deepening.

### Two things to read before the numbers, or the body looks worse than it is

1. **The acromion is anchored to the glenohumeral centre**, so it reports the rig and not the surface:
   1418.3 mm at x 173.2. The surface-anchored row beside it reads 1453.2 at x 113.9 and is labelled
   DIAGNOSTIC ONLY, because its band still catches the trapezius. The label is kept.
2. **The gates are the published ANSUR II allowable observer errors, not one standard deviation of the
   population.** Stature 6 mm, chest depth 4, waist depth 6, chest circumference 14, waist 12, thigh 6,
   iliocristale 5, trochanterion 4, malleolus 2, biacromial 8, chest breadth 7; nine dimensions are
   still labelled JUDGEMENT at 10 mm and the file says which. A table run with this registry therefore
   shows MORE OUTs than the multinode tool did, and each OUT means more: it is a miss against a
   measured observer's error, not against a population spread.

### The acromion gap: what the two runs actually say

    v2 tagged: joint-anchored 1424.7 at x 197.3   surface 1453.6 at x 113.9   gap +28.9
    v3 tagged: joint-anchored 1418.3 at x 173.2   surface 1453.2 at x 113.9   gap +34.9

So the girdle edit widened the gap by **6.0 mm**, not 13 and not the 23.0 I derived from my own vertex
diff. The reason neither of those matched is the anchoring rule itself: the "joint-anchored" acromion
is the nearest surface vertex to the joint centre offset by (+25, +41) mm, so when the surface moves the
rule can settle on a different vertex - x 197.3 became x 173.2. My 23.0 compared two fixed vertices; the
reported 13 compared something else again. The tool's own two runs are the answer, and the finding that
matters is that a row described as joint-anchored is not invariant to a surface edit, because it is
resolved through the surface.

### The topology gate on this file is the weld tolerance, not the body

    as exported:     15,606 vertices  27,484 triangles  3,646 boundary  0 non-manifold
    ruler's weld (0.5 mm): 27,392 triangles, 92 collapsed, 0 boundary, 2 non-manifold  -> FAIL
    my weld (exactly coincident, 1e-6 m): 13,750 vertices, 27,484 triangles, 0 collapsed,
                     0 boundary, 0 non-manifold  -> clean closed manifold

The difference is the tolerance. After exact coincidence is merged, this mesh still carries **84 real
edges shorter than 0.5 mm**, the shortest 0.248 mm, and **92 vertices whose nearest non-coincident
neighbour is closer than 0.5 mm**. A weld at 0.5 mm therefore merges geometry that is genuinely
distinct, which is what collapses 92 triangles and leaves 2 edges shared by more than two triangles.
The surface is watertight; the tolerance is larger than the smallest real feature in it.

Two things follow, both for the rules lead rather than for this document: the weld tolerance should be
tied to the mesh's own shortest edge rather than fixed at 0.5 mm, and the post-weld line should print
the welded vertex count - it prints 15,606, which is the pre-weld array length, so the line reads as if
the weld did nothing when it collapsed 92 triangles.

### The five rows the muscle pass will move first

Chest girth 847.0 against 967.3 (-120.3, gate 14), waist girth 847.2 against 828.1 (+19.1, gate 12),
chest breadth 259.5 against 273.2 (-13.7, gate 7), chest depth 225.8 against 228.2 (PASS, -2.4), waist
depth 203.0 against 204.7 (PASS, -1.7) - and the section-shape line under them, because corner mass
shows there before it shows in any girth. The chest section carries 11.0 per cent of its girth in its
corners where the reference carries 22.6, so the 120 mm is missing lat and scapular mass inside both
axes: it can be added without widening or deepening the section, and a scaling pass would be the wrong
instrument for it.

### What this table is, and is not

The body has had three real shape edits - head, torso, girdle - and the instrument that can see them
arrived after all three. So this is a **first measurement, not a verdict**, and the next edit is the
first one made with a ruler that reads it. The chest row is the clearest example of why that matters:
the girth is 120 mm out while its depth passes and its breadth is 13.7 mm out, and the section-shape
row says the missing mass is corner mass inside both axes - which is a shape instruction, not a
scaling one.

## Round 6: the arm is not measured, and two rows above are withdrawn

Ruler v1.21 changes what three rows above mean. Two of them were graded and are not any more, and one
finding is withdrawn rather than qualified. The earlier text stays where it is, because this document
does not rewrite its own history; this section is what governs.

### The joint chain is a diagnostic, not a grade

The joint-to-joint rows - `shoulder_elbow_l 268.0 against 320.0 (-52.0 OUT)` and the rest - are now
printed as a diagnostic with DRILLIS named on every row, and the reason is stated with them: the two
references cannot both be satisfied. ANSUR's acromion-to-radiale is 326.4 mm and 0.186 H is 319 mm,
and satisfying either from the glenohumeral centre would need that centre 7 mm from the acromion, where
anatomy allows 30 to 40 mm. A row that cannot be satisfied by any real arm is not a grade.

So `shoulder_elbow_l -52.0 OUT` is not a graded row and the arm is **not established as short**.

It cannot be replaced by a PASS either, and that is the part worth keeping: on the same tagged file one
rule reads the acromion-to-radiale at 287.9 mm where another reads 336.7, a 49 mm gap that is the
definition of the two endpoints rather than a tolerance. **The honest state is that the arm is not yet
measured on the governing measure**: one rule says 287.9, another says 336.7, and neither can be graded
until the acromion's surface rule exists and the radiale is defined as the top of the radial head rather
than as the vertex nearest the joint centre. An unmeasured arm is worth more than a -52 that a reader
will believe.

### The "upper arm 62 mm short" finding is withdrawn

That finding was that row. It remains true that the joint-to-joint humerus is 258.0 mm from the
glenohumeral centre against the 320 mm Drillis figure, and true that the old rig's arm was short on
every measure. But on the governing ANSUR surface measure this body's arm is **not established as
short at all**, and the two statements cannot stand side by side as if they agreed.

`docs/rebuild/generated-body.md` carries the same claim in its humerus paragraph, written before this
correction existed. It is the parametric agent's file and the correction there is theirs to make; it is
flagged rather than edited from here, so that their next bundle does not collide with a line I changed
underneath them.

### The two ruler fixes, and the numbers they produce

1. **The weld tolerance is a quarter of the mesh's own shortest edge** instead of a fixed 0.5 mm, and
   the post-weld line prints the welded vertex count rather than the pre-weld array length. On the
   tagged file: shortest edge 0.2476 mm, welded at 0.0619 mm, 13,750 vertices remain of 15,606, 0
   collapsed, 0 boundary, 0 non-manifold, gate PASS. That 13,750 is the number this document derived by
   hand two sections above; it now appears in the tool where a reader can see it, which is the point.
2. **The acromion row is labelled NOT INVARIANT in its own provenance**, with x 197.3 to x 173.2
   beside it, and the instruction to take the joint itself from the joint chain. So the 6.0 mm widening
   of the acromion gap is recorded as a property of the row and not of the body, which is where it
   belongs.

The re-run on v1.21 is not done: the ruler and its registry have not arrived on this branch. Three rows
will change when it is - the arm's status, the topology gate, and the acromion's label - and everything
else in the v1.20 table stands.

## Round 7: the arm is measured short by about 35 mm, and the unmeasured state is over

The section above recorded the arm as unmeasured. That state lasted until the endpoints were defined,
which is what definitions do, and it is now superseded. It is left in place because the sequence is
the record: a graded OUT, then unmeasured, then measured short - each step caused by getting the
endpoints right rather than by a change in the body.

### The two rules agree

Both endpoints, defined on the surface:

    acromion  the lateral extremity in the 1390 to 1450 mm band, where the shoulder turns under
              into the axilla
    radiale   the lateral extremity in the elbow band 1170 to 1210 mm, at the top of the radial head

    parametric agent, surface endpoints   291.1 mm against the 326.4 target
    rules lead, same definitions          287.9 mm
    wider bands (60 mm shoulder, 40 mm elbow)  300.9 mm; the band extremes span 291 to 300

So the 287.9 and the 336.7 were never two answers to one question. The 336.7 was joint to joint -
`shoulder01` to `lowerarm01` - and `shoulder01` sits at the clavicle's lateral end, **112 mm medial to
the acromion vertex**, with the elbow joint proximal to the radial head. Substituting joint centres for
surface landmarks added 45 mm to the same arm.

### The row to write

**The arm is measured short by about 35 mm on the governing measure.** Not unmeasured, and not passing.
The 62 mm figure withdrawn above was the joint-based one; the finding returns at 35 mm on the surface
measure, which is the only one that grades.

### What a wrong row cost

The proportions sweep buys 21.7 mm of the 35.6 mm needed, and it shows the thigh at target across the
whole parameter range while the shank only enters tolerance at the top. So the earlier fit was
**lengthening the legs to satisfy a joint-based arm row that was wrong.** The fit's arm row is
withdrawn; its thigh and shank rows stand. A wrong row is worse than a missing one: it moves correct
rows to compensate, and the compensation looks like a finding.

### What is being done about it

The arm is being lengthened by a mesh-space stretch along its own axis between the acromion and the
wrist, with the hand not scaling and the elbow chain re-solved, and an elbow crease test afterwards.
When that lands, the arm row becomes a graded PASS or a graded OUT on the governing measure and this
table has no unmeasured limb left.

## Round 8: the three re-runs on ruler v1.24

    tools/rebuild/measure_body.py       85,180 B  v1.24  md5 35be3b4e2c8cd8d5f6919b6697fb4d9c
    tools/rebuild/landmark-rules.json   29,183 B  v1.24  md5 2967de4ee36a948e0730712449c2ab10
    registry: `_version` 1.24, 21 landmark rules, and a `_figures` block of 45 figures carrying
    target, population SD, gate, gate source, state, level and whether a rule exists
    file measured: anny_body_v3_tagged.glb, sha256 74f2037f7668a200132d2a6dad52a7d818f0e92bd8bdf326b45e20205a7226c9
    exit 1, FAIL (15 failure(s)): 8 PASS and 15 OUT of the 23 rows the ruler grades here
    raw output: docs/rebuild/measure-ruler-v124-run.txt

### 1. The topology gate passes, and it comes out of the tool

    as exported:            15,606 vertices  27,484 triangles  3,646 boundary  0 non-manifold
    coincident pairs within 0.0619 mm: 1,975   triangles that collapse when merged: 0
    welded at 0.0619 mm (a quarter of the mesh's own shortest edge, 0.2476 mm):
                            13,750 vertices remain of 15,606
    topology after welding: 13,750 vertices  27,484 triangles  0 boundary  0 non-manifold
                            0 degenerate  ->  PASS: watertight and manifold after welding

This is the number this document derived by hand in Round 5, now printed by the instrument, and the two
agree exactly. The tolerance is tied to the mesh rather than fixed, the post-weld line reports the
welded count, and the gate is reproducible by someone who did not write it - which is what makes it a
gate rather than one implementer's habit.

### 2. The acromion row stands, and its label says where its uncertainty is

The landmark moves 24 mm between two builds' definitions (x 197.3 to 173.2) while the measurement it
feeds moves 10 mm, so the row is labelled NOT INVARIANT and ADMISSIBLE rather than disqualified: the
label records where the uncertainty lives. On this file it reads **1418.3 against 1401.6, +16.7 OUT**
against a JUDGEMENT gate of 10 mm, with the note that the reference's own SD on that landmark is
64.6 mm. The instruction to read the joint itself from the joint chain is in the row.

### 3. The arm is graded again, and on this file it reads -30.4

    upper_arm_l   296.0  against 326.4   tol 10.0   -30.4  OUT
                  3D distance from the acromion vertex to the radiale vertex

That is the governing surface measure, graded, on the body in this branch. The rules lead reads 287.9
(-38.5) on tagged v2; the difference is the girdle edit, which moved the acromion vertex this row
starts from, and the row resolving its own acromion. Neither number is averaged: this one is the number
the branch prints, and the v2 number belongs to the v2 mesh.

The joint-chain rows are printed beside it as `diag` with DRILLIS named, so the 268.0, 262.2 and 492.3
are visible without being graded.

### One thing that needs a decision from the instrument, not from the body

`chest_breadth` is marked DIAGNOSTIC in its provenance - a caliper breadth compresses tissue to the
bone and is not comparable with a surface span on a muscled body - and it is also one of the 15 rows
counted in `FAIL (15 failure(s))`, at -13.7 mm. A row that says it is not a gate is still deciding the
exit code. Either the exit code should count only graded rows, or the diagnostic rows should not print
a PASS/OUT result at all; as it stands a reader comparing "15 failures" with an earlier "20 failures"
would think the body improved by five rows when one of the five was the topology gate and one is a row
the tool itself declines to grade.

### And the field this round asked for

A row that measures a limb should record which limb state it measured, and what its endpoints were.
Tonight one unchanged mesh produced 336.7, 291.1 and 287.9 for the same arm purely from where the
endpoints sat. The provenance column now carries the definitions for the arm row; carrying them as a
field on every limb row would stop the next reader repeating the round.

### The generator is missing from this pair

`tools/rebuild/emit_rules.py` on this branch is the v1.20-era generator (md5
8ca0cbe8c76254b4c1bc9d714a85640a). Run against the v1.24 ruler it produces a different registry
(md5 3b05f710351e41471c0ee1c9d7afce61) than the one committed here (2967de4e...), because it knows 21
landmark rules and no `_figures` block. So the committed registry cannot be regenerated from what is in
the tree, which is the drift this design exists to prevent. The generator that made v1.24 has not
arrived; it is flagged here rather than papered over.

## The acromion row: ACCEPTED-NOT-PASSING, closed by a test rather than an edit

The acromion reads 1418.3 against a 1401.6 target, +16.7 mm on a JUDGEMENT gate of 10 mm. The
reference's own standard deviation on that landmark is 64.6 mm, so the deviation is **0.26 of a
population SD**. The shoulder was just gated to 10 mm by the girdle edit; opening it again to chase a
quarter of a standard deviation would be tuning a shape to a judgement gate.

So the row's state is **ACCEPTED-NOT-PASSING**: not a pass, because it is outside its gate and the row
says so, and not an open defect, because the size of the deviation is recorded and a test closed it.

The test, one render and no edit: the shoulder line at 320 px against the reference silhouette
(`docs/rebuild/renders/acromion_320.png`, made by `tools/rebuild/acromion_test.py` from the committed
tagged file). At 320 px across a 1716 mm figure the scale is 0.1865 px/mm, so **16.7 mm is 3.1 px** -
and at that size the measured acromion line and the target line are not separable by eye on the body;
the second panel of the same image shows the same two lines at 320 px over the shoulder region alone,
where the gap is visible. At phone size the deviation does not show. That makes it a shape choice, and
the row says so rather than carrying an implied defect.

This is a state the table should be able to carry for any judgement-gated row, not a footnote on this
one: a measured deviation, the SD it is a fraction of, the gate it misses, and the test that closed it.
`accepted-not-passing` is different from `pass`, from `out`, and from `diagnostic`, and collapsing it
into any of the three loses the reason it was accepted.

## Round 9: ruler v1.26 - the exit code fixed, the registry reproducible, and two defects found by running it

    tools/rebuild/measure_body.py       87,355 B  v1.26  md5 17ca5a25d52672be9c317893e7e0293e
    tools/rebuild/emit_rules.py          8,607 B         md5 9b09fa5c61d0050fcd98a0583ed8f084
    tools/rebuild/landmark-rules.json   29,183 B  v1.26  md5 8a128ee167f94bfae781dc5b804aed52
    file measured: anny_body_v3_tagged.glb, sha256 74f2037f..., 15,606 verts, 18 groups
    raw output: docs/rebuild/measure-ruler-v126-run.txt

**The generator gap is closed.** `emit_rules.py` and the ruler now reproduce the committed registry
byte for byte in a clean directory (md5 8a128ee1..., same hash from both), which is the check Round 8
could not pass.

**The diagnostic row no longer decides the exit code.** The summary reads
`6 PASS, 12 OUT of 18 graded, 3 not graded (the exit code follows the graded rows only)`, and the
acromion prints under `not graded, and therefore not a failure` with the state `ACCEPTED`. That is the
defect from Round 8 fixed at the source: a state that is documentation no longer overrides itself.

### Defect 1: the pinned arm cannot be measured on this body

    radiale_l DECLINED  the extremum sits 2.6 mm from the edge of its band (1165.1 to 1205.1 mm),
                        so the band clips the feature instead of containing it

The pinned radiale band is 40 mm wide around the elbow joint's height, and on this body the lateral
extremum lands 2.6 mm from its edge, so the edge rule declines it. `upper_arm_l` and `forearm_l` are
not printed at all - they need that vertex - so **the arm is ungraded on this body**, and the
"310.7 to 313.8, about 13 mm short" figure of record cannot be reproduced from this file. The rule is
not wrong to decline; a band that clips its feature should say so. But the consequence has to be
stated: on the body in this branch the governing arm row does not exist yet, and a number from another
mesh is not a substitute for it.

### Defect 2: the run crashes after the table

    Traceback (most recent call last):
      File "tools/rebuild/measure_body.py", line 1649, in <module>
        sys.exit(main())
      File "tools/rebuild/measure_body.py", line 1598, in main
        if norule:
    NameError: name 'norule' is not defined

The block that prints the 14 figures with no rule never runs, and the process exits **1 because of the
traceback, not because a figure is out**. Any script that reads the exit code cannot tell a crash from
a failed gate, which is the same silent-failure class as the edit that reports success and changes
nothing: here a tool that crashes reports "a figure is out". The table above the crash is intact and is
what this section quotes; the run is not a clean gate result and is not recorded as one.

### The acromion row's pinned definition

    acromion_l: most lateral vertex in 1418.0 to 1424.0 mm, a band centred on the shoulder joint's
    height 1391.0 plus 30 mm; PINNED to the joint's height, so a shape edit moves the body and not the
    band. Measured 1418.3 against 1401.6, +16.7, state ACCEPTED.

The band is pinned to the joint's height, which is the fix that matters: the row no longer moves when
the surface under it moves. It still reads 1418.3 here because the band is 6 mm deep and the vertex it
selects is the same one.

### The 320 px test, redone: the first render was not evidence

The first attempt at this test was a point cloud, and it was withdrawn for a good reason: at 320 px a
point cloud has gaps wider than the difference being tested, and its two labels were drawn on top of
each other. It proved nothing. The scale in that attempt was also wrong - it computed px/mm against
1716 mm as if the figure were 320 px tall, when the panel is 320 px across the body's 1120 mm arm span.

Redone properly: `docs/rebuild/renders/acromion_320.png`, from `tools/rebuild/acromion_test.py`, a
z-buffered render with one Lambert light and no texture, three-quarter view (a front view hides an
acromion height error behind the trapezius and a side view hides it behind the clavicle), exported at
its true size rather than scaled for display.

    full-body panel   320 px across 1120 mm  = 0.2857 px/mm, figure 490 px tall for 1716 mm
                      16.7 mm = 4.8 px
    shoulder panel    320 px across 660 mm   = 0.4848 px/mm, deltoid to deltoid, neck to mid-chest
                      16.7 mm = 8.1 px

Checked in the pixels rather than by eye: the measured line (red) sits at rows 85 and 39, the target
line (green) at rows 89 and 47 - 4 px apart in the body panel, 8 px apart in the shoulder panel, in the
right order (measured above target, since 1418.3 > 1401.6).

**Result: at phone size the deviation does not read as a defect.** Four pixels at the shoulder is the
width of the outline; the shoulder line looks normal in the full-body panel and the gap only becomes
legible in the shoulder panel. So the row's state stands as ACCEPTED-NOT-PASSING: outside its
judgement gate, 0.26 of a population SD, and not visible at the size the body is actually seen.

What this test does not answer, and cannot: whether this shoulder differs in shape from the reference.
The reference is a table of measurements - ANSUR II is 4,082 bodies measured with tape, caliper and
anthropometer - so there is no reference mesh to render against, and that question is out of scope by
construction rather than pending an asset.

## The dark patches in that render were my shading, not the body

The acromion render showed dark irregular faceted patches across the chest, abdomen, flanks and thighs.
They are not a defect in the body, and this section is the evidence, because "the render looked blotchy"
is exactly the kind of observation that gets written into a record as a body finding.

**Not materials, not vertex colours.** The tagged GLB carries 0 materials, 0 images, 0 textures, and no
`COLOR_0` attribute on any primitive. There is nothing for a patch to be.

**Not flipped normals.** Two independent checks on the welded surface (13,750 vertices, 27,484
triangles):

    signed volume by the divergence theorem        +0.061121 m3   (61.1 litres, outward winding)
    edges traversed twice in the same direction   0 edges, 0 traversals
    edges with a partner in the opposite direction 82,452 of 82,452

A closed surface where every edge is walked once in each direction by its two faces is consistently
oriented. There is no inward-facing face to shade dark.

**It was flat shading.** The renderer was computing one normal per triangle. On a 27,484-triangle body
under a single light, facets that face away from the light land at the ambient floor, and at 320 px that
reads as blotches. Rendering the same view with the file's own vertex normals
(`docs/rebuild/renders/shading_compare_320.png`, smooth / flat two-sided / flat one-sided side by side)
removes every patch: the left panel is the file's normals and it is clean, the middle and right are flat
face normals and they reproduce the blotches exactly.

The renderer now shades from the GLB's `NORMAL` attribute, two-sided, with a 0.30 ambient floor, and it
prints its scale derivation so the next render cannot get px/mm wrong silently:

    full-body panel: 320 px across the body's 1120 mm arm span -> 0.2857 px/mm;
                     the figure is 490 px tall for 1716 mm; gap 16.7 mm = 4.8 px
    shoulder panel:  320 px across 660 mm -> 0.4848 px/mm; gap 16.7 mm = 8.1 px

What is real, and stays in the record: the mesh is 27,484 triangles for a whole body with a median edge
of 6.5 mm, so it is faceted, and its own normals are what hide that at phone size. A renderer that
shades per facet will make this body look blotchy every time, and the next person to see that should
check the shading before the mesh - which is the same lesson as the edit that reports success and
changes nothing, one layer out again.

## Gate: this body is faceted, and its normals are what hide it

**This body is 27,484 triangles with a 6.5 mm median edge, so it is faceted, and its own smooth normals
are the only thing hiding that at phone size. Any renderer that shades per facet will make it look
blotchy, and the next person to see blotches should check the shading before the mesh.** That is the
third time tonight a renderer has been mistaken for a body, and it is a gate rather than a note: a
render is not evidence about a surface until the shading path is known.

### What the normals actually are, measured

The asset's smoothness is a property of its normal attribute, not of its geometry, so it is worth
recording precisely - and precisely is not "smooth everywhere", which is what I would have written
before checking:

    normal lengths            all exactly 1.0000
    hard edges inside a group 935 of 43,049, and they are where the features are:
        head      495 (y 1497-1628: eyes, lips, brows, ears)
        feet      302 (y 4-35: toes)
        hands     112 (y 928-1047: fingers)
        arms       14, shanks 10, thighs 2
        torso 0, neck 0, pelvis 0, forearms 0, shoulders 0
    split copies at seams    1,856 duplicate vertices at 13,750 unique positions
    seam normal disagreement 1,191 pairs disagree by more than 5 deg, worst 136.7 deg
    edge normal jump across the welded surface: median 13.9 deg, p99 57.7, max 115.7

So: the large surfaces - torso, neck, pelvis, forearms, shoulders - carry **no** hard edges at all, and
the hard edges that exist are on eyes, lips, brows, fingers and toes, where a hard edge is a feature and
not a defect. But the 18-group export splits the surface into region nodes and those splits are not
normal-continuous: 1,191 pairs of duplicated vertices disagree, some by 136 degrees. The shading is
therefore smooth across the body and discontinuous at the group seams.

### What the export must therefore preserve

The NORMAL attribute is load-bearing, exactly as it arrives. An exporter that recomputes normals per
face, or that re-welds and re-splits vertices without carrying the original normals across, will change
the shading: the large surfaces go faceted and the group seams change their crease. The member then
looks blotchy in the app and nobody knows why, because the geometry is byte-identical.

Two concrete requirements to carry into any re-export:

1. preserve the `NORMAL` attribute as stored; never recompute it from face winding;
2. preserve the vertex split pattern - 15,606 vertices in 18 groups, 13,750 unique positions - so the
   seams keep the normals they were given rather than being re-welded into one smooth value.

A check that costs one command: recompute this document's numbers on the exported file. If the hard-edge
count inside a group moves off 935, or the seam disagreement pairs move off 1,191, the normals were
recomputed or the splits were lost, whatever the geometry says.

## The ruler is density-dependent, and here is the smallest demonstration of it

Every number in this document was measured on a file with a particular vertex density, and until now
the rows did not say so. Tonight one arm produced six numbers across three meshes, and we now know a
fourth variable was moving underneath all of them: how many vertices the surface happened to carry.

I checked it on this branch's own file and this branch's own tool, with the smallest experiment that
could show it. Take `anny_body_v3_tagged.glb`, subdivide only the torso - every triangle into four by
its midpoints, no vertex moved, no shape changed - and re-run the same tool:

    control   (unchanged file, round-tripped through the probe's writer)
              torso 1,147 verts   15,606 total   27,484 tris   table identical to the committed run
    probe     (torso subdivided)
              torso 5,912 verts   19,950 total   35,821 tris   table identical EXCEPT:
              omphalion  1025.6 -> 1013.4 mm     (-12.2 mm on an unchanged surface)

One row moved, by 12.2 mm, on a body that did not change. That is the whole defect in one line, and it
is why the control matters: the writer round-trips faithfully, so the difference is the density and not
the file format.

The cause is that landmarks are picked as **extrema over a vertex set**. An extremum over vertices is a
function of the file; adding a vertex inside the same surface changes which vertex wins. `omphalion` is
a midline band extremum, so it is exposed; a rule anchored to a joint or to a defined plane is not.

### Two things that follow, both now policy

1. **A row carries the vertex density it was measured at**, beside the mesh hash, the endpoints and the
   definition. A row without its density cannot be compared with another row, which is exactly how six
   numbers for one arm were collected without anyone noticing the surface underneath them changing.
2. **A definition must be a property of the body, not of the file.** A landmark picked as an extremum
   over a vertex set is a function of the file; a landmark picked as the intersection of a defined plane
   or ray with the surface is a function of the body. The landmark search is being rewritten to the
   second form, and that is the same principle as the arm bands: the band must be pinned to the joint's
   height, not to whatever the surface does.

`tools/rebuild/density_probe.py` is the experiment: `python3 tools/rebuild/density_probe.py in.glb
out.glb torso` subdivides the named groups and writes a GLB the ruler can read. Both runs are committed
verbatim beside this document (`density-probe-control.txt`, `density-probe-torso-subdivided.txt`).

### The body changed while this was being written

The trunk has been subdivided for real - torso 1,147 to 4,823 vertices, 7.7 to 25.9 per cent of the
body, 14,930 to 18,642 vertices, 27,484 to 34,591 triangles, head untouched - and the seam disagreement
this document measured at 1,191 pairs is reported as **0 out of 2,440 duplicate pairs** on the new file.
That closes the open question I raised about whether those seams were intended: they were not, and the
re-export fixed them. I have not measured the new file because it is not on this branch; the numbers
above are as reported, and the G12 result (0.0001 mm rest residual, 0 unused vertices, 104 joints) is
theirs to stand behind until I can re-run it here.

Two rulings that follow, recorded as policy: the G9 target becomes torso at least a quarter of the body
**and** at least equal to the head (twice the head would have taken the body to 23,200 vertices, and the
multiplier was a leftover from a body whose head was 30 per cent), and the triangle budget ceiling moves
to 40,000, because 34,591 is light and the number that matters for performance is the swap candidate at
207,020.
