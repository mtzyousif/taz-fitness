/**
 * Cut the shoulder with a horizontal plane and draw the outlines, one colour per island, so the
 * question "is the arm sheet a second layer standing off the torso?" is answered by a picture of the
 * geometry rather than by a distance statistic.
 *
 *   node tools/probe-shoulder-slice.mjs 1.28 right
 *   -> /downloads/slice-y1.28-right.svg  (x horizontal, z vertical, millimetres, equal aspect)
 */
import { readFileSync, writeFileSync } from "node:fs"
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js"
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js"

const ROOT = "/workspace/taz/repo/"
const Y = Number(process.argv[2] ?? "1.28")
const SIDE = process.argv[3] ?? "right"
const sign = SIDE === "right" ? -1 : 1

const buf = readFileSync(ROOT + "public/anatomy/body.fitted.glb")
await MeshoptDecoder.ready
const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder)
const gltf = await new Promise((res, rej) => loader.parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength), "", res, rej))
let skin = null
gltf.scene.traverse((o) => { if (!skin && o.isSkinnedMesh) skin = o })
const geo = skin.geometry, pos = geo.getAttribute("position"), index = geo.getIndex()
const P = (v) => [pos.getX(v), pos.getY(v), pos.getZ(v)]

const par = new Int32Array(pos.count); for (let i = 0; i < par.length; i++) par[i] = i
const find = (a) => { while (par[a] !== a) { par[a] = par[par[a]]; a = par[a] } return a }
const uni = (a, b) => { a = find(a); b = find(b); if (a !== b) par[b] = a }
for (let t = 0; t < index.count; t += 3) { const a = index.getX(t), b = index.getX(t + 1), c = index.getX(t + 2); uni(a, b); uni(a, c) }
const islandOf = new Int32Array(pos.count); for (let v = 0; v < pos.count; v++) islandOf[v] = find(v)
const islands = new Map(); for (let v = 0; v < pos.count; v++) { const r = islandOf[v]; let l = islands.get(r); if (!l) islands.set(r, l = []); l.push(v) }
const islName = new Map(); let ii = 0
for (const [r, v] of [...islands].sort((a, b) => b[1].length - a[1].length)) islName.set(r, "I" + (ii++) + "(" + v.length + ")")
let armRoot = null
for (const [r, v] of islands) if (v.length === 441 && v.some((x) => pos.getX(x) * sign > 0.2)) armRoot = r
// an explicit point highlights whichever island owns the nearest vertex to it, so the same probe
// can be pointed at the elbow, the hip, the knee or the neck
const point = process.argv[4] ? process.argv[4].split(",").map(Number) : null
if (point) {
  let best = Infinity, bestIsland = null
  for (let v = 0; v < pos.count; v++) {
    const d = (pos.getX(v) - point[0]) ** 2 + (pos.getY(v) - point[1]) ** 2 + (pos.getZ(v) - point[2]) ** 2
    if (d < best) { best = d; bestIsland = islandOf[v] }
  }
  armRoot = bestIsland
  console.log(`highlighting the island nearest ${point.join(",")}: ${islName.get(armRoot)}`)
}

const segments = []
for (let t = 0; t < index.count; t += 3) {
  const tri = [index.getX(t), index.getX(t + 1), index.getX(t + 2)]
  const pts = tri.map(P)
  const ys = pts.map((p) => p[1])
  if ((ys[0] - Y) * (ys[1] - Y) < 0 || (ys[1] - Y) * (ys[2] - Y) < 0 || (ys[2] - Y) * (ys[0] - Y) < 0) {
    const hits = []
    for (let e = 0; e < 3; e++) {
      const a = pts[e], b = pts[(e + 1) % 3]
      if ((a[1] - Y) * (b[1] - Y) < 0) {
        const f = (Y - a[1]) / (b[1] - a[1])
        hits.push([a[0] + (b[0] - a[0]) * f, a[2] + (b[2] - a[2]) * f])
      }
    }
    if (hits.length === 2) {
      const island = islName.get(islandOf[tri[0]])
      segments.push({ a: hits[0], b: hits[1], island, arm: islandOf[tri[0]] === armRoot })
    }
  }
}

const SCALE = 2200 // px per metre
const all = segments.flatMap((s) => [s.a, s.b])
const minX = Math.min(...all.map((p) => p[0])), maxX = Math.max(...all.map((p) => p[0]))
const minZ = Math.min(...all.map((p) => p[1])), maxZ = Math.max(...all.map((p) => p[1]))
const W = Math.ceil((maxX - minX) * SCALE) + 80
const H = Math.ceil((maxZ - minZ) * SCALE) + 80
const tx = (x) => (x - minX) * SCALE + 40
const ty = (z) => H - ((z - minZ) * SCALE + 40)

const paths = []
for (const s of segments) {
  paths.push(`<line x1="${tx(s.a[0]).toFixed(1)}" y1="${ty(s.a[1]).toFixed(1)}" x2="${tx(s.b[0]).toFixed(1)}" y2="${ty(s.b[1]).toFixed(1)}" stroke="${s.arm ? "#ff6b35" : "#7fb2ff"}" stroke-width="2"/>`)
}
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">
<rect width="${W}" height="${H}" fill="#101014"/>
<text x="12" y="24" fill="#ffffff" font-family="monospace" font-size="14">horizontal cut at y = ${Y.toFixed(3)} m, ${SIDE} shoulder, looking down. x right, z up. orange = arm island, blue = every other island. ${segments.length} segments</text>
${paths.join("\n")}
</svg>`
const out = `/downloads/slice-y${Y.toFixed(2)}-${SIDE}.svg`
writeFileSync(out, svg)
const armSegs = segments.filter((s) => s.arm).length
console.log(`${segments.length} segments (${armSegs} arm, ${segments.length - armSegs} other) -> ${out}`)
console.log(`x range ${minX.toFixed(3)}..${maxX.toFixed(3)}  z range ${minZ.toFixed(3)}..${maxZ.toFixed(3)}`)
