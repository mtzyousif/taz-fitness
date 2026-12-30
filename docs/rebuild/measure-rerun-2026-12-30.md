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
