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
const dom = (v) => { let b=0,w=-1; for (let k=0;k<4;k++){const x=skinWeight.getComponent(v,k); if(x>w){w=x;b=skinIndex.getComponent(v,k)}} return bones[b] }
const P = (v) => [pos.getX(v), pos.getY(v), pos.getZ(v)]
// island labels
const par = new Int32Array(pos.count); for (let i=0;i<par.length;i++) par[i]=i
const find = (a)=>{while(par[a]!==a){par[a]=par[par[a]];a=par[a]}return a}
const uni=(a,b)=>{a=find(a);b=find(b);if(a!==b)par[b]=a}
for (let t=0;t<index.count;t+=3){const a=index.getX(t),b=index.getX(t+1),c=index.getX(t+2);uni(a,b);uni(a,c)}
const islandOf = new Int32Array(pos.count); for (let v=0;v<pos.count;v++) islandOf[v]=find(v)
// free edges + boundary loops per island
const edges = new Map()
for (let t=0;t<index.count;t+=3) for (let e=0;e<3;e++){const a=index.getX(t+e),b=index.getX(t+(e+1)%3);const k=a<b?`${a}_${b}`:`${b}_${a}`;edges.set(k,(edges.get(k)??0)+1)}
const freeByIsland = new Map()
for (const [k,n] of edges){ if(n!==1) continue; const [a,b]=k.split("_").map(Number); const r=islandOf[a]; let s=freeByIsland.get(r); if(!s) freeByIsland.set(r,s=new Set()); s.add(a); s.add(b) }
// position welding test
const cell=0.002, wg=new Map()
for (let v=0;v<pos.count;v++){const p=P(v);const k=`${Math.round(p[0]/cell)},${Math.round(p[1]/cell)},${Math.round(p[2]/cell)}`;let l=wg.get(k);if(!l)wg.set(k,l=[]);l.push(v)}
let welded=0, single=0
const wedge = new Map()
for (let t=0;t<index.count;t+=3) for (let e=0;e<3;e++){const a=index.getX(t+e),b=index.getX(t+(e+1)%3);const ka=`${Math.round(P(a)[0]/cell)},${Math.round(P(a)[1]/cell)},${Math.round(P(a)[2]/cell)}`;const kb=`${Math.round(P(b)[0]/cell)},${Math.round(P(b)[1]/cell)},${Math.round(P(b)[2]/cell)}`;const k=ka<kb?ka+"|"+kb:kb+"|"+ka;wedge.set(k,(wedge.get(k)??0)+1)}
for (const n of wedge.values()){ if(n===1) single++ }
console.log("position-welded edges:", wedge.size, "with one triangle:", single)
console.log("index-space free edges:", [...edges.values()].filter(n=>n===1).length)
// which islands own free edges, and the loop sizes
const islands = new Map()
for (let v=0;v<pos.count;v++){const r=islandOf[v];let l=islands.get(r);if(!l)islands.set(r,l=[]);l.push(v)}
const rows=[]
for (const [r,verts] of islands){ const fe=freeByIsland.get(r)??new Set(); rows.push({r,n:verts.length,fe:fe.size,verts,feSet:fe}) }
rows.sort((a,b)=>b.n-a.n)
for (const r of rows.slice(0,12)){
  const lo=[1e9,1e9,1e9],hi=[-1e9,-1e9,-1e9]
  for (const v of r.feSet){const p=P(v);for(let k=0;k<3;k++){if(p[k]<lo[k])lo[k]=p[k];if(p[k]>hi[k])hi[k]=p[k]}}
  console.log(`island n=${r.n} freeVerts=${r.fe} bbox fe x[${lo[0].toFixed(3)},${hi[0].toFixed(3)}] y[${lo[1].toFixed(3)},${hi[1].toFixed(3)}] z[${lo[2].toFixed(3)},${hi[2].toFixed(3)}]`)
}
// arm island detail: pick the one containing a known arm vertex (x<-0.2,y~1.1)
const armIsl = rows.find(r=>r.n===441 && r.verts.some(v=>pos.getX(v)<-0.2))
console.log("\nARM ISLAND (right): n=", armIsl.n, "free verts=", armIsl.fe)
// split free vertices into connected loops along free edges
const feAdj = new Map()
for (const [k,n] of edges){ if(n!==1) continue; const [a,b]=k.split("_").map(Number); if(!armIsl.feSet.has(a)) continue; if(!feAdj.has(a))feAdj.set(a,[]); if(!feAdj.has(b))feAdj.set(b,[]); feAdj.get(a).push(b); feAdj.get(b).push(a) }
const seen=new Set(); const loops=[]
for (const v of feAdj.keys()){ if(seen.has(v))continue; const stack=[v]; const loop=[]; seen.add(v); while(stack.length){const c=stack.pop();loop.push(c);for(const nb of feAdj.get(c)??[]){if(!seen.has(nb)){seen.add(nb);stack.push(nb)}}}; loops.push(loop) }
loops.sort((a,b)=>b.length-a.length)
for (const l of loops){ const lo=[1e9,1e9,1e9],hi=[-1e9,-1e9,-1e9]; for(const v of l){const p=P(v);for(let k=0;k<3;k++){if(p[k]<lo[k])lo[k]=p[k];if(p[k]>hi[k])hi[k]=p[k]}}
  const bc=new Map(); for(const v of l){const d=dom(v)?.name??"?";bc.set(d,(bc.get(d)??0)+1)}
  console.log(`  loop ${String(l.length).padStart(3)} v  x[${lo[0].toFixed(3)},${hi[0].toFixed(3)}] y[${lo[1].toFixed(3)},${hi[1].toFixed(3)}] z[${lo[2].toFixed(3)},${hi[2].toFixed(3)}] bones ${[...bc].sort((a,b)=>b[1]-a[1]).slice(0,3).map(([n,c])=>n+":"+c).join(" ")}`)
}
