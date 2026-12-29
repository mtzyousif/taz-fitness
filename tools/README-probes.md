# Probes and the render harness

Each file answers one question. They are instruments, not fixes; none of them changes the app.

| file | the question it answers |
| --- | --- |
| `probe-islands.mjs` | how many disconnected islands is the body, and what is each one (size, bbox, dominant bones) |
| `probe-bridge-topology.mjs` | are the free edges in index space real holes or duplicated seams, and where do the islands' borders sit |
| `probe-arm-border.mjs` | does every vertex on the arm island's border have a position twin, and every border edge a partner triangle |
| `probe-arm-border-rows.mjs` | the same, per vertex, sorted by height, so the shoulder half and the slit half can be told apart |
| `probe-seam-weights.mjs` | do the two sides of the shoulder seam carry the same skin weights |
| `probe-seam-pairs.mjs` | the same for both shoulders, per pair, with the bones each side is weighted to |
| `probe-fin-or-crease.mjs` | the crease angle across the seam, the standoff profile walking inward, and whether the arm sheet doubles back |
| `probe-shoulder-slice.mjs <y> <side>` | a horizontal cut through the body drawn as an SVG, arm island in orange, everything else in blue - the picture that shows a void where a void exists |
| `roundtrip-body.mjs` | can the body be regenerated and still render identically (it can: 0.038 pixels differ) |
| `push-arm-wall.mjs` | move the arm island's inner wall into the torso below the weld, with a falloff that leaves the deltoid cap alone |
| `translate-island.mjs` | move one island far away, so a render says whether a surface belongs to it |
| `render/shot.mjs` | render one frame at a fixed width, with `--pin` and `--body`, headless, no Next build |

The harness needs esbuild, which is not a dependency of this repo: `npm i esbuild` in a scratch
directory and run it from there. See `docs/handover-shoulder-bridge.md` for the command line, the
pin's real behaviour, and the device-scale trap.
