# Layer coverage, per view

Paths in each layer of `f.svg` (front) and `b.svg` (back). Every one of the app's
22 canonical layers has at least one path somewhere in the pair; none is empty in
both views. A `-` means the artwork has no shape for that layer in that view, and
the layer is left empty on purpose. A wrong highlight is worse than a missing one.

| layer | front | back |
|---|---|---|
| abs | 5 | - |
| adductors | 2 | 1 |
| anterior-deltoid | 3 | - |
| biceps | 5 | - |
| calves | 1 | 5 |
| chest | 3 | - |
| forearms | 8 | 7 |
| glutes | - | 2 |
| hamstrings | - | 7 |
| hip-flexors | 5 | - |
| lats | - | 3 |
| lateral-deltoid | 1 | - |
| lower-back | - | 3 |
| neck | 4 | 4 |
| obliques | 2 | - |
| posterior-deltoid | - | 1 |
| quads | 11 | - |
| rhomboids | - | 3 |
| serratus | 6 | - |
| shins | 10 | - |
| traps | - | 5 |
| triceps | - | 4 |

## Two gaps that are not just "it's on the other side"

- **front triceps**: the artwork's front figure draws no triceps shape at all.
  A triceps exercise must use the back view.
- **front traps**: the two paths that look like the traps on the front figure are
  the clavicle; they are classified as `structure`. The front view has no traps.
- **right pectoral**: the source plate stops its ribcage at the centre line, so the
  front figure has a pectoral on the left only and a hole on the right. The third
  chest path is that pectoral drawn a second time, mirrored about the figure's
  midline (58.35926 in the path's own coordinate space) and placed as a sibling of
  the original, so the chest lights evenly. Measured on the rendered figure at
  900 px: 23292 px left against 23450 px right, with every other layer's count
  unchanged. The mirror is in the adaptation build, not hand-edited into the
  artwork.

## Removed from the source artwork

- `path1304`, `path1304-3`: the skull outline of the original head.
- `path1191`: the back view's ear, a detached lobe left of the head.
- `path1238`: a sliver up the left of the nape that ended in a second ear tab.
  It was sitting inside the neck group, which is why the back neck highlight
  looked wrong.

The face muscles (18 paths front, 3 paths back) are dropped with the head and
replaced by a plain head in its own group, `f-head` / `b-head`.

## Deltoid split

The artwork draws each deltoid as one cap plus a thin band across its top and a
sliver at the front armpit edge. Those are the artwork's own dividing lines, so
the split uses them rather than a cut of our own:

- `lateral-deltoid` = the cap (`path928`), both shoulders.
- `anterior-deltoid` = the top band (`path974`) plus the front edge slivers
  (`path970`, `path978`).

The back view's posterior deltoid is a single cap per side (`path` idx 63) and is
one layer in the app, so it needs no split.
