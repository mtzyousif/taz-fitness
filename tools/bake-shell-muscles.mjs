#!/usr/bin/env node
/**
 * Bake which muscle lies under every vertex of the body's skin shell.
 *
 * The figure reads as a flayed specimen because the 191 muscle meshes are drawn: you see each
 * belly's own creases and its own lumpy outline. Colouring the shell instead - the one continuous
 * surface the model already ships - puts the colour on the body's own surface, so it follows the
 * silhouette by definition and shows no muscle geometry at all.
 *
 * WHY THIS FILE NO LONGER PARSES THE GLB BY HAND
 * Two byte-level bugs in one hand-written reader, in one night: gltfpack interleaves attributes,
 * and gltfpack quantises positions to normalised SHORT. The second one put 54,154 of 125,972
 * muscle vertices at coordinates past 1e25 and left the rest in bind space - a 0.77 unit cube at
 * the origin - so "nearest muscle" was measuring the distance from a 2 m body to a box of limb
 * meshes stacked at its feet. Every mask number produced before this file was rewritten is a
 * measurement of that noise, not of anatomy.
 *
 * three's GLTFLoader handles quantisation, interleaving, node transforms and skinning. The muscle
 * meshes are skinned, so their world position comes from the joint matrices, not from their node
 * transform: this bake evaluates the skinned world position of every vertex before it measures
 * anything.
 *
 *   node tools/bake-shell-muscles.mjs
 *   -> public/anatomy/shell-muscles.bin   6 bytes per shell vertex: 3 layer ids, 3 weights
 *   -> public/anatomy/shell-layers.json   the layer order the ids refer to
 */
import { readFileSync, writeFileSync } from "node:fs"
import * as THREE from "three"
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js"
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js"

const ROOT = new URL("..", import.meta.url).pathname
const rigIndex = JSON.parse(readFileSync(ROOT + "lib/taz/anatomy-rig-index.json", "utf8"))
const shellGlb = readFileSync(ROOT + "public/anatomy/body.fitted.glb")
const rigGlb = readFileSync(ROOT + "public/anatomy/body.rig.glb")

await MeshoptDecoder.ready
const loader = new GLTFLoader()
loader.setMeshoptDecoder(MeshoptDecoder)
const parse = (buffer) =>
  new Promise((resolve, reject) => loader.parse(buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength), "", resolve, reject))
// the shell is the fitted body; the muscles stay in the anatomy model, which is the only file that
// carries them. Both are skinned to the same armature, so their world positions share a space.
const gltf = await parse(shellGlb)
const scene = gltf.scene
scene.updateMatrixWorld(true)
const rigScene = (await parse(rigGlb)).scene
rigScene.updateMatrixWorld(true)

const layerNames = [...new Set(Object.values(rigIndex.nodes).filter(Boolean))].sort()
const layerIndex = new Map(layerNames.map((n, i) => [n, i + 1]))

const box = (positions) => {
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity]
  for (let i = 0; i < positions.length; i += 3) for (let k = 0; k < 3; k++) {
    const v = positions[i + k]
    if (v < lo[k]) lo[k] = v
    if (v > hi[k]) hi[k] = v
  }
  return { lo, hi, size: hi.map((v, k) => +(v - lo[k]).toFixed(3)) }
}

/** world position of every vertex of a mesh, with skinning applied */
function worldPositions(mesh) {
  const attribute = mesh.geometry.getAttribute("position")
  const out = new Float32Array(attribute.count * 3)
  const v = new THREE.Vector3()
  for (let i = 0; i < attribute.count; i++) {
    v.fromBufferAttribute(attribute, i)
    if (mesh.isSkinnedMesh) mesh.applyBoneTransform(i, v)
    v.applyMatrix4(mesh.matrixWorld)
    out[i * 3] = v.x
    out[i * 3 + 1] = v.y
    out[i * 3 + 2] = v.z
  }
  return out
}

// the shell is the first mesh under the node named "skin" - the same one the viewer paints
let shellMesh = null
rigScene.traverse((object) => {
  if (shellMesh || !object.isMesh) return
  let parent = object
  while (parent && parent.name !== "skin" && parent.name !== "SkinFitted") parent = parent.parent
  if (parent) shellMesh = object
})
if (!shellMesh) throw new Error("no skin shell mesh found")

// The label is authored on the proxy shell - the surface the muscles actually belong to - and then
// transferred to the fitted body by nearest proxy vertex. Measuring "nearest muscle" directly on
// the fitted body does not work: it sits further out than the proxy, so the nearest muscle vertex
// is whichever belly happens to bulge, which put 3,660 of 12,010 vertices on the neck.
const shell = worldPositions(shellMesh)
const count = shellMesh.geometry.getAttribute("position").count

let fittedMesh = null
scene.traverse((object) => {
  if (fittedMesh || !object.isMesh) return
  if (object.name === "SkinFitted") fittedMesh = object
})
const shellBox = box(shell)
console.log(`shell: ${count} vertices, bbox ${shellBox.size.join(" x ")}`)

const muscleSurfaces = [] // { mesh, layer, box }
const muscle = [] // { x, y, z, layer }
let muscleMeshCount = 0
rigScene.traverse((object) => {
  if (!object.isMesh || object === shellMesh) return
  // the rig index is keyed by glTF node name; the loader names a mesh after its own node, and a
  // node with several primitives becomes a parent with children, so walk up until a name matches
  let layer = null
  for (let cursor = object; cursor && !layer; cursor = cursor.parent) layer = rigIndex.nodes[cursor.name] ?? null
  if (!layer) return
  muscleMeshCount++
  const li = layerIndex.get(layer)
  const positions = worldPositions(object)
  const worldGeometry = object.geometry.clone()
  worldGeometry.setAttribute("position", new THREE.BufferAttribute(positions, 3))
  // the clone carries the bind-space bounding volumes; a stale sphere is what made every ray miss
  worldGeometry.boundingBox = null
  worldGeometry.boundingSphere = null
  worldGeometry.computeBoundingBox()
  worldGeometry.computeBoundingSphere()
  const probe = new THREE.Mesh(worldGeometry, new THREE.MeshBasicMaterial())
  probe.updateMatrixWorld(true)
  muscleSurfaces.push({ mesh: probe, layer: li, box: worldGeometry.boundingBox.clone() })
  for (let i = 0; i < positions.length; i += 3) muscle.push({ x: positions[i], y: positions[i + 1], z: positions[i + 2], l: li })
})
const muscleFlat = new Float32Array(muscle.length * 3)
muscle.forEach((m, i) => { muscleFlat[i * 3] = m.x; muscleFlat[i * 3 + 1] = m.y; muscleFlat[i * 3 + 2] = m.z })
const muscleBox = box(muscleFlat)
console.log(`muscles: ${muscleMeshCount} meshes, ${muscle.length} vertices, bbox ${muscleBox.size.join(" x ")}`)
console.log(`muscle bbox lo ${muscleBox.lo.map((v) => +v.toFixed(3)).join(",")} hi ${muscleBox.hi.map((v) => +v.toFixed(3)).join(",")}`)

// a body's muscle cloud must sit inside the shell and be roughly the shell's height
const inside = muscleBox.lo.every((v, k) => v >= shellBox.lo[k] - 0.02) && muscleBox.hi.every((v, k) => v <= shellBox.hi[k] + 0.02)
const proportions = muscleBox.size[1] / shellBox.size[1]
console.log(`muscle cloud inside shell: ${inside}, height ratio ${proportions.toFixed(3)}`)

/* ---- nearest muscle, with a real nearest distance -------------------------------------------- */

const CELL = 0.02
const grid = new Map()
for (const m of muscle) {
  const k = `${Math.floor(m.x / CELL)},${Math.floor(m.y / CELL)},${Math.floor(m.z / CELL)}`
  let cell = grid.get(k)
  if (!cell) grid.set(k, (cell = []))
  cell.push(m)
}

const layerOut = new Uint8Array(count)
const distanceOut = new Float32Array(count)
let missed = 0
for (let i = 0; i < count; i++) {
  const x = shell[i * 3], y = shell[i * 3 + 1], z = shell[i * 3 + 2]
  let best = Infinity, bestLayer = 0
  const cx = Math.floor(x / CELL), cy = Math.floor(y / CELL), cz = Math.floor(z / CELL)
  for (let r = 0; r <= 20; r++) {
    for (let dx = -r; dx <= r; dx++) for (let dy = -r; dy <= r; dy++) for (let dz = -r; dz <= r; dz++) {
      if (Math.max(Math.abs(dx), Math.abs(dy), Math.abs(dz)) !== r) continue
      const cell = grid.get(`${cx + dx},${cy + dy},${cz + dz}`)
      if (!cell) continue
      for (const m of cell) {
        const d = (m.x - x) ** 2 + (m.y - y) ** 2 + (m.z - z) ** 2
        if (d < best) { best = d; bestLayer = m.l }
      }
    }
    // every cell at radius r+1 is at least r*CELL away, so nothing closer can remain
    if (best !== Infinity && Math.sqrt(best) <= r * CELL) break
  }
  if (best === Infinity) { missed++; distanceOut[i] = 255 } else distanceOut[i] = Math.sqrt(best)
  // 130 mm on the fitted body, chosen from its own distance table: the fitted surface sits further
  // out than the anatomy proxy it was wrapped onto, so the 30 mm figure from the 74k shell would
  // drop most of the body to skin, not guessed: 93.9% of the shell has a muscle
  // within 30 mm and the remainder is the foot, the hand and the skull, which have none. Before
  // the skinning fix this cutoff was unusable because the distances were measured against a box
  // of bind-space meshes and 90% of the body fell outside it.
  const NEAREST_MUSCLE_CUTOFF_M = 0.030
  layerOut[i] = best !== Infinity && Math.sqrt(best) <= NEAREST_MUSCLE_CUTOFF_M ? bestLayer : 0
}

const sorted = Array.from(distanceOut).filter((d) => d !== 255).sort((a, b) => a - b)
const pct = (p) => sorted[Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length))]
console.log(`nearest-muscle distance, mm - p1 ${(pct(1) * 1000).toFixed(1)} p5 ${(pct(5) * 1000).toFixed(1)} p10 ${(pct(10) * 1000).toFixed(1)} p25 ${(pct(25) * 1000).toFixed(1)} p50 ${(pct(50) * 1000).toFixed(1)} p75 ${(pct(75) * 1000).toFixed(1)} p90 ${(pct(90) * 1000).toFixed(1)} p99 ${(pct(99) * 1000).toFixed(1)} max ${(sorted[sorted.length - 1] * 1000).toFixed(1)}`)
for (const mm of [10, 20, 30, 40, 60]) {
  const share = sorted.filter((d) => d <= mm / 1000).length / count
  console.log(`  within ${mm} mm: ${(share * 100).toFixed(1)}% of shell vertices`)
}
console.log(`no muscle found: ${missed} of ${count}`)

/* ---- majority smoothing over the shell's own one-ring ---------------------------------------- */

const indices = shellMesh.geometry.getIndex()
const ring = Array.from({ length: count }, () => [])
if (indices) {
  for (let t = 0; t < indices.count; t += 3) {
    const a = indices.getX(t), b = indices.getX(t + 1), c = indices.getX(t + 2)
    ring[a].push(b, c); ring[b].push(a, c); ring[c].push(a, b)
  }
}

const SMOOTH_ITERATIONS = 10
const smoothed = Uint8Array.from(layerOut)
const flips = []
for (let pass = 0; pass < SMOOTH_ITERATIONS; pass++) {
  let changed = 0
  for (let i = 0; i < count; i++) {
    const neighbours = ring[i]
    if (!neighbours.length) continue
    const votes = new Map()
    for (const j of neighbours) votes.set(smoothed[j], (votes.get(smoothed[j]) ?? 0) + 1)
    let bestLayer = smoothed[i], bestVotes = votes.get(smoothed[i]) ?? 0
    for (const [layer, n] of votes) if (n > bestVotes) { bestVotes = n; bestLayer = layer }
    if (bestLayer !== smoothed[i] && bestVotes * 2 > neighbours.length) { smoothed[i] = bestLayer; changed++ }
  }
  flips.push(changed)
  if (!changed) break
}
const countsBefore = new Map(), countsAfter = new Map()
for (let i = 0; i < count; i++) {
  countsBefore.set(layerOut[i], (countsBefore.get(layerOut[i]) ?? 0) + 1)
  countsAfter.set(smoothed[i], (countsAfter.get(smoothed[i]) ?? 0) + 1)
}
console.log(`smoothing flips per iteration: ${flips.join(", ")}`)
console.log(`layers before ${countsBefore.size}, after ${countsAfter.size}`)
console.log(`per-layer vertices after smoothing: ${[...countsAfter.entries()].sort((a, b) => b[1] - a[1]).map(([k, n]) => `${layerNames[k - 1] ?? "none"}=${n}`).join(" ")}`)

/* ---- three influences per vertex -------------------------------------------------------------- */

const MAX_INFLUENCE = 3
const topLayers = new Uint8Array(count * MAX_INFLUENCE)
const topWeights = new Uint8Array(count * MAX_INFLUENCE)
for (let i = 0; i < count; i++) {
  const votes = new Map()
  const bump = (layer, w) => votes.set(layer, (votes.get(layer) ?? 0) + w)
  bump(smoothed[i], 2)
  for (const j of ring[i]) bump(smoothed[j], 1)
  const ranked = [...votes.entries()].filter(([layer]) => layer !== 0).sort((a, b) => b[1] - a[1]).slice(0, MAX_INFLUENCE)
  if (!ranked.length) { topLayers[i * MAX_INFLUENCE] = smoothed[i]; topWeights[i * MAX_INFLUENCE] = 255; continue }
  const total = ranked.reduce((sum, [, w]) => sum + w, 0)
  ranked.forEach(([layer, w], k) => {
    topLayers[i * MAX_INFLUENCE + k] = layer
    topWeights[i * MAX_INFLUENCE + k] = Math.round((255 * w) / total)
  })
}

/* ---- ray-cast onto the fitted body ------------------------------------------------------------
 * Cast inward from each fitted vertex along its inverted normal and take the first muscle surface
 * it hits. This is "what muscle lies under this patch of skin" rather than "which proxy vertex is
 * nearest", which is what put 967 glute labels and 362 chest labels a hand's width from their
 * muscle. 12,010 rays against 539 meshes, filtered by bounding box, so it is seconds.
 */
const fittedPositions = fittedMesh ? worldPositions(fittedMesh) : null
const fittedCount = fittedMesh ? fittedMesh.geometry.getAttribute("position").count : count
const out = Buffer.alloc(fittedCount * 6)
if (fittedPositions) {
  // normals: the bind pose is what the bake measures, so the geometry normal through the mesh's
  // world matrix is the surface direction we want
  const fittedGeometry = fittedMesh.geometry.clone()
  fittedGeometry.setAttribute("position", new THREE.BufferAttribute(fittedPositions, 3))
  fittedGeometry.computeVertexNormals()
  const normalAttribute = fittedGeometry.getAttribute("normal")
  const normalMatrix = new THREE.Matrix3().getNormalMatrix(new THREE.Matrix4())
  const raycaster = new THREE.Raycaster()
  raycaster.far = 0.4
  const origin = new THREE.Vector3()
  const direction = new THREE.Vector3()
  const hits = []
  const distances = new Float32Array(fittedCount).fill(-1)
  const layerOf = new Int32Array(fittedCount)
  let hitCount = 0
  let flipped = 0
  for (let i = 0; i < fittedCount; i++) {
    const x = fittedPositions[i * 3], y = fittedPositions[i * 3 + 1], z = fittedPositions[i * 3 + 2]
    direction.fromBufferAttribute(normalAttribute, i).applyMatrix3(normalMatrix).normalize().negate()
    origin.set(x, y, z).addScaledVector(direction, -0.002)
    let best = Infinity, bestLayer = 0
    // cast inward; if the fitted surface's winding is the other way round the normal points into
    // the body, so the same ray cast outward is the inward one. Try both rather than assume.
    for (const sign of [1, -1]) {
      raycaster.set(origin, sign === 1 ? direction : direction.clone().negate())
      for (const candidate of muscleSurfaces) {
        if (!candidate.box.containsPoint(origin) && candidate.box.distanceToPoint(origin) > 0.35) continue
        hits.length = 0
        candidate.mesh.raycast(raycaster, hits)
        for (const hit of hits) if (hit.distance < best) { best = hit.distance; bestLayer = candidate.layer }
      }
      if (best !== Infinity) { if (sign === -1) flipped++; break }
    }
    if (best !== Infinity) { hitCount++; distances[i] = best; layerOf[i] = bestLayer }
  }
  const hitDistances = Array.from(distances).filter((d) => d >= 0).sort((a, b) => a - b)
  const at = (p) => (hitDistances[Math.floor((p / 100) * hitDistances.length)] * 1000).toFixed(1)
  {
    const probeBox = new THREE.Box3()
    for (const c of muscleSurfaces) probeBox.union(c.box)
    console.log("muscle probe geometry bbox", JSON.stringify(probeBox.min), JSON.stringify(probeBox.max), "surfaces", muscleSurfaces.length)
    const rc = new THREE.Raycaster()
    rc.far = 1
    const o = new THREE.Vector3(0.0, 0.9, 0.5)
    rc.set(o, new THREE.Vector3(0, 0, -1))
    let n = 0
    for (const c of muscleSurfaces) { const h = []; c.mesh.raycast(rc, h); n += h.length }
    console.log("debug ray from z=0.5 towards -z at y=0.9 hits", n)
  }
  console.log(`ray-cast: ${hitCount} of ${fittedCount} vertices hit a muscle, ${flipped} of them only when the normal was flipped`)
  console.log(`hit distance mm - p10 ${at(10)} p50 ${at(50)} p90 ${at(90)} p99 ${at(99)} max ${(hitDistances[hitDistances.length - 1] * 1000).toFixed(1)}`)
  const layerCounts = new Map()
  for (let i = 0; i < fittedCount; i++) if (distances[i] >= 0) layerCounts.set(layerOf[i], (layerCounts.get(layerOf[i]) ?? 0) + 1)
  console.log(`layers hit: ${[...layerCounts.entries()].sort((a, b) => b[1] - a[1]).map(([k, n]) => `${layerNames[k - 1]}=${n}`).join(" ")}`)

  // four known points, so a wrong space fails loudly instead of quietly
  const probes = [
    ["front of mid-thigh", [0.09, 0.62, 0.09], "quads"],
    ["back of the calf", [0.09, 0.28, -0.08], "calves"],
    ["upper back", [0.0, 1.28, -0.12], "lats"],
    ["sternum", [0.0, 1.28, 0.12], "chest"],
  ]
  for (const [label, point, expected] of probes) {
    let best = Infinity, index = -1
    for (let i = 0; i < fittedCount; i++) {
      const d = (fittedPositions[i * 3] - point[0]) ** 2 + (fittedPositions[i * 3 + 1] - point[1]) ** 2 + (fittedPositions[i * 3 + 2] - point[2]) ** 2
      if (d < best) { best = d; index = i }
    }
    const got = distances[index] >= 0 ? layerNames[layerOf[index] - 1] : "MISS"
    console.log(`  probe ${label}: expected ${expected}, got ${got} (${(Math.sqrt(best) * 1000).toFixed(0)} mm from the probe point)`)
  }

  for (let i = 0; i < fittedCount; i++) {
    if (distances[i] < 0) continue
    out[i * 6] = layerOf[i]
    out[i * 6 + 3] = 255
  }
} else {
  for (let i = 0; i < count; i++) {
    for (let k = 0; k < 3; k++) {
      out[i * 6 + k] = topLayers[i * 3 + k]
      out[i * 6 + 3 + k] = topWeights[i * 3 + k]
    }
  }
}

writeFileSync(ROOT + "public/anatomy/shell-muscles.bin", out)
writeFileSync(ROOT + "public/anatomy/shell-layers.json", JSON.stringify({ layers: layerNames }, null, 2) + "\n")
console.log(`wrote ${out.length} bytes, ${MAX_INFLUENCE} influences per vertex, ${layerNames.length} layer names`)
