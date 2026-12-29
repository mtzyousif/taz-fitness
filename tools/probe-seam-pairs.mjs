/**
 * The shoulder seam, per pair: what each side of the coincident border is weighted to, and by how
 * much the two sides disagree. Both shoulders.
 *
 *   node tools/probe-seam-pairs.mjs
 */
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
const islName = new Map(); let ii = 0
for (const [r, v] of [...islands].sort((a, b) => b[1].length - a[1].length)) islName.set(r, "I" + (ii++) + "(" + v.length + ")")

const edges = new Map()
for (let t = 0; t < index.count; t += 3) for (let e = 0; e < 3; e++) { const a = index.getX(t + e), b = index.getX(t + (e + 1) % 3); const k = a < b ? a + "_" + b : b + "_" + a; edges.set(k, (edges.get(k) ?? 0) + 1) }

const weights = (v) => { const m = new Map(); for (let k = 0; k < 4; k++) { const w = sw.getComponent(v, k); if (w > 0) m.set(bones[si.getComponent(v, k)]?.name ?? "?", w) } return m }
const cell = 0.0002
const wg = new Map()
for (let v = 0; v < pos.count; v++) { const p = P(v); const k = Math.round(p[0] / cell) + "," + Math.round(p[1] / cell) + "," + Math.round(p[2] / cell); let l = wg.get(k); if (!l) wg.set(k, l = []); l.push(v) }
const top = (m) => [...m].sort((x, y) => y[1] - x[1]).slice(0, 3).map(([n, w]) => `${n} ${w.toFixed(2)}`).join(" + ")

for (const side of ["right", "left"]) {
  const sign = side === "right" ? -1 : 1
  let root = null
  for (const [r, v] of islands) if (v.length === 441 && v.some((x) => pos.getX(x) * sign > 0.2)) root = r
  if (root === undefined) { console.log(`no ${side} arm island`); continue }
  const free = new Set()
  for (const [k, n] of edges) { if (n !== 1) continue; const [a, b] = k.split("_").map(Number); if (islandOf[a] !== root) continue; free.add(a); free.add(b) }
  const rows = []
  for (const v of free) {
    const p = P(v)
    const k = Math.round(p[0] / cell) + "," + Math.round(p[1] / cell) + "," + Math.round(p[2] / cell)
    const twins = (wg.get(k) ?? []).filter((x) => x !== v)
    const outside = twins.filter((x) => islandOf[x] !== root)
    const a = weights(v)
    const partner = outside.length ? outside[0] : twins[0]
    const b = partner === undefined ? null : weights(partner)
    let delta = 0
    if (b) { const names = new Set([...a.keys(), ...b.keys()]); for (const n of names) delta += Math.abs((a.get(n) ?? 0) - (b.get(n) ?? 0)); delta /= 2 }
    rows.push({ v, p, island: islName.get(root), partner: partner === undefined ? null : (outside.length ? islName.get(islandOf[partner]) : "same island"), delta, arm: top(a), torso: b ? top(b) : "-", y: p[1] })
  }
  rows.sort((x, y) => y.y - x.y)
  const shoulder = rows.filter((r) => r.y >= 1.24)
  const seamPairs = rows.filter((r) => r.partner && r.partner !== "same island")
  console.log(`\n=== ${side} arm: ${rows.length} border vertices, ${seamPairs.length} with a partner in another island, ${rows.length - seamPairs.length} doubling back on the arm island itself`)
  console.log(`shoulder half (y >= 1.24): ${shoulder.length} vertices`)
  console.log("y      x      z      partnerIsland      delta  armSide                        otherSide")
  for (const r of shoulder) {
    console.log(`${r.y.toFixed(3)}  ${r.p[0].toFixed(3)}  ${r.p[2].toFixed(3)}  ${String(r.partner).padEnd(16)}  ${r.delta.toFixed(2)}   ${r.arm.padEnd(30)} ${r.torso}`)
  }
  const withPartner = rows.filter((r) => r.partner && r.partner !== "same island")
  const disagree = withPartner.filter((r) => r.delta > 0.02)
  console.log(`pairs across the seam: ${withPartner.length}; disagreeing by more than 0.02: ${disagree.length}; max delta ${withPartner.reduce((m, r) => Math.max(m, r.delta), 0).toFixed(3)}`)
}
