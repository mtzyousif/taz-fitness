import { readFileSync } from "node:fs"
import * as THREE from "three"
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js"
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js"
const ROOT = "/workspace/taz/repo/"
const buf = readFileSync(ROOT + "public/anatomy/body.fitted.glb")
await MeshoptDecoder.ready
const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder)
const gltf = await new Promise((res, rej) => loader.parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength), "", res, rej))
let skin = null
gltf.scene.traverse((o) => { if (!skin && o.isSkinnedMesh) skin = o })
const geo = skin.geometry, pos = geo.getAttribute("position"), index = geo.getIndex()
const P = (v) => [pos.getX(v), pos.getY(v), pos.getZ(v)]
const par = new Int32Array(pos.count); for (let i = 0; i < par.length; i++) par[i] = i
const find = (a) => { while (par[a] !== a) { par[a] = par[par[a]]; a = par[a] } return a }
const uni = (a, b) => { a = find(a); b = find(b); if (a !== b) par[b] = a }
for (let t = 0; t < index.count; t += 3) { const a = index.getX(t), b = index.getX(t + 1), c = index.getX(t + 2); uni(a, b); uni(a, c) }
const islandOf = new Int32Array(pos.count); for (let v = 0; v < pos.count; v++) islandOf[v] = find(v)
const islands = new Map(); for (let v = 0; v < pos.count; v++) { const r = islandOf[v]; let l = islands.get(r); if (!l) islands.set(r, l = []); l.push(v) }
const islName = new Map(); let ii = 0
for (const [r, v] of [...islands].sort((a, b) => b[1].length - a[1].length)) islName.set(r, "I" + (ii++) + "(" + v.length + ")")
const edges = new Map()
for (let t = 0; t < index.count; t += 3) for (let e = 0; e < 3; e++) { const a = index.getX(t + e), b = index.getX(t + (e + 1) % 3); const k = a < b ? a + "_" + b : b + "_" + a; edges.set(k, (edges.get(k) ?? 0) + 1) }
const freeByIsland = new Map()
for (const [k, n] of edges) { if (n !== 1) continue; const [a, b] = k.split("_").map(Number); const r = islandOf[a]; let s = freeByIsland.get(r); if (!s) freeByIsland.set(r, s = new Set()); s.add(a); s.add(b) }
let armRoot = null
for (const [r, v] of islands) if (v.length === 441 && v.some((x) => pos.getX(x) < -0.2)) armRoot = r
const armFree = freeByIsland.get(armRoot)
console.log("arm island", islName.get(armRoot), "free verts", armFree.size)

const cell = 0.0002
const wg = new Map()
for (let v = 0; v < pos.count; v++) { const p = P(v); const k = Math.round(p[0] / cell) + "," + Math.round(p[1] / cell) + "," + Math.round(p[2] / cell); let l = wg.get(k); if (!l) wg.set(k, l = []); l.push(v) }
let coincident = 0, solo = 0
const partnerIslands = new Map()
const dist = []
for (const v of armFree) {
  const p = P(v); const k = Math.round(p[0] / cell) + "," + Math.round(p[1] / cell) + "," + Math.round(p[2] / cell)
  const group = (wg.get(k) ?? [v]).filter((x) => x !== v)
  if (group.length) { coincident++; for (const x of group) { const n = islName.get(islandOf[x]); partnerIslands.set(n, (partnerIslands.get(n) ?? 0) + 1) } }
  else {
    solo++
    let best = 1e9, bi = -1
    for (let u = 0; u < pos.count; u++) { if (u === v) continue; const q = P(u); const d = (q[0] - p[0]) ** 2 + (q[1] - p[1]) ** 2 + (q[2] - p[2]) ** 2; if (d < best) { best = d; bi = u } }
    dist.push({ v, d: Math.sqrt(best), u: bi })
  }
}
console.log("arm border vertices with a position twin: " + coincident + ", without: " + solo)
console.log("twins live in: " + [...partnerIslands].map(([n, c]) => n + "=" + c).join(" "))
const mm = (x) => (x * 1000).toFixed(1)
if (dist.length) {
  dist.sort((a, b) => a.d - b.d)
  console.log("nearest-any-vertex distance for orphans, mm: min " + mm(dist[0].d) + " p50 " + mm(dist[Math.floor(dist.length / 2)].d) + " max " + mm(dist[dist.length - 1].d))
  for (const s of dist.slice(0, 6).concat(dist.slice(-3))) { const p = P(s.v); console.log("  v" + s.v + " at " + p.map((x) => x.toFixed(3)).join(",") + " nearest v" + s.u + " in " + islName.get(islandOf[s.u]) + " " + mm(s.d) + " mm") }
}
let matched = 0, unmatched = 0
const armEdgeKeys = []
for (const [k, n] of edges) { if (n !== 1) continue; const [a, b] = k.split("_").map(Number); if (!armFree.has(a) || !armFree.has(b)) continue; armEdgeKeys.push([a, b]) }
for (const [a, b] of armEdgeKeys) {
  const pa = P(a), pb = P(b)
  let found = false
  for (let t = 0; t < index.count && !found; t += 3) {
    const tri = [index.getX(t), index.getX(t + 1), index.getX(t + 2)]
    if (tri.includes(a) && tri.includes(b)) continue
    let hasA = false, hasB = false
    for (const u of tri) { const q = P(u); if (Math.abs(q[0] - pa[0]) < 1e-4 && Math.abs(q[1] - pa[1]) < 1e-4 && Math.abs(q[2] - pa[2]) < 1e-4) hasA = true; if (Math.abs(q[0] - pb[0]) < 1e-4 && Math.abs(q[1] - pb[1]) < 1e-4 && Math.abs(q[2] - pb[2]) < 1e-4) hasB = true }
    if (hasA && hasB) found = true
  }
  if (found) matched++; else unmatched++
}
console.log("arm border edges: " + armEdgeKeys.length + ", with a position-matched partner triangle: " + matched + ", without: " + unmatched)
