import { readFileSync } from "node:fs"
import * as THREE from "three"
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js"
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js"
const buf = readFileSync("/workspace/cand/public/anatomy/body.fitted.glb")
await MeshoptDecoder.ready
const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder)
const gltf = await new Promise((res, rej) => loader.parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength), "", res, rej))
gltf.scene.updateMatrixWorld(true)
const get = (n) => gltf.scene.getObjectByName(n)
const deg = (r) => (r * 180 / Math.PI).toFixed(1)
for (const part of ["Hand", "FingerBase", "Thumb"]) {
  const l = get("Left" + part), r = get("Right" + part)
  if (!l || !r) { console.log(part, "missing", !!l, !!r); continue }
  const lp = l.getWorldPosition(new THREE.Vector3()), rp = r.getWorldPosition(new THREE.Vector3())
  const lq = l.getWorldQuaternion(new THREE.Quaternion()), rq = r.getWorldQuaternion(new THREE.Quaternion())
  const mirrored = rp.clone().setX(-rp.x)
  const gap = lp.distanceTo(mirrored) * 1000
  // mirrored quaternion: (x, -y, -z, w) is the mirror of (x, y, z, w) across x=0
  const mq = new THREE.Quaternion(rq.x, -rq.y, -rq.z, rq.w)
  const angle = 2 * Math.acos(Math.min(1, Math.abs(lq.dot(mq)))) 
  console.log(`${part}: L ${lp.toArray().map((v) => v.toFixed(3)).join(",")}  R ${rp.toArray().map((v) => v.toFixed(3)).join(",")}`)
  console.log(`   mirrored position gap ${gap.toFixed(1)} mm, mirrored rotation gap ${deg(angle)} deg`)
  const ls = new THREE.Vector3(), rs = new THREE.Vector3()
  l.getWorldScale(ls); r.getWorldScale(rs)
  console.log(`   scale L ${ls.toArray().map((v) => v.toFixed(3)).join(",")}  R ${rs.toArray().map((v) => v.toFixed(3)).join(",")}`)
}
