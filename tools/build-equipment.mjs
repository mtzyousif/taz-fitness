/**
 * Export the vendored GYM3D pieces as the app's equipment GLBs.
 *
 *   node --experimental-loader ./tools/json-module-loader.mjs tools/build-equipment.mjs
 *   (npm run build:equipment)
 *
 * For each piece in lib/taz/equipment-set.js this builds the piece from vendor/gym3d, bakes every
 * mesh's world transform, sorts each mesh into a Taz material bucket from
 * lib/taz/equipment-materials.js, simplifies the whole piece down to its budget, and writes one
 * self-contained GLB to public/equipment/<id>.glb.
 *
 * Two decisions are made here rather than at runtime:
 *
 *   the palette   a piece is repainted at export, not tinted in the browser, so the shipped file
 *                 is already the colour the stage draws and the browser does no material work
 *   the budget    simplification is a build step, because a 199,212-triangle leg press cannot be
 *                 cut on a phone
 *
 * The loader flag exists because GYM3D's pieces import their own meta.json without an import
 * attribute, which Node 22 refuses. The hook in tools/json-module-loader.mjs adds the attribute so
 * the vendored source stays byte-identical to upstream.
 */
import fs from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"
import * as THREE from "three"
import { MeshoptSimplifier } from "meshoptimizer"
import { PIECES, EQUIPMENT_SOURCE } from "../lib/taz/equipment-set.js"
import { EQUIPMENT_BUCKETS, bucketForSlot } from "../lib/taz/equipment-materials.js"
import SIDECARS from "../lib/taz/equipment-sidecars.json" with { type: "json" }

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..")
const OUT_DIR = path.join(ROOT, "public", "equipment")

await MeshoptSimplifier.ready
fs.mkdirSync(OUT_DIR, { recursive: true })

/* ---------------------------------------------------------------- build one piece */

function buildPiece(id, options = {}) {
  return import(`../vendor/gym3d/src/assets/${id}/index.js`).then((mod) => {
    const build = mod.default ?? Object.values(mod).find((value) => typeof value === "function")
    if (!build) throw new Error(`${id}: the vendored module exports no build function`)
    // a piece may offer variants: the mats build as a rack or as one flat mat on the floor
    const root = build({ ...options })
    root.updateMatrixWorld(true)
    return root
  })
}

/** Gather the piece's triangles into one geometry per palette bucket, in world space. */
function collect(root) {
  let before = 0
  const buckets = new Map()
  root.traverse((object) => {
    const mesh = object
    if (!mesh.isMesh || !mesh.geometry) return
    const geometry = mesh.geometry.clone()
    geometry.applyMatrix4(mesh.matrixWorld)
    const bucket = bucketForSlot(mesh.material?.name || mesh.material?.type)
    const triangles = (geometry.index ? geometry.index.count : geometry.attributes.position.count) / 3
    before += triangles
    if (!buckets.has(bucket)) buckets.set(bucket, [])
    buckets.get(bucket).push(geometry)
  })
  return { before, buckets }
}

/**
 * Simplify one material bucket and flatten it into plain arrays.
 *
 * Simplification is per source mesh, not on the merged piece, and that is deliberate: a machine is
 * a few hundred separate tubes, bolts and plates, and the budget is reached by collapsing the small
 * parts hard (a bolt does not need twelve triangles) while the long tubes keep their shape. Merging
 * first was tried and measured - it raises the floor on a leg press from 22,016 triangles to
 * 34,746, because nothing small is left to collapse.
 */
function simplifyPass(geometries, ratio) {
  const positions = []
  const normals = []
  const indices = []
  for (const source of geometries) {
    let geometry = source
    if (!geometry.index) {
      const index = new Uint32Array(geometry.attributes.position.count)
      for (let i = 0; i < index.length; i += 1) index[i] = i
      geometry = geometry.clone()
      geometry.setIndex(new THREE.BufferAttribute(index, 1))
    }
    // attributes can be interleaved: read them a vertex at a time, never through .array
    const position = geometry.attributes.position
    const normal = geometry.attributes.normal
    const count = position.count
    const pos = new Float32Array(count * 3)
    const nrm = normal ? new Float32Array(count * 3) : null
    for (let v = 0; v < count; v += 1) {
      pos[v * 3] = position.getX(v)
      pos[v * 3 + 1] = position.getY(v)
      pos[v * 3 + 2] = position.getZ(v)
      if (nrm) {
        nrm[v * 3] = normal.getX(v)
        nrm[v * 3 + 1] = normal.getY(v)
        nrm[v * 3 + 2] = normal.getZ(v)
      }
    }
    let index = geometry.index.array instanceof Uint32Array
      ? geometry.index.array
      : new Uint32Array(geometry.index.array)
    if (ratio < 1) {
      // a floor of four quads: below this a part stops being a shape, and the small hardware on a
      // machine is where the budget actually comes from
      const want = Math.max(12, Math.round((index.length / 3) * ratio)) * 3
      const [result] = MeshoptSimplifier.simplify(index, pos, 3, want, 0.02)
      index = result
    }
    const remap = new Map()
    for (let i = 0; i < index.length; i += 1) {
      const vertex = index[i]
      if (!remap.has(vertex)) {
        remap.set(vertex, positions.length / 3)
        positions.push(pos[vertex * 3], pos[vertex * 3 + 1], pos[vertex * 3 + 2])
        if (nrm) normals.push(nrm[vertex * 3], nrm[vertex * 3 + 1], nrm[vertex * 3 + 2])
      }
      indices.push(remap.get(vertex))
    }
  }
  return {
    positions: new Float32Array(positions),
    normals: new Float32Array(normals),
    indices: new Uint32Array(indices),
    tris: indices.length / 3,
  }
}

/**
 * Land the piece on its budget.
 *
 * The ratio is searched, not solved: the per-mesh floor makes the curve steep at the bottom and
 * flat at the top (measured on the leg press: ratio 0.12 leaves 30,458 triangles, 0.06 leaves
 * 21,978, and below 0.02 it stops at 17,704 however hard it is pushed, because each of the 43
 * meshes has its own topology). The whole piece is simplified at one ratio at a time, generous
 * first, and the closest fit under the budget wins; if none fits, the piece is at its floor and
 * the floor is what it ships as.
 */
const RATIOS = [0.5, 0.3, 0.2, 0.15, 0.12, 0.1, 0.08, 0.06, 0.05, 0.04, 0.03, 0.02, 0.015, 0.01, 0.005]

function fitToBudget(buckets, budget, total) {
  if (total <= budget) {
    const flattened = {}
    let after = 0
    for (const [key, geometries] of buckets) {
      flattened[key] = simplifyPass(geometries, 1)
      after += flattened[key].tris
    }
    return { flattened, after }
  }
  const run = (ratio) => {
    const flattened = {}
    let after = 0
    for (const [key, geometries] of buckets) {
      flattened[key] = simplifyPass(geometries, ratio)
      after += flattened[key].tris
    }
    return { flattened, after, ratio }
  }

  let best = null
  let smallest = null
  let failedAbove = null
  for (const ratio of RATIOS) {
    const candidate = run(ratio)
    if (!smallest || candidate.after < smallest.after) smallest = candidate
    // the closest fit under the budget, not the first: a bar that fits at 0.2 should not ship at
    // 4,063 triangles when a finer ratio would have given it 5,998
    if (candidate.after <= budget) {
      if (!best || candidate.after > best.after) best = candidate
    } else if (!best) {
      failedAbove = ratio
    }
  }
  // the coarse steps are 0.1 wide where the answer lives, so close the bracket: the curve is
  // monotonic between a ratio that fits and the one just above it that does not
  if (best && failedAbove !== null) {
    let lo = best.ratio
    let hi = failedAbove
    for (let pass = 0; pass < 5; pass += 1) {
      const mid = (lo + hi) / 2
      const candidate = run(mid)
      if (candidate.after <= budget) {
        lo = mid
        if (candidate.after > best.after) best = candidate
      } else {
        hi = mid
      }
    }
  }
  return best ?? smallest
}

/* ---------------------------------------------------------------- glb writer */

function writeGlb(file, name, buckets) {
  const gltf = {
    asset: { version: "2.0", generator: "taz-fitness build-equipment", copyright: EQUIPMENT_SOURCE.copyright },
    scene: 0,
    scenes: [{ nodes: [0] }],
    nodes: [{ name, mesh: 0 }],
    meshes: [{ name, primitives: [] }],
    materials: [],
    accessors: [],
    bufferViews: [],
    buffers: [],
  }
  const chunks = []
  let offset = 0
  const addView = (typed, target) => {
    const buffer = Buffer.from(typed.buffer, typed.byteOffset, typed.byteLength)
    const pad = (4 - (buffer.length % 4)) % 4
    chunks.push(buffer, Buffer.alloc(pad))
    const view = { buffer: 0, byteOffset: offset, byteLength: buffer.length }
    if (target) view.target = target
    gltf.bufferViews.push(view)
    offset += buffer.length + pad
    return gltf.bufferViews.length - 1
  }
  for (const [key, data] of Object.entries(buckets)) {
    if (data.indices.length === 0) continue
    const positionView = addView(data.positions, 34962)
    const normalView = addView(data.normals, 34962)
    const indexView = addView(data.indices, 34963)
    // glTF requires the POSITION accessor's real bounds: three reads them instead of the vertices,
    // so a wrong box here makes a correct mesh frame itself as if it were the wrong size
    const min = [Infinity, Infinity, Infinity]
    const max = [-Infinity, -Infinity, -Infinity]
    for (let i = 0; i < data.positions.length; i += 3) {
      for (let axis = 0; axis < 3; axis += 1) {
        const value = data.positions[i + axis]
        if (value < min[axis]) min[axis] = value
        if (value > max[axis]) max[axis] = value
      }
    }
    gltf.accessors.push({ bufferView: positionView, componentType: 5126, count: data.positions.length / 3, type: "VEC3", min, max })
    const positionAccessor = gltf.accessors.length - 1
    gltf.accessors.push({ bufferView: normalView, componentType: 5126, count: data.normals.length / 3, type: "VEC3" })
    const normalAccessor = gltf.accessors.length - 1
    gltf.accessors.push({ bufferView: indexView, componentType: 5125, count: data.indices.length, type: "SCALAR" })
    const indexAccessor = gltf.accessors.length - 1
    const colour = EQUIPMENT_BUCKETS[key]
    gltf.materials.push({
      name: key,
      pbrMetallicRoughness: {
        baseColorFactor: [
          parseInt(colour.color.slice(1, 3), 16) / 255,
          parseInt(colour.color.slice(3, 5), 16) / 255,
          parseInt(colour.color.slice(5, 7), 16) / 255,
          1,
        ],
        metallicFactor: colour.metalness,
        roughnessFactor: colour.roughness,
      },
      doubleSided: false,
    })
    gltf.meshes[0].primitives.push({
      attributes: { POSITION: positionAccessor, NORMAL: normalAccessor },
      indices: indexAccessor,
      material: gltf.materials.length - 1,
    })
  }
  const bin = Buffer.concat(chunks)
  gltf.buffers.push({ byteLength: bin.length })
  const json = Buffer.from(JSON.stringify(gltf), "utf8")
  const jsonPad = Buffer.alloc((4 - (json.length % 4)) % 4, 0x20)
  const binPad = Buffer.alloc((4 - (bin.length % 4)) % 4, 0)
  const jsonLength = json.length + jsonPad.length
  const binLength = bin.length + binPad.length
  const header = Buffer.alloc(12)
  header.writeUInt32LE(0x46546c67, 0)
  header.writeUInt32LE(2, 4)
  header.writeUInt32LE(12 + 8 + jsonLength + 8 + binLength, 8)
  const jsonHeader = Buffer.alloc(8)
  jsonHeader.writeUInt32LE(jsonLength, 0)
  jsonHeader.writeUInt32LE(0x4e4f534a, 4)
  const binHeader = Buffer.alloc(8)
  binHeader.writeUInt32LE(binLength, 0)
  binHeader.writeUInt32LE(0x004e4942, 4)
  const out = Buffer.concat([header, jsonHeader, json, jsonPad, binHeader, bin, binPad])
  fs.writeFileSync(file, out)
  return out.length
}

/* ---------------------------------------------------------------- run */

/* ---------------------------------------------------------------- sidecars */

/**
 * Every piece ships with a sidecar in the grip contract's vocabulary, and the pair travels: the
 * GLB and the JSON are written side by side so a piece is never copied without the numbers that
 * say how a hand holds it. The check runs before anything is written, because a piece with a
 * malformed grip is worse than a piece with none - the grip solver would trust it.
 */
const ANCHORS = new Set(["palm_r", "palm_l", "palm_heel_r", "palm_heel_l", "false_grip_r", "false_grip_l", "ball_r", "ball_l", "heel_r", "heel_l", "seat_r", "seat_l"])
const AXES = new Set(["palm_along", "palm_cross"])

function checkSidecar(id, piece) {
  const sidecar = SIDECARS[id]
  if (!sidecar) throw new Error(`${id}: no sidecar. Every vendored piece publishes its grip or its mount.`)
  if (sidecar.id !== id) throw new Error(`${id}: sidecar names itself ${sidecar.id}`)
  for (const [slot, block] of Object.entries(sidecar.grip ?? {})) {
    if (!ANCHORS.has(block.anchor)) throw new Error(`${id}: ${slot} anchor ${block.anchor} is not an anchor`)
    if (!AXES.has(block.axis)) throw new Error(`${id}: ${slot} axis ${block.axis} is not one of the two axis words`)
    if (typeof block.radius !== "number") throw new Error(`${id}: ${slot} has no radius`)
  }
  // a machine is mounted, never held: a grip block on one means someone stretched an axis word
  if (piece.class === "machine" && Object.keys(sidecar.grip ?? {}).length > 0) {
    throw new Error(`${id}: a machine seat or footplate is a mount, not a grip`)
  }
  return sidecar
}

const rows = []
for (const [id, piece] of Object.entries(PIECES)) {
  const root = await buildPiece(id, piece.buildOptions)
  const { before, buckets } = collect(root)
  const { flattened, after } = fitToBudget(buckets, piece.budget, Math.round(before))
  const sidecar = checkSidecar(id, piece)
  const shipping = piece.ship !== false || process.argv.includes("--all")
  const bytes = shipping ? writeGlb(path.join(OUT_DIR, `${id}.glb`), id, flattened) : 0
  if (shipping) fs.writeFileSync(path.join(OUT_DIR, `${id}.json`), JSON.stringify(sidecar, null, 2) + "\n")
  else fs.rmSync(path.join(OUT_DIR, `${id}.glb`), { force: true }), fs.rmSync(path.join(OUT_DIR, `${id}.json`), { force: true })
  rows.push({ id, class: piece.class, before: Math.round(before), after: Math.round(after), budget: piece.budget, kb: Math.round(bytes / 1024), shipping })
}

const width = Math.max(...rows.map((row) => row.id.length))
console.log("piece".padEnd(width), "class".padEnd(8), "tris before".padStart(11), "after".padStart(9), "budget".padStart(8), "glb".padStart(6))
for (const row of rows) {
  console.log(
    row.id.padEnd(width),
    row.class.padEnd(8),
    String(row.before).padStart(11),
    String(row.after).padStart(9),
    String(row.budget).padStart(8),
    (row.shipping ? `${row.kb} KB` : "not shipped").padStart(11),
  )
}
const shipped = rows.filter((row) => row.shipping)
console.log(`\n${shipped.length} of ${rows.length} pieces -> public/equipment/ (${Math.round(shipped.reduce((sum, row) => sum + row.kb, 0) / 1024 * 10) / 10} MB)`)
