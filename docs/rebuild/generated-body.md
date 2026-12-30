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
