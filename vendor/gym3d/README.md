# GYM3D, vendored

Upstream: https://github.com/devteamdrew/gym3d at commit d846553 ("Add the warehouse gym, a gym
builder with agent skills, and two new pieces").
Licence: MIT, Copyright (c) 2026 devteamdrew. The full text is in `LICENSE`, and it travels with
every exported file: `public/equipment/LICENSE-gym3d.md`.

## What is here, and what is not

Only the source files the app's equipment set needs, copied byte-identical to upstream: the pieces
listed in `lib/taz/equipment-set.js` plus everything they import (the shared geometry builders,
the finish system, the materials, the shader includes). 82 files, about 1.1 MB. The other ~55
pieces, the warehouse scene, the demo pages and the build tooling are not vendored.

Nothing here runs in the browser. `tools/build-equipment.mjs` imports these modules in Node,
repaints and simplifies each piece, and writes `public/equipment/<id>.glb`; the app only ever
loads those GLBs. So the vendored source is a build input, and the shipped artefact is a mesh.

## Editing it

Don't. If a piece needs a change, change it upstream or change it in our exporter - a local edit
to a vendored file makes the next upstream diff unreadable, and the licence notice is easier to
keep honest when the copy is exactly what we were given.
