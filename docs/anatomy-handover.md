# Anatomy and body: handover

State of the body work as of 29 December 2026, on branch `feat/muscle-body-swap`.
Read this before touching anything under `lib/anatomy/` or `tools/harness/`.

## The one-line summary

The body that ships is the old one (`public/anatomy/body.fitted.glb`, 12,010
vertices, 252 nodes, 1.716 m). The new muscle body
(`github.com/robin38n/human-muscle-rig` v1.2.0, CC BY 4.0) does not ship in this
version: it is an anatomy illustration, its head is a smooth white ovoid with the
eyes inside a closed shell, and no palette change makes it a lively athlete. It
becomes the next version, with a head grafted from a CC0 source.

## What is proven

Each of these was measured or looked at in a picture, and the picture and the
number came from the same object in the same run.

**The shipped muscle map is better than anything derived here.**
`shell-muscles.bin` (72,060 B, 12,010 vertices, 6 bytes each: three layer ids
then three weights) is anatomically sound. It beats the bone-derived map at the
shoulder and at the serratus. Its lateral-deltoid cap, anterior-deltoid strip and
posterior triceps patch are three separate, correctly placed regions; a map built
from the skeleton paints the whole upper arm biceps-front, triceps-back and
swallows the cap. **Do not rebuild this map from bones.** Its boundaries come
from muscle identity, and muscle identity is not recoverable from a 252-node
skeleton that gives 31% of the body's vertices to `Head`.

**The bin's format, exactly.** One vertex per 6 bytes. Bytes 0-2 are layer ids,
bytes 3-5 their weights. Id 0 means no layer; ids 1..22 index
`shell-layers.json` `.layers`, which is alphabetical. The weights of a vertex sum
to either 0 or 255; every vertex in the shipped file carries at most one layer,
in the third slot. 4,886 vertices are layered, 7,124 are not (59.3%). Reading the
ids as 0-based looks plausible and produces nonsense.

**The two-belly split on one bone works.** Biceps and triceps share `LeftArm` /
`RightArm`, and splitting by the sign of the vertex's z against the bone's z
gives two bellies that read as two muscles in a three-quarter render. The same
rule splits anterior from posterior deltoid.

**64 vertices on the upper arm carry no layer, deliberately.** 32 per arm,
`|x| 0.297-0.335, y 1.110-1.201, z -0.079-0.004`: a symmetric strip on the outer
edge of the upper arm where biceps, triceps and deltoid meet. It is a
no-man's-land, not a hole. If a thin unlit line ever shows when the arm turns
that edge to camera, the fix is to feather 1-2 vertices into the nearer layer,
not to invent a layer.

**The grip stage is real and tested.** `lib/anatomy/grip-stage.ts` takes a posed
skeleton and a prop and returns a wrist correction plus a finger pose. Goblet
upright: the bell's axis is 0.0 degrees from vertical at stand, descent, bottom
and rise, where before the correction it was 65.7, 89.8, 88.0 and 80.3 degrees.
Fingers 4 and 5 touch, gaps 0.73-0.76 mm, about 0.55 s per solve, holding at 74 mm
and 88.8 mm. tsc clean.

**The thumb does not oppose, and that is a real limit.** `stops.thumb` comes back
`["limit","limit"]` at both diameters and the per-point distances plateau at
0.85 mm, so the closure's contact test never fires for the thumb. MeshGrip is
vendored unmodified; the fix is a patch beside the copy, never an in-place edit.

**Licensing is settled for the new body.** human-muscle-rig is CC BY 4.0:
attribution, a licence link and a statement of change, no share-alike.
`lib/anatomy/attribution.json` holds the credit copied verbatim from the
release's NOTICE, and `tools/copy-attribution.py` regenerates it. Do not graft
`body.fitted.glb`'s head: its shape derives from muscle.fyi's CC BY-SA surface
and would drag the share-alike obligation back in.

## What is a guess

- **The serratus widening.** `lib/anatomy/shell-muscles.serratus-widened.bin`
  takes serratus from 24 to 62 vertices by adding rib-dominant vertices inward
  from the shipped patch, `|x| 0.106-0.150`, never past the shipped outer edge of
  0.161. It looks like a muscle in the render rather than a dot. The cost is
  real: the chest layer loses 23 vertices and obliques 15, because those
  vertices are now serratus. It has not been through the app, only the harness.
- **Every torso boundary in the derived map.** The derived map's torso bands are
  parametric in the body's own space, not anatomical, and the shipped map is
  better. Keep it only as a fallback and as a comparison.
- **The skin shell.** 6 mm offset, 2 smoothing passes, opacity 0.5-0.7, over the
  muscle surface, skipping head, hands and feet: 136,328 triangles, 111,716 after
  the skip. Vertex-clustering decimation barely reduces it, so a real decimator is
  needed before it can ship. Whether the shell reads as skin in the app is
  unverified; it has only been judged in the harness.
- **The CC0 head route.** Blender Studio Human Base Meshes v1.4.1 is CC0 (the
  blender.org demo-files page lists it as "49 MB - CC0", updated 20 January,
  requiring Blender 4.2 LTS). The bundle is one `.blend` of asset-library
  objects, with no armature among the assets and no licence file inside the zip:
  the CC0 claim rests on blender.org's page, not on a file in the download. Its
  heads are unrigged modelling scaffolds, so a graft is a fitting and skinning
  job against the muscle body's head, not a retarget. Nobody has done it.

## What the next version needs

1. A face. The CC0 head above, fitted to the muscle body and skinned to its head
   bone, then posed against the app's camera. Budget a day, not an hour, and prove
   it on one still frame before committing to it.
2. A real decimator for the skin shell, or a shell built at lower resolution
   rather than decimated after the fact.
3. A thumb closure that can oppose. Patch MeshGrip beside the vendored copy,
   documented, and leave the vendored tree byte-identical.
4. A per-vertex muscle map for the new body with the same quality as the shipped
   one. Bones cannot produce it. It needs either muscle-id metadata in the source
   mesh, or a hand pass, or a bake from the illustration's own segmentation.

## Three things to tell whoever picks this up cold

1. **Check the repo before deriving anything.** The per-vertex map, the licence
   text and the skeleton all existed already. Two of them were nearly rebuilt
   from scratch in one morning.
2. **The shipped map wins, and that is the result.** A negative result with the
   losing vertices counted is worth more than a plausible replacement. If you
   find yourself improving the shipped map, you need a picture that shows it
   failing first.
3. **Judge by opening the pixels, never by the numbers.** Every claim above that
   matters was settled by looking at a render, and twice the numbers were
   confidently right about the wrong thing.

## Two palettes, and the 3D one could not show the thing it exists to show

Recorded because a cold pick-up would otherwise re-litigate it from scratch.

The app has two surfaces that draw muscles and for a long time they carried two
different palettes. `app/anatomy-tokens.css` is the single home: `--muscle-primary`
is `--red-600` (#e02318) and `--muscle-secondary` is `--blue-500` (#38a3ff), with a
comment stating the requirement - the pair must separate in lightness as well as
hue so it survives greyscale and red-green deficiency. The 2D figure and its legend
read those tokens directly.

The 3D viewer did not. It built its own highlight materials from a module-scope
literal, `HIGHLIGHT = { primary: "#d9704c", secondary: "#d18b5c" }`, and both of
those are warm clays. On the body the working muscle and the assisting muscle came
out nearly the same colour, so the one thing the highlight exists to show - which
muscle works and which helps - was not legible. Nothing failed: the release gate
`tools/check-anatomy-palette.mjs` only policed colour literals inside
`app/anatomy*.css` and skipped `.tsx` on purpose, and `tools/gate.mjs` has no
palette rule at all. Four comments (in the viewer, the screen, and NOTICE) said
"amber", which the code never used, so the words pointed away from the defect too.

Fixed on branch `fix/3d-viewer-palette`: `HIGHLIGHT` now carries the token values,
and the palette gate grew the half that was missing - it resolves
`--muscle-primary` and `--muscle-secondary` through their aliases and fails if the
viewer's literal differs, verified in both directions. The comments now describe
what the code does. If a future renderer needs the tokens at module scope, the
pattern to copy is that check, not a second hand-copied pair.

## Where the tools are

- `tools/harness/` renders the old body with a chosen map: `oldbody.html?map=bin`
  reads the shipped bin, `?bin=` points at another one, `?show=` picks layers.
  `tools/harness/README.md` lists the parameters per experiment. Serve the folder
  and shoot it with `shot.mjs`.
- `tools/compare-maps.py` diffs the shipped map against the derived one per
  vertex; `tools/unlayered-arm.py` counts the unlayered arm edge;
  `tools/widen-serratus.py` rebuilds the widened bin and validates the whole file.
- The bin is not in this branch. Applying the widened map means copying
  `lib/anatomy/shell-muscles.serratus-widened.bin` over
  `public/anatomy/shell-muscles.bin` in the shipping branch, and only after the
  side-by-side picture has been accepted.
