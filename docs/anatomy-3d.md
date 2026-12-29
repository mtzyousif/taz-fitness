# The 3D figure: what we learned putting a muscle-surface body in the app

Notes for whoever touches the anatomy figure next. Everything here was measured on the
model itself, not read off a release page, and each item cost time to find.

## The model

`human-muscle-rig` 1.2.0, male body. Code MIT, release and every pipeline output CC BY 4.0,
attribution only, no share-alike. Attribution to carry: human-muscle-rig © 2026 Robin
Neubauer, CC BY 4.0, adapted from BodyParts3D © The Database Center for Life Science, CC BY
4.0.

- One skinned mesh, four primitives (muscles, bones, connective, shell), four materials, all
  sampling one palette texture. 207,020 triangles, 118 bones, 4 draw calls.
- The muscles *are* the body. There is no skin layer. The shell primitive is the smooth head.
- Grooves between muscles are a per-vertex baked shade (8 shade rows, floor 0.42), so the
  anatomy survives being drawn small. That is the reason we took this model.
- **Ship the meshopt build (2.0 MB), not the plain one (8.4 MB).** three.js supports meshopt
  and so does Android's gltfio from 1.28.2. The plain build stays a build artefact for
  debugging only. At 10 Mbps that is ~1.6 s instead of ~6.7 s, plus ~20 kB for the decoder.

## Camera: the exercise stage looks down on the figure

**Decision.** The exercise stage uses a fixed camera about 15–20° above the figure, not a
level one.

**Reason.** In a deep squat the thigh is close to horizontal, so the quadriceps face the
ceiling. From a level camera the lit group reads as a thin edge along the top of the thigh
instead of as a muscle group. Raising the camera 15–20° shows the quadriceps surface, which
is the whole point of the highlight. The reference videos we are matching are shot from
roughly that height as well.

This is a decision, not a workaround. Do not level the camera without looking at a deep
squat first.

## The palette

One 2048×8 texture, 512 cells of 4 px × 8 rows. Recolour a structure by repainting its cell;
the mesh is never touched and no shader is needed. Sample it with linear filtering and no
mipmaps, and keep the per-row shade factor, or the grooves go flat.

**Paint the patch cells.** 46 cells belong to no structure: they are the deep muscles shown
through a covering one. Left unpainted they are transparent black, which renders as black
holes on the chest and hip. That bug shipped into our own harness before we caught it. Paint
each patch with the colour of its `covering` structure, or with the highlight when the deep
structure under it is lit.

Highlight at the level of a muscle group (quads, glutes, chest, lats, abs, calves, shoulders,
arms, core), not a single muscle. A single muscle's glow disappears at phone size.

## Loading and posing

- **meshopt:** our clips are meshopt-compressed. Call `loader.setMeshoptDecoder(...)` before
  loading them or the load throws.
- **Pose translation is absolute.** `poses.<name>.rootTranslation` is the offset from the
  origin, not a delta on the rest pose. Adding it to the rest pose floats the figure 7 cm
  above the floor. The root bone's rotation is what gives a squat its forward lean, so it
  goes on the skeleton root, not the pelvis.
- **Retargeted tracks are written as `.bones[<name>].quaternion`,** so the `AnimationMixer`
  has to be rooted on the `SkinnedMesh`. Rooting it on the scene binds nothing and fails
  silently.

## Retargeting our clips onto this body

`SkeletonUtils.retargetClip` does not work across these two rigs. It overwrites the target
bone's absolute orientation, and our Blender rig's bone rest frames are not the model's, so
the figure folds up with its head down. The fix is the standard rest-frame conversion, done
as world deltas so the source rig's uniform 0.1 scale cancels:

```
D(t)        = W_source(t) * W_source_rest⁻¹        // the motion, in the source's world frame
W_target(t) = D(t) * W_target_rest                  // re-expressed on the target
q_local(t)  = W_target_parent(t)⁻¹ * W_target(t)
```

Then: scale the hip translation by the hip-height ratio (ours 0.086 world units against the
model's 0.855, so 9.93×), and ground the figure each frame by its lowest vertex.

**Names are sanitised on load.** three strips `.` `[` `]` `:` `/` and turns spaces into
underscores, so our `Knee-Flexion.l` arrives as `Knee-Flexionl` and a map written from the
source file silently misses it. Match names after sanitising, or derive them by pattern.

28 bones mapped: pelvis, four spine, neck, head, both clavicles, upper arms, forearms, hands,
thighs, shins, feet, the knee soft tissue (`Knee-Flexion.l/r` → `shin_ease1_l/r`) and the
forearm bones (`Radius`, `Ulna`). Plus 22 finger bones derived by pattern for the grip.

## Known limitations

- **Ribs and vertebrae are not transferred.** In the goblet squat that is 35 channels, median
  8.62°, max 31.68° at T7, T9 and T10. Four of the model's five spine bones are driven from
  our lumbar chain, so the bend arrives at the right heights and nothing reads wrong at
  269 px. A torso-dominant clip would show it. If one is added, measure it before assuming.
- **Toes.** The model has `toes_l/r`; our clips have no toe bone, so the toes stay flat while
  the foot articulates.
- **Neck.** Only `neck_01` is driven (the model has `neck_01` and `neck_02`, we have one neck
  bone), so at depth the head sits slightly low and forward.
- **Frame time on a mid-range phone is not measured.** 4 draw calls and 207k triangles on one
  skinned mesh is an argument, not a measurement.

## The boundary between a hand and a prop

Agreed with the equipment side, so the grip baker and the equipment set are built against one
contract rather than two.

**The equipment side owns each prop file and a JSON sidecar beside it**, in the prop's own
local space, in metres:

- `grip.primary` and `grip.secondary`: `position`, `axis`, `radius` — the line a hand closes on.
- `contact.floor` for anything that stands on the ground.
- `mount.pulley` or `mount.seat` for anything the body attaches to.

**We read the radius and the axis and close the fingers on that.** We never edit the prop. If
the radius or the grip line is wrong for the hand, we report the number and the equipment side
changes the prop.

`PropSpec` in `lib/taz/anatomy-rig.ts` stays the placement contract (`joints`, `a`, `b`,
`from`, `radius`) and gains optional `model` and `anchor`.

**A prop is positioned by its anchor, never by a fixed offset in world space.** Both faults we
had to fix by hand — a bar floating in front of the throat, a dumbbell beside the hand — were
that same fault. If a fixed offset appears anywhere in the placement path, it is a bug.

The goblet is a prop with an anchor like any other. Building it as a special case makes the
second prop cost as much as the first.

### Solve at authoring time, not at play time

The grip is baked, not solved per frame: the app plays authored clips and the equipment set is
finite, so a grip authored once per (prop, clip) costs nothing at runtime, while a runtime solve
means testing the prop's faces against skinned finger skin every frame on a mid-range phone.
The runtime solver is an authoring tool.
