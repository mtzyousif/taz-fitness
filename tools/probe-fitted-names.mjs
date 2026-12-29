import { readFileSync } from "node:fs"
import * as THREE from "three"
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js"
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js"
const buf = readFileSync("/workspace/cand/public/anatomy/body.fitted.glb")
await MeshoptDecoder.ready
const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder)
const gltf = await new Promise((res, rej) => loader.parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength), "", res, rej))
const out = []
gltf.scene.traverse((o) => { if (/hand|finger|thumb/i.test(o.name)) out.push(`${o.type}|${o.name}`) })
console.log('matches', out.length)
console.log(out.filter((n) => /_R|Right|right/.test(n)).slice(0, 20).join("\n"))
console.log('all names sample', out.slice(0, 10).join("\n"))
