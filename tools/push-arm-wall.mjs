/**
 * Push the upper arm's inner wall into the torso, so the armpit void has nowhere to be seen from.
 *
 * The body is a kitbash of closed parts: the arm is a closed capsule welded to the torso along the
 * top of the shoulder only, and below that weld its inner wall hangs with a void between it and the
 * chest (tools/probe-shoulder-slice.mjs shows the two outlines at y 1.22 and one outline at y 1.28).
 * Nothing is cut and nothing is added here. Vertices move, and moving them back is the undo.
 *
 * Only the part of the inner wall BELOW the weld moves: the deltoid cap above it is what the muscle
 * map reads, and it is not touched.
 *
 *   node tools/push-arm-wall.mjs --out /downloads/body.push.glb --margin 0.008 --reach 0.055 \
 *        --y-low 0.98 --y-high 1.235
 */
import { readFileSync, writeFileSync } from "node:fs"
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
const out = arg("out", "/downloads/body.push.glb")
const margin = Number(arg("margin", "0.008"))
const reach = Number(arg("reach", "0.055"))
const yLow = Number(arg("y-low", "0.98"))
const yHigh = Number(arg("y-high", "1.235"))
const fadeIn = Number(arg("fade-in", "0.035"))
const fadeOut = Number(arg("fade-out", "0.06"))
const sides = arg("sides", "both")
const axis = arg("axis", "nearest")
const skipNormalTest = argv.includes("--no-normal-test")
const report = arg("report", "")

const buf = readFileSync(ROOT + "public/anatomy/body.fitted.glb")
await MeshoptDecoder.ready
const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder)
const gltf = await new Promise((res, rej) => loader.parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength), "", res, rej))
const scene = gltf.scene
scene.updateMatrixWorld(true)
let skin = null
scene.traverse((o) => { if (!skin && o.isSkinnedMesh) skin = o })
const geo = skin.geometry
const position = geo.getAttribute("position")
const normal = geo.getAttribute("normal")
const index = geo.getIndex()
const count = position.count
const P = (v) => [position.getX(v), position.getY(v), position.getZ(v)]

// islands
const par = new Int32Array(count); for (let i = 0; i < count; i++) par[i] = i
const find = (a) => { while (par[a] !== a) { par[a] = par[par[a]]; a = par[a] } return a }
const uni = (a, b) => { a = find(a); b = find(b); if (a !== b) par[b] = a }
for (let t = 0; t < index.count; t += 3) { const a = index.getX(t), b = index.getX(t + 1), c = index.getX(t + 2); uni(a, b); uni(a, c) }
const islandOf = new Int32Array(count); for (let v = 0; v < count; v++) islandOf[v] = find(v)
const islands = new Map(); for (let v = 0; v < count; v++) { const r = islandOf[v]; let l = islands.get(r); if (!l) islands.set(r, l = []); l.push(v) }

const armRoots = []
for (const [r, v] of islands) {
  if (v.length !== 441) continue
  const minX = Math.min(...v.map((x) => position.getX(x)))
  const maxX = Math.max(...v.map((x) => position.getX(x)))
  if (minX < -0.2 && sides !== "left") armRoots.push({ root: r, sign: -1 })
  if (maxX > 0.2 && sides !== "right") armRoots.push({ root: r, sign: 1 })
}

// nearest non-arm vertex, over a grid
const CELL = 0.02
const grid = new Map()
const key = (x, y, z) => `${Math.floor(x / CELL)},${Math.floor(y / CELL)},${Math.floor(z / CELL)}`
for (let v = 0; v < count; v++) {
  if (armRoots.some((a) => islandOf[v] === a.root)) continue
  const k = key(position.getX(v), position.getY(v), position.getZ(v))
  let cell = grid.get(k); if (!cell) grid.set(k, cell = []); cell.push(v)
}
const nearestOther = (x, y, z) => {
  const cx = Math.floor(x / CELL), cy = Math.floor(y / CELL), cz = Math.floor(z / CELL)
  let best = Infinity, bi = -1
  for (let r = 0; r <= 8; r++) {
    for (let dx = -r; dx <= r; dx++) for (let dy = -r; dy <= r; dy++) for (let dz = -r; dz <= r; dz++) {
      if (Math.max(Math.abs(dx), Math.abs(dy), Math.abs(dz)) !== r) continue
      const cell = grid.get(`${cx + dx},${cy + dy},${cz + dz}`)
      if (!cell) continue
      for (const v of cell) {
        const d = (position.getX(v) - x) ** 2 + (position.getY(v) - y) ** 2 + (position.getZ(v) - z) ** 2
        if (d < best) { best = d; bi = v }
      }
    }
    if (best !== Infinity && Math.sqrt(best) <= r * CELL) break
  }
  return { d: Math.sqrt(best), v: bi }
}

const smooth = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t))
const moved = []
for (const { root, sign } of armRoots) {
  for (const v of islands.get(root)) {
    const [x, y, z] = P(v)
    if (y > yHigh || y < yLow) continue
    const { d, v: target } = nearestOther(x, y, z)
    if (!Number.isFinite(d) || d > reach) continue
    // only the wall that faces the torso: the vertex normal must point at it
    const ux = position.getX(target) - x, uy = position.getY(target) - y, uz = position.getZ(target) - z
    const len = Math.hypot(ux, uy, uz) || 1
    // --axis x pushes straight at the midline instead of at the nearest torso vertex, which for a
    // vertex high in the armpit is up and inward and leaves it where it was
    const toward = axis === "x" ? [sign * 1, 0, 0] : [ux / len, uy / len, uz / len]
    const dot = normal.getX(v) * toward[0] + normal.getY(v) * toward[1] + normal.getZ(v) * toward[2]
    if (dot <= 0 && !skipNormalTest) continue
    // fade in below the weld, out toward the elbow, so the deltoid cap and the forearm stay put
    const w = smooth((yHigh - y) / fadeIn) * smooth((y - yLow) / fadeOut)
    if (w <= 0) continue
    const push = (d + margin) * w
    const nx = x + toward[0] * push
    const ny = y + toward[1] * push
    const nz = z + toward[2] * push
    moved.push({ v, from: [x, y, z], to: [nx, ny, nz], push, d, side: sign })
    position.setXYZ(v, nx, ny, nz)
  }
}
position.needsUpdate = true

const bySide = new Map()
for (const m of moved) { const k = m.side < 0 ? "right" : "left"; bySide.set(k, (bySide.get(k) ?? 0) + 1) }
const pushes = moved.map((m) => m.push).sort((a, b) => a - b)
console.log(`moved ${moved.length} vertices (${[...bySide].map(([k, n]) => `${k} ${n}`).join(", ")}), margin ${(margin * 1000).toFixed(0)} mm, reach ${(reach * 1000).toFixed(0)} mm`)
if (pushes.length) console.log(`push mm - p10 ${(pushes[Math.floor(pushes.length * 0.1)] * 1000).toFixed(1)} p50 ${(pushes[pushes.length >> 1] * 1000).toFixed(1)} p90 ${(pushes[Math.floor(pushes.length * 0.9)] * 1000).toFixed(1)} max ${(pushes[pushes.length - 1] * 1000).toFixed(1)}`)
console.log(`vertex count unchanged: ${count} -> ${position.count}`)

if (report) {
  const rows = moved.map((m) => `${m.side < 0 ? "R" : "L"} ${m.v} y=${m.from[1].toFixed(3)} x=${m.from[0].toFixed(3)} d=${(m.d * 1000).toFixed(1)}mm push=${(m.push * 1000).toFixed(1)}mm`)
  writeFileSync(report, rows.join("\n") + "\n")
}

const exporter = new GLTFExporter()
const result = await new Promise((resolve, reject) => {
  exporter.parse(scene, resolve, reject, { binary: true, onlyVisible: false, trs: false })
})
const bytes = Buffer.from(result instanceof ArrayBuffer ? result : result.buffer)
writeFileSync(out, bytes)
console.log(`wrote ${out} (${bytes.length} bytes)`)
