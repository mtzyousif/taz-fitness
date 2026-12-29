/**
 * Are the unlayered triceps vertices a seam or a hole?
 *
 *   node tools/probe-unlayered-triceps.mjs
 *
 * Prints every vertex that carries weight on a triceps bone but has layer id 0 in
 * shell-muscles.bin, its position, its dominant bone, and what its one-ring neighbours carry.
 * A coherent ring or a symmetric pair of rings is a seam. A scatter is a hole.
 */
import { readFileSync } from "node:fs"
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
const si = geo.getAttribute("skinIndex"), sw = geo.getAttribute("skinWeight")
const bones = skin.skeleton.bones

const bin = readFileSync(ROOT + "public/anatomy/shell-muscles.bin")
const layers = JSON.parse(readFileSync(ROOT + "public/anatomy/shell-layers.json", "utf8")).layers
const count = pos.count
if (bin.length !== count * 6) throw new Error(`bin ${bin.length} for ${count} vertices`)

const topId = (v) => { let id = 0, w = -1; for (let k = 0; k < 3; k++) { const ww = bin[v * 6 + 3 + k]; if (ww > w) { w = ww; id = bin[v * 6 + k] } } return w === 0 ? 0 : id }
const layerName = (id) => (id ? layers[id - 1] ?? `id${id}` : "NONE")
const weights = (v) => { const m = new Map(); for (let k = 0; k < 4; k++) { const w = sw.getComponent(v, k); if (w > 0) m.set(bones[si.getComponent(v, k)]?.name ?? "?", w) } return m }
const tricepsBones = bones.filter((b) => /triceps/i.test(b.name)).map((b) => b.name)
console.log(`triceps bones in the skeleton: ${tricepsBones.join(", ") || "(none)"}`)

const ring = Array.from({ length: count }, () => new Set())
for (let t = 0; t < index.count; t += 3) {
  const a = index.getX(t), b = index.getX(t + 1), c = index.getX(t + 2)
  ring[a].add(b); ring[a].add(c); ring[b].add(a); ring[b].add(c); ring[c].add(a); ring[c].add(b)
}

const targets = []
const domBone = (v) => { let b = 0, w = -1; for (let k = 0; k < 4; k++) { const x = sw.getComponent(v, k); if (x > w) { w = x; b = si.getComponent(v, k) } } return bones[b]?.name ?? "?" }
for (let v = 0; v < count; v++) {
  if (topId(v) !== 0) continue
  // "triceps" in the morning's comparison meant: dominant on the upper-arm bone, posterior in z.
  // There is no triceps bone in this skeleton, so that rule is what has to be replayed here.
  const name = domBone(v)
  if (!/^(Left|Right)Arm$/.test(name)) continue
  if (pos.getZ(v) > 0) continue
  targets.push(v)
}
console.log(`unlayered vertices dominant on an arm bone with posterior z: ${targets.length}`)

// are they one connected group, or several?
const inTarget = new Set(targets)
const seen = new Set()
const groups = []
for (const v of targets) {
  if (seen.has(v)) continue
  const stack = [v]; const group = []; seen.add(v)
  while (stack.length) {
    const c = stack.pop(); group.push(c)
    for (const n of ring[c]) if (inTarget.has(n) && !seen.has(n)) { seen.add(n); stack.push(n) }
  }
  groups.push(group)
}
groups.sort((a, b) => b.length - a.length)
console.log(`connected groups among them: ${groups.length} (sizes ${groups.map((g) => g.length).join(", ")})`)

for (const [i, group] of groups.entries()) {
  const xs = group.map((v) => pos.getX(v)), ys = group.map((v) => pos.getY(v)), zs = group.map((v) => pos.getZ(v))
  const mean = (a) => a.reduce((s, x) => s + x, 0) / a.length
  const neighbours = new Map()
  for (const v of group) for (const n of ring[v]) { if (inTarget.has(n)) continue; const id = topId(n); neighbours.set(id, (neighbours.get(id) ?? 0) + 1) }
  const boneMix = new Map()
  for (const v of group) for (const [name, w] of weights(v)) if (/triceps/i.test(name)) boneMix.set(name, (boneMix.get(name) ?? 0) + w)
  console.log(`\ngroup ${i}: ${group.length} vertices`)
  console.log(`  x ${Math.min(...xs).toFixed(3)}..${Math.max(...xs).toFixed(3)}  y ${Math.min(...ys).toFixed(3)}..${Math.max(...ys).toFixed(3)}  z ${Math.min(...zs).toFixed(3)}..${Math.max(...zs).toFixed(3)}`)
  console.log(`  mean |x| ${mean(group.map((v) => Math.abs(pos.getX(v)))).toFixed(3)}`)
  console.log(`  triceps weight: ${[...boneMix].map(([n, w]) => `${n} ${w.toFixed(2)}`).join(", ")}`)
  console.log(`  what the neighbours carry: ${[...neighbours].sort((a, b) => b[1] - a[1]).map(([id, n]) => `${layerName(id)} ${n}`).join(", ")}`)
  console.log(`  indices: ${group.slice(0, 70).join(" ")}`)
}

// symmetric partner check: for each vertex, is there one near its mirror across x = 0?
const key = (x, y, z) => `${Math.round(x * 1000)},${Math.round(y * 1000)},${Math.round(z * 1000)}`
const index2 = new Map()
for (let v = 0; v < count; v++) index2.set(key(pos.getX(v), pos.getY(v), pos.getZ(v)), v)
let mirrored = 0
for (const v of targets) {
  const w = index2.get(key(-pos.getX(v), pos.getY(v), pos.getZ(v)))
  if (w !== undefined && inTarget.has(w)) mirrored++
}
console.log(`\nvertices whose mirror twin is also in the set: ${mirrored} of ${targets.length}`)
