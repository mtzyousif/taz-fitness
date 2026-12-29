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
const si = geo.getAttribute("skinIndex"), sw = geo.getAttribute("skinWeight")
const bones = skin.skeleton.bones
const P = (v) => [pos.getX(v), pos.getY(v), pos.getZ(v)]
const par = new Int32Array(pos.count); for (let i = 0; i < par.length; i++) par[i] = i
const find = (a) => { while (par[a] !== a) { par[a] = par[par[a]]; a = par[a] } return a }
const uni = (a, b) => { a = find(a); b = find(b); if (a !== b) par[b] = a }
for (let t = 0; t < index.count; t += 3) { const a = index.getX(t), b = index.getX(t + 1), c = index.getX(t + 2); uni(a, b); uni(a, c) }
const islandOf = new Int32Array(pos.count); for (let v = 0; v < pos.count; v++) islandOf[v] = find(v)
const islands = new Map(); for (let v = 0; v < pos.count; v++) { const r = islandOf[v]; let l = islands.get(r); if (!l) islands.set(r, l = []); l.push(v) }
let armRoot = null
for (const [r, v] of islands) if (v.length === 441 && v.some((x) => pos.getX(x) < -0.2)) armRoot = r
const edges = new Map()
for (let t = 0; t < index.count; t += 3) for (let e = 0; e < 3; e++) { const a = index.getX(t + e), b = index.getX(t + (e + 1) % 3); const k = a < b ? a + "_" + b : b + "_" + a; edges.set(k, (edges.get(k) ?? 0) + 1) }
const armFree = new Set()
for (const [k, n] of edges) { if (n !== 1) continue; const [a, b] = k.split("_").map(Number); if (islandOf[a] !== armRoot) continue; armFree.add(a); armFree.add(b) }
const weights = (v) => { const m = new Map(); for (let k = 0; k < 4; k++) { const w = sw.getComponent(v, k); if (w > 0) m.set(bones[si.getComponent(v, k)]?.name ?? "?", w) } return m }
const cell = 0.0002
const wg = new Map()
for (let v = 0; v < pos.count; v++) { const p = P(v); const k = Math.round(p[0] / cell) + "," + Math.round(p[1] / cell) + "," + Math.round(p[2] / cell); let l = wg.get(k); if (!l) wg.set(k, l = []); l.push(v) }
const rows = []
for (const v of armFree) {
  const p = P(v)
  if (p[1] < 1.24) continue
  const k = Math.round(p[0] / cell) + "," + Math.round(p[1] / cell) + "," + Math.round(p[2] / cell)
  const twin = (wg.get(k) ?? []).find((x) => islandOf[x] !== armRoot)
  if (twin === undefined) continue
  const a = weights(v), b = weights(twin)
  const names = new Set([...a.keys(), ...b.keys()])
  let delta = 0
  for (const n of names) delta += Math.abs((a.get(n) ?? 0) - (b.get(n) ?? 0))
  const top = (m) => [...m].sort((x, y) => y[1] - x[1]).slice(0, 2).map(([n, w]) => n + " " + w.toFixed(2)).join(" + ")
  rows.push({ y: p[1], delta: delta / 2, arm: top(a), torso: top(b) })
}
rows.sort((a, b) => b.delta - a.delta)
console.log(`shoulder seam pairs compared: ${rows.length}`)
console.log(`weight disagreement (half L1), median ${rows[Math.floor(rows.length / 2)].delta.toFixed(2)}, max ${rows[0].delta.toFixed(2)}`)
console.log("worst 8 pairs:")
for (const r of rows.slice(0, 8)) console.log(`  y ${r.y.toFixed(3)}  delta ${r.delta.toFixed(2)}   arm[${r.arm}]  torso[${r.torso}]`)
const big = rows.filter((r) => r.delta > 0.25).length
console.log(`pairs disagreeing by more than 0.25: ${big} of ${rows.length}`)
