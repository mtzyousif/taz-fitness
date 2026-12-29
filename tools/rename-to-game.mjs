#!/usr/bin/env node
// Rename a copy of the muscle body into the names MeshGrip expects.
//
// The shipped body is already a game-style rig: hand_r, index_01_r .. index_03_r,
// middle_*, ring_*, little_*, thumb_01_r, thumb_02_r. Only fifteen node names
// differ from what MeshGrip's skeleton rules look for, and this script renames
// exactly those, in the JSON chunk, and nothing else.
//
// The binary chunk - every vertex, weight, joint index and animation sample - is
// copied through untouched. Run with --verify to check that.
//
//   node tools/rename-to-game.mjs <in.glb> <out.glb> [--verify]
//
// Never ship the output. The app loads the original names; the renamed copy
// exists only so MeshGrip will accept the skeleton.

import fs from 'node:fs';

const RENAMES = {
  root: 'Root',
  upper_arm_r: 'upperarm_r',
  upper_arm_l: 'upperarm_l',
  forearm_r: 'lowerarm_r',
  forearm_l: 'lowerarm_l',
  little_01_r: 'pinky_01_r',
  little_01_l: 'pinky_01_l',
  little_02_r: 'pinky_02_r',
  little_02_l: 'pinky_02_l',
  little_03_r: 'pinky_03_r',
  little_03_l: 'pinky_03_l',
  shin_r: 'calf_r',
  shin_l: 'calf_l',
  toes_r: 'ball_r',
  toes_l: 'ball_l',
};

const JSON_CHUNK = 0x4e4f534a;
const BIN_CHUNK = 0x004e4942;

function readChunks(buf) {
  const out = [];
  let i = 12;
  while (i + 8 <= buf.length) {
    const len = buf.readUInt32LE(i);
    const type = buf.readUInt32LE(i + 4);
    out.push({ type, data: buf.subarray(i + 8, i + 8 + len) });
    i += 8 + len;
  }
  return out;
}

function writeGlb(chunks) {
  const parts = [];
  let total = 12;
  for (const c of chunks) {
    const pad = (4 - (c.data.length % 4)) % 4;
    const len = c.data.length + pad;
    const head = Buffer.alloc(8);
    head.writeUInt32LE(len, 0);
    head.writeUInt32LE(c.type, 4);
    const body = Buffer.alloc(len);
    c.data.copy(body);
    if (pad) body.fill(0x20, c.data.length); // JSON pads with spaces, BIN with zeros
    if (c.type === BIN_CHUNK && pad) body.fill(0, c.data.length);
    parts.push(head, body);
    total += 8 + len;
  }
  const header = Buffer.alloc(12);
  header.writeUInt32LE(0x46546c67, 0);
  header.writeUInt32LE(2, 4);
  header.writeUInt32LE(total, 8);
  return Buffer.concat([header, ...parts]);
}

const [inPath, outPath, flag] = process.argv.slice(2);
if (!inPath || !outPath) {
  console.error('usage: node tools/rename-to-game.mjs <in.glb> <out.glb> [--verify]');
  process.exit(2);
}

const src = fs.readFileSync(inPath);
const chunks = readChunks(src);
const jsonChunk = chunks.find((c) => c.type === JSON_CHUNK);
if (!jsonChunk) {
  console.error('no JSON chunk: not a GLB');
  process.exit(1);
}

const json = JSON.parse(jsonChunk.data.toString('utf8'));
const renamed = [];
for (const node of json.nodes || []) {
  const to = RENAMES[node.name];
  if (to) {
    renamed.push([node.name, to]);
    node.name = to;
  }
}

const jsonOut = Buffer.from(JSON.stringify(json), 'utf8');
const outChunks = chunks.map((c) => (c.type === JSON_CHUNK ? { type: c.type, data: jsonOut } : c));
fs.writeFileSync(outPath, writeGlb(outChunks));

console.log(`renamed ${renamed.length} nodes -> ${outPath}`);
for (const [a, b] of renamed) console.log(`  ${a} -> ${b}`);

const missing = Object.keys(RENAMES).filter((n) => !renamed.some(([a]) => a === n));
if (missing.length) console.log('names not found in this file (fine if already renamed):', missing.join(', '));

if (flag === '--verify') {
  const back = readChunks(fs.readFileSync(outPath));
  const binA = chunks.find((c) => c.type === BIN_CHUNK);
  const binB = back.find((c) => c.type === BIN_CHUNK);
  const same = binA && binB && Buffer.compare(binA.data, binB.data) === 0;
  const tris = (j) =>
    j.meshes.reduce((a, m) => a + m.primitives.reduce((b, p) => b + (p.indices !== undefined ? j.accessors[p.indices].count / 3 : 0), 0), 0);
  console.log(`binary chunk identical: ${same}`);
  console.log(`triangles in: ${tris(json)}  out: ${tris(JSON.parse(back.find((c) => c.type === JSON_CHUNK).data.toString('utf8')))}`);
  process.exit(same ? 0 : 1);
}
