// What the shorts actually are: run the viewer's own selection over body.fitted.glb and report the
// mesh it would build - counts, skeleton, and which bones its weights reference.
import { readFileSync } from "node:fs"
import * as THREE from "three"
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js"
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js"

const buf = readFileSync("/workspace/cand/public/anatomy/body.fitted.glb")
await MeshoptDecoder.ready
const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder)
const gltf = await new Promise((res, rej) => loader.parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength), "", res, rej))
const scene = gltf.scene
scene.updateMatrixWorld(true)
let skin = null
scene.traverse((o) => { if (!skin && o.isSkinnedMesh) skin = o })
if (!skin) { console.log("no skinned mesh"); process.exit(0) }

const g = skin.geometry
const position = g.getAttribute("position"), normal = g.getAttribute("normal"), index = g.getIndex()
const skinIndex = g.getAttribute("skinIndex"), skinWeight = g.getAttribute("skinWeight")
const waist = 1.02, hem = 0.55
const triCount = index.count / 3
const tri = new Int32Array(triCount * 3)
for (let t = 0; t < triCount; t++) { tri[t*3]=index.getX(t*3); tri[t*3+1]=index.getX(t*3+1); tri[t*3+2]=index.getX(t*3+2) }
const armJoint = new Set()
skin.skeleton.bones.forEach((b, i) => { if (/hand|finger|phalanx|metacarpal|carpal|radius|ulna|humerus|clavicle|thumb/i.test(b.name)) armJoint.add(i) })
const dominantJoint = (v) => { let best = 0, bw = -1; for (let k = 0; k < 4; k++) { const w = skinWeight.getComponent(v, k); if (w > bw) { bw = w; best = skinIndex.getComponent(v, k) } } return best }
const on = new Uint8Array(triCount)
for (let t = 0; t < triCount; t++) {
  const a = tri[t*3], b = tri[t*3+1], c = tri[t*3+2]
  const cy = (position.getY(a)+position.getY(b)+position.getY(c))/3
  if (cy < hem || cy > waist) continue
  if (armJoint.has(dominantJoint(a)) || armJoint.has(dominantJoint(b)) || armJoint.has(dominantJoint(c))) continue
  on[t] = 1
}
const edgeMap = new Map()
const key = (a,b) => (a<b ? a*1000003+b : b*1000003+a)
for (let t = 0; t < triCount; t++) for (let e = 0; e < 3; e++) { const k = key(tri[t*3+e], tri[t*3+(e+1)%3]); const l = edgeMap.get(k); if (l) l.push(t); else edgeMap.set(k,[t]) }
const neighbours = (t) => { const out=[]; for (let e=0;e<3;e++){ const l=edgeMap.get(key(tri[t*3+e],tri[t*3+(e+1)%3])); if (l) for (const n of l) if (n!==t) out.push(n) } return out }
for (let pass = 0; pass < 3; pass++) {
  const add = []
  for (let t = 0; t < triCount; t++) {
    if (on[t]) continue
    const cy = (position.getY(tri[t*3])+position.getY(tri[t*3+1])+position.getY(tri[t*3+2]))/3
    if (cy < hem-0.05 || cy > waist+0.03) continue
    if (armJoint.has(dominantJoint(tri[t*3]))||armJoint.has(dominantJoint(tri[t*3+1]))||armJoint.has(dominantJoint(tri[t*3+2]))) continue
    let shared = 0; for (const n of neighbours(t)) if (on[n]) shared++
    if (shared >= 2) add.push(t)
  }
  if (!add.length) break
  for (const t of add) on[t] = 1
}
let keptTris = 0
const verts = new Set()
for (let t = 0; t < triCount; t++) { if (!on[t]) continue; keptTris++; verts.add(tri[t*3]); verts.add(tri[t*3+1]); verts.add(tri[t*3+2]) }
let boundaryEdges = 0
for (const [, list] of edgeMap) { if (list.filter((t)=>on[t]).length === 1 && list.length === 2) boundaryEdges++ }
const bonesUsed = new Map()
for (const v of verts) for (let k = 0; k < 4; k++) { const w = skinWeight.getComponent(v,k); if (w <= 0) continue; const b = skin.skeleton.bones[skinIndex.getComponent(v,k)]; const n = b ? b.name : `?${skinIndex.getComponent(v,k)}`; bonesUsed.set(n, (bonesUsed.get(n) ?? 0) + 1) }
console.log(`body: ${position.count} vertices, ${triCount} triangles, skeleton bones ${skin.skeleton.bones.length}`)
console.log(`shorts selection: ${keptTris} triangles kept, ${verts.size} distinct body vertices used`)
console.log(`shorts mesh as built: ${verts.size} main vertices + ${boundaryEdges} hem-ring pairs (2 per boundary edge) = ${verts.size + boundaryEdges*2} vertices, ${keptTris*3 + boundaryEdges*6} triangle indices = ${keptTris + boundaryEdges*2} triangles`)
console.log(`boundary edges (the hem and the waist): ${boundaryEdges}`)
const names = [...bonesUsed.entries()].sort((a,b)=>b[1]-a[1])
console.log(`bones its weights reference: ${names.length}`)
console.log(names.map(([n,c])=>`${n} (${c})`).join(", "))
