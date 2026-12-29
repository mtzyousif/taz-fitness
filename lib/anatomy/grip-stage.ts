// The grip stage: one place that puts a prop in a posed hand and closes the fingers on it.
//
// Callable from the app's viewer and from a headless harness with the same arguments: a posed
// skeleton (world matrices by bone name), a prop's sidecar, and the body's own anchors from
// human-muscle-rig's meta. It does not read a scene, a clip or a mixer - the caller runs those
// and hands it the result, which is what lets two callers share one stage.
//
// Order the caller must keep (three.js): mixer.update -> updateMatrixWorld -> this stage -> render.
//
// Matrices are column-major Float32Array(16), the same layout three.js uses, so a caller can
// pass Matrix4.elements in and use the returned prop matrix with Matrix4.fromArray.

import { GripStageError } from './grip-errors';

export type AnchorName = 'palm_r' | 'palm_l' | string;

/** One hold, as the equipment sidecar carries it. */
export interface GripAnchor {
  anchor: AnchorName;
  /** 'palm_along' is a handle (the prop's axis is the anchor's along line, through the anchor point).
   *  'palm_cross' is a bell (the axis is perpendicular to the palm's along line and its back normal). */
  axis: 'palm_along' | 'palm_cross';
  /** metres */
  radius: number;
  /** metres; a bell's height or a handle's length, optional */
  height?: number;
  /** metres of extra gap between the palm and the surface */
  clearance?: number;
}

/** A prop file's sidecar. */
export interface PropSidecar {
  id: string;
  kind: string;
  grip: { primary: GripAnchor; secondary?: GripAnchor };
  contact?: { floor?: { point: number[]; normal: number[] } };
  mount?: Record<string, unknown>;
}

/** One anchor from the body's meta.anchors, in the joint's own frame. */
export interface AnchorDef {
  joint: string;
  offset: number[];
  along?: number[];
  back?: number[];
  facing?: number[];
}

export interface PosedSkeleton {
  /** world matrix per bone name, column-major, as posed for this frame */
  world: Map<string, ArrayLike<number>>;
}

export interface FingerSolveRequest {
  /** prop triangles in the skeleton's frame: [x,y,z, x,y,z, ...] */
  tris: number[];
  /** the recipe id MeshGrip should use; 'wrap' is the cup seat */
  recipe?: string;
}

export interface FingerSolveResult {
  /** local quaternion per bone name */
  localQuats: Record<string, number[]>;
  fit?: { touch: Record<string, boolean>; gap: Record<string, number>; deepest: number };
  stops?: Record<string, string[]>;
}

export interface FingerSolver {
  (req: FingerSolveRequest & { hand: 'l' | 'r' }): FingerSolveResult;
}

export interface GripStageOptions {
  anchors: Record<string, AnchorDef>;
  solveFingers: FingerSolver;
  /** cache entries kept before the oldest is dropped; default 64 */
  cacheSize?: number;
  /** the axis a prop's own axis is held to; default world up */
  targetAxis?: number[];
}

export interface HandPlacement {
  anchor: AnchorName;
  point: number[];
  axis: number[];
  /** the wrist turn applied, degrees */
  correctionDeg: number;
  correctionQuat: number[];
}

export interface GripResult {
  propMatrix: number[];
  hands: Record<'l' | 'r', HandPlacement | null>;
  fingers: Record<'l' | 'r', FingerSolveResult | null>;
  /** true when the finger solve came from the cache */
  cached: boolean;
  /** the cache key, so a caller can log why it missed */
  key: string;
}

/* ---------------- small matrix helpers, column-major like three.js ---------------- */

const sub = (a: ArrayLike<number>, b: ArrayLike<number>) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const add = (a: number[], b: number[]) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const scale = (a: number[], s: number) => [a[0] * s, a[1] * s, a[2] * s];
const dot = (a: number[], b: number[]) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: number[], b: number[]) => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const norm = (a: number[]) => {
  const l = Math.hypot(a[0], a[1], a[2]);
  if (!(l > 1e-9)) throw new GripStageError('degenerate-axis', 'an anchor axis had no length');
  return [a[0] / l, a[1] / l, a[2] / l];
};

/** a point through a world matrix */
export function transformPoint(m: ArrayLike<number>, p: ArrayLike<number>): number[] {
  return [
    m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12],
    m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13],
    m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14],
  ];
}

/** a direction through a world matrix (no translation) */
export function transformDirection(m: ArrayLike<number>, v: ArrayLike<number>): number[] {
  return [
    m[0] * v[0] + m[4] * v[1] + m[8] * v[2],
    m[1] * v[0] + m[5] * v[1] + m[9] * v[2],
    m[2] * v[0] + m[6] * v[1] + m[10] * v[2],
  ];
}

/** a matrix from three basis columns and a position */
export function fromBasis(x: number[], y: number[], z: number[], p: number[]): number[] {
  return [x[0], x[1], x[2], 0, y[0], y[1], y[2], 0, z[0], z[1], z[2], 0, p[0], p[1], p[2], 1];
}

/** the rotation part of a world matrix as a unit quaternion (x, y, z, w) */
export function quatOf(m: ArrayLike<number>): number[] {
  const m11 = m[0], m12 = m[4], m13 = m[8];
  const m21 = m[1], m22 = m[5], m23 = m[9];
  const m31 = m[2], m32 = m[6], m33 = m[10];
  const t = m11 + m22 + m33;
  let x: number, y: number, z: number, w: number;
  if (t > 0) {
    const s = Math.sqrt(t + 1) * 2;
    w = 0.25 * s; x = (m32 - m23) / s; y = (m13 - m31) / s; z = (m21 - m12) / s;
  } else if (m11 > m22 && m11 > m33) {
    const s = Math.sqrt(1 + m11 - m22 - m33) * 2;
    w = (m32 - m23) / s; x = 0.25 * s; y = (m12 + m21) / s; z = (m13 + m31) / s;
  } else if (m22 > m33) {
    const s = Math.sqrt(1 + m22 - m11 - m33) * 2;
    w = (m13 - m31) / s; x = (m12 + m21) / s; y = 0.25 * s; z = (m23 + m32) / s;
  } else {
    const s = Math.sqrt(1 + m33 - m11 - m22) * 2;
    w = (m21 - m12) / s; x = (m13 + m31) / s; y = (m23 + m32) / s; z = 0.25 * s;
  }
  return [x, y, z, w];
}

export function quatMul(a: number[], b: number[]): number[] {
  const [ax, ay, az, aw] = a, [bx, by, bz, bw] = b;
  return [
    aw * bx + ax * bw + ay * bz - az * by,
    aw * by - ax * bz + ay * bw + az * bx,
    aw * bz + ax * by - ay * bx + az * bw,
    aw * bw - ax * bx - ay * by - az * bz,
  ];
}

export const quatConj = (q: number[]) => [-q[0], -q[1], -q[2], q[3]];

/** the smallest rotation taking unit vector `from` onto unit vector `to` */
export function quatBetween(from: number[], to: number[]): number[] {
  const d = dot(from, to);
  if (d > 0.999999) return [0, 0, 0, 1];
  if (d < -0.999999) {
    const axis = norm(Math.abs(from[0]) < 0.9 ? cross(from, [1, 0, 0]) : cross(from, [0, 1, 0]));
    return [axis[0], axis[1], axis[2], 0];
  }
  const c = cross(from, to);
  const q = [c[0], c[1], c[2], 1 + d];
  const l = Math.hypot(q[0], q[1], q[2], q[3]);
  return [q[0] / l, q[1] / l, q[2] / l, q[3] / l];
}

export function quatToMatrix(q: number[]): number[] {
  const [x, y, z, w] = q;
  const x2 = x + x, y2 = y + y, z2 = z + z;
  const xx = x * x2, xy = x * y2, xz = x * z2;
  const yy = y * y2, yz = y * z2, zz = z * z2;
  const wx = w * x2, wy = w * y2, wz = w * z2;
  return [
    1 - (yy + zz), xy + wz, xz - wy, 0,
    xy - wz, 1 - (xx + zz), yz + wx, 0,
    xz + wy, yz - wx, 1 - (xx + yy), 0,
    0, 0, 0, 1,
  ];
}

const angleOf = (q: number[]) => (2 * Math.acos(Math.min(1, Math.abs(q[3]))) * 180) / Math.PI;

/* ---------------- the stage ---------------- */

export class GripStage {
  private readonly anchors: Record<string, AnchorDef>;
  private readonly solveFingers: FingerSolver;
  private readonly target: number[];
  private readonly cacheSize: number;
  private readonly cache = new Map<string, FingerSolveResult>();

  constructor(opts: GripStageOptions) {
    this.anchors = opts.anchors;
    this.solveFingers = opts.solveFingers;
    this.target = norm(opts.targetAxis ?? [0, 1, 0]);
    this.cacheSize = opts.cacheSize ?? 64;
  }

  /** Resolve a named anchor on a posed hand: its point, its along line and its back normal. */
  anchorFrame(anchor: AnchorName, skeleton: PosedSkeleton): { point: number[]; along: number[]; back: number[]; world: ArrayLike<number> } {
    const def = this.anchors[anchor];
    if (!def) throw new GripStageError('missing-anchor', `no anchor named ${anchor} in this body's meta.anchors`);
    const world = skeleton.world.get(def.joint);
    if (!world) throw new GripStageError('missing-bone', `the anchor ${anchor} sits on ${def.joint}, which the posed skeleton does not have`);
    return {
      point: transformPoint(world, def.offset),
      along: norm(transformDirection(world, def.along ?? [1, 0, 0])),
      back: norm(transformDirection(world, def.back ?? [0, 0, -1])),
      world,
    };
  }

  /** The axis the prop's own axis must lie on, for this anchor and this hand's pose. */
  axisFor(g: GripAnchor, frame: { along: number[]; back: number[] }): number[] {
    if (g.axis === 'palm_along') return norm(frame.along);
    if (g.axis === 'palm_cross') return norm(cross(frame.along, frame.back));
    throw new GripStageError('bad-axis', `unknown grip axis "${String(g.axis)}" on ${g.anchor}`);
  }

  /** Where the prop goes, given one anchor on a posed hand. */
  placement(g: GripAnchor, skeleton: PosedSkeleton): { matrix: number[]; frame: ReturnType<GripStage['anchorFrame']>; axis: number[]; correction: number[] } {
    if (!(g.radius > 0)) throw new GripStageError('bad-radius', `prop radius must be positive, got ${g.radius}`);
    const frame = this.anchorFrame(g.anchor, skeleton);
    const axis = this.axisFor(g, frame);
    const clearance = g.clearance ?? 0;
    const centre = g.axis === 'palm_cross'
      ? sub(frame.point, scale(frame.back, g.radius + clearance))
      : frame.point;
    const half = (g.height ?? 0) / 2;
    const pos = sub(centre, scale(axis, half));
    const helper = Math.abs(axis[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0];
    const e1 = norm(cross(axis, helper));
    const e2 = norm(cross(axis, e1));
    // the wrist turn that would bring this prop's axis onto the target axis, reported not applied
    const correction = quatBetween(axis, this.target);
    return { matrix: fromBasis(e1, axis, e2, pos), frame, axis, correction };
  }

  /**
   * Turn a hand's wrist so the prop's axis lies on the target axis. Returns the hand's new
   * local quaternion and the angle applied; the caller writes it onto the bone and updates
   * world matrices before calling solve().
   */
  wristCorrection(hand: 'l' | 'r', g: GripAnchor, skeleton: PosedSkeleton, parentWorld?: ArrayLike<number>): { localQuat: number[]; correctionDeg: number[] } {
    const frame = this.anchorFrame(g.anchor, skeleton);
    const axis = this.axisFor(g, frame);
    const q = quatBetween(axis, this.target);
    const worldQ = quatOf(frame.world);
    const parentQ = parentWorld ? quatOf(parentWorld) : [0, 0, 0, 1];
    const local = quatMul(quatConj(parentQ), quatMul(q, worldQ));
    return { localQuat: local, correctionDeg: [angleOf(q), angleOf(quatMul(quatConj(parentQ), worldQ))] };
  }

  /** The whole stage for one prop and one posed skeleton. */
  solve(prop: PropSidecar, skeleton: PosedSkeleton, tris: number[]): GripResult {
    if (!prop || !prop.grip || !prop.grip.primary) {
      throw new GripStageError('missing-sidecar', `prop "${prop?.id ?? '(unnamed)'}" has no grip.primary; a prop without a sidecar cannot be held`);
    }
    const hands: Record<'l' | 'r', HandPlacement | null> = { l: null, r: null };
    const fingers: Record<'l' | 'r', FingerSolveResult | null> = { l: null, r: null };

    const primary = prop.grip.primary;
    const placed = this.placement(primary, skeleton);
    const propMatrix = placed.matrix;

    for (const [side, g] of [['r', prop.grip.primary], ['l', prop.grip.secondary]] as const) {
      if (!g) continue;
      const p = this.placement(g, skeleton);
      hands[side] = {
        anchor: g.anchor,
        point: p.frame.point,
        axis: p.axis,
        correctionDeg: angleOf(p.correction),
        correctionQuat: p.correction,
      };
    }

    // the prop's triangles in the skeleton's frame, which is where the solver works
    const placedTris = new Array(tris.length);
    for (let i = 0; i < tris.length; i += 3) {
      const q = transformPoint(propMatrix, [tris[i], tris[i + 1], tris[i + 2]]);
      placedTris[i] = q[0]; placedTris[i + 1] = q[1]; placedTris[i + 2] = q[2];
    }

    const key = this.cacheKey(prop, primary, hands);
    const hit = this.cache.get(key);
    if (hit) {
      const side = (primary.anchor.endsWith('_l') ? 'l' : 'r') as 'l' | 'r';
      fingers[side] = hit;
      return { propMatrix, hands, fingers, cached: true, key };
    }

    const side = (primary.anchor.endsWith('_l') ? 'l' : 'r') as 'l' | 'r';
    let solved: FingerSolveResult;
    try {
      solved = this.solveFingers({ hand: side, tris: placedTris, recipe: 'wrap' });
    } catch (e) {
      throw new GripStageError('solve-failed', `the finger solve threw for prop "${prop.id}": ${(e as Error).message}`);
    }
    if (!solved || !solved.localQuats || !Object.keys(solved.localQuats).length) {
      throw new GripStageError('solve-failed', `the finger solve returned no finger pose for prop "${prop.id}"`);
    }
    fingers[side] = solved;
    this.remember(key, solved);
    return { propMatrix, hands, fingers, cached: false, key };
  }

  private cacheKey(prop: PropSidecar, g: GripAnchor, hands: Record<'l' | 'r', HandPlacement | null>): string {
    // the radius to the millimetre, and the wrist to the degree: a float wobble must not miss the
    // cache, and a real change of prop or wrist must not hit it
    const r = Math.round(g.radius * 1000);
    const bits = (['r', 'l'] as const).map((s) => {
      const h = hands[s];
      if (!h) return '-';
      return `${s}:${h.axis.map((v) => v.toFixed(2)).join(',')}:${h.correctionDeg.toFixed(0)}`;
    });
    return `${prop.id}:${r}:${bits.join('|')}`;
  }

  private remember(key: string, value: FingerSolveResult) {
    if (this.cache.size >= this.cacheSize) {
      const oldest = this.cache.keys().next();
      if (!oldest.done) this.cache.delete(oldest.value);
    }
    this.cache.set(key, value);
  }

  /** for tests and for a caller that wants to know why a frame was slow */
  cacheStats() {
    return { size: this.cache.size, capacity: this.cacheSize };
  }
}
