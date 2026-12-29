# MeshGrip (vendored)

Upstream: https://github.com/khelevaster-ship-it/MeshGrip - MIT, see LICENSE.
Vendored unmodified; do not edit these files, patch a wrapper instead.

## What it does

Takes a body's skeleton, a prop's triangles, and a grip recipe, and returns a
closed hand: per-joint local quaternions plus a fit report (which fingers
touched, the perpendicular gap at each, the deepest penetration, and how each
joint stopped - `touch` on the prop, `limit` at its joint limit, or empty).

## What we call

    const H = require('.../hand_core.js');
    const P = require('.../pose_core.js');
    const T = require('.../grip_table.js');
    const rules = require('.../skeleton_rules.json');

    const body = H.readBody(glbBytes, rules);       // refuses non-game skeletons by name
    const pose = P.poseHand(body, 'r', 'wrap', T, null, { prop: { tris } });

`pose.turns` is a Map of joint index to local rotation matrix; `pose.fit` and
`pose.stops` are the report. `wrap` is the cup seat: it closes the four fingers
round a bell and seats from the cup, and it is the recipe a goblet uses.

## The name mapping we need

MeshGrip expects the game skeleton's names. Our rig is the same structure under
different names, so we hand it a renamed copy (`hmr.game.glb`), never the body
we ship:

    root -> Root        upper_arm -> upperarm     forearm -> lowerarm
    shin -> calf        toes -> ball              little_* -> pinky_*

Fifteen node names in total, names only; no other byte changes.

## Known open item

The thumb does not yet oppose: on a goblet bell it closes to its joint limit
(`stops.thumb = ["limit","limit"]`) instead of coming round the far side and
stopping on contact. A limit is not a pass, even when the frame looks right.
