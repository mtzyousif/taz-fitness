import { readFileSync } from "node:fs"
import * as THREE from "three"
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js"
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js"

const ROOT = "/workspace/taz/repo/"
const buf = readFileSync(ROOT + "public/anatomy/body.fitted.glb")
await MeshoptDecoder.ready
const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder)
const gltf = await new Promise((res, rej) => loader.parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength), "", res, rej))
let skin = null
gltf.scene.traverse((o) => { if (!skin && o.isSkinnedMesh) skin = o })
const geo = skin.geometry, pos = geo.getAttribute("position"), index = geo.getIndex()
const skinIndex = geo.getAttribute("skinIndex"), skinWeight = geo.getAttribute("skinWeight")
const bones = skin.skeleton.bones
console.log("mesh name:", skin.name, "parent:", skin.parent?.name)
console.log("attributes:", Object.keys(geo.attributes).join(","))
console.log("vertices", pos.count, "index count", index.count, "triangles", index.count/3)
console.log("bones", bones.length)
const dom = (v) => { let b=0,w=-1; for (let k=0;k<4;k++){const x=skinWeight.getComponent(v,k); if(x>w){w=x;b=skinIndex.getComponent(v,k)}} return bones[b] }
// union-find over index space
const parent = new Int32Array(pos.count); for (let i=0;i<parent.length;i++) parent[i]=i
const find = (a) => { while (parent[a]!==a) { parent[a]=parent[parent[a]]; a=parent[a] } return a }
const uni = (a,b) => { a=find(a); b=find(b); if(a!==b) parent[b]=a }
for (let t=0;t<index.count;t+=3){ const a=index.getX(t),b=index.getX(t+1),c=index.getX(t+2); uni(a,b); uni(a,c) }
const islands = new Map()
for (let v=0; v<pos.count; v++){ const r=find(v); let l=islands.get(r); if(!l) islands.set(r,l=[]); l.push(v) }
console.log("islands:", islands.size)
// free edges in index space
const edges = new Map()
for (let t=0;t<index.count;t+=3) for (let e=0;e<3;e++){ const a=index.getX(t+e), b=index.getX(t+(e+1)%3); const k=a<b?`${a}_${b}`:`${b}_${a}`; edges.set(k,(edges.get(k)??0)+1) }
const freeEdgeCount = [...edges.values()].filter(n=>n===1).length
console.log("edges", edges.size, "free edges (index space)", freeEdgeCount)
// islands sorted by size, with bbox + dominant bones
const rows=[]
for (const [root, verts] of islands) {
  const lo=[1e9,1e9,1e9], hi=[-1e9,-1e9,-1e9]
  const bc = new Map()
  for (const v of verts){ for(let k=0;k<3;k++){const x=pos.getComponent(v,k); if(x<lo[k])lo[k]=x; if(x>hi[k])hi[k]=x}
    const d=dom(v)?.name ?? "?"; bc.set(d,(bc.get(d)??0)+1) }
  const top=[...bc].sort((a,b)=>b[1]-a[1]).slice(0,4).map(([n,c])=>`${n}:${c}`).join(" ")
  rows.push({root, n:verts.length, lo, hi, top})
}
rows.sort((a,b)=>b.n-a.n)
for (const r of rows) console.log(`island ${String(r.n).padStart(5)} v  x[${r.lo[0].toFixed(3)},${r.hi[0].toFixed(3)}] y[${r.lo[1].toFixed(3)},${r.hi[1].toFixed(3)}] z[${r.lo[2].toFixed(3)},${r.hi[2].toFixed(3)}]  ${r.top}`)
