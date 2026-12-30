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
// how far a probe turn goes when asking which way an axis bends a bone, radians
const PROBE = (10 * Math.PI) / 180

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

/** How many vertices of the body's skin are weighted to this bone, at any weight above a thousandth. */
const skinCoverage = (() => {
  let cache = null
  let cacheOf = null
  return (root, bone) => {
    if (cacheOf !== root) {
      cacheOf = root
      cache = new Map()
      let skinned = null
      root.traverse((o) => { if (!skinned && o.isSkinnedMesh) skinned = o })
      if (skinned) {
        const bones = skinned.skeleton.bones
        const index = skinned.geometry.getAttribute("skinIndex")
        const weight = skinned.geometry.getAttribute("skinWeight")
        const counts = new Map()
        for (let v = 0; v < index.count; v++) {
          for (let k = 0; k < 4; k++) {
            if (weight.getComponent(v, k) <= 0.001) continue
            const bone = bones[index.getComponent(v, k)]
            if (!bone) continue
            counts.set(bone, (counts.get(bone) ?? 0) + 1)
          }
        }
        cache = counts
      }
    }
    return cache.get(bone) ?? 0
  }
})()

/**
 * The third finger's proximal phalanx is called FingerBase in this body, not a phalanx name.
 *
 * The fallback is checked before it is trusted. On body.fitted.glb LeftFingerBase is a real left
 * middle-finger proximal phalanx - parent Metacarpal_bone-3rd_fingerl, child
 * Middle_phalanx_of_hand-3rd_fingerl - and NO vertex of the mesh carries any weight on it. Driving it
 * moves nothing while every caller believes a finger is being curled, which is the same failure as
 * the empty-axes gate below: a pose that reports success having moved nothing. So a miss throws, and a
 * fallback that turns out to be skinless throws too, instead of quietly driving a dead bone.
 */
const warnedDead = new Set()

function resolve(root, kind, digit, side) {
  const expected = boneName(kind, digit, side)
  const direct = root.getObjectByName(expected)
  if (direct) return direct
  if (digit === "3" && kind === "proximal") {
    const base = root.getObjectByName(side === "l" ? "LeftFingerBase" : "RightFingerBase")
    if (base) {
      if (skinCoverage(root, base) === 0) {
        // Not a throw: this bone's POSITION is still the right one for the palm frame and the props, and
        // throwing here would take the viewer down over a bone that could never have moved anything.
        // What must not happen is driving it quietly - so it is named, once, and the pose skips it.
        if (!warnedDead.has(base.name)) {
          warnedDead.add(base.name)
          if (typeof console !== "undefined") {
            console.error(
              `[grip-pose] ${base.name} carries no skin weight on this body, so a pose on it would move nothing. ` +
                `Expected ${expected}; falling back to ${base.name} for geometry only, and skipping it in the pose.`,
            )
          }
        }
        return base
      }
      return base
    }
  }
  throw new Error(`[grip-pose] bone miss: no bone named ${expected} (digit ${digit}, ${kind}, side ${side})`)
}

const headOf = (bone) => new THREE.Vector3().setFromMatrixPosition(bone.matrixWorld)

/**
 * The palm normal: across the hand from the wrist to the index and little knuckles, then turned to
 * the side the fingers already curl toward.
 *
 * This is the construction the rest of the project already uses - lib/anatomy/meshgrip/hand_frames.js
 * :66-70 and pose_core.js:65-72 - and it is the only one of the three that does not have to guess
 * which side of the plane is the palm. The three-knuckle cross product this file carried before is a
 * third construction, and it cannot answer the question: the three knuckles sit nearly on a line
 * (8.94 degrees apart, sin 0.155), so it names a plane and says nothing about which way is out. That
 * is why the sign had to be assumed - negated by hand - and an assumption that is right for the
 * fingers is not necessarily right for the wrist axes built from the same normal.
 *
 * Here the direction is measured, with the vendored solver's cue: each fingertip's offset from its
 * own knuckle is projected on the normal, the thumb tip is added, and a negative sum means the normal
 * points at the back of the hand, so it is flipped.
 *
 * Guard: a cross product that has truly collapsed carries no direction, and a near-zero axis
 * carrying 88 degrees tears a hand into shards rather than bending it. Below MIN_SIN the previous
 * good normal for that side is reused, and the degeneracy is logged loudly.
 */
const MIN_SIN = 0.02
const lastPalmNormal = new Map()

function palmNormal(root, side) {
  const hand = root.getObjectByName(side === "l" ? "LeftHand" : "RightHand")
  const index = resolve(root, "proximal", "2", side)
  const pinky = resolve(root, "proximal", "5", side)
  if (!hand || !index || !pinky) return lastPalmNormal.get(side) ?? null
  const wrist = headOf(hand)
  const u = headOf(index).sub(wrist)
  const v = headOf(pinky).sub(wrist)
  const cross = new THREE.Vector3().crossVectors(u, v)
  const sin = cross.length() / Math.max(u.length() * v.length(), 1e-12)
  if (!(sin >= MIN_SIN)) {
    const kept = lastPalmNormal.get(side)
    if (typeof console !== "undefined") {
      console.warn("[grip-pose] palm normal degenerate on side", side, "sin", sin.toFixed(3), kept ? "- keeping the last good one" : "- no fallback")
    }
    return kept ? kept.clone() : null
  }
  const n = cross.normalize()
  let cue = 0
  for (const digit of DIGITS) {
    const knuckle = resolve(root, "proximal", digit, side)
    const tip = resolve(root, "distal", digit, side)
    if (!knuckle || !tip) continue
    const base = headOf(knuckle)
    const along = base.clone().sub(wrist).normalize()
    const offset = headOf(tip).sub(base)
    cue += offset.sub(along.multiplyScalar(offset.dot(along))).dot(n)
  }
  const thumbTip = resolve(root, "distal", "1", side)
  if (thumbTip) cue += headOf(thumbTip).sub(wrist).dot(n)
  if (cue < 0) n.negate()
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
    const index = resolve(root, "proximal", "2", side)
    const wrist = root.getObjectByName(side === "l" ? "LeftHand" : "RightHand")
    if (index && wrist) {
      const along = headOf(index).sub(headOf(wrist)).normalize()
      // Which way does the thumb have to swing to come across the palm? Measured once, here, where
      // the matrices are fresh: a positive turn about the along direction moves the thumb tip along
      // along x r, and opposition is the turn that carries the tip toward the hand's midline. The
      // two hands mirror, so the sign is not the same on both - assuming it is what leaves one thumb
      // out in the air.
      const t1 = resolve(root, "proximal", "1", side)
      const t3 = resolve(root, "distal", "1", side)
      let oppose = 1
      if (t1 && t3) {
        const base = headOf(t1)
        const tip = headOf(t3)
        const move = new THREE.Vector3().crossVectors(along, tip.clone().sub(base))
        const offset = tip.clone().sub(headOf(wrist))
        const perp = offset.sub(along.clone().multiplyScalar(offset.dot(along)))
        if (move.dot(perp) > 0) oppose = -1
      }
      handFrames.set(side, { normal: normal.clone(), along, oppose })
    }
    const kinds = [
      ["1", ["proximal", "middle", "distal"]],
      ...DIGITS.map((d) => [d, ["proximal", "middle", "distal"]]),
    ]
    for (const [digit, list] of kinds) {
      for (let i = 0; i < list.length; i += 1) {
        const bone = resolve(root, list[i], digit, side)
        if (!bone) continue
        const child = i + 1 < list.length ? resolve(root, list[i + 1], digit, side) : null
        const prev = i > 0 ? resolve(root, list[i - 1], digit, side) : null
        // A bone's direction comes from its child, and the distal phalanx is last in every list, so
        // it has no child and never got an axis at all: the knuckle and the middle joint bent, the
        // fingertip stayed straight, and applyGripPose returned true anyway. The distal phalanx's
        // direction is the segment that leads into it.
        const dir = child
          ? headOf(child).sub(headOf(bone))
          : prev
            ? headOf(bone).sub(headOf(prev))
            : null
        if (!dir || dir.lengthSq() < 1e-12) continue
        dir.normalize()
        const world = new THREE.Vector3().crossVectors(dir, normal).normalize()
        // Which way is a positive turn? Measure it the way hand_frames.js does: turn the bone's own
        // direction a little about the axis, and keep the sign that carries it toward the palm. The
        // cross product's handedness differs between the two hands; assuming it, with a hardcoded
        // per-side sign, is what makes one hand curl backwards.
        const probe = dir.clone().applyAxisAngle(world, PROBE)
        if (probe.sub(dir).dot(normal) < 0) world.negate()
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
/** The measured hand frame per side, kept from buildAxes: the thumb's opposition turns about it. */
const handFrames = new Map()

/**
 * The palm frame for one hand - wrist, the direction along the hand, and the measured palm normal.
 * Exported because the bar has to be placed on the same anchor the fingers close around, and a
 * second copy of this arithmetic in the viewer is how the two drift apart.
 */
export function palmFrame(root, side) {
  const hand = root.getObjectByName(side === "l" ? "LeftHand" : "RightHand")
  const index = resolve(root, "proximal", "2", side)
  const normal = palmNormal(root, side)
  if (!hand || !index || !normal) return null
  const wrist = headOf(hand)
  const toKnuckle = headOf(index).sub(wrist)
  return { wrist, along: toKnuckle.clone().normalize(), length: toKnuckle.length(), normal }
}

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
export function applyGripPose(root, clipSlug, enabled = true, override = null, options = {}) {
  // The fingers can be held back while the wrist still turns: on this body the finger rotations tear the
  // skin (the hand's vertices follow the thumb's bones) and move almost nothing that reads at phone size,
  // so a clip can ask for the wrist's orientation without the fan.
  const driveFingers = options.fingers !== false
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
    // A bone with no skin moves nothing. Driving it silently is the failure this file has already been
    // bitten by once; it is refused here rather than rotated for show.
    if (bone && skinCoverage(root, bone) === 0) {
      if (!warnedDead.has("posed:" + bone.name)) {
        warnedDead.add("posed:" + bone.name)
        if (typeof console !== "undefined") {
          console.error(`[grip-pose] not driving ${bone.name}: no skin weight, the pose would move nothing there.`)
        }
      }
      return
    }
    const axis = axes.get(bone.uuid)
    if (!axis) return
    bone.quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(axis, rad(deg)))
  }
  // Every axis was oriented so that a positive angle is flexion on both hands (buildAxes probes it
  // and flips where the cross product's handedness disagrees), so the authored angles apply as
  // written. The per-side sign this loop used to carry was that hardcoded mirror.
  for (const side of ["l", "r"]) {
    if (driveFingers) {
      for (const digit of DIGITS) {
        const p = resolve(root, "proximal", digit, side)
        const m = resolve(root, "middle", digit, side)
        const d = resolve(root, "distal", digit, side)
        if (p) turn(p, pose.proximal)
        if (m) turn(m, pose.middle)
        if (d) turn(d, pose.distal)
      }
    }
    const t1 = resolve(root, "proximal", "1", side)
    const t2 = resolve(root, "middle", "1", side)
    const t3 = resolve(root, "distal", "1", side)
    // The thumb is the one digit that has to leave its own plane: flexion alone curls it up beside
    // the palm and it never crosses a handle. The turn is about the HAND'S ALONG DIRECTION, not the
    // palm normal, and that is a measurement rather than a preference: about the palm normal the tip
    // never got closer than 26.5 mm from the shaft's axis, whichever way it was turned, because that
    // rotation swings the thumb inside the palm's own plane. About the along direction it closes
    // steadily - 19.4 mm at 35 degrees, 15.2 at 45, 13.2 at 50, 11.8 at 55 - so 50 degrees puts the
    // pad on the shaft's 14.5 mm surface, and past 60 it starts back out again.
    if (driveFingers && t1 && pose.thumbAbduct) {
      const frame = handFrames.get(side)
      if (frame) {
        const q = new THREE.Quaternion()
        t1.getWorldQuaternion(q)
        const local = frame.along.clone().applyQuaternion(q.invert()).normalize()
        t1.quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(local, rad(pose.thumbAbduct) * (frame.oppose ?? 1)))
      }
    }
    if (driveFingers) {
      if (t1) turn(t1, pose.thumbProximal)
      if (t2) turn(t2, pose.thumbMiddle)
      if (t3) turn(t3, pose.thumbDistal)
    }
  }
  return true
}

export const GRIP_SETS = Object.keys(POSES).filter((k) => !k.startsWith("$") && k !== "exercises")
