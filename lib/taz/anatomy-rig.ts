/**
 * The bridge between the app's 22 muscle layers and the rigged anatomy model.
 *
 * The model speaks muscle ids ("pectoralis-major", "deltoid--clavicular-part"); the app speaks
 * layers ("chest", "anterior-deltoid"). tools/build-anatomy-rig.mjs joins the two once, at build
 * time, and writes anatomy-rig-index.json. This module is the typed front door to that file, so
 * nothing at runtime parses the 343 KB manifest or guesses which node is which muscle.
 *
 * Provenance and licence for everything the index describes: public/anatomy/LICENSE-model.md.
 * The model, the clips and the manifest are CC BY-SA 4.0, from muscle.fyi, derived from
 * Z-Anatomy and BodyParts3D.
 */
import rawIndex from "./anatomy-rig-index.json"
import { asset } from "@/lib/site"
import type { MuscleLayer } from "./muscles"

export type Vec3 = [number, number, number]

/**
 * One piece of equipment, exactly as the manifest describes it. Most props name the joints they
 * are held by ("joints": ["LeftHand", "RightHand"]), which is why they can follow the animation;
 * the rest carry fixed coordinates in the rig's own space, in metres.
 */
export type PropSpec = {
  type: string
  role?: string
  /** fixed endpoints, metres, rig space */
  a?: Vec3
  b?: Vec3
  /** fixed points for a band that wraps twice */
  at?: Vec3[]
  /** an axis-aligned box by its opposite corners */
  min?: Vec3
  max?: Vec3
  /** a cable's anchor, such as the pulley */
  from?: Vec3
  /** the joint a prop is held by, or the two joints it spans */
  joint?: string
  joints?: string[]
  length?: number
  width?: number
  thickness?: number
  radius?: number
}

export type ClipSpec = {
  duration: number
  phases?: { id: string; from: number; to: number }[]
  props?: PropSpec[]
}

export type RigSource = {
  model: string
  manifest: string
  licence: string
  licenceUrl: string
  notice: string
  upstream: string
  upstreamCommit: string
  adaptation: string
}

export type RigIndex = {
  source: RigSource
  stats: { muscles: number; muscleNodes: number; layered: number; unlayered: number; layers: number; clips: number; garments: number }
  /** node name -> layer, or null when the figure has no shape for that muscle */
  nodes: Record<string, MuscleLayer | null>
  /** the same join by the model's own labels, which glTF extras carry and three never rewrites */
  byMuscle: Record<string, MuscleLayer | null>
  byPart: Record<string, MuscleLayer>
  /** node name -> the non-muscle meshes, which the viewer shows or hides by kind */
  kinds: Record<string, "bone" | "head">
  /** meshes in the model the manifest does not describe: drawn with their own material, never highlighted */
  garments: { node: string; kind: string; id: string; material: string | null }[]
  unlayered: string[]
  clips: Record<string, ClipSpec>
}

export const RIG = rawIndex as unknown as RigIndex
export const NODE_LAYER = RIG.nodes
export const NODE_KIND = RIG.kinds
export const MUSCLE_LAYER = RIG.byMuscle
export const PART_LAYER = RIG.byPart
export const CLIPS = RIG.clips
export const GARMENTS = RIG.garments
export const RIG_STATS = RIG.stats
export const RIG_SOURCE = RIG.source

/** layer -> the model's node names. Built once, from the index, at module load. */
export const LAYER_NODES: Partial<Record<MuscleLayer, string[]>> = (() => {
  const out: Partial<Record<MuscleLayer, string[]>> = {}
  for (const [node, layer] of Object.entries(RIG.nodes)) {
    if (!layer) continue
    const list = (out[layer] ??= [])
    list.push(node)
  }
  return out
})()

/**
 * Which layer a node belongs to, read from the model's own labels rather than its node names.
 * A muscle the map has never seen resolves to null, never to a neighbour's layer.
 */
export function layerForMuscle(id: string | undefined, part: string | null | undefined): MuscleLayer | null {
  if (!id) return null
  if (part) {
    const byPart = PART_LAYER[`${id}--${part}`]
    if (byPart) return byPart
  }
  return MUSCLE_LAYER[id] ?? null
}

export const MODEL_URL = asset("/anatomy/body.fitted.glb")
export const clipUrl = (slug: string) => asset(`/anatomy/clips/${slug}.glb`)

export type CameraPreset = "front" | "quarter" | "quarter-right" | "back" | "side"

/**
 * The figure stands at the origin, about 1.75 m tall with the hips near 0.94 m, facing +Z.
 * Front and back are separate presets because the chest is not visible from behind and the
 * lats are not visible from the front; side shows the spine and the sagittal movement.
 */
export const CAMERA_PRESETS: Record<CameraPreset, { position: Vec3; target: Vec3 }> = {
  front: { position: [0, 1.0, 3.2], target: [0, 0.9, 0] },
  quarter: { position: [1.7, 1.0, 2.7], target: [0, 0.9, 0] },
  /** the same three-quarter, from the figure's other side: a one-arm row works with the right arm,
   *  and from the left three-quarter that arm is behind the torso. */
  "quarter-right": { position: [-1.7, 1.0, 2.7], target: [0, 0.9, 0] },
  back: { position: [0, 1.0, -3.2], target: [0, 0.9, 0] },
  side: { position: [3.2, 1.0, 0], target: [0, 0.9, 0] },
}

export const CAMERA_LABELS: Record<CameraPreset, string> = { front: "Front", quarter: "Three-quarter", "quarter-right": "Three-quarter", back: "Back", side: "Side" }

/**
 * Which exercise animation to play for which movement of the app.
 *
 * The clips are muscle.fyi's own exercise library, named by their slug. Where the app has the
 * same movement the slug matches the exercise's English name; where the app's record is a
 * variant the library does not film (a decline push-up, a band bench press), the closest clip is
 * named and marked `approximate`, and the viewer says which movement it is showing. Movements
 * with no honest match - burpee, mountain climber, running, the day plans - have no entry, and
 * the viewer plays nothing rather than the wrong thing.
 */
/**
 * The angle that shows the movement rather than the pose.
 *
 * A squat and a deadlift are read from the side: depth and spinal angle are the point. A lateral
 * raise and a curl are read from the front, where arm height and symmetry are the point.
 * Everything else gets the three-quarter default, which reads in depth without hiding a side.
 */
const HINGE = /squat|deadlift|hinge|romanian|good-?morning|hip-thrust|lunge|step-up|bridge|calf-raise/
const SYMMETRY = /lateral-raise|front-raise|curl|fly|pushdown|extension|shrug|press|row|pulldown|pull-up|dip/

export function cameraForExercise(exerciseId: string): CameraPreset {
  // a lookup by an id that came from a URL: hasOwn, or "constructor" resolves to Object's own
  const entry = Object.hasOwn(CLIP_FOR_EXERCISE, exerciseId) ? CLIP_FOR_EXERCISE[exerciseId] : undefined
  // An explicit camera wins. It exists where the keyword rules read the movement wrongly: a bench
  // press and a pull-up are caught by "press" and "pull-up" and shot head-on, which hides the bar
  // path and the pull, and a one-arm row is caught by "row" and shot from the side that is not
  // working. Everything else still falls through to the rules below, unchanged.
  if (entry?.camera) return entry.camera
  const clip = entry?.clip ?? exerciseId
  if (HINGE.test(clip)) return "side"
  if (SYMMETRY.test(clip)) return "front"
  return "quarter"
}

const CLIP_FOR_EXERCISE: Record<string, {
  clip: string
  approximate?: boolean
  /** the movement the clip actually shows, when it is not the one the app names */
  substitute?: string
  /** the app's exercise id for the movement the clip shows, so the note localises */
  substituteId?: string
  camera?: CameraPreset
}> = {
  "backextension": { clip: "back-extension" },
  "bandbenchpress": { clip: "bench-press", approximate: true },
  "bandbicepscurl": { clip: "biceps-curl" },
  "bandhipabduction": { clip: "hip-abduction" },
  "bandpallof": { clip: "pallof-press" },
  "bandpulldown": { clip: "lat-pulldown", approximate: true },
  "bandpullthrough": { clip: "hip-hinge", approximate: true },
  "bandreversefly": { clip: "reverse-fly" },
  "bandrow": { clip: "band-row" },
  "bandshoulderpress": { clip: "dumbbell-shoulder-press", approximate: true },
  "bandshrug": { clip: "shrug" },
  "bandstifflegdeadlift": { clip: "romanian-deadlift", approximate: true },
  "bandtricepsext": { clip: "overhead-triceps-extension" },
  "barbellcurl": { clip: "biceps-curl", approximate: true },
  "barbelldeadlift": { clip: "deadlift" },
  "barbellrow": { clip: "barbell-row" },
    // the side view is the textbook angle for depth, but it hides one thigh entirely behind the
  // other and shows the bar end-on as a plate over the shoulder. Three-quarter keeps the depth
  // readable and lets both the bar and the working legs be seen.
  // The back-squat clip cannot be used: it authors its hands 381 mm out and 41-100 mm above the
  // shoulder joint, so no bar placement both sits on the traps and meets the hands, and an arm IK
  // tore the armpit open. The goblet clip grips a weight the hands can actually hold, so it is what
  // plays - and because that is a different movement from the barbell back squat the app names, it
  // is marked approximate and the screen says which movement it is showing.
  "barbellsquat": { clip: "goblet-squat", approximate: true, substitute: "goblet squat", substituteId: "gobletsquat", camera: "quarter" },
  "benchdip": { clip: "dips", approximate: true },
  // Side keeps the head clear but shows the bar end-on: the plates disappear and the bar reads as
  // a stub, so the equipment that makes it a bench press is the first thing a judge loses. The
  // three-quarter angle keeps the head, the chest and the whole bar in frame.
  "benchpress": { clip: "bench-press", camera: "quarter" },
  "cablepushdown": { clip: "triceps-pushdown" },
  "cablerow": { clip: "seated-cable-row" },
  "calfraise": { clip: "calf-raise" },
  "chairdip": { clip: "dips", approximate: true },
  "chinup": { clip: "chin-up" },
  "closegrippushup": { clip: "push-up", approximate: true, substituteId: "pushup" },
  "dbbenchpress": { clip: "dumbbell-bench-press" },
  "dbcalfraise": { clip: "calf-raise" },
  "dbcurl": { clip: "biceps-curl" },
  "dbfly": { clip: "dumbbell-fly" },
  "dbfrontraise": { clip: "front-raise" },
  "dbhammercurl": { clip: "hammer-curl" },
  "dblateralraise": { clip: "lateral-raise" },
  "dbpullover": { clip: "dumbbell-pullover" },
  "dbreardeltfly": { clip: "reverse-fly" },
  "dbrow": { clip: "one-arm-dumbbell-row", camera: "quarter-right" },
  "dbshrug": { clip: "shrug" },
  "dbsldl": { clip: "single-leg-romanian-deadlift" },
  "dbsplitsquat": { clip: "split-squat" },
  "dbstepup": { clip: "step-up" },
  "dbtricepsext": { clip: "overhead-triceps-extension" },
  "dbwristcurl": { clip: "wrist-curl" },
  "deadbug": { clip: "dead-bug" },
  "declinepushup": { clip: "push-up", approximate: true },
  "diamondpushup": { clip: "push-up", approximate: true },
  "glutebridge": { clip: "glute-bridge" },
  "gobletsquat": { clip: "goblet-squat" },
  "hyperextension": { clip: "back-extension" },
  "inverselegcurl": { clip: "leg-curl", approximate: true },
  "invertedrow": { clip: "inverted-row" },
  "jumpingjack": { clip: "jumping-jack" },
  "latpulldown": { clip: "lat-pulldown" },
  "legcurl": { clip: "leg-curl" },
  "legextension": { clip: "leg-extension" },
  "legpress": { clip: "leg-press" },
  "lunge": { clip: "lunge" },
  "machinechestpress": { clip: "chest-press-machine" },
  "machinehipabduction": { clip: "hip-abduction", approximate: true },
  "machinehipadduction": { clip: "hip-adduction", approximate: true },
  "machinelateralraise": { clip: "lateral-raise", approximate: true },
  "machinerow": { clip: "seated-cable-row", approximate: true },
  "machineshoulderpress": { clip: "shoulder-press-machine" },
  "necksidestretch": { clip: "neck-side-stretch" },
  "plank": { clip: "plank", camera: "side" },
  "pullup": { clip: "pull-up", camera: "side" },
  "pushup": { clip: "push-up" },
  "rdl": { clip: "romanian-deadlift" },
  "russiantwist": { clip: "russian-twist" },
  "scapulapushup": { clip: "push-up-plus" },
  "seatedcalfraise": { clip: "seated-calf-raise" },
  "shoulderpress": { clip: "dumbbell-shoulder-press" },
  "sidehipabduction": { clip: "side-lying-hip-abduction" },
  "sidehipadduction": { clip: "hip-adduction", approximate: true },
  "sideplank": { clip: "side-plank" },
  "skullcrusher": { clip: "skull-crusher" },
  "splitsquat": { clip: "split-squat" },
  "squat": { clip: "bodyweight-squat" },
  "stepup": { clip: "step-up" },}

export type ExerciseClip = { slug: string; approximate: boolean; substitute?: string; substituteId?: string }

export function clipForExercise(id: string): ExerciseClip | null {
  // the exercise link parameter lands here, so the same rule: only a key of our own counts
  const entry = Object.hasOwn(CLIP_FOR_EXERCISE, id) ? CLIP_FOR_EXERCISE[id] : undefined
  if (!entry) return null
  return {
    slug: entry.clip,
    substituteId: entry.substituteId,
    approximate: entry.approximate === true,
    substitute: entry.substitute,
  }
}

/** Every clip the app can actually play, so the shipped files and this table cannot drift apart. */
export const SHIPPED_CLIPS: string[] = [...new Set(Object.values(CLIP_FOR_EXERCISE).map((e) => e.clip))].sort()
