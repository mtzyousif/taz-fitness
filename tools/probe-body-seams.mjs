#!/usr/bin/env node
/**
 * Bake the muscle relief that the fitted body's smooth surface is missing.
 *
 * The figure reads as a mannequin because one continuous surface is stretched over everything: no
 * valley between the pecs, no cap where the deltoid meets the chest. The anatomy model carries the
 * real geometry - 442 labelled muscle meshes - so the relief can be generated from it instead of
 * sculpted by hand: wherever a muscle sits closer to the skin than the thickness we want, the skin
 * is pushed out along its normal until it clears the muscle by that thickness. Where two muscles
 * are close together the surface dips between them on its own, because the push follows the real
 * geometry rather than a rule.
 *
 * The distance is measured on the proxy shell and transferred to the fitted body, the same way the
 * muscle labels are (see bake-shell-muscles.mjs): the fitted surface sits further out than the
 * proxy it was wrapped onto, so measuring nearest-muscle directly on it picks whichever belly
 * happens to bulge - that mistake once put 3,660 of 12,010 vertices on the neck.
 *
 *   node tools/bake-body-relief.mjs
 *   -> public/anatomy/body-relief.bin  12 bytes per fitted vertex: the offset, in metres, f32 x3
 *
 * Positions only. The vertex count never changes, so the muscle mask keeps lining up.
 */
import { readFileSync, writeFileSync } from "node:fs"
import * as THREE from "three"
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js"
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js"

const ROOT = new URL("..", import.meta.url).pathname
const rigIndex = JSON.parse(readFileSync(ROOT + "lib/taz/anatomy-rig-index.json", "utf8"))
const fittedGlb = readFileSync(ROOT + "public/anatomy/body.fitted.glb")
const rigGlb = readFileSync(ROOT + "public/anatomy/body.rig.glb")

await MeshoptDecoder.ready
const loader = new GLTFLoader()
loader.setMeshoptDecoder(MeshoptDecoder)
const parse = (buffer) =>
  new Promise((resolve, reject) => loader.parse(buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength), "", resolve, reject))

const fittedScene = (await parse(fittedGlb)).scene
fittedScene.updateMatrixWorld(true)
const rigScene = (await parse(rigGlb)).scene
rigScene.updateMatrixWorld(true)

function worldPositions(mesh) {
  const attribute = mesh.geometry.getAttribute("position")
  const out = new Float32Array(attribute.count * 3)
  const v = new THREE.Vector3()
  for (let i = 0; i < attribute.count; i++) {
    v.fromBufferAttribute(attribute, i)
    if (mesh.isSkinnedMesh) mesh.applyBoneTransform(i, v)
    v.applyMatrix4(mesh.matrixWorld)
    out[i * 3] = v.x; out[i * 3 + 1] = v.y; out[i * 3 + 2] = v.z
  }
  return out
}
let fittedMesh = null
fittedScene.traverse((object) => { if (!fittedMesh && object.isMesh) fittedMesh = object })

// Which edges of the fitted body are open? An edge shared by two triangles in welded position
// space is closed; an edge with only one triangle is a free boundary. Count them, size them, and
// report where they are - no render, no browser.
const pos = fittedMesh.geometry.getAttribute("position")
const idx = fittedMesh.geometry.getIndex()
const count = pos.count
const cell = 0.002
const grid = new Map()
const canon = new Int32Array(count)
let groups = 0
for (let i = 0; i < count; i++) {
  const k = `${Math.round(pos.getX(i) / cell)},${Math.round(pos.getY(i) / cell)},${Math.round(pos.getZ(i) / cell)}`
  const seen = grid.get(k)
  if (seen === undefined) { grid.set(k, groups); canon[i] = groups; groups++ } else canon[i] = seen
}
const edges = new Map()
for (let t = 0; t < idx.count; t += 3) {
  const v = [idx.getX(t), idx.getX(t + 1), idx.getX(t + 2)]
  for (let e = 0; e < 3; e++) {
    const a = canon[v[e]], b = canon[v[(e + 1) % 3]]
    const k = a < b ? `${a}_${b}` : `${b}_${a}`
    edges.set(k, (edges.get(k) ?? 0) + 1)
  }
}
let open = 0, openLen = 0, single = 0
const lens = []
for (const [k, n] of edges) {
  if (n !== 1) continue
  open++
  const [a, b] = k.split("_").map(Number)
  // representative vertex position for each canonical id
  lens.push(0)
}
console.log(`vertices ${count}, welded ids ${groups}, edges ${edges.size}, edges with one triangle ${open}`)
// size the open edges using the first vertex seen for each canonical id
const rep = new Int32Array(groups).fill(-1)
for (let i = 0; i < count; i++) if (rep[canon[i]] < 0) rep[canon[i]] = i
const lengths = []
for (const [k, n] of edges) {
  if (n !== 1) continue
  const [a, b] = k.split("_").map(Number)
  const ia = rep[a], ib = rep[b]
  if (ia < 0 || ib < 0) continue
  const d = Math.hypot(pos.getX(ia) - pos.getX(ib), pos.getY(ia) - pos.getY(ib), pos.getZ(ia) - pos.getZ(ib))
  lengths.push(d)
}
lengths.sort((x, y) => x - y)
const mm = (v) => (v * 1000).toFixed(1)
console.log(`open edge length mm - p50 ${mm(lengths[lengths.length >> 1] ?? 0)} p90 ${mm(lengths[Math.floor(lengths.length * 0.9)] ?? 0)} max ${mm(lengths[lengths.length - 1] ?? 0)} total ${mm(lengths.reduce((s, x) => s + x, 0))} mm`)
