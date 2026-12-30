/**
 * retarget: make a clip drive this body, and say what had to change.
 *
 * The clips are muscle.fyi's, authored for their rig; the body is our mesh skinned to the same
 * 250 joints. Two things do not carry over on their own:
 *
 * 1. A clip carries an absolute translation for every bone its rig keeps flat under the armature
 *    (the spine, the hips). On a bone that is chained to a parent in our body, that translation is
 *    read in the parent's space and throws the bone out of its joint. Measured on the shipped
 *    clips, this alone stretches the shin away from the knee 3 to 7 times. So a translation track
 *    is kept only on a bone whose parent is not a joint, and dropped on a chained bone.
 *
 * 2. The body is being rebuilt to new proportions. An absolute bone position from a 1.75 m rig has
 *    to be scaled to the new stature, or the spine ends up where the old spine was.
 *
 * Rotations need no conversion while both rigs share a rest pose; when they do not, pass the
 * source rest orientation and the rotation is re-expressed through it.
 */
export function retargetClip(clip, body, opts = {}) {
  const scale = opts.scale ?? 1
  const chained = (name) => {
    const jt = body.byName.get(name)
    return !!(jt && jt.parent !== null && body.byNode.has(jt.parent))
  }
  const tracks = new Map()
  const dropped = [], scaled = [], unresolved = []
  for (const [name, tr] of clip.tracks) {
    if (!body.byName.has(name)) { unresolved.push(name); continue }
    const out = {}
    if (tr.rotation) out.rotation = tr.rotation
    if (tr.scale) out.scale = tr.scale
    if (tr.translation) {
      if (chained(name)) dropped.push(name)
      else if (scale !== 1) {
        scaled.push(name)
        out.translation = { ...tr.translation, values: tr.translation.values.map(v => v * scale) }
      } else out.translation = tr.translation
    }
    if (Object.keys(out).length) tracks.set(name, out)
  }
  return {
    ...clip,
    tracks,
    retarget: { scale, droppedTranslations: dropped, scaledTranslations: scaled, unresolved },
  }
}

/** Every bone a set of clips animates, and how many clips animate it: the joint inventory the rig must carry. */
export function jointInventory(clips) {
  const used = new Map()
  for (const c of clips) for (const [name, tr] of c.tracks) {
    if (!used.has(name)) used.set(name, { name, clips: 0, rotation: 0, translation: 0, scale: 0 })
    const u = used.get(name)
    u.clips++
    for (const k of ['rotation', 'translation', 'scale']) if (tr[k]) u[k]++
  }
  return [...used.values()].sort((a, b) => b.clips - a.clips)
}

// ---------- the leg solve ----------
// A flat rig's clip is a set of joint POSITIONS. Solving the chain to those positions keeps every
// bone its own length, which applying rotations cannot do once a translation track has moved a bone
// out of its joint. Measured on the rejected body: shin exactly 446 mm, ankle on the clip's target
// to 0.0 mm, foot planted within 5 mm, knee through 55 to 176 degrees in back-squat.
const qmul = (a, b) => [a[3]*b[0]+a[0]*b[3]+a[1]*b[2]-a[2]*b[1], a[3]*b[1]-a[0]*b[2]+a[1]*b[3]+a[2]*b[0], a[3]*b[2]+a[0]*b[1]-a[1]*b[0]+a[2]*b[3], a[3]*b[3]-a[0]*b[0]-a[1]*b[1]-a[2]*b[2]]
const qconj = q => [-q[0], -q[1], -q[2], q[3]]
const vnorm = v => { const l = Math.hypot(...v) || 1; return v.map(x => x/l) }
const vsub = (a, c) => [a[0]-c[0], a[1]-c[1], a[2]-c[2]]
const vadd = (a, c) => [a[0]+c[0], a[1]+c[1], a[2]+c[2]]
const vmul = (a, s) => [a[0]*s, a[1]*s, a[2]*s]
const vdot = (a, c) => a[0]*c[0] + a[1]*c[1] + a[2]*c[2]
const vcross = (a, c) => [a[1]*c[2]-a[2]*c[1], a[2]*c[0]-a[0]*c[2], a[0]*c[1]-a[1]*c[0]]
function fromTo(u, v) {
  u = vnorm(u); v = vnorm(v); const d = vdot(u, v)
  if (d > 0.999999) return [0,0,0,1]
  if (d < -0.999999) { const ax = vnorm(Math.abs(u[0]) < 0.9 ? vcross(u, [1,0,0]) : vcross(u, [0,1,0])); return [ax[0], ax[1], ax[2], 0] }
  const c = vcross(u, v), w = 1 + d, l = Math.hypot(c[0], c[1], c[2], w)
  return [c[0]/l, c[1]/l, c[2]/l, w/l]
}
const qFromMat = (m) => {
  const t = m[0]+m[5]+m[10]; let x, y, z, w
  if (t > 0) { const s = Math.sqrt(t+1)*2; w = 0.25*s; x = (m[6]-m[9])/s; y = (m[8]-m[2])/s; z = (m[1]-m[4])/s }
  else if (m[0] > m[5] && m[0] > m[10]) { const s = Math.sqrt(1+m[0]-m[5]-m[10])*2; w = (m[6]-m[9])/s; x = 0.25*s; y = (m[4]+m[1])/s; z = (m[8]+m[2])/s }
  else if (m[5] > m[10]) { const s = Math.sqrt(1+m[5]-m[0]-m[10])*2; w = (m[8]-m[2])/s; x = (m[4]+m[1])/s; y = 0.25*s; z = (m[9]+m[6])/s }
  else { const s = Math.sqrt(1+m[10]-m[0]-m[5])*2; w = (m[1]-m[4])/s; x = (m[8]+m[2])/s; y = (m[9]+m[6])/s; z = 0.25*s }
  return [x, y, z, w]
}

/**
 * Pose a clip on a body with both legs solved to the positions the clip gives.
 * legs: [{hip, knee, ankle, rigid: [bones between knee and foot]}, ...]
 */
export function solveLeg(body, locals, worldOf, leg) {
  const { hip, knee, ankle, rigid } = leg
  const P = (w, n) => { const jt = body.byName.get(n); if (!jt) return null; const m = w[jt.node]; return [m[12], m[13], m[14]] }
  const seg = (a, c) => Math.hypot(a[0]-c[0], a[1]-c[1], a[2]-c[2])
  const nodeOf = n => body.byName.get(n).node
  const parentQ = (w, n) => { const jt = body.byName.get(n); const p = body.byNode.get(jt.parent); return p ? qFromMat(w[p.node]) : [0,0,0,1] }
  const setLocal = (n, worldQ) => { const jt = body.byName.get(n), rest = body.localOf(jt.node)
    locals.set(jt.node, fromTRS(rest[12], rest[13], rest[14], qmul(qconj(parentQ(worldOf(locals), n)), worldQ))) }
  // targets read from the clip's own posed positions, before anything is frozen
  const w0 = worldOf(locals)
  const H = P(w0, hip), target = P(w0, ankle)
  const K0 = P(body.world, hip), Kn0 = P(body.world, knee), A0 = P(body.world, ankle)
  const L1 = seg(K0, Kn0), L2 = seg(Kn0, A0)
  const d = Math.min(seg(H, target), L1 + L2 - 1e-4), dir = vnorm(vsub(target, H))
  const a = (L1*L1 - L2*L2 + d*d) / (2*d), h = Math.sqrt(Math.max(0, L1*L1 - a*a))
  const clipKnee = vsub(P(w0, knee), H)
  const poleRaw = vsub(clipKnee, vmul(dir, vdot(clipKnee, dir)))
  const pole = Math.hypot(...poleRaw) > 1e-4 ? vnorm(poleRaw) : vnorm(vsub(vsub(K0, K0), vmul(dir, 0)))
  const K = vadd(vadd(H, vmul(dir, a)), vmul(pole, h))
  setLocal(hip, qmul(fromTo(vsub(P(worldOf(locals), knee), H), vsub(K, H)), qFromMat(worldOf(locals)[nodeOf(hip)])))
  const w1 = worldOf(locals)
  const kw = P(w1, knee)
  setLocal(knee, qmul(fromTo(vsub(P(w1, ankle), kw), vsub(target, kw)), qFromMat(w1[nodeOf(knee)])))
  return locals
}
function fromTRS(tx, ty, tz, q) {
  const [x,y,z,w] = q, x2=x+x,y2=y+y,z2=z+z, xx=x*x2,xy=x*y2,xz=x*z2,yy=y*y2,yz=y*z2,zz=z*z2,wx=w*x2,wy=w*y2,wz=w*z2
  return Float64Array.from([1-(yy+zz),xy+wz,xz-wy,0, xy-wz,1-(xx+zz),yz+wx,0, xz+wy,yz-wx,1-(xx+yy),0, tx,ty,tz,1])
}
export const LEGS = [
  { hip: 'LeftUpLeg', knee: 'Knee.l', ankle: 'LeftFoot', rigid: ['Knee-Flexion.l','Tibia.l'] },
  { hip: 'RightUpLeg', knee: 'Knee.r', ankle: 'RightFoot', rigid: ['Knee-Flexion.r','Tibia.r'] },
]

/**
 * Split a clip's thumb rotation across the contract's three thumb bones.
 *
 * A generated hand carries three thumb bones and is weighted for all three; the clips drive the
 * proximal only. Folding the mesh's middle bone onto the proximal moves the thumb pad crease, and
 * leaving a contract joint undriven makes a bone that never moves while its neighbours do. So the
 * rotation is divided in proportion to the two bones' rest lengths, taken from the body, and the
 * thumb tip still bends by the total the clip authored.
 */
export function splitThumbRotation(clip, body) {
  const out = new Map()
  const pairs = [['Proximal phalanx of hand-1st finger.l', 'Middle phalanx of hand-1st finger.l'],
                 ['Proximal phalanx of hand-1st finger.r', 'Middle phalanx of hand-1st finger.r']]
  const ratio = (prox, mid) => {
    const a = body.byName.get(prox), b = body.byName.get(mid)
    if (!a || !b) return null
    const L = (j) => { const kids = (body.json.nodes[j.node].children || []).map(c => body.byNode.get(c)).filter(Boolean)
      if (!kids.length) return 0
      let x=0,y=0,z=0; for (const k of kids) { x+=k.world[12]; y+=k.world[13]; z+=k.world[14] }
      return Math.hypot(x/kids.length-j.world[12], y/kids.length-j.world[13], z/kids.length-j.world[14]) }
    const lp = L(a), lm = L(b)
    if (lp + lm <= 0) return null
    return lp / (lp + lm)
  }
  const slerpTo = (q, f) => {
    // identity to q by fraction f
    const id = [0,0,0,1]
    let d = q[3]
    let qq = q
    if (d < 0) { qq = [-q[0],-q[1],-q[2],-q[3]]; d = -d }
    if (d > 0.9995) { const o = [qq[0]*f, qq[1]*f, qq[2]*f, 1+(qq[3]-1)*f]; const l = Math.hypot(...o) || 1; return o.map(v=>v/l) }
    const th = Math.acos(Math.min(1, d)), s = Math.sin(th), s0 = Math.sin((1-f)*th)/s, s1 = Math.sin(f*th)/s
    return [qq[0]*s1, qq[1]*s1, qq[2]*s1, s0 + qq[3]*s1]
  }
  for (const [prox, mid] of pairs) {
    const tr = clip.tracks.get(prox)
    if (!tr || !tr.rotation) continue
    const f = ratio(prox, mid)
    if (f === null) continue
    const v = tr.rotation.values
    const proxVals = [], midVals = []
    for (let i = 0; i < v.length; i += 4) {
      const q = v.slice(i, i+4)
      proxVals.push(...slerpTo(q, f))
      midVals.push(...slerpTo(q, 1 - f))
    }
    out.set(prox, { ...tr, rotation: { ...tr.rotation, values: proxVals } })
    out.set(mid, { rotation: { ...tr.rotation, values: midVals } })
  }
  if (!out.size) return clip
  const tracks = new Map(clip.tracks)
  for (const [k, v] of out) tracks.set(k, v)
  return { ...clip, tracks, thumbSplit: { proximalShare: [...out.keys()] } }
}
