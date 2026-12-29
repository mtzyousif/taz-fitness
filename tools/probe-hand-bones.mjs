import { readFileSync } from "node:fs"
import * as THREE from "three"
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js"
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js"
const buf = readFileSync("/workspace/cand/public/anatomy/body.rig.glb")
await MeshoptDecoder.ready
const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder)
const gltf = await new Promise((res, rej) => loader.parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength), "", res, rej))
const bones = []
gltf.scene.traverse((o) => { if (o.isBone && /finger|thumb|hand|wrist/i.test(o.name) && !/foot|toe/i.test(o.name)) bones.push(o.name) })
console.log("hand bones", bones.length)
console.log(bones.filter((n) => /_R$|right/i.test(n)).slice(0, 30).join("\n"))
