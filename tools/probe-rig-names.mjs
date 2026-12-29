import { readFileSync } from "node:fs"
import * as THREE from "three"
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js"
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js"
const ROOT = "/workspace/cand/"
const buf = readFileSync(ROOT + "public/anatomy/body.rig.glb")
await MeshoptDecoder.ready
const loader = new GLTFLoader()
loader.setMeshoptDecoder(MeshoptDecoder)
const gltf = await new Promise((res, rej) => loader.parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength), "", res, rej))
const kinds = {}
const names = []
gltf.scene.traverse((o) => {
  const k = o.userData?.kind ?? o.userData?.extras?.kind ?? "none"
  kinds[k] = (kinds[k] ?? 0) + 1
  if (/hand|finger|thumb|index|middle|ring|little|pinky|phalanx|metacarpal|wrist/i.test(o.name)) names.push(`${k}:${o.name}`)
})
console.log("kinds", JSON.stringify(kinds))
console.log("hand-ish nodes", names.length)
console.log(names.slice(0, 40).join("\n"))
console.log("clips", gltf.animations.map((a) => `${a.name} ${a.duration.toFixed(2)}s`).join(" | "))
const props = []
gltf.scene.traverse((o) => { if (/bar|bell|dumbbell|weight|plate/i.test(o.name)) props.push(`${o.type}:${o.name}`) })
console.log("prop-ish", props.slice(0, 20).join(" | "))
