import { readFileSync } from "node:fs"
import * as THREE from "three"
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js"
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js"
const buf = readFileSync("public/anatomy/body.fitted.glb")
await MeshoptDecoder.ready
const l = new GLTFLoader(); l.setMeshoptDecoder(MeshoptDecoder)
const g = await new Promise((r,j)=>l.parse(buf.buffer.slice(buf.byteOffset,buf.byteOffset+buf.byteLength),"",r,j))
let sk=null; g.scene.traverse(o=>{if(!sk&&o.isSkinnedMesh)sk=o})
sk.skeleton.bones.forEach((b,i)=>{ if(/arm|shoulder|clav|humer|elbow|forearm|radius|ulna|hand/i.test(b.name)) console.log(i, b.name, b.parent?.name, b.getWorldPosition(new THREE.Vector3()).toArray().map(v=>v.toFixed(3)).join(',')) })
