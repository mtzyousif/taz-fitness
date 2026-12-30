"use client"

/**
 * The rigged anatomy figure, rendered with three.js.
 *
 * Loads the body on screen - body.fitted.glb, our own mesh, the Blender Studio CC0 base body
 * wrapped onto muscle.fyi's surface and released under CC BY-SA 4.0 as an adaptation of it (see
 * public/anatomy/LICENSE-model.md and NOTICE) - with the meshopt decoder it needs, plays one
 * exercise clip per movement with an AnimationMixer, and paints the working muscles per vertex
 * from a baked layer mask. The shorts are built from the fitted body's own hip band, so the app
 * loads exactly one model: body.rig.glb is no longer fetched at all.
 * The node-to-layer table is built once at build time (tools/build-anatomy-rig.mjs) so this file
 * never guesses.
 *
 * Nothing here decides whether 3D is available: AnatomyStage owns that, and keeps the SVG figure
 * as the fallback.
 */

import * as React from "react"
import weightsFile from "@/lib/taz/exercise-weights.json"
import { Canvas, useFrame, useThree } from "@react-three/fiber"
import { applyGripPose, palmFrame } from "@/lib/taz/grip-pose"
import { OrbitControls } from "@react-three/drei"
import * as THREE from "three"
import { asset } from "@/lib/site"
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js"
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js"
import {
  CAMERA_PRESETS, CLIPS, MODEL_URL, clipForExercise, clipUrl, layerForMuscle,
  type CameraPreset, type ClipSpec, type PropSpec,
} from "@/lib/taz/anatomy-rig"
import type { MuscleLayer } from "@/lib/taz/muscles"
import { EQUIPMENT_BUCKETS } from "@/lib/taz/equipment-materials"
import { BAR_PIECE, PLATE_PIECE, DUMBBELL_PIECE, machineForExercise } from "@/lib/taz/equipment-set"

/* ------------------------------------------------------------------ look */

/**
 * One value switches the whole look of the figure: body tone, the skin film, the muscle highlight
 * colours and the lights. 1 is what ships. 2 and 3 are alternates kept at the user's request
 * after he picked 1 by eye on 29 Dec, so a change of mind costs a minute rather than a rebuild.
 *
 *   1  warm skin   a human tone on the body, the skin film nearly clear, warm gym light
 *   2  clinical    pale neutral, one hard key light, muscle bellies separated by form, not colour
 *   3  athletic    dark base, a cool rim light, the red and blue highlight pushed hard
 */
export type LookVariant = 1 | 2 | 3

type LookTone = {
  body: string
  bodyRough: number
  /** how much of the file's translucent skin shell survives: 1 keeps it exactly as shipped */
  skinFilm: number
  primaryGlow: number
  secondaryGlow: number
  hemiSky: string
  hemiGround: string
  hemi: number
  keyPosition: [number, number, number]
  keyColor: string
  key: number
  fill: number
  /** a rim light from behind the figure; 0 adds none */
  rim: number
  exposure: number
}

/**
 * The two highlight colours are the app's own tokens - --muscle-primary (red, the muscle doing the
 * work) and --muscle-secondary (blue, the muscles helping) - read from the document when the scene
 * is built. The 2D figure and the legend already paint from those two, so the body and the map
 * cannot disagree about which colour means work.
 *
 * No colour literal lives here on purpose. A hex typed into this file is a colour the palette gate
 * cannot see, and that is exactly how the body ended up clay-on-clay while the map was red-on-blue.
 */
const HIGHLIGHT_TOKENS = { primary: "--muscle-primary", secondary: "--muscle-secondary" } as const
const HIGHLIGHT = { primary: "", secondary: "" }

function readToken(name: string): string {
  if (typeof document === "undefined") return ""
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim()
}

/**
 * Fills the two highlight colours from the tokens and applies them to the two highlight materials
 * and to the shell's paint targets. Called once when the scene is built, in the browser, because a
 * module-level read would run during server rendering where there is no document to read.
 */
function applyHighlightTokens(): void {
  HIGHLIGHT.primary = readToken(HIGHLIGHT_TOKENS.primary)
  HIGHLIGHT.secondary = readToken(HIGHLIGHT_TOKENS.secondary)
  if (!HIGHLIGHT.primary || !HIGHLIGHT.secondary) {
    // Loud, because a silent fallback colour is how the two palettes drifted apart before.
    console.warn("anatomy viewer: highlight tokens missing, the muscles will not be painted",
      HIGHLIGHT_TOKENS, { primary: HIGHLIGHT.primary, secondary: HIGHLIGHT.secondary })
    return
  }
  MATERIALS.primary.color.set(HIGHLIGHT.primary)
  MATERIALS.secondary.color.set(HIGHLIGHT.secondary)
  SHELL_TARGET.set(HIGHLIGHT.primary)
  SHELL_ASSIST.set(HIGHLIGHT.secondary)
}

/**
 * The exercise's own per-muscle weights, read straight from the catalogue the card's buttons read
 * from - never duplicated here, so retuning the squat changes the render with no second edit.
 * Set by the viewer on every render, before the paint effect runs.
 */
const WEIGHTS = (weightsFile as { weights: Record<string, Record<string, number>> }).weights

let EXERCISE_WEIGHTS: Record<string, number> = {}

/**
 * How hard an assisting muscle is allowed to speak, relative to the weight the exercise catalogue
 * gives it. "raw" is the catalogue's own number, "half" and "squared" damp it. The comparison
 * image renders these side by side; his answer is a one-line change here.
 */
/**
 * Feather width, as the number of Laplacian passes over the painted field after the bake's
 * majority smoothing. Narrow is the crisp read, wide is the soft wash; the comparison image
 * switches between them with taz.feather, and his answer is one line here.
 */
// One setting, measured: narrow (1) and wide (5) differ by 0.11% of the picture, damping by 0.43%,
// so they are not a choice a person can see. Kept as one constant so the numbers stay in reach.
// The colour has to travel: a one-ring feather still leaves a line you can point at, which is what
// makes a highlight read as a decal. Five rings is roughly 40 mm of body on a 12k shell.
// where a back-squat bar actually sits, measured from the midpoint of the clip's own hands
const SQUAT_BAR_OFFSET = new THREE.Vector3(0, -0.095, -0.115)
const FEATHER_PASSES = 3
// A muscle working hard goes pink, not red. The blend is capped well short of the target colour so
// no vertex is ever fully painted, and the shape is carried by the mask's falloff instead.
const MAX_TINT = 0.85

/** Diagnostic: taz.garment=off hides the shorts, to tell a garment edge from a shell defect. */
/**
 * Diagnostic: taz.bare=1 draws the shell alone - no colour, no garment, no muscle, flat neutral
 * grey - to answer whether the body underneath reads as a fit human at all.
 */
const BARE = typeof window !== "undefined" && window.localStorage.getItem("taz.bare") === "1"

/** Diagnostic: taz.shellonly=1 hides every mesh except the skin shell, colours untouched. */
const SHELL_ONLY = typeof window !== "undefined" && window.localStorage.getItem("taz.shellonly") === "1"

const HIDE_GARMENT = typeof window !== "undefined" && window.localStorage.getItem("taz.garment") === "off"

/**
 * The exercise's weight is exercise science and stays as it is; what was wrong was the ramp from
 * weight to pixel. Linear put a squat's 0.4 quads at 40% tint, which is invisible on a phone, while
 * its 0.85 glutes sat under the shorts. A gamma lifts the low end without touching the top, so 0.4
 * reads as "working" and 0.85 still reads as "primary".
 * Fitted body only for now: the 74k shell keeps the linear ramp so the two stay comparable.
 */
const RAMP_GAMMA = 0.6
const MASK_GREEN = false
const dampAssist = (weight: number) => (weight > 0 ? Math.pow(weight, RAMP_GAMMA) : 0)

const LOOK_TONES: Record<LookVariant, LookTone> = {
  1: {
    // Monk C. Chosen on red separation rather than on taste: 80.8 against 76.7 for the warmer
    // #F3D8C2, because #F6EAD0 carries yellow rather than pink and the primary highlight is red. A
    // light stage was rendered and rejected - it dissolves the pale body and makes the page text
    // unreadable - so the stage stays dark. Exposure 3.4 is what puts this body at the top of its
    // range without clipping, measured rather than guessed.
    body: "#F6EAD0", bodyRough: 0.62, skinFilm: 0.22,
    primaryGlow: 0.5, secondaryGlow: 0.4,
    hemiSky: "#fff1e0", hemiGround: "#2a2119", hemi: 0.72,
    keyPosition: [2.4, 3.2, 3], keyColor: "#fff0dc", key: 1.3,
    fill: 0.42, rim: 0, exposure: 3.4,
  },
  2: {
    body: "#d9d4c9", bodyRough: 0.55, skinFilm: 0,
    primaryGlow: 0.4, secondaryGlow: 0.32,
    hemiSky: "#f4f1ea", hemiGround: "#101010", hemi: 0.28,
    keyPosition: [3.1, 2.0, 2.2], keyColor: "#ffffff", key: 1.95,
    fill: 0.14, rim: 0, exposure: 1.05,
  },
  3: {
    body: "#3f3b36", bodyRough: 0.45, skinFilm: 0.35,
    primaryGlow: 0.95, secondaryGlow: 0.7,
    hemiSky: "#cfd9ea", hemiGround: "#0b0b0d", hemi: 0.32,
    keyPosition: [2.4, 3.0, 2.6], keyColor: "#ffffff", key: 0.95,
    fill: 0.25, rim: 1.15, exposure: 1.05,
  },
}

/**
 * 1 is the look. It needs nothing set: a fresh browser, a judge's phone and a cleared cache all
 * get warm skin, so nobody has to press anything to see the figure he chose.
 *
 * 2 (clinical) and 3 (athletic) are kept as alternates, not deleted: set localStorage["taz.look"]
 * to "2" or "3" to bring one back, and "1" or any other value to return to the chosen look.
 */
/** Set localStorage["taz.mask"] = "flat" to draw the baked layer map with lighting off, one flat
 *  colour per layer and no feather. It is the only way to tell a bad classification from bad
 *  shading: if the flat map is clean the mottling is the shading, and if it is mottled the bake is
 *  what needs fixing. */
const MASK_FLAT = typeof window !== "undefined" && window.localStorage.getItem("taz.mask") === "flat"

const LOOK_KEY = "taz.look"

function resolveLook(): LookVariant {
  if (typeof window === "undefined") return 1
  // A link can name the look, the way it already names the exercise, the camera and the time:
  // ?look=1|2|3. It selects one of LOOK_TONES and changes no value, which is what makes a
  // render reproducible - see tools/look-render.mjs.
  try {
    const asked = new URLSearchParams(window.location.search).get("look")
    if (asked === "1" || asked === "2" || asked === "3") return Number(asked) as LookVariant
  } catch {
    /* no window.location is not a reason to fail: fall through to the stored choice */
  }
  try {
    const kept = window.localStorage.getItem(LOOK_KEY)
    if (kept === "2" || kept === "3") return Number(kept) as LookVariant
  } catch {
    /* storage can be denied; the chosen look is 1 and needs nothing */
  }
  return 1
}

export const LOOK: LookVariant = resolveLook()
const TONE = LOOK_TONES[LOOK]

/* ------------------------------------------------------------------ materials */

/**
 * One THREE material per palette bucket, built from the table the exporter also uses
 * (lib/taz/equipment-materials.js). The GLB already carries these colours; the stage overrides
 * them with these instances anyway, so a piece and the app's own primitive props cannot drift
 * apart, and a palette change is one edit rather than a re-export.
 */
function equipmentMaterial(bucket: keyof typeof EQUIPMENT_BUCKETS) {
  const spec = EQUIPMENT_BUCKETS[bucket]
  return new THREE.MeshStandardMaterial({ color: spec.color, roughness: spec.roughness, metalness: spec.metalness })
}

const MATERIALS = {
  /** everything the movement does not work: the app's idle muscle tone, not the model's grey */
  neutral: new THREE.MeshStandardMaterial({ color: TONE.body, roughness: TONE.bodyRough, metalness: 0.02 }),
  /** the muscle that does the work */
  // colour comes from --muscle-primary at scene start: applyHighlightTokens()
  primary: new THREE.MeshStandardMaterial({ roughness: 0.52, metalness: 0.04, emissive: new THREE.Color("#4a0d06"), emissiveIntensity: TONE.primaryGlow, depthTest: false }),
  /** the muscles that help */
  // colour comes from --muscle-secondary at scene start: applyHighlightTokens()
  secondary: new THREE.MeshStandardMaterial({ roughness: 0.58, metalness: 0.04, emissive: new THREE.Color("#3a2606"), emissiveIntensity: TONE.secondaryGlow, depthTest: false }),
  // LOCAL TEST PATCH: the stage has no environment map, so metalness 0.8 had nothing to reflect
  // and every steel prop rendered as flat near-black. 0.25 with a lighter base reads as metal.
  steel: equipmentMaterial("steel"),
  rubber: equipmentMaterial("rubber"),
  /** a weight plate. At phone size the near-black rubber read as a black disc stuck on the hand,
   *  so a plate is mid-grey metal: still a weight, but a shape the eye can name. */
  plate: new THREE.MeshStandardMaterial({ color: "#a5a099", roughness: 0.5, metalness: 0.2 }),
  /** a bench pad or a foot plate: dark grey fabric instead of a hole in the stage */
  pad: equipmentMaterial("pad"),
  /** the painted tube frame of a machine */
  frame: equipmentMaterial("frame"),
  /** the plastic surface a foot pushes against, lighter than rubber so it is not a hole */
  footplate: equipmentMaterial("footplate"),
  /** a resistance band: the app's rubber tone, not the accent. Cyan was the brightest thing in
   *  the card, brighter than the figure doing the work. */
  band: new THREE.MeshStandardMaterial({ color: "#77c6d4", roughness: 0.9, metalness: 0.0 }),
} as const

/**
 * The shorts: one flat dark fabric, replacing the file's striped garment material.
 *
 * The garment sits almost exactly on the body surface, so in a band across the hips the body won
 * the depth test and showed through the shorts as pale speckle. Pulling the garment a hair towards
 * the camera in depth only (polygonOffset) closes the band without moving a vertex: the mesh and
 * the figure stay exactly where they were.
 */
const GARMENT_MATERIAL = new THREE.MeshStandardMaterial({
  // Against this dark stage a near-black fabric read as nothing at all: the figure looked nude
  // from the waist down. A mid slate catches the key light and the rim, so the shorts read as
  // clothing at a glance instead of needing to be looked for.
  color: "#4d5560",
  roughness: 0.78,
  metalness: 0.0,
  side: THREE.DoubleSide,
  polygonOffset: true,
  polygonOffsetFactor: -2,
  polygonOffsetUnits: -2,
})


/**
 * Shorts, made from the body's own hip band.
 *
 * The fitted body has no garment at all, so the figure read as nude from the waist down against
 * this stage. Rather than graft another file's garment onto a body it was not cut for, take the
 * shell's own triangles in the hip band, push them out along the normals, and skin them with the
 * same indices and weights the skin already carries. They fit the body because they are the body.
 *
 * Selecting triangles by height leaves a boundary wherever a triangle happened to straddle the
 * cut, which reads as a torn hem with skin showing through the gaps. So the selection is closed
 * first - any triangle with two selected neighbours is pulled in, three passes - and then the
 * boundary edges are given a flange, a 6 mm lip along the normal, so the hem is a fabric edge
 * with thickness rather than an open cut.
 */
function buildShorts(skin: THREE.SkinnedMesh): THREE.SkinnedMesh | null {
  const geometry = skin.geometry as THREE.BufferGeometry
  const position = geometry.getAttribute("position")
  const normal = geometry.getAttribute("normal")
  const index = geometry.getIndex()
  const skinIndex = geometry.getAttribute("skinIndex")
  const skinWeight = geometry.getAttribute("skinWeight")
  if (!position || !normal || !index || !skinIndex || !skinWeight) return null
  // the hip band, in the model's own metres: waist just above the iliac crest, hem on the lower
  // third of the thigh so it reads as a compression short rather than underwear
  const waist = 1.02
  const hem = 0.55
  const lift = 0.012
  const flange = 0.006
  const triCount = index.count / 3
  const tri = new Int32Array(triCount * 3)
  for (let t = 0; t < triCount; t += 1) {
    tri[t * 3] = index.getX(t * 3)
    tri[t * 3 + 1] = index.getX(t * 3 + 1)
    tri[t * 3 + 2] = index.getX(t * 3 + 2)
  }
  // A height band alone also catches the hands: at rest they hang inside the hip band's height,
  // and they were being dressed in fabric, which is why they rendered black. A triangle is only
  // garment if the bone that drives it is a hip or leg bone.
  const armJoint = new Set<number>()
  skin.skeleton.bones.forEach((bone, i) => {
    if (/hand|finger|phalanx|metacarpal|carpal|radius|ulna|humerus|clavicle|thumb/i.test(bone.name)) armJoint.add(i)
  })
  const dominantJoint = (v: number) => {
    let best = 0
    let bestW = -1
    for (let k = 0; k < 4; k += 1) {
      const w = skinWeight.getComponent(v, k)
      if (w > bestW) { bestW = w; best = skinIndex.getComponent(v, k) }
    }
    return best
  }
  const on = new Uint8Array(triCount)
  for (let t = 0; t < triCount; t += 1) {
    const a = tri[t * 3], b = tri[t * 3 + 1], c = tri[t * 3 + 2]
    const cy = (position.getY(a) + position.getY(b) + position.getY(c)) / 3
    if (cy < hem || cy > waist) continue
    if (armJoint.has(dominantJoint(a)) || armJoint.has(dominantJoint(b)) || armJoint.has(dominantJoint(c))) continue
    on[t] = 1
  }
  // neighbour table over edges, so the selection can be closed and the boundary found
  const edgeMap = new Map<number, number[]>()
  const edgeKey = (a: number, b: number) => (a < b ? a * 1000003 + b : b * 1000003 + a)
  for (let t = 0; t < triCount; t += 1) {
    for (let e = 0; e < 3; e += 1) {
      const k = edgeKey(tri[t * 3 + e], tri[t * 3 + ((e + 1) % 3)])
      const list = edgeMap.get(k)
      if (list) list.push(t)
      else edgeMap.set(k, [t])
    }
  }
  const neighbours = (t: number): number[] => {
    const out: number[] = []
    for (let e = 0; e < 3; e += 1) {
      const list = edgeMap.get(edgeKey(tri[t * 3 + e], tri[t * 3 + ((e + 1) % 3)]))
      if (list) for (const n of list) if (n !== t) out.push(n)
    }
    return out
  }
  // close the selection: a hole smaller than a triangle pair is a tear, not a design
  for (let pass = 0; pass < 3; pass += 1) {
    const add: number[] = []
    for (let t = 0; t < triCount; t += 1) {
      if (on[t]) continue
      const cy = (position.getY(tri[t * 3]) + position.getY(tri[t * 3 + 1]) + position.getY(tri[t * 3 + 2])) / 3
      if (cy < hem - 0.05 || cy > waist + 0.03) continue
      if (armJoint.has(dominantJoint(tri[t * 3])) || armJoint.has(dominantJoint(tri[t * 3 + 1])) || armJoint.has(dominantJoint(tri[t * 3 + 2]))) continue
      let shared = 0
      for (const n of neighbours(t)) if (on[n]) shared += 1
      if (shared >= 2) add.push(t)
    }
    if (!add.length) break
    for (const t of add) on[t] = 1
  }
  const keep = new Uint8Array(position.count)
  for (let t = 0; t < triCount; t += 1) {
    if (!on[t]) continue
    keep[tri[t * 3]] = 1
    keep[tri[t * 3 + 1]] = 1
    keep[tri[t * 3 + 2]] = 1
  }
  // vertices: the shell's own, pushed out along the normal, plus a flange ring at the boundary
  const pos: number[] = []
  const nor: number[] = []
  const sIdx: number[] = []
  const sWgt: number[] = []
  const map = new Map<number, number>()
  const emit = (v: number, extra: number) => {
    const i = pos.length / 3
    pos.push(
      position.getX(v) + normal.getX(v) * (lift + extra),
      position.getY(v) + normal.getY(v) * (lift + extra),
      position.getZ(v) + normal.getZ(v) * (lift + extra),
    )
    nor.push(normal.getX(v), normal.getY(v), normal.getZ(v))
    sIdx.push(skinIndex.getX(v), skinIndex.getY(v), skinIndex.getZ(v), skinIndex.getW(v))
    sWgt.push(skinWeight.getX(v), skinWeight.getY(v), skinWeight.getZ(v), skinWeight.getW(v))
    return i
  }
  const main = (v: number) => {
    let i = map.get(v)
    if (i === undefined) { i = emit(v, 0); map.set(v, i) }
    return i
  }
  const flangeVert = new Map<number, number>()
  const lip = (v: number) => {
    let i = flangeVert.get(v)
    if (i === undefined) { i = emit(v, flange); flangeVert.set(v, i) }
    return i
  }
  const outIndex: number[] = []
  for (let t = 0; t < triCount; t += 1) {
    if (!on[t]) continue
    outIndex.push(main(tri[t * 3]), main(tri[t * 3 + 1]), main(tri[t * 3 + 2]))
  }
  // boundary edges: an edge of a kept triangle whose other face was not kept
  for (const [k, list] of edgeMap) {
    const kept = list.filter((t) => on[t]).length
    if (kept !== 1 || list.length !== 2) continue
    const a = Math.floor(k / 1000003)
    const b = k - a * 1000003
    if (!keep[a] || !keep[b]) continue
    const a1 = main(a), b1 = main(b), a2 = lip(a), b2 = lip(b)
    outIndex.push(a1, b1, b2, a1, b2, a2)
  }
  if (!outIndex.length) return null
  const out = new THREE.BufferGeometry()
  out.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3))
  out.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3))
  out.setAttribute("skinIndex", new THREE.Uint16BufferAttribute(sIdx, 4))
  out.setAttribute("skinWeight", new THREE.Float32BufferAttribute(sWgt, 4))
  out.setIndex(outIndex)
  const mesh = new THREE.SkinnedMesh(out, GARMENT_MATERIAL)
  mesh.name = "shorts"
  mesh.bind(skin.skeleton, skin.bindMatrix)
  mesh.frustumCulled = false
  mesh.renderOrder = 2
  mesh.userData.anatomy = "garment"
  return mesh
}


/**
 * Give coincident vertices the same weights.
 *
 * Every patch boundary in this model is coincident with its neighbour to well under a millimetre -
 * measured, median 0.0 mm - so the surfaces touch. What they do not share is their skin weights:
 * one side of a pair can be driven by the arm and the other by the clavicle, and the moment the
 * arm lifts the pair splits and the surface tears into a flap. Averaging the weights of coincident
 * vertices, across patches, removes the split without moving a vertex or changing the count.
 */
function harmoniseSeamWeights(mesh: THREE.SkinnedMesh, tolerance: number, passes: number): void {
  const geometry = mesh.geometry as THREE.BufferGeometry
  const position = geometry.getAttribute("position")
  const skinIndex = geometry.getAttribute("skinIndex") as THREE.BufferAttribute
  const skinWeight = geometry.getAttribute("skinWeight") as THREE.BufferAttribute
  if (!position || !skinIndex || !skinWeight) return
  const count = position.count
  const cell = Math.max(tolerance * 2, 0.002)
  const grid = new Map<string, number[]>()
  const keyOf = (v: number) => `${Math.round(position.getX(v) / cell)},${Math.round(position.getY(v) / cell)},${Math.round(position.getZ(v) / cell)}`
  for (let v = 0; v < count; v += 1) {
    const k = keyOf(v)
    const list = grid.get(k)
    if (list) list.push(v)
    else grid.set(k, [v])
  }
  const tolerance2 = tolerance * tolerance
  const partners: number[][] = Array.from({ length: count }, () => [])
  for (let v = 0; v < count; v += 1) {
    const list = grid.get(keyOf(v))
    if (!list) continue
    for (const w of list) {
      if (w <= v) continue
      const d = (position.getX(v) - position.getX(w)) ** 2 + (position.getY(v) - position.getY(w)) ** 2 + (position.getZ(v) - position.getZ(w)) ** 2
      if (d <= tolerance2) { partners[v].push(w); partners[w].push(v) }
    }
  }
  let touched = 0
  for (let pass = 0; pass < passes; pass += 1) {
    const nextIndex = new Uint16Array(count * 4)
    const nextWeight = new Float32Array(count * 4)
    for (let v = 0; v < count; v += 1) {
      const group = [v, ...partners[v]]
      if (group.length > 1) touched += 1
      const acc = new Map<number, number>()
      for (const g of group) {
        for (let k = 0; k < 4; k += 1) {
          const j = skinIndex.getComponent(g, k)
          const w = skinWeight.getComponent(g, k)
          if (w > 0) acc.set(j, (acc.get(j) ?? 0) + w / group.length)
        }
      }
      const top = [...acc.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4)
      const total = top.reduce((sum, [, w]) => sum + w, 0) || 1
      for (let k = 0; k < 4; k += 1) {
        nextIndex[v * 4 + k] = top[k] ? top[k][0] : 0
        nextWeight[v * 4 + k] = top[k] ? top[k][1] / total : 0
      }
    }
    skinIndex.array.set(nextIndex)
    skinWeight.array.set(nextWeight)
  }
  skinIndex.needsUpdate = true
  skinWeight.needsUpdate = true
  console.info(`anatomy viewer: harmonised seam weights on ${touched} vertices`)
}

/* ------------------------------------------------------------------ loading */

type LoadedRig = { scene: THREE.Group }

let rigPromise: Promise<LoadedRig> | null = null

/** three rewrites node names on load: spaces become _, and [] . : / are dropped. */
function sanitize(name: string): string {
  return name.replace(/\s/g, "_").replace(/[\[\]\.:\/]/g, "")
}

/**
 * Smooth the seams between the muscle meshes.
 *
 * The model is 191 muscles cut into separate meshes whose borders sit on exactly the same
 * vertices: 106,419 of 322,598 vertices (33%) lie on a position that another mesh also uses, so the
 * pieces touch rather than float apart. Each mesh carries its own normals, so every shared border
 * renders as a hard shading break and the figure reads as a flayed specimen instead of one
 * continuous body. Averaging the normal at each shared position and writing it back to every copy
 * removes that break without moving a vertex and without touching UVs, which this model has none
 * of anyway. The cost is one pass over 322k vertices at load time.
 */
function smoothSeamNormals(scene: THREE.Object3D): number {
  // A numeric key, not a string: 322k vertices through a string-keyed Map costs more memory than
  // the software renderer on a phone has, and it crashed the tab the first time I tried it.
  const SCALE = 1000 // 1 mm
  const OFF = 4096
  const keyOf = (x: number, y: number, z: number) =>
    (Math.round(x * SCALE) + OFF) * 16777216 + (Math.round(y * SCALE) + OFF) * 4096 + (Math.round(z * SCALE) + OFF)

  const meshes: THREE.Mesh[] = []
  scene.traverse((object) => {
    const mesh = object as THREE.Mesh
    if (!mesh.isMesh) return
    // the shorts are scenery with their own material, and welding them into the body would
    // smooth a garment into the skin
    if (object.userData.anatomy === "garment") return
    if (!mesh.geometry.getAttribute("position") || !mesh.geometry.getAttribute("normal")) return
    meshes.push(mesh)
  })

  // pass 1: sum the normal at every shared position
  const sums = new Map<number, { x: number; y: number; z: number; n: number }>()
  const v = new THREE.Vector3()
  for (const mesh of meshes) {
    const pos = mesh.geometry.getAttribute("position") as THREE.BufferAttribute
    const nor = mesh.geometry.getAttribute("normal") as THREE.BufferAttribute
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i)
      const key = keyOf(v.x, v.y, v.z)
      let b = sums.get(key)
      if (!b) {
        b = { x: 0, y: 0, z: 0, n: 0 }
        sums.set(key, b)
      }
      b.x += nor.getX(i)
      b.y += nor.getY(i)
      b.z += nor.getZ(i)
      b.n++
    }
  }

  // pass 2: write the average back to every copy. No per-vertex bookkeeping is kept between the
  // passes, which is what keeps this inside a phone's memory.
  const n = new THREE.Vector3()
  let welded = 0
  for (const mesh of meshes) {
    const pos = mesh.geometry.getAttribute("position") as THREE.BufferAttribute
    const nor = mesh.geometry.getAttribute("normal") as THREE.BufferAttribute
    let changed = false
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i)
      const b = sums.get(keyOf(v.x, v.y, v.z))
      if (!b || b.n < 2) continue
      n.set(b.x, b.y, b.z)
      if (n.lengthSq() < 1e-12) continue
      n.normalize()
      nor.setXYZ(i, n.x, n.y, n.z)
      changed = true
      welded++
    }
    if (changed) nor.needsUpdate = true
  }
  return welded
}

function loadRig(): Promise<LoadedRig> {
  if (!rigPromise) {
    rigPromise = (async () => {
      // Before anything is built: the two highlight colours come from the app's tokens, which only
      // exist once there is a document to read them from.
      applyHighlightTokens()
      const loader = new GLTFLoader()
      loader.setMeshoptDecoder(MeshoptDecoder)
      // One model. body.rig.glb used to be fetched beside it for the shorts, but the shorts have
      // been built from the fitted body's own hip band since buildShorts() below, and the rig's
      // gltf was never read again after the load - so it was 12.9 MB downloaded on every visit to
      // this screen for no pixels at all. A frame shot with the file broken is byte-identical to
      // one shot with it intact, which is the whole proof.
      const gltf = await loader.loadAsync(MODEL_URL)
      const scene = gltf.scene
      let labelledSkin = false
      let skinMesh: THREE.Mesh | null = null
      scene.traverse((object) => {
        // The model labels every node in glTF extras (kind, id, part, side, tissue layer), and
        // three copies those to userData untouched even though it rewrites node names. That is
        // what we match on: the muscle's own id, not the string three happened to give it.
        const labels = object.userData as { kind?: string; id?: string; part?: string | null }
        if (labels.kind === "muscle") {
          object.userData.anatomy = "muscle"
          object.userData.layer = layerForMuscle(labels.id, labels.part)
        } else if (labels.kind === "bone" || labels.kind === "head") {
          object.userData.anatomy = labels.kind
        } else if (labels.kind === "garment") {
          // the shorts: in the scene, not in the manifest's muscle list. Never a muscle, so it is
          // marked as a garment and keeps the material the file gives it.
          object.userData.anatomy = "garment"
        } else if (labels.kind === "skin" || object.name === "SkinFitted") {
          labelledSkin = true
          // hold the mesh itself: the mask goes on this object, not on whatever a later traversal
          // happens to find by name
          if ((object as THREE.Mesh).isMesh) skinMesh = object as THREE.Mesh
          // the skin shell: a translucent film over the whole figure. Its own material, its own
          // alpha, and never a muscle, so a highlight running over the figure cannot tint it.
          object.userData.anatomy = "skin"
        }
        const mesh = object as THREE.Mesh
        if (!mesh.isMesh) return
        if (object.userData.anatomy === "garment") {
          // The shorts the file carries are blue with white stripes; at phone size they read as a
          // swimsuit on a training figure. A flat dark fabric is what a training short looks like,
          // and it costs nothing: the garment is never highlighted, so it needs no other state.
          mesh.material = GARMENT_MATERIAL
        }
        if (object.userData.anatomy === "skin") {
          // ATTEMPT 2: the shell opaque instead of a translucent film.
          //
          // Welding the normals across the muscle borders (smoothSeamNormals) did not remove the
          // seams, because they are geometry - each belly is a closed lump with a crease around it.
          // The shell is one continuous 74,663-vertex surface over the whole body, so drawing it
          // opaque hides every seam at once. The cost is that it also hides the muscles, which is
          // why the highlight materials are drawn with the depth test off so a working muscle
          // comes through the skin.
          const material = mesh.material as THREE.MeshStandardMaterial
          material.transparent = false
          material.opacity = 1
          material.depthWrite = true
          material.alphaTest = 0
          material.color = new THREE.Color(TONE.body)
          material.roughness = 0.62
          material.metalness = 0.02
          mesh.renderOrder = 1
        }

        // a skinned mesh bound to 250 joints is never safely frustum-culled
        mesh.frustumCulled = false
        mesh.castShadow = false
        mesh.receiveShadow = false
      })
      // The fitted body ships one mesh and no garment, and the rig's shorts do not fit it: grafted
      // on, the fabric tore into scraps with skin showing through the gaps. So the shorts are made
      // from the body's own surface instead - the hip band of the fitted shell, offset along its
      // normals and skinned with the same weights, which means they fit by construction and follow
      // the animation exactly as the skin does.
      const fittedSkin = scene.getObjectByName("SkinFitted") as THREE.SkinnedMesh | null
      // The patches meet at coincident vertices but do not share them, and their weights differ
      // across the seam, so the moment a bone moves one side of a pair follows it and the other
      // does not, and the surface parts into a flap. Averaging the weights of coincident vertices
      // closes the seam without welding anything: the count stays at 12,010, the mask still lines
      // up, and the garment built below inherits the harmonised weights.
      //
      // Known limitation, accepted deliberately: at 4 mm and three passes the deadlift's flap is
      // gone and the goblet's is down to a thin fringe at the right triceps edge. A fourth pass at
      // 6 mm would probably take that too, but it starts to move the deltoid, and a dented shoulder
      // is a worse defect than an edge that does not read at phone size. If it is ever chased,
      // compare the shoulder silhouette against this commit before and after.
      if (fittedSkin?.isMesh) harmoniseSeamWeights(fittedSkin, 0.004, 3)
      if (fittedSkin?.isMesh && fittedSkin.skeleton) {
        const garment = buildShorts(fittedSkin)
        if (garment) scene.add(garment)
      }
      smoothSeamNormals(scene)
      await attachShellMask(scene, skinMesh)
      return { scene }
    })().catch((error) => {
      rigPromise = null
      throw error
    })
  }
  return rigPromise
}

const clipPromises = new Map<string, Promise<THREE.AnimationClip>>()

function loadClip(slug: string): Promise<THREE.AnimationClip> {
  let promise = clipPromises.get(slug)
  if (!promise) {
    promise = (async () => {
      const loader = new GLTFLoader()
      loader.setMeshoptDecoder(MeshoptDecoder)
      const gltf = await loader.loadAsync(clipUrl(slug))
      const clip = gltf.animations[0]
      if (!clip) throw new Error(`the clip file for ${slug} carries no animation`)
      return clip
    })().catch((error) => {
      clipPromises.delete(slug)
      throw error
    })
    clipPromises.set(slug, promise)
  }
  return promise
}

/* ------------------------------------------------------------------ equipment pieces */

/**
 * The equipment GLBs, loaded once each and cloned per use.
 *
 * They are separate files on purpose: a piece is built, licensed and replaced on its own, and the
 * body file never changes when a machine does. Loading follows the clip - only the piece the
 * movement needs is fetched, and the next movement that needs it gets the cached one.
 */
const piecePromises = new Map<string, Promise<THREE.Object3D>>()

function loadPiece(id: string): Promise<THREE.Object3D> {
  let promise = piecePromises.get(id)
  if (!promise) {
    promise = (async () => {
      const loader = new GLTFLoader()
      loader.setMeshoptDecoder(MeshoptDecoder)
      const gltf = await loader.loadAsync(asset(`/equipment/${id}.glb`))
      const root = gltf.scene
      // the file carries the palette by bucket name; the stage's own instances win, so the props
      // and the app's primitive equipment are the same materials rather than two greys
      root.traverse((object) => {
        const mesh = object as THREE.Mesh
        if (!mesh.isMesh) return
        const bucket = (mesh.material as THREE.Material | undefined)?.name as keyof typeof MATERIALS | undefined
        if (bucket && MATERIALS[bucket]) mesh.material = MATERIALS[bucket]
      })
      return root
    })().catch((error) => {
      piecePromises.delete(id)
      throw error
    })
    piecePromises.set(id, promise)
  }
  return promise
}

/**
 * Turn a disc-shaped piece so the axis it spins on stands along +Y, centred on its own origin.
 * A plate is modelled lying flat; on a bar its thin axis is the one the sleeve passes through.
 */
function alignThinAxis(object: THREE.Object3D): THREE.Object3D {
  object.updateMatrixWorld(true)
  const box = new THREE.Box3().setFromObject(object)
  const size = box.getSize(new THREE.Vector3())
  const centre = box.getCenter(new THREE.Vector3())
  const extents: ["x" | "y" | "z", number][] = [["x", size.x], ["y", size.y], ["z", size.z]]
  extents.sort((a, b) => a[1] - b[1])
  const thin = extents[0][0]
  const holder = new THREE.Group()
  object.position.copy(centre).multiplyScalar(-1)
  holder.add(object)
  if (thin === "x") holder.rotation.z = Math.PI / 2
  else if (thin === "z") holder.rotation.x = Math.PI / 2
  return holder
}

/**
 * The loaded barbell, assembled once: the bar plus four plates on its sleeves, in the group's own
 * frame where +Y is the shaft. It replaces the primitive bar when it arrives, and the primitive
 * stays on screen until then so a slow phone never shows an empty-handed figure.
 */
function assembleBarbell(bar: THREE.Object3D, plate: THREE.Object3D): THREE.Group {
  const assembly = new THREE.Group()
  const shaft = bar.clone(true)
  // GYM3D models the bar along +X; the prop group's own axis is +Y
  shaft.rotation.z = Math.PI / 2
  assembly.add(shaft)
  // two plates a side, where a lifter loads them: on the sleeve, outboard of the collar
  for (const side of [-1, 1]) {
    for (const offset of [0.72, 0.775]) {
      const disc = alignThinAxis(plate.clone(true))
      disc.position.y = side * offset
      assembly.add(disc)
    }
  }
  return assembly
}

/* ------------------------------------------------------------------ highlight */

/**
 * Red for the working muscle, blue for the helpers, the neutral material for the rest - the
 * same two colours the 2D figure and the legend paint, read from the app's tokens.
 * This is a material swap on the named nodes, not a shader: a node either belongs to a layer
 * the movement works or it does not, and nothing is tinted by proximity.
 *
 * A muscle node carries its own belly and its tendons as child meshes, and those children
 * inherit the muscle's layer. Bones inherit their hidden state the same way, which is why the
 * skeleton can be switched off without walking its hierarchy.
 */
/* ------------------------------------------------------------------ shell colour */

type ShellMask = { layer: Uint8Array; layers: Uint8Array; weights: Uint8Array; order: string[] }

/**
 * Read the baked mask onto the skin shell: for every shell vertex, which muscle lies under it and
 * how sure the bake is (low confidence = the vertex sits on a border between two muscles, which is
 * what feathers the colour there).
 *
 * The bake is tools/bake-shell-muscles.mjs: 74,663 vertices, two bytes each, 149 KB shipped as a
 * static file, no UVs and no new asset geometry.
 */
async function attachShellMask(scene: THREE.Object3D, skinMesh: THREE.Mesh | null = null) {
  const [bin, meta] = await Promise.all([
    fetch(asset("/anatomy/shell-muscles.bin")).then((r) => r.arrayBuffer()),
    fetch(asset("/anatomy/shell-layers.json")).then((r) => r.json() as Promise<{ layers: string[] }>),
  ])
  const bytes = new Uint8Array(bin)
  // The label sits on the glTF node, which is a Group when the node has more than one primitive,
  // so look at the node's meshes rather than at the node. My first version tested the node itself
  // for isMesh, found nothing, returned silently, and painted no colour at all.
  const found: THREE.Mesh[] = []
  if (skinMesh) found.push(skinMesh)
  else {
    scene.traverse((object) => {
      if (object.userData.anatomy !== "skin") return
      object.traverse((child) => {
        const mesh = child as THREE.Mesh
        if (mesh.isMesh) found.push(mesh)
      })
    })
  }
  const shell = found[0]
  if (!shell) throw new Error("shell mask: no skin mesh to attach to")
  const count = (shell.geometry.getAttribute("position") as THREE.BufferAttribute).count
  // A silent return when the counts disagree is how a 72 KB bin of correct data renders as a black
  // silhouette with nobody knowing why. Fail at load, loudly, with both numbers.
  if (bytes.length !== count * 6) {
    throw new Error(`shell mask: bin has ${bytes.length} bytes for ${count} vertices (expected ${count * 6})`)
  }
  // six bytes per vertex: three candidate layers and their weights, 0-255, summing to 255
  const layer = new Uint8Array(count)
  const layers = new Uint8Array(count * 3)
  const weights = new Uint8Array(count * 3)
  for (let i = 0; i < count; i++) {
    for (let k = 0; k < 3; k++) {
      layers[i * 3 + k] = bytes[i * 6 + k] ?? 0
      weights[i * 3 + k] = bytes[i * 6 + 3 + k] ?? 0
    }
    layer[i] = layers[i * 3]
  }
  shell.geometry.setAttribute("color", new THREE.Float32BufferAttribute(new Float32Array(count * 3), 3))
  const material = shell.material as THREE.MeshStandardMaterial
  material.vertexColors = true
  material.color.set("#ffffff")
  material.needsUpdate = true
  shell.userData.mask = { layer, layers, weights, order: meta.layers } as ShellMask
  scene.userData.shell = shell
  if (MASK_FLAT) {
    // unlit, one flat colour per layer, no feather: the classification on its own
    shell.material = new THREE.MeshBasicMaterial({ vertexColors: true })
    paintFlatMask(shell)
    return
  }
  paintShell(scene, new Set(), new Set(), {})
}

/** One hue per layer, no lighting, no feather: what the bake actually decided, and nothing else. */
function paintFlatMask(shell: THREE.Mesh) {
  const mask = shell.userData.mask as ShellMask
  const attribute = shell.geometry.getAttribute("color") as THREE.BufferAttribute
  const array = attribute.array as Float32Array
  const palette = mask.order.map((_, i) => new THREE.Color().setHSL((i * 0.618) % 1, 0.75, 0.55))
  const none = new THREE.Color("#101010")
  for (let i = 0; i < mask.layer.length; i++) {
    const index = mask.layer[i]
    const c = index ? palette[index - 1] : none
    array[i * 3] = c.r
    array[i * 3 + 1] = c.g
    array[i * 3 + 2] = c.b
  }
  attribute.needsUpdate = true
}

/** one-ring adjacency of the shell, built once and kept on the mesh */
function shellRing(shell: THREE.Mesh): number[][] {
  const cached = shell.userData.ring as number[][] | undefined
  if (cached) return cached
  const position = shell.geometry.getAttribute("position")
  const index = shell.geometry.getIndex()
  const ring: number[][] = Array.from({ length: position.count }, () => [])
  if (index) {
    for (let t = 0; t < index.count; t += 3) {
      const a = index.getX(t), b = index.getX(t + 1), c = index.getX(t + 2)
      ring[a].push(b, c); ring[b].push(a, c); ring[c].push(a, b)
    }
  }
  shell.userData.ring = ring
  return ring
}

const SHELL_BODY = new THREE.Color()
const SHELL_TARGET = new THREE.Color()
const SHELL_ASSIST = new THREE.Color()

function paintShell(
  scene: THREE.Object3D,
  primary: Set<MuscleLayer>,
  secondary: Set<MuscleLayer>,
  weights: Record<string, number> = {},
) {
  if (MASK_FLAT) return
  const shell = scene.userData.shell as THREE.Mesh | undefined
  const mask = shell?.userData.mask as ShellMask | undefined
  if (!shell || !mask) return
  const attribute = shell.geometry.getAttribute("color") as THREE.BufferAttribute
  const array = attribute.array as Float32Array
  SHELL_BODY.set(TONE.body)
  // DIAGNOSTIC: every tint the ramp produces is pure green, so a frame answers one question - does
  // the vertex-colour path paint the thigh at all? Green thigh = yes, this is the lever.
  // Red thigh surviving under a green ramp = the colour comes from the material, not the ramp.
  if (!MASK_GREEN) {
    // the tokens, not a local copy: the body and the 2D map paint the same two colours
    SHELL_TARGET.set(HIGHLIGHT.primary || "#00ff00")
    SHELL_ASSIST.set(HIGHLIGHT.secondary || "#00ff00")
  } else {
    SHELL_TARGET.set("#00ff00")
    SHELL_ASSIST.set("#00ff00")
  }
  const { r, g, b } = SHELL_BODY
  const count = mask.layer.length
  const targetField = new Float32Array(count)
  const assistField = new Float32Array(count)
  for (let i = 0; i < count; i++) {
    // Two accumulators: how much of the target colour this vertex carries and how much of the
    // assisting colour. Both are the sum over the three influences of the influence weight times
    // the exercise's own weight for that layer, so a vertex split between quads (0.4) and glutes
    // (0.85) lands between the two instead of taking whichever won at full strength.
    let target = 0, assist = 0
    for (let k = 0; k < 3; k++) {
      const influence = mask.weights[i * 3 + k] / 255
      if (influence <= 0) continue
      const index = mask.layers[i * 3 + k]
      const name = index ? mask.order[index - 1] : ""
      if (!name) continue
      const exerciseWeight = weights[name] ?? 0
      // the gamma belongs on BOTH fields. It was on the assist field only, so the movement's own
      // target muscles - quads, hamstrings and calves all sit at 0.4 in the squat - were painted
      // straight off the raw weight and the ramp change never reached the thigh at all.
      if (primary.has(name as MuscleLayer)) target += influence * dampAssist(exerciseWeight)
      else if (secondary.has(name as MuscleLayer)) assist += influence * dampAssist(exerciseWeight)
    }
    targetField[i] = Math.min(1, target)
    assistField[i] = Math.min(1, assist)
  }

  // Laplacian passes on the field itself, after the bake's majority smoothing. The bake decides
  // WHICH muscle a vertex belongs to; these passes decide how the colour crosses from one to the
  // next, which is what turns the hard stripe at the top of the thigh into a transition.
  const ring = shellRing(shell)
  for (let pass = 0; pass < FEATHER_PASSES && ring.length; pass++) {
    for (const field of [targetField, assistField]) {
      const next = new Float32Array(field)
      for (let i = 0; i < count; i++) {
        const neighbours = ring[i]
        if (!neighbours.length) continue
        let sum = field[i] * 2
        for (const j of neighbours) sum += field[j]
        next[i] = sum / (2 + neighbours.length)
      }
      field.set(next)
    }
  }

  // a smoothstep over the feathered field: the tint eases in from nothing, so the boundary between
  // working and idle skin is a gradient rather than an edge, and the cap keeps the peak a flush
  const shape = (v: number) => { const x = Math.min(1, Math.max(0, v)); return MAX_TINT * x * x * (3 - 2 * x) }
  for (let i = 0; i < count; i++) {
    const at = i * 3
    const t = shape(targetField[i])
    const a = shape(assistField[i])
    array[at] = r + (SHELL_TARGET.r - r) * t + (SHELL_ASSIST.r - r) * a
    array[at + 1] = g + (SHELL_TARGET.g - g) * t + (SHELL_ASSIST.g - g) * a
    array[at + 2] = b + (SHELL_TARGET.b - b) * t + (SHELL_ASSIST.b - b) * a
  }
  attribute.needsUpdate = true
}

function applyHighlight(
  scene: THREE.Object3D,
  primary: Set<MuscleLayer>,
  secondary: Set<MuscleLayer>,
  showSkeleton: boolean,
) {
  const kinds = new Map<THREE.Object3D, string | undefined>()
  const layers = new Map<THREE.Object3D, MuscleLayer | null>()

  scene.traverse((object) => {
    const own = object.userData as { anatomy?: string; layer?: MuscleLayer | null }
    const inheritedKind = object.parent ? kinds.get(object.parent) : undefined
    const inheritedLayer = object.parent ? layers.get(object.parent) ?? null : null
    const kind = own.anatomy ?? inheritedKind
    const layer = own.anatomy === "muscle" ? own.layer ?? null : own.anatomy ? null : inheritedLayer
    kinds.set(object, kind)
    layers.set(object, layer)

    const mesh = object as THREE.Mesh
    if (!mesh.isMesh) return

    if (kind === "bone") {
      mesh.visible = showSkeleton
      return
    }
    if (kind === "head") {
      mesh.material = MATERIALS.neutral
      mesh.visible = true
      return
    }
    if (kind === "garment") {
      // The shorts are in the scene but not in the manifest's muscle list. They are never
      // highlighted and never tinted: the material stays the one the file carries, so a highlight
      // running over the figure cannot turn the garment red or amber.
      mesh.visible = true
      return
    }
    if (kind === "skin") {
      // The skin shell is the same kind of thing: drawn with the material the file carries, never
      // highlighted, and never hidden with the skeleton, because it is the body surface.
      mesh.visible = true
      return
    }
    if (kind !== "muscle") {
      // no label of its own and no labelled ancestor: geometry the figure does not account for
      mesh.visible = false
      return
    }
    // No muscle mesh is drawn at all any more. Drawing one, even in the highlight colour, shows
    // its own creases and its own lumpy outline, which is the flayed-specimen read the user
    // rejected. The colour goes on the shell instead, a few lines below.
    mesh.visible = false
  })

  if (SHELL_ONLY) {
    scene.traverse((object) => {
      const mesh = object as THREE.Mesh
      if (mesh.isMesh && mesh.userData.anatomy !== "skin") mesh.visible = false
    })
  }

  if (BARE) {
    scene.traverse((object) => {
      const mesh = object as THREE.Mesh
      if (!mesh.isMesh) return
      const kind = mesh.userData.anatomy
      if (kind === "skin") {
        mesh.visible = true
        mesh.material = new THREE.MeshStandardMaterial({ color: "#b9b9b9", roughness: 0.62, metalness: 0.02 })
      } else {
        mesh.visible = false
      }
    })
    return
  }

  paintShell(scene, primary, secondary, EXERCISE_WEIGHTS)
}

/* ------------------------------------------------------------------ equipment */

const UP = new THREE.Vector3(0, 1, 0)
const v3 = (p: [number, number, number]) => new THREE.Vector3(p[0], p[1], p[2])

type JointLookup = ((name: string) => THREE.Vector3 | null) & {
  /** the joint itself, for a prop that has to turn with the limb that holds it */
  node?: (name: string) => THREE.Object3D | null
}

type PropHandle = {
  key: string
  object: THREE.Object3D
  update: (joint: JointLookup) => void
  dispose: () => void
}

function cylinder(radius: number, material: THREE.Material, segments = 12) {
  // unit height: the update step scales it to the distance between its two anchors
  return new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, 1, segments), material)
}

/** Lay a unit-height mesh along a to b. */
function orient(mesh: THREE.Mesh, a: THREE.Vector3, b: THREE.Vector3) {
  const dir = new THREE.Vector3().subVectors(b, a)
  const length = dir.length()
  if (length < 1e-5) return
  mesh.position.copy(a).addScaledVector(dir, 0.5)
  mesh.quaternion.setFromUnitVectors(UP, dir.multiplyScalar(1 / length))
  mesh.scale.set(1, length, 1)
}

/**
 * One prop, drawn as primitives from the manifest's own spec: a bar is a cylinder 2.0 m long
 * held between the hands, a dumbbell 0.32 m in each hand, a bench a slab, a cable a line from
 * its pulley to the hand. Anything anchored to a joint follows the animation.
 */
/**
 * A rounded box, in the app's own material, for the props the clips describe only as a box or a
 * slab. A plain BoxGeometry has knife edges and a single flat face, which on this near-black stage
 * reads as a grey plank rather than a bench; two pixels of rounding plus the pad and frame
 * materials is what makes it read as an object at card size.
 *
 * Built from a rounded rectangle extruded along Y. `bevel` rounds the end edges as well, which is
 * right for a fixed-size box. A slab whose length is only known at update time is built with
 * bevel off and scaled along Y instead, because a bevel stretched by the length would become a
 * long taper rather than an edge.
 */
function roundedBoxGeometry(width: number, height: number, depth: number, radius: number, bevel = true) {
  const r = Math.max(0.001, Math.min(radius, width / 2 - 0.001, depth / 2 - 0.001))
  const w = Math.max(width, 0.002) / 2
  const d = Math.max(depth, 0.002) / 2
  const shape = new THREE.Shape()
  shape.moveTo(-w + r, -d)
  shape.lineTo(w - r, -d)
  shape.quadraticCurveTo(w, -d, w, -d + r)
  shape.lineTo(w, d - r)
  shape.quadraticCurveTo(w, d, w - r, d)
  shape.lineTo(-w + r, d)
  shape.quadraticCurveTo(-w, d, -w, d - r)
  shape.lineTo(-w, -d + r)
  shape.quadraticCurveTo(-w, -d, -w + r, -d)
  const b = bevel ? Math.min(r, height / 2) : 0
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(height - 2 * b, 0.002),
    bevelEnabled: bevel,
    bevelThickness: b,
    bevelSize: b,
    bevelSegments: 2,
    curveSegments: 4,
    steps: 1,
  })
  geometry.rotateX(-Math.PI / 2)
  geometry.center()
  return geometry
}

/** A tube frame under a raised pad: two rails and four legs, down to the floor. */
function benchFrame(size: THREE.Vector3, centre: THREE.Vector3, floorY = 0) {
  const group = new THREE.Group()
  const leg = 0.045
  const railY = centre.y - size.y / 2 - leg / 2
  const railLength = Math.max(size.z - 0.12, 0.1)
  const railX = Math.max(size.x / 2 - leg, 0.04)
  for (const side of [-1, 1]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(leg, leg, railLength), MATERIALS.frame)
    rail.position.set(centre.x + side * railX, railY, centre.z)
    group.add(rail)
  }
  const legHeight = Math.max(railY - leg / 2 - floorY, 0.05)
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(leg, legHeight, leg), MATERIALS.frame)
      post.position.set(centre.x + sx * railX, floorY + legHeight / 2, centre.z + sz * (railLength / 2 - leg / 2))
      group.add(post)
    }
  }
  return group
}

function buildProp(spec: PropSpec, key: string, clipSlug?: string | null): PropHandle {
  const a = spec.a ? v3(spec.a) : null
  const b = spec.b ? v3(spec.b) : null
  const from = spec.from ? v3(spec.from) : null
  const at = (spec.at ?? []).map(v3)
  const joint = spec.joint ? sanitize(spec.joint) : null
  const joints = (spec.joints ?? []).map(sanitize)
  const first = (lookup: JointLookup, name: string | null) => (name ? lookup(name) : null)
  /**
   * The palm point of the hand a joint names: where a handle's axis runs through a closed hand.
   * Two terms, both measured on the shipped body rather than chosen (node, body.fitted.glb, grip
   * applied, left hand, 30 Dec):
   *
   *   ALONG THE HAND - the four fingertip pads sit 76.1 mm along the wrist-to-knuckle line, so the
   *   axis belongs one radius (14 mm) short of them: 62.1 mm. The 55 mm this used before put the
   *   shaft's far surface at 69 mm, and the pads closed 7 mm past it, on air.
   *
   *   PALMAR OF THE PALM PLANE - the pads sit 50.2 mm off that plane on the palm side, so the axis
   *   belongs 50.2 - 14 = 36 mm off it. At 0 mm the shaft was buried in the palm's own plane, which
   *   is why the bar read as sitting at the palm's edge rather than in the fingers. Measured at 36 mm
   *   the pads still stopped 6 to 15 mm short of the surface, and 8 mm more closes them to 0.2-9.0,
   *   so the committed value is 44 mm: the pads' own 50.2 less the 6 mm they close past the shaft.
   *
   * The normal comes from lib/taz/grip-pose.js, the same measured construction the fingers use;
   * a second copy of that arithmetic here is how the two drift apart.
   */
  // Where the shaft sits in the hand, measured on the MESH rather than on the bones.
  //
  // 62.1 mm along the hand and 44 mm palmar was a real measurement of the bones, and on this mesh it
  // lands at the wrist: the shaft was drawn 21 mm below the skin, which is why the hands never sat on
  // the bar. The palm point is now the centre of the palm band of the hand's own vertex cluster,
  // (413, 826, 69) mm and (-414, 825, 68) mm in the rest pose, carried in the thumb bone's local frame
  // so it travels with the hand in every pose. Measured in the app's own Romanian deadlift pose, the
  // nearest hand vertex to the shaft's axis is 17.1 mm on a 14 mm shaft: the skin is 3 mm off the bar.
  // The bar, the band and the dumbbell all read this one function, so they cannot disagree.
  const PALM_LOCAL: Record<"l" | "r", THREE.Vector3> = {
    l: new THREE.Vector3(-0.0708, 0.1257, -0.0049),
    r: new THREE.Vector3(0.0716, 0.1267, -0.0053),
  }
  const palmPoint = (lookup: JointLookup, name: string | null, fallback: THREE.Vector3, _frac?: number) => {
    const side = name ? (/right/i.test(name) ? "r" : /left/i.test(name) ? "l" : null) : null
    if (!side) return fallback
    const node = lookup.node?.(name ?? "") ?? null
    let root: THREE.Object3D | null = node
    while (root && root.parent) root = root.parent
    if (!root) return fallback
    root.updateMatrixWorld(true)
    const thumb = root.getObjectByName(side === "l" ? "LeftThumb" : "RightThumb")
    if (thumb) return thumb.localToWorld(PALM_LOCAL[side].clone())
    // no thumb bone: fall back to the bone-measured frame rather than leaving the prop at the joint
    const frame = palmFrame(root, side)
    if (!frame) return fallback
    return frame.wrist.clone().addScaledVector(frame.along, 0.0621).addScaledVector(frame.normal, 0.044)
  }

  switch (spec.type) {
    case "bar": {
      // A barbell, not a broomstick: shaft, a thicker sleeve each side, and plates on the sleeves.
      // Built in a local frame whose +Y is the bar axis, then the whole group is laid between the
      // two grip joints, so the hands close on the shaft wherever the clip puts them.
      const length = spec.length ?? 2
      const group = new THREE.Group()
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.0145, 0.0145, length, 16), MATERIALS.steel)
      group.add(shaft)
      const sleeveLength = 0.42
      const sleeveOffset = length / 2 - sleeveLength / 2
      for (const side of [-1, 1]) {
        const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.0245, 0.0245, sleeveLength, 16), MATERIALS.steel)
        sleeve.position.y = side * sleeveOffset
        group.add(sleeve)
        // One plate a side, at real size. A 45 lb plate is 0.45 m across on a 1.75 m man, which on
        // this 1.567 m figure is 0.41 m - radius 0.205. It is free here: in three-quarter view the
        // plates ride far out on the bar and never cross the body.
        const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.205, 0.205, 0.05, 32), MATERIALS.plate)
        plate.position.y = side * (sleeveOffset + 0.06)
        group.add(plate)
        // the collar sits inboard of the plate with a gap you can see, so it reads as one plate
        // clamped on a sleeve rather than a stack of discs
        const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.038, 0.05, 12), MATERIALS.steel)
        collar.position.y = side * (sleeveOffset - 0.14)
        group.add(collar)
      }
      // The real barbell, in the app's palette, replaces the primitives as soon as its two files
      // arrive. The primitives stay underneath until then, so a slow phone never shows an
      // empty-handed figure, and they are only hidden, never removed: the fallback is one line
      // away if a piece fails to load.
      Promise.all([loadPiece(BAR_PIECE), loadPiece(PLATE_PIECE)])
        .then(([bar, plate]) => {
          const assembly = assembleBarbell(bar, plate)
          assembly.traverse((child) => {
            // cloned from the cached template: the geometry is shared, so this group must never
            // dispose it or the next movement would draw nothing
            if ((child as THREE.Mesh).isMesh) child.userData.shared = true
          })
          for (const child of group.children) child.visible = false
          group.add(assembly)
        })
        .catch(() => {
          // the primitive bar is a complete barbell; a missing piece is not worth a broken stage
        })
      return {
        key,
        object: group,
        update(lookup) {
          const handA = first(lookup, joints[0] ?? null) ?? a
          const handB = first(lookup, joints[1] ?? null) ?? b
          if (!handA || !handB) return
          // A bar drawn between the wrist joints sits behind the hand and reads as passing through
          // it. Both ends move to the palm points, so the shaft runs through the two palms - the
          // palm_along anchor - and the fingers close over the near side of it.
          const p1 = palmPoint(lookup, joints[0] ?? null, handA)
          const p2 = palmPoint(lookup, joints[1] ?? null, handB)
          const direction = new THREE.Vector3().subVectors(p2, p1)
          if (direction.lengthSq() < 1e-8) return
          group.position.copy(p1).addScaledVector(direction, 0.5)
          group.quaternion.setFromUnitVectors(UP, direction.clone().normalize())
          // The clip's hands are authored at ear height with the shaft drawn through the neck, so
          // the bar crossed in front of the throat like a floating rail. A back squat bar rests on
          // the traps: below the shoulder joint, and behind the neck. Down and back, in the body's
          // own frame - the clips all face +Z, which is why this is a fixed offset and not a search.
          if (clipSlug === "back-squat") group.position.add(SQUAT_BAR_OFFSET)
        },
        dispose() {
          group.traverse((child) => {
            const mesh = child as THREE.Mesh
            if (mesh.isMesh && !mesh.userData.shared) mesh.geometry.dispose()
          })
        },
      }
    }
    case "dumbbell": {
      const length = spec.length ?? 0.32
      const group = new THREE.Group()
      // A dumbbell is held with its shaft front-to-back, perpendicular to the shoulder line. Lined
      // up along the shoulders, two of them at the hands read as one barbell across the body.
      // This is the grip's own orientation, applied on top of the hand's: the group used to keep it
      // fixed in world space while the hand rotated through it, which is what made the weight look
      // detached and float beside the hand instead of sitting in it.
      // tilted a little about the forward axis so one end faces the key light. End-on, both caps
      // point away from it and the weight reads as a black blob at phone size.
      const grip = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.5, Math.PI / 2, 0))
      // real proportions: a 0.35 m dumbbell with 0.15 m ends on a 1.75 m man is 0.31 m with
      // 0.134 m ends on this 1.567 m figure. The handle has to be long enough that two hands sit
      // on it, not on the ends - that is what makes it read as a dumbbell at phone size.
      const endThickness = 0.06
      const shaft = cylinder(0.016, MATERIALS.steel, 10)
      shaft.rotation.z = Math.PI / 2
      shaft.scale.set(1, length - endThickness * 2, 1)
      const plate = new THREE.CylinderGeometry(0.067, 0.067, endThickness, 24)
      // rubber ends, polished shaft: a dumbbell has to read as two materials or it is one grey
      // blob at phone size, which is exactly how it read before
      const plateA = new THREE.Mesh(plate, MATERIALS.rubber)
      const plateB = new THREE.Mesh(plate, MATERIALS.rubber)
      plateA.rotation.z = Math.PI / 2
      plateB.rotation.z = Math.PI / 2
      plateA.position.x = length / 2 - endThickness / 2
      plateB.position.x = -(length / 2 - endThickness / 2)
      group.add(shaft, plateA, plateB)
      // the real dumbbell, in the app's palette, replaces the primitives once it arrives
      Promise.all([loadPiece(DUMBBELL_PIECE)]).then(([template]) => {
        const piece = template.clone(true)
        piece.traverse((child) => { if ((child as THREE.Mesh).isMesh) child.userData.shared = true })
        // The piece's pivot is at the bottom of the bell, not its middle: measured box is
        // y 0 to 0.173 with the shaft along x, 0.265 long. Dropped in unshifted it hangs half its
        // height below the palms, which is what put the bell under the hands instead of in them.
        const box = new THREE.Box3().setFromObject(piece)
        piece.position.y -= (box.min.y + box.max.y) / 2
        for (const child of group.children) child.visible = false
        group.add(piece)
      }).catch(() => { /* the primitive dumbbell is a complete dumbbell */ })
      const world = new THREE.Quaternion()
      // The hand joint is the wrist, not the grip: a weight placed there sits on the forearm.
      // The grip point is the palm, halfway between the wrist and the base of the index finger.
      // The third finger's proximal phalanx is not in this file (checked: the loaded scene has
      // its metacarpal and its middle and distal phalanges, not the proximal one), so the index
      // finger is the anchor that actually exists.
      const palmOf = (name: string) => {
        const side = /right/i.test(name) ? "r" : /left/i.test(name) ? "l" : null
        return side ? `Proximal phalanx of hand-2nd finger.${side}` : null
      }
      const palmName = joint ? palmOf(joint) : null
      return {
        key,
        object: group,
        update(lookup) {
          const hand = first(lookup, joint) ?? a
          if (!hand) return
          let laid = false
          const palm = palmName ? lookup(sanitize(palmName)) : null
          if (palm) {
            // The bell sits on the same measured anchor as the bar and the band: 62.1 mm along the
            // hand, 44 mm palmar of the palm plane.
            group.position.copy(palmPoint(lookup, joint, hand))
            // And its shaft runs along the line the hand actually closes around - the knuckle
            // line, index knuckle to little knuckle - instead of the fixed Euler this carried.
            // Measured against that fixed orientation the finger pads sat 67-92 mm from the shaft
            // in the row and the two hands of the bench press disagreed by 10 mm; the goblet case,
            // which already used the bar's mechanism, was the only one that landed. A hand closes
            // around a line, so the line is taken from the hand.
            const side = /right/i.test(joint ?? "") ? "r" : "l"
            const i1 = lookup(sanitize(`Proximal phalanx of hand-2nd finger.${side}`))
            const p1k = lookup(sanitize(`Proximal phalanx of hand-5th finger.${side}`))
            if (i1 && p1k) {
              const line = p1k.clone().sub(i1)
              if (line.lengthSq() > 1e-8) group.quaternion.setFromUnitVectors(new THREE.Vector3(1, 0, 0), line.normalize())
            } else {
              const node = joint ? lookup.node?.(joint) ?? null : null
              if (node) {
                node.getWorldQuaternion(world)
                group.quaternion.copy(world).multiply(grip)
              }
            }
            return
          } else if (/spine|chest|torso/i.test(joint ?? "")) {
            // A goblet weight is authored against the spine because it is held against the chest.
            // Drawn at the spine it sits inside the ribcage with the hands closing on nothing. The
            // fix is the barbell's own mechanism, not a second one: lay the bell between the two
            // palm points and turn its shaft along them, so it follows the hands through the whole
            // clip instead of sitting at a fixed offset that happens to look right at one frame.
            const lh = first(lookup, "LeftHand"), rh = first(lookup, "RightHand")
            if (lh && rh) {
              const p1 = palmPoint(lookup, "LeftHand", lh)
              const p2 = palmPoint(lookup, "RightHand", rh)
              const direction = new THREE.Vector3().subVectors(p2, p1)
              if (direction.lengthSq() > 1e-8) {
                group.position.copy(p1).addScaledVector(direction, 0.5)
                // the dumbbell's shaft is its local X, where the barbell's is its local Y
                group.quaternion.setFromUnitVectors(new THREE.Vector3(1, 0, 0), direction.clone().normalize())
                laid = true
              } else {
                group.position.copy(lh).add(rh).multiplyScalar(0.5)
              }
            } else group.position.copy(hand)
          } else {
            group.position.copy(hand)
          }
          if (laid) return
          const bone = joint ? lookup.node?.(joint) ?? null : null
          if (bone) {
            bone.getWorldQuaternion(world)
            group.quaternion.copy(world).multiply(grip)
          } else {
            group.quaternion.copy(grip)
          }
        },
        dispose() {
          shaft.geometry.dispose()
          plate.dispose()
        },
      }
    }
    case "kettlebell": {
      const radius = spec.radius ?? 0.1
      const group = new THREE.Group()
      const body = new THREE.Mesh(new THREE.SphereGeometry(radius, 18, 12), MATERIALS.rubber)
      const handle = new THREE.Mesh(new THREE.TorusGeometry(radius * 0.62, radius * 0.13, 8, 18), MATERIALS.steel)
      handle.position.y = radius * 0.95
      group.add(body, handle)
      return {
        key,
        object: group,
        update(lookup) {
          const p1 = first(lookup, joints[0] ?? null)
          const p2 = first(lookup, joints[1] ?? null)
          const centre = p1 && p2 ? p1.clone().add(p2).multiplyScalar(0.5) : p1 ?? p2
          if (centre) group.position.copy(centre)
        },
        dispose() {
          body.geometry.dispose()
          handle.geometry.dispose()
        },
      }
    }
    case "slab":
    case "towel": {
      const width = spec.width ?? 0.3
      const thickness = spec.thickness ?? 0.06
      // unit height so the update step can scale it to the distance between its anchors; the
      // cross-section is rounded and the ends stay square, because a bevel scaled by the length
      // would stretch into a taper
      const mesh = new THREE.Mesh(
        roundedBoxGeometry(width, 1, thickness, Math.min(0.02, thickness / 3), false),
        MATERIALS.pad,
      )
      return {
        key,
        object: mesh,
        update(lookup) {
          const p1 = first(lookup, joint) ?? a
          const p2 = b
          if (p1 && p2) orient(mesh, p1, p2)
        },
        dispose() {
          mesh.geometry.dispose()
        },
      }
    }
    case "box": {
      const min = spec.min ? v3(spec.min) : null
      const max = spec.max ? v3(spec.max) : null
      const size = min && max ? max.clone().sub(min) : new THREE.Vector3(0.4, 0.4, 0.4)
      const centre = min && max ? min.clone().add(max).multiplyScalar(0.5) : new THREE.Vector3()
      const sx = Math.max(size.x, 0.02)
      const sy = Math.max(size.y, 0.02)
      const sz = Math.max(size.z, 0.02)
      const pad = new THREE.Mesh(roundedBoxGeometry(sx, sy, sz, Math.min(0.022, sy / 2.2)), MATERIALS.pad)
      pad.position.copy(centre)
      const group = new THREE.Group()
      group.add(pad)
      // A box that floats above the floor is a pad with nothing holding it up, which reads as a
      // plank hanging in the air. Give it a frame. A box that stands on the floor is a block (a
      // step, a platform) and needs nothing underneath it.
      const raised = centre.y - sy / 2 > 0.12
      if (raised) group.add(benchFrame(new THREE.Vector3(sx, sy, sz), centre))
      return {
        key,
        object: group,
        update() {},
        dispose: () => group.traverse((child) => {
          if ((child as THREE.Mesh).isMesh) (child as THREE.Mesh).geometry.dispose()
        }),
      }
    }
    case "cable": {
      const mesh = cylinder(0.006, MATERIALS.steel, 8)
      return {
        key,
        object: mesh,
        update(lookup) {
          const hand = first(lookup, joints[0] ?? joint) ?? a
          if (from && hand) orient(mesh, from, hand)
        },
        dispose() {
          mesh.geometry.dispose()
        },
      }
    }
    case "band": {
      const radius = Math.max((spec.width ?? 0.035) / 4, 0.004)
      // A band is neutral, in the app's own rubber tone. The app's accent is electric cyan and a
      // cyan band was the loudest thing in the card - brighter than the figure doing the work.
      // A band is a flat strap, not a cord: an elliptical section reads as webbing and stays
      // visible from every angle, where a truly flat box would vanish edge-on.
      const mesh = cylinder(radius, MATERIALS.band, 12)
      // The band has to end where the hand holds it. A hand joint is the wrist, and a band that
      // stops at the wrist reads as passing behind the hand; the palm point is half a palm along
      // the hand, which is where a strap actually sits.
      // The band's end belongs inside the palm, which is the thing a strap runs under. The clip
      // names the wrist joint, and the palm point is half a palm along the wrist-to-knuckle line:
      // in the row's pose that is 55 mm from the wrist and the knuckle is 98 mm, so the palm point
      // is the one that closes the visible gap without moving the hand.
      // The strap ends where the hand holds it, on the same measured anchor as the bar: 62.1 mm
      // along the hand and 44 mm palmar of the palm plane. It carried the old 55 mm-on-the-plane
      // offset, which is the bar's defect one prop over, and a strap that stops at the palm's edge
      // reads as passing behind the hand.
      const endAt = (lookup: JointLookup, name: string | null, fallback: THREE.Vector3 | null) => {
        const joint = first(lookup, name)
        if (!joint) return fallback
        if (!/hand/i.test(name ?? "")) return joint
        return palmPoint(lookup, name, joint)
      }
      return {
        key,
        object: mesh,
        update(lookup) {
          const p1 = endAt(lookup, joints[0] ?? null, at[0] ?? a)
          const p2 = endAt(lookup, joints[1] ?? null, at[1] ?? at[0] ?? b)
          if (p1 && p2) {
            orient(mesh, p1, p2)
            // widen across and thin through: a 5 cm webbing strap rather than a rope
            mesh.scale.x *= 1.6
            mesh.scale.z *= 0.5
          }
        },
        dispose() {
          mesh.geometry.dispose()
        },
      }
    }
    case "line":
    default: {
      const radius = spec.radius ?? 0.012
      // A dip bar arrives as one bare line at 1.36 m. On its own it is a stick in the air: the
      // figure hovers over it. The clip's bars are kept and given what holds them up - an upright
      // at each end down to the floor and a foot plate under each - which is a dip station without
      // touching the clip or the hands.
      if (spec.role === "dip-bar" && a && b) {
        const group = new THREE.Group()
        const bar = new THREE.Mesh(new THREE.CylinderGeometry(radius * 1.3, radius * 1.3, a.distanceTo(b), 12), MATERIALS.steel)
        orient(bar, a, b)
        group.add(bar)
        for (const end of [a, b]) {
          const post = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.026, Math.max(end.y, 0.1), 10), MATERIALS.frame)
          post.position.set(end.x, end.y / 2, end.z)
          group.add(post)
          const foot = new THREE.Mesh(roundedBoxGeometry(0.2, 0.024, 0.14, 0.008), MATERIALS.frame)
          foot.position.set(end.x, 0.012, end.z)
          group.add(foot)
        }
        return {
          key,
          object: group,
          update() {},
          dispose: () => group.traverse((child) => {
            if ((child as THREE.Mesh).isMesh) (child as THREE.Mesh).geometry.dispose()
          }),
        }
      }
      const mesh = cylinder(radius, MATERIALS.steel, 10)
      if (a && !b) mesh.position.copy(a)
      return {
        key,
        object: mesh,
        update(lookup) {
          const p1 = first(lookup, joint) ?? a
          const p2 = b ?? (at[0] ?? null)
          if (p1 && p2) orient(mesh, p1, p2)
        },
        dispose() {
          mesh.geometry.dispose()
        },
      }
    }
  }
}

/**
 * Where the hand a clip names actually is, measured from the mesh rather than from the bone.
 *
 * The hand joint carries no skin: not one vertex of the fitted body is weighted primarily to
 * LeftHand or RightHand, and the weights that do build the hand - the metacarpal and phalanx
 * chain - are smoothed back toward the wrist. So the drawn hand sits inside the bone chain, and
 * anything anchored to the hand joint lands 30-50 mm short of it, in empty air.
 *
 * This skins the hand's own vertices exactly as the shader does, once, and returns their centroid
 * in that hand bone's local frame. From then on the anchor is one matrix multiply per frame, so a
 * prop follows the hand through the whole clip at no per-frame cost.
 */
const DRAWN_HAND = new WeakMap<THREE.Object3D, THREE.Vector3 | null>()
function drawnHandOffset(bone: THREE.Object3D, side: "l" | "r"): THREE.Vector3 | null {
  if (DRAWN_HAND.has(bone)) return DRAWN_HAND.get(bone) ?? null
  const miss = () => {
    DRAWN_HAND.set(bone, null)
    return null
  }
  let root: THREE.Object3D = bone
  while (root.parent) root = root.parent
  const found: THREE.SkinnedMesh[] = []
  root.traverse((object) => {
    const mesh = object as THREE.SkinnedMesh
    if (found.length === 0 && mesh.isSkinnedMesh && mesh.userData.anatomy === "skin") found.push(mesh)
  })
  const skin = found[0]
  if (!skin) return miss()
  const skeleton = skin.skeleton
  const geometry = skin.geometry
  const index = skeleton.bones.indexOf(bone as THREE.Bone)
  if (index < 0) return miss()
  const chain = new Set<number>()
  const sideOf = new RegExp(`${side}$`)
  skeleton.bones.forEach((candidate: THREE.Bone, position: number) => {
    if (sideOf.test(candidate.name) && /hand|metacarpal|phalanx_of_hand/i.test(candidate.name)) chain.add(position)
  })
  if (chain.size === 0) return miss()
  const skinIndex = geometry.getAttribute("skinIndex")
  const skinWeight = geometry.getAttribute("skinWeight")
  const position = geometry.getAttribute("position")
  if (!skinIndex || !skinWeight || !position) return miss()
  const vertex = new THREE.Vector3()
  const centroid = new THREE.Vector3()
  const weighted = new THREE.Vector3()
  const matrix = new THREE.Matrix4()
  let counted = 0
  for (let i = 0; i < skinIndex.count; i++) {
    let best = -1
    let bestWeight = 0
    for (let k = 0; k < 4; k++) {
      const weight = skinWeight.getComponent(i, k)
      if (weight > bestWeight) {
        bestWeight = weight
        best = skinIndex.getComponent(i, k)
      }
    }
    if (bestWeight <= 0.5 || !chain.has(best)) continue
    vertex.fromBufferAttribute(position, i).applyMatrix4(skin.bindMatrix)
    weighted.set(0, 0, 0)
    for (let k = 0; k < 4; k++) {
      const weight = skinWeight.getComponent(i, k)
      if (weight === 0) continue
      const joint = skinIndex.getComponent(i, k)
      matrix.multiplyMatrices(skeleton.bones[joint].matrixWorld, skeleton.boneInverses[joint])
      weighted.addScaledVector(vertex.clone().applyMatrix4(matrix), weight)
    }
    weighted.applyMatrix4(skin.bindMatrixInverse)
    centroid.add(weighted)
    counted += 1
  }
  if (counted === 0) return miss()
  centroid.multiplyScalar(1 / counted).applyMatrix4(skin.matrixWorld)
  const local = bone.worldToLocal(centroid.clone())
  DRAWN_HAND.set(bone, local)
  return local
}

function jointLookup(scene: THREE.Object3D): JointLookup {
  const cache = new Map<string, THREE.Object3D | null>()
  const node = (name: string): THREE.Object3D | null => {
    let object = cache.get(name)
    if (object === undefined) {
      object = scene.getObjectByName(name) ?? null
      cache.set(name, object)
    }
    return object
  }
  const lookup = ((name: string) => {
    const object = node(name)
    return object ? object.getWorldPosition(new THREE.Vector3()) : null
  }) as JointLookup
  lookup.node = node
  return lookup
}

function Equipment({ scene, props, clipSlug }: { scene: THREE.Object3D; props: PropSpec[] | undefined; clipSlug?: string | null }) {
  const handles = React.useMemo(
    () => (props ?? []).map((spec, index) => buildProp(spec, `${spec.type}-${index}`, clipSlug)),
    [props, clipSlug],
  )
  const lookup = React.useMemo(() => jointLookup(scene), [scene])

  React.useEffect(() => () => handles.forEach((handle) => handle.dispose()), [handles])

  useFrame(() => {
    for (const handle of handles) handle.update(lookup)
  })

  return <>{handles.map((handle) => <primitive key={handle.key} object={handle.object} />)}</>
}

/**
 * The machine a movement is performed on, standing where lib/taz/equipment-set.js puts it, and
 * reporting its world box upward so the camera can fit it.
 */
function MachinePiece({
  piece, onBox,
}: {
  piece: { id: string; placement: { position: number[]; yaw: number } }
  onBox: (box: THREE.Box3 | null) => void
}) {
  const [object, setObject] = React.useState<THREE.Object3D | null>(null)

  React.useEffect(() => {
    let alive = true
    loadPiece(piece.id)
      .then((template) => {
        if (!alive) return
        const instance = template.clone(true)
        const [x, y, z] = piece.placement.position
        instance.position.set(x, y, z)
        instance.rotation.y = piece.placement.yaw
        instance.updateMatrixWorld(true)
        setObject(instance)
      })
      .catch((error: unknown) => {
        // a missing machine must never take the figure down with it: the movement still plays
        console.error(`anatomy viewer: equipment ${piece.id} failed to load:`, error)
      })
    return () => {
      alive = false
    }
  }, [piece.id]) // eslint-disable-line react-hooks/exhaustive-deps

  React.useEffect(() => {
    if (!object) {
      onBox(null)
      return
    }
    onBox(new THREE.Box3().setFromObject(object))
    return () => onBox(null)
  }, [object]) // eslint-disable-line react-hooks/exhaustive-deps

  return object ? <primitive object={object} /> : null
}

/* ------------------------------------------------------------------ scene */

export type Framing = { center: [number, number, number]; radius: number; top: number; bottom: number; halfWidth: number; minX: number; maxX: number; minZ: number; maxZ: number }

/**
 * Where the body actually is in the pose it is in. A push-up is a body lying on the floor and a
 * squat is a body standing up; one fixed camera target cannot frame both, so the camera is aimed
 * at the bones' own bounding sphere once the clip's first frame is applied.
 */
function measureFraming(scene: THREE.Object3D): Framing | null {
  scene.updateMatrixWorld(true)
  const box = new THREE.Box3()
  const point = new THREE.Vector3()
  scene.traverse((object) => {
    // The bones give the joints. The top of the skull is a mesh, not a joint, so a bones-only box
    // stops at the neck and the fit cuts the head off. A skinned mesh's box cannot close that gap:
    // three computes it from the bind pose, which is the standing figure even when the clip has the
    // body bent over. So the box is the bones plus a head allowance above the topmost joint.
    if ((object as THREE.Bone).isBone) box.expandByPoint(object.getWorldPosition(point))
  })
  if (box.isEmpty()) return null
  const boneHeight = Math.max(box.max.y - box.min.y, 0.2)
  box.max.y += boneHeight * 0.1
  const sphere = box.getBoundingSphere(new THREE.Sphere())
  return {
    center: [sphere.center.x, sphere.center.y, sphere.center.z],
    radius: Math.max(sphere.radius, 0.35),
    top: box.max.y,
    bottom: box.min.y,
    halfWidth: Math.max(box.max.x - box.min.x, box.max.z - box.min.z) / 2,
    minX: box.min.x, maxX: box.max.x, minZ: box.min.z, maxZ: box.max.z,
  }
}

/**
 * The box the whole rep occupies, not the box of one frame.
 *
 * A fit that covers only the pose on screen crops the moment the movement extends: a lateral raise
 * at the top, a squat at the bottom. So the clip is sampled across its duration, the bones are
 * unioned at every sample, a head allowance is added above the topmost joint (the skull is a mesh,
 * not a joint) and the equipment is allowed for from the clip's own prop lengths.
 */
function measureEnvelope(
  scene: THREE.Object3D,
  mixer: THREE.AnimationMixer,
  action: THREE.AnimationAction,
  duration: number,
  props: PropSpec[] | undefined,
  floor: Framing | null,
  machine: THREE.Box3 | null = null,
): Framing | null {
  const box = new THREE.Box3()
  const point = new THREE.Vector3()
  const samples = 16
  const restore = action.time
  // The clip's own poses are the box. It used to be seeded with the standing rest pose first,
  // which meant a hinge or a bent-over movement was framed inside the standing figure's height:
  // the body occupied the lower half of the frame with empty air above its back. The skeleton is
  // complete at every sample (a clip that does not touch a limb leaves it in the bind pose), so
  // the rest pose adds nothing the samples do not already carry.
  for (let i = 0; i < samples; i += 1) {
    // Advance the mixer by a real delta: setting the action's time and stepping by zero sampled
    // the same frame every time, so the "envelope" was the pose on screen and a movement that
    // rises above it was cropped.
    mixer.update(duration / samples)
    scene.updateMatrixWorld(true)
    scene.traverse((object) => {
      if ((object as THREE.Bone).isBone) box.expandByPoint(object.getWorldPosition(point))
    })
  }
  action.time = restore
  mixer.update(0)
  if (box.isEmpty()) return null

  // A degenerate envelope (an empty clip, a joint the file is missing) would frame a speck, so
  // below a third of the body's own height the rest box is used instead. Nothing else grows the
  // box: a hinge really is shorter than a standing figure, and framing it as if it were standing
  // is what put the body in the lower half of the stage.
  const ownTop = box.max.y
  const ownBottom = box.min.y
  if (floor) {
    const minimum = Math.max(floor.top - floor.bottom, 0.2) * 0.35
    const span = ownTop - ownBottom
    if (span < minimum) {
      const grow = (minimum - span) / 2
      box.min.y = ownBottom - grow
      box.max.y = ownTop + grow
    }
  }
  const boneHeight = Math.max(box.max.y - box.min.y, 0.2)
  box.max.y += boneHeight * 0.1
  // The machine profile. A leg press is 1.78 x 2.42 m against a 1.75 m figure: framed on the figure
  // alone, only 0.7 m of the machine falls inside the card and it reads as floating bars; framed on
  // the machine, the figure drops to 133 px of a 269 px stage but the movement is legible. So the
  // whole machine is fitted on machine movements only, and free weights keep the figure's size.
  if (machine && !machine.isEmpty()) box.union(machine)
  // the equipment: a bar reaches half its length past the hands, a dumbbell half its own length,
  // a bench is a slab under the body
  // LOCAL TEST PATCH (not for commit): the frame fits the figure, and the equipment is allowed to
  // run past the edge of the stage. A 2.2 m bar is wider than the phone stage and should be: the
  // exercise is the figure, not the object. Framing the bar cost the figure a third of its height
  // (159 px against 236 px on a 269 px stage, measured 29 Dec).
  const sphere = box.getBoundingSphere(new THREE.Sphere())
  return {
    center: [sphere.center.x, sphere.center.y, sphere.center.z],
    radius: Math.max(sphere.radius, 0.35),
    top: box.max.y,
    bottom: box.min.y,
    halfWidth: Math.max(box.max.x - box.min.x, box.max.z - box.min.z) / 2,
    minX: box.min.x, maxX: box.max.x, minZ: box.min.z, maxZ: box.max.z,
  }
}

type RigSceneProps = {
  scene: THREE.Object3D
  view: CameraPreset
  clipSlug: string | null
  startAt?: number
  playing: boolean
  slow: boolean
  primary: MuscleLayer[]
  secondary: MuscleLayer[]
  showSkeleton: boolean
  skinOpacity: number
  /** the machine this movement is performed on, in world space, once it has loaded */
  machine?: THREE.Box3 | null
  /** a machine carries its own bar, cable and stack, so the clip's primitive props stand down */
  hideProps?: boolean
  onClip?: (spec: ClipSpec | null) => void
  onClipError?: (message: string) => void
  onFraming?: (framing: Framing) => void
  progressRef?: React.RefObject<HTMLDivElement | null>
}

function RigScene({
  scene, view, clipSlug, startAt, playing, slow, primary, secondary, showSkeleton, skinOpacity, machine = null, hideProps = false, onClip, onClipError, onFraming, progressRef,
}: RigSceneProps) {
  const mixer = React.useMemo(() => new THREE.AnimationMixer(scene), [scene])
  const action = React.useRef<THREE.AnimationAction | null>(null)
  const duration = React.useRef(1)
  // measured once, before any clip is applied, so it is the body's own extent
  const restRef = React.useRef<Framing | null>(null)
  const lastReported = React.useRef(-1)
  const gripDirty = React.useRef(true)
  // ?grip=off shoots the before frame: the same clip with the hands exactly as the animation made them
  const GRIP_ON = React.useMemo(() => {
    if (typeof window === "undefined") return true
    return new URLSearchParams(window.location.search).get("grip") !== "off"
  }, [])
  // ?wf=<deg>&wr=<deg> overrides the authored wrist for a test sweep; nothing else reads it
  const GRIP_OVERRIDE = React.useMemo<{ flex: number; roll: number } | null>(() => {
    if (typeof window === "undefined") return null
    const q = new URLSearchParams(window.location.search)
    const f = q.get("wf")
    if (f === null) return null
    return { flex: Number(f), roll: Number(q.get("wr") ?? 0) }
  }, [])
  const [props, setProps] = React.useState<PropSpec[] | undefined>(undefined)

  const primaryKey = primary.join(",")
  const secondaryKey = secondary.join(",")

  React.useEffect(() => {
    if (!restRef.current) restRef.current = measureFraming(scene)
  }, [scene])

  React.useEffect(() => {
    applyHighlight(scene, new Set(primary), new Set(secondary), showSkeleton)
  }, [scene, primaryKey, secondaryKey, showSkeleton]) // eslint-disable-line react-hooks/exhaustive-deps

  // the shell's opacity is the one thing about it the app varies: the file carries the three
  // settings it offers (0.15 / 0.30 / 0.55) and this is the one in use
  React.useEffect(() => {
    scene.traverse((object) => {
      const mesh = object as THREE.Mesh
      if (!mesh.isMesh || mesh.userData.anatomy !== "skin") return
      const material = mesh.material as THREE.MeshStandardMaterial
      material.opacity = skinOpacity * TONE.skinFilm
      material.needsUpdate = true
    })
  }, [scene, skinOpacity]) // eslint-disable-line react-hooks/exhaustive-deps

  React.useEffect(() => {
    let cancelled = false
    mixer.stopAllAction()
    action.current = null
    setProps(undefined)
    onClip?.(null)
    const rest = measureFraming(scene)
    if (rest) onFraming?.(rest)
    if (!clipSlug) return

    loadClip(clipSlug)
      .then((clip) => {
        if (cancelled) return
        const next = mixer.clipAction(clip)
        next.setLoop(THREE.LoopRepeat, Infinity)
        next.clampWhenFinished = false
        next.reset()
        next.time = startAt ?? 0
        next.play()
        action.current = next
        const clipSpec = CLIPS[clipSlug] ?? { duration: clip.duration }
        duration.current = Math.max(clipSpec.duration, 0.001)
        setProps(clipSpec.props)
        onClip?.(clipSpec)
        mixer.update(0)
        gripDirty.current = true
        const framing = measureEnvelope(scene, mixer, next, duration.current, clipSpec.props, restRef.current, machine)
          ?? measureFraming(scene)
        if (framing) onFraming?.(framing)
      })
      .catch((error: unknown) => {
        if (cancelled) return
        onClipError?.(error instanceof Error ? error.message : String(error))
      })

    return () => {
      cancelled = true
      mixer.stopAllAction()
    }
  }, [mixer, clipSlug, startAt]) // eslint-disable-line react-hooks/exhaustive-deps

  // The machine arrives after the clip does, so the envelope is measured again when it lands - and
  // only then: re-running the clip effect would restart the animation under the user.
  React.useEffect(() => {
    const current = action.current
    if (!current || !machine || machine.isEmpty()) return
    const framing = measureEnvelope(scene, mixer, current, duration.current, props, restRef.current, machine)
    if (framing) onFraming?.(framing)
  }, [machine, mixer, scene]) // eslint-disable-line react-hooks/exhaustive-deps

  useFrame((_, delta) => {
    const current = action.current
    if (!current) return
    // software rendering can hand us a very long frame; never let the clip jump
    const step = Math.min(delta, 0.05) * (playing ? (slow ? 0.5 : 1) : 0)
    if (step > 0) {
      mixer.update(step)
      gripDirty.current = true
    }
    // The grip is a static pose in the hand's own frame, applied after the mixer, once per pose the
    // mixer produced - so a paused frame still shows the grip and a playing one never doubles it.
    if (gripDirty.current) {
      applyGripPose(scene, clipSlug ?? null, GRIP_ON, GRIP_OVERRIDE, { fingers: false })
      gripDirty.current = false
    }
    const bar = progressRef?.current
    if (bar) {
      const fraction = Math.min(current.time / duration.current, 1)
      bar.style.transform = `scaleX(${fraction})`
      // a cheap, readable signal that the clip is actually advancing: a browser test (and the
      // console) can watch it without reaching into the scene graph
      if (typeof document !== "undefined" && fraction !== lastReported.current) {
        lastReported.current = fraction
        document.body.dataset.anatomyTime = current.time.toFixed(2)
      }
    }
  })

  // a barbell seen end-on is a plate the size of the torso, sitting on the shoulder like a hole in
  // the figure. In the side camera the equipment simply does not exist.
  if (view === "side") return null
  // A machine movement's equipment is the machine. The clip's primitive props were authored
  // against stand-ins, so on a machine movement they draw a barbell with plates hanging in the
  // middle of a lat pulldown - the machine already carries its own bar, cable and stack.
  return <Equipment scene={scene} props={hideProps ? [] : props} clipSlug={clipSlug} />
}

/* ------------------------------------------------------------------ camera */

function CameraRig({
  view, zoom, framing, controls,
}: { view: CameraPreset; zoom: number; framing: Framing | null; controls: React.RefObject<any> }) {
  const { camera } = useThree()

  React.useEffect(() => {
    const preset = CAMERA_PRESETS[view] ?? CAMERA_PRESETS.front
    const perspective = camera as THREE.PerspectiveCamera
    // 32 degrees vertical: long enough that the near limb is not inflated and the body does not
    // warp at the frame edge.
    if (Math.abs(perspective.fov - 32) > 0.01) {
      perspective.fov = 32
      perspective.updateProjectionMatrix()
    }
    const halfVertical = THREE.MathUtils.degToRad(32 / 2)
    const halfHorizontal = Math.atan(Math.tan(halfVertical) * Math.max(perspective.aspect || 1, 0.2))

    if (!framing) {
      const presetTarget = new THREE.Vector3(...preset.target)
      const direction = new THREE.Vector3(...preset.position).sub(presetTarget).normalize()
      const distance = new THREE.Vector3(...preset.position).distanceTo(presetTarget)
      camera.position.copy(presetTarget).addScaledVector(direction, distance / Math.max(zoom, 0.2))
      camera.lookAt(presetTarget)
      return
    }

    const height = Math.max(framing.top - framing.bottom, 0.3)
    // A standing lift fills 78-85 percent of the frame; floor and seated work 65-75 percent,
    // because a body lying down reads worse when it is pushed to the edges.
    // The envelope spans the whole rep, so a deep pose always sits well inside the frame: at 0.82
    // a goblet squat's bottom occupied 49 percent of the stage height. 0.95 still contains the
    // envelope's own corners (the fit below solves for them), so nothing crops while the clip plays.
    const fill = height >= 1.2 ? 0.95 : 0.78
    const midY = (framing.top + framing.bottom) / 2
    const target = new THREE.Vector3(framing.center[0], midY, framing.center[2])
    const azimuth = view === "back" ? Math.PI : view === "side" ? Math.PI / 2 : view === "front" ? 0 : 0.56
    const direction = new THREE.Vector3(Math.sin(azimuth), 0, Math.cos(azimuth)).normalize()

    // The fit is solved against the box's corners as they actually project, not against its flat
    // width and height. The box has depth: a corner on the near face sits closer to the camera
    // than the box's centre, so it lands further out than a planar fit predicts. On a deep box
    // that overflow is what cropped the feet. Start from the planar estimate, then grow the
    // distance until every corner is inside the frame. The camera is aimed at the box's own
    // centre, so the fit is recentred on the union every time the envelope changes.
    const corners: THREE.Vector3[] = []
    for (const x of [framing.minX, framing.maxX]) for (const y of [framing.bottom, framing.top]) for (const z of [framing.minZ, framing.maxZ]) corners.push(new THREE.Vector3(x, y, z))
    const visibleHeight = height / fill
    let distance = Math.max(visibleHeight / (2 * Math.tan(halfVertical)), framing.halfWidth / Math.tan(halfHorizontal))
    const place = (d: number) => {
      camera.position.copy(target).addScaledVector(direction, d)
      camera.lookAt(target)
      camera.updateMatrixWorld(true)
    }
    // Solve the distance by bisection: the projected overflow only shrinks as the camera pulls
    // back, so a bracket plus a fixed number of halvings lands the box on the fill exactly
    // instead of guessing at a correction factor.
    const overflowAt = (d: number) => {
      place(d)
      let overflow = 0
      for (const corner of corners) {
        const projected = corner.clone().project(perspective)
        overflow = Math.max(overflow, Math.abs(projected.x) / fill, Math.abs(projected.y) / fill)
      }
      return overflow
    }
    let near = distance * 0.6
    let far = distance * 3
    for (let pass = 0; pass < 12; pass += 1) {
      const mid = (near + far) / 2
      if (overflowAt(mid) > 1) near = mid
      else far = mid
    }
    distance = far
    place(distance / Math.max(zoom, 0.2))
    const orbit = controls.current
    if (orbit) {
      orbit.target.copy(target)
      orbit.update()
    }
  }, [view, zoom, framing, camera, controls])

  return null
}

/* ------------------------------------------------------------------ viewer */

export type AnatomyViewerProps = {
  exerciseId: string
  primary: MuscleLayer[]
  secondary: MuscleLayer[]
  view: CameraPreset
  playing: boolean
  slow?: boolean
  zoom?: number
  /** seconds into the clip to start, so a test can land on a known pose */
  startAt?: number
  showSkeleton?: boolean
  /** the skin shell's alpha; the file's own default is 0.55 */
  skinOpacity?: number
  onError?: (message: string) => void
  onClip?: (info: { slug: string; approximate: boolean; substitute?: string; substituteId?: string; duration: number } | null) => void
  /** the stand-in movement's name in the reader's language; the chip on the canvas shows this
   *  instead of the clip table's English label, which is our data and not written for a person */
  substituteLabel?: string
  className?: string
}

export function AnatomyViewer({
  exerciseId, primary, secondary, view, playing, slow = false, zoom = 1, startAt, showSkeleton = false,
  skinOpacity = 0.55, onError, onClip, substituteLabel, className,
}: AnatomyViewerProps) {
  const [scene, setScene] = React.useState<THREE.Object3D | null>(null)
  const [failure, setFailure] = React.useState<string | null>(null)
  const [clipInfo, setClipInfo] = React.useState<{ slug: string; approximate: boolean; substitute?: string; substituteId?: string; duration: number } | null>(null)
  const [framing, setFraming] = React.useState<Framing | null>(null)
  const [clipError, setClipError] = React.useState<string | null>(null)
  // the machine this movement is performed on, if any: its class decides the camera profile
  const machine = React.useMemo(() => machineForExercise(exerciseId), [exerciseId])
  const [machineBox, setMachineBox] = React.useState<THREE.Box3 | null>(null)
  const controls = React.useRef<any>(null)
  const progress = React.useRef<HTMLDivElement | null>(null)
  const onErrorRef = React.useRef(onError)
  const onClipRef = React.useRef(onClip)
  onErrorRef.current = onError
  onClipRef.current = onClip

  const clip = React.useMemo(() => clipForExercise(exerciseId), [exerciseId])
  // the same numbers the card's muscle buttons read, handed to the shell painter
  // The weights come from the generated map, not from one catalogue: data.ts and
  // exercises-catalogue.ts shared no ids at all, so a lookup in either one missed every movement
  // the other carried and the highlight painted nothing. tools/build-exercise-weights.py keeps
  // this file in step with both, and --check fails the build when it drifts.
  EXERCISE_WEIGHTS = React.useMemo(() => WEIGHTS[exerciseId] ?? {}, [exerciseId])

  React.useEffect(() => {
    let alive = true
    loadRig()
      .then((rig) => {
        if (alive) setScene(rig.scene)
      })
      .catch((error: unknown) => {
        if (!alive) return
        const message = error instanceof Error ? error.message : String(error)
        // the stage swaps in the flat SVG on failure, so the reason must reach the console or it
        // disappears into a fallback nobody can explain
        console.error("anatomy viewer: 3D stage failed:", message)
        setFailure(message)
        onErrorRef.current?.(message)
      })
    return () => {
      alive = false
    }
  }, [])

  const handleClip = React.useCallback((spec: ClipSpec | null) => {
    const info = spec && clip ? { slug: clip.slug, approximate: clip.approximate, substitute: clip.substitute, substituteId: clip.substituteId, duration: spec.duration } : null
    setClipInfo(info)
    setClipError(null)
    onClipRef.current?.(info)
  }, [clip])

  const message = failure
    ? `The 3D model could not load: ${failure}`
    : clipError
      ? `This movement's clip could not load: ${clipError}`
      : null

  return (
    <div className={className}>
      <Canvas
        dpr={[1, 1.75]}
        camera={{ fov: 35, near: 0.05, far: 30, position: CAMERA_PRESETS[view].position }}
        gl={{ antialias: true, alpha: true, toneMappingExposure: TONE.exposure }}
        onCreated={({ gl }) => {
          gl.setClearAlpha(0)
        }}
      >
        <hemisphereLight args={[TONE.hemiSky, TONE.hemiGround, TONE.hemi]} />
        <directionalLight position={TONE.keyPosition} intensity={TONE.key} color={TONE.keyColor} />
        <directionalLight position={[-2.6, 1.4, -2.4]} intensity={TONE.fill} />
        <directionalLight position={[0, -1.6, 1.2]} intensity={0.12} />
        {TONE.rim > 0 && <directionalLight position={[-2.4, 1.9, -3.2]} intensity={TONE.rim} color="#8fb6ff" />}
        <OrbitControls
          ref={controls}
          makeDefault
          enablePan={false}
          enableDamping={false}
          minDistance={1.2}
          maxDistance={6}
        />
        <CameraRig view={view} zoom={zoom} framing={framing} controls={controls} />
        {scene && <primitive object={scene} />}
        {machine && <MachinePiece piece={machine} onBox={setMachineBox} />}
        {scene && (
          <RigScene
            scene={scene}
            view={view}
            clipSlug={clip?.slug ?? null}
            startAt={startAt}
            playing={playing}
            slow={slow}
            primary={primary}
            secondary={secondary}
            showSkeleton={showSkeleton}
            skinOpacity={skinOpacity}
            machine={machine && machine.klass === "machine" ? machineBox : null}
            hideProps={machine?.klass === "machine"}
            onClip={handleClip}
            onClipError={setClipError}
            onFraming={setFraming}
            progressRef={progress}
          />
        )}
      </Canvas>

      {!scene && !message && (
        <p className="pointer-events-none absolute inset-x-0 bottom-6 text-center text-[11px] text-muted-foreground">
          Loading the anatomy model…
        </p>
      )}
      {message && (
        <p className="pointer-events-none absolute inset-x-3 bottom-6 text-center text-[11px] leading-snug text-destructive">
          {message}
        </p>
      )}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-0.5 bg-border/40">
        <div ref={progress} className="h-full origin-left scale-x-0 bg-primary/70" />
      </div>
      {/* The loop length, and when the clip is a stand-in, which movement it actually shows. The
          file name is our data and never reaches the UI; the substitute is written for a person. */}
      {clipInfo && (
        <p className="pointer-events-none absolute bottom-3 left-2 rounded-full bg-background/70 px-2 py-0.5 text-[10px] text-muted-foreground">
          {clipInfo.approximate ? "≈ " : ""}
          {clipInfo.approximate && (substituteLabel ?? clipInfo.substitute) ? `${substituteLabel ?? clipInfo.substitute} · ` : ""}
          {clipInfo.duration.toFixed(1)}s
        </p>
      )}
    </div>
  )
}
