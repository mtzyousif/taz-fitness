import { readFileSync } from "node:fs"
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
let armRoot = null
for (const [r, v] of islands) if (v.length === 441 && v.some((x) => pos.getX(x) < -0.2)) armRoot = r
const armFree = new Set()
for (const [k, n] of edges) { if (n !== 1) continue; const [a, b] = k.split("_").map(Number); if (islandOf[a] !== armRoot) continue; armFree.add(a); armFree.add(b) }
const cell = 0.0002
const wg = new Map()
for (let v = 0; v < pos.count; v++) { const p = P(v); const k = Math.round(p[0] / cell) + "," + Math.round(p[1] / cell) + "," + Math.round(p[2] / cell); let l = wg.get(k); if (!l) wg.set(k, l = []); l.push(v) }
const rows = []
for (const v of armFree) {
  const p = P(v)
  const k = Math.round(p[0] / cell) + "," + Math.round(p[1] / cell) + "," + Math.round(p[2] / cell)
  const twins = (wg.get(k) ?? []).filter((x) => x !== v)
  const other = twins.filter((x) => islandOf[x] !== armRoot)
  let best = 1e9
  for (let u = 0; u < pos.count; u++) { if (u === v) continue; const q = P(u); const d = (q[0] - p[0]) ** 2 + (q[1] - p[1]) ** 2 + (q[2] - p[2]) ** 2; if (d < best) best = d }
  rows.push({ v, p, twins: twins.length, same: twins.length - other.length, other: other.map((x) => islName.get(islandOf[x])), nearest: Math.sqrt(best) })
}
rows.sort((a, b) => b.p[1] - a.p[1])
console.log("y      x      z      twins sameIsland otherIsland      nearestAny")
for (const r of rows) {
  console.log(`${r.p[1].toFixed(3)}  ${r.p[0].toFixed(3)}  ${r.p[2].toFixed(3)}   ${String(r.twins).padStart(2)}    ${String(r.same).padStart(2)}   ${(r.other.join(",") || "-").padEnd(16)} ${(r.nearest * 1000).toFixed(1)}`)
}
