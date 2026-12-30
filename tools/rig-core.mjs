// rig-core: reads a skinned body and its clips, poses them and measures the surface.
// No dependencies beyond the meshopt decoder; everything else is plain arithmetic.
import { openGlb } from './glbread.mjs'

const m4 = {
  ident: () => { const o = new Float64Array(16); o[0]=o[5]=o[10]=o[15]=1; return o },
  mul(a, b) { const o = new Float64Array(16)
    for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k*4+r]*b[c*4+k]; o[c*4+r] = s }
    return o },
  fromTRS(t, q, s) {
    const [x,y,z,w] = q, x2=x+x,y2=y+y,z2=z+z, xx=x*x2,xy=x*y2,xz=x*z2,yy=y*y2,yz=y*z2,zz=z*z2,wx=w*x2,wy=w*y2,wz=w*z2
    const [sx,sy,sz] = s
    return Float64Array.from([(1-(yy+zz))*sx,(xy+wz)*sx,(xz-wy)*sx,0, (xy-wz)*sy,(1-(xx+zz))*sy,(yz+wx)*sy,0, (xz+wy)*sz,(yz-wx)*sz,(1-(xx+yy))*sz,0, t[0],t[1],t[2],1])
  },
  invert(m) {
    const o = new Float64Array(16)
    const a00=m[0],a01=m[1],a02=m[2],a03=m[3],a10=m[4],a11=m[5],a12=m[6],a13=m[7],a20=m[8],a21=m[9],a22=m[10],a23=m[11],a30=m[12],a31=m[13],a32=m[14],a33=m[15]
    const b00=a00*a11-a01*a10,b01=a00*a12-a02*a10,b02=a00*a13-a03*a10,b03=a01*a12-a02*a11,b04=a01*a13-a03*a11,b05=a02*a13-a03*a12
    const b06=a20*a31-a21*a30,b07=a20*a32-a22*a30,b08=a20*a33-a23*a30,b09=a21*a32-a22*a31,b10=a21*a33-a23*a31,b11=a22*a33-a23*a32
    let det = b00*b11-b01*b10+b02*b09+b03*b08-b04*b07+b05*b06
    if (!det) throw new Error('singular matrix'); det = 1/det
    o[0]=(a11*b11-a12*b10+a13*b09)*det; o[1]=(a02*b10-a01*b11-a03*b09)*det; o[2]=(a31*b05-a32*b04+a33*b03)*det; o[3]=(a22*b04-a21*b05-a23*b03)*det
    o[4]=(a12*b08-a10*b11-a13*b07)*det; o[5]=(a00*b11-a02*b08+a03*b07)*det; o[6]=(a32*b02-a30*b05-a33*b01)*det; o[7]=(a20*b05-a22*b02+a23*b01)*det
    o[8]=(a10*b10-a11*b08+a13*b06)*det; o[9]=(a01*b08-a00*b10-a03*b06)*det; o[10]=(a30*b04-a31*b02+a33*b00)*det; o[11]=(a21*b02-a20*b04-a23*b00)*det
    o[12]=(a11*b07-a10*b09-a12*b06)*det; o[13]=(a00*b09-a01*b07+a02*b06)*det; o[14]=(a31*b01-a30*b03-a32*b00)*det; o[15]=(a20*b03-a21*b01+a22*b00)*det
    return o },
  quatFromMat(m) {
    const t = m[0]+m[5]+m[10]; let x,y,z,w
    if (t > 0) { const s = Math.sqrt(t+1)*2; w=0.25*s; x=(m[6]-m[9])/s; y=(m[8]-m[2])/s; z=(m[1]-m[4])/s }
    else if (m[0] > m[5] && m[0] > m[10]) { const s = Math.sqrt(1+m[0]-m[5]-m[10])*2; w=(m[6]-m[9])/s; x=0.25*s; y=(m[4]+m[1])/s; z=(m[8]+m[2])/s }
    else if (m[5] > m[10]) { const s = Math.sqrt(1+m[5]-m[0]-m[10])*2; w=(m[8]-m[2])/s; x=(m[4]+m[1])/s; y=0.25*s; z=(m[9]+m[6])/s }
    else { const s = Math.sqrt(1+m[10]-m[0]-m[5])*2; w=(m[1]-m[4])/s; x=(m[8]+m[2])/s; y=(m[9]+m[6])/s; z=0.25*s }
    return [x,y,z,w] },
  slerp(a, b, t) {
    let [ax,ay,az,aw]=a, [bx,by,bz,bw]=b
    let d = ax*bx+ay*by+az*bz+aw*bw
    if (d < 0) { bx=-bx; by=-by; bz=-bz; bw=-bw; d=-d }
    if (d > 0.9995) { const o=[ax+(bx-ax)*t,ay+(by-ay)*t,az+(bz-az)*t,aw+(bw-aw)*t]; const l=Math.hypot(...o)||1; return o.map(v=>v/l) }
    const th = Math.acos(d), s = Math.sin(th), s0 = Math.sin((1-t)*th)/s, s1 = Math.sin(t*th)/s
    return [ax*s0+bx*s1, ay*s0+by*s1, az*s0+bz*s1, aw*s0+bw*s1] },
  axisAngle(axis, rad) {
    const l = Math.hypot(...axis) || 1, [x,y,z] = axis.map(v=>v/l), h = rad/2, s = Math.sin(h)
    return [x*s, y*s, z*s, Math.cos(h)] },
  qmul(a, b) { // a then b, glTF order (a*b)
    const [ax,ay,az,aw]=a, [bx,by,bz,bw]=b
    return [aw*bx+ax*bw+ay*bz-az*by, aw*by-ax*bz+ay*bw+az*bx, aw*bz+ax*by-ay*bx+az*bw, aw*bw-ax*bx-ay*by-az*bz] },
}

export { m4 }

export async function loadBody(file) {
  const g = await openGlb(file)
  const j = g.json
  const skin = j.skins[0]
  const ibm = skin.inverseBindMatrices !== undefined ? g.accessor(skin.inverseBindMatrices) : null
  const nodeParent = new Map()
  j.nodes.forEach((n, i) => (n.children || []).forEach(c => nodeParent.set(c, i)))
  const localOf = (i) => {
    const n = j.nodes[i]
    if (n.matrix) return Float64Array.from(n.matrix)
    return m4.fromTRS(n.translation || [0,0,0], n.rotation || [0,0,0,1], n.scale || [1,1,1])
  }
  const world = new Array(j.nodes.length)
  const roots = (j.scenes?.[j.scene ?? 0]?.nodes) || j.nodes.map((_,i)=>i).filter(i=>!nodeParent.has(i))
  const walk = (i, pm) => { const w = m4.mul(pm, localOf(i)); world[i] = w; (j.nodes[i].children||[]).forEach(c => walk(c, w)) }
  roots.forEach(r => walk(r, m4.ident()))
  for (let i = 0; i < j.nodes.length; i++) if (!world[i]) world[i] = m4.ident()

  const joints = skin.joints.map((nodeIdx, ji) => ({
    ji, node: nodeIdx, name: j.nodes[nodeIdx].name,
    parent: nodeParent.has(nodeIdx) ? nodeParent.get(nodeIdx) : null,
    world: world[nodeIdx],
    ibm: ibm ? Array.from(ibm.subarray(ji*16, ji*16+16)) : null,
  }))
  const byNode = new Map(joints.map(o => [o.node, o]))
  const byName = new Map(joints.map(o => [o.name, o]))

  const meshes = []
  j.nodes.forEach((n, ni) => {
    if (n.mesh === undefined || n.skin === undefined) return
    for (const [pi, p] of j.meshes[n.mesh].primitives.entries()) {
      const A = p.attributes
      if (A.POSITION === undefined || A.JOINTS_0 === undefined || A.WEIGHTS_0 === undefined) continue
      const P = g.accessor(A.POSITION), nv = P.length / 3
      const sets = [[A.JOINTS_0, A.WEIGHTS_0]]
      if (A.JOINTS_1 !== undefined && A.WEIGHTS_1 !== undefined) sets.push([A.JOINTS_1, A.WEIGHTS_1])
      const k = sets.length * 4
      const J = new Uint16Array(nv*k), W = new Float64Array(nv*k)
      sets.forEach(([ja, wa], s) => { const jj = g.accessor(ja), ww = g.accessor(wa)
        for (let v = 0; v < nv; v++) for (let c = 0; c < 4; c++) { J[v*k+s*4+c] = jj[v*4+c]; W[v*k+s*4+c] = ww[v*4+c] } })
      const T = p.indices !== undefined ? Uint32Array.from(g.accessor(p.indices)) : Uint32Array.from({length:nv},(_,i)=>i)
      const rawSum = new Float64Array(nv)
      for (let v = 0; v < nv; v++) { let s = 0; for (let c = 0; c < k; c++) s += W[v*k+c]; rawSum[v] = s
        if (s > 0) for (let c = 0; c < k; c++) W[v*k+c] /= s }
      meshes.push({ node: ni, name: n.name || j.meshes[n.mesh].name, P, T, J, W, k, n: nv, rawSum })
    }
  })
  return { file, json: j, joints, byNode, byName, meshes, skin, roots, world, nodeParent, localOf }
}

/** Rest bone segments: joint position to the mean of its child joint positions. */
export function restSegments(body) {
  const segs = new Map()
  for (const jt of body.joints) {
    const a = [jt.world[12], jt.world[13], jt.world[14]]
    const kids = (body.json.nodes[jt.node].children || []).map(c => body.byNode.get(c)).filter(Boolean)
    let b
    if (kids.length) { let x=0,y=0,z=0; for (const kd of kids) { x+=kd.world[12]; y+=kd.world[13]; z+=kd.world[14] } b = [x/kids.length,y/kids.length,z/kids.length] }
    else if (jt.parent !== null && body.byNode.get(jt.parent)) { const p = body.byNode.get(jt.parent).world; b = [2*a[0]-p[12], 2*a[1]-p[13], 2*a[2]-p[14]] }
    else b = a
    segs.set(jt.ji, { a, b })
  }
  return segs
}

export function distToSegment(p, a, b) {
  const ab = [b[0]-a[0],b[1]-a[1],b[2]-a[2]], ap = [p[0]-a[0],p[1]-a[1],p[2]-a[2]]
  const L = ab[0]*ab[0]+ab[1]*ab[1]+ab[2]*ab[2]
  let t = L > 0 ? (ap[0]*ab[0]+ap[1]*ab[1]+ap[2]*ab[2])/L : 0
  t = Math.max(0, Math.min(1, t))
  return Math.hypot(p[0]-(a[0]+ab[0]*t), p[1]-(a[1]+ab[1]*t), p[2]-(a[2]+ab[2]*t))
}

export async function loadClip(file) {
  const g = await openGlb(file)
  const j = g.json
  const anim = j.animations[0]
  const tracks = new Map()
  let duration = 0
  for (const ch of anim.channels) {
    const name = j.nodes[ch.target.node].name
    const s = anim.samplers[ch.sampler]
    const times = Array.from(g.accessor(s.input))
    const values = Array.from(g.accessor(s.output))
    duration = Math.max(duration, times[times.length-1] || 0)
    if (!tracks.has(name)) tracks.set(name, {})
    tracks.get(name)[ch.target.path] = { times, values, interpolation: s.interpolation || 'LINEAR' }
  }
  return { file, name: anim.name, tracks, duration, nodeNames: j.nodes.map(n=>n.name) }
}

function sample(track, t, isQuat) {
  const { times, values } = track, n = isQuat ? 4 : 3
  if (!times.length) return null
  if (t <= times[0]) return values.slice(0, n)
  if (t >= times[times.length-1]) return values.slice((times.length-1)*n)
  if (track.interpolation === 'STEP') {
    let i = 0; while (i < times.length-1 && times[i+1] <= t) i++
    return values.slice(i*n, i*n+n)
  }
  let i = 0; while (i < times.length-1 && times[i+1] < t) i++
  const u = (t - times[i]) / ((times[i+1] - times[i]) || 1)
  const a = values.slice(i*n, i*n+n), b = values.slice((i+1)*n, (i+1)*n+n)
  if (isQuat) return m4.slerp(a, b, u)
  return a.map((v, k) => v + (b[k]-v)*u)
}

/** Local matrix per body node at clip time t; nodes the clip does not name keep their rest transform. */
export function poseLocals(body, clip, t) {
  const out = new Map()
  body.json.nodes.forEach((n, i) => {
    const tr = clip && clip.tracks.get(n.name)
    if (!tr) { out.set(i, body.localOf(i)); return }
    const rest = body.localOf(i)
    let trans = n.translation || [rest[12], rest[13], rest[14]]
    let rot = n.rotation || m4.quatFromMat(rest)
    let scale = n.scale || [1,1,1]
    if (n.matrix) { trans = [rest[12], rest[13], rest[14]]; rot = m4.quatFromMat(rest) }
    const T = tr.translation && sample(tr.translation, t, false)
    const R = tr.rotation && sample(tr.rotation, t, true)
    const S = tr.scale && sample(tr.scale, t, false)
    if (T) trans = T
    if (R && R.some(v => Math.abs(v) > 1e-9)) rot = R
    if (S) scale = S
    out.set(i, m4.fromTRS(trans, rot, scale))
  })
  return out
}

export function worldFromLocals(body, locals) {
  const world = new Array(body.json.nodes.length)
  const walk = (i, pm) => { const w = m4.mul(pm, locals.get(i) || body.localOf(i)); world[i] = w; (body.json.nodes[i].children||[]).forEach(c => walk(c, w)) }
  body.roots.forEach(r => walk(r, m4.ident()))
  for (let i = 0; i < world.length; i++) if (!world[i]) world[i] = m4.ident()
  return world
}

export function jointMatrices(body, world) {
  return body.joints.map(jt => jt.ibm ? m4.mul(world[jt.node], Float64Array.from(jt.ibm)) : world[jt.node])
}

export function skinMesh(mesh, jointMats, out) {
  const pos = out || new Float64Array(mesh.n*3)
  for (let v = 0; v < mesh.n; v++) {
    const x = mesh.P[v*3], y = mesh.P[v*3+1], z = mesh.P[v*3+2]
    let px=0, py=0, pz=0
    for (let c = 0; c < mesh.k; c++) {
      const w = mesh.W[v*mesh.k+c]; if (w === 0) continue
      const M = jointMats[mesh.J[v*mesh.k+c]]; if (!M) continue
      px += w*(M[0]*x+M[4]*y+M[8]*z+M[12]); py += w*(M[1]*x+M[5]*y+M[9]*z+M[13]); pz += w*(M[2]*x+M[6]*y+M[10]*z+M[14])
    }
    pos[v*3]=px; pos[v*3+1]=py; pos[v*3+2]=pz
  }
  return pos
}

/** Unique edges and triangles of a mesh, plus rest lengths/areas/normals. */
export function meshTopology(mesh) {
  const tri = []
  for (let i = 0; i < mesh.T.length; i += 3) tri.push([mesh.T[i], mesh.T[i+1], mesh.T[i+2]])
  const edgeMap = new Map()
  for (const [a,b,c] of tri) for (const [p,q] of [[a,b],[b,c],[c,a]]) {
    const k = p < q ? p+':'+q : q+':'+p
    let e = edgeMap.get(k)
    if (!e) { e = { a: Math.min(p,q), b: Math.max(p,q), tris: 0 }; edgeMap.set(k, e) }
    e.tris++
  }
  const edges = [...edgeMap.values()]
  const P = mesh.P
  const restLen = new Float64Array(edges.length)
  edges.forEach((e, i) => { restLen[i] = Math.hypot(P[e.a*3]-P[e.b*3], P[e.a*3+1]-P[e.b*3+1], P[e.a*3+2]-P[e.b*3+2]) })
  const restArea = new Float64Array(tri.length)
  const restNrm = new Float64Array(tri.length*3)
  tri.forEach(([a,b,c], i) => {
    const ux=P[b*3]-P[a*3], uy=P[b*3+1]-P[a*3+1], uz=P[b*3+2]-P[a*3+2]
    const vx=P[c*3]-P[a*3], vy=P[c*3+1]-P[a*3+1], vz=P[c*3+2]-P[a*3+2]
    const nx=uy*vz-uz*vy, ny=uz*vx-ux*vz, nz=ux*vy-uy*vx
    const l = Math.hypot(nx,ny,nz) || 1
    restArea[i] = l/2; restNrm[i*3]=nx/l; restNrm[i*3+1]=ny/l; restNrm[i*3+2]=nz/l
  })
  return { tri, edges, restLen, restArea, restNrm, boundary: edges.filter(e=>e.tris===1) }
}
