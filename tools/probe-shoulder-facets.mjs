/**
 * Two questions about the shoulder plate, answered without interpretation:
 *
 *   1. Which side does it belong to? Writes a body with the arm island's triangles DELETED (not
 *      moved), so whatever is still in the armpit when it renders is torso.
 *   2. Is it a flat facet? Reports the triangles in the deltoid region - count, area, the dihedral
 *      between neighbours - and writes an SVG wireframe of them, projected through a given camera,
 *      to be laid over a render at the same frame.
 *
 *   node tools/probe-shoulder-facets.mjs --side right \
 *        --glb /downloads/body.noarm.glb \
 *        --cam "1.9354,0.8668,3.0384,0.0017,0.8668,-0.0459" --width 1170 --height 1242 \
 *        --svg /downloads/wire.svg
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
const side = arg("side", "right")
const outGlb = arg("glb", "/downloads/body.noarm.glb")
const cam = arg("cam", "1.9354,0.8668,3.0384,0.0017,0.8668,-0.0459").split(",").map(Number)
const W = Number(arg("width", "1170")), H = Number(arg("height", "1242"))
const svgOut = arg("svg", "/downloads/wire.svg")
const yLo = Number(arg("y-low", "1.10")), yHi = Number(arg("y-high", "1.36"))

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
const index = geo.getIndex()
const count = position.count
const P = (v) => [position.getX(v), position.getY(v), position.getZ(v)]

const par = new Int32Array(count); for (let i = 0; i < count; i++) par[i] = i
const find = (a) => { while (par[a] !== a) { par[a] = par[par[a]]; a = par[a] } return a }
const uni = (a, b) => { a = find(a); b = find(b); if (a !== b) par[b] = a }
for (let t = 0; t < index.count; t += 3) { const a = index.getX(t), b = index.getX(t + 1), c = index.getX(t + 2); uni(a, b); uni(a, c) }
const islandOf = new Int32Array(count); for (let v = 0; v < count; v++) islandOf[v] = find(v)
const islands = new Map(); for (let v = 0; v < count; v++) { const r = islandOf[v]; let l = islands.get(r); if (!l) islands.set(r, l = []); l.push(v) }
const sign = side === "right" ? -1 : 1
let armRoot = null
for (const [r, v] of islands) if (v.length === 441 && v.some((x) => position.getX(x) * sign > 0.2)) armRoot = r

/* ---- 1. delete the arm island's triangles ---- */
const kept = []
let dropped = 0
for (let t = 0; t < index.count; t += 3) {
  const a = index.getX(t), b = index.getX(t + 1), c = index.getX(t + 2)
  if (islandOf[a] === armRoot) { dropped++; continue }
  kept.push(a, b, c)
}
console.log(`arm island triangles deleted: ${dropped}; triangles kept: ${kept.length / 3}`)
geo.setIndex(kept)
const exporter = new GLTFExporter()
const result = await new Promise((res, rej) => { exporter.parse(scene, res, rej, { binary: true, onlyVisible: false, trs: false }) })
writeFileSync(outGlb, Buffer.from(result instanceof ArrayBuffer ? result : result.buffer))
console.log(`wrote ${outGlb}`)

/* ---- 2. the deltoid's own triangles ---- */
const tri = []
for (let t = 0; t < index.count; t += 3) {
  const a = index.getX(t), b = index.getX(t + 1), c = index.getX(t + 2)
  if (islandOf[a] !== armRoot) continue
  const ys = [position.getY(a), position.getY(b), position.getY(c)]
  const yc = (ys[0] + ys[1] + ys[2]) / 3
  if (yc < yLo || yc > yHi) continue
  const pa = P(a), pb = P(b), pc = P(c)
  const ab = [pb[0] - pa[0], pb[1] - pa[1], pb[2] - pa[2]]
  const ac = [pc[0] - pa[0], pc[1] - pa[1], pc[2] - pa[2]]
  const n = [ab[1] * ac[2] - ab[2] * ac[1], ab[2] * ac[0] - ab[0] * ac[2], ab[0] * ac[1] - ab[1] * ac[0]]
  const area = 0.5 * Math.hypot(n[0], n[1], n[2])
  const len = Math.hypot(n[0], n[1], n[2]) || 1
  tri.push({ t, a, b, c, yc, area, normal: [n[0] / len, n[1] / len, n[2] / len] })
}
tri.sort((x, y) => y.area - x.area)
const areas = tri.map((x) => x.area).sort((x, y) => x - y)
console.log(`deltoid region y ${yLo}..${yHi}: ${tri.length} triangles`)
console.log(`area mm2 - median ${(areas[areas.length >> 1] * 1e6).toFixed(1)}, p90 ${(areas[Math.floor(areas.length * 0.9)] * 1e6).toFixed(1)}, max ${(areas[areas.length - 1] * 1e6).toFixed(1)}`)
console.log(`largest six: ${tri.slice(0, 6).map((x) => (x.area * 1e6).toFixed(1)).join(", ")} mm2`)
// how many distinct planes does the deltoid's outer surface really have
const flat = tri.filter((x) => x.normal[0] * sign < 0) // faces pointing away from the midline
console.log(`outward-facing triangles in the region: ${flat.length}`)
// pairwise: how many of them share a plane within half a degree
let coplanar = 0
for (let i = 0; i < flat.length; i++) for (let j = i + 1; j < flat.length; j++) {
  const d = flat[i].normal[0] * flat[j].normal[0] + flat[i].normal[1] * flat[j].normal[1] + flat[i].normal[2] * flat[j].normal[2]
  if (d > Math.cos(0.5 * Math.PI / 180)) coplanar++
}
console.log(`coplanar outward pairs (within 0.5 deg): ${coplanar}`)

/* ---- 3. wireframe of the deltoid triangles through the given camera ---- */
const camPos = cam.slice(0, 3), camTarget = cam.slice(3, 6)
const fov = 32
const forward = norm([camTarget[0] - camPos[0], camTarget[1] - camPos[1], camTarget[2] - camPos[2]])
const right = norm(cross(forward, [0, 1, 0]))
const up = cross(right, forward)
const aspect = W / H
const th = Math.tan((fov * Math.PI) / 360)
const project = (p) => {
  const d = [p[0] - camPos[0], p[1] - camPos[1], p[2] - camPos[2]]
  const z = dot(d, forward)
  if (z <= 0.01) return null
  const x = dot(d, right) / (z * th * aspect)
  const y = dot(d, up) / (z * th)
  return [(x * 0.5 + 0.5) * W, (0.5 - y * 0.5) * H]
}
function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]] }
function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2] }
function norm(a) { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l] }

const lines = []
for (const t of tri) {
  const A = project(P(t.a)), B = project(P(t.b)), C = project(P(t.c))
  if (!A || !B || !C) continue
  const stroke = t.area > 60e-6 ? "#ff3b30" : "#39d353"
  lines.push(`<polygon points="${A.map((v) => v.toFixed(1)).join(",")} ${B.map((v) => v.toFixed(1)).join(",")} ${C.map((v) => v.toFixed(1)).join(",")}" fill="none" stroke="${stroke}" stroke-width="1.6"/>`)
}
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">
${lines.join("\n")}
<text x="14" y="26" fill="#ffffff" font-family="monospace" font-size="20">arm island triangles in y ${yLo}..${yHi}, ${tri.length} of them. red = bigger than 60 mm2. camera ${cam.join(",")}</text>
</svg>`
writeFileSync(svgOut, svg)
console.log(`wrote ${svgOut} (${lines.length} triangles projected)`)
