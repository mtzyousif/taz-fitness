# The crease procedure

Written 30 December 2026, from the fingers block of the hand member. This is the method that took the
palmar fold from "must invert" to "folds", measured on a real mesh at the specification's range of
motion. Apply it to any hand that has to close on a bar, generated or built.

## 1. The rule, in one line

Put each phalanx's flexion axis **0.7 r palmar of the centre line**, where r is the local radius of the
finger at that joint. Not at the centre, and not at the surface.

## 2. Why, in arithmetic

A joint rotating by theta asks its inner surface to shorten by `r_inner × theta`, and its outer surface
to lengthen by `r_outer × theta`. Both have to be absorbed inside the band the skinning blend covers.

With the axis on the centre line: r_inner = r_outer = 9 mm on a proximal phalanx, and a 90 degree bend
is 1.571 rad, so the palmar surface must lose **14.9 mm** of length. The blend band is 12 mm wide, so it
would have to lose more than its own length. It cannot: the surface inverts, the faces fold through
themselves, and the render shows the crease as a bow-tie.

With the axis 0.7 r palmar: r_inner = 0.3 r = 2.7 mm, so the palmar surface must lose **4.2 mm** inside
the same 12 mm band. That is a fold, not an inversion.

Measured on the same mesh, same pose, only the axis moved:

| axis | min edge strain | true inversions |
|---|---:|---:|
| centre line | 0.063 | 134 of 1,888 |
| 0.45 r palmar | 0.129 | 638 naive / not re-measured true |
| 0.70 r palmar | 0.488 | **0 of 1,888** |

The sweep was monotonic: every step palmar improved the palmar side.

## 3. The cost, stated plainly

The axis moving palmar lengthens the dorsal side's lever: r_outer becomes 1.7 r, so the dorsal surface
must gain 24 mm over the band instead of 14.1. Measured at full range: **153 edges of 2,534 (3 mm or
longer) stretch past 1.8x**, where the palmar side has only 2 compressed below half length.

So the fold is solved on the palmar side and the problem moves to the back of the finger. The next
person's job is the dorsal side: a wider blend band there, or a corrective. **Do not smooth the crease
to fix the stretch** - smoothing a fold that has 4.2 mm of arc to absorb only moves it somewhere the
band is narrower.

## 4. The frame has to be smooth before any of this works

A ring that takes its frame from its own segment's direction jumps at every joint, and the surface steps
there. That is not a shaping fault and no amount of radius tuning fixes it. Two things:

- the ring frame comes from a **blended direction field** across each joint (smoothstep over about 6 mm
  either side), not from the segment the station happens to fall in;
- the centre line is **integrated from that field**, not walked along a polyline with a kink at each
  joint.

With that in place, resting flexion, a knuckle bulge and a crease can all be added without stepping. My
first attempt at all three, on an unsmoothed frame, produced a stepped surface that read as stacked
washers; the same parameters on the smoothed frame produced none.

## 5. Measure it this way

- **Count edges, not the minimum.** One edge can always be an outlier. Report the count of edges 3 mm or
  longer that compress below half length, and the count that stretch past 1.8x, with the band stated.
- **Count true inversions.** A face is inverted when its posed normal disagrees with its rest normal
  *rotated by the expected bone rotation*. Comparing the posed normal with the raw rest normal counts
  every face that rotated past 90 degrees, which on a finger curling 235 degrees cumulative is a third
  of the mesh and means nothing. That mistake cost a night and two agents quoted the wrong number at
  each other.
- Pose through the hierarchy. A pose that rotates each phalanx about its own joint without compounding
  down the chain tests a zigzag no hand can make.

## 6. The numbers to reproduce

At MCP 80, PIP 90, DIP 65 (AAOS, via the specification), thumb MCP 50 and IP 80, on a hand of 187.8 mm
hand length, 112.7 mm palm, 84.9 mm breadth:

- true inversions: **0 of 1,888**
- edges of 3 mm or longer compressed below half length: **2 of 2,534**, worst 0.488 from a 3.00 mm edge
- edges stretched past 1.8x: **153**
- rest residual (skinned minus raw at rest): **0.000 mm** at every percentile
- bind error |G_bind x IBM - I|: **3e-08**

A generated body that does not reach these numbers at the same range has not had the method applied to
it, whatever its rest pose looks like. The rest pose is not the test.
