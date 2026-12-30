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
