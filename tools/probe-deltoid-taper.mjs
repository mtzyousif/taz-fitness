import { readFileSync } from "node:fs"
import * as THREE from "three"
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js"
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js"
const buf = readFileSync("public/anatomy/body.fitted.glb")
await MeshoptDecoder.ready
const l = new GLTFLoader(); l.setMeshoptDecoder(MeshoptDecoder)
const g = await new Promise((r,j)=>l.parse(buf.buffer.slice(buf.byteOffset,buf.byteOffset+buf.byteLength),"",r,j))
let sk=null; g.scene.traverse(o=>{if(!sk&&o.isSkinnedMesh)sk=o})
sk.updateMatrixWorld(true)
const geo=sk.geometry, pos=geo.getAttribute("position"), si=geo.getAttribute("skinIndex"), sw=geo.getAttribute("skinWeight")
const bones=sk.skeleton.bones
const dom=v=>{let b=0,w=-1;for(let k=0;k<4;k++){const x=sw.getComponent(v,k);if(x>w){w=x;b=si.getComponent(v,k)}}return bones[b]}
const axes=[]
for(const n of ["LeftArm","RightArm"]){const bo=bones.find(b=>b.name===n); if(!bo)continue; const ch=bo.children.find(c=>/ForeArm|Radius|Ulna/i.test(c.name)); if(!ch)continue
 const s=sk.worldToLocal(bo.getWorldPosition(new THREE.Vector3())); const e=sk.worldToLocal(ch.getWorldPosition(new THREE.Vector3()))
 const dir=e.clone().sub(s); const len=dir.length(); axes.push({s,dir:dir.normalize(),len})}
const names=new Set(["LeftArm","RightArm"]); const p=new THREE.Vector3(), r=new THREE.Vector3()
let moved=0, maxD=0; const perSide={L:0,R:0}
for(let v=0;v<pos.count;v++){const bo=dom(v); if(!bo||!names.has(bo.name))continue
 p.fromBufferAttribute(pos,v); let bt=Infinity, ax=null
 for(const a of axes){const t=p.clone().sub(a.s).dot(a.dir)/a.len; if(t<bt){bt=t;ax=a}}
 if(!ax)continue; const taper=Math.max(0,Math.min(1,1-bt/0.5)); if(taper<=0)continue
 r.copy(p).sub(ax.s); r.addScaledVector(ax.dir,-r.dot(ax.dir)); if(r.lengthSq()<1e-8)continue
 const d=0.003*taper; moved++; maxD=Math.max(maxD,d)
 if(bo.name==="LeftArm")perSide.L++; else perSide.R++}
console.log(`taper moves ${moved} vertices (L ${perSide.L} / R ${perSide.R}); max displacement ${(maxD*1000).toFixed(2)} mm at the shoulder joint`)
