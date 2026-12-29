/**
 * Move one island far away, so a render answers "is that surface the arm island?" by making it
 * disappear. A diagnostic, never a fix.
 *
 *   node tools/translate-island.mjs --side right --offset 0.6,0,0 --out /downloads/body.noarm.glb
 */
import { readFileSync, writeFileSync } from "node:fs"
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js"
import { GLTFExporter } from "three/examples/jsm/exporters/GLTFExporter.js"
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js"

if (typeof globalThis.FileReader === "undefined") {
  globalThis.FileReader = class {
    readAsArrayBuffer(blob) {
      blob.arrayBuffer().then((buffer) => { this.result = buffer; this.onloadend?.() })
    }
  }
}

const ROOT = "/workspace/taz/repo/"
const argv = process.argv.slice(2)
const arg = (name, fallback) => { const at = argv.indexOf(`--${name}`); return at < 0 ? fallback : argv[at + 1] }
const side = arg("side", "right")
const offset = (arg("offset", "0.6,0,0")).split(",").map(Number)
const out = arg("out", "/downloads/body.noarm.glb")

const buf = readFileSync(ROOT + "public/anatomy/body.fitted.glb")
await MeshoptDecoder.ready
const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder)
const gltf = await new Promise((res, rej) => loader.parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength), "", res, rej))
const scene = gltf.scene
scene.updateMatrixWorld(true)
let skin = null
scene.traverse((o) => { if (!skin && o.isSkinnedMesh) skin = o })
const geo = skin.geometry
const position = geo.getAttribute("position")
const index = geo.getIndex()
const count = position.count

const par = new Int32Array(count); for (let i = 0; i < count; i++) par[i] = i
const find = (a) => { while (par[a] !== a) { par[a] = par[par[a]]; a = par[a] } return a }
const uni = (a, b) => { a = find(a); b = find(b); if (a !== b) par[b] = a }
for (let t = 0; t < index.count; t += 3) { const a = index.getX(t), b = index.getX(t + 1), c = index.getX(t + 2); uni(a, b); uni(a, c) }
const islandOf = new Int32Array(count); for (let v = 0; v < count; v++) islandOf[v] = find(v)
const islands = new Map(); for (let v = 0; v < count; v++) { const r = islandOf[v]; let l = islands.get(r); if (!l) islands.set(r, l = []); l.push(v) }
const sign = side === "right" ? -1 : 1
let root = null
for (const [r, v] of islands) if (v.length === 441 && v.some((x) => position.getX(x) * sign > 0.2)) root = r
const verts = islands.get(root)
for (const v of verts) position.setXYZ(v, position.getX(v) + offset[0], position.getY(v) + offset[1], position.getZ(v) + offset[2])
position.needsUpdate = true
console.log(`moved island ${root} (${verts.length} vertices) by ${offset.join(",")}`)

const exporter = new GLTFExporter()
const result = await new Promise((resolve, reject) => {
  exporter.parse(scene, resolve, reject, { binary: true, onlyVisible: false, trs: false })
})
const bytes = Buffer.from(result instanceof ArrayBuffer ? result : result.buffer)
writeFileSync(out, bytes)
console.log(`wrote ${out} (${bytes.length} bytes)`)
