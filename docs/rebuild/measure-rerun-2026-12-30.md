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
