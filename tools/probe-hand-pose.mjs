#!/usr/bin/env node
/**
 * Where does each squat clip put the hands?
 *
 * A back squat carries the bar on the traps and the hands grip it at that height. A clip whose
 * hands sit at ear height with the fingers splayed was never authored for a bar, and no prop
 * placement can fix that - so this reports, per clip, the hand height relative to the shoulder
 * joint and how far the index finger is curled.
 *
 *   node tools/probe-hand-pose.mjs
 */
import { readFileSync } from "node:fs"
import * as THREE from "three"
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js"
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js"

const ROOT = new URL("..", import.meta.url).pathname
await MeshoptDecoder.ready
const loader = new GLTFLoader()
loader.setMeshoptDecoder(MeshoptDecoder)
const parse = (buf, path) => new Promise((res, rej) => loader.parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength), path, res, rej))

const rig = await parse(readFileSync(ROOT + "public/anatomy/body.rig.glb"), ROOT + "public/anatomy/")
const scene = rig.scene

const clips = ["back-squat", "goblet-squat", "bodyweight-squat", "split-squat"]
const deg = (r) => (r * 180) / Math.PI

for (const slug of clips) {
  const file = readFileSync(ROOT + `public/anatomy/clips/${slug}.glb`)
  const gltf = await parse(file, ROOT + "public/anatomy/clips/")
  const clip = gltf.animations[0]
  if (!clip) { console.log(slug, "no animation"); continue }
  const mixer = new THREE.AnimationMixer(scene)
  const action = mixer.clipAction(clip)
  action.play()
  const rows = []
  for (const frac of [0.2, 0.45, 0.7]) {
    mixer.setTime(clip.duration * frac)
    scene.updateMatrixWorld(true)
    const p = (n) => { const o = scene.getObjectByName(n); return o ? o.getWorldPosition(new THREE.Vector3()) : null }
    const lh = p("LeftHand"), rh = p("RightHand"), ls = p("LeftShoulder"), rs = p("RightShoulder")
    const meta = p("Metacarpal_bone-2nd_fingerl"), prox = p("Proximal_phalanx_of_hand-2nd_fingerl"), mid = p("Middle_phalanx_of_hand-2nd_fingerl"), dist = p("Distal_phalanx_of_hand-2nd_fingerl")
    let curl = NaN
    if (meta && prox && dist) {
      // straight finger: metacarpal->proximal and proximal->distal point the same way (~0 deg).
      // a curled finger folds back on itself (~90 deg and up).
      const a = new THREE.Vector3().subVectors(prox, meta).normalize()
      const b = new THREE.Vector3().subVectors(dist, prox).normalize()
      curl = deg(a.angleTo(b))
      if (mid) {
        const c = new THREE.Vector3().subVectors(mid, prox).normalize()
        const d = new THREE.Vector3().subVectors(dist, mid).normalize()
        curl = (curl + deg(c.angleTo(d))) / 2
      }
    }
    if (!lh || !ls) { rows.push(`t=${frac} missing joints`); continue }
    rows.push(
      `t=${frac.toFixed(2)}  hand-shoulder Y ${(lh.y - ls.y >= 0 ? "+" : "") + ((lh.y - ls.y) * 1000).toFixed(0)}mm` +
      `  hand-shoulder dist ${(lh.distanceTo(ls) * 1000).toFixed(0)}mm` +
      `  shoulder Y ${(ls.y * 1000).toFixed(0)}mm  hand Y ${(lh.y * 1000).toFixed(0)}mm` +
      `  index curl ${curl.toFixed(0)}deg`,
    )
  }
  console.log(`\n== ${slug}  (${clip.duration.toFixed(2)}s)`)
  for (const r of rows) console.log("   " + r)
  mixer.uncacheClip(clip)
}
