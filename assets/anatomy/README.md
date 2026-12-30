# Anatomy build inputs

`body.rig.glb` here is muscle.fyi's rigged model (CC BY-SA 4.0, see `NOTICE` and
`public/anatomy/LICENSE-model.md`). It is **a build input, never shipped**: nothing in `public/`
references it, `.dockerignore` keeps it out of the image build context, and the export in `out/`
cannot contain it.

## Why it is here and not in `public/anatomy/`

`public/anatomy/body.fitted.glb` is the body the app renders: one mesh, 252 nodes, the skin only.
It carries no muscles. Two build steps need the muscles, and both read this file:

| Step | Reads it for |
| --- | --- |
| `tools/bake-shell-muscles.mjs` | the 191 skinned muscle meshes, to bake `public/anatomy/shell-muscles.bin` |
| `tools/build-anatomy-rig.mjs` | the glTF node list, to name the meshes the manifest leaves out, giving `lib/taz/anatomy-rig-index.json` |

`tools/probe-hand-pose.mjs` and the root scratch scripts `cover.mjs`, `measure.mjs` and
`probe40.mjs` read it too.

It was deleted from `public/anatomy/` in 1427a70 ("12.9 MB nothing reads"). Something did read it:
both generators, which is why the mask and the rig index could not be regenerated afterwards. The
file is 12.9 MB of anatomy no browser ever needs, so it stays out of `public/`; it is not optional,
so it stays in the repository.

## Regenerating

```sh
node tools/bake-shell-muscles.mjs   # -> public/anatomy/shell-muscles.bin + shell-layers.json
npm run build:anatomy               # -> lib/taz/anatomy-rig-index.json
```

Against the body this repository ships, both commands reproduce the committed outputs byte for
byte. If they do not, the body or the rig moved, and the viewer's mask check will throw at load
(`components/taz/anatomy-viewer.tsx`, which compares the shell's vertex count with the mask size).
