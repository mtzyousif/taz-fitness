import { readFileSync } from "node:fs"
import * as THREE from "three"
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js"
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js"
const buf = readFileSync("/workspace/cand/public/anatomy/body.fitted.glb")
await MeshoptDecoder.ready
const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder)
const gltf = await new Promise((res, rej) => loader.parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength), "", res, rej))
let skin = null
gltf.scene.traverse((o) => { if (!skin && o.isSkinnedMesh) skin = o })
const g = skin.geometry, index = g.getIndex(), skinIndex = g.getAttribute("skinIndex"), skinWeight = g.getAttribute("skinWeight")
const arm = new Set()
skin.skeleton.bones.forEach((b, i) => { if (/arm|hand|finger|thumb|clavicle|humerus|radius|ulna/i.test(b.name)) arm.add(i) })
const dom = (v) => { let best = 0, bw = -1; for (let k = 0; k < 4; k++) { const w = skinWeight.getComponent(v, k); if (w > bw) { bw = w; best = skinIndex.getComponent(v, k) } } return best }
const edges = new Map()
for (let t = 0; t < index.count; t += 3) for (let e = 0; e < 3; e++) {
  const a = index.getX(t + e), b = index.getX(t + ((e + 1) % 3))
  const k = a < b ? `${a}_${b}` : `${b}_${a}`
  edges.set(k, (edges.get(k) ?? 0) + 1)
}
const moved = new Set(); let freeEdges = 0
for (const [k, n] of edges) {
  if (n !== 1) continue
  freeEdges++
  const [a, b] = k.split("_").map(Number)
  for (const v of [a, b]) if (arm.has(dom(v))) moved.add(v)
}
console.log(`free edges (one triangle, index space): ${freeEdges}`)
console.log(`arm boundary vertices buried: ${moved.size} of ${g.getAttribute("position").count}`)
