import { readFileSync } from "node:fs"
import * as THREE from "three"
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js"
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js"
const ROOT = new URL(".", import.meta.url).pathname
await MeshoptDecoder.ready
const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder)
const parse = (f) => new Promise((res, rej) => { const b = readFileSync(f.startsWith("/") ? f : ROOT + "public/anatomy/" + f); loader.parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength), "", res, rej) })
const worldPositions = (mesh) => {
  const attr = mesh.geometry.getAttribute("position"); const out = new Float32Array(attr.count * 3); const v = new THREE.Vector3()
  for (let i = 0; i < attr.count; i++) { v.fromBufferAttribute(attr, i); if (mesh.isSkinnedMesh) mesh.applyBoneTransform(i, v); v.applyMatrix4(mesh.matrixWorld); out[i*3]=v.x; out[i*3+1]=v.y; out[i*3+2]=v.z }
  return out
}
const idx = JSON.parse(readFileSync(ROOT + "lib/taz/anatomy-rig-index.json", "utf8"))
const fitted = (await parse("body.fitted.glb")).scene; fitted.updateMatrixWorld(true)
let fm = null; fitted.traverse(o => { if (!fm && o.isMesh) fm = o })
const F = worldPositions(fm); const n = F.length / 3
const rig = (await parse(ROOT + "assets/anatomy/body.rig.glb")).scene; rig.updateMatrixWorld(true)
const muscle = []
rig.traverse((o) => {
  if (!o.isMesh) return
  let p = o, layer = null
  while (p && !layer) { layer = idx.nodes[p.name] ?? null; p = p.parent }
  if (!layer) return
  const P = worldPositions(o); for (let i = 0; i < P.length; i += 3) muscle.push([P[i], P[i+1], P[i+2]])
})
const CELL = 0.01, grid = new Map()
for (const m of muscle) { const k = `${Math.floor(m[0]/CELL)},${Math.floor(m[1]/CELL)},${Math.floor(m[2]/CELL)}`; let c = grid.get(k); if (!c) grid.set(k, c=[]); c.push(m) }
const R = 0.05, rings = Math.ceil(R/CELL)
const labelled = (x,y,z) => {
  const cx=Math.floor(x/CELL),cy=Math.floor(y/CELL),cz=Math.floor(z/CELL); let best=R*R
  for (let dx=-rings;dx<=rings;dx++) for (let dy=-rings;dy<=rings;dy++) for (let dz=-rings;dz<=rings;dz++) {
    const c = grid.get(`${cx+dx},${cy+dy},${cz+dz}`); if (!c) continue
    for (const m of c) { const d=(m[0]-x)**2+(m[1]-y)**2+(m[2]-z)**2; if (d<best) return true }
  }
  return false
}
const regions = [
  ["thigh front", 0.55, 0.95, 0.0, 1],
  ["thigh back",  0.55, 0.95, -1, 0.0],
  ["glute",       0.88, 1.05, -1, 0.0],
  ["chest",       1.15, 1.42, 0.0, 1],
  ["upper back",  1.15, 1.42, -1, 0.0],
  ["calf",        0.15, 0.50, -1, 1],
]
console.log("region         covered/total  %")
for (const [name, y0, y1, z0, z1] of regions) {
  let cov = 0, tot = 0
  for (let i = 0; i < n; i++) {
    const y = F[i*3+1], z = F[i*3+2], x = F[i*3]
    if (y < y0 || y > y1) continue
    if (z < z0 || z > z1) continue
    if (Math.abs(x) > 0.22) continue   // exclude the arms and hands, which hang beside the thighs
    tot++
    if (labelled(F[i*3], y, z)) cov++
  }
  console.log(`${name.padEnd(14)} ${String(cov).padStart(6)}/${String(tot).padEnd(6)} ${tot ? (100*cov/tot).toFixed(0).padStart(3) : "  0"}%`)
}
