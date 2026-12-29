/**
 * Is the shoulder plate a crease (sharp angle, no standoff) or a fin (a sheet standing off the
 * torso)? Three measurements along the seam, both shoulders:
 *
 *   1. the crease angle, per seam edge: the angle between the arm-side face and the torso-side face
 *      across that edge, where 180 degrees is a flat continuation and 0 is a fold back on itself;
 *   2. the standoff profile: walking inward along the arm sheet ring by ring, how far each ring sits
 *      from the nearest torso-side vertex;
 *   3. whether the arm sheet doubles back: whether the inward rings return toward the seam plane
 *      from behind, which would make the plate a fold rather than an edge.
 *
 *   node tools/probe-fin-or-crease.mjs
 */
import { readFileSync } from "node:fs"
import * as THREE from "three"
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js"
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js"

const ROOT = "/workspace/taz/repo/"
const buf = readFileSync(ROOT + "public/anatomy/body.fitted.glb")
await MeshoptDecoder.ready
const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder)
const gltf = await new Promise((res, rej) => loader.parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength), "", res, rej))
let skin = null
gltf.scene.traverse((o) => { if (!skin && o.isSkinnedMesh) skin = o })
const geo = skin.geometry, pos = geo.getAttribute("position"), index = geo.getIndex()
const P = (v) => new THREE.Vector3(pos.getX(v), pos.getY(v), pos.getZ(v))

const par = new Int32Array(pos.count); for (let i = 0; i < par.length; i++) par[i] = i
const find = (a) => { while (par[a] !== a) { par[a] = par[par[a]]; a = par[a] } return a }
const uni = (a, b) => { a = find(a); b = find(b); if (a !== b) par[b] = a }
for (let t = 0; t < index.count; t += 3) { const a = index.getX(t), b = index.getX(t + 1), c = index.getX(t + 2); uni(a, b); uni(a, c) }
const islandOf = new Int32Array(pos.count); for (let v = 0; v < pos.count; v++) islandOf[v] = find(v)
const islands = new Map(); for (let v = 0; v < pos.count; v++) { const r = islandOf[v]; let l = islands.get(r); if (!l) islands.set(r, l = []); l.push(v) }

// every edge, with the triangles on each side (by index)
const edgeTris = new Map()
for (let t = 0; t < index.count; t += 3) {
  const tri = [index.getX(t), index.getX(t + 1), index.getX(t + 2)]
  for (let e = 0; e < 3; e++) {
    const a = tri[e], b = tri[(e + 1) % 3]
    const k = a < b ? a + "_" + b : b + "_" + a
    let list = edgeTris.get(k); if (!list) edgeTris.set(k, list = [])
    list.push(t / 3)
  }
}
const triNormal = (t) => {
  const a = P(index.getX(t * 3)), b = P(index.getX(t * 3 + 1)), c = P(index.getX(t * 3 + 2))
  return b.clone().sub(a).cross(c.clone().sub(a)).normalize()
}

for (const side of ["right", "left"]) {
  const sign = side === "right" ? -1 : 1
  let armRoot = null
  for (const [r, v] of islands) if (v.length === 441 && v.some((x) => pos.getX(x) * sign > 0.2)) armRoot = r
  const armVerts = new Set(islands.get(armRoot))
  // the torso-side vertices: every vertex of the islands the seam actually meets, plus the chest patch
  const partners = new Set()
  const seam = new Map() // vertex -> { other island, partner vertex }
  for (const [k, tris] of edgeTris) {
    if (tris.length !== 1) continue
    const [a, b] = k.split("_").map(Number)
    if (islandOf[a] !== armRoot) continue
    const twinEdge = (() => {
      for (const [k2, t2] of edgeTris) {
        if (t2.length !== 1) continue
        const [c, d] = k2.split("_").map(Number)
        if (islandOf[c] === armRoot) continue
        if ((c === a || d === a || P(c).distanceTo(P(a)) < 1e-4) && (c === b || d === b || P(c).distanceTo(P(b)) < 1e-4)) return { k: k2, a: c, b: d }
      }
      return null
    })()
    if (twinEdge) { partners.add(twinEdge.a); partners.add(twinEdge.b) }
  }
  console.log(`\n=== ${side}: arm island ${armVerts.size} vertices; seam partner vertices ${partners.size}`)

  /* 1. crease angle per seam edge */
  const angles = []
  for (const [k, tris] of edgeTris) {
    if (tris.length !== 1) continue
    const [a, b] = k.split("_").map(Number)
    if (islandOf[a] !== armRoot) continue
    if (pos.getY(a) < 1.20 && pos.getY(b) < 1.20) continue
    // the face on the arm side
    const armFace = triNormal(tris[0])
    // the nearest triangle on the other side sharing this edge by position
    let otherFace = null
    const pa = P(a), pb = P(b)
    for (let t = 0; t < index.count && !otherFace; t += 3) {
      const tri = [index.getX(t), index.getX(t + 1), index.getX(t + 2)]
      if (islandOf[tri[0]] === armRoot) continue
      let hasA = false, hasB = false
      for (const u of tri) { const q = P(u); if (q.distanceTo(pa) < 1e-4) hasA = true; if (q.distanceTo(pb) < 1e-4) hasB = true }
      if (hasA && hasB) otherFace = triNormal(t / 3)
    }
    if (!otherFace) continue
    const dot = Math.min(1, Math.max(-1, armFace.dot(otherFace)))
    angles.push({ y: (pos.getY(a) + pos.getY(b)) / 2, deg: (Math.acos(dot) * 180) / Math.PI })
  }
  angles.sort((x, y) => y.y - x.y)
  console.log(`crease angle (0 = folded back on itself, 180 = flat continuation), ${angles.length} seam edges:`)
  for (let i = 0; i < angles.length; i += 3) console.log(`   y ${angles[i].y.toFixed(3)}   ${angles[i].deg.toFixed(1)} deg`)
  const degs = angles.map((a) => a.deg).sort((a, b) => a - b)
  console.log(`   median ${degs[degs.length >> 1].toFixed(1)} deg, min ${degs[0].toFixed(1)}, max ${degs[degs.length - 1].toFixed(1)}`)

  /* 2. standoff profile: BFS inward from the seam along the arm island */
  const seamVerts = new Set()
  for (const [k, tris] of edgeTris) {
    if (tris.length !== 1) continue
    const [a, b] = k.split("_").map(Number)
    if (islandOf[a] !== armRoot) continue
    if (pos.getY(a) < 1.20 && pos.getY(b) < 1.20) continue
    seamVerts.add(a); seamVerts.add(b)
  }
  const adj = new Map()
  for (const [k] of edgeTris) {
    const [a, b] = k.split("_").map(Number)
    if (!armVerts.has(a) || !armVerts.has(b)) continue
    if (!adj.has(a)) adj.set(a, []); if (!adj.has(b)) adj.set(b, [])
    adj.get(a).push(b); adj.get(b).push(a)
  }
  const depth = new Map()
  const queue = [...seamVerts]
  for (const v of queue) depth.set(v, 0)
  for (let head = 0; head < queue.length; head++) {
    const v = queue[head]
    for (const w of adj.get(v) ?? []) if (!depth.has(w)) { depth.set(w, depth.get(v) + 1); queue.push(w) }
  }
  const torsoVerts = []
  for (const [r, list] of islands) if (r !== armRoot) for (const v of list) torsoVerts.push(v)
  const rings = new Map()
  for (const [v, d] of depth) { if (!rings.has(d)) rings.set(d, []); rings.get(d).push(v) }
  console.log("standoff: ring depth from the seam -> mean distance from a ring vertex to the nearest non-arm vertex")
  for (const d of [...rings.keys()].sort((a, b) => a - b).slice(0, 8)) {
    const list = rings.get(d)
    let sum = 0, max = 0
    for (const v of list) {
      const p = P(v)
      let best = Infinity
      for (const w of torsoVerts) { const dd = p.distanceTo(P(w)); if (dd < best) best = dd }
      sum += best; max = Math.max(max, best)
    }
    // approximate surface distance for this ring: mean edge length times depth
    console.log(`   depth ${d}: ${list.length} vertices, mean ${(1000 * sum / list.length).toFixed(1)} mm, max ${(1000 * max).toFixed(1)} mm`)
  }

  /* 3. doubling back: does the arm surface pass behind the seam plane? */
  const seamCentroid = new THREE.Vector3()
  for (const v of seamVerts) seamCentroid.add(P(v))
  seamCentroid.divideScalar(seamVerts.size)
  const inward = new THREE.Vector3()
  for (const v of rings.get(1) ?? []) inward.add(P(v).sub(seamCentroid))
  inward.normalize()
  let behind = 0, ahead = 0
  const depths = []
  for (const [v, d] of depth) {
    if (d === 0 || d > 6) continue
    const rel = P(v).sub(seamCentroid).dot(inward)
    if (rel < -0.001) behind++
    if (rel > 0.001) ahead++
    depths.push(rel)
  }
  console.log(`doubling back: of the arm vertices within 6 rings of the seam, ${ahead} lie outward of the seam and ${behind} lie behind it`)
}
