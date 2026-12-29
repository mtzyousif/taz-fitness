/**
 * The equipment set the exercise stage draws: which piece stands for which movement, what it is
 * allowed to cost, and where it stands.
 *
 * The pieces are GYM3D (https://github.com/devteamdrew/gym3d, MIT, Copyright (c) 2026
 * devteamdrew), vendored under vendor/gym3d/ and exported to GLB by tools/build-equipment.mjs.
 * They are never merged into the body file: each piece is its own GLB with its own licence entry,
 * so a piece can be replaced, re-licensed or dropped without touching the figure. See
 * docs/decisions/2026-12-29-equipment-assets.md for that rule and the reason for it.
 *
 * Two classes, because a barbell and a leg press cannot share one frame:
 *
 *   free     a bar, a dumbbell, a bench. The figure stays big and the prop runs past the edge of
 *            the stage, which is the shape the reference apps use.
 *   machine  a selectorised machine, 1.8 x 2.4 m against a 1.75 m figure. Fitting the machine
 *            shrinks the figure to 133 px of a 269 px stage (measured 29 Dec); fitting the figure
 *            leaves 0.7 m of the machine in the card. So the whole machine is fitted and the
 *            figure is smaller on machine movements only.
 */

export const EQUIPMENT_SOURCE = {
  id: "gym3d",
  name: "GYM3D",
  url: "https://github.com/devteamdrew/gym3d",
  commit: "d846553",
  licence: "MIT",
  copyright: "Copyright (c) 2026 devteamdrew",
  notice: "vendor/gym3d/LICENSE",
}

/**
 * Triangle budgets. A free weight is small and cheap; a selectorised machine arrives at 130k-353k
 * triangles and is cut to the budget here. Measured on the leg press at 269 px: 199,212 -> 43,377
 * changes 0.77 percent of the card's pixels by more than 16 levels, and 43,377 -> 22,016 changes
 * 1.01 percent. Both are invisible at phone size; 22k is the cheaper of the two invisible options.
 */
export const BUDGET = { free: 6000, machine: 22000, support: 4000 }

/**
 * Every piece that has been vendored and exported.
 *
 *   wired   mounted on the stage, because its placement beside the figure has been checked by eye
 *   ship    written into public/equipment. A piece nobody can see is not worth its megabytes on a
 *           phone, so the two that cannot reach their budget (power rack 3.8 MB, cable column
 *           2.3 MB) stay buildable - `npm run build:equipment -- --all` writes them - without
 *           riding in the bundle
 */
export const PIECES = {
  "olympic-barbell": { label: "Olympic bar", class: "free", budget: BUDGET.free, wired: true },
  "iron-plates": { label: "Iron plates", class: "free", budget: BUDGET.free, wired: true },
  dumbbells: { label: "Dumbbells", class: "free", budget: BUDGET.free, wired: false },
  "flat-utility-bench": { label: "Flat bench", class: "free", budget: BUDGET.free, wired: true },
  "adjustable-bench": { label: "Adjustable bench", class: "free", budget: BUDGET.free, wired: true },
  mats: { label: "Mat", class: "support", budget: BUDGET.support, wired: true, buildOptions: { layout: "flat" } },
  "power-rack": { label: "Power rack", class: "machine", budget: BUDGET.machine, wired: false, ship: false },
  "cable-column": { label: "Cable column", class: "machine", budget: BUDGET.machine, wired: false, ship: false },
  "leg-press-45": { label: "45 degree leg press", class: "machine", budget: BUDGET.machine, wired: true },
  "leg-extension": { label: "Leg extension", class: "machine", budget: BUDGET.machine, wired: true },
  "seated-leg-curl": { label: "Seated leg curl", class: "machine", budget: BUDGET.machine, wired: true },
  "lat-pulldown": { label: "Lat pulldown", class: "machine", budget: BUDGET.machine, wired: true },
  "iso-row": { label: "Iso-lateral row", class: "machine", budget: BUDGET.machine, wired: true },
  "shoulder-press": { label: "Shoulder press", class: "machine", budget: BUDGET.machine, wired: true },
  "iso-bench-press": { label: "Iso-lateral bench press", class: "machine", budget: BUDGET.machine, wired: true },
}

/** The movement is performed on this machine. Only movements whose machine has a checked placement. */
export const MACHINE_FOR_EXERCISE = {
  // latpulldown: "lat-pulldown" - the machine fits its frame, but its bar hangs from a cable at a
  //   fixed height while the clip's hands are somewhere else. A cable handle is not a mount: the
  //   hand is master and the bar travels down the cable path with it. That is the second case of
  //   the mount contract and it is not built, so the machine stays off the stage until it is.
  // A support or a free piece stands on the stage the same way a machine does; only the camera
  // profile and the clip's own primitive props differ, and both are decided by the piece's class.
  benchpress: "flat-utility-bench",
  shoulderpress: "adjustable-bench",
  deadbug: "mats",
  glutebridge: "mats",
  latpulldown: "lat-pulldown",
  legpress: "leg-press-45",
  legextension: "leg-extension",
  legcurl: "seated-leg-curl",
  machinerow: "iso-row",
  machineshoulderpress: "shoulder-press",
  machinechestpress: "iso-bench-press",
  // Built and licensed, placement not yet checked beside the figure:
  // legpress: "leg-press-45" - the clip's pose is not a leg press. Its hips sit at 0.42 m with the
  //   feet 0.55 m forward and 0.92 m up, while the machine is 2.42 m long; seating the figure puts
  //   its feet nowhere near the footplate. That is clip work, not placement work.
  // legextension: "leg-extension", legcurl: "seated-leg-curl",
  // machinechestpress: "iso-bench-press", machinerow: "iso-row",
  // machineshoulderpress: "shoulder-press", cablerow: "cable-column",
  // cablepushdown: "cable-column",
}

/**
 * Where a machine stands, in the figure's own space: metres, and a yaw in radians about Y.
 *
 * A GYM3D piece is modelled with its origin on the floor at the centre of its footprint, +Z at the
 * end the user gets on from, +Y up. The clips are authored with the figure at the origin facing
 * +Z, so a placement is the one transform that puts the user where the machine expects them. It is
 * per piece and it is checked by eye in the app, because "the seat is under the hips" is a fact
 * about two files made by two different people.
 */
export const MACHINE_PLACEMENT = {
  // GYM3D models these four with +Z the way the seated user faces, which is the same +Z our clips
  // face, so the yaw is zero and the piece only slides. The lat pulldown is the exception: its +Z
  // is the seat end with the column at -Z, so it turns to face the figure.
  "flat-utility-bench": { position: [0, 0, 0], yaw: 0 },
  "adjustable-bench": { position: [0, 0, 0], yaw: 0 },
  mats: { position: [0, 0, 0], yaw: 0 },
  "leg-press-45": { position: [0, 0, 0], yaw: 0 },
  "leg-extension": { position: [0, 0, 0.1], yaw: 0 },
  "seated-leg-curl": { position: [0, 0, 0.1], yaw: 0 },
  "iso-row": { position: [0, 0, 0.2], yaw: 0 },
  "shoulder-press": { position: [0, 0, -0.1], yaw: 0 },
  "iso-bench-press": { position: [0, 0, -0.05], yaw: 0 },
  // The lat pulldown is modelled with the seat pad at +Z and the column at -Z, so the machine turns
  // to face the figure: yaw pi puts the column in front of a user who faces +Z. The seat pad's top
  // sits at 0.47 m and its centre at z 0.43 in the machine's own frame, and the clip's hips are at
  // (0, 0.52, 0), so the piece slides 0.43 m along Z to put the seat under the hips. Measured from
  // the piece itself and the clip's own bones, not eyeballed.
  "lat-pulldown": { position: [0, 0, 0.43], yaw: Math.PI },
}

/** The bar the barbell movements hold, and the plate that loads it. */
export const BAR_PIECE = "olympic-barbell"
export const PLATE_PIECE = "iron-plates"
export const DUMBBELL_PIECE = "dumbbells"

/** The piece a movement is performed with or on, or null. */
export function machineForExercise(exerciseId) {
  const id = MACHINE_FOR_EXERCISE[exerciseId]
  if (!id) return null
  const piece = PIECES[id]
  const placement = MACHINE_PLACEMENT[id]
  if (!piece || !piece.wired || !placement) return null
  return { id, label: piece.label, klass: piece.class, glb: `/equipment/${id}.glb`, placement }
}

/** The camera profile for a movement: a machine fits its own frame, everything else fits the figure. */
export function profileForExercise(exerciseId) {
  return machineForExercise(exerciseId) ? "machine" : "free"
}
