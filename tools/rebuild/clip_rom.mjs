#!/usr/bin/env node
/**
 * What the shipped clips actually demand of each joint, in degrees.
 *
 *   node tools/rebuild/clip_rom.mjs [rig.glb] [clip dir]
 *
 * The clips are meshopt-compressed, so they are read with three's own loader and evaluated with an
 * AnimationMixer. Each joint's orientation is expressed in the body frame (the hips) and compared with its
 * rest orientation there, which gives one rotation per joint, rest to animated, with the figure's own
 * orientation divided out. That rotation is split into its components about the body's axes:
 *
 *   flexion/extension  about +x (medio-lateral)   negative is flexion in this rig, see the sign table below
 *   abduction/adduction about +z (antero-posterior)
 *   axial rotation      about +y (vertical)
 *
 * A joint may be driven by a helper bone rather than by the segment bone. The rig is fragmented: the knee's
 * flexion lives on `Knee-Flexion.l`, not on `LeftLeg`, so a map that names only the segment bones reads the
 * knee as almost still. Where a joint is given one bone, that bone's own rotation is the joint angle; where
 * it is given two, the direction from the first to the second is the segment.
 */
import { readFileSync, readdirSync } from "node:fs"
import * as THREE from "three"
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js"
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js"

const RIG = process.argv[2] || "public/anatomy/body.fitted.glb"
const CLIPS = process.argv[3] || "public/anatomy/clips"

// joint: the bone whose rotation is the joint angle, or [segment bone, child bone] for a direction
const JOINTS = {
  shoulder: "LeftArm",
  elbow: "LeftForeArm",
  knee: "Knee-Flexionl", // the helper bone carries the knee, not LeftLeg
  hip: "LeftUpLeg",
  ankle: "LeftFoot",
  spine: "Spine",
}

// section 6: flexion, extension, abduction, adduction. Sign of flexion is negative in this rig.
const LIMITS = {
  shoulder: { flex: 168.8, ext: 40.0, abd: 150.0, add: 30.0 },
  elbow: { flex: 144.6, ext: 0.0 },
  hip: { flex: 130.4, ext: 17.4, abd: 40.0, add: 20.0 },
  knee: { flex: 137.7, ext: 0.0 },
  ankle: { flex: 12.7, ext: 54.6, abd: 30.0, add: 20.0 },
  neck: { flex: 45.0, ext: 45.0, abd: 45.0, add: 45.0 },
  spine: { flex: 60.0, ext: 25.0, abd: 25.0, add: 25.0 },
}

await MeshoptDecoder.ready
const loader = new GLTFLoader()
loader.setMeshoptDecoder(MeshoptDecoder)
const parse = (buf) =>
  new Promise((res, rej) => loader.parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength), "", res, rej))

const rig = await parse(readFileSync(RIG))
const scene = rig.scene
scene.updateMatrixWorld(true)

const bone = (name) => {
  let found = null
  scene.traverse((o) => {
    if (!found && o.isBone && o.name === name) found = o
  })
  return found
}

const hips = bone("Hips")
const hipsRest = hips.getWorldQuaternion(new THREE.Quaternion())
const bodyRel = (obj, qHips) => qHips.clone().invert().multiply(obj.getWorldQuaternion(new THREE.Quaternion()))
const joints = {}
for (const [joint, name] of Object.entries(JOINTS)) {
  const a = bone(name)
  if (!a) {
    console.error(`  (no bone named ${name} for ${joint})`)
    continue
  }
  joints[joint] = {
    a,
    parent: a.parent,
    relRest: bodyRel(a.parent, hipsRest).invert().multiply(bodyRel(a, hipsRest)),
  }
}

const split = (Q) => {
  let ang = 2 * Math.acos(Math.min(1, Math.abs(Q.w)))
  const sgn = Q.w < 0 ? -1 : 1
  const v = new THREE.Vector3(Q.x, Q.y, Q.z).multiplyScalar(sgn)
  const n = v.length()
  const axis = n > 1e-9 ? v.clone().divideScalar(n) : new THREE.Vector3(0, 1, 0)
  const deg = (ang * 180) / Math.PI
  return { flex: -axis.x * deg, abd: axis.z * deg, twist: axis.y * deg, total: deg }
}

const rows = []
const over = []
let measured = 0
const N = 60

for (const f of readdirSync(CLIPS).filter((x) => x.endsWith(".glb")).sort()) {
  const gltf = await parse(readFileSync(`${CLIPS}/${f}`))
  if (!gltf.animations || !gltf.animations.length) continue
  const clip = gltf.animations[0]
  const mixer = new THREE.AnimationMixer(scene)
  mixer.clipAction(clip).play()
  const peak = {}
  for (let k = 0; k <= N; k++) {
    mixer.setTime((clip.duration * k) / N)
    scene.updateMatrixWorld(true)
    const qHipsNow = hips.getWorldQuaternion(new THREE.Quaternion())
    for (const [joint, r] of Object.entries(joints)) {
      const rel = bodyRel(r.parent, qHipsNow).invert().multiply(bodyRel(r.a, qHipsNow))
      const Q = rel.multiply(r.relRest.clone().invert())
      const s = split(Q)
      if (!peak[joint] || Math.abs(s.total) > Math.abs(peak[joint].total)) peak[joint] = s
    }
  }
  mixer.stopAllAction()
  mixer.uncacheClip(clip)
  measured++
  for (const [joint, v] of Object.entries(peak)) {
    rows.push({ clip: f, joint, ...v })
    const lim = LIMITS[joint]
    if (!lim) continue
    // compare the total rotation with the joint's largest single-plane range: a clip that turns a joint
    // further than that in one movement is asking for something the joint cannot do in that plane
    const cap = Math.max(lim.flex || 0, lim.ext || 0, lim.abd || 0)
    if (v.total > cap + 2) over.push({ clip: f, joint, kind: "total rotation", got: v.total, lim: cap })
  }
}

console.log(`clips measured: ${measured}`)
const peakPerJoint = {}
for (const r of rows) if (!peakPerJoint[r.joint] || r.total > peakPerJoint[r.joint].total) peakPerJoint[r.joint] = r
console.log("\nlargest demand per joint (negative flexion = flexion in this rig's sign):")
for (const [joint, r] of Object.entries(peakPerJoint))
  console.log(
    `  ${joint.padEnd(9)} total ${r.total.toFixed(1).padStart(6)}  flex ${r.flex.toFixed(1).padStart(7)}` +
      `  abd ${r.abd.toFixed(1).padStart(7)}  twist ${r.twist.toFixed(1).padStart(7)}   ${r.clip}`,
  )

if (over.length) {
  console.log("\nOVER THE SECTION 6 LIMIT:")
  for (const o of over.sort((a, b) => b.got - b.lim - (a.got - a.lim)))
    console.log(`  ${o.clip.padEnd(34)} ${o.joint.padEnd(9)} ${o.kind.padEnd(10)} ${o.got.toFixed(1).padStart(7)} > ${o.lim}`)
} else {
  console.log("\nno clip exceeds a section 6 limit")
}
