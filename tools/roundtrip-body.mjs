/**
 * Round-trip body.fitted.glb through three's loader and GLTFExporter, unchanged, to prove that a
 * regenerated body renders identically before any vertex is moved.
 *
 *   node tools/roundtrip-body.mjs /downloads/body.roundtrip.glb
 */
import { readFileSync, writeFileSync } from "node:fs"
import * as THREE from "three"
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js"
import { GLTFExporter } from "three/examples/jsm/exporters/GLTFExporter.js"
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js"

const ROOT = "/workspace/taz/repo/"
const out = process.argv[2] ?? "/downloads/body.roundtrip.glb"

// three's binary exporter reads its Blob through FileReader, which Node does not have.
if (typeof globalThis.FileReader === "undefined") {
  globalThis.FileReader = class {
    readAsArrayBuffer(blob) {
      blob.arrayBuffer().then((buffer) => { this.result = buffer; this.onloadend?.() })
    }
  }
}
const buf = readFileSync(ROOT + "public/anatomy/body.fitted.glb")
await MeshoptDecoder.ready
const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder)
const gltf = await new Promise((res, rej) => loader.parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength), "", res, rej))
const scene = gltf.scene
scene.updateMatrixWorld(true)

let mesh = null
scene.traverse((o) => { if (!mesh && o.isSkinnedMesh) mesh = o })
console.log(`loaded: ${mesh.geometry.getAttribute("position").count} vertices, ${mesh.geometry.getIndex().count / 3} triangles, ${mesh.skeleton.bones.length} bones`)
console.log(`scene children: ${scene.children.map((c) => c.name + ":" + c.type).join(", ")}`)

const exporter = new GLTFExporter()
const result = await new Promise((resolve, reject) => {
  exporter.parse(scene, resolve, reject, { binary: true, onlyVisible: false, trs: false })
})
const bytes = Buffer.from(result instanceof ArrayBuffer ? result : result.buffer)
writeFileSync(out, bytes)
console.log(`wrote ${out} (${bytes.length} bytes)`)
