# The body rebuild: one skeleton, one gate

The figure was rejected on Dec 30 as deformed and unprofessional. The three defects named in the
same breath were all measurable, and this directory is the measurement.

Four members are being built separately - hand and arm, head and neck, midsection, lower body.
Three things make them one body instead of four parts:

1. `skeleton-contract.json` - the joint list every member is built to.
2. `tools/retarget.mjs` - the rules that make the shipped clips drive the rebuilt body.
3. `tools/body-gate.mjs` - the test a member, and then the joined body, has to pass.

## The skeleton contract

250 joints, taken from the rig the 55 clips already animate, frozen with their index, name, parent,
rest position and the member that owns each one. Nothing about it is invented: it is the shipped
`public/anatomy/body.fitted.glb` read back, because the clips bind by bone name and the skin binds
by joint index, and a member that renames or renumbers one joint breaks both.

The rules at the top of the file are the ones the gate enforces. The important ones:

- a joint keeps its index and its name; a member may add none and remove none;
- every vertex is weighted, weights sum to 1.000, at most 4 influences;
- a bone that should move skin moves skin - the share of a region a bone owns is measured;
- the members join on a shared boundary loop, welded by index and with matching weights;
- every joint reaches its range without the surface tearing, folding or collapsing.

Member ownership as it stands: hand 62 joints, midsection 111, lower body 64, head and neck 13.

`joint-rom.json` holds the range each joint is swept through. **It is provisional**: the figures are
the standard clinical ranges (Norkin & Levangie; AAOS), not yet checked against the sources by the
rules-and-measurements lead. When the lead's specification lands, its numbers replace these and the
gate is re-run. Until then the gate is testing against a range that is defensible but unreviewed.

## Retargeting

Every clip binds: 55 of 55, zero bones without a joint in the body, 132 bones animated across the
set. Two things still had to be fixed for the clips to drive this body:

- **Chained translations.** 48 of the 55 clips carry an absolute translation for a bone that is
  chained to a parent in our body (`Tibia.l` and `Tibia.r` in 48, `Patella.l.001` in 48,
  `Patella.l` in 31). Read in the parent's space that translation throws the bone out of its
  joint: the shin separates from the knee 3.1 to 7.0 times its rest length. Dropping a translation
  track on a chained bone takes that to 1.00, measured on all 55 clips.
- **Proportions.** The rebuilt body will not be the height of the old one. Absolute bone positions
  from the source rig are scaled to the new stature (`retargetClip(clip, body, { scale })`), which
  is a parameter, not a constant: pass the ratio the specification settles on.

## The gate

```
node tools/body-gate.mjs \
  --body public/anatomy/body.fitted.glb \
  --clips public/anatomy/clips \
  --contract docs/body-rebuild/skeleton-contract.json \
  --rom docs/body-rebuild/joint-rom.json \
  --out /tmp/body-gate.json
```

`--member hand|head-neck|midsection|lower-body` judges one member on its own: only that member's
bones are expected to carry skin, and its open boundary loops are reported as its join edges rather
than as holes. That is how a member is checked before it is joined.

Seven checks, all read from the files themselves, no viewer and no Blender:

| check | what it fails on |
| --- | --- |
| skeleton | a joint missing, renumbered, or moved off its contract position |
| weights | an unweighted vertex, weights that do not sum to 1, a bone that should move skin moving none, the thumb chain owning the arm |
| coverage | skin moved by a bone that is not the nearest one; a bone nearest a region that owns almost none of it |
| seams | an open loop in a joined body, or coincident vertices whose weights disagree - those split open the moment the body is posed |
| range | a joint swept through its published range that tears the surface, folds it, or collapses triangles |
| rig | a clip that changes a bone's length as it plays: the clip and the rig disagree, and no skinning survives it |
| clips | any clip whose surface stretches, folds or collapses as it plays, with the hand measured separately |

Thresholds live in one `LIMIT` object at the top of `tools/body-gate.mjs`: 2.0x stretch on an edge
longer than 3 mm, 1.6x at the 99.9th percentile, more than 0.5% of triangles collapsed, 20 flipped
edges, 5% of the hand's vertices following the thumb chain, and a bone owning less than 30% of the
vertices nearest it.

## What it found in the old body

`reports/body-gate-old-body.txt` is the run. The short of it: **FAIL, five of seven checks.** The
three defects named on Dec 30 are all caught, with numbers:

- **The thumb owned the arm.** 1,853 of the 3,259 hand and arm vertices (57%) follow the thumb
  chain. One vertex at the index fingertip, 4.2 mm from its neighbour, is weighted 1.00 to the
  thumb's distal phalanx; when the clip moves the thumb it lands 94 mm from that neighbour.
- **The forearm skin had left its bones.** `LeftForeArm` and `RightForeArm` are the nearest bones
  to 21 and 26 vertices and move none of them; 57% of all vertices are moved by a bone that is not
  the nearest one; 22 bones are nearest a region and own almost none of it.
- **Every clip that moves the arm tears the hand.** 55 of 55 clips fail, 53 tear the hand, worst
  pull-up at 34x. Sweeping each joint through its published range tears 103 of 174 joints.

And one cause behind a good deal of it that is not the skin's fault: the clips carry absolute
translations for bones our body chains to a parent, which breaks the skeleton itself in 48 of 55
clips before any skin is considered.

## What a member must deliver

A `.glb` skinned to the contract's joints - same names, same indices - with:

- every vertex weighted, and the weights of the loop it will join with matching its neighbour's;
- its own bones owning their own skin, checked with `--member <name>`;
- a render at 320 px and one at close range.

Run the gate on it before handing it over. A member that fails `weights` or `coverage` will fail
again in the joined body, and the join will be blamed for it.
