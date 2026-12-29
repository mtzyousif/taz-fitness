// Derive a whole-body skin shell from the muscle surface.
//
// The body ships skin only on the head, the hands and the feet; everywhere else it is muscle,
// tendon and bone, because it is an anatomy model. This builds the missing surface: take the
// muscle mesh, push every vertex out along its own normal, weld across the muscle islands,
// smooth the result so the crevices fill rather than stretch, and drop the triangles over the
// regions the model already skins so the head, hands and feet keep their own surfaces.
//
// It binds to the same skeleton with the same skin indices and weights, so it deforms with the
// clip exactly as the body does. Nothing here reads a clip or a scene: geometry in, geometry out.
//
// Parameters that produced the accepted frames (card size, 378x320, 269 px body):
//   offset 0.006 m, smoothing 2 passes at lambda 0.5, existing skin kept.
// Measured on human-muscle-rig 1.2.0: 136,328 triangles at the muscle primitive's resolution,
// which is a number to decimate before shipping.

// A structural type rather than an import of three, so this compiles in a checkout that has no
// three types installed and can be unit-tested in plain Node. A THREE.BufferGeometry satisfies it.
export interface BufferGeometryLike {
  attributes: Record<string, unknown>;
  index: { array: ArrayLike<number>; count: number } | null;
  clone(): BufferGeometryLike;
  computeVertexNormals(): void;
  setIndex(index: number[]): void;
}

export interface ShellOptions {
  /** metres a vertex is pushed out along its own normal; 0.005-0.007 on this body */
  offset?: number;
  /** Laplacian passes; 2 is enough to fill the linea alba without softening the silhouette */
  smoothing?: number;
  /** how much of the neighbour average each pass takes, 0 to 1 */
  lambda?: number;
  /** weld cell in metres: vertices closer than this are treated as one */
  weldCell?: number;
  /** bone-name prefix pattern whose dominant-weighted vertices are left to the model's own skin */
  skipBonePattern?: RegExp;
  /** bone names by skeleton index, required when skipBonePattern is set */
  boneNames?: string[];
}

export interface ShellResult {
  geometry: BufferGeometryLike;
  triangles: number;
  weldedVertices: number;
  skippedTriangles: number;
}

const DEFAULT_SKIP = /^(head|neck_02|hand_|index_|middle_|ring_|little_|thumb_|foot_|toes_)/;

/**
 * Build the shell. The input geometry must carry position, normal, skinIndex and skinWeight -
 * a skinned muscle primitive has all four.
 */
export function deriveSkinShell(src: BufferGeometryLike, opts: ShellOptions = {}): ShellResult {
  const offset = opts.offset ?? 0.006;
  const passes = opts.smoothing ?? 2;
  const lambda = opts.lambda ?? 0.5;
  const cell = opts.weldCell ?? 0.0015;
  const skip = opts.skipBonePattern ?? DEFAULT_SKIP;

  const geo = src.clone();
  const pos = geo.attributes.position as unknown as { count: number; getX(i: number): number; getY(i: number): number; getZ(i: number): number; setXYZ(i: number, x: number, y: number, z: number): void; needsUpdate: boolean };
  const nor = geo.attributes.normal as unknown as { getX(i: number): number; getY(i: number): number; getZ(i: number): number };

  for (let i = 0; i < pos.count; i++) {
    pos.setXYZ(i, pos.getX(i) + nor.getX(i) * offset, pos.getY(i) + nor.getY(i) * offset, pos.getZ(i) + nor.getZ(i) * offset);
  }

  // weld: the muscles are separate islands, so smoothing needs to see them as one surface
  const n = pos.count;
  const canon = new Int32Array(n);
  const seen = new Map<string, number>();
  for (let i = 0; i < n; i++) {
    const k = `${Math.round(pos.getX(i) / cell)}|${Math.round(pos.getY(i) / cell)}|${Math.round(pos.getZ(i) / cell)}`;
    const at = seen.get(k);
    if (at === undefined) { seen.set(k, i); canon[i] = i; } else canon[i] = at;
  }

  const adj = new Map<number, number[]>();
  const index = geo.index ? geo.index.array : null;
  const link = (a: number, b: number) => {
    let l = adj.get(a);
    if (!l) { l = []; adj.set(a, l); }
    l.push(b);
  };
  if (index) {
    for (let t = 0; t < index.length; t += 3) {
      const a = canon[index[t]], b = canon[index[t + 1]], c = canon[index[t + 2]];
      link(a, b); link(b, a); link(b, c); link(c, b); link(c, a); link(a, c);
    }
  }

  const px = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { px[i * 3] = pos.getX(i); px[i * 3 + 1] = pos.getY(i); px[i * 3 + 2] = pos.getZ(i); }
  for (let pass = 0; pass < passes; pass++) {
    const next = px.slice();
    for (const [a, list] of adj) {
      if (!list.length) continue;
      let sx = 0, sy = 0, sz = 0;
      for (const b of list) { sx += px[b * 3]; sy += px[b * 3 + 1]; sz += px[b * 3 + 2]; }
      const k = 1 / list.length;
      next[a * 3] = px[a * 3] * (1 - lambda) + sx * k * lambda;
      next[a * 3 + 1] = px[a * 3 + 1] * (1 - lambda) + sy * k * lambda;
      next[a * 3 + 2] = px[a * 3 + 2] * (1 - lambda) + sz * k * lambda;
    }
    px.set(next);
  }
  for (let i = 0; i < n; i++) pos.setXYZ(i, px[i * 3], px[i * 3 + 1], px[i * 3 + 2]);
  pos.needsUpdate = true;
  geo.computeVertexNormals();

  // the model's own skin wins where it exists: drop shell triangles dominated by those bones
  let skipped = 0;
  const si = geo.attributes.skinIndex as unknown as { getComponent(i: number, k: number): number } | undefined;
  const sw = geo.attributes.skinWeight as unknown as { getComponent(i: number, k: number): number } | undefined;
  if (opts.boneNames && si && sw && geo.index) {
    const names = opts.boneNames;
    const skipVert = new Uint8Array(n);
    for (let i = 0; i < n; i++) {
      let best = -1, bw = -1;
      for (let k = 0; k < 4; k++) {
        const w = sw.getComponent(i, k);
        if (w > bw) { bw = w; best = si.getComponent(i, k); }
      }
      skipVert[i] = best >= 0 && skip.test(names[best] ?? '') ? 1 : 0;
    }
    const idx = geo.index.array as ArrayLike<number>;
    const keep: number[] = [];
    for (let t = 0; t < idx.length; t += 3) {
      const a = idx[t], b = idx[t + 1], c = idx[t + 2];
      if (skipVert[a] && skipVert[b] && skipVert[c]) { skipped++; continue; }
      keep.push(a, b, c);
    }
    geo.setIndex(keep);
  }

  const triangles = geo.index ? geo.index.count / 3 : n / 3;
  return { geometry: geo, triangles, weldedVertices: seen.size, skippedTriangles: skipped };
}
