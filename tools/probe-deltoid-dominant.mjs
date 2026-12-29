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
const counts=new Map()
for(let v=0;v<pos.count;v++){const x=pos.getX(v),y=pos.getY(v),z=pos.getZ(v)
 if(y>1.15&&y<1.45&&Math.abs(x)>0.08){const n=dom(v).name; counts.set(n,(counts.get(n)??0)+1)}}
console.log([...counts].sort((a,b)=>b[1]-a[1]).slice(0,10).map(([n,c])=>`${n} ${c}`).join('\n'))
console.log('getObjectByName(LeftArm) =', !!sk.getObjectByName("LeftArm"), ' skeleton has:', bones.some(b=>b.name==="LeftArm"))
