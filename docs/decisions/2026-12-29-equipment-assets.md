# Equipment assets: GYM3D, separate files, two camera profiles

Date: 29 December 2026. Status: adopted.

## The set

The exercise stage draws its equipment from GYM3D (https://github.com/devteamdrew/gym3d, MIT,
Copyright (c) 2026 devteamdrew), vendored under `vendor/gym3d/` and exported to GLB by
`tools/build-equipment.mjs`. Fifteen pieces: olympic bar, iron plates, dumbbells, two benches, a
mat, a power rack, a cable column and seven selectorised machines.

Five movements still have no piece, because GYM3D has none: hip abduction, hip adduction, seated
calf raise, lateral raise machine, back extension. They keep the props they have until a piece
exists for them.

## Rule 1: one file per piece, never merged into the body

Every piece is its own GLB with its own licence entry and its own sidecar. The body file
(`public/anatomy/body.fitted.glb`) is a licence-encumbered adaptation of muscle.fyi (CC BY-SA 4.0,
see `public/anatomy/LICENSE-model.md`). Merging MIT equipment into it would put two licences in one
binary, where the next person cannot separate them, and would make a piece impossible to replace
without rebuilding the figure.

## Rule 2: no plate numbers, in geometry or on the art

A 45 lb plate is 0.45 m across: 42 px at 1:1 on the app's card, about 30 px foreshortened from the
quarter camera. Two digits on that face land at roughly 14 px tall, which is a smudge, not a
number. GYM3D's plate art does carry "45 LB / 20 KG" on the face and at 269 px those digits are
about 3 px tall, so the card shows a plate and not a number. So no digit is ever modelled, no plate
texture is authored to carry one, and readability at 2.6x is not a reason to build either.

## Rule 3: two camera profiles, chosen by equipment class

Measured on 29 Dec at the app's card size:

- A free weight fits the figure's frame: the figure stays at 236 px of a 269 px stage and a 2.2 m
  bar runs past both edges of the card, which is the shape the reference apps use.
- A machine does not. A leg press is 1.65 x 2.41 m against a 1.75 m figure: framed on the figure,
  only 0.7 m of the machine is inside the card and it reads as two floating bars. Framed on the
  machine, the figure drops to 133 px but the movement is legible.

So the profile is chosen by the piece's class, not per exercise: `free` keeps the figure's size and
lets the prop overflow; `machine` fits the whole machine and lets the figure be smaller. Cropping a
machine to the part an exercise uses was rejected - it is bespoke work per machine and buys nothing
the wider frame does not.

## Rule 4: a cable handle is driven by the hand, a free weight drives the hand

For a free weight the prop is master and the hand follows it: the bar sits where the movement puts
it and the hand closes on it. For a cable machine it is the other way round. The handle hangs from a
cable, the cable is the constraint, and the hand pulls the handle down the cable path - so the
handle is driven by the hand, not mounted at a fixed height on the machine.

Treating a cable handle as a static mount produced a lat pulldown frame where the bar hung above
the figure's hands and the figure held nothing. The machine's own bar is therefore not drawn until
the cable case exists, and the lat pulldown is unwired until then, even though its machine frames
correctly (the whole machine fits with the figure readable inside it).

## Rule 5: triangle budgets are build-time, not runtime

Free weights ship at 6,000 triangles, machines at 22,000, supports at 4,000. A piece that cannot
reach its budget does not ride in the bundle: the power rack (78,213 triangles, 3.8 MB) and the
cable column (51,875, 2.3 MB) are still built and still carry sidecars, but `ship: false` keeps
them out of `public/equipment` until they are wired. `npm run build:equipment -- --all` produces
them. The shipped set is 13 pieces, 7.0 MB. The exporter searches
for the ratio that lands each piece on its budget; where a piece's own topology floors above the
budget it ships at the floor (power rack 78,213, cable column 51,875) and the table in the build
output says so.

At 269 px the difference between 199,212 and 21,978 triangles on a leg press is 1.7% of the card's
pixels differing by more than 8 levels, with a mean difference of 0.6 of 255: invisible.

## Known gap: the leg press clip is not a leg press

The leg-press clip's pose has the hips at 0.42 m with the feet 0.55 m forward and 0.92 m up. A
45-degree leg press is 2.41 m long with its seat pad at 0.36-0.73 m and its sled at the far end, so
seating the figure in the machine leaves its feet nowhere near the footplate. That is clip work -
the pose has to be authored against the machine - and it is not papered over by moving the machine
until the picture looks plausible. The piece is built, sidecarred and unwired.

## Rule 6: the sidecar, not the clip, carries the grip

Each piece publishes `<id>.json` beside its GLB: `grip` with a `radius`, `length` or `height`, and
a `clearance`; `contact.floor`; `mount` for anything that is stood on, sat on or hung from. The
anchor and the axis word (`palm_along` for a handle, `palm_cross` for a bell) belong to the hand,
and come from human-muscle-rig's vocabulary. A machine seat, a footplate or a pulley is a mount and
carries no grip block at all - the build refuses a machine with a grip, because that means someone
stretched an axis word to cover something a hand does not hold.

## Rule 7: a header states what the viewer loaded, not what the change was meant to do

Copied from the browser's request log, not from the source and not from intent. The 8:36 sheet was
headed "hmr.game.glb, muscle body, 119 nodes" while the browser's own request log showed
`/anatomy/body.fitted.glb`, 252 nodes, 21,160 triangles, one mesh, one skin, and `hmr.game.glb` was
never requested at all. Second time in one morning. A header is a measurement: state the file, the
counts and where they came from.

## Rule 8: a card must show the movement its label names

The barbell row card was taken off the sheet. The clip is nearly upright with the arms hanging and
the bar crossing at thigh height, so the hand hangs beside the shaft rather than over it, and a
correct finger curl would not make that read as a row. Twelve honest cards beat thirteen where the
first one is a lie about what the app does.

## Rule 9: the old body's hand, as measured, for the grip stage

`public/anatomy/body.fitted.glb`: 252 nodes, 250 joints, 1 mesh, 21,160 triangles, BodyParts3D
bone names. Measured from the file's own node tree, not from the source:

- `RightHand` is a leaf under `Radius.r` with no children. The whole hand - carpals, metacarpals,
  thumb and every finger - hangs off `Proximal carpal bones-Flexion.r` under `Radius.r`.
- Every digit chain is complete. Digits 2-5 are metacarpal -> proximal -> middle -> distal; the
  thumb is `RightThumb` -> proximal 1st -> distal 1st, two phalanges, which is the anatomy.
- The 3rd finger's proximal phalanx is `RightFingerBase` / `LeftFingerBase`, not "Proximal phalanx
  of hand-3rd finger.r". Every other phalanx follows "Proximal/Middle/Distal phalanx of hand-Nth
  finger.<side>". That one name is the trap in any mapping.
- MeshGrip's `readBody` rejects this body in 58 ms: "Not the game skeleton - the hands are missing
  32 of their bones (hand_l, index_01_l, index_02_l, index_03_l...)". Validation is a name check
  only (`hand_core.js` line 186-190) and rest locals are derived from the file's own world matrices
  (line 93), so the stage attaches through a rename map rather than a rest-pose spec. The 32 hand
  bones map deterministically; the 22 other main bones need an anatomy decision each, because the
  game skeleton asks for `upperarm`, `lowerarm`, `thigh`, `calf` and `ball` where BodyParts3D names
  the bones (Humerus, Radius, Ulna, Femur, Tibia, Fibula) and has no single bone for the ball.

## Rule 10: the re-parent is loader-only, and it is not free

readBody wants `hand -> digit_01 -> digit_02 -> digit_03`, and the old body's digits hang off
`Proximal carpal bones-Flexion.<side>` while `RightHand` is a leaf. So a rename alone is not enough:
the digit roots have to be re-parented onto the hand, preserving world transforms.

Measured, five frames across each clip, right hand, every hand bone's world position compared before
and after the re-parent (`/tmp/spike/serve/reparent.html`):

| clip | max bone displacement |
| --- | --- |
| biceps-curl | 0.000 mm |
| hammer-curl | 0.000 mm |
| dead-bug | 0.000 mm |
| bench-press | 19.2 mm (middle phalanx, index finger) |
| dumbbell-bench-press | 143.8 mm (distal phalanx, middle finger) |

At rest it is a no-op, which is why it looks safe, and in three of five clips it stays a no-op. In
the two pressing clips it is not: a hand bone that rotates against the carpal chain swings the whole
finger ray, and 144 mm at a fingertip is a hand in the wrong place.

Therefore: never re-parent the shipped skeleton. Re-parent a throwaway clone, solve on it, then map
the solved rotations back into the original hierarchy - for each bone, local = inverse(posed world of
its original parent) x solved world - and write those. The app's own animation is then untouched and
only the grip changes.

Two loader-time facts that must not reach the shipped GLB:

- `Root` is the file's `Armature` object node and is not a skin joint, so the clone gets it appended
  to `skins[0].joints` with an identity inverse-bind matrix (250 -> 251 joints, +64 bytes). Loader
  only; the shipped file keeps 250.
- three sanitises node names on load: spaces become underscores and dots are removed, so
  `Proximal phalanx of hand-2nd finger.r` is `Proximal_phalanx_of_hand-2nd_fingerr` in the scene.
  Any lookup by name must use the sanitised form. Two runs were lost to this.

## Rule 11: the ball maps to the first metatarsal, and it costs a medial pivot

The game skeleton wants one `ball` bone per foot; the old body has five metatarsals and no single
bone across their heads. `ball_l`/`ball_r` map to `Metatarsal bone-1st finger.l`/`.r`, so the toe-off
pivot sits on the inside edge of the foot. The cost is visible wherever the heel lifts and the foot
rolls - a squat, a lunge, a step-up - and it will skew medially. Recorded rather than papered over:
if it shows in a render, the fix is a synthetic ball bone at the metatarsal heads, not a different
mapping.

## Rule 12: one authored grip, and the solver is off the shipping path

The vendored MeshGrip solver cannot close this hand. On hmr.game.glb - the body it was written for -
a 28 mm handle at five palm offsets from 0 to 50 mm gives two of five digits at best (thumb and
pinky); index and middle never reach the handle at any offset. On the fitted body's clone nothing
touches at all. So the grip is authored, not solved: `lib/taz/grip-poses.json` carries one set of
flexion angles per handle diameter we ship (barbell 0.028, dumbbell 0.04, machine 0.032), the thumb
opposed, and a per-clip wrist entry; `lib/taz/grip-pose.js` applies it after the mixer, once per pose
the mixer produced. The flexion axis of every phalanx is computed from the hand's own geometry - the
bone direction crossed with the palm normal through the three knuckles - so nothing in the file
depends on this rig's axis convention. Nothing calls the solver on the shipping path; there is one
thing that decides where a hand goes.

The wrist entry is pronation about the forearm's long axis, not flexion. A bench press needs the palm
turned toward the feet; a flexion offset of -55 degrees folds the hand back and breaks the forearm
silhouette, and smaller flexion values change 677 to 1,180 card pixels without ever reading as a hand
on a bar. Only clips whose palm the measurement showed wrong carry an entry.

`?grip=off` shoots the before frame and `?wf=`/`?wr=` override the wrist for a sweep. The grip changes
4,113 pixels in the hand region on the bench press between off and on.

## Rule 13: check the camera before concluding a prop is missing

The bench-press clip carries a `bar` prop between `LeftHand` and `RightHand`, 2 m long, plus a
back-pad slab - it is in `anatomy-rig-index.json` under the clip's `props`. A side view shows that
bar end-on, so it is a few pixels wide and reads as absent; a quarter view shows the shaft and the
plates plainly. I wrote a rule here saying the harness did not load the prop, and that was wrong: the
prop was there and the camera was hiding it. Check the camera and the clip's own `props` before
concluding the app is missing something.

The same lesson cost the pronation sweep its evidence: +90 was chosen from frames in which the bar
could not be seen, so it was chosen blind. Re-tune it in a quarter view where the bar is visible.

## Rule 14: a prop anchored to the torso cannot be in both hands

The goblet squat's dumbbell is anchored to `Spine1` in the clip's props. Measured on the posed clip
at three frames, the palms are 0.138 m apart and each palm is 0.270 m from that spine node, so the
bell's centre sits 0.261 m behind the midpoint between the palms: it renders at the chest and only
the near hand reaches it, whatever the fingers do. The authored curl and the pronation offset both
apply correctly in that frame and neither can fix it - the hand is not the problem, the anchor is.

What it needs: the dumbbell anchored between the palms the way the barbell is anchored between
`LeftHand` and `RightHand`, which is a one-line change in the clip's props plus a small change in the
viewer to place a single-hand prop between two joints. Until that is decided, the goblet squat is not
a frame that shows a two-handed grip.

## Rule 15: a piece's pivot is not its centre

The dumbbell GLB's origin sits at the bottom of the bell, not its middle: the measured box is y 0 to
0.173 m with the shaft along x and 0.265 m long. Placed unshifted at a joint it hangs half its height
below it, which is what put the bell under the hands in a frame where the palms were already in the
right place. Shift a piece onto its own centre before placing it, and measure the box rather than
assuming the origin is the middle. The fix is `piece.position.y -= (box.min.y + box.max.y) / 2` where
the piece is cloned, and it is worth doing for every piece that arrives from the vendored set.

## Rule 16: the cross-product flexion axis is mirrored on the left hand

The flexion axis is the bone's direction crossed with the palm normal, and that cross product comes
out with opposite handedness on the two sides: the same positive angle curls the right hand and
extends the left. The left side's angle is mirrored in `lib/taz/grip-pose.js`. The symptom is a
two-handed frame with one hand closed and the other splayed open, and it survives review by eye
because each hand on its own looks plausible - it showed up in every two-handed clip and read as
"the clip's pose" for two rounds.

## Rule 17: the flexion axis is a one-shot rig constant, not a per-pose quantity

The palm normal is not constant across a clip, because the carpal chain rotates between frames. So an
axis rebuilt at the frame being drawn is a different axis, not a refinement of one built at the clip's
first frame - and on this body the one-shot derivation is the one that closes on the handle. Measured
as fingertip distance to the handle's shaft in mm, 2nd/3rd/4th/5th fingers, at t = 0.45:

    goblet squat, open hand      88 / 85 / 70 / 59
    goblet squat, one-shot axis  45 / 35 / 22 / 26
    goblet squat, per-pose axis  72 / 64 / 49 / 34

    biceps curl, open hand       74 / 75 / 74 / 70
    biceps curl, one-shot axis   51 / 64 / 44 / 50
    biceps curl, per-pose axis   71 / 79 / 72 / 69

The one-shot axis closes the hand more on both clips, so the cache in `grip-pose.js` stays and a
per-pose rebuild must not be added to it. A per-pose table of grip entries would be a table of
values that are each worse than the one value it replaces.

## Rule 18: a primitive prop is furniture, not a shape

A clip describes its equipment as a box, a slab, a line or a band, and drawn literally those are a
grey plank, a floating stick and a cyan cord. The standard is the mat: one honest object in the
app's own two materials. So a primitive prop gets, in this order of importance:

1. Something under it. A pad at 0.29 to 0.35 m with nothing holding it up reads as a plank in the
   air; two rails and four legs down to the floor is what makes it furniture. The rule: a box that
   floats more than 120 mm above the floor gets a frame, a box that stands on the floor is a block
   (a step, a platform) and gets no legs, because a step on legs is worse than a step.
2. Rounded edges. A rounded rectangle extruded with a 22 mm bevel, so every edge catches the key
   light. A plain box has knife edges and one flat face, which is what read as a grey slab.
3. The app's own two materials: pad (#5f5b55) for the pad, frame (#6f6b66) for rails, legs and
   uprights. Nothing new enters the palette for a primitive.

Per prop: a dip bar arrives as a bare line at 1.36 m and gets an upright and a foot plate at each
end, which is a dip station without touching the clip or the hands.

### Colour: the test is brightness, not category

A prop's colour comes from the app's own palette. The test is not "is it the accent colour" but "is
it the brightest thing on the card". A prop that pulls the eye before the figure is wrong however
on-palette it is, and a prop pushed towards grey until it stops reading as its own material is wrong
in the other direction. The way to keep a prop on-palette without letting it compete is the accent's
hue and lightness at reduced chroma.

Worked example, the band. The app's accent is oklch(0.78 0.15 210), electric cyan. At full chroma
the band was the brightest thing in the card. At chroma 0.11 (#51cade) it still was. At 0.08
(#77c6d4) it reads as a band and no longer competes with the figure, and at 0.06 (#8ac2cd) it has
stopped being cyan and reads as a grey-blue rod. 0.08 ships.

A band is also a flat strap - an elliptical section, not a cord, because a truly flat box disappears
edge-on - 17.5 mm across and 8.75 mm through, which is a line at 390 rather than a bar. Its end sits
inside the palm, 55 mm along the wrist-to-knuckle line measured in the running app, not at the
knuckle (98 mm) and not at the wrist joint the clip names.

What this does not fix: `band-row` has no grip entry, so the fingers stay open, and the eye follows
the open fingers rather than the strap under the palm. No end point on the hand fixes that - it is
not a placement gap - so it is left as it is; the grip is final.

Note for whoever picks this up: an instruction was given to take the band "out of the accent colour",
and it was wrong. The accent in this app is cyan, so the first neutral grey band followed the brief
exactly and made the frame worse. Follow the brightness test above, not the category.

### A hand bone is not a hand: measure the drawn surface

Nothing in the fitted body is weighted to the hand joint. Counted on `SkinFitted`, which carries the
whole figure: zero vertices have `LeftHand` or `RightHand` as their dominant influence. The hand the
figure is drawn with is built from the metacarpal and phalanx chain, and those weights are smoothed
back toward the wrist, so the drawn hand sits *inside* the bone chain, 30 to 50 mm from the joint.

Two consequences, and the second is the one that costs time:

1. Anything anchored to a hand bone is anchored to a point with no geometry behind it. A prop placed
   there floats short of the hand, and it floats by a different amount on each side, because the two
   hands sit at different angles to the camera. That reads as "not symmetric" even when the code is
   perfectly symmetric - and it is what made `band-row`'s strap look like it ended in mid-air.
2. Chasing it as a symmetry bug is a dead end. The code is symmetric; the bone is in the wrong place.

The rule: for anything that must be held, measure the drawn hand from the mesh, not from the joint.
`drawnHandOffset` in `components/taz/anatomy-viewer.tsx` skins the vertices the chain actually
carries and returns their centroid in the hand bone's own frame - once, not per frame - so the anchor
is one matrix multiply per frame afterwards. The same measurement will be needed by any future prop
that has to sit in a hand. Feet are the same story: a foot bone sits at ankle height, above the sole.

### The number in the corner of a frame is the clip's duration, not the playhead

Every screenshot from `/anatomy/` carries a label in the bottom-left. It is the clip's duration, not
the time the frame was taken. `band-row` reads 3.2 s and `step-up` reads 5.0 s on every frame of that
clip, whatever `?t=` was passed.

The viewer does read `?t=` and `?paused=1` (`components/taz/anatomy-screen.tsx`), so frames *can* be
chosen - but the label will not tell you which moment you got. Two agents read that label as the
playhead in one morning and both drew a wrong conclusion from it: one judged a step-up's whole motion
by its rest frame, and one concluded the viewer had no time parameter at all. When a frame's moment
matters, step the mixer through the clip and record the numbers, or say plainly that the moment is
unknown.
