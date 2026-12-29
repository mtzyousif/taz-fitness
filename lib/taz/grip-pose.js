/**
 * One authored grip pose per handle diameter, applied after the mixer every frame.
 *
 * The fingers close on the handle and stay closed: the pose is static in the hand's own frame, so
 * the wrist and arm animation carries it without the grip sliding. The flexion axis for every
 * phalanx is computed once from the hand's own geometry - the bone's direction crossed with the
 * palm normal - so nothing here depends on the rig's axis convention or on a bone being a child of
 * the hand.
 *
 * This replaces the vendored solver on the shipping path. There is exactly one thing that decides
 * where a hand goes, and it is this file plus grip-poses.json.
 */
import * as THREE from "three"
import POSES from "./grip-poses.json"

const ORDINAL = { "2": "2nd", "3": "3rd", "4": "4th", "5": "5th" }
const DIGITS = ["2", "3", "4", "5"]

const sanitize = (name) => name.replace(/ /g, "_").replace(/\./g, "")

function boneName(kind, digit, side) {
  const s = side === "l" ? "l" : "r"
  if (digit === "1") {
    if (kind === "proximal") return s === "l" ? "LeftThumb" : "RightThumb"
    return sanitize(`${kind === "middle" ? "Proximal" : "Distal"} phalanx of hand-1st finger.${s}`)
  }
  const pos = kind === "proximal" ? "Proximal" : kind === "middle" ? "Middle" : "Distal"
  return sanitize(`${pos} phalanx of hand-${ORDINAL[digit]} finger.${s}`)
}

/** The third finger's proximal phalanx is called FingerBase in this body, not a phalanx name. */
function resolve(root, kind, digit, side) {
  const direct = root.getObjectByName(boneName(kind, digit, side))
  if (direct) return direct
  if (digit === "3" && kind === "proximal") {
    const base = root.getObjectByName(side === "l" ? "LeftFingerBase" : "RightFingerBase")
    if (base) return base
  }
  // Only a miss on both routes is a miss. Warning before the FingerBase fallback cried wolf on the
  // third proximal phalanx every single call, which trains you to ignore the line that matters.
  if (typeof console !== "undefined") {
    console.error("[grip-pose] bone miss:", boneName(kind, digit, side), "digit", digit, kind, side)
  }
  return null
}

const headOf = (bone) => new THREE.Vector3().setFromMatrixPosition(bone.matrixWorld)

/**
 * The palm normal: the plane through the three knuckles, which holds for every pose.
 *
 * ONE change from the shipped construction: the result is NEGATED, so this vector points INTO the palm.
 * The shipped version returned the dorsal side - it named a plane and never said which side was out, so
 * the direction was assumed - and with the dorsal side the app curled both hands backwards. This is the
 * sign flip that produced the only closed fist we have rendered, tested here on a clean scene.
 *
 * Guard: a cross product that has truly collapsed carries no direction, and a near-zero axis carrying
 * 88 degrees tears a hand into shards rather than bending it. Below MIN_SIN the previous good normal
 * for that side is reused, and the degeneracy is logged loudly.
 *
 * MIN_SIN is 0.02 and not more: the knuckle line is nearly straight by design, so this construction
 * runs at sin 0.155 (8.94 degrees between the two arms) in the healthy open hand. A threshold of 0.25
 * called that degenerate on every frame, returned null, and left the fingers untouched.
 */
const MIN_SIN = 0.02
const lastPalmNormal = new Map()

function palmNormal(root, side) {
  const a = resolve(root, "proximal", "2", side)
  const b = resolve(root, "proximal", "3", side)
  const c = resolve(root, "proximal", "5", side)
  if (!a || !b || !c) return lastPalmNormal.get(side) ?? null
  const ab = headOf(b).sub(headOf(a))
  const ac = headOf(c).sub(headOf(a))
  const cross = new THREE.Vector3().crossVectors(ab, ac)
  const sin = cross.length() / Math.max(ab.length() * ac.length(), 1e-12)
  if (!(sin >= MIN_SIN)) {
    const kept = lastPalmNormal.get(side)
    if (typeof console !== "undefined") {
      console.warn("[grip-pose] palm normal degenerate on side", side, "sin", sin.toFixed(3), kept ? "- keeping the last good one" : "- no fallback")
    }
    return kept ? kept.clone() : null
  }
  const n = cross.normalize().negate()
  lastPalmNormal.set(side, n.clone())
  return n
}

/** Local flexion axis per phalanx, from the bone's direction crossed with the palm normal. */
function buildAxes(root) {
  const axes = new Map()
  root.updateMatrixWorld(true)
  for (const side of ["l", "r"]) {
    const normal = palmNormal(root, side)
    if (!normal) continue
    const kinds = [
      ["1", ["proximal", "middle", "distal"]],
      ...DIGITS.map((d) => [d, ["proximal", "middle", "distal"]]),
    ]
    for (const [digit, list] of kinds) {
      for (let i = 0; i < list.length; i += 1) {
        const bone = resolve(root, list[i], digit, side)
        const child = i + 1 < list.length ? resolve(root, list[i + 1], digit, side) : null
        if (!bone || !child) continue
        const dir = headOf(child).sub(headOf(bone)).normalize()
        const world = new THREE.Vector3().crossVectors(dir, normal).normalize()
        const q = new THREE.Quaternion()
        bone.getWorldQuaternion(q)
        const local = world.clone().applyQuaternion(q.invert()).normalize()
        axes.set(bone.uuid, local)
      }
    }
  }
  return axes
}

let axes = null
let axesOf = null
let wristAxes = null

/** Forearm direction and the two wrist axes, per side, from the body's own geometry. */
function buildWristAxes(root) {
  const out = new Map()
  root.updateMatrixWorld(true)
  for (const side of ["l", "r"]) {
    const hand = root.getObjectByName(side === "l" ? "LeftHand" : "RightHand")
    const fore = root.getObjectByName(sanitize(`Radius.${side}`)) ?? root.getObjectByName(side === "l" ? "LeftArm" : "RightArm")
    if (!hand || !fore) continue
    const dir = headOf(hand).sub(headOf(fore)).normalize()
    const normal = palmNormal(root, side)
    if (!normal) continue
    const flexAxis = new THREE.Vector3().crossVectors(dir, normal).normalize()
    const q = new THREE.Quaternion()
    hand.getWorldQuaternion(q).invert()
    out.set(side, {
      hand,
      flex: flexAxis.clone().applyQuaternion(q).normalize(),
      roll: dir.clone().applyQuaternion(q).normalize(),
    })
  }
  return out
}

/**
 * @param {import('three').Object3D} root
 * @param {string|null} clipSlug
 * @param {boolean} [enabled]
 * @param {{flex:number, roll:number}|null} [override]
 *
 * Apply the grip for an exercise. Call after mixer.update and before render.
 * `enabled` false leaves the hands exactly as the clip made them, which is what the before/after
 * frames are shot with.
 */
export function applyGripPose(root, clipSlug, enabled = true, override = null) {
  const key = POSES.clips[clipSlug]
  if (!enabled || !key) return false
  const pose = POSES[key]
  if (!pose) return false
  if (!axes || axesOf !== root) {
    axes = buildAxes(root)
    axesOf = root
  }
  // A pose that applies to nothing must never report success. This is the gate that would have caught
  // the null palm normal: it returned true having moved zero bones, and the frames looked like a clip
  // problem for a whole night.
  if (axes.size === 0) {
    if (typeof console !== "undefined") {
      console.error("[grip-pose] refusing to apply: no flexion axis was built for any phalanx. The palm normal is null or degenerate on both sides, so this pose would move nothing.")
    }
    return false
  }
  const rad = (deg) => (deg * Math.PI) / 180
  const wrist = override ?? POSES.wrist[clipSlug]
  if (wrist) {
    if (!wristAxes || axesOf !== root) wristAxes = buildWristAxes(root)
    for (const side of ["l", "r"]) {
      const w = wristAxes.get(side)
      if (!w) continue
      const q = new THREE.Quaternion()
      if (wrist.flex) q.multiply(new THREE.Quaternion().setFromAxisAngle(w.flex, rad(wrist.flex)))
      if (wrist.roll) q.multiply(new THREE.Quaternion().setFromAxisAngle(w.roll, rad(wrist.roll)))
      w.hand.quaternion.multiply(q)
    }
  }
  const turn = (bone, deg) => {
    const axis = axes.get(bone.uuid)
    if (!axis) return
    bone.quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(axis, rad(deg)))
  }
  // The flexion axis is built from the bone direction crossed with the palm normal, and that cross
  // product comes out with opposite handedness on the two sides: the same positive angle curls the
  // right hand and extends the left. Mirror the angle rather than special-casing the axis.
  for (const side of ["l", "r"]) {
    const sign = side === "l" ? -1 : 1
    for (const digit of DIGITS) {
      const p = resolve(root, "proximal", digit, side)
      const m = resolve(root, "middle", digit, side)
      const d = resolve(root, "distal", digit, side)
      if (p) turn(p, sign * pose.proximal)
      if (m) turn(m, sign * pose.middle)
      if (d) turn(d, sign * pose.distal)
    }
    const t1 = resolve(root, "proximal", "1", side)
    const t2 = resolve(root, "middle", "1", side)
    const t3 = resolve(root, "distal", "1", side)
    if (t1) turn(t1, sign * pose.thumbProximal)
    if (t2) turn(t2, sign * pose.thumbMiddle)
    if (t3) turn(t3, sign * pose.thumbDistal)
  }
  return true
}

export const GRIP_SETS = Object.keys(POSES).filter((k) => !k.startsWith("$") && k !== "exercises")
