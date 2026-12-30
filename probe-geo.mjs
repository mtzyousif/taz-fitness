// Three numbers about where the bar sits in the hand: the palm anchor along the hand, the wrist
// roll's effect on the shaft's line, and what the thumb does.
import { readFileSync, writeFileSync } from "node:fs"
import * as THREE from "three"
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js"
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js"
const ROOT = process.argv[2]
const src = readFileSync(ROOT + "/lib/taz/grip-pose.js", "utf8")
  .replace('import POSES from "./grip-poses.json"', `const POSES = ${readFileSync(ROOT + "/lib/taz/grip-poses.json", "utf8")}`)
const mod = ROOT + "/.probe-geo-mod.mjs"; writeFileSync(mod, src)
const { applyGripPose } = await import(mod + "?v=" + Date.now())
const POSES = JSON.parse(readFileSync(ROOT + "/lib/taz/grip-poses.json", "utf8"))
await MeshoptDecoder.ready
const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder)
const buf = readFileSync(ROOT + "/public/anatomy/body.fitted.glb")
const load = async () => { const g = await new Promise((r, j) => loader.parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength), "", r, j)); g.scene.updateMatrixWorld(true); return g.scene }
const ORD = { "2": "2nd", "3": "3rd", "4": "4th", "5": "5th" }
const san = (n) => n.replace(/ /g, "_").replace(/\./g, "")
const nm = (k, d, s) => d === "1" ? (k === "proximal" ? (s === "l" ? "LeftThumb" : "RightThumb") : san(`${k === "middle" ? "Proximal" : "Distal"} phalanx of hand-1st finger.${s}`))
  : san(`${k === "proximal" ? "Proximal" : k === "middle" ? "Middle" : "Distal"} phalanx of hand-${ORD[d]} finger.${s}`)
const get = (sc, k, d, s) => sc.getObjectByName(nm(k, d, s)) || (d === "3" && k === "proximal" ? sc.getObjectByName(s === "l" ? "LeftFingerBase" : "RightFingerBase") : null)
const head = (b) => new THREE.Vector3().setFromMatrixPosition(b.matrixWorld)
const deg = (r) => (r * 180) / Math.PI
function palm(sc, s) {
  const w = head(sc.getObjectByName(s === "l" ? "LeftHand" : "RightHand"))
  const i = head(get(sc, "proximal", "2", s)), p = head(get(sc, "proximal", "5", s))
  const n = new THREE.Vector3().crossVectors(i.clone().sub(w), p.clone().sub(w)).normalize()
  let cue = 0
  for (const d of ["2", "3", "4", "5"]) { const b = head(get(sc, "proximal", d, s)), t = head(get(sc, "distal", d, s)); const al = b.clone().sub(w).normalize(); const off = t.clone().sub(b); cue += off.sub(al.multiplyScalar(off.dot(al))).dot(n) }
  cue += head(get(sc, "distal", "1", s)).sub(w).dot(n)
  return cue < 0 ? n.negate() : n
}
for (const slug of ["barbell-row", "romanian-deadlift"]) {
  const sc = await load()
  const rest = {}
  for (const s of ["l", "r"]) for (const d of ["1", "2", "3", "4", "5"]) { const b = get(sc, "distal", d, s); if (b) rest[s + d] = head(b) }
  const ok = applyGripPose(sc, slug, true, null); sc.updateMatrixWorld(true)
  const P = {}
  for (const s of ["l", "r"]) {
    const w = head(sc.getObjectByName(s === "l" ? "LeftHand" : "RightHand"))
    const kn = head(get(sc, "proximal", "2", s)), pk = head(get(sc, "proximal", "5", s))
    const n = palm(sc, s), u = kn.clone().sub(w).normalize(), knuckleLen = kn.clone().sub(w).length()
    // where the four fingertip pads sit, along the hand and off the palm plane
    const along = [], off = []
    for (const d of ["2", "3", "4", "5"]) { const b = get(sc, "distal", d, s), t = head(b); const v = t.clone().sub(w); along.push(v.dot(u)); off.push(v.dot(n)) }
    const padAlong = along.reduce((a, b) => a + b, 0) / 4, padOff = off.reduce((a, b) => a + b, 0) / 4
    const anchor = w.clone().addScaledVector(u, 0.055)
    P[s] = { w, kn, pk, n, u, knuckleLen, padAlong, padOff, anchor }
    const th = head(get(sc, "distal", "1", s)), thRest = rest[s + "1"]
    const thv = th.clone().sub(w)
    console.log(`${slug} ${s}: wrist-to-index-knuckle ${(knuckleLen * 1000).toFixed(1)}mm | fingertips sit at ${(padAlong * 1000).toFixed(1)}mm along the hand, ${(padOff * 1000).toFixed(1)}mm off the palm plane | anchor is 55.0mm (${((padAlong - 0.055) * 1000).toFixed(1)}mm short of the fingertips)`)
    console.log(`   thumb tip: ${(thv.dot(u) * 1000).toFixed(1)}mm along, ${(thv.dot(n) * 1000).toFixed(1)}mm off the palm plane; moved ${(th.clone().sub(thRest).dot(n) * 1000).toFixed(1)}mm toward the palm`)
  }
  const bar = P.r.anchor.clone().sub(P.l.anchor).normalize()
  for (const s of ["l", "r"]) {
    const kl = P[s].pk.clone().sub(P[s].kn).normalize()
    console.log(`   ${slug} ${s}: bar axis vs knuckle line ${deg(bar.angleTo(kl)).toFixed(1)}deg | bar axis vs palm normal ${deg(bar.angleTo(P[s].n)).toFixed(1)}deg`)
  }
  console.log(`   ${slug}: applyGripPose=${ok}, wrist override=${JSON.stringify(POSES.wrist[slug] ?? null)}`)
}
