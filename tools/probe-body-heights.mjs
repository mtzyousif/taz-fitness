// The old body's own measurements, in the same space the garment's waist and hem are written in:
// the mesh's local coordinates (metres), which is what buildShorts reads.
import { readFileSync } from "node:fs"
import * as THREE from "three"
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js"
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js"
const buf = readFileSync("/workspace/cand/public/anatomy/body.fitted.glb")
await MeshoptDecoder.ready
const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder)
const gltf = await new Promise((res, rej) => loader.parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength), "", res, rej))
const scene = gltf.scene
scene.updateMatrixWorld(true)
let skin = null
scene.traverse((o) => { if (!skin && o.isSkinnedMesh) skin = o })
const g = skin.geometry
g.computeBoundingBox()
const bb = g.boundingBox
console.log(`mesh local box: y ${bb.min.y.toFixed(3)} .. ${bb.max.y.toFixed(3)}  height ${(bb.max.y - bb.min.y).toFixed(3)} m`)
console.log(`mesh world matrix scale: ${skin.getWorldScale(new THREE.Vector3()).toArray().map((v)=>v.toFixed(3)).join(",")}  position ${skin.getWorldPosition(new THREE.Vector3()).toArray().map((v)=>v.toFixed(3)).join(",")}`)
const want = ["Hips", "LeftUpLeg", "RightUpLeg", "LeftLeg", "RightLeg", "LeftFoot", "RightFoot", "Spine", "Spine1", "Spine2", "Neck", "Head", "Patellal", "Patellar", "Tibial"]
const seen = new Map()
scene.traverse((o) => {
  if (!o.isBone) return
  if (!want.some((w) => o.name === w || o.name.startsWith(w))) return
  const p = o.getWorldPosition(new THREE.Vector3())
  seen.set(o.name, p.y)
})
const rows = [...seen.entries()].sort((a, b) => b[1] - a[1])
for (const [n, y] of rows) console.log(`${n.padEnd(14)} y ${y.toFixed(3)}`)
// every bone, min/max, so the head top and the foot are not missed
let lowest = null, highest = null
scene.traverse((o) => {
  if (!o.isBone) return
  const y = o.getWorldPosition(new THREE.Vector3()).y
  if (!lowest || y < lowest.y) lowest = { name: o.name, y }
  if (!highest || y > highest.y) highest = { name: o.name, y }
})
console.log(`lowest bone ${lowest.name} y ${lowest.y.toFixed(3)}; highest bone ${highest.name} y ${highest.y.toFixed(3)}`)
