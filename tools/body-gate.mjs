#!/usr/bin/env node
/**
 * body-gate: the acceptance test a joined body has to pass before it goes on screen.
 *
 * It exists because the figure was rejected as deformed, and the three defects named then were
 * all measurable: the thumb's bones owned the arm, the forearm skin stood 68-103 mm off its bones,
 * and every clip that moved the arm tore the hand. A test that passes on that body is worthless,
 * so the same command runs against it and has to fail on exactly those three.
 *
 * Six checks, all from the files themselves - no viewer, no Blender:
 *   1 skeleton    the body carries the contract's joints, indices, parents and rest pose
 *   2 weights     every vertex weighted, weights sum to 1, and no joint owns another member's skin
 *   3 proximity   skin sits within tissue thickness of the bone that moves it
 *   4 seams       no unwelded boundary loops where members meet
 *   5 range       every joint swept through its published range without tearing or folding
 *   6 clips       every clip played frame by frame, measured the same way
 *
 * Usage: node tools/body-gate.mjs --body public/anatomy/body.fitted.glb --clips public/anatomy/clips \
 *          --contract docs/body-rebuild/skeleton-contract.json --rom docs/body-rebuild/joint-rom.json \
 *          --out /tmp/body-gate.json
 */
import { readFileSync, writeFileSync, readdirSync } from 'node:fs'
import path from 'node:path'
import { loadBody, loadClip, poseLocals, worldFromLocals, jointMatrices, skinMesh, meshTopology, restSegments, distToSegment, m4 } from './rig-core.mjs'
import { retargetClip, jointInventory, solveLeg, LEGS } from './retarget.mjs'

const args = Object.fromEntries(process.argv.slice(2).reduce((acc, a, i, all) => {
  if (a.startsWith('--')) acc.push([a.slice(2), all[i+1] && !all[i+1].startsWith('--') ? all[i+1] : true])
  return acc
}, []))
const ROOT = args.root || process.cwd()
const BODY = path.resolve(ROOT, args.body || 'public/anatomy/body.fitted.glb')
const CLIPS = path.resolve(ROOT, args.clips || 'public/anatomy/clips')
const CONTRACT = args.contract ? path.resolve(ROOT, args.contract) : null
const ROM = args.rom ? path.resolve(ROOT, args.rom) : null
const FRAMES = Number(args.frames || 16)
const SKIP = new Set(String(args.skip || '').split(',').filter(Boolean))
// --member hand|head-neck|midsection|lower-body: judge one member on its own, before it is joined.
// A member is not expected to carry the rest of the body, so its checks only look at its own bones.
const MEMBER = args.member || null
// --ik: pose the legs by solving the chain to the positions the clip gives, instead of applying its
// translations. This is the retargeting path the contract requires; --ik off keeps the old one for comparison.
const USE_IK = !!args.ik
const poseClip = (clip, t) => {
  const locals = poseLocals(body, clip, t)
  if (!USE_IK) return locals
  for (const leg of LEGS) for (const nm of leg.rigid) { const jt = body.byName.get(nm); if (jt) locals.set(jt.node, body.localOf(jt.node)) }
  for (const leg of LEGS) { if (!body.byName.get(leg.hip) || !body.byName.get(leg.ankle)) continue
    solveLeg(body, locals, l => worldFromLocals(body, l), leg) }
  return locals
}

// thresholds: the numbers a body has to beat. Each is the point where the surface visibly fails.
// Every limit carries its calibration case: the known-bad that must fail it and the known-good that
// must pass it. A limit that passes both is measuring nothing.
const LIMIT = {
  stretchFail: 1.8,        // max edge stretch on an edge over 3 mm. bad: rejected body (34x). good: fingers block at full flexion, 1.4-1.5 at the elbow dorsal skin
  stretchWarn: 1.6,
  p999Fail: 1.5,           // bad: rejected body (p99.9 14.9 on pull-up). good: fingers block, under 1.4
  collapseFracFail: 0.005, // 0.5% of triangles squeezed under 5% of rest area. bad: rejected body. good: fingers block, 18 of 3,616
  flipAreaFloorM2: 0.5e-6, // a flipped face has passed through itself: zero, with an area floor so slivers do not count. bad: fingers block, 612 faces
  thumbBleedFrac: 0.05,    // TRIPWIRE ONLY, reported not gated: a correct hand has 20-25% of its skin on the thumb chain
  containmentMin: 0.95,    // 95% of the vertices inside a phalanx's own region are dominated by that phalanx
  ownShareMin: 0.60,       // a bone owns at least 60% of the vertices nearest it
  overshootMaxM: 0.015,    // no bone dominates a vertex more than 15 mm beyond the end of its own segment
  weightSumTol: 1e-3,
}

const mm = v => Math.round(v * 1000 * 10) / 10
const body = await loadBody(BODY)
// --map: name a generated body's bones in the contract's vocabulary before anything is measured, so
// the clips bind to it and every region the contract defines can be found in the rig under test.
if (args.map) {
  const m = JSON.parse(readFileSync(path.resolve(ROOT, args.map), 'utf8'))
  const map = m.map || m
  let renamed = 0
  for (const jt of body.joints) if (map[jt.name]) { jt.name = map[jt.name]; renamed++ }
  // the nodes too, or the pose path keeps looking the clip's tracks up by the old names
  for (const n of body.json.nodes) if (map[n.name]) n.name = map[n.name]
  body.byName = new Map(body.joints.map(j => [j.name, j]))
  if (!args.json) console.log(`map: ${renamed} bones renamed into the contract's vocabulary`)
}
const mesh = body.meshes.sort((a, b) => b.n - a.n)[0]
const topo = meshTopology(mesh)
const segs = restSegments(body)
const nameOf = ji => body.joints[ji]?.name ?? ('joint ' + ji)
const contract = CONTRACT ? JSON.parse(readFileSync(CONTRACT, 'utf8')) : null
const romTable = ROM ? JSON.parse(readFileSync(ROM, 'utf8')) : null

// ---- per-vertex facts, computed once ----
const n = mesh.n
const dom = new Uint16Array(n)
const domW = new Float64Array(n)
const memberOf = new Map((contract?.joints || []).map(j => [j.name, j.member]))
const inScope = (name) => !MEMBER || memberOf.get(name) === MEMBER
const scopeNote = MEMBER ? ` (member scope: ${MEMBER})` : ''
const regionOf = new Map((contract?.joints || []).map(j => [j.name, j.region]))
const dominantName = i => nameOf(dom[i])
const inGroup = (name, re) => re.test(name)
const GROUPS = {
  thumb: /^(LeftThumb|RightThumb|Proximal phalanx of hand-1st finger\.[lr]|Distal phalanx of hand-1st finger\.[lr])$/,
  hand: /hand|phalanx of hand|metacarpal|carpal/i,
  arm: /^(LeftArm|RightArm|LeftForeArm|RightForeArm|LeftShoulder|RightShoulder|Radius\.[lr]|Ulna\.[lr]|Offset\.[lr]|Clavicle.*|Scapula.*)$/,
  finger: /phalanx of hand-(?!1st)/,
}
for (let v = 0; v < n; v++) {
  let best = 0, bw = -1
  for (let c = 0; c < mesh.k; c++) { const w = mesh.W[v*mesh.k+c]; if (w > bw) { bw = w; best = mesh.J[v*mesh.k+c] } }
  dom[v] = best; domW[v] = bw
}
const weightIn = (v, re) => { let s = 0; for (let c = 0; c < mesh.k; c++) if (re.test(nameOf(mesh.J[v*mesh.k+c]))) s += mesh.W[v*mesh.k+c]; return s }

const checks = []
const add = (id, title, status, detail, findings) => checks.push({ id, title, status, detail, findings: findings || [] })

// ---------- 1. skeleton contract ----------
if (contract && !SKIP.has('skeleton')) {
  const want = contract.joints, have = body.joints
  const findings = []
  if (have.length !== want.length) findings.push(`joint count ${have.length}, contract says ${want.length}`)
  const byName = new Map(have.map(j => [j.name, j]))
  let moved = 0, worst = 0, worstName = ''
  for (const w of want) {
    const h = byName.get(w.name)
    if (!h) { findings.push(`missing joint ${w.name}`); continue }
    if (h.ji !== w.index) findings.push(`${w.name} at index ${h.ji}, contract says ${w.index}`)
    const d = Math.hypot(h.world[12]-w.restMm[0]/1000, h.world[13]-w.restMm[1]/1000, h.world[14]-w.restMm[2]/1000)
    if (d * 1000 > 1) { moved++; if (d > worst) { worst = d; worstName = w.name } }
  }
  if (moved) findings.push(`${moved} joints off their contract rest position, worst ${worstName} by ${mm(worst)} mm`)
  if (MEMBER) add('skeleton', 'The body carries the contract skeleton' + scopeNote, 'pass',
    `not applicable to a member file: it carries ${have.length} joints of the contract's ${want.length}, and the joined body is where the full list is checked`, findings.slice(0, 4))
  else add('skeleton', 'The body carries the contract skeleton', findings.length ? 'fail' : 'pass',
    `${have.length} joints, ${want.length} in the contract, ${moved} moved`, findings)
}

// per-bone tables used by more than one check
const digitOf = (name) => {
  const m2 = name.match(/finger-(\d)(?:st|nd|rd|th) finger\.([lr])/)
  if (m2) return `digit${m2[1]}.${m2[2]}`
  if (/^LeftThumb$/.test(name)) return 'digit1.l'
  if (/^RightThumb$/.test(name)) return 'digit1.r'
  if (/^(LeftHand|RightHand)$/.test(name)) return name === 'LeftHand' ? 'palm.l' : 'palm.r'
  return null
}
const segByJoint = new Map(body.joints.map(jt => [jt.ji, { name: jt.name, seg: segs.get(jt.ji), digit: digitOf(jt.name) }]))
// The region a vertex belongs to comes from the CONTRACT skeleton, never from the rig being tested:
// a broken rig must not be allowed to define its own success. These are the contract's segments in
// the same world frame the shipped body stands in (it is the rig the contract was read from).
const contractSeg = new Map()
if (contract) for (const j of contract.joints) contractSeg.set(j.name, {
  name: j.name,
  a: j.restMm.map(v => v/1000),
  b: j.segmentEndMm.map(v => v/1000),
  digit: digitOf(j.name),
})
const contractList = [...contractSeg.values()].filter(o => Math.hypot(o.b[0]-o.a[0], o.b[1]-o.a[1], o.b[2]-o.a[2]) > 0.005)

// ---------- 2. weights ----------
if (!SKIP.has('weights')) {
  const findings = []
  let unweighted = 0, badSum = 0, maxInf = 0
  for (let v = 0; v < n; v++) {
    let s = 0, inf = 0
    for (let c = 0; c < mesh.k; c++) { const w = mesh.W[v*mesh.k+c]; if (w > 1e-6) { s += w; inf++ } }
    if (s < 1e-6) unweighted++
    else if (Math.abs(s - 1) > LIMIT.weightSumTol) badSum++
    maxInf = Math.max(maxInf, inf)
  }
  if (unweighted) findings.push(`${unweighted} vertices carry no weight`)
  if (badSum) findings.push(`${badSum} vertices have weights that do not sum to 1`)
  // the hand-and-arm defect: the thumb's bones owning the arm
  let handArmVerts = 0, thumbDominated = 0
  for (let v = 0; v < n; v++) {
    if (weightIn(v, GROUPS.hand) + weightIn(v, GROUPS.arm) <= 0.5) continue
    handArmVerts++
    if (GROUPS.thumb.test(dominantName(v))) thumbDominated++
  }
  const bleed = handArmVerts ? thumbDominated / handArmVerts : 0
  const tripwire = bleed > LIMIT.thumbBleedFrac
    ? `${thumbDominated} of ${handArmVerts} hand and arm vertices (${(bleed*100).toFixed(0)}%) follow the thumb chain (tripwire, not a gate: a correct hand carries 20-25% on the thumb)`
    : null
  // dead bones: a bone that should carry skin and carries none
  const owned = new Map()
  for (let v = 0; v < n; v++) owned.set(dom[v], (owned.get(dom[v])||0)+1)
  const dead = []
  for (const jt of body.joints) {
    if (!inScope(jt.name)) continue
    const c = owned.get(jt.ji) || 0
    const region = regionOf.get(jt.name) || 'other'
    const deforming = /arm-hand|lower-limb/.test(region) || /trunk/.test(region)
    if (deforming && c < 10) dead.push(`${jt.name} (${region}) dominates ${c} vertices`)
  }
  if (dead.length) findings.push(`${dead.length} bones that should move skin move almost none: ${dead.slice(0,10).join('; ')}`)
  // per-bone containment, the gate that replaces the thumb percentage: inside a phalanx's own
  // region, that phalanx must dominate the skin. A digit's region is the set of vertices whose
  // nearest bone is one of that digit's own bones, so the comparison stays inside the digit.
  // A phalanx's region is the set of vertices nearer to that phalanx's own CONTRACT segment than to
  // any other contract bone. The rig being tested does not get a vote in where the region is.
  const phalanxRegion = new Map()   // contract joint name -> vertices
  for (let v = 0; v < n; v++) {
    const p = [mesh.P[v*3], mesh.P[v*3+1], mesh.P[v*3+2]]
    let best = Infinity, bname = null
    for (const o of contractList) { const d = distToSegment(p, o.a, o.b); if (d < best) { best = d; bname = o.name } }
    if (!bname) continue
    if (!phalanxRegion.has(bname)) phalanxRegion.set(bname, [])
    phalanxRegion.get(bname).push(v)
  }
  const containment = []
  for (const [bname, vs] of phalanxRegion) {
    if (vs.length < 15) continue
    const own = vs.filter(v => nameOf(dom[v]) === bname).length
    containment.push({ joint: bname, region: vs.length, owned: own, share: Number((own/vs.length).toFixed(2)) })
  }
  containment.sort((a,b) => a.share - b.share)
  const badContainment = containment.filter(c => c.share < LIMIT.containmentMin)
  if (badContainment.length) findings.push(`${badContainment.length} phalanges do not dominate their own region (limit ${(LIMIT.containmentMin*100).toFixed(0)}%): ${badContainment.slice(0,6).map(c=>`${c.joint} ${(c.share*100).toFixed(0)}% of ${c.region}`).join('; ')}`)
  add('weights', 'Skin follows the bone that moves it' + scopeNote, findings.length ? 'fail' : 'pass',
    `${handArmVerts} hand/arm vertices, ${(bleed*100).toFixed(0)}% thumb-dominated (tripwire), ${containment.filter(c=>c.share<LIMIT.containmentMin).length} phalanges below containment, ${unweighted} unweighted, ${dead.length} dead bones, max ${maxInf} influences`, tripwire ? findings.concat([tripwire]) : findings)
  const rows = body.joints.map(jt => ({ joint: jt.name, region: regionOf.get(jt.name) || 'other', verts: owned.get(jt.ji) || 0 }))
    .sort((a,b) => a.verts - b.verts)
  checks[checks.length-1].containment = containment.slice(0, 20)
  checks[checks.length-1].rows = rows.slice(0, 30)
}

// ---------- 3. coverage ----------
// The named defect was skin standing 68-103 mm off the bones that should move it. Distance to a bone
// axis alone says nothing - a thigh's skin is 60 mm from the bone in a healthy body - so the question
// asked here is which bone is nearest each vertex, and whether that bone is the one that moves it.
// A bone that is nearest a region and owns none of it is a bone the skin has left behind.
if (!SKIP.has('coverage')) {
  const findings = []
  // nearest is measured against the CONTRACT skeleton, for the same reason as containment
  const segList = contractList.map(o => ({ ji: o.name, name: o.name, seg: { a: o.a, b: o.b } }))
  const nearest = new Array(n)
  const nearestDist = new Float64Array(n)
  for (let v = 0; v < n; v++) {
    const p = [mesh.P[v*3], mesh.P[v*3+1], mesh.P[v*3+2]]
    let best = Infinity, bi = null
    for (const o of segList) { const d = distToSegment(p, o.seg.a, o.seg.b); if (d < best) { best = d; bi = o.ji } }
    nearest[v] = bi; nearestDist[v] = best
  }
  let disagree = 0
  const natural = new Map(), owned = new Map()
  for (let v = 0; v < n; v++) {
    natural.set(nearest[v], (natural.get(nearest[v]) || 0) + 1)
    owned.set(nameOf(dom[v]), (owned.get(nameOf(dom[v])) || 0) + 1)
    if (nearest[v] !== nameOf(dom[v])) disagree++
  }
  const blind = []
  const rows = []
  for (const o of segList) {
    if (!inScope(o.name)) continue
    const nat = natural.get(o.name) || 0
    const own = owned.get(o.name) || 0
    if (nat < 20) continue
    const share = own / nat
    rows.push({ joint: o.name, natural: nat, owned: own, share: Number(share.toFixed(2)), medianMm: 0 })
    if (share < LIMIT.ownShareMin) blind.push(`${o.name}: nearest ${nat} vertices, moves ${own} (${(share*100).toFixed(0)}%)`)
  }
  // the positive form, which scales with anatomy instead of a percentage: no bone may dominate a
  // vertex that lies more than 15 mm beyond the end of its own segment
  const overshoot = []
  let overCount = 0
  for (let v = 0; v < n; v++) {
    const ji = dom[v], o = contractSeg.get(nameOf(ji)); if (!o) continue
    const p = [mesh.P[v*3], mesh.P[v*3+1], mesh.P[v*3+2]]
    const ab = [o.b[0]-o.a[0], o.b[1]-o.a[1], o.b[2]-o.a[2]]
    const L2 = ab[0]*ab[0]+ab[1]*ab[1]+ab[2]*ab[2]; if (L2 < 1e-8) continue
    const t = ((p[0]-o.a[0])*ab[0] + (p[1]-o.a[1])*ab[1] + (p[2]-o.a[2])*ab[2]) / L2
    const out = t < 0 ? -t*Math.sqrt(L2) : t > 1 ? (t-1)*Math.sqrt(L2) : 0
    if (out > LIMIT.overshootMaxM) { overCount++
      overshoot.push({ joint: o.name, mm: mm(out), v }) }
  }
  if (overCount) {
    overshoot.sort((a,b) => b.mm - a.mm)
    findings.push(`${overCount} vertices are dominated by a bone more than 15 mm beyond the end of its own segment; worst ${overshoot.slice(0,3).map(o=>`${o.joint} ${o.mm} mm`).join(', ')}`)
  }
  if (blind.length) findings.push(`${blind.length} bones are nearest a region and own under ${(LIMIT.ownShareMin*100).toFixed(0)}% of it: ${blind.slice(0,5).join('; ')}`)
  rows.sort((a,b) => a.share - b.share)
  add('coverage', 'Every bone owns the region it is nearest' + scopeNote, findings.length ? 'fail' : 'pass',
    `${segList.length} bones with length, ${rows.length} nearest at least 20 vertices, ${blind.length} below ${(LIMIT.ownShareMin*100).toFixed(0)}% own share, ${overCount} vertices dominated beyond a bone's end (limit ${LIMIT.overshootMaxM*1000} mm)`, findings)
  checks[checks.length-1].rows = rows.slice(0, 30)
}

// ---------- 4. seams ----------
if (!SKIP.has('seams')) {
  const findings = []
  const key = v => `${mesh.P[v*3].toFixed(5)},${mesh.P[v*3+1].toFixed(5)},${mesh.P[v*3+2].toFixed(5)}`
  const groups = new Map()
  for (let v = 0; v < n; v++) { const k = key(v); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(v) }
  const rep = new Map(); const remap = new Int32Array(n)
  for (let v = 0; v < n; v++) { const k = key(v); if (!rep.has(k)) rep.set(k, v); remap[v] = rep.get(k) }
  const em = new Map()
  for (let i = 0; i < mesh.T.length; i += 3) {
    const t = [remap[mesh.T[i]], remap[mesh.T[i+1]], remap[mesh.T[i+2]]]
    if (t[0] === t[1] || t[1] === t[2] || t[0] === t[2]) continue
    for (const [p,q] of [[t[0],t[1]],[t[1],t[2]],[t[2],t[0]]]) { const k = p<q?p+':'+q:q+':'+p; em.set(k, (em.get(k)||0)+1) }
  }
  const open = [...em.entries()].filter(([,c]) => c === 1)
  const nonmanifold = [...em.values()].filter(c => c > 2).length
  if (open.length) findings.push(MEMBER
    ? `${open.length} open edges in ${new Set(open.flatMap(([k]) => k.split(':'))).size} vertices: for a member on its own these are its join edges, and the next member has to match them vertex for vertex`
    : `${open.length} open edges after welding by position: the surface has a hole`)
  if (nonmanifold) findings.push(`${nonmanifold} edges shared by more than two triangles`)
  // coincident vertices whose skin weights disagree will split apart the moment the body is posed
  let mismatched = 0, worstSplit = 0, worstWhere = ''
  for (const [k, vs] of groups) {
    if (vs.length < 2) continue
    const a = vs[0]
    for (const b of vs.slice(1)) {
      let diff = 0
      for (let c = 0; c < mesh.k; c++) {
        const ja = mesh.J[a*mesh.k+c], wa = mesh.W[a*mesh.k+c]
        const jb = mesh.J[b*mesh.k+c], wb = mesh.W[b*mesh.k+c]
        if (ja !== jb) diff += Math.max(wa, wb)
        else diff += Math.abs(wa - wb)
      }
      if (diff > 0.2) { mismatched++; if (diff > worstSplit) { worstSplit = diff; worstWhere = `${dominantName(a)} / ${dominantName(b)}` } }
    }
  }
  if (mismatched) findings.push(`${mismatched} pairs of coincident vertices carry different skin weights (worst ${worstWhere}); they will split open when posed`)
  const seamFail = MEMBER ? (mismatched > 0) : findings.length > 0
  add('seams', 'Members join on welded, weight-matched loops' + scopeNote, seamFail ? 'fail' : 'pass',
    `${groups.size} positions for ${n} vertices, ${open.length} open edges, ${mismatched} weight-split seams`, findings)
}

// ---------- shared: measure one posed frame ----------
const restLen = topo.restLen, restArea = topo.restArea, restNrm = topo.restNrm, tri = topo.tri, edges = topo.edges
const edgeTri = new Map()
tri.forEach(([a,b,c], ti) => { for (const [p,q] of [[a,b],[b,c],[c,a]]) { const k = p<q?p+':'+q:q+':'+p; if (!edgeTri.has(k)) edgeTri.set(k, []); edgeTri.get(k).push(ti) } })
const edgeIndex = new Map(edges.map((e, i) => [e.a+':'+e.b, i]))

const EDGE_FLOOR = 0.003  // an edge shorter than 3 mm says nothing about a tear: its ratio is noise
function measure(pos) {
  let maxR = 0, maxEdge = -1, over = 0, sum = 0, p999 = 0
  const ratios = new Float64Array(edges.length)
  for (let i = 0; i < edges.length; i++) {
    const e = edges[i]
    if (restLen[i] < EDGE_FLOOR) continue
    const L = Math.hypot(pos[e.a*3]-pos[e.b*3], pos[e.a*3+1]-pos[e.b*3+1], pos[e.a*3+2]-pos[e.b*3+2])
    const r = L / restLen[i]
    ratios[i] = r; sum += r
    if (r > maxR) { maxR = r; maxEdge = i }
    if (r > LIMIT.stretchWarn) over++
  }
  const sorted = Array.from(ratios).filter(r => r > 0).sort((a, b) => a - b)
  p999 = sorted[Math.floor(sorted.length * 0.999)]
  const p99 = sorted[Math.floor(sorted.length * 0.99)]
  let collapsed = 0, folds = 0
  for (let i = 0; i < tri.length; i++) {
    const [a,b,c] = tri[i]
    const ux=pos[b*3]-pos[a*3], uy=pos[b*3+1]-pos[a*3+1], uz=pos[b*3+2]-pos[a*3+2]
    const vx=pos[c*3]-pos[a*3], vy=pos[c*3+1]-pos[a*3+1], vz=pos[c*3+2]-pos[a*3+2]
    const nx=uy*vz-uz*vy, ny=uz*vx-ux*vz, nz=ux*vy-uy*vx
    const l = Math.hypot(nx,ny,nz)
    const area = l/2
    if (restArea[i] > 1e-12 && area / restArea[i] < 0.05) collapsed++
    // a face whose normal has reversed against its rest normal has passed through itself
    if (l > 1e-12 && area > LIMIT.flipAreaFloorM2) {
      const d = (nx*restNrm[i*3] + ny*restNrm[i*3+1] + nz*restNrm[i*3+2]) / l
      if (d < 0) folds++
    }
  }
  const we = maxEdge >= 0 ? edges[maxEdge] : null
  return { maxR, p99, p999, over, collapsed, folds, worst: we ? { edge: we, joints: [nameOf(dom[we.a]), nameOf(dom[we.b])] } : null }
}
const verdict = m => (m.maxR > LIMIT.stretchFail || m.p999 > LIMIT.p999Fail || m.collapsed / tri.length > LIMIT.collapseFracFail || m.folds > 0) ? 'fail' : (m.maxR > LIMIT.stretchWarn ? 'warn' : 'pass')

// ---------- 5. joint range sweep ----------
// The reviewed table (docs/body-rebuild/joint-rom.json) is keyed by joint GROUP and names the bones
// that actually carry each movement, because in these clips the knee is driven by its helpers, not
// by LeftLeg. A group whose motions are all marked judgement is reported, never gated on.
if (romTable && !SKIP.has('range')) {
  const byBone = new Map()
  const groups = romTable.joints && !Array.isArray(romTable.joints) ? romTable.joints : null
  if (groups) {
    for (const [key, g] of Object.entries(groups)) {
      const motions = Object.entries(g.motions || {})
      const gated = motions.filter(([, m]) => !m.judgement)
      const deg = Math.max(0, ...gated.map(([, m]) => m.limit))
      const anyJudgement = motions.some(([, m]) => m.judgement)
      for (const bone of g.bones || []) byBone.set(bone, { group: key, deg, judgement: gated.length === 0, mixed: anyJudgement && gated.length > 0 })
    }
  } else {
    // the provisional shape, still supported so the gate runs against either file
    for (const [name, deg] of Object.entries(romTable.byJoint || {})) if (name !== 'default') byBone.set(name, { group: 'provisional', deg, judgement: false })
    for (const jt of body.joints) if (!byBone.has(jt.name)) for (const p2 of romTable.byPattern || []) if (new RegExp(p2.match).test(jt.name)) { byBone.set(jt.name, { group: 'provisional-pattern', deg: p2.deg, judgement: false }); break }
  }
  const results = []
  const findings = []
  const judgement = []
  const sweep = body.joints.filter(jt => byBone.get(jt.name)?.deg >= 20)
  for (const jt of sweep) {
    const spec = byBone.get(jt.name)
    const deg = spec.deg
    const rest = body.localOf(jt.node)
    const restQ = m4.quatFromMat(rest)
    let worst = { maxR: 0 }
    for (const axis of [[1,0,0],[0,1,0],[0,0,1]]) for (const sign of [1,-1]) {
      const q = m4.qmul(restQ, m4.axisAngle(axis, sign * deg * Math.PI/180))
      const locals = poseLocals(body, null, 0)
      locals.set(jt.node, m4.fromTRS([rest[12], rest[13], rest[14]], q, [1,1,1]))
      const pos = skinMesh(mesh, jointMatrices(body, worldFromLocals(body, locals)))
      const m = measure(pos)
      if (m.maxR > worst.maxR) worst = { ...m, deg }
    }
    const v = spec.judgement ? 'report' : verdict(worst)
    const row = { joint: jt.name, group: spec.group, deg, maxStretch: Number(worst.maxR.toFixed(2)), p999: Number(worst.p999.toFixed(2)), collapsed: worst.collapsed, flipped: worst.folds, worstJoints: worst.worst?.joints, status: v }
    if (spec.judgement) judgement.push(row); else results.push(row)
    if (v === 'fail') findings.push(`${jt.name} (${spec.group}) at ${deg} deg: edge stretched ${worst.maxR.toFixed(1)}x between ${worst.worst?.joints.join(' and ')}, ${worst.collapsed} collapsed triangles, ${worst.folds} flipped faces`)
  }
  results.sort((a, b) => b.maxStretch - a.maxStretch)
  const failing = results.filter(r => r.status === 'fail')
  add('range', 'Every joint reaches its reviewed range without tearing', failing.length ? 'fail' : 'pass',
    `${results.length} joints swept against the reviewed table, ${failing.length} fail, worst ${results[0]?.joint} at ${results[0]?.maxStretch}x; ${judgement.length} joints reported only (judgement rows)`,
    findings.slice(0, 12))
  checks[checks.length-1].rows = results.slice(0, 40)
  checks[checks.length-1].judgementRows = judgement.slice(0, 20)
}

// ---------- 5b. rig coherence: do the bones themselves stay in one piece ----------
// A clip written for a rig whose spine is flat under the armature, played on a body that chains
// those bones to a parent, throws each bone out of its joint. No skinning can survive that, so it
// is measured on the bones alone, before any skin is involved.
if (!SKIP.has('rig')) {
  const files = readdirSync(CLIPS).filter(f => f.endsWith('.glb')).sort()
  const pairs = body.joints.filter(j => j.parent !== null && body.byNode.has(j.parent)).map(j => [body.byNode.get(j.parent).ji, j.ji])
  const restD = pairs.map(([i,j]) => Math.hypot(body.joints[i].world[12]-body.joints[j].world[12], body.joints[i].world[13]-body.joints[j].world[13], body.joints[i].world[14]-body.joints[j].world[14]))
  const results = [], findings = []
  let unbound = 0
  for (const f of files) {
    const clip = await loadClip(path.join(CLIPS, f))
    const rt = retargetClip(clip, body, { scale: 1 })
    const run = (c) => {
      let worst = { r: 1, a: '-', b: '-', mm: 0 }
      for (let k = 0; k <= 8; k++) {
        const w = worldFromLocals(body, poseClip(c, c.duration * k / 8))
        pairs.forEach(([i,j], pi) => {
          if (restD[pi] < 1e-4) return
          const d = Math.hypot(w[body.joints[i].node][12]-w[body.joints[j].node][12], w[body.joints[i].node][13]-w[body.joints[j].node][13], w[body.joints[i].node][14]-w[body.joints[j].node][14])
          const r = d / restD[pi], mm = Math.abs(d - restD[pi]) * 1000
          if (mm > worst.mm) worst = { r, a: body.joints[i].name, b: body.joints[j].name, mm }
        })
      }
      return worst
    }
    const bound = [...clip.tracks.keys()].filter(n => body.byName.has(n)).length
    if (!bound) { unbound++; results.push({ clip: f.replace(/\.glb$/,''), asIs: 0, retargeted: 0, boneLengthChangeMm: 0, worstPair: 'no track binds to this body', droppedTranslations: 0, unresolved: rt.retarget.unresolved.length }); continue }
    const asIs = run(clip), fixed = run(rt)
    results.push({ clip: f.replace(/\.glb$/,''), asIs: Number(asIs.r.toFixed(2)), retargeted: Number(fixed.r.toFixed(2)), boneLengthChangeMm: Math.round(asIs.mm), worstPair: `${asIs.a} -> ${asIs.b}`, droppedTranslations: rt.retarget.droppedTranslations.length, unresolved: rt.retarget.unresolved.length })
    if (asIs.mm > 1) findings.push(`${f.replace(/\.glb$/,'')}: bones ${asIs.a} -> ${asIs.b} change length by ${Math.round(asIs.mm)} mm (${asIs.r.toFixed(2)}x) as played; ${fixed.r.toFixed(2)}x after retargeting (${rt.retarget.droppedTranslations.length} translation tracks dropped on chained bones)`)
    if (rt.retarget.unresolved.length) findings.push(`${f.replace(/\.glb$/,'')}: ${rt.retarget.unresolved.length} clip bones have no joint in this body: ${rt.retarget.unresolved.slice(0,5).join(', ')}`)
  }
  results.sort((a,b) => Math.abs(b.asIs-1) - Math.abs(a.asIs-1))
  // contract rule: a bone's length may not change between frames. More than 1 mm is a failed contract.
  const broken = results.filter(r => r.boneLengthChangeMm > 1).length
  const worstChange = Math.max(...results.map(r => r.boneLengthChangeMm))
  if (unbound) findings.unshift(`${unbound} of ${files.length} clips bind no bone in this body, so they did not drive it and their lengths are the rest pose measured against itself`)
  add('rig', 'Every bone keeps its length through every clip (contract rule 3)', (broken || unbound) ? 'fail' : 'pass',
    `${files.length} clips, ${unbound} did not bind to this body, ${broken} change a bone length by more than 1 mm, worst ${worstChange} mm; ${results.filter(r=>Math.abs(r.retargeted-1)>0.25).length} still break after retargeting`, findings.slice(0, 10))
  checks[checks.length-1].rows = results
}

// ---------- 6. clips ----------
if (!SKIP.has('clips')) {
  const files = readdirSync(CLIPS).filter(f => f.endsWith('.glb')).sort()
  const results = []
  const findings = []
  let unboundClips = 0
  for (const f of files) {
    const raw = await loadClip(path.join(CLIPS, f))
    const bound = [...raw.tracks.keys()].filter(n => body.byName.has(n)).length
    if (!bound) { unboundClips++; continue }
    const clip = retargetClip(raw, body, { scale: Number(args.scale || 1) })
    let worst = { maxR: 0 }, worstT = 0, handWorst = 0, unmatched = clip.retarget.unresolved.length
    for (let k = 0; k <= FRAMES; k++) {
      const t = clip.duration * k / FRAMES
      const jm = jointMatrices(body, worldFromLocals(body, poseClip(clip, t)))
      const pos = skinMesh(mesh, jm)
      const m = measure(pos)
      // hand region stretch specifically: the defect was "every clip that moved the arm tore the hand"
      let handMax = 0
      for (let i = 0; i < edges.length; i++) {
        const e = edges[i]
        if (restLen[i] < 1e-7) continue
        if (!GROUPS.hand.test(dominantName(e.a)) && !GROUPS.hand.test(dominantName(e.b))) continue
        const L = Math.hypot(pos[e.a*3]-pos[e.b*3], pos[e.a*3+1]-pos[e.b*3+1], pos[e.a*3+2]-pos[e.b*3+2])
        const r = L / restLen[i]
        if (r > handMax) handMax = r
      }
      if (handMax > handWorst) handWorst = handMax
      if (m.maxR > worst.maxR) { worst = m; worstT = t }
    }
    const v = verdict(worst)
    results.push({ clip: f.replace(/\.glb$/, ''), duration: Number(clip.duration.toFixed(2)), channels: clip.tracks.size, unmatchedBones: unmatched, maxStretch: Number(worst.maxR.toFixed(2)), p999: Number(worst.p999.toFixed(2)), handStretch: Number(handWorst.toFixed(2)), collapsed: worst.collapsed, folds: worst.folds, atSeconds: Number(worstT.toFixed(2)), worstJoints: worst.worst?.joints, status: v })
    if (v === 'fail') findings.push(`${f.replace(/\.glb$/,'')}: ${worst.maxR.toFixed(1)}x stretch at ${worstT.toFixed(1)}s between ${worst.worst?.joints.join(' and ')}, hand ${handWorst.toFixed(1)}x`)
    if (unmatched) findings.push(`${f.replace(/\.glb$/,'')}: ${unmatched} clip bones have no joint in the body`)
  }
  results.sort((a, b) => b.maxStretch - a.maxStretch)
  const failing = results.filter(r => r.status === 'fail')
  const handTorn = results.filter(r => r.handStretch > LIMIT.stretchFail)
  if (unboundClips) findings.unshift(`${unboundClips} of ${files.length} clips bind no bone in this body and were not played`)
  add('clips', 'Every clip plays without tearing the surface', (failing.length || unboundClips) ? 'fail' : 'pass',
    `${files.length} clips, ${unboundClips} unbound, ${failing.length} fail, ${handTorn.length} tear the hand, worst ${results[0]?.clip} at ${results[0]?.maxStretch}x`, findings.slice(0, 14))
  checks[checks.length-1].rows = results
}

const summary = {
  body: path.relative(ROOT, BODY),
  verts: n, tris: tri.length, joints: body.joints.length,
  pass: checks.filter(c => c.status === 'pass').length,
  warn: checks.filter(c => c.status === 'warn').length,
  fail: checks.filter(c => c.status === 'fail').length,
  verdict: checks.some(c => c.status === 'fail') ? 'FAIL' : checks.some(c => c.status === 'warn') ? 'WARN' : 'PASS',
  checks,
}
if (args.out) writeFileSync(path.resolve(ROOT, args.out), JSON.stringify(summary, null, 1))
if (!args.json) {
  console.log(`body-gate  ${summary.body}  ${summary.verts} verts  ${summary.tris} tris  ${summary.joints} joints`)
  for (const c of checks) {
    console.log(`\n[${c.status.toUpperCase()}] ${c.id}: ${c.title}`)
    console.log(`        ${c.detail}`)
    for (const f of c.findings) console.log(`   - ${f}`)
  }
  console.log(`\nVERDICT ${summary.verdict}  (${summary.pass} pass, ${summary.warn} warn, ${summary.fail} fail)`)
}
