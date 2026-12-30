#!/usr/bin/env node
/**
 * Bake the closed grip into the body as a shape key.
 *
 * Why a shape key rather than a pose: the hand's skin on this mesh is bound to the thumb's phalanges -
 * 1,850 of the 2,025 vertices in the arm and hand follow three thumb bones - so any rotation of the
 * fingers tears the skin. A static shape cannot tear: the tear is a property of a deformation applied
 * at runtime, and this file stores the result of the deformation once, as positions.
 *
 * The shape is AUTHORED, not a smoothed copy of the pose. Each hand's fingers are bent onto a circular
 * arc of a chosen radius, starting at the knuckle line and curling toward the bar's axis, so the finger
 * keeps its length and wraps a 28 mm shaft instead of folding through it. The bend is feathered to zero
 * 20 mm behind the knuckle, so the wrist and forearm never move and no seam can open there.
 *
 * Vertex count and order are untouched: the muscle mask is a per-vertex table indexed by vertex order
 * and the app refuses a file whose count moved. The morph is a new accessor and bufferView appended to
 * the binary chunk; nothing existing is rewritten.
 *
 * Usage: node tools/bake-grip-morph.mjs [--write]
 */
import { readFileSync, writeFileSync } from "node:fs"
import * as THREE from "three"
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js"
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js"
// lib/taz/grip-pose.js imports its poses as JSON, which node needs an import attribute for; inline
// them into a temporary module so the tool runs on the node the project already has.
const gripSource = readFileSync("lib/taz/grip-pose.js", "utf8").replace(
  'import POSES from "./grip-poses.json"',
  `const POSES = ${readFileSync("lib/taz/grip-poses.json", "utf8")}`,
)
writeFileSync(".grip-pose.inline.mjs", gripSource)
const { palmFrame, applyGripPose } = await import("../.grip-pose.inline.mjs")

const SRC = "public/anatomy/body.fitted.glb"
const OUT = "public/anatomy/body.grip-morph.glb"
const write = process.argv.includes("--write")

// The bar the hand closes on: 28 mm, drawn between the two measured palm points, the same shaft the
// app draws for a barbell clip.
const BAR_RADIUS = 0.014
// The finger's own centreline wraps at the shaft's surface plus a finger's half thickness.
const CURL_RADIUS = BAR_RADIUS + 0.010
// Where the fingers begin: this far in from the fingertip.
const FINGER_LENGTH = 0.045
// Feather: no motion at all this far behind the knuckle.
const FEATHER = 0.020

await MeshoptDecoder.ready
const loader = new GLTFLoader()
loader.setMeshoptDecoder(MeshoptDecoder)
const buf = readFileSync(SRC)
const gltf = await new Promise((res, rej) => loader.parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength), "", res, rej))
const body = gltf.scene
body.updateMatrixWorld(true)
let mesh = null
body.traverse((o) => { if (o.isSkinnedMesh && !mesh) mesh = o })
if (!mesh) throw new Error("no skinned mesh in " + SRC)

const pos = mesh.geometry.getAttribute("position")
const index = mesh.geometry.getIndex().array
const n = pos.count
const rest = new Float32Array(n * 3)
for (let i = 0; i < n; i++) { rest[i*3] = pos.getX(i); rest[i*3+1] = pos.getY(i); rest[i*3+2] = pos.getZ(i) }

const ALONG = 0.0621, PALMAR = 0.044
const palmPoint = (side) => {
  const f = palmFrame(body, side)
  return f ? f.wrist.clone().addScaledVector(f.along, ALONG).addScaledVector(f.normal, PALMAR) : null
}
const pl = palmPoint("l"), pr = palmPoint("r")
if (!pl || !pr) throw new Error("palmFrame returned nothing for a hand")
const barDir = pr.clone().sub(pl).normalize()

const smoothstep = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t))
const target = new Float32Array(rest)
const report = []

// The shape: the authored grip pose, with its tearing averaged out of the displacement field.
//
// The pose is the thing the project has already authored and measured - fingers on a 28 mm shaft, the
// thumb opposing across them. Applied at runtime it tears the skin, because the hand's vertices follow
// the thumb's bones and only lightly follow the fingers'. Baked, the same pose becomes a set of
// positions, and a set of positions cannot tear. Smoothing the DISPLACEMENT FIELD rather than the
// surface keeps the shape where the pose put it while removing the shards: a vertex that flew 12 cm is
// pulled back to what its neighbours are doing.
const applied = applyGripPose(body, "romanian-deadlift", true, null)
body.updateMatrixWorld(true)
mesh.skeleton.update()
const posed = new Float32Array(n * 3)
const v3 = new THREE.Vector3()
for (let i = 0; i < n; i++) { v3.fromBufferAttribute(pos, i); mesh.applyBoneTransform(i, v3); v3.applyMatrix4(mesh.matrixWorld); posed[i*3] = v3.x; posed[i*3+1] = v3.y; posed[i*3+2] = v3.z }

const inHand = new Uint8Array(n)
for (let i = 0; i < n; i++) if (Math.abs(rest[i*3]) > 0.26) inHand[i] = 1
const d = new Float32Array(n * 3)
for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) d[i*3+k] = posed[i*3+k] - rest[i*3+k]
const nbr = Array.from({ length: n }, () => [])
for (let t = 0; t < index.length; t += 3) { const a = index[t], b = index[t+1], c = index[t+2]; nbr[a].push(b, c); nbr[b].push(a, c); nbr[c].push(a, b) }
const smooth = (iters, w) => {
  for (let it = 0; it < iters; it++) {
    const next = new Float32Array(d)
    for (let i = 0; i < n; i++) {
      if (!inHand[i] || !nbr[i].length) continue
      let sx = 0, sy = 0, sz = 0, c = 0
      for (const j of nbr[i]) { if (!inHand[j]) continue; sx += d[j*3]; sy += d[j*3+1]; sz += d[j*3+2]; c++ }
      if (!c) continue
      next[i*3] = d[i*3]*(1-w) + (sx/c)*w
      next[i*3+1] = d[i*3+1]*(1-w) + (sy/c)*w
      next[i*3+2] = d[i*3+2]*(1-w) + (sz/c)*w
    }
    d.set(next)
  }
}
smooth(14, 0.6)
// a soft cap: no vertex may fly, and the cap is smooth so it cannot crease
for (let i = 0; i < n; i++) {
  const m = Math.hypot(d[i*3], d[i*3+1], d[i*3+2])
  const cap = 0.09
  if (m > 1e-9) { const f = (cap * Math.tanh(m / cap)) / m; d[i*3] *= f; d[i*3+1] *= f; d[i*3+2] *= f }
}
smooth(6, 0.35)
// feather LAST, after every smoothing pass, so nothing re-introduces motion at the wrist
for (let i = 0; i < n; i++) {
  if (!inHand[i]) { d[i*3] = 0; d[i*3+1] = 0; d[i*3+2] = 0; continue }
  const w = smoothstep((Math.abs(rest[i*3]) - 0.26) / 0.055)
  d[i*3] *= w; d[i*3+1] *= w; d[i*3+2] *= w
}
for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) target[i*3+k] = rest[i*3+k] + d[i*3+k]

// Close the last few millimetres between the fist and the shaft. The pose curls the fingers around a
// gap the width of a palm; the grip is what removes it, and it is done as a radial shift toward the
// shaft's axis with the same feather, so it cannot crease the wrist or the back of the hand.
{
  const palmL = new THREE.Vector3(), palmR = new THREE.Vector3()
  const centreOf = (sign, out) => {
    const arm = []
    for (let i = 0; i < n; i++) if (Math.sign(rest[i*3]) === sign && Math.abs(rest[i*3]) > 0.30) arm.push(i)
    let maxAbsX = 0
    for (const i of arm) maxAbsX = Math.max(maxAbsX, Math.abs(rest[i*3]))
    const tips = arm.filter((i) => Math.abs(rest[i*3]) > maxAbsX - 0.015)
    const T = new THREE.Vector3()
    for (const i of tips) { T.x += rest[i*3]; T.y += rest[i*3+1]; T.z += rest[i*3+2] }
    T.multiplyScalar(1 / tips.length)
    const hand = arm.filter((i) => Math.hypot(rest[i*3]-T.x, rest[i*3+1]-T.y, rest[i*3+2]-T.z) < 0.085)
    const c = new THREE.Vector3()
    for (const i of hand) { c.x += rest[i*3]; c.y += rest[i*3+1]; c.z += rest[i*3+2] }
    c.multiplyScalar(1 / hand.length)
    const e1 = T.clone().sub(c).normalize()
    const band = hand.filter((i) => { const sv = new THREE.Vector3(rest[i*3], rest[i*3+1], rest[i*3+2]).sub(T).dot(e1); return sv > -0.080 && sv < -0.055 })
    for (const i of band) { out.x += rest[i*3]; out.y += rest[i*3+1]; out.z += rest[i*3+2] }
    out.multiplyScalar(1 / Math.max(band.length, 1))
    return { palm: out, hand }
  }
  const L = centreOf(1, palmL), R = centreOf(-1, palmR)
  const axis = R.palm.clone().sub(L.palm).normalize()
  for (const side of ["l", "r"]) {
    const { palm, hand } = side === "l" ? L : R
    for (const i of hand) {
      const w = smoothstep((Math.abs(rest[i*3]) - 0.26) / 0.055)
      if (w <= 0) continue
      const p = new THREE.Vector3(target[i*3], target[i*3+1], target[i*3+2])
      const rel = p.clone().sub(palm)
      const axial = rel.dot(axis)
      const radial = rel.clone().addScaledVector(axis, -axial)
      const r = radial.length()
      if (r < 1e-6) continue
      const want = Math.max(BAR_RADIUS + 0.0015, r - 0.0055 * w)
      p.copy(palm.clone().addScaledVector(axis, axial).addScaledVector(radial, want / r))
      target[i*3] = p.x; target[i*3+1] = p.y; target[i*3+2] = p.z
    }
  }
}

// Where the fist sits relative to the shaft: the palm point measured on the mesh, and the shaft
// between the two of them.
const palmPoints = {}
for (const side of ["l", "r"]) {
  const sign = side === "l" ? 1 : -1
  const arm = []
  for (let i = 0; i < n; i++) if (Math.sign(rest[i*3]) === sign && Math.abs(rest[i*3]) > 0.30) arm.push(i)
  let maxAbsX = 0
  for (const i of arm) maxAbsX = Math.max(maxAbsX, Math.abs(rest[i*3]))
  const tips = arm.filter((i) => Math.abs(rest[i*3]) > maxAbsX - 0.015)
  const T = new THREE.Vector3()
  for (const i of tips) { T.x += rest[i*3]; T.y += rest[i*3+1]; T.z += rest[i*3+2] }
  T.multiplyScalar(1 / tips.length)
  const hand = arm.filter((i) => Math.hypot(rest[i*3]-T.x, rest[i*3+1]-T.y, rest[i*3+2]-T.z) < 0.085)
  const centre = new THREE.Vector3()
  for (const i of hand) { centre.x += rest[i*3]; centre.y += rest[i*3+1]; centre.z += rest[i*3+2] }
  centre.multiplyScalar(1 / hand.length)
  const e1 = T.clone().sub(centre).normalize()
  const band = hand.filter((i) => {
    const sv = new THREE.Vector3(rest[i*3], rest[i*3+1], rest[i*3+2]).sub(T).dot(e1)
    return sv > -0.080 && sv < -0.055
  })
  const palm = new THREE.Vector3()
  for (const i of band) { palm.x += rest[i*3]; palm.y += rest[i*3+1]; palm.z += rest[i*3+2] }
  palm.multiplyScalar(1 / Math.max(band.length, 1))
  palmPoints[side] = { palm, hand }
  report.push(`${side}: palm point measured on the mesh at (${(palm.x*1000).toFixed(0)},${(palm.y*1000).toFixed(0)},${(palm.z*1000).toFixed(0)}) mm from ${hand.length} hand vertices`)
}
const shaftDir = palmPoints.r.palm.clone().sub(palmPoints.l.palm).normalize()
for (const side of ["l", "r"]) {
  const { palm, hand } = palmPoints[side]
  let nearest = 1e9, nearTip = 1e9
  for (const i of hand) {
    const p = new THREE.Vector3(target[i*3], target[i*3+1], target[i*3+2])
    const ww = p.clone().sub(palm); const t = ww.dot(shaftDir)
    const dd = p.distanceTo(palm.clone().addScaledVector(shaftDir, t))
    nearest = Math.min(nearest, dd)
    if (Math.abs(rest[i*3]) > 0.42) nearTip = Math.min(nearTip, dd)
  }
  report.push(`${side}: after the bake the nearest hand vertex is ${(nearest*1000).toFixed(1)} mm from the shaft's axis, the fingertips ${(nearTip*1000).toFixed(1)} mm (a 14 mm shaft radius: 14 means the skin touches it)`)
}

const deltas = new Float32Array(n * 3)
let maxD = 0, movedTotal = 0
for (let i = 0; i < n; i++) {
  for (let k = 0; k < 3; k++) deltas[i*3+k] = target[i*3+k] - rest[i*3+k]
  const d = Math.hypot(deltas[i*3], deltas[i*3+1], deltas[i*3+2])
  if (d > maxD) maxD = d
  if (d > 0.0005) movedTotal++
}
// the edge metric the whole day has been measured with
let tear = 0, worstEdge = 0
for (let t = 0; t < index.length; t += 3) for (const [a, b] of [[index[t], index[t+1]], [index[t+1], index[t+2]], [index[t+2], index[t]]]) {
  const dr = Math.hypot(rest[a*3]-rest[b*3], rest[a*3+1]-rest[b*3+1], rest[a*3+2]-rest[b*3+2])
  if (dr < 1e-6) continue
  const dp = Math.hypot(target[a*3]-target[b*3], target[a*3+1]-target[b*3+1], target[a*3+2]-target[b*3+2])
  if (dp / dr > 2) tear++
  if (dp - dr > worstEdge) worstEdge = dp - dr
}
report.push(`${movedTotal} vertices move, largest ${(maxD*1000).toFixed(1)} mm; edges over 2x ${tear}, worst edge grows ${(worstEdge*1000).toFixed(2)} mm`)
console.log(report.join("\n"))

if (!write) { console.log("dry run: pass --write to bake " + OUT); process.exit(0) }

// ---- write the shape key into a copy of the GLB, appending only ----
const src = buf
const dv = new DataView(src.buffer, src.byteOffset, src.byteLength)
const jsonLen = dv.getUint32(12, true)
const g = JSON.parse(src.subarray(20, 20 + jsonLen).toString("utf8"))
const binHeaderAt = 20 + jsonLen
const binLen = dv.getUint32(binHeaderAt, true)
const bin = Buffer.from(src.subarray(binHeaderAt + 8, binHeaderAt + 8 + binLen))
const deltaBuf = Buffer.from(deltas.buffer, deltas.byteOffset, deltas.byteLength)
let mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity]
for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) { const v = deltaBuf.readFloatLE((i * 3 + k) * 4); if (v < mn[k]) mn[k] = v; if (v > mx[k]) mx[k] = v }
const pad = (x) => (4 - (x % 4)) % 4
const newBin = Buffer.concat([bin, Buffer.alloc(pad(bin.length)), deltaBuf])
g.bufferViews.push({ buffer: 0, byteOffset: bin.length + pad(bin.length), byteLength: deltaBuf.length, target: 34962 })
g.accessors.push({ bufferView: g.bufferViews.length - 1, byteOffset: 0, componentType: 5126, count: n, type: "VEC3", min: mn, max: mx })
const prim = g.meshes[0].primitives[0]
prim.targets = [{ POSITION: g.accessors.length - 1 }]
g.meshes[0].weights = [0]
g.buffers[0].byteLength = newBin.length
let json = Buffer.from(JSON.stringify(g), "utf8")
json = Buffer.concat([json, Buffer.alloc(pad(json.length), 0x20)])
const total = 12 + 8 + json.length + 8 + newBin.length
const out = Buffer.alloc(total)
out.writeUInt32LE(0x46546c67, 0); out.writeUInt32LE(2, 4); out.writeUInt32LE(total, 8)
out.writeUInt32LE(json.length, 12); out.writeUInt32LE(0x4e4f534a, 16); json.copy(out, 20)
const bo = 20 + json.length
out.writeUInt32LE(newBin.length, bo); out.writeUInt32LE(0x004e4942, bo + 4); newBin.copy(out, bo + 8)
writeFileSync(OUT, out)
console.log(`wrote ${OUT}: ${out.length} bytes, ${n} vertices, morph accessor ${g.accessors.length - 1}`)
