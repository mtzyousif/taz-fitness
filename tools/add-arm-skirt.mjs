/**
 * Skirt the arm's visible rim: duplicate the rim ring, push the copy inward until it is inside the
 * torso, and bridge the two with a band. Nothing that already exists moves.
 *
 * The plate is the arm island's rim standing off a torso that is complete underneath it (the arm
 * island's triangles deleted leaves a smooth torso; tools/probe-shoulder-facets.mjs). So the fix is
 * not to move the arm and not to cut either surface: it is to continue the arm's own surface inward
 * until it disappears into the torso, which is what every overlapping kitbash part does.
 *
 * The rim is the part of the arm's border loop below the weld. The weld section (y >= 1.24) has a
 * position twin in the scapula or clavicle patch; the rim section twins with itself. A skirt over
 * the rim only is an open band that ends at the weld, so it cannot become a tube through the
 * shoulder.
 *
 * New vertices are APPENDED. Nothing is renumbered: the two per-vertex bins get 6 and 12 bytes per
 * new vertex, copied from the rim vertex, so a gate that says every vertex carries a layer keeps
 * meaning what it says.
 *
 *   node tools/add-arm-skirt.mjs --side left --depth 0.05 \
 *        --out /downloads/body.skirtL.glb \
 *        --mask /downloads/shell-muscles.skirtL.bin --relief /downloads/body-relief.skirtL.bin
 */
import { readFileSync, writeFileSync } from "node:fs"
import * as THREE from "three"
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js"
import { GLTFExporter } from "three/examples/jsm/exporters/GLTFExporter.js"
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js"

if (typeof globalThis.FileReader === "undefined") {
  globalThis.FileReader = class {
    readAsArrayBuffer(blob) {
      blob.arrayBuffer().then((buffer) => { this.result = buffer; this.onloadend?.() })
    }
  }
}

const ROOT = "/workspace/taz/repo/"
const argv = process.argv.slice(2)
const arg = (name, fallback) => { const at = argv.indexOf(`--${name}`); return at < 0 ? fallback : argv[at + 1] }
const side = arg("side", "left")
const depth = Number(arg("depth", "0.05"))
const weldY = Number(arg("weld-y", "1.24"))
const out = arg("out", "/downloads/body.skirt.glb")
const maskOut = arg("mask", "")
const reliefOut = arg("relief", "")

const buf = readFileSync(arg("in", ROOT + "public/anatomy/body.fitted.glb"))
await MeshoptDecoder.ready
const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder)
const gltf = await new Promise((res, rej) => loader.parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength), "", res, rej))
const scene = gltf.scene
scene.updateMatrixWorld(true)
let skin = null
scene.traverse((o) => { if (!skin && o.isSkinnedMesh) skin = o })
const geo = skin.geometry
const position = geo.getAttribute("position")
const normal = geo.getAttribute("normal")
const uv = geo.getAttribute("uv")
const skinIndex = geo.getAttribute("skinIndex")
const skinWeight = geo.getAttribute("skinWeight")
const index = geo.getIndex()
const count = position.count
const P = (v) => [position.getX(v), position.getY(v), position.getZ(v)]

const par = new Int32Array(count); for (let i = 0; i < count; i++) par[i] = i
const find = (a) => { while (par[a] !== a) { par[a] = par[par[a]]; a = par[a] } return a }
const uni = (a, b) => { a = find(a); b = find(b); if (a !== b) par[b] = a }
for (let t = 0; t < index.count; t += 3) { const a = index.getX(t), b = index.getX(t + 1), c = index.getX(t + 2); uni(a, b); uni(a, c) }
const islandOf = new Int32Array(count); for (let v = 0; v < count; v++) islandOf[v] = find(v)
const islands = new Map(); for (let v = 0; v < count; v++) { const r = islandOf[v]; let l = islands.get(r); if (!l) islands.set(r, l = []); l.push(v) }
const sign = side === "right" ? -1 : 1
let armRoot = null
for (const [r, v] of islands) if (v.length === 441 && v.some((x) => position.getX(x) * sign > 0.2)) armRoot = r
if (armRoot === null) throw new Error(`no ${side} arm island`)

// border edges of the arm island, with the triangle that owns each
const edgeTris = new Map()
for (let t = 0; t < index.count; t += 3) {
  const tri = [index.getX(t), index.getX(t + 1), index.getX(t + 2)]
  for (let e = 0; e < 3; e++) {
    const a = tri[e], b = tri[(e + 1) % 3]
    const k = a < b ? a + "_" + b : b + "_" + a
    let list = edgeTris.get(k); if (!list) edgeTris.set(k, list = [])
    list.push(t / 3)
  }
}
const borderAdj = new Map()
for (const [k, tris] of edgeTris) {
  if (tris.length !== 1) continue
  const [a, b] = k.split("_").map(Number)
  if (islandOf[a] !== armRoot) continue
  if (!borderAdj.has(a)) borderAdj.set(a, [])
  if (!borderAdj.has(b)) borderAdj.set(b, [])
  borderAdj.get(a).push(b); borderAdj.get(b).push(a)
}
// the rim is the border below the weld
const rimSet = new Set()
for (const v of borderAdj.keys()) if (position.getY(v) < weldY) rimSet.add(v)
console.log(`arm border: ${borderAdj.size} vertices; rim below y ${weldY}: ${rimSet.size}`)

// order the rim into a chain along the border
const chain = []
{
  const ends = [...rimSet].filter((v) => (borderAdj.get(v) ?? []).filter((w) => rimSet.has(w)).length === 1)
  const start = ends[0] ?? [...rimSet][0]
  const seen = new Set()
  let cursor = start
  while (cursor !== undefined && !seen.has(cursor)) {
    chain.push(cursor); seen.add(cursor)
    const next = (borderAdj.get(cursor) ?? []).find((w) => rimSet.has(w) && !seen.has(w))
    cursor = next
  }
  const missed = [...rimSet].filter((v) => !seen.has(v))
  console.log(`rim chain: ${chain.length} vertices in one path, ${missed.length} left over`)
}

// inward direction per rim vertex: toward the nearest vertex that is not in the arm island
const otherVerts = []
for (const [r, list] of islands) if (r !== armRoot) for (const v of list) otherVerts.push(v)
const CELL = 0.02
const grid = new Map()
const gkey = (x, y, z) => `${Math.floor(x / CELL)},${Math.floor(y / CELL)},${Math.floor(z / CELL)}`
for (const v of otherVerts) { const k = gkey(position.getX(v), position.getY(v), position.getZ(v)); let c = grid.get(k); if (!c) grid.set(k, c = []); c.push(v) }
const nearestOther = (x, y, z) => {
  const cx = Math.floor(x / CELL), cy = Math.floor(y / CELL), cz = Math.floor(z / CELL)
  let best = Infinity, bi = -1
  for (let r = 0; r <= 10; r++) {
    for (let dx = -r; dx <= r; dx++) for (let dy = -r; dy <= r; dy++) for (let dz = -r; dz <= r; dz++) {
      if (Math.max(Math.abs(dx), Math.abs(dy), Math.abs(dz)) !== r) continue
      const cell = grid.get(`${cx + dx},${cy + dy},${cz + dz}`)
      if (!cell) continue
      for (const v of cell) {
        const d = (position.getX(v) - x) ** 2 + (position.getY(v) - y) ** 2 + (position.getZ(v) - z) ** 2
        if (d < best) { best = d; bi = v }
      }
    }
    if (best !== Infinity && Math.sqrt(best) <= r * CELL) break
  }
  return bi
}

const newPositions = [], newNormals = [], newUvs = [], newSkinIndex = [], newSkinWeight = [], maskSource = []
const duplicateOf = new Map()
for (const v of chain) {
  const [x, y, z] = P(v)
  const target = nearestOther(x, y, z)
  let dir = [sign * 1, 0, 0]
  if (target >= 0) {
    const d = [position.getX(target) - x, position.getY(target) - y, position.getZ(target) - z]
    const len = Math.hypot(d[0], d[1], d[2]) || 1
    dir = [d[0] / len, d[1] / len, d[2] / len]
  }
  const nx = x + dir[0] * depth, ny = y + dir[1] * depth, nz = z + dir[2] * depth
  duplicateOf.set(v, count + newPositions.length / 3)
  newPositions.push(nx, ny, nz)
  newNormals.push(normal.getX(v), normal.getY(v), normal.getZ(v))
  newUvs.push(uv ? uv.getX(v) : 0, uv ? uv.getY(v) : 0)
  newSkinIndex.push(skinIndex.getX(v), skinIndex.getY(v), skinIndex.getZ(v), skinIndex.getW(v))
  newSkinWeight.push(skinWeight.getX(v), skinWeight.getY(v), skinWeight.getZ(v), skinWeight.getW(v))
  maskSource.push(v)
}
const added = newPositions.length / 3
console.log(`appended ${added} vertices, ${(added - 1) * 2} triangles in the band`)

// append to the geometry
const grow = (attribute, name, values, itemSize) => {
  const next = new Float32Array((attribute.count + values.length / itemSize) * itemSize)
  next.set(attribute.array.subarray(0, attribute.count * itemSize))
  next.set(values, attribute.count * itemSize)
  const replacement = new attribute.constructor(next, itemSize)
  replacement.name = name
  geo.setAttribute(name, replacement)
}
grow(position, "position", newPositions, 3)
grow(normal, "normal", newNormals, 3)
if (uv) grow(uv, "uv", newUvs, 2)
grow(skinIndex, "skinIndex", newSkinIndex, 4)
grow(skinWeight, "skinWeight", newSkinWeight, 4)

// the band
const triangles = []
for (let i = 0; i + 1 < chain.length; i++) {
  const a = chain[i], b = chain[i + 1]
  const da = duplicateOf.get(a), db = duplicateOf.get(b)
  triangles.push(a, b, db, a, db, da)
}
const oldIndex = index.array
const nextIndex = new Uint32Array(oldIndex.length + triangles.length)
nextIndex.set(oldIndex)
nextIndex.set(triangles, oldIndex.length)
geo.setIndex(new THREE.BufferAttribute(new Uint32Array(nextIndex), 1))
console.log(`index: ${oldIndex.length / 3} -> ${nextIndex.length / 3} triangles`)

// winding: the band must face the same way as the arm, checked against the rim's own normal
{
  const idx = geo.getIndex()
  let agree = 0, disagree = 0
  for (let t = oldIndex.length; t < idx.count; t += 3) {
    const a = idx.getX(t), b = idx.getX(t + 1), c = idx.getX(t + 2)
    const pa = [geo.getAttribute("position").getX(a), geo.getAttribute("position").getY(a), geo.getAttribute("position").getZ(a)]
    const pb = [geo.getAttribute("position").getX(b), geo.getAttribute("position").getY(b), geo.getAttribute("position").getZ(b)]
    const pc = [geo.getAttribute("position").getX(c), geo.getAttribute("position").getY(c), geo.getAttribute("position").getZ(c)]
    const ab = [pb[0] - pa[0], pb[1] - pa[1], pb[2] - pa[2]]
    const ac = [pc[0] - pa[0], pc[1] - pa[1], pc[2] - pa[2]]
    const n = [ab[1] * ac[2] - ab[2] * ac[1], ab[2] * ac[0] - ab[0] * ac[2], ab[0] * ac[1] - ab[1] * ac[0]]
    const nn = geo.getAttribute("normal")
    const ref = [nn.getX(a), nn.getY(a), nn.getZ(a)]
    const d = n[0] * ref[0] + n[1] * ref[1] + n[2] * ref[2]
    if (d >= 0) agree++; else disagree++
  }
  console.log(`band winding agrees with the rim normal on ${agree} triangles, disagrees on ${disagree}`)
  if (disagree > agree) {
    const idx2 = geo.getIndex()
    for (let t = oldIndex.length; t < idx2.count; t += 3) {
      const b = idx2.getX(t + 1), c = idx2.getX(t + 2)
      idx2.setX(t + 1, c); idx2.setX(t + 2, b)
    }
    idx2.needsUpdate = true
    console.log("winding flipped")
  }
}

function unusedTHREEUint32() {}

// the two bins, appended in the same order
if (maskOut) {
  const bin = readFileSync(arg("mask-in", ROOT + "public/anatomy/shell-muscles.bin"))
  if (bin.length !== count * 6) throw new Error(`mask is ${bin.length} bytes for ${count} vertices`)
  const next = Buffer.alloc(bin.length + added * 6)
  bin.copy(next)
  maskSource.forEach((v, i) => { bin.copy(next, bin.length + i * 6, v * 6, v * 6 + 6) })
  writeFileSync(maskOut, next)
  console.log(`wrote ${maskOut} (${next.length} bytes, ${next.length / 6} vertices)`)
}
if (reliefOut) {
  const bin = readFileSync(arg("relief-in", ROOT + "public/anatomy/body-relief.bin"))
  if (bin.length !== count * 12) throw new Error(`relief is ${bin.length} bytes for ${count} vertices`)
  const next = Buffer.alloc(bin.length + added * 12)
  bin.copy(next)
  maskSource.forEach((v, i) => { bin.copy(next, bin.length + i * 12, v * 12, v * 12 + 12) })
  writeFileSync(reliefOut, next)
  console.log(`wrote ${reliefOut} (${next.length} bytes, ${next.length / 12} vertices)`)
}

const exporter = new GLTFExporter()
const result = await new Promise((res, rej) => { exporter.parse(scene, res, rej, { binary: true, onlyVisible: false, trs: false }) })
const bytes = Buffer.from(result instanceof ArrayBuffer ? result : result.buffer)
writeFileSync(out, bytes)
console.log(`wrote ${out} (${bytes.length} bytes), vertices ${count} -> ${geo.getAttribute("position").count}`)
