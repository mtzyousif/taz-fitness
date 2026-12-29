# Hand and grip: construction requirements from two days of measurement

## THE THREE HEADLINE LESSONS, all negative

1. **The grip was never a mesh problem and never a diameter problem.** It was a sign and a placement.
   The palm normal pointed out of the back of the hand instead of into the palm, so the authored pose
   curled both hands backwards; and the bar's axis ran through a landmark 19.1 mm inside the palm, so
   its surface sat 5.1 mm in the flesh. One `negate()` and one offset, and the hands close. Every hour
   spent on solvers, on the thumb's reach, on handle diameters and on mesh-to-bone offsets was spent on
   consequences of those two lines. **Check the sign and the placement before believing any geometry
   problem.**
2. **A check that passes a wrong pose is worse than no check.** "The thumb tip is past the bar's axis"
   passed a thumb standing vertically alongside the bar; the authored angles "passed" while the app drew
   an open hand. A tolerance is only worth having if a wrong result fails it. Prefer a named contact, a
   pixel comparison or the app's own frame over any scalar that can be satisfied by accident.
3. **A function that reports success while doing nothing is worse than one that throws.** The grip
   function returned `true` having moved zero bones, because a guard above it had quietly thrown the
   palm normal away. The frame then looked exactly like the animation clip's own open hand, so a whole
   night went into reading it as a clip problem and then as a pose problem, across four constructions,
   before anyone measured the guard. **Its contract must be: the pose was applied, or it failed
   loudly.** Nothing in between, and no `return true` that means "I tried".

Written 29 December 2026 for whoever builds the next body. Every line here is a result we established
by measurement or by render, written as a requirement for building it correctly rather than as a
correction to the current file. Each entry says what was measured and how, so it can be re-verified
instead of trusted. The traps at the end are the things that cost us the most time; a rebuild that
avoids them is worth more than the current file is.

## 1. What the product actually does (verified in the repo, not assumed)

- **The grip is authored, not solved.** `lib/taz/grip-poses.json` holds one pose per handle diameter and
  `lib/taz/grip-pose.js` applies it after the animation mixer every frame. Its own provenance note says
  the vendored solver "cannot close the index or middle finger on a 28 mm handle even on the body it
  was written for (2 of 5 digits at best over five handle offsets)", and that the file is now the single
  thing that decides where a hand goes. Requirement: **a rebuilt hand must be checked against the
  authored pose, not against a solver.**
- **The bar follows the hands.** `components/taz/anatomy-viewer.tsx` (`buildProp`) lays the bar's axis
  through each hand's `palm_along` anchor. Requirement: **define the palm anchor as a rig landmark with
  a stated meaning, and keep the bar's placement derived from it.**
- **The bar's authored diameter is 28 mm** (`barbell.handleDiameter = 0.028`). The fallback primitive
  mesh must match it; it drew radius 0.0145 (29 mm) until commit 1787502. Requirement: **one constant
  for the handle, referenced by both the data file and the mesh.**

## 2. The palm anchor and the bar's axis (numbers)

- wrist to index knuckle: **84.2 mm**; the crease plateau centroid sits **63.4 mm** along that line.
- `palm_along` is a fixed **55.0 mm** from the wrist, i.e. **8.4 mm proximal of the crease**.
- The anchor sits **19.1 mm behind the palmar surface** at the crease, because it is a landmark inside
  the flesh, not a point on the skin.
- A 14 mm bar whose axis runs through the anchor therefore had its palmar surface **5.1 mm inside the
  palm** in the shipped build. That single fact made every pose look wrong and sent us chasing a solver
  that was never the problem.
- Requirement: **the anchor locates the crease; it does not place the axis.** The axis is one radius
  palmar of the palmar surface at the crease (commit bb06359: 14.0 mm palmar, surface tangent at
  0.0 mm). State the anchor's depth (19.1 mm) as a property of the hand so the offset is derived, not
  guessed.
- Measured after the fix, along the hand: the axis lands **3.2 mm proximal of the crease and 14.0 mm
  palmar of it** - depth right, position within 3 mm.

## 3. The palm's shape, and what a bar can touch

- Palmar depth across the palm's width in the crease band: ulnar end **-23.9 mm**, ulnar-mid -20.9,
  mid-line **-15.0 / -13.8**, radial-mid -18.2, radial end -12.0. The mid-line plateau sits about
  **11 mm behind the eminences**.
- A 14 mm radius tangent to that plateau cuts the eminences by up to **7.5 mm**. Tangent to the
  eminences instead clears the palm but takes the bar **9.4 mm** further from the fingers and the
  proximal-phalanx gaps grow from +3.5..+21.2 mm to +14.9..+35.3 mm.
- Requirement: **decide, when building the palm, whether the eminences are meant to compress under a
  bar.** If they are (which is what a real grip does), the crease tangent is correct and the eminence
  overlap is compression, not penetration. Write that decision down; do not leave it to be re-derived.

## 4. The digits: labels, names and the alias

- **The digit labels are mirrored: label `d` is finger `7-d`.** Settled name-free and rest-pose only:
  label 5 is the index (79.4 mm from the thumb's tip, lateral -56.9 mm), 4 middle, 3 ring, 2 little
  (147.8 mm, lateral +38.9). Nearest-to-thumb order and lateral order are both 5, 4, 3, 2.
- **The bone names are mirrored with them**: the label sitting nearest the thumb's opposite end is
  named "hand-2nd finger". A bone-tip distance assignment gets the right answer for the wrong reason.
- **`body.fitted.glb` has no "Proximal phalanx of hand-3rd finger.l"** - it is `LeftFingerBase`, exactly
  as `grip-pose.js`'s alias comment says.
- Requirement: **name the digits by position from the thumb at build time and write the mapping into the
  file's metadata**; make every lookup throw on a miss and print the requested name, the matched name
  and the joint index. Never return zero or null silently.

## 5. The palm normal, and the direction bug

- `palmNormal` was built as `cross(b - a, c - a)` from the proximal heads of digits 2, 3 and 5, and its
  comment said only "the plane through the three knuckles, which holds for every pose". It names a plane
  and never says **which side is out**. The direction was assumed, and it was wrong.
- The render proves it: with the normal flipped, both hands curl correctly with the thumb opposing for
  the first time; unflipped, they curl backwards. The per-side sign (`side === "l" ? -1 : 1`) is a
  separate error that happened to cancel on one side; swapping it alone made both hands hyperextend.
- Requirement: **one `palmarNormal(side)` used everywhere, built from the wrist and knuckles 2 and 5**
  (three nearly collinear knuckles give an unstable normal even when the sign is right), and its comment
  states the side: this vector points **into** the palm. The proof is behavioural, not arithmetic:
  fingertips move palmward as they flex, and `dot(barCentre - crease, palmar)` comes out **+14 mm**, not
  -14.
- Requirement: **the flexion axis and the bar placement must not share a variable whose sign can be
  wrong in one place and right in the other.**

## 6. What "the grip is right" means (the checks that failed us)

- "Fingertip past the bar's axis" is **not** a sufficient check: a thumb standing vertically alongside
  the bar passes it. The thumb check must be a **named contact** - the distal pad on the index's middle
  phalanx - with the gap in millimetres and pixels (at 380 px, 0.22 px/mm; accept under 3 mm, reject
  past 5).
- Freeing the finger angles fixes penetration by straightening the PIPs and the **wrap pays for it**:
  the angle that reaches the bar and the angle that wraps it are the same joint.
- Requirement: check a grip by **bar-in-fist geometry** - the bar as a cylinder in hand-bone space, no
  triangle inside it, contact at the palm and both pads, and at least 270 degrees of wrap between
  fingers and thumb from opposite sides - and by eye at 380 px, not by a single scalar.

## 7. Traps that cost us time (each with the check that catches it)

1. **A column-major array read as row-major.** `inverseBindMatrices` reshaped (n,4,4) must be
   **transposed**. Read row-major, IBM[0]'s bottom row prints `[0, -1.534, 0.079, 1]`; transposed it
   prints `[0, 0, 0, 1]` and every `jointWorld x IBM` collapses to one matrix. This produced a phantom
   4898 mm offset. Check: print the bottom row, and print `max |M_j - M_0|` over all joints - at rest it
   must be ~0.
2. **Comparing a construction against itself.** Our "the bone normal equals the mesh normal, dot +1.000"
   was circular: both sides were `cross(b-a, c-a)` on the same three knuckles. Check: derive the second
   normal from **vertices only**, and say which vertices.
3. **A tolerance that passes a wrong pose.** See section 6. Check: the render, every time.
4. **Measuring between two things that are both far from the target.** Two days of pad distances were
   measured while the fingers were extended, so the number could never close. Check: before optimising a
   distance, print the position of both ends relative to the thing that matters.
5. **A data file that is invariant to the parameter being varied.** The pad distance was identical at
   28, 27, 26 and 25 mm because the authored angles are the same for every diameter. Check: if a sweep
   produces no change, the parameter is not in the model.
6. **A solver that is not the solver.** Three diagnoses in a row were right in the numbers and wrong on
   screen. Check: the app's own render at 4x, before acting on any number.
7. **A silent no-op.** `applyGripPose` returns `false` without a word when it cannot build its axes, and
   a screenshot cannot tell that from a working grip. Check: the same frame with the feature on and off,
   and a pixel difference; the difference must be where the feature acts.

## 8. The mesh-to-bone angle: settled, and it is NOT 80 degrees

- **What this settles and what it does not.** It settles that the skin is not rolled 80 degrees from
  its bones in a file where the two are in one space. It does **not** settle the app's own file: the
  measurement below is on `body.step5.glb`, **my own export**, so its vertex space is one I control, and
  `body.fitted.glb` may carry a mesh-node transform that three.js applies and a naive reader does not.
  Do not quote 14.7 degrees as a property of the shipped file until the mesh node's matrix is checked.
- Measured on **body.step5.glb**, where the skin actually sits on the bones (nearest vertex to the wrist
  **7.5 mm**, knuckles **17.9 mm** from the palm's surface): the bone normal (wrist + knuckles 2 and 5)
  against the palm's own vertex plane by PCA is **14.7 degrees, both hands, identical**. A palm is not a
  perfect plane and the thenar pulls the fit, so a small angle is expected; 80 is not.
- The 73.3 and 81.8 degree readings came from **body.fitted.glb**, where the same 12010 vertices and the
  same LeftHand position (0.262, 0.863, 0.015) leave the **nearest vertex 93.8 mm** from the wrist. That
  mesh is not on those bones in a plain reader: either the file carries a mesh-node transform that
  three.js applies and a naive reader does not, or the export baked a different space. **Check the mesh
  node's matrix before measuring anything on that file.**
- Consequence for the rebuild decision: **there is no 80 degree mesh-to-bone roll.** The grip does not
  need a geometry fit; it needs the palm normal's side fixed. Do not use the 80 degrees as grounds for
  rebuilding the body.

## 9. Still open

- Which GLB the app's grip actually skins (`anatomy-viewer.tsx:600` loads `body.rig.glb`, 992 nodes and
  741 meshes over the same 250-joint skin; `anatomy-rig.ts` `MODEL_URL` is `body.fitted.glb`). Both share
  the 250-joint skeleton, so the bone work transfers either way; the mesh-space question above is the one
  that has to be answered before any vertex measurement on the app's file.
- The wrist roll in `grip-poses.json` (`bench-press`: `roll: 90`). Not touched, not judged. The bar sits
  3.2 mm proximal of the crease and 14.0 mm palmar of it; whether the remaining "bar above the fist" is a
  rotation or a translation has not been measured.

## 10. A guard is only safe if it is scaled to the thing it guards

Measured on release/1.0.4's `body.fitted.glb` with the branch's own module run in node, no renderer:

- The three-knuckle palm normal is built from knuckles 2, 3 and 5. Those three heads lie almost on a
  straight line: the angle between the 2-to-3 arm and the 2-to-5 arm is **8.94 degrees, sin 0.155**,
  both hands identical. That is the healthy open hand, not a degenerate one.
- A guard written as "degenerate below sin 0.25" therefore fired on the first call for both sides.
  With no previous good normal stored yet, `palmNormal` returned null, `buildAxes` skipped both sides,
  the axis map came back **empty**, `turn()` found no axis for any bone, and **not one bone moved**.
  `buildWristAxes` shares the same normal, so the wrist override died with it.
- The result: grip-on and grip-off frames **byte-identical** (628,021 bytes each, zero differing
  pixels) and `applyGripPose` still returning `true`.
- Requirement: **take the threshold from the construction's own healthy value, not from a general
  instinct about small numbers.** Here the healthy value is sin 0.155; the guard belongs near 0.02,
  where a cross product has actually collapsed and carries no direction.
- Requirement: **an empty result must be loud.** `applyGripPose` now refuses: if the axis map is empty
  it logs `console.error` naming the cause and returns `false`.
- Requirement: **warn after the fallback, not before it.** The bone-miss warning originally fired on
  the third proximal phalanx on every call even though the `LeftFingerBase` alias then resolved it. A
  warning that cries wolf teaches you to ignore the one that matters. It now fires only when both
  routes miss, and as `console.error`, because the production build appears to drop `warn`: the build
  capture showed nothing while node showed two.
- Verified after the fix, same file, same scene: **22 bones move**, `LeftHand` 90, `LeftThumb` 34,
  proximal 30/52, middle 74, no warnings; and the negated normal's per-finger flexion axes are the
  exact mirror of the shipped ones, dot **-1.000000** on all eight fingers.

The fix is branch `fix/grip-axes-gate` at `e2345ed`, unmerged, awaiting review. The branch that
produced the silent frame is `test/grip-signflip` at `d078514`, kept as evidence.
