import { readFileSync } from "node:fs"
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js"
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js"
const ROOT = "/workspace/taz/repo/"
const buf = readFileSync(ROOT + "public/anatomy/body.fitted.glb")
await MeshoptDecoder.ready
const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder)
const gltf = await new Promise((res, rej) => loader.parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength), "", res, rej))
let skin = null
gltf.scene.traverse((o) => { if (!skin && o.isSkinnedMesh) skin = o })
const pos = skin.geometry.getAttribute("position")
const bin = readFileSync(ROOT + "public/anatomy/shell-muscles.bin")
const layers = JSON.parse(readFileSync(ROOT + "public/anatomy/shell-layers.json", "utf8")).layers
const topId = (v) => { let id = 0, w = -1; for (let k = 0; k < 3; k++) { const ww = bin[v * 6 + 3 + k]; if (ww > w) { w = ww; id = bin[v * 6 + k] } } return w === 0 ? 0 : id }
const onArm = (v) => Math.abs(pos.getX(v)) >= 0.15 && pos.getY(v) >= 0.95 && pos.getY(v) <= 1.34
let total = 0, unlayered = 0
const hist = new Map()
const counts = new Map()
for (let v = 0; v < pos.count; v++) {
  if (!onArm(v)) continue
  total++
  const id = topId(v)
  counts.set(id, (counts.get(id) ?? 0) + 1)
  if (id === 0) { unlayered++; const k = Math.abs(pos.getX(v)).toFixed(2); hist.set(k, (hist.get(k) ?? 0) + 1) }
}
console.log(`arm region vertices: ${total}, unlayered: ${unlayered} (${(100 * unlayered / total).toFixed(1)}%)`)
console.log("unlayered by |x|:", [...hist].sort().map(([k, n]) => `${k}:${n}`).join(" "))
console.log("arm layers:", [...counts].sort((a, b) => b[1] - a[1]).map(([id, n]) => `${id ? layers[id - 1] : "NONE"} ${n}`).join(", "))
