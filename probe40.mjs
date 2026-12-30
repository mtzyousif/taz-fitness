import { readFileSync } from "node:fs"
import * as THREE from "three"
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js"
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js"
const ROOT = new URL(".", import.meta.url).pathname
await MeshoptDecoder.ready
const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder)
const parse = (f) => new Promise((res, rej) => { const b = readFileSync(f.startsWith("/") ? f : ROOT + "public/anatomy/" + f); loader.parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength), "", res, rej) })
const wp = (m) => { const a = m.geometry.getAttribute("position"); const o = new Float32Array(a.count*3); const v = new THREE.Vector3()
  for (let i=0;i<a.count;i++){ v.fromBufferAttribute(a,i); if (m.isSkinnedMesh) m.applyBoneTransform(i,v); v.applyMatrix4(m.matrixWorld); o[i*3]=v.x;o[i*3+1]=v.y;o[i*3+2]=v.z } return o }
const idx = JSON.parse(readFileSync(ROOT + "lib/taz/anatomy-rig-index.json", "utf8"))
const fitted = (await parse("body.fitted.glb")).scene; fitted.updateMatrixWorld(true)
let fm=null; fitted.traverse(o=>{ if(!fm&&o.isMesh) fm=o })
const F = wp(fm); const n = F.length/3
const rig = (await parse(ROOT + "assets/anatomy/body.rig.glb")).scene; rig.updateMatrixWorld(true)
const muscle=[]
rig.traverse(o=>{ if(!o.isMesh) return; let p=o,layer=null; while(p&&!layer){layer=idx.nodes[p.name]??null;p=p.parent} if(!layer) return
  const P=wp(o); for(let i=0;i<P.length;i+=3) muscle.push([P[i],P[i+1],P[i+2],layer]) })
const CELL=0.01, grid=new Map()
for(const m of muscle){const k=`${Math.floor(m[0]/CELL)},${Math.floor(m[1]/CELL)},${Math.floor(m[2]/CELL)}`;let c=grid.get(k);if(!c)grid.set(k,c=[]);c.push(m)}
const nearest = (x,y,z,R=0.25) => { const r=Math.ceil(R/CELL),cx=Math.floor(x/CELL),cy=Math.floor(y/CELL),cz=Math.floor(z/CELL); let best=R*R,lay=0
  for(let dx=-r;dx<=r;dx++)for(let dy=-r;dy<=r;dy++)for(let dz=-r;dz<=r;dz++){const c=grid.get(`${cx+dx},${cy+dy},${cz+dz}`);if(!c)continue
    for(const m of c){const d=(m[0]-x)**2+(m[1]-y)**2+(m[2]-z)**2;if(d<best){best=d;lay=m[3]}}}
  return {d:Math.sqrt(best), layer:lay} }
// unlabelled at 50 mm, in the thigh/hip band
const unlabelled=[]
for(let i=0;i<n;i++){const y=F[i*3+1]; if(y<0.55||y>1.05) continue; const p=nearest(F[i*3],y,F[i*3+2],0.05); if(!p.layer) unlabelled.push(i)}
console.log("unlabelled thigh/hip vertices:", unlabelled.length)
const step = Math.max(1, Math.floor(unlabelled.length/20))
console.log("20 sampled unlabelled thigh/hip vertices, true distance to nearest muscle:")
for(let k=0;k<20 && k*step<unlabelled.length;k++){const i=unlabelled[k*step]; const p=nearest(F[i*3],F[i*3+1],F[i*3+2],0.25)
  console.log(`  y ${F[i*3+1].toFixed(2)} x ${F[i*3].toFixed(2)} z ${F[i*3+2].toFixed(2)} -> ${(p.d*1000).toFixed(0)} mm, ${p.layer||"none"}`)}
// twenty vertices that got a neck label: where are they?
const neck=[]
for(let i=0;i<n;i++){const p=nearest(F[i*3],F[i*3+1],F[i*3+2],0.05); if(p.layer==="neck") neck.push(i)}
console.log("neck-labelled vertices:", neck.length)
const s2=Math.max(1,Math.floor(neck.length/20))
console.log("20 sampled neck-labelled vertices, position and true distance:")
for(let k=0;k<20 && k*s2<neck.length;k++){const i=neck[k*s2]; const p=nearest(F[i*3],F[i*3+1],F[i*3+2],0.25)
  console.log(`  y ${F[i*3+1].toFixed(2)} x ${F[i*3].toFixed(2)} z ${F[i*3+2].toFixed(2)} -> ${(p.d*1000).toFixed(0)} mm, ${p.layer}`)}
