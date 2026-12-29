import {readFileSync,writeFileSync,readdirSync} from 'node:fs';
import * as THREE from 'three';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/examples/jsm/libs/meshopt_decoder.module.js';
await MeshoptDecoder.ready;
const dir='/workspace/taz-fitness/public/anatomy/clips/';
const keep=/.*/;
const out={};
for(const f of readdirSync(dir).filter(f=>f.endsWith('.glb'))){
  const b=readFileSync(dir+f);
  const loader=new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder);
  const g=await new Promise((res,rej)=>loader.parse(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),'',res,rej));
  const clip=g.animations[0];
  const tr={};
  for(const t of clip.tracks){
    const name=t.name.split('.')[0];
    if(!keep.test(name)) continue;
    if(!t.name.endsWith('.quaternion')) continue;
    tr[name]={times:Array.from(t.times).map(x=>+x.toFixed(5)),values:Array.from(t.values).map(x=>+x.toFixed(6))};
  }
  out[f.replace('.glb','')]={duration:+clip.duration.toFixed(4),tracks:tr};
}
writeFileSync('/workspace/work/clips.json',JSON.stringify(out));
console.log('clips',Object.keys(out).length);
