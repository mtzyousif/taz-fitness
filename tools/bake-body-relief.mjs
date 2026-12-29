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
let proxyMesh = null
rigScene.traverse((object) => {
  if (proxyMesh || !object.isMesh) return
  let parent = object
  while (parent && parent.name !== "skin" && parent.name !== "SkinFitted") parent = parent.parent
  if (parent) proxyMesh = object
})
if (!fittedMesh || !proxyMesh) throw new Error("body or proxy shell not found")

const fitted = worldPositions(fittedMesh)
const fittedCount = fittedMesh.geometry.getAttribute("position").count
const proxy = worldPositions(proxyMesh)
const proxyCount = proxyMesh.geometry.getAttribute("position").count

// every muscle vertex, in world space
const muscle = []
rigScene.traverse((object) => {
  if (!object.isMesh || object === proxyMesh) return
  let layer = null
  for (let cursor = object; cursor && !layer; cursor = cursor.parent) layer = rigIndex.nodes[cursor.name] ?? null
  if (!layer) return
  const positions = worldPositions(object)
  for (let i = 0; i < positions.length; i += 3) muscle.push(positions[i], positions[i + 1], positions[i + 2])
})
console.log(`muscles: ${muscle.length / 3} vertices`)

const CELL = 0.02
const grid = new Map()
const cellKey = (x, y, z) => `${Math.floor(x / CELL)},${Math.floor(y / CELL)},${Math.floor(z / CELL)}`
for (let i = 0; i < muscle.length; i += 3) {
  const k = cellKey(muscle[i], muscle[i + 1], muscle[i + 2])
  let cell = grid.get(k)
  if (!cell) grid.set(k, (cell = []))
  cell.push(i)
}
const nearestMuscle = (x, y, z) => {
  let best = Infinity
  const cx = Math.floor(x / CELL), cy = Math.floor(y / CELL), cz = Math.floor(z / CELL)
  for (let r = 0; r <= 24; r++) {
    for (let dx = -r; dx <= r; dx++) for (let dy = -r; dy <= r; dy++) for (let dz = -r; dz <= r; dz++) {
      if (Math.max(Math.abs(dx), Math.abs(dy), Math.abs(dz)) !== r) continue
      const cell = grid.get(`${cx + dx},${cy + dy},${cz + dz}`)
      if (!cell) continue
      for (const i of cell) {
        const d = (muscle[i] - x) ** 2 + (muscle[i + 1] - y) ** 2 + (muscle[i + 2] - z) ** 2
        if (d < best) best = d
      }
    }
    if (best !== Infinity && Math.sqrt(best) <= r * CELL) break
  }
  return Math.sqrt(best)
}

// nearest proxy vertex for each fitted vertex, so the measurement happens where the muscles belong
const proxyGrid = new Map()
for (let i = 0; i < proxyCount; i++) {
  const k = cellKey(proxy[i * 3], proxy[i * 3 + 1], proxy[i * 3 + 2])
  let cell = proxyGrid.get(k)
  if (!cell) proxyGrid.set(k, (cell = []))
  cell.push(i)
}
const nearestProxy = (x, y, z) => {
  let best = Infinity, found = -1
  const cx = Math.floor(x / CELL), cy = Math.floor(y / CELL), cz = Math.floor(z / CELL)
  for (let r = 0; r <= 8 && found < 0; r++) {
    for (let dx = -r; dx <= r; dx++) for (let dy = -r; dy <= r; dy++) for (let dz = -r; dz <= r; dz++) {
      if (Math.max(Math.abs(dx), Math.abs(dy), Math.abs(dz)) !== r) continue
      const cell = proxyGrid.get(`${cx + dx},${cy + dy},${cz + dz}`)
      if (!cell) continue
      for (const i of cell) {
        const d = (proxy[i * 3] - x) ** 2 + (proxy[i * 3 + 1] - y) ** 2 + (proxy[i * 3 + 2] - z) ** 2
        if (d < best) { best = d; found = i }
      }
    }
  }
  return found
}

// the relief: how far the skin has to move out to clear the muscle by TARGET
const TARGET = Number(process.env.TARGET ?? 0.008) // wanted skin thickness over muscle, metres
const CAP = Number(process.env.CAP ?? 0.018)       // never push further than this
const offsets = new Float32Array(fittedCount * 3)
const normals = fittedMesh.geometry.getAttribute("normal")
const pushes = []
for (let i = 0; i < fittedCount; i++) {
  const x = fitted[i * 3], y = fitted[i * 3 + 1], z = fitted[i * 3 + 2]
  const p = nearestProxy(x, y, z)
  if (p < 0) continue
  const d = nearestMuscle(proxy[p * 3], proxy[p * 3 + 1], proxy[p * 3 + 2])
  if (!Number.isFinite(d)) continue
  const push = Math.min(CAP, Math.max(0, TARGET - d))
  if (push <= 0) continue
  pushes.push(push)
  offsets[i * 3] = normals.getX(i) * push
  offsets[i * 3 + 1] = normals.getY(i) * push
  offsets[i * 3 + 2] = normals.getZ(i) * push
}
// One offset per coincident group, not one per vertex.
//
// The body is 40 separate patches whose boundary vertices are coincident but are different
// vertices, so each twin gets its own nearest muscle and its own push. Two twins that disagree by a
// fraction of a millimetre open a crack between their patches, and because the garment is a copy of
// the body's triangles the crack comes through the fabric as a bright line along every seam. Give
// the whole group the average of what its members would have been given and they move together, so
// the surface stays closed. Nothing is merged: the count is untouched and the mask still lines up.
{
  const cell = 0.002
  const grid = new Map()
  for (let i = 0; i < fittedCount; i++) {
    const k = `${Math.round(fitted[i * 3] / cell)},${Math.round(fitted[i * 3 + 1] / cell)},${Math.round(fitted[i * 3 + 2] / cell)}`
    const list = grid.get(k)
    if (list) list.push(i)
    else grid.set(k, [i])
  }
  let groups = 0
  let worst = 0
  for (const list of grid.values()) {
    if (list.length < 2) continue
    let sx = 0, sy = 0, sz = 0
    for (const i of list) { sx += offsets[i * 3]; sy += offsets[i * 3 + 1]; sz += offsets[i * 3 + 2] }
    const ax = sx / list.length, ay = sy / list.length, az = sz / list.length
    for (const i of list) {
      const dx = offsets[i * 3] - ax, dy = offsets[i * 3 + 1] - ay, dz = offsets[i * 3 + 2] - az
      const gap = Math.hypot(dx, dy, dz)
      if (gap > worst) worst = gap
      offsets[i * 3] = ax; offsets[i * 3 + 1] = ay; offsets[i * 3 + 2] = az
    }
    groups += 1
  }
  console.log(`harmonised ${groups} coincident groups, largest disagreement ${(worst * 1000).toFixed(2)} mm`)
}
pushes.sort((a, b) => a - b)
const pct = (p) => (pushes.length ? (pushes[Math.min(pushes.length - 1, Math.floor((p / 100) * pushes.length))] * 1000).toFixed(2) : "0")
console.log(`pushed ${pushes.length} of ${fittedCount} vertices (${((pushes.length / fittedCount) * 100).toFixed(1)}%)`)
console.log(`push mm - p10 ${pct(10)} p50 ${pct(50)} p90 ${pct(90)} max ${pushes.length ? (pushes[pushes.length - 1] * 1000).toFixed(2) : "0"}`)
writeFileSync(ROOT + "public/anatomy/body-relief.bin", Buffer.from(offsets.buffer))
console.log(`wrote ${offsets.byteLength} bytes to public/anatomy/body-relief.bin`)
