import { readFileSync } from "node:fs"
import * as THREE from "three"
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js"
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js"
const buf = readFileSync("/workspace/cand/public/anatomy/body.rig.glb")
await MeshoptDecoder.ready
const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder)
const gltf = await new Promise((res, rej) => loader.parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength), "", res, rej))
const found = []
gltf.scene.traverse((o) => {
  const k = o.userData?.kind ?? o.userData?.extras?.kind
  if (k === "garment" || k === "skin") found.push({ name: o.name, kind: k, type: o.type, verts: o.geometry?.getAttribute?.("position")?.count ?? null, tris: o.geometry?.getIndex?.()?.count ? o.geometry.getIndex().count/3 : null })
  if (o.isMesh && /short|garment|cloth/i.test(o.name)) found.push({ name: o.name, kind: k ?? "none", type: o.type, verts: o.geometry.getAttribute("position").count, tris: o.geometry.getIndex()?.count/3 ?? null })
})
console.log(JSON.stringify(found, null, 1).slice(0, 1200))
