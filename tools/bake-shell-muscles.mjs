#!/usr/bin/env node
/**
 * Bake which muscle lies under every vertex of the body's skin shell.
 *
 * The figure reads as a flayed specimen because the 191 muscle meshes are drawn: you see each
 * belly's own creases and its own lumpy outline. Colouring the shell instead - the one continuous
 * 74,663-vertex surface the model already ships - puts the colour on the body's own surface, so it
 * follows the silhouette by definition and shows no muscle geometry at all.
 *
 * For each shell vertex this writes the nearest muscle's app layer and a confidence: how much
 * closer the nearest muscle is than the nearest muscle of a different layer. Confidence is low
 * exactly at the border between two muscles, which is what feathers the colour there without any
 * blur pass.
 *
 *   node tools/bake-shell-muscles.mjs
 *   -> public/anatomy/shell-muscles.bin   2 bytes per shell vertex: layer index, confidence
 *   -> public/anatomy/shell-layers.json   the layer order the indices refer to
 */
import { readFileSync, writeFileSync } from "node:fs"
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js"

await MeshoptDecoder.ready
const ROOT = new URL("..", import.meta.url).pathname
const glb = readFileSync(ROOT + "public/anatomy/body.rig.glb")
const clen = glb.readUInt32LE(12)
const json = JSON.parse(glb.subarray(20, 20 + clen).toString("utf8"))
const BIN = 20 + clen + 8
const index = JSON.parse(readFileSync(ROOT + "lib/taz/anatomy-rig-index.json", "utf8"))

function accessorBytes(ai) {
  const a = json.accessors[ai], bv = json.bufferViews[a.bufferView]
  const comps = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }[a.type]
  const csize = { 5120: 1, 5121: 1, 5123: 2, 5125: 4, 5126: 4 }[a.componentType]
  const ext = bv.extensions && bv.extensions.EXT_meshopt_compression
  if (ext) {
    const src = glb.subarray(BIN + (ext.byteOffset || 0), BIN + (ext.byteOffset || 0) + ext.byteLength)
    const stride = ext.byteStride
    const target = new Uint8Array(ext.count * stride)
    MeshoptDecoder.decodeGltfBuffer(target, ext.count, stride, src, ext.mode, ext.filter)
    return { bytes: target, stride, count: ext.count }
  }
  const stride = bv.byteStride || comps * csize
  return { bytes: glb.subarray(BIN + (bv.byteOffset || 0) + (a.byteOffset || 0)), stride, count: a.count }
}

/* ---- node transforms -------------------------------------------------------------------------
 * gltfpack quantises positions to int16 and puts the real size back in the node's scale, so a
 * position is only a position once its node transform is applied. Reading every accessor as
 * float32 - what this file used to do - produced 54,154 muscle vertices with coordinates past
 * plus or minus 10, and a cloud whose bounding box ran to 1e38. Nearly half the "nearest muscle"
 * answers were phantom points, which is what put a calf on the ankle and bands on the shin.
 */
const IDENTITY = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]

function mat4Multiply(a, b) {
  const out = new Array(16).fill(0)
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) {
    let sum = 0
    for (let k = 0; k < 4; k++) sum += a[k * 4 + r] * b[c * 4 + k]
    out[c * 4 + r] = sum
  }
  return out
}

function localMatrix(node) {
  if (node.matrix) return node.matrix.slice()
  const [tx, ty, tz] = node.translation ?? [0, 0, 0]
  const [qx, qy, qz, qw] = node.rotation ?? [0, 0, 0, 1]
  const [sx, sy, sz] = node.scale ?? [1, 1, 1]
  const x2 = qx + qx, y2 = qy + qy, z2 = qz + qz
  const xx = qx * x2, xy = qx * y2, xz = qx * z2
  const yy = qy * y2, yz = qy * z2, zz = qz * z2
  const wx = qw * x2, wy = qw * y2, wz = qw * z2
  return [
    (1 - (yy + zz)) * sx, (xy + wz) * sx, (xz - wy) * sx, 0,
    (xy - wz) * sy, (1 - (xx + zz)) * sy, (yz + wx) * sy, 0,
    (xz + wy) * sz, (yz - wx) * sz, (1 - (xx + yy)) * sz, 0,
    tx, ty, tz, 1,
  ]
}

// world matrix per node, walked from every scene root (a skinned mesh is usually a child of a
// transform node, so a node's own matrix alone is not enough)
const worldMatrix = new Map()
function walk(nodeIndex, parentMatrix) {
  const node = json.nodes[nodeIndex]
  if (!node) return
  const world = mat4Multiply(parentMatrix, localMatrix(node))
  worldMatrix.set(nodeIndex, world)
  for (const child of node.children ?? []) walk(child, world)
}
for (const scene of json.scenes ?? []) for (const root of scene.nodes ?? []) walk(root, IDENTITY)
// a node the scene walk never reached (no scene, or a detached branch) still needs its transform,
// so compose it from its parents upward rather than falling back to identity
const parentOf = new Map()
json.nodes.forEach((node, i) => { for (const child of node.children ?? []) parentOf.set(child, i) })
const matrixFor = (nodeIndex) => {
  if (worldMatrix.has(nodeIndex)) return worldMatrix.get(nodeIndex)
  const chain = []
  let cursor = nodeIndex
  while (cursor !== undefined && !worldMatrix.has(cursor)) {
    chain.unshift(cursor)
    cursor = parentOf.get(cursor)
  }
  let matrix = cursor === undefined ? IDENTITY : worldMatrix.get(cursor)
  for (const index of chain) {
    matrix = mat4Multiply(matrix, localMatrix(json.nodes[index]))
    worldMatrix.set(index, matrix)
  }
  return matrix
}

function positions(ai, matrix) {
  const a = json.accessors[ai]
  const { bytes, stride } = accessorBytes(ai)
  const csize = { 5120: 1, 5121: 1, 5123: 2, 5125: 4, 5126: 4 }[a.componentType]
  const step = Math.max(stride, csize * 3)
  const view = new DataView(bytes.buffer, bytes.byteOffset)
  const normalise = a.normalized
    ? a.componentType === 5122 ? 1 / 32767 : a.componentType === 5120 ? 1 / 127 : a.componentType === 5121 ? 1 / 255 : a.componentType === 5123 ? 1 / 65535 : 1
    : 1
  const read = (off) => {
    switch (a.componentType) {
      case 5126: return view.getFloat32(off, true)
      case 5122: return view.getInt16(off, true) * normalise
      case 5120: return view.getInt8(off) * normalise
      case 5121: return view.getUint8(off) * normalise
      case 5123: return view.getUint16(off, true) * normalise
      case 5125: return view.getUint32(off, true) * normalise
      default: return 0
    }
  }
  const out = new Float32Array(a.count * 3)
  for (let i = 0; i < a.count; i++) {
    const off = i * step
    const x = read(off), y = read(off + csize), z = read(off + 2 * csize)
    if (matrix) {
      out[i * 3] = matrix[0] * x + matrix[4] * y + matrix[8] * z + matrix[12]
      out[i * 3 + 1] = matrix[1] * x + matrix[5] * y + matrix[9] * z + matrix[13]
      out[i * 3 + 2] = matrix[2] * x + matrix[6] * y + matrix[10] * z + matrix[14]
    } else {
      out[i * 3] = x; out[i * 3 + 1] = y; out[i * 3 + 2] = z
    }
  }
  return out
}

function indices(ai) {
  const a = json.accessors[ai]
  const { bytes, stride } = accessorBytes(ai)
  const size = { 5121: 1, 5123: 2, 5125: 4 }[a.componentType]
  const step = Math.max(stride, size)
  const view = new DataView(bytes.buffer, bytes.byteOffset)
  const out = new Uint32Array(a.count)
  for (let i = 0; i < a.count; i++) {
    const off = i * step
    out[i] = size === 1 ? bytes[off] : size === 2 ? view.getUint16(off, true) : view.getUint32(off, true)
  }
  return out
}

// every vertex of every mesh node, tagged with the app layer that node maps to
const layerNames = [...new Set(Object.values(index.nodes).filter(Boolean))].sort()
const layerIndex = new Map(layerNames.map((n, i) => [n, i + 1]))
let shell = null
let shellIndices = null
const componentTypes = new Set()
const muscle = [] // { x, y, z, layer }
for (let nodeIndex = 0; nodeIndex < json.nodes.length; nodeIndex++) {
  const node = json.nodes[nodeIndex]
  if (node.mesh === undefined) continue
  const layer = index.nodes[node.name]
  const prims = json.meshes[node.mesh].primitives
  for (const pr of prims) {
    if (pr.attributes.POSITION === undefined) continue
    const pos = positions(pr.attributes.POSITION, matrixFor(nodeIndex))
    componentTypes.add(`${json.accessors[pr.attributes.POSITION].componentType}/${json.accessors[pr.attributes.POSITION].normalized ? "n" : "-"}/${json.bufferViews[json.accessors[pr.attributes.POSITION].bufferView]?.byteStride ?? 0}`)
    if (node.name === "skin") {
      shell = pos
      if (pr.indices !== undefined) shellIndices = indices(pr.indices)
      continue
    }
    if (!layer) continue
    const li = layerIndex.get(layer)
    for (let i = 0; i < pos.length; i += 3) muscle.push({ x: pos[i], y: pos[i + 1], z: pos[i + 2], l: li })
  }
}
if (!shell) throw new Error("no skin shell found")

// a 2 cm grid over the muscle vertices: a shell vertex only has to look at its own cell and the
// 26 around it, which is what makes 74,663 x 322,598 tractable
const CELL = 0.02
const grid = new Map()
const key = (x, y, z) => `${Math.floor(x / CELL)},${Math.floor(y / CELL)},${Math.floor(z / CELL)}`
for (const m of muscle) {
  const k = key(m.x, m.y, m.z)
  let cell = grid.get(k)
  if (!cell) grid.set(k, (cell = []))
  cell.push(m)
}

const bbox = (arr) => {
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity]
  for (let i = 0; i < arr.length; i += 3) for (let k = 0; k < 3; k++) {
    const v = arr[i + k]
    if (v < lo[k]) lo[k] = v
    if (v > hi[k]) hi[k] = v
  }
  return { lo: lo.map((v) => +v.toFixed(3)), hi: hi.map((v) => +v.toFixed(3)), size: hi.map((v, k) => +(v - lo[k]).toFixed(3)) }
}
{
  const shellPos = shell
  const musclePos = new Float32Array(muscle.length * 3)
  muscle.forEach((m, i) => { musclePos[i * 3] = m.x; musclePos[i * 3 + 1] = m.y; musclePos[i * 3 + 2] = m.z })
  let bad = 0, total = 0
for (const m of muscle) { total++; if (Math.abs(m.x) > 10 || Math.abs(m.y) > 10 || Math.abs(m.z) > 10) bad++ }
console.log("muscle verts with |coord|>10:", bad, "of", total)
console.log("componentTypes seen:", JSON.stringify(componentTypes))
console.log("shell bbox", JSON.stringify(bbox(shellPos)))
  console.log("muscle bbox", JSON.stringify(bbox(musclePos)))
}

const count = shell.length / 3
const layerOut = new Uint8Array(count)
let missed = 0
const distanceHistogram = new Array(10).fill(0)

// pass 1: the nearest muscle's layer for every shell vertex
for (let i = 0; i < count; i++) {
  const x = shell[i * 3], y = shell[i * 3 + 1], z = shell[i * 3 + 2]
  let best = Infinity, bestLayer = 0
  const cx = Math.floor(x / CELL), cy = Math.floor(y / CELL), cz = Math.floor(z / CELL)
  for (let r = 0; r <= 8; r++) {
    for (let dx = -r; dx <= r; dx++) for (let dy = -r; dy <= r; dy++) for (let dz = -r; dz <= r; dz++) {
      if (Math.max(Math.abs(dx), Math.abs(dy), Math.abs(dz)) !== r) continue
      const cell = grid.get(`${cx + dx},${cy + dy},${cz + dz}`)
      if (!cell) continue
      for (const m of cell) {
        const d = (m.x - x) ** 2 + (m.y - y) ** 2 + (m.z - z) ** 2
        if (d < best) { best = d; bestLayer = m.l }
      }
    }
    // stop only when the next ring cannot contain anything closer: every cell at radius r+1 is at
    // least r*CELL away. The old "stop at ring 2" made the distance a lower bound and made every
    // distance-based decision after it meaningless.
    if (best !== Infinity && Math.sqrt(best) <= r * CELL) break
  }
  if (best === Infinity) missed++
  // A vertex far from every muscle is skin with no muscle under it: the sole of the foot, the
  // ankle, the palm. Painting it the colour of the nearest calf is what put amber on the feet.
  // Off for now. The pass-1 nearest search gives up after two hash rings, so its distance is a
// lower bound, not the true nearest distance: a 20 mm cutoff kept 937 of 74,663 vertices and
// deleted the calves entirely, and a 30 mm cutoff deleted a whole layer. Any cutoff needs a real
// nearest-distance first.
const NEAREST_MUSCLE_CUTOFF_M = Infinity
  layerOut[i] = best === Infinity || Math.sqrt(best) > NEAREST_MUSCLE_CUTOFF_M ? 0 : bestLayer
  if (best !== Infinity) { const mm = Math.sqrt(best) * 1000; distanceHistogram[Math.min(9, Math.floor(mm / 10))]++ }
}

// pass 2: how far each shell vertex is from a vertex of a different layer, in millimetres.
// That distance is the feather: it is zero on a border and grows towards the middle of a muscle,
// so the colour fades out across the border instead of ending on a hard line. A ratio of
// nearest-to-second-nearest distances does not work here - the 126k muscle vertices are packed so
// densely that the two are always within a millimetre of each other, and every confidence came
// out at zero.
const shellGrid = new Map()
for (let i = 0; i < count; i++) {
  const k = key(shell[i * 3], shell[i * 3 + 1], shell[i * 3 + 2])
  let cell = shellGrid.get(k)
  if (!cell) shellGrid.set(k, (cell = []))
  cell.push(i)
}
const distOut = new Uint8Array(count)
for (let i = 0; i < count; i++) {
  const x = shell[i * 3], y = shell[i * 3 + 1], z = shell[i * 3 + 2]
  const mine = layerOut[i]
  let best = Infinity
  const cx = Math.floor(x / CELL), cy = Math.floor(y / CELL), cz = Math.floor(z / CELL)
  for (let r = 0; r <= 6 && r * CELL * 1000 <= 40; r++) {
    for (let dx = -r; dx <= r; dx++) for (let dy = -r; dy <= r; dy++) for (let dz = -r; dz <= r; dz++) {
      if (Math.max(Math.abs(dx), Math.abs(dy), Math.abs(dz)) !== r) continue
      const cell = shellGrid.get(`${cx + dx},${cy + dy},${cz + dz}`)
      if (!cell) continue
      for (const j of cell) {
        if (layerOut[j] === mine) continue
        const d = (shell[j * 3] - x) ** 2 + (shell[j * 3 + 1] - y) ** 2 + (shell[j * 3 + 2] - z) ** 2
        if (d < best) best = d
      }
    }
    if (best !== Infinity && r >= 1) break
  }
  distOut[i] = best === Infinity ? 255 : Math.min(255, Math.round(Math.sqrt(best) * 1000))
}

/* ---- majority smoothing over the shell's own one-ring ------------------------------------- */

const ring = Array.from({ length: count }, () => [])
if (shellIndices) {
  for (let t = 0; t < shellIndices.length; t += 3) {
    const a = shellIndices[t], b = shellIndices[t + 1], c = shellIndices[t + 2]
    ring[a].push(b, c)
    ring[b].push(a, c)
    ring[c].push(a, b)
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
    // only flip on a clear majority: more than half of the one-ring, so a genuinely narrow strip
    // of a small muscle is not eaten by the big one next to it
    if (bestLayer !== smoothed[i] && bestVotes * 2 > neighbours.length) {
      smoothed[i] = bestLayer
      changed++
    }
  }
  flips.push(changed)
  if (!changed) break
}

const counts = new Map()
for (let i = 0; i < count; i++) counts.set(layerOut[i], (counts.get(layerOut[i]) ?? 0) + 1)
const countsAfter = new Map()
for (let i = 0; i < count; i++) countsAfter.set(smoothed[i], (countsAfter.get(smoothed[i]) ?? 0) + 1)
console.log("smoothing flips per iteration:", flips.join(", "))
console.log("layers before:", counts.size, "after:", countsAfter.size)
console.log("per-layer vertices after smoothing:", [...countsAfter.entries()].sort((a, b) => b[1] - a[1]).map(([k, n]) => `${layerNames[k - 1] ?? "none"}=${n}`).join(" "))
const collapsed = [...counts.keys()].filter((k) => !countsAfter.has(k))
console.log("layers that vanished entirely:", collapsed.length ? collapsed.join(",") : "none")

/* ---- multi-influence: up to three layers per vertex, weighted ------------------------------- */

const MAX_INFLUENCE = 3
const topLayers = new Uint8Array(count * MAX_INFLUENCE)
const topWeights = new Uint8Array(count * MAX_INFLUENCE)
for (let i = 0; i < count; i++) {
  const votes = new Map()
  const bump = (layer, w) => votes.set(layer, (votes.get(layer) ?? 0) + w)
  bump(smoothed[i], 2) // the vertex's own layer counts double, or a border vertex has no anchor
  for (const j of ring[i]) bump(smoothed[j], 1)
  const ranked = [...votes.entries()].filter(([layer]) => layer !== 0).sort((a, b) => b[1] - a[1]).slice(0, MAX_INFLUENCE)
  if (!ranked.length) { topLayers[i * MAX_INFLUENCE] = smoothed[i]; topWeights[i * MAX_INFLUENCE] = 255; continue }
  const total = ranked.reduce((sum, [, w]) => sum + w, 0)
  ranked.forEach(([layer, w], k) => {
    topLayers[i * MAX_INFLUENCE + k] = layer
    topWeights[i * MAX_INFLUENCE + k] = Math.round((255 * w) / total)
  })
}

const out = Buffer.alloc(count * 6)
for (let i = 0; i < count; i++) {
  for (let k = 0; k < 3; k++) {
    out[i * 6 + k] = topLayers[i * 3 + k]
    out[i * 6 + 3 + k] = topWeights[i * 3 + k]
  }
}
writeFileSync(ROOT + "public/anatomy/shell-muscles.bin", out)
writeFileSync(ROOT + "public/anatomy/shell-layers.json", JSON.stringify({ layers: layerNames }, null, 2))
console.log("nearest-muscle distance histogram, 10mm buckets:", distanceHistogram.join(" "))
console.log(`shell vertices ${count}, muscle vertices ${muscle.length}, layers ${layerNames.length}, missed ${missed}`)
console.log(`wrote ${out.length} bytes, ${MAX_INFLUENCE} influences per vertex`)
