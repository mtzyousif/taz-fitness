# Body v2: rebuild the anatomy, preserve the rig

Branch `rebuild/body-v2`. Nothing here touches `fix/body-proportions-corrections`, `release/1.0.4` or
`main`.

## The decision this plan implements

The current body is a kitbash of about 40 butted section pieces, with the arm and torso as separate open
shells 8.8 to 24.5 mm apart. The armpit sheet cannot be fixed by weights, and stitching the existing loops
is not authorised before the freeze. Both workshop models converged: **rebuild the anatomy, preserve the
rig, and do not swap it in before 31 December.**

So the build starts now, in parallel, and the swap waits until it is certified. What ships on 31 December
is the corrected body at `32e2d6f` plus the grip sign fix. The rebuild is not deferred; the swap is.

## The mechanism: two correspondences, not one

**Animation correspondence is preserved by preserving the skeleton.** Clips animate nodes, not old
topology. Keep 250 bones, 252 nodes, node names, hierarchy, track identifiers, the inverse bind matrices
and the clips themselves. The new surface is built against the existing rest pose and skinned to that rig.
Do not touch the rig: the rig is the contract.

**Muscle correspondence must NOT preserve vertex indices.** Register the old surface to the new one by
anatomical landmarks, project each old vertex onto the new surface, record the destination triangle and its
barycentric coordinates, and transfer the layer assignments through those coordinates. That keeps 191
muscle identities, 442 muscle nodes and 22 layers without needing the same vertices to exist.

**Counts do not preserve correspondence.** 12,010 vertices and 21,160 triangles can be matched, but the
index buffer has to be free to change or the armpit cannot be closed. Treat a count match as a target for
comparison, not as the preservation mechanism.

## The skeleton contract, in full

A rebuild must preserve, exactly:

- 250 joints, 252 nodes, node names, node hierarchy, track identifiers.
- The inverse bind matrices, and the fact that **all 250 joints share one bind matrix at rest** (measured
  on the current file: max deviation 7.6e-07). Print the common matrix B and the mesh node's world matrix
  in the build log and keep both. If rest and bind stopped coinciding the body would be deformed before any
  clip plays, and bones a clip does not key would hold that distortion.
- The bone names and hierarchy are also what the **shorts garment pipeline** depends on: the shorts are not
  in `body.fitted.glb`, they are lifted out of `body.rig.glb` (741 meshes, 432,141 vertices, 7 materials)
  and rebuilt at load against the fitted body's bones. A renamed or reordered skeleton breaks the shorts
  silently, and the failure looks like a rendering bug rather than a rig one.

## Open questions that must be answered before geometry is designed

1. **What paints the muscles is unknown.** `body.fitted.glb` has 1 mesh and 0 materials, and replacing
   `body.rig.glb` with a broken file produced a byte-identical frame, so the assumption that node names
   carry the highlighting is withdrawn. The answer decides the build: if painting is a **per-vertex table**
   or vertex colours, that table is the main artefact to transfer and the geometry is secondary. Do not
   design the transfer until the answer is in.
2. **Do the shorts actually come from `body.rig.glb`?** Breaking that file produced a byte-identical frame,
   which means either the view hides them, a substitute still supplied them, or the garment load fails
   silently. At 12.9 MB it is the largest asset in the build, and a silent failure that produces a
   plausible picture is exactly the class of thing that has cost us time today.

## Acceptance proofs

A v2 body is certified only when all of these hold, and each is printed, not asserted:

1. **Clips:** all 173 authored clips load with no missing tracks, and every animated node resolves by name.
2. **Muscles:** every muscle identity resolves and every layer resolves - 191 muscles, 442 muscle nodes,
   344 layered, 98 unlayered, 22 layers. No layer disappears because its old indices no longer exist.
3. **Correspondence:** every old-to-new correspondence falls inside its intended anatomical region, checked
   region by region (head, neck, chest, abdomen, pelvis, arms, hands, legs, feet), not only in aggregate.
4. **Bind:** the common matrix B and the mesh node's world matrix are printed and unchanged from the
   reference, and every joint's distance to the skinned surface is checked.
5. **Garment:** clearance between body and shorts is checked across the 55 shipped clips, because a new hip
   or thigh surface can poke through them.
6. **Measurement:** every binding row in `docs/body-construction-spec.md` inside tolerance, measured by
   `tools/rebuild/measure_v2.py`.
7. **Construction:** one continuous outer skin surface through the shoulder and axilla, with the axilla a
   shallow concavity rather than a flat bridge; boundary loops and coincident pairs at zero for the regions
   meant to be continuous.
8. **Deformation:** the six loaded frames - lateral raise, jumping-jack, shoulder press, back squat, lat
   pulldown, russian twist - with no crease, pinch, candy-wrapper twist or collapse.

## Per-defect handling agreed with the workshop

| Defect | What the rebuild does |
|---|---|
| Arm and torso are separate open shells | Keep the skeleton, rebuild the surface as one continuous skin, reweight. The new axillary fold is checked across the 55 shipped clips. |
| 44 open boundary loops | Close only the loops that are visible; leave the rest. |
| 1524 coincident seam pairs | Nothing needed; leave them. They are UV and normal splits within one surface. |
| Fragmented skeleton (cervical and rib chains on the Armature root, `RightLeg` a leaf, `RightLeg`/`Knee.r` split) | Reparent and re-express every clip track, proven by matching world matrices. Not before the freeze; it is a separate change with its own certification. |
| Mirrored digit labels and bone names | Map them in code; do not rename, and only where something visibly goes wrong. |

## Stages

- **S1 - harness and plan (done tonight).** Branch, this plan, and `tools/rebuild/measure_v2.py` pointed at
  `public/anatomy/body.v2.glb`, which does not exist yet. The harness runs against the current body and
  passes all ten binding rows, so the instrument is proven before there is anything to measure.
- **S2 - painting answer in hand.** Resolve the two open questions above. No geometry until then.
- **S3 - surface built to the spec.** One continuous skin, correct axilla, built against the existing rest
  pose, skinned to the existing rig, measured against every binding row as it is built rather than after.
- **S4 - correspondence transfer.** Registration, per-vertex projection, layer transfer, region checks.
- **S5 - certification.** The eight proofs above, plus front and side orthographic renders at
  1 px = 1.79 mm with the floor at y=0 against the shipped body at the same framing.
- **S6 - swap.** Only after S5 passes and only after the submission is in.

## What not to do

- Do not change `fix/body-proportions-corrections`, `release/1.0.4` or `main`.
- Do not stitch the existing loops. A new surface, not a repair.
- Do not preserve vertex indices for the muscle layers; transfer by registration.
- Do not match vertex counts as a substitute for correspondence.
- Do not touch the rig, the clips or the inverse bind matrices in the same change as the surface.
