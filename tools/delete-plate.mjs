/**
 * Delete the arm's redundant inner wall where the torso already covers it.
 *
 * The precondition was measured: with the arm island's triangles gone, the torso underneath is
 * continuous and smooth (tools/probe-shoulder-facets.mjs). So faces of the arm that are never
 * visible from any camera the app uses can be removed without opening anything - they are a wall in
 * front of a wall.
 *
 * Strict by construction: a face is deleted only if, from every view direction the app's camera
 * presets use, a ray cast from just off the face hits other geometry before it leaves the body. Any
 * face that is visible from any of those directions is kept, however tempting.
 *
 * Vertices are NOT renumbered and NOT removed: only the index buffer changes, so the muscle mask,
 * the relief bake and the shorts all keep their vertex order.
 *
 *   node tools/delete-plate.mjs --in /downloads/body.skirt.glb --out /downloads/body.plate.glb
 */
import { readFileSync, writeFileSync } from "node:fs"
import * as THREE from "three"
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js"
import { GLTFExporter } from "three/examples/jsm/exporters/GLTFExporter.js"
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js"

if (typeof globalThis.FileReader === "undefined") {
  globalThis.FileReader = class {
    readAsArrayBuffer(blob) {
      blob.arrayBuffer().then((buffer) => { this.result = buffer; this.onloadend?.() })
    }
  }
}

const ROOT = "/workspace/taz/repo/"
const argv = process.argv.slice(2)
const arg = (name, fallback) => { const at = argv.indexOf(`--${name}`); return at < 0 ? fallback : argv[at + 1] }
const input = arg("in", "/downloads/body.skirt.glb")
const out = arg("out", "/downloads/body.plate.glb")
const weldY = Number(arg("weld-y", "1.245"))

const buf = readFileSync(input)
await MeshoptDecoder.ready
const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder)
const gltf = await new Promise((res, rej) => loader.parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength), "", res, rej))
const scene = gltf.scene
scene.updateMatrixWorld(true)
let skin = null
scene.traverse((o) => { if (!skin && o.isSkinnedMesh) skin = o })
const geo = skin.geometry
const position = geo.getAttribute("position")
const index = geo.getIndex()
const count = position.count

const par = new Int32Array(count); for (let i = 0; i < count; i++) par[i] = i
const find = (a) => { while (par[a] !== a) { par[a] = par[par[a]]; a = par[a] } return a }
const uni = (a, b) => { a = find(a); b = find(b); if (a !== b) par[b] = a }
for (let t = 0; t < index.count; t += 3) { const a = index.getX(t), b = index.getX(t + 1), c = index.getX(t + 2); uni(a, b); uni(a, c) }
const islandOf = new Int32Array(count); for (let v = 0; v < count; v++) islandOf[v] = find(v)
const islands = new Map(); for (let v = 0; v < count; v++) { const r = islandOf[v]; let l = islands.get(r); if (!l) islands.set(r, l = []); l.push(v) }
const armRoots = []
for (const [r, v] of islands) {
  if (v.length < 400) continue
  const xs = v.map((x) => position.getX(x))
  if (Math.min(...xs) < -0.2 || Math.max(...xs) > 0.2) armRoots.push(r)
}
const isArm = (r) => armRoots.includes(r)

// raycast against the whole body
const probe = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }))
probe.updateMatrixWorld(true)
const raycaster = new THREE.Raycaster()
raycaster.far = 2

// the directions the app looks from: the camera presets, plus a little margin either side
const VIEWS = [
  [0, 0, 1], [0.53, 0.1, 0.85], [-0.53, 0.1, 0.85], [0, 0, -1], [1, 0.1, 0], [-1, 0.1, 0],
  [0.53, -0.35, 0.85], [-0.53, -0.35, 0.85], [0.53, 0.45, 0.85], [-0.53, 0.45, 0.85],
].map((d) => new THREE.Vector3(...d).normalize())

const candidates = []
for (let t = 0; t < index.count; t += 3) {
  const a = index.getX(t), b = index.getX(t + 1), c = index.getX(t + 2)
  if (!isArm(islandOf[a])) continue
  const pa = new THREE.Vector3(position.getX(a), position.getY(a), position.getZ(a))
  const pb = new THREE.Vector3(position.getX(b), position.getY(b), position.getZ(b))
  const pc = new THREE.Vector3(position.getX(c), position.getY(c), position.getZ(c))
  const centroid = pa.clone().add(pb).add(pc).divideScalar(3)
  if (centroid.y > weldY) continue
  const normal = pb.clone().sub(pa).cross(pc.clone().sub(pa)).normalize()
  // inward = toward the midline; only the wall facing the torso is a candidate
  const inward = new THREE.Vector3(-Math.sign(centroid.x), 0, 0)
  if (normal.dot(inward) < 0.15) continue
  candidates.push({ t, centroid, normal })
}

let hiddenInAll = 0
const drop = []
for (const face of candidates) {
  let visibleFrom = null
  for (const view of VIEWS) {
    const origin = face.centroid.clone().addScaledVector(view, 0.0015)
    raycaster.set(origin, view)
    const hits = raycaster.intersectObject(probe, false)
    const blocked = hits.some((hit) => hit.distance > 0.0008)
    if (!blocked) { visibleFrom = view; break }
  }
  if (visibleFrom) continue
  hiddenInAll++
  drop.push(face.t)
}

const dropSet = new Set(drop)
const kept = []
for (let t = 0; t < index.count; t += 3) {
  if (dropSet.has(t)) continue
  kept.push(index.getX(t), index.getX(t + 1), index.getX(t + 2))
}
console.log(`arm faces below the weld facing the torso: ${candidates.length}`)
console.log(`deleted (hidden from every one of ${VIEWS.length} view directions): ${drop.length}`)
console.log(`kept of those candidates to avoid seeing through: ${candidates.length - drop.length} (${((candidates.length - drop.length) / Math.max(candidates.length, 1) * 100).toFixed(0)}%)`)
console.log(`triangles ${index.count / 3} -> ${kept.length / 3}; vertices unchanged at ${count}`)

geo.setIndex(new THREE.BufferAttribute(new Uint32Array(kept), 1))
const exporter = new GLTFExporter()
const result = await new Promise((res, rej) => { exporter.parse(scene, res, rej, { binary: true, onlyVisible: false, trs: false }) })
writeFileSync(out, Buffer.from(result instanceof ArrayBuffer ? result : result.buffer))
console.log(`wrote ${out}`)
