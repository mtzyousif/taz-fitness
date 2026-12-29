import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import fs from 'fs';

const bodyPath=process.argv[2], outPath=process.argv[3];
const setsPath=process.argv[4]||'/workspace/handfit/seam_sets.json';
const sets=JSON.parse(fs.readFileSync(setsPath,'utf8'));
const loader=new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder);
const parse=buf=>new Promise((res,rej)=>loader.parse(buf,'',res,rej));
const readGLB=p=>{const b=fs.readFileSync(p); return b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength);};

const body=await parse(readGLB(bodyPath));
let skinned=null; body.scene.traverse(o=>{if(o.isSkinnedMesh&&!skinned) skinned=o;});
const skeleton=skinned.skeleton;
const boneByName={}; skeleton.bones.forEach((b,i)=>boneByName[b.name]=i);
const clipsDir='/workspace/taz-fitness/public/anatomy/clips/';
const clips=fs.readdirSync(clipsDir).filter(f=>f.endsWith('.glb')).sort();
const R={};
for(const side of ['l','r']){
  const bi=boneByName[sets[side].wrist];
  if(bi===undefined) throw new Error('bone missing '+sets[side].wrist);
  R[side]={idx:[...sets[side].rim,...sets[side].cap],bi,inv:skeleton.boneInverses[bi],
           ds:[],sum:0,mx:0,n:0};
}
const V=new THREE.Vector3(), A=new THREE.Vector3(), M=new THREE.Matrix4(), T=new THREE.Vector3();
for(const cf of clips){
  const g=await parse(readGLB(clipsDir+cf));
  const clip=g.animations[0];
  const mixer=new THREE.AnimationMixer(body.scene);
  mixer.clipAction(clip).play();
  const fps=30, nf=Math.max(2,Math.round(clip.duration*fps)+1);
  for(let f=0;f<nf;f++){
    mixer.setTime(f/fps);
    body.scene.updateMatrixWorld(true);
    for(const side of ['l','r']){
      const r=R[side];
      const wb=skeleton.bones[r.bi];
      M.multiplyMatrices(wb.matrixWorld, r.inv);
      for(const vi of r.idx){
        V.fromBufferAttribute(skinned.geometry.getAttribute('position'),vi);
        A.copy(V); skinned.applyBoneTransform(vi,A);
        T.copy(V).applyMatrix4(M);
        const d=A.distanceTo(T)*1000;
        r.ds.push(d); r.sum+=d; r.n++; if(d>r.mx) r.mx=d;
      }
    }
  }
  mixer.uncacheClip(clip);
}
const res={body:bodyPath,clips:clips.length,per_side:{}};
for(const side of ['l','r']){
  const r=R[side]; const a=Float64Array.from(r.ds).sort();
  const q=p=>a[Math.min(a.length-1,Math.floor(p*a.length))];
  res.per_side[side]={samples:r.n,mean:+(r.sum/r.n).toFixed(4),p50:+q(0.5).toFixed(3),
                      p95:+q(0.95).toFixed(3),max:+r.mx.toFixed(3)};
}
fs.writeFileSync(outPath,JSON.stringify(res,null,1));
console.log(JSON.stringify(res));
