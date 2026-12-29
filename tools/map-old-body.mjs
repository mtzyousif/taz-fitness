// Map the app's 22 muscle layers onto the OLD body's surface, using the new body's anatomy.
//
// For each layer we know which structures of human-muscle-rig 1.2.0 carry it (muscle-layer-map.json).
// This finds those structures' geometry on the new body - each structure owns one palette cell and
// every triangle's UV points at its cell - takes their centroid, maps it into the old body's space
// by a height-normalised fit, and lists the old body's vertices within a radius. That is the thing
// the figure agent can act on: vertex indices, not a description.
//
// Output: old-body-muscle-map.json, one entry per layer, with the confidence of each mapping.

import fs from 'node:fs';
import path from 'node:path';

const NEW_GLB = '/workspace/work/cand/male/human-muscle-rig-male-1.2.0/human-muscle-rig.glb';
const NEW_META = '/workspace/work/cand/male/human-muscle-rig-male-1.2.0/human-muscle-rig.json';
const OLD_GLB = '/downloads/body.fitted-2adf0b8a.glb';
const LAYERS = '/workspace/work/taz-fitness/lib/anatomy/muscle-layer-map.json';

function readGlb(file) {
  const buf = fs.readFileSync(file);
  let off = 12, json = null, bin = null;
  while (off + 8 <= buf.length) {
    const len = buf.readUInt32LE(off), type = buf.readUInt32LE(off + 4);
    const data = buf.subarray(off + 8, off + 8 + len);
    if (type === 0x4e4f534a) json = JSON.parse(data.toString('utf8'));
    if (type === 0x004e4942) bin = data;
    off += 8 + len;
  }
  return { json, bin };
}

function accessor(g, i) {
  const a = g.json.accessors[i];
  const bv = g.json.bufferViews[a.bufferView];
  const start = (bv.byteOffset || 0) + (a.byteOffset || 0);
  const comps = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }[a.type];
  const Ctor = { 5126: Float32Array, 5123: Uint16Array, 5125: Uint32Array, 5121: Uint8Array }[a.componentType];
  return { data: new Ctor(g.bin.buffer, g.bin.byteOffset + start, a.count * comps), comps, count: a.count };
}

const nw = readGlb(NEW_GLB);
const meta = JSON.parse(fs.readFileSync(NEW_META, 'utf8'));
const ow = readGlb(OLD_GLB);
const layerMap = JSON.parse(fs.readFileSync(LAYERS, 'utf8'));

// --- the new body: which vertices belong to which palette cell, by UV
const prim = nw.json.meshes[0].primitives[0];
const npos = accessor(nw, prim.attributes.POSITION);
const nuv = accessor(nw, prim.attributes.TEXCOORD_0);
const nidx = accessor(nw, prim.indices);
const PAL_W = 2048, CELLS = 512;
const vertCell = new Map(); // vertex -> cell
for (let t = 0; t < nidx.data.length; t += 3) {
  const v0 = nidx.data[t];
  const u = nuv.data[v0 * nuv.comps];
  const cell = Math.min(CELLS - 1, Math.max(0, Math.floor(u * CELLS)));
  for (let k = 0; k < 3; k++) {
    const v = nidx.data[t + k];
    if (!vertCell.has(v)) vertCell.set(v, cell);
  }
}
const cellVerts = new Map(); // cell -> [vertex...]
for (const [v, c] of vertCell) {
  let l = cellVerts.get(c);
  if (!l) { l = []; cellVerts.set(c, l); }
  l.push(v);
}
const structByCell = new Map(meta.structures.map((s) => [s.cell, s]));

function centroidOfStructure(id) {
  const s = meta.structures.find((x) => x.id === id);
  if (!s) return null;
  const verts = cellVerts.get(s.cell);
  if (!verts || !verts.length) return null;
  let x = 0, y = 0, z = 0;
  for (const v of verts) { x += npos.data[v * 3]; y += npos.data[v * 3 + 1]; z += npos.data[v * 3 + 2]; }
  const n = verts.length;
  return [x / n, y / n, z / n];
}

// --- the old body: vertices in its own space
let oldPrim = null;
for (const m of ow.json.meshes) { oldPrim = m.primitives[0]; break; }
const opos = accessor(ow, oldPrim.attributes.POSITION);
const on = opos.count;
const oy = [];
for (let i = 0; i < on; i++) oy.push(opos.data[i * 3 + 1]);
const oldMinY = Math.min(...oy), oldMaxY = Math.max(...oy);

const nMinY = (() => { let m = Infinity; for (let i = 0; i < npos.count; i++) m = Math.min(m, npos.data[i * 3 + 1]); return m; })();
const nMaxY = (() => { let m = -Infinity; for (let i = 0; i < npos.count; i++) m = Math.max(m, npos.data[i * 3 + 1]); return m; })();

// both figures stand with their feet at the bottom of their own space, so a height scale and an
// offset is the whole fit; the horizontal centre is the mean of the vertices in the same band
const nScale = (nMaxY - nMinY) > 0 ? (oldMaxY - oldMinY) / (nMaxY - nMinY) : 1;
function toOldSpace(p) {
  return [p[0] * nScale, (p[1] - nMinY) * nScale + oldMinY, p[2] * nScale];
}

const RADIUS = 0.085; // metres on the old body
const out = { generated: new Date().toISOString(), oldBody: path.basename(OLD_GLB), oldVertices: on,
  oldHeight: +(oldMaxY - oldMinY).toFixed(3), newBody: 'human-muscle-rig 1.2.0 male', newHeight: +(nMaxY - nMinY).toFixed(3),
  scale: +nScale.toFixed(4), radius: RADIUS, layers: {} };

for (const [layer, spec] of Object.entries(layerMap.layers)) {
  const centroids = [];
  for (const id of spec.structures) {
    const c = centroidOfStructure(id);
    if (c) centroids.push({ id, at: toOldSpace(c) });
  }
  const picked = new Set();
  for (const c of centroids) {
    for (let i = 0; i < on; i++) {
      const dx = opos.data[i * 3] - c.at[0], dy = opos.data[i * 3 + 1] - c.at[1], dz = opos.data[i * 3 + 2] - c.at[2];
      if (dx * dx + dy * dy + dz * dz <= RADIUS * RADIUS) picked.add(i);
    }
  }
  const idx = Array.from(picked).sort((a, b) => a - b);
  out.layers[layer] = {
    structures: spec.structures.length,
    centroids: centroids.length,
    exact: spec.exact,
    oldVertices: idx.length,
    vertexShare: +((idx.length / on) * 100).toFixed(2),
    vertices: idx,
    confidence: spec.exact ? (centroids.length ? 'high' : 'low') : 'medium',
    note: spec.note || (centroids.length ? '' : 'no structure of this layer resolved to a palette cell'),
  };
  console.log(layer.padEnd(20), String(spec.structures.length).padStart(3), 'structures ->', String(idx.length).padStart(5), 'old vertices', spec.exact ? 'exact' : 'approx');
}

fs.writeFileSync('/workspace/work/taz-fitness/lib/anatomy/old-body-muscle-map.json', JSON.stringify(out));
console.log('written');
