import { readFileSync } from "node:fs"
import * as THREE from "three"
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js"
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js"
const buf = readFileSync("/workspace/cand/public/anatomy/body.fitted.glb")
await MeshoptDecoder.ready
const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder)
const gltf = await new Promise((res, rej) => loader.parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength), "", res, rej))
const names = new Set()
gltf.scene.traverse((o) => { if (/phalanx of hand|metacarpal of hand|of hand-1st/i.test(o.name)) names.add(`${o.type}|${o.name}`) })
const arr = [...names].sort()
console.log('count', arr.length)
console.log(arr.filter((n) => /\.[rR]\b|_R\b|right/i.test(n)).slice(0, 30).join("\n"))
