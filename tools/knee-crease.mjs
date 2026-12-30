/**
 * knee-crease.mjs - the knee-crease test, mesh independent.
 *
 *   node knee-crease.mjs <file.glb> [--joint knee|l|r] [--max 137.7] [--step 10]
 *
 * Drives the knee through the reviewed range (body-rules v1 section 6: 137.7 deg, CDC) and reports
 * the angle at which the first face inverts and the angle at which more than 1 per cent have.
 * A face inverts when its normal, after skinning, points opposite to its normal in the rest pose:
 * that is the inner crease folding through itself, and it is visible at phone size as a hard line.
 *
 * It reads any glTF/GLB with a skin and a skeleton. No assumption about vertex count, topology or
 * which member built it: the answer is a property of the rig and the weights, not of the mesh.
 */
import fs from "node:fs"

const COMP = { 5120: Int8Array, 5121: Uint8Array, 5122: Int16Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array }
const NUM = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 }

function readGlb(path) {
  const b = fs.readFileSync(path)
  if (b.toString("utf8", 0, 4) !== "glTF") throw new Error(`${path}: not a GLB`)
  let off = 12, json = null, bin = null
  while (off < b.length) {
    const len = b.readUInt32LE(off), type = b.readUInt32LE(off + 4)
    const body = b.subarray(off + 8, off + 8 + len)
    if (type === 0x4e4f534a) json = JSON.parse(body.toString("utf8"))
    if (type === 0x004e4942) bin = body
    off += 8 + len
  }
  const acc = (i) => {
    const a = json.accessors[i], bv = json.bufferViews[a.bufferView]
    const T = COMP[a.componentType], n = NUM[a.type]
    const start = (bv.byteOffset || 0) + (a.byteOffset || 0)
    const view = new T(bin.buffer, bin.byteOffset + start, a.count * n)
    return { data: view, n, count: a.count }
  }
  const nodes = json.nodes
  const parent = new Int32Array(nodes.length).fill(-1)
  nodes.forEach((n, i) => (n.children || []).forEach((c) => (parent[c] = i)))
  const local = (n) => {
    const m = new Float64Array(16); m[0] = m[5] = m[10] = m[15] = 1
    if (n.matrix) { for (let i = 0; i < 16; i++) m[i] = n.matrix[i]; return m }
    const t = n.translation || [0, 0, 0], q = n.rotation || [0, 0, 0, 1], s = n.scale || [1, 1, 1]
    const [x, y, z, w] = q
    m[0] = (1 - 2 * (y * y + z * z)) * s[0]; m[1] = 2 * (x * y + z * w) * s[0]; m[2] = 2 * (x * z - y * w) * s[0]
    m[4] = 2 * (x * y - z * w) * s[1]; m[5] = (1 - 2 * (x * x + z * z)) * s[1]; m[6] = 2 * (y * z + x * w) * s[1]
    m[8] = 2 * (x * z + y * w) * s[2]; m[9] = 2 * (y * z - x * w) * s[2]; m[10] = (1 - 2 * (x * x + y * y)) * s[2]
    m[12] = t[0]; m[13] = t[1]; m[14] = t[2]
    return m
  }
  const world = (i, over) => {
    let m = over && over.has(i) ? mul(local(nodes[i]), over.get(i)) : local(nodes[i])
    while (parent[i] >= 0) { i = parent[i]; m = mul(local(nodes[i]), m) }
    return m
  }
  const P = [], I = [], J = [], Wt = []
  let skin = null
  for (let ni = 0; ni < nodes.length; ni++) {
    const n = nodes[ni]
    if (n.mesh === undefined) continue
    if (n.skin !== undefined && !skin) skin = json.skins[n.skin]
    const M = world(ni)
    for (const prim of json.meshes[n.mesh].primitives) {
      const pos = acc(prim.attributes.POSITION)
      const base = P.length / 3
      for (let i = 0; i < pos.count; i++) {
        const x = pos.data[i * 3], y = pos.data[i * 3 + 1], z = pos.data[i * 3 + 2]
        P.push(M[0] * x + M[4] * y + M[8] * z + M[12], M[1] * x + M[5] * y + M[9] * z + M[13], M[2] * x + M[6] * y + M[10] * z + M[14])
      }
      const jt = prim.attributes.JOINTS_0 !== undefined ? acc(prim.attributes.JOINTS_0) : null
      const wt = prim.attributes.WEIGHTS_0 !== undefined ? acc(prim.attributes.WEIGHTS_0) : null
      for (let i = 0; i < pos.count; i++) {
        for (let k = 0; k < 4; k++) {
          J.push(jt ? jt.data[i * 4 + k] : 0)
          Wt.push(wt ? (wt.data instanceof Uint8Array ? wt.data[i * 4 + k] / 255 : wt.data[i * 4 + k]) : k === 0 ? 1 : 0)
        }
      }
      if (prim.indices !== undefined) { const ix = acc(prim.indices); for (let i = 0; i < ix.count; i++) I.push(ix.data[i] + base) }
      else for (let i = 0; i < pos.count; i++) I.push(base + i)
    }
  }
  return { json, P: new Float64Array(P), I, J: new Int32Array(J), W: new Float64Array(Wt), skin, world, nodes, local, parentOf: (i) => parent[i] }
}
// glTF matrices are column-major: element (r,c) lives at r + 4c
const mul = (a, b) => { const o = new Float64Array(16)
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) { let s = 0; for (let k = 0; k < 4; k++) s += a[r + 4 * k] * b[k + 4 * c]; o[r + 4 * c] = s }
  return o }
const rotX = (a) => { const c = Math.cos(a), s = Math.sin(a)
  const m = new Float64Array(16); m[0] = 1; m[5] = c; m[6] = s; m[9] = -s; m[10] = c; m[15] = 1; return m }

function skinPositions(body, over) {
  const { P, I, J, W, skin } = body
  const n = P.length / 3
  const S = skin.joints.map((nodeIdx, k) => {
    const ibm = new Float64Array(16)
    if (skin.inverseBindMatrices !== undefined) {
      const bv = body.json.bufferViews[body.json.accessors[skin.inverseBindMatrices].bufferView]
      const a = body.json.accessors[skin.inverseBindMatrices]
      const src = new Float32Array(body.json.__bin ? null : 0)
    }
    return nodeIdx
  })
  // inverse bind matrices straight from the accessor
  let ibms = null
  if (skin.inverseBindMatrices !== undefined) {
    const a = body.json.accessors[skin.inverseBindMatrices]
    const bv = body.json.bufferViews[a.bufferView]
    const start = (bv.byteOffset || 0) + (a.byteOffset || 0)
    ibms = new Float32Array(body.bin.buffer, body.bin.byteOffset + start, a.count * 16)
  }
  const out = new Float64Array(P.length)
  const M = skin.joints.map((nodeIdx, k) => mul(body.world(nodeIdx, over), ibms ? ibms.subarray(k * 16, k * 16 + 16) : new Float64Array([1,0,0,0, 0,1,0,0, 0,0,1,0, 0,0,0,1])))
  for (let v = 0; v < n; v++) {
    let x = 0, y = 0, z = 0
    for (let k = 0; k < 4; k++) {
      const w = W[v * 4 + k]; if (w === 0) continue
      const m = M[J[v * 4 + k]]
      const px = P[v * 3], py = P[v * 3 + 1], pz = P[v * 3 + 2]
      x += w * (m[0] * px + m[4] * py + m[8] * pz + m[12])
      y += w * (m[1] * px + m[5] * py + m[9] * pz + m[13])
      z += w * (m[2] * px + m[6] * py + m[10] * pz + m[14])
    }
    out[v * 3] = x; out[v * 3 + 1] = y; out[v * 3 + 2] = z
  }
  return out
}

function normals(P, I) {
  const N = new Float64Array(P.length)
  for (let t = 0; t < I.length; t += 3) {
    const a = I[t] * 3, b = I[t + 1] * 3, c = I[t + 2] * 3
    const ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2]
    const vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2]
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx
    N[t] = nx; N[t + 1] = ny; N[t + 2] = nz
  }
  return N
}

export function sweepKnee(path, { joint = "knee", maxDeg = 137.7, step = 10 } = {}) {
  const body = readGlb(path)
  body.bin = (() => { const b = fs.readFileSync(path); let off = 12
    while (off < b.length) { const len = b.readUInt32LE(off), type = b.readUInt32LE(off + 4)
      if (type === 0x004e4942) return b.subarray(off + 8, off + 8 + len); off += 8 + len } return null })()
  const names = body.nodes.map((n, i) => [i, n.name || ""])
  const isKnee = (n) => /knee/i.test(n) || (/leg/i.test(n) && /(LeftLeg|RightLeg)$/.test(n))
  let drive = names.filter(([, n]) => isKnee(n)).map(([i]) => i)
  if (joint === "l") drive = drive.filter((i) => !/\.r$|Right/.test(body.nodes[i].name || ""))
  if (joint === "r") drive = drive.filter((i) => !/\.l$|Left/.test(body.nodes[i].name || ""))
  if (!drive.length) throw new Error(`no knee joint found; nodes: ${names.slice(0, 12).map(([, n]) => n).join(", ")}`)
  // one rotation per chain: a helper bone inside the driven bone's own chain would rotate twice
  const set = new Set(drive)
  drive = drive.filter((i) => {
    let p = body.json.nodes[i].children ? -1 : -1
    let k = i
    while (body.parentOf(k) >= 0) { k = body.parentOf(k); if (set.has(k)) return false }
    return true
  })
  const bind = body.P
  const rest = skinPositions(body, new Map())
  let bindErr = 0
  for (let i = 0; i < rest.length; i++) bindErr = Math.max(bindErr, Math.abs(rest[i] - bind[i]))
  if (bindErr > 1e-4) console.log(`WARNING: the rest pose does not skin to itself (${(bindErr * 1000).toFixed(2)} mm); the bind is wrong and every angle below is suspect`)
  const N0 = normals(rest, body.I)
  const rows = []
  let firstInvert = null, firstBulk = null
  for (let deg = 0; deg <= maxDeg + 1e-9; deg += step) {
    const over = new Map()
    for (const i of drive) over.set(i, rotX((deg * Math.PI) / 180))
    const pos = skinPositions(body, over)
    const N1 = normals(pos, body.I)
    let flipped = 0
    for (let t = 0; t < body.I.length; t += 3) {
      const a = N0[t] * N1[t] + N0[t + 1] * N1[t + 1] + N0[t + 2] * N1[t + 2]
      const l0 = Math.hypot(N0[t], N0[t + 1], N0[t + 2]), l1 = Math.hypot(N1[t], N1[t + 1], N1[t + 2])
      if (l0 > 0 && l1 > 0 && a / (l0 * l1) < 0) flipped++
    }
    const frac = flipped / (body.I.length / 3)
    let moved = 0
    for (let i = 0; i < pos.length; i += 3) moved = Math.max(moved, Math.hypot(pos[i] - rest[i], pos[i + 1] - rest[i + 1], pos[i + 2] - rest[i + 2]))
    rows.push({ deg, flipped, frac, movedMm: +(moved * 1000).toFixed(1) })
    if (firstInvert === null && flipped > 0) firstInvert = deg
    if (firstBulk === null && frac > 0.01) firstBulk = deg
  }
  return { file: path, bindErrorMm: +(bindErr * 1000).toFixed(3), joints: drive.map((i) => body.nodes[i].name), triangles: body.I.length / 3, firstInvert, firstBulk, rows }
}

if (process.argv[1] && process.argv[1].endsWith("knee-crease.mjs")) {
  const file = process.argv[2]
  const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d }
  const r = sweepKnee(file, { joint: arg("--joint", "knee"), maxDeg: +arg("--max", 137.7), step: +arg("--step", 10) })
  console.log(`${r.file}: ${r.triangles} triangles, driven joints: ${r.joints.join(", ")}`)
  console.log(`  rest pose skins to itself within ${r.bindErrorMm} mm (0.00 is the known-good case)`)
  for (const row of r.rows) console.log(`  ${String(row.deg).padStart(5)} deg  ${String(row.flipped).padStart(6)} inverted  ${(row.frac * 100).toFixed(2)}%  max move ${row.movedMm} mm`)
  console.log(`FIRST INVERSION at ${r.firstInvert === null ? "none" : r.firstInvert + " deg"}; over 1% at ${r.firstBulk === null ? "none" : r.firstBulk + " deg"}`)
}
