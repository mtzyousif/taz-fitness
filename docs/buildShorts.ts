/**
 * The shorts, extracted from components/taz/anatomy-viewer.tsx for porting to another body.
 *
 * This is the shipped implementation, unchanged apart from the wrapper: it was a closure inside a
 * React component and is now a plain function. Dependencies are `three` and the GARMENT_MATERIAL
 * below. Nothing else in the viewer is needed - no UVs, no textures, no imported garment asset.
 *
 * Read docs/anatomy-findings.md ("Porting the shorts") for the three assumptions that are specific
 * to the body this was written for, and change those three before aiming it at a new mesh.
 */

import * as THREE from "three"

/** the material the shorts are drawn with (was GARMENT_MATERIAL in the viewer) */
export const GARMENT_MATERIAL = new THREE.MeshStandardMaterial({
  color: "#4d5560",
  roughness: 0.78,
  metalness: 0.0,
  side: THREE.DoubleSide,
  polygonOffset: true,
  polygonOffsetFactor: -2,
  polygonOffsetUnits: -2,
})

function buildShorts(skin: THREE.SkinnedMesh): THREE.SkinnedMesh | null {
  const geometry = skin.geometry as THREE.BufferGeometry
  const position = geometry.getAttribute("position")
  const normal = geometry.getAttribute("normal")
  const index = geometry.getIndex()
  const skinIndex = geometry.getAttribute("skinIndex")
  const skinWeight = geometry.getAttribute("skinWeight")
  if (!position || !normal || !index || !skinIndex || !skinWeight) return null
  // the hip band, in the model's own metres: waist just above the iliac crest, hem on the lower
  // third of the thigh so it reads as a compression short rather than underwear
  const waist = 1.02
  const hem = 0.55
  const lift = 0.012
  const flange = 0.006
  const triCount = index.count / 3
  const tri = new Int32Array(triCount * 3)
  for (let t = 0; t < triCount; t += 1) {
    tri[t * 3] = index.getX(t * 3)
    tri[t * 3 + 1] = index.getX(t * 3 + 1)
    tri[t * 3 + 2] = index.getX(t * 3 + 2)
  }
  // A height band alone also catches the hands: at rest they hang inside the hip band's height,
  // and they were being dressed in fabric, which is why they rendered black. A triangle is only
  // garment if the bone that drives it is a hip or leg bone.
  const armJoint = new Set<number>()
  skin.skeleton.bones.forEach((bone, i) => {
    if (/hand|finger|phalanx|metacarpal|carpal|radius|ulna|humerus|clavicle|thumb/i.test(bone.name)) armJoint.add(i)
  })
  const dominantJoint = (v: number) => {
    let best = 0
    let bestW = -1
    for (let k = 0; k < 4; k += 1) {
      const w = skinWeight.getComponent(v, k)
      if (w > bestW) { bestW = w; best = skinIndex.getComponent(v, k) }
    }
    return best
  }
  const on = new Uint8Array(triCount)
  for (let t = 0; t < triCount; t += 1) {
    const a = tri[t * 3], b = tri[t * 3 + 1], c = tri[t * 3 + 2]
    const cy = (position.getY(a) + position.getY(b) + position.getY(c)) / 3
    if (cy < hem || cy > waist) continue
    if (armJoint.has(dominantJoint(a)) || armJoint.has(dominantJoint(b)) || armJoint.has(dominantJoint(c))) continue
    on[t] = 1
  }
  // The body is 40 separate patches whose boundary vertices are coincident but are different
  // vertices, so an edge along a patch seam has only one triangle in index space and looked like a
  // free boundary. Every such seam then got a hem ring dropped onto the skin - a degenerate strip
  // lying exactly on the surface, z-fighting with it, which is the thin line along every patch
  // boundary. Weld by position for the edge map only, so a seam edge counts as shared and only the
  // real hem and waist are boundaries. Nothing is merged; the count is unchanged.
  const canon = new Int32Array(position.count)
  const canonRep: number[] = []
  {
    const cell = 0.002
    const grid = new Map<string, number>()
    for (let v = 0; v < position.count; v += 1) {
      const k = `${Math.round(position.getX(v) / cell)},${Math.round(position.getY(v) / cell)},${Math.round(position.getZ(v) / cell)}`
      const seen = grid.get(k)
      if (seen === undefined) {
        grid.set(k, canonRep.length)
        canon[v] = canonRep.length
        canonRep.push(v)
      } else {
        canon[v] = seen
      }
    }
  }
  // neighbour table over edges, so the selection can be closed and the boundary found
  const edgeMap = new Map<number, number[]>()
  const edgeKey = (a: number, b: number) => { const x = canon[a], y = canon[b]; return x < y ? x * 1000003 + y : y * 1000003 + x }
  for (let t = 0; t < triCount; t += 1) {
    for (let e = 0; e < 3; e += 1) {
      const k = edgeKey(tri[t * 3 + e], tri[t * 3 + ((e + 1) % 3)])
      const list = edgeMap.get(k)
      if (list) list.push(t)
      else edgeMap.set(k, [t])
    }
  }
  const neighbours = (t: number): number[] => {
    const out: number[] = []
    for (let e = 0; e < 3; e += 1) {
      const list = edgeMap.get(edgeKey(tri[t * 3 + e], tri[t * 3 + ((e + 1) % 3)]))
      if (list) for (const n of list) if (n !== t) out.push(n)
    }
    return out
  }
  // close the selection: a hole smaller than a triangle pair is a tear, not a design
  for (let pass = 0; pass < 3; pass += 1) {
    const add: number[] = []
    for (let t = 0; t < triCount; t += 1) {
      if (on[t]) continue
      const cy = (position.getY(tri[t * 3]) + position.getY(tri[t * 3 + 1]) + position.getY(tri[t * 3 + 2])) / 3
      if (cy < hem - 0.05 || cy > waist + 0.03) continue
      if (armJoint.has(dominantJoint(tri[t * 3])) || armJoint.has(dominantJoint(tri[t * 3 + 1])) || armJoint.has(dominantJoint(tri[t * 3 + 2]))) continue
      let shared = 0
      for (const n of neighbours(t)) if (on[n]) shared += 1
      if (shared >= 2) add.push(t)
    }
    if (!add.length) break
    for (const t of add) on[t] = 1
  }
  const keep = new Uint8Array(position.count)
  for (let t = 0; t < triCount; t += 1) {
    if (!on[t]) continue
    keep[tri[t * 3]] = 1
    keep[tri[t * 3 + 1]] = 1
    keep[tri[t * 3 + 2]] = 1
  }
  // The offset direction is a field over the whole region, not each vertex's own normal.
  //
  // A per-vertex normal at a patch seam points along its own patch, so two neighbours either side
  // of a seam can point away from each other and the two sheets cross; the skin then shows through
  // the gap as a bright line along every seam, which is exactly what the figure did. Averaging the
  // normal across the selected vertices' neighbours gives one continuous direction over the region,
  // so neighbours agree and the sheets stay parallel. Six passes is enough to carry a seam while
  // keeping the crease at the hip, which a heavier smooth would round away.
  const smoothNormal = new Float32Array(position.count * 3)
  for (let v = 0; v < position.count; v += 1) {
    smoothNormal[v * 3] = normal.getX(v)
    smoothNormal[v * 3 + 1] = normal.getY(v)
    smoothNormal[v * 3 + 2] = normal.getZ(v)
  }
  const adjacency: number[][] = Array.from({ length: position.count }, () => [])
  for (let t = 0; t < triCount; t += 1) {
    if (!on[t]) continue
    for (let e = 0; e < 3; e += 1) {
      const a = tri[t * 3 + e]
      const b = tri[t * 3 + ((e + 1) % 3)]
      adjacency[a].push(b)
      adjacency[b].push(a)
    }
  }
  // Adjacency has to cross the body's patch seams, or the smoothing stops exactly where the defect
  // is. The fitted body is 40 disconnected patches whose boundary vertices are coincident to under
  // a millimetre but are separate vertices sharing no triangle - so a triangle-graph neighbourhood
  // never leaves its own patch, two coincident garment vertices get two different directions, and
  // the sheets part along every seam. That parting is the orange line. Weld by position for the
  // adjacency only: no vertex is merged and the count stays put.
  {
    const cell = 0.002
    const grid = new Map<string, number[]>()
    for (let v = 0; v < position.count; v += 1) {
      if (!keep[v]) continue
      const k = `${Math.round(position.getX(v) / cell)},${Math.round(position.getY(v) / cell)},${Math.round(position.getZ(v) / cell)}`
      const list = grid.get(k)
      if (list) list.push(v)
      else grid.set(k, [v])
    }
    for (const list of grid.values()) {
      if (list.length < 2) continue
      for (let i = 0; i < list.length; i += 1) {
        for (let j = i + 1; j < list.length; j += 1) {
          adjacency[list[i]].push(list[j])
          adjacency[list[j]].push(list[i])
        }
      }
    }
  }
  const scratch = new Float32Array(position.count * 3)
  for (let pass = 0; pass < 6; pass += 1) {
    for (let v = 0; v < position.count; v += 1) {
      if (!keep[v]) continue
      let x = smoothNormal[v * 3]
      let y = smoothNormal[v * 3 + 1]
      let z = smoothNormal[v * 3 + 2]
      let n = 1
      for (const w of adjacency[v]) {
        x += smoothNormal[w * 3]
        y += smoothNormal[w * 3 + 1]
        z += smoothNormal[w * 3 + 2]
        n += 1
      }
      const len = Math.hypot(x / n, y / n, z / n) || 1
      scratch[v * 3] = x / n / len
      scratch[v * 3 + 1] = y / n / len
      scratch[v * 3 + 2] = z / n / len
    }
    for (let v = 0; v < position.count; v += 1) {
      if (!keep[v]) continue
      smoothNormal[v * 3] = scratch[v * 3]
      smoothNormal[v * 3 + 1] = scratch[v * 3 + 1]
      smoothNormal[v * 3 + 2] = scratch[v * 3 + 2]
    }
  }
  // A smoothed direction can still be nearly tangential to the skin where the surface folds, and a
  // tangential push leaves the fabric at skin height. Floor: whatever the direction, the fabric has
  // to stand at least this far out along the skin's own normal.
  const floor = 0.004
  // vertices: the shell's own, pushed out along the normal, plus a flange ring at the boundary
  const pos: number[] = []
  const nor: number[] = []
  const sIdx: number[] = []
  const sWgt: number[] = []
  const map = new Map<number, number>()
  const emit = (v: number, extra: number) => {
    const i = pos.length / 3
    isHem.push(false)
    let ox = smoothNormal[v * 3] * (lift + extra)
    let oy = smoothNormal[v * 3 + 1] * (lift + extra)
    let oz = smoothNormal[v * 3 + 2] * (lift + extra)
    const along = ox * normal.getX(v) + oy * normal.getY(v) + oz * normal.getZ(v)
    const need = floor + extra
    if (along < need) {
      const add = need - along
      ox += normal.getX(v) * add
      oy += normal.getY(v) * add
      oz += normal.getZ(v) * add
    }
    pos.push(
      position.getX(v) + ox,
      position.getY(v) + oy,
      position.getZ(v) + oz,
    )
    // The smoothed direction, not the vertex's own normal. Two coincident twins on either side of a
    // patch boundary carry two different normals, so the fabric shaded with a hard crease along
    // exactly those boundaries - a bright line under the warm key that read as a tear. Same normal
    // for both twins and the crease goes.
    nor.push(smoothNormal[v * 3], smoothNormal[v * 3 + 1], smoothNormal[v * 3 + 2])
    sIdx.push(skinIndex.getX(v), skinIndex.getY(v), skinIndex.getZ(v), skinIndex.getW(v))
    sWgt.push(skinWeight.getX(v), skinWeight.getY(v), skinWeight.getZ(v), skinWeight.getW(v))
    return i
  }
  const main = (v: number) => {
    let i = map.get(v)
    if (i === undefined) { i = emit(v, 0); map.set(v, i) }
    return i
  }
  const flangeVert = new Map<number, number>()
  const isHem: boolean[] = []
  // The hem is closed against the body, not given a lip that stands off it. A lip extruded further
  // out than the fabric leaves a 12 mm deep slot between the fabric edge and the skin, and at a
  // grazing angle the skin inside that slot is lit and reads as a bright orange outline along every
  // edge - which is what the shorts were doing. Dropping the edge ring back onto the skin surface
  // closes the slot, so the fabric meets the body instead of hovering over it.
  const lip = (v: number) => {
    let i = flangeVert.get(v)
    if (i === undefined) {
      i = pos.length / 3
      isHem.push(true)
      pos.push(position.getX(v), position.getY(v), position.getZ(v))
      nor.push(normal.getX(v), normal.getY(v), normal.getZ(v))
      sIdx.push(skinIndex.getX(v), skinIndex.getY(v), skinIndex.getZ(v), skinIndex.getW(v))
      sWgt.push(skinWeight.getX(v), skinWeight.getY(v), skinWeight.getZ(v), skinWeight.getW(v))
      flangeVert.set(v, i)
    }
    return i
  }
  const outIndex: number[] = []
  for (let t = 0; t < triCount; t += 1) {
    if (!on[t]) continue
    outIndex.push(main(tri[t * 3]), main(tri[t * 3 + 1]), main(tri[t * 3 + 2]))
  }
  // boundary edges: an edge of a kept triangle whose other face was not kept
  for (const [k, list] of edgeMap) {
    const kept = list.filter((t) => on[t]).length
    if (kept !== 1 || list.length !== 2) continue
    const a = canonRep[Math.floor(k / 1000003)]
    const b = canonRep[k - Math.floor(k / 1000003) * 1000003]
    if (!keep[a] || !keep[b]) continue
    const a1 = main(a), b1 = main(b), a2 = lip(a), b2 = lip(b)
    outIndex.push(a1, b1, b2, a1, b2, a2)
  }
  // Clearance pass: a constant lift is not enough, because the skin is not flat. Where two of the
  // body's patches meet at a small angle the surface is a ridge, and a sheet offset along a smoothed
  // direction cuts the corner across it - the skin then pokes through the fabric in a line along
  // every patch boundary, which is what the shorts were doing. So measure instead of assuming: for
  // every garment vertex, find the nearest skin vertex and push out along that direction until the
  // gap is at least CLEAR. Two passes, because moving one vertex can change which skin vertex is
  // nearest. The hem ring is exempt: it is meant to sit on the skin.
  if (outIndex.length) {
    const CLEAR = 0.008
    const cell = 0.02
    const key = (x: number, y: number, z: number) => `${Math.round(x / cell)},${Math.round(y / cell)},${Math.round(z / cell)}`
    const grid = new Map<string, number[]>()
    for (let v = 0; v < position.count; v += 1) {
      const k = key(position.getX(v), position.getY(v), position.getZ(v))
      const list = grid.get(k)
      if (list) list.push(v)
      else grid.set(k, [v])
    }
    const garmentCount = pos.length / 3
    for (let pass = 0; pass < 2; pass += 1) {
      for (let i = 0; i < garmentCount; i += 1) {
        if (isHem[i]) continue
        const gx = pos[i * 3], gy = pos[i * 3 + 1], gz = pos[i * 3 + 2]
        const cx = Math.round(gx / cell), cy = Math.round(gy / cell), cz = Math.round(gz / cell)
        let best = -1
        let bestD2 = Infinity
        for (let dx = -1; dx <= 1; dx += 1) {
          for (let dy = -1; dy <= 1; dy += 1) {
            for (let dz = -1; dz <= 1; dz += 1) {
              const list = grid.get(`${cx + dx},${cy + dy},${cz + dz}`)
              if (!list) continue
              for (const v of list) {
                const ex = position.getX(v) - gx
                const ey = position.getY(v) - gy
                const ez = position.getZ(v) - gz
                const d2 = ex * ex + ey * ey + ez * ez
                if (d2 < bestD2) { bestD2 = d2; best = v }
              }
            }
          }
        }
        if (best < 0) continue
        const d = Math.sqrt(bestD2)
        if (d >= CLEAR || d < 1e-6) continue
        const k = (CLEAR - d) / d
        pos[i * 3] += (gx - position.getX(best)) * k
        pos[i * 3 + 1] += (gy - position.getY(best)) * k
        pos[i * 3 + 2] += (gz - position.getZ(best)) * k
      }
    }
  }
  if (!outIndex.length) return null
  const out = new THREE.BufferGeometry()
  out.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3))
  out.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3))
  out.setAttribute("skinIndex", new THREE.Uint16BufferAttribute(sIdx, 4))
  out.setAttribute("skinWeight", new THREE.Float32BufferAttribute(sWgt, 4))
  out.setIndex(outIndex)
  const mesh = new THREE.SkinnedMesh(out, GARMENT_MATERIAL)
  mesh.name = "shorts"
  mesh.bind(skin.skeleton, skin.bindMatrix)
  mesh.frustumCulled = false
  mesh.renderOrder = 2
  mesh.userData.anatomy = "garment"
  return mesh
}
