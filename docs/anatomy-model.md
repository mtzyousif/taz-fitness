# The 3D anatomy figure

The exercise viewer draws the body twice. The submitted 22-layer SVG figure
(`lib/taz/anatomy-figure.ts`, `components/taz/body-figure.tsx`) is still there and is still
what a browser without WebGL, or a model that fails to load, shows. The rigged 3D model from
[muscle.fyi](https://muscle.fyi) is what draws when the browser can render it.

Both are told the same thing: which of the app's 22 muscle layers a movement works, and how
hard. Nothing about the exercise data changed to make room for 3D.

## Licence

The model, the clip files and the manifest are CC BY-SA 4.0, published by muscle.fyi, derived
from Z-Anatomy (CC BY-SA 4.0) which is derived from BodyParts3D (CC BY-SA 2.1 JP).

The upstream notice is copied verbatim to `public/anatomy/LICENSE-model.md`, and the app credits
all three on `/anatomy/`, in the exercise viewer, and in `NOTICE` section 3. Those places also
state what we changed, which the licence requires:

- The manifest and the clip files are unmodified. `body.rig.glb` is not: we added a shorts
  garment to it, and the next section says exactly what that added and what it left alone.
- `body.fitted.glb`, the body actually on screen, is our own mesh: the Blender Studio Human Base
  Meshes v1.4.1 body (CC0) wrapped onto muscle.fyi's surface and skinned to the same 250-joint
  rig. Its shape derives from their CC BY-SA 4.0 surface, so it is an adaptation released under
  the same licence. One mesh, 12,010 vertices, 21,160 triangles, no garment; the shorts are
  borrowed from `body.rig.glb` at runtime.
- We map the model's named meshes onto the app's 22 layers, highlight by swapping materials,
  draw the equipment as primitives from the manifest's prop spec, and ship 55 of the 173 clips.
- Those changes are released under CC BY-SA 4.0.

## What ships

| Path | What it is |
| --- | --- |
| `assets/anatomy/body.rig.glb` | the rigged model: 740 meshes, 991 nodes, one skin of 250 joints, ~2.6 M triangles, meshopt-compressed. muscle.fyi's file, plus our shorts garment |
| `public/anatomy/body.fitted.glb` | the body on screen: our mesh, CC0 Blender Studio base body wrapped onto muscle.fyi's surface, skinned to the same rig; CC BY-SA 4.0 adaptation. One mesh, 12,010 vertices, 21,160 triangles, no garment |
| `public/anatomy/manifest.json` | muscle.fyi's manifest, verbatim: every node's muscle id, side and tissue layer, every clip's duration, phases and props |
| `public/anatomy/clips/*.glb` | one animation per movement, ~40-80 KB each, tracks named for the rig's bones |
| `public/anatomy/LICENSE-model.md` | the upstream licence and provenance notice |

The model is 7.2 MB and the clips are about 3 MB in total. Both are static files under `public/`,
so they are served as they are and never enter the JS bundle.

## The shorts garment

The model file is muscle.fyi's with one addition of ours: a shorts garment, so the figure on
screen is clothed rather than a bare anatomical body. It is one extra mesh node, `shorts`, with
its own material (`shorts`), skinned to the model's existing 250-joint skin. Everything else in
the file is byte-identical to what muscle.fyi published - all 739 original meshes, the skin, the
materials and the compressed binary payload - and the new node was appended to the end.

muscle.fyi's manifest is untouched, so the garment is not in the muscle list. Two places keep it
that way:

- `tools/build-anatomy-rig.mjs` reads the model's own glTF JSON chunk, lists every mesh the
  manifest does not describe under `garments` in the index, and fails the build if such a node
  is also in the muscle list. The garment cannot reach the muscle index, so no layer lookup can
  ever return it.
- `components/taz/anatomy-viewer.tsx` treats a node whose glTF extras say `kind: "garment"` as
  scenery: it stays visible and keeps the material the file gives it, so a highlight running
  over the figure cannot turn it red or amber, and the skeleton toggle cannot hide it.

Known defect in the asset, not in the app: the garment is a single mesh whose hem is not held
clear of the body, and at the bottom of the squat it shows through the glute and hamstring
meshes. Fixing that means fixing the asset.

## The index

`lib/taz/anatomy-rig-index.json` is generated, not hand-written:

```
npm run build:anatomy      # node tools/build-anatomy-rig.mjs
```

It joins three inputs: `public/anatomy/manifest.json` (the model's own vocabulary),
`lib/taz/anatomy-layer-map.json` (the authored join from muscle id to app layer, with `null` for
muscles this figure has no shape for), and the clip metadata. It writes a flat
`node name -> layer` table plus each clip's duration, phases and props.

The build fails loudly if the manifest names a muscle the map has never seen, so a model update
cannot silently lose a mapping. Current coverage: 442 muscle meshes over 191 muscles, 344 mapped
to the app's 22 layers, 98 left neutral on purpose (face, foot, pelvic floor, deep posterior
thorax). A muscle with no layer stays neutral: a wrong highlight is worse than none, which is the
same rule `lib/taz/muscles.ts` already follows for the SVG.

## The clips

Each clip is its own glTF with one animation whose tracks are named for the rig's bones
(`C1.quaternion`, `LeftUpLeg.quaternion`, ...). `THREE.AnimationMixer` binds them by name against
the loaded rig, so the clip file itself carries no meshes. Every bone a clip targets exists in the
rig; that was checked before the table was written.

`lib/taz/anatomy-rig.ts` holds `CLIP_FOR_EXERCISE`, the table from an app exercise id to a clip
slug. Where the app has the same movement the slug is the exercise's own English name; where the
app has a variant the library does not film (a decline push-up, a band bench press), the nearest
clip is named and marked `approximate`, and the viewer labels it. Movements with no honest match
(burpee, mountain climber, running, the day plans) have no entry and play nothing.

To add a movement: copy `https://muscle.fyi/model/clips/<slug>.glb` into `public/anatomy/clips/`
and add the slug to the table. To ship every clip, copy all 173 - nothing else changes.

## Equipment

Each clip's props are described in the manifest, in metres, in the rig's own space: a bar 2.0 m
long between `LeftHand` and `RightHand`, a dumbbell 0.32 m in each hand, a bench slab, a box, a
cable from its pulley, a band. Props anchored to a joint follow the animation, because their
anchors are read from the bones' world positions after the mixer updates each frame; props given
fixed coordinates are placed once.

three rewrites node names when it loads a glTF: spaces become `_`, and `[ ] . : /` are dropped.
`Macropal bone-2nd finger.l`-style names are sanitised the same way before lookup.

## Camera

Three presets, because one view cannot show the whole figure: `front` (the chest, the quads, the
front deltoid), `back` (the lats, the traps, the hamstrings) and `side` (the spine, the hip hinge,
the sagittal path of a lift). Drag to orbit; the presets reset the camera and the orbit target.

## Testing it

`/anatomy/` takes the state from the query string, so a screenshot or a bug report can name an
exact pose:

```
/anatomy/?exercise=barbellsquat&view=back&t=0.4
```

`exercise` is an app exercise id, `view` is `front|back|side`, `t` is seconds into the clip,
`paused=1` holds the first frame. The page sets `document.body.dataset.anatomyClip` and
`dataset.anatomyMode` so a browser test can wait for the model to load rather than guess.
