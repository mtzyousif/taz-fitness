import { readFileSync } from "node:fs"
import * as THREE from "three"
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js"
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js"
const ROOT = new URL(".", import.meta.url).pathname
await MeshoptDecoder.ready
const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder)
const parse = (f) => new Promise((res, rej) => {
  const b = readFileSync(f.startsWith("/") ? f : ROOT + "public/anatomy/" + f)
  loader.parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength), "", res, rej)
})
const worldPositions = (mesh) => {
  const attr = mesh.geometry.getAttribute("position")
  const out = new Float32Array(attr.count * 3); const v = new THREE.Vector3()
  for (let i = 0; i < attr.count; i++) {
    v.fromBufferAttribute(attr, i)
    if (mesh.isSkinnedMesh) mesh.applyBoneTransform(i, v)
    v.applyMatrix4(mesh.matrixWorld)
    out[i*3]=v.x; out[i*3+1]=v.y; out[i*3+2]=v.z
  }
  return out
}
const fitted = (await parse("body.fitted.glb")).scene
const rig = (await parse(ROOT + "assets/anatomy/body.rig.glb")).scene
fitted.updateMatrixWorld(true); rig.updateMatrixWorld(true)
let fittedMesh = null; fitted.traverse(o => { if (!fittedMesh && o.isMesh) fittedMesh = o })
const F = worldPositions(fittedMesh); const nF = F.length / 3
const muscle = []
rig.traverse((o) => {
  if (!o.isMesh) return
  let p = o, layer = null
  while (p && !layer) { layer = JSON.parse(readFileSync(ROOT + "lib/taz/anatomy-rig-index.json", "utf8")).nodes[p.name] ?? null; p = p.parent }
  if (!layer) return
  const P = worldPositions(o)
  for (let i = 0; i < P.length; i += 3) muscle.push([P[i], P[i+1], P[i+2]])
})
console.log("fitted verts", nF, "muscle verts", muscle.length)

const CELL = 0.02, grid = new Map()
for (const m of muscle) {
  const k = `${Math.floor(m[0]/CELL)},${Math.floor(m[1]/CELL)},${Math.floor(m[2]/CELL)}`
  let c = grid.get(k); if (!c) grid.set(k, c = []); c.push(m)
}
const nearest = (x,y,z,radius) => {
  const r = Math.ceil(radius/CELL), cx=Math.floor(x/CELL), cy=Math.floor(y/CELL), cz=Math.floor(z/CELL)
  let best = radius*radius, d0 = -1
  for (let dx=-r;dx<=r;dx++) for (let dy=-r;dy<=r;dy++) for (let dz=-r;dz<=r;dz++) {
    const c = grid.get(`${cx+dx},${cy+dy},${cz+dz}`); if (!c) continue
    for (const m of c) { const d=(m[0]-x)**2+(m[1]-y)**2+(m[2]-z)**2; if (d<best){best=d;d0=Math.sqrt(d)} }
  }
  return d0
}
// local limb radius: in a 30 mm slice at that height on that side, distance from the slice centroid
const sliceRadius = (y, sideX, zMin, zMax) => {
  let n=0, cx=0, cy=0, cz=0; const pts=[]
  for (let i=0;i<nF;i++){ const x=F[i*3],yy=F[i*3+1],z=F[i*3+2]
    if (Math.abs(yy-y)>0.015) continue
    if (sideX!==0 && Math.sign(x)!==Math.sign(sideX)) continue
    if (Math.abs(x)<0.02 && sideX!==0) continue
    if (z<zMin||z>zMax) continue
    pts.push([x,yy,z]); cx+=x; cy+=yy; cz+=z; n++ }
  if (!n) return { radius: 0, n: 0 }
  cx/=n; cy/=n; cz/=n
  let maxD=0; for (const p of pts) maxD=Math.max(maxD, Math.hypot(p[0]-cx,p[1]-cy,p[2]-cz))
  return { radius: maxD, n }
}
const regions = [
  ["thigh",   0.62,  0.09, -0.2, 0.2],
  ["glute",   0.95,  0.09, -0.25, 0.0],
  ["chest",   1.28,  0.00, 0.02, 0.25],
  ["calf",    0.30,  0.09, -0.2, 0.2],
  ["upper arm",1.35, 0.24, -0.2, 0.2],
]
console.log("region        offset(mm)  limb radius(mm)  offset/radius")
for (const [name,y,sideX,zMin,zMax] of regions) {
  const s = sliceRadius(y, sideX, zMin, zMax)
  // offset: median over the slice's own points
  const ds=[]
  for (let i=0;i<nF;i++){ const x=F[i*3],yy=F[i*3+1],z=F[i*3+2]
    if (Math.abs(yy-y)>0.015) continue
    if (sideX!==0 && (Math.sign(x)!==Math.sign(sideX) || Math.abs(x)<0.02)) continue
    if (z<zMin||z>zMax) continue
    const d = nearest(x,yy,z,0.25); if (d>=0) ds.push(d) }
  ds.sort((a,b)=>a-b)
  const med = ds.length ? ds[Math.floor(ds.length/2)]*1000 : NaN
  console.log(`${name.padEnd(12)} ${med.toFixed(0).padStart(8)} ${(s.radius*1000).toFixed(0).padStart(14)} ${(med/(s.radius*1000)).toFixed(2).padStart(14)}   (${s.n} pts)`)
}
