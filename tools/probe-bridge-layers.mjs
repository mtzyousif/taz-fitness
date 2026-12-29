/**
 * Will a bridge between the arm shell and the chest paint, or show as bare skin?
 *
 * The muscle colour is a per-vertex layer id baked into shell-muscles.bin (6 bytes per vertex:
 * three layer ids and three weights). A bridge would add new vertices, and they get whatever id
 * this probe can justify copying from their neighbours. So the probe measures the two edges a
 * bridge would span: the arm island's free edge and the chest patch's free edge, and reports how
 * many of those vertices carry a non-zero layer id, and which layer.
 */
import { readFileSync } from "node:fs"
import * as THREE from "three"
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js"
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js"

const ROOT = "/workspace/cand/"
const buf = readFileSync(ROOT + "public/anatomy/body.fitted.glb")
await MeshoptDecoder.ready
const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder)
const gltf = await new Promise((res, rej) => loader.parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength), "", res, rej))
let skin = null
gltf.scene.traverse((o) => { if (!skin && o.isSkinnedMesh) skin = o })
const geo = skin.geometry, pos = geo.getAttribute("position"), index = geo.getIndex()
const skinIndex = geo.getAttribute("skinIndex"), skinWeight = geo.getAttribute("skinWeight")
const bones = skin.skeleton.bones
const dom = (v) => { let b = 0, w = -1; for (let k = 0; k < 4; k++) { const x = skinWeight.getComponent(v, k); if (x > w) { w = x; b = skinIndex.getComponent(v, k) } } return bones[b] }

const bin = readFileSync(ROOT + "public/anatomy/shell-muscles.bin")
const layers = JSON.parse(readFileSync(ROOT + "public/anatomy/shell-layers.json", "utf8")).layers
const count = pos.count
if (bin.length !== count * 6) throw new Error(`bin ${bin.length} bytes for ${count} vertices`)
const topId = (v) => { let id = 0, w = -1; for (let k = 0; k < 3; k++) { const ww = bin[v * 6 + 3 + k]; if (ww > w) { w = ww; id = bin[v * 6 + k] } } return w === 0 ? 0 : id }

const edges = new Map()
for (let t = 0; t < index.count; t += 3) for (let e = 0; e < 3; e++) {
  const a = index.getX(t + e), b = index.getX(t + ((e + 1) % 3))
  const k = a < b ? `${a}_${b}` : `${b}_${a}`
  edges.set(k, (edges.get(k) ?? 0) + 1)
}
const armNames = new Set(["LeftArm", "RightArm", "Scapulal", "Scapular", "Clavicle-Xl", "Clavicle-Xr"])
const armEdge = new Set(), otherEdge = new Set()
for (const [k, n] of edges) {
  if (n !== 1) continue
  const [a, b] = k.split("_").map(Number)
  const isArm = armNames.has(dom(a)?.name) || armNames.has(dom(b)?.name)
  ;(isArm ? armEdge : otherEdge).add(a); (isArm ? armEdge : otherEdge).add(b)
}
const report = (label, set) => {
  const hist = new Map(); let zero = 0
  for (const v of set) { const id = topId(v); if (!id) { zero += 1; continue } const n = layers[id - 1] ?? `id${id}`; hist.set(n, (hist.get(n) ?? 0) + 1) }
  const total = set.size
  const top = [...hist].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([n, c]) => `${n} ${c}`).join(", ")
  console.log(`${label}: ${total} vertices, ${zero} with no layer (${(100 * zero / Math.max(total, 1)).toFixed(0)}%)`)
  console.log(`   layers: ${top || "none"}`)
}
report("arm side (arm, scapula, clavicle free edge)", armEdge)
report("chest side (all other free edges)", otherEdge)
// a bridge between the two would sit here, so what do the nearest chest vertices carry?
const chest = []
for (let v = 0; v < count; v += 1) {
  const x = pos.getX(v), y = pos.getY(v), z = pos.getZ(v)
  if (Math.abs(x) > 0.06 && Math.abs(x) < 0.20 && y > 1.20 && y < 1.45 && z > -0.02 && z < 0.14) chest.push(v)
}
report("chest patch next to the shoulder (where the bridge would land)", new Set(chest))
