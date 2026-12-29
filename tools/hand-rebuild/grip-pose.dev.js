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
  if (typeof console !== "undefined") {
    console.warn("[grip-pose] bone miss:", boneName(kind, digit, side), "digit", digit, kind, side)
  }
  if (digit === "3" && kind === "proximal") {
    return root.getObjectByName(side === "l" ? "LeftFingerBase" : "RightFingerBase")
  }
  return null
}

const headOf = (bone) => new THREE.Vector3().setFromMatrixPosition(bone.matrixWorld)

/**
 * The palm's normal, and WHICH SIDE IT POINTS TO: this vector points INTO the palm, out through the
 * palm's surface. Every use depends on that - the flexion axes are bone direction crossed with it.
 *
 * THREE guards, all of which the first attempt at this lacked, and the hand shattered without them:
 *
 * 1. THE WRIST COMES FROM THE SAME PATH AS THE KNUCKLES. Walk up the parent chain from the index
 *    proximal phalanx to the hand node; never look the wrist up separately. A scene can carry more than
 *    one copy of a skeleton (this app loads body.fitted.glb and body.rig.glb, and the rig shares the
 *    fitted body's bones), and two lookups by different routes can land on different copies, i.e. in two
 *    different vertex spaces. A normal built from points in two spaces is garbage, and a garbage axis
 *    carrying 88 degrees tears a hand into shards rather than bending it.
 * 2. THE MAGNITUDE IS CHECKED BEFORE IT IS USED. sin(angle) between the two arms is the length of the
 *    normalised cross product; below FALLBACK_SIN the wrist construction is abandoned for the
 *    three-knuckle one, which stays stable when a curled hand brings the wrist-to-knuckle arms together.
 * 3. ONE SIGNED NORMAL FOR EVERYTHING: the flexion axes and the thumb's abduction axis both come from
 *    it, so they cannot disagree.
 */
const FALLBACK_SIN = 0.25

function handNodeOf(bone) {
  let node = bone
  for (let i = 0; i < 6 && node; i += 1) {
    if (/Hand$/.test(node.name)) return node
    node = node.parent
  }
  return null
}

function palmNormal(root, side) {
  const a = resolve(root, "proximal", "2", side)
  const b = resolve(root, "proximal", "3", side)
  const c = resolve(root, "proximal", "5", side)
  if (!a || !b || !c) return null
  const wrist = handNodeOf(a)
  const out = new THREE.Vector3()
  if (wrist) {
    const ab = headOf(a).sub(headOf(wrist))
    const ac = headOf(c).sub(headOf(wrist))
    const cross = new THREE.Vector3().crossVectors(ab, ac)
    const sin = cross.length() / Math.max(ab.length() * ac.length(), 1e-12)
    if (sin >= FALLBACK_SIN) out.copy(cross.normalize())
  }
  if (out.lengthSq() === 0) {
    out.crossVectors(headOf(b).sub(headOf(a)), headOf(c).sub(headOf(a)))
    if (out.lengthSq() < 1e-12) return null
    out.normalize()
  }
  return out.negate() // both constructions come out dorsal on this rig; the palm is the other side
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
        if (!bone) continue
        const child = i + 1 < list.length ? resolve(root, list[i + 1], digit, side) : null
        // The last phalanx has no child to point along, and it used to be skipped for that reason -
        // so the fingertip never curled and the finger stayed straight no matter what the pose said.
        // Its own direction is the parent-to-head vector, which is the same axis the others use.
        const dir = child
          ? headOf(child).sub(headOf(bone)).normalize()
          : headOf(bone).sub(headOf(bone.parent)).normalize()
        const world = new THREE.Vector3().crossVectors(dir, normal).normalize()
        const q = new THREE.Quaternion()
        bone.getWorldQuaternion(q)
        const local = world.clone().applyQuaternion(q.invert()).normalize()
        axes.set(bone.uuid, local)
      }
    }
    // Abduction turns the thumb about the palm normal, which is the axis that carries it across the
    // palm rather than curling it where it stands.
    const thumb = resolve(root, "proximal", "1", side)
    if (thumb) {
      const q = new THREE.Quaternion()
      thumb.getWorldQuaternion(q)
      thumbAbductAxes.set(side, normal.clone().applyQuaternion(q.invert()).normalize())
    }
  }
  return axes
}

let axes = null
let axesOf = null
let wristAxes = null
const thumbAbductAxes = new Map()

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
    // Abduct first, then curl: the thumb has to be carried across the palm before flexion puts its
    // tip over the front of the index, which is the lock the reference shows.
    if (t1 && pose.thumbAbduct) {
      const axis = thumbAbductAxes.get(side)
      if (axis) t1.quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(axis, rad(sign * pose.thumbAbduct)))
    }
    if (t1) turn(t1, sign * pose.thumbProximal)
    if (t2) turn(t2, sign * pose.thumbMiddle)
    if (t3) turn(t3, sign * pose.thumbDistal)
  }
  return true
}

export const GRIP_SETS = Object.keys(POSES).filter((k) => !k.startsWith("$") && k !== "exercises")
