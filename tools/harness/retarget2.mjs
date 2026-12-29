import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

const q = new URLSearchParams(location.search);
const num = (k, d) => (q.has(k) ? parseFloat(q.get(k)) : d);
const str = (k, d) => (q.has(k) ? q.get(k) : d);

const W = num('w', 378), H = num('h', 320), DPR = num('dpr', 3);
const FT = num('ft', 1.0);
const HL = str('hl', 'quads'), HL2 = str('hl2', 'glutes');
const BODYPX = num('bodypx', 269);
const AZ = num('az', 20), EL = num('el', 16), FOV = num('fov', 35);
const EXP = num('exp', 0.95);
const BG = str('bg', 'app');
const TINT = str('tint', '234,138,52'), TINT2 = str('tint2', '200,74,42');
const BODY = str('body', '226,223,217');
const CONTROL = str('control', '');
const GRIP = str('grip', '0') === '1';   // render a built-in pose instead, to check the material path

const stage = document.getElementById('stage');
stage.className = 'bg-' + BG;
stage.style.width = W + 'px';
stage.style.height = H + 'px';

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(DPR);
renderer.setSize(W, H);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = EXP;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.85;

const key = new THREE.DirectionalLight(0xfff6ea, 2.4); key.position.set(-1.6, 2.6, 2.4);
const fill = new THREE.DirectionalLight(0xdfe8ff, 0.7); fill.position.set(2.2, 1.2, 1.6);
const rim = new THREE.DirectionalLight(0xffffff, 1.1); rim.position.set(0.4, 2.0, -3.0);
scene.add(key, fill, rim, new THREE.HemisphereLight(0xffffff, 0x1a1a20, 0.35));
const camera = new THREE.PerspectiveCamera(FOV, W / H, 0.02, 40);

const meta = await (await fetch('model/human-muscle-rig.json')).json();
const loader = new GLTFLoader();
const gltf = await loader.loadAsync('model/human-muscle-rig.male.glb');
const root = gltf.scene;
scene.add(root);

/* palette, identical to the accepted milestone-one harness */
const { cellPixels, rows, width, height, shadeMin } = meta.palette;
const data = new Uint8Array(width * height * 4);
const palette = new THREE.DataTexture(data, width, height, THREE.RGBAFormat);
palette.colorSpace = THREE.SRGBColorSpace;
palette.flipY = false;
palette.minFilter = palette.magFilter = THREE.LinearFilter;
palette.generateMipmaps = false;
const rgb = (s) => s.split(',').map((v) => Math.round(parseFloat(v)));
const BODY_C = rgb(BODY), TINT_C = rgb(TINT), TINT2_C = rgb(TINT2);
function paint(cell, [r, g, b], alpha = 255, floor = shadeMin) {
  for (let row = 0; row < rows; row++) {
    const f = floor + (1 - floor) * (row / (rows - 1));
    for (let p = 0; p < cellPixels; p++) {
      const i = (row * width + cell * cellPixels + p) * 4;
      data[i] = Math.round(r * f); data[i + 1] = Math.round(g * f); data[i + 2] = Math.round(b * f); data[i + 3] = alpha;
    }
  }
}
const SKIN_C = str('skincolor', '#c79a78').replace('#', '');
const skinRGB = [parseInt(SKIN_C.slice(0,2),16), parseInt(SKIN_C.slice(2,4),16), parseInt(SKIN_C.slice(4,6),16)];
const layerColor = { muscles: BODY_C, bones: [214, 208, 196], connective: [236, 233, 227], shell: str('tinthead','0')==='1' ? skinRGB : [240, 238, 234] };
for (const s of meta.structures) paint(s.cell, layerColor[s.layer] ?? BODY_C);
const byId = new Map(meta.structures.map((s) => [s.id, s]));
function paintGroup(gid, color) {
  const g = meta.groups.find((x) => x.id === gid); if (!g) return 0;
  let n = 0;
  for (const id of g.structures) {
    const s = byId.get(id); if (!s) continue;
    paint(s.cell, color); n++;
    const sf = s.surface; const list = Array.isArray(sf) ? sf : (sf ? [sf] : []);
    for (const sid of list) { const c = byId.get(sid); if (c) paint(c.cell, color); }
  }
  return n;
}
// a patch cell shows the deep structure under a covering one: paint it as its covering
for (const p of meta.patches || []) {
  const cover = byId.get(p.covering);
  const deepIds = (Array.isArray(p.deep) ? p.deep : [p.deep]).filter(Boolean);
  const g = meta.groups.find((x) => x.id === HL);
  const lit = g && deepIds.some((id) => g.structures.includes(id));
  paint(p.cell, lit ? TINT_C : (cover ? (layerColor[cover.layer] ?? BODY_C) : BODY_C));
}
const painted = paintGroup(HL, TINT_C);
const painted2 = paintGroup(HL2, TINT2_C);
palette.needsUpdate = true;

let REAL_PALETTE = null;
if (str('realpalette', '0') === '1') {
  REAL_PALETTE = await new THREE.TextureLoader().loadAsync('model/palette.png');
  REAL_PALETTE.colorSpace = THREE.SRGBColorSpace;
  REAL_PALETTE.flipY = false;
  window.__realPalette = true;
}
const meshes = [];
root.traverse((o) => {
  if (!o.isMesh && !o.isSkinnedMesh) return;
  o.frustumCulled = false;
  o.material.map = REAL_PALETTE || palette; o.material.roughness = 0.86; o.material.metalness = 0.0; o.material.needsUpdate = true;
  if (o.isSkinnedMesh) meshes.push(o);
  if (o.material) { window.__film = window.__film || { names: [], shellHits: 0 }; if (!window.__film.names.includes(o.material.name)) window.__film.names.push(o.material.name); }
  if (str('film', '') !== '' && o.material && /shell/i.test(o.material.name || '')) { window.__film.shellHits = (window.__film.shellHits || 0) + 1;
    const f = parseFloat(str('film', '0.55'));
    o.material.transparent = f < 0.999;
    o.material.opacity = f;
    o.material.depthWrite = f > 0.9;
    o.material.needsUpdate = true;
  }
});
const targetMesh = meshes[0];

/* ---------------- source: our own rig + the goblet squat clip ---------------- */
const rigLoader = new GLTFLoader(); rigLoader.setMeshoptDecoder(MeshoptDecoder);
const rigGltf = await rigLoader.loadAsync('model/clips/body.rig.glb');
let sourceMesh = null;
rigGltf.scene.traverse((o) => { if (!sourceMesh && o.isSkinnedMesh) sourceMesh = o; });
const clipGltf = await rigLoader.loadAsync('model/clips/goblet-squat.glb');
const srcClip = clipGltf.animations[0];

const MAP = {
  pelvis: 'Hips', spine_01: 'LowerBack', spine_02: 'L5', spine_03: 'L3', spine_04: 'L1', spine_05: 'T8',
  neck_01: 'Neck1', head: 'Head',
  clavicle_l: 'LeftShoulder', clavicle_r: 'RightShoulder',
  upper_arm_l: 'LeftArm', upper_arm_r: 'RightArm',
  forearm_l: 'LeftForeArm', forearm_r: 'RightForeArm',
  hand_l: 'LeftHand', hand_r: 'RightHand',
  thigh_l: 'LeftUpLeg', thigh_r: 'RightUpLeg',
  shin_l: 'LeftLeg', shin_r: 'RightLeg',
  foot_l: 'LeftFoot', foot_r: 'RightFoot',
  shin_ease1_l: 'Knee-Flexionl', shin_ease1_r: 'Knee-Flexionr',
  forearm_ease1_l: 'Ulnal', forearm_ease1_r: 'Ulna r'.replace(' ',''),
  radius_l: 'Radiusl', radius_r: 'Radiusr',
};
const HIP_T = 'pelvis', HIP_S = 'Hips';
const MAPPED_SRC = new Set(Object.values(MAP));

const tBones = new Map();
root.traverse((o) => { if (o.isBone) tBones.set(o.name, o); });
const sBones = new Map();
for (const b of sourceMesh.skeleton.bones) sBones.set(b.name, b);
// fingers: derive from our phalanx bones rather than listing every name
{
  const rows = { '2nd': 'index', '3rd': 'middle', '4th': 'ring', '5th': 'little' };
  const seg = { Proximal: '01', Middle: '02', Distal: '03' };
  for (const bone of sBones.keys()) {
    const m = bone.match(/^(Proximal|Middle|Distal)_phalanx_of_hand-([0-9][a-z][a-z])_finger([lr])$/);
    if (!m) continue;
    const row = rows[m[2]]; if (!row) continue;
    MAP[row + '_' + seg[m[1]] + '_' + m[3]] = bone;
  }
}


// rest world quaternions
sourceMesh.skeleton.pose();
rigGltf.scene.updateMatrixWorld(true);
for (const b of tBones.values()) b.quaternion.identity();
root.updateMatrixWorld(true);

const srcRest = new Map(), tgtRest = new Map(), depth = new Map();
for (const [t, s] of Object.entries(MAP)) {
  const sb = sBones.get(s), tb = tBones.get(t);
  if (!sb || !tb) continue;
  srcRest.set(t, sb.getWorldQuaternion(new THREE.Quaternion()));
  tgtRest.set(t, tb.getWorldQuaternion(new THREE.Quaternion()));
  let d = 0; for (let p = tb.parent; p; p = p.parent) d++;
  depth.set(t, d);
}
const order = [...tgtRest.keys()].sort((a, b) => depth.get(a) - depth.get(b));

// hip height ratio for the root translation
const srcHipY = sBones.get(HIP_S).getWorldPosition(new THREE.Vector3()).y;
const tgtHipY = tBones.get(HIP_T).getWorldPosition(new THREE.Vector3()).y;
const hipScale = tgtHipY / srcHipY;
const srcHipWorldRest = sBones.get(HIP_S).getWorldPosition(new THREE.Vector3());
const tgtHipRestPos = tBones.get(HIP_T).position.clone();

const srcMixer = new THREE.AnimationMixer(sourceMesh);
srcMixer.clipAction(srcClip).play();

const qTmp = new THREE.Quaternion(), qDelta = new THREE.Quaternion(), qWorld = new THREE.Quaternion(), qParent = new THREE.Quaternion();
const worldQ = new Map();

function retargetAt(t) {
  srcMixer.setTime(t);
  rigGltf.scene.updateMatrixWorld(true);
  worldQ.clear();
  for (const name of order) {
    const tb = tBones.get(name);
    const sb = sBones.get(MAP[name]);
    // world delta of the source bone against its own rest
    qDelta.copy(sb.getWorldQuaternion(qTmp)).multiply(srcRest.get(name).clone().invert());
    // apply to the target's rest world orientation
    qWorld.copy(qDelta).multiply(tgtRest.get(name));
    // local = parentWorld^-1 * world
    if (tb.parent && tb.parent.isBone && worldQ.has(tb.parent.name)) qParent.copy(worldQ.get(tb.parent.name));
    else qParent.copy(tb.parent.getWorldQuaternion(new THREE.Quaternion()));
    tb.quaternion.copy(qParent.invert().multiply(qWorld));
    worldQ.set(name, qWorld.clone());
    tb.updateMatrixWorld(true);
  }
  // hip translation
  const sHip = sBones.get(HIP_S);
  const tb = tBones.get(HIP_T);
  const dw = sHip.getWorldPosition(new THREE.Vector3()).sub(srcHipWorldRest).multiplyScalar(hipScale);
  const pq = tb.parent.getWorldQuaternion(new THREE.Quaternion()).invert();
  tb.position.copy(tgtHipRestPos).add(dw.applyQuaternion(pq));
  root.updateMatrixWorld(true);
}

/* ---------------- control: built-in pose, same page, same material ---------------- */
if (CONTROL) {
  const pose = meta.poses[CONTROL];
  for (const b of tBones.values()) b.quaternion.identity();
  for (const [j, qq] of Object.entries(pose.rotations || {})) { const b = tBones.get(j); if (b) b.quaternion.fromArray(qq); }
  const tr = pose.rootTranslation || meta.poses.rest.rootTranslation;
  (root.getObjectByName('root') || tBones.get('root')).position.set(tr[0], tr[1], tr[2]);
  root.updateMatrixWorld(true);
} else {
  retargetAt(FT);
}
for (const m of meshes) m.skeleton.update();

{
  const b0 = new THREE.Box3();
  for (const m of meshes) { m.computeBoundingBox(); b0.union(m.boundingBox.clone().applyMatrix4(m.matrixWorld)); }
  const rootBone = root.getObjectByName('root') || tBones.get('root');
  rootBone.position.y -= b0.min.y;
  root.updateMatrixWorld(true);
  for (const m of meshes) m.skeleton.update();
}
/* ---------------- the goblet, gripped by MeshGrip's solve ---------------- */
if (str('gripfile', '')) {
  const g = await (await fetch(str('gripfile'))).json();
  const mapName = (n) => n.replace(/^pinky_/, 'little_');
  for (const [name, q] of Object.entries(g.localQuats || {})) {
    const b = tBones.get(mapName(name));
    if (b) b.quaternion.fromArray(q);
  }
  root.updateMatrixWorld(true);
  for (const m of meshes) m.skeleton.update();

  const handBone = tBones.get(g.handName || 'hand_r');
  if (str('upright', '0') === '1' && g.anchor && g.anchor.axis) {
    root.updateMatrixWorld(true);
    const axisLocal = new THREE.Vector3(...g.anchor.axis).normalize();
    const W = handBone.matrixWorld.clone();
    const axisNow = axisLocal.clone().transformDirection(W).normalize();
    const up = new THREE.Vector3(0, 1, 0);
    const q = new THREE.Quaternion().setFromUnitVectors(axisNow, up);
    window.__wristCorrection = +(2 * Math.acos(Math.min(1, Math.abs(q.w))) * 180 / Math.PI).toFixed(1);
    const worldQ = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().extractRotation(W));
    const parentQ = new THREE.Quaternion();
    if (handBone.parent) handBone.parent.getWorldQuaternion(parentQ);
    handBone.quaternion.copy(parentQ.clone().invert().multiply(q.clone().multiply(worldQ)));
    root.updateMatrixWorld(true);
    for (const mm of meshes) mm.skeleton.update();
  }

  const H0 = new THREE.Matrix4().fromArray(g.handWorld);
  const Ms = new THREE.Matrix4().fromArray(g.seatMatrix);
  const inHand = H0.clone().invert().multiply(Ms);
  const propWorld = handBone.matrixWorld.clone().multiply(inHand);

  const pts = g.propLocal.pts, tri = g.propLocal.tri;
  const geo = new THREE.BufferGeometry();
  const verts = new Float32Array(pts.length * 3);
  for (let i = 0; i < pts.length; i++) { verts[i * 3] = pts[i][0]; verts[i * 3 + 1] = pts[i][1]; verts[i * 3 + 2] = pts[i][2]; }
  geo.setAttribute('position', new THREE.BufferAttribute(verts, 3));
  geo.setIndex(tri);
  geo.computeVertexNormals();
  const propMesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: 0x2a2d33, roughness: 0.45, metalness: 0.15, side: THREE.DoubleSide }));
  propMesh.applyMatrix4(propWorld);
  scene.add(propMesh);

  // a 50 mm scale bar, in the same world space as the figure
  const box2 = new THREE.Box3().setFromObject(propMesh);
  const bar = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.0025, 0.0025), new THREE.MeshStandardMaterial({ color: 0xd8d8d8, roughness: 0.6 }));
  bar.position.set(box2.min.x - 0.09, 0.004, box2.max.z);
  scene.add(bar);
  window.__gripApplied = Object.keys(g.localQuats || {}).length;
  window.__focus = propMesh.getWorldPosition(new THREE.Vector3()).toArray();
  window.__gripGeo = (() => {
    const tips = {};
    for (const f of ['index','middle','ring','pinky','thumb']) { const b = tBones.get(f + '_03_r') || tBones.get(f + '_03_l'); if (b) tips[f] = b.getWorldPosition(new THREE.Vector3()).toArray(); }
    const pw = propMesh.matrixWorld.elements;
    return { tips, propPos: [pw[12], pw[13], pw[14]], propAxis: [pw[4], pw[5], pw[6]], hand: handBone.getWorldPosition(new THREE.Vector3()).toArray() };
  })();

}

/* ---------------- the goblet, sized by the hands that hold it ---------------- */
if (str('prop', '0') === '1') {
  const hl = tBones.get('middle_01_l') || tBones.get('hand_l');
  const hr = tBones.get('middle_01_r') || tBones.get('hand_r');
  const pl = hl.getWorldPosition(new THREE.Vector3());
  const pr = hr.getWorldPosition(new THREE.Vector3());
  const gap = pl.distanceTo(pr);
  const r = Math.min(0.095, Math.max(0.035, gap * 0.46));
  const centre = pl.clone().add(pr).multiplyScalar(0.5);
  const mat = new THREE.MeshStandardMaterial({ color: str('propcolor','dark') === 'red' ? 0xcc2222 : 0x2a2d33, roughness: 0.45, metalness: 0.15 });
  const bell = new THREE.Mesh(new THREE.SphereGeometry(r, 40, 28), mat);
  bell.position.copy(centre);
  bell.scale.y = 0.92;
  const handle = new THREE.Mesh(new THREE.TorusGeometry(r * 0.62, r * 0.16, 16, 32, Math.PI * 1.1), mat);
  handle.position.copy(centre).add(new THREE.Vector3(0, r * 0.95, 0));
  handle.rotation.x = Math.PI / 2;
  handle.rotation.z = Math.PI * 0.45;
  scene.add(bell, handle);
  window.__prop = { gap: Math.round(gap * 1000) / 1000, r: Math.round(r * 1000) / 1000 };
  if (GRIP) window.__grip = solveGrip(centre, r);
  window.__focus = centre.toArray();
}



/* ---------------- grip: close the fingers on the prop ---------------- */
function solveGrip(bellCentre, bellR) {
  const CHAINS = [];
  for (const side of ['l', 'r']) {
    for (const [row, names] of Object.entries({
      index: ['index_01_', 'index_02_', 'index_03_'],
      middle: ['middle_01_', 'middle_02_', 'middle_03_'],
      ring: ['ring_01_', 'ring_02_', 'ring_03_'],
      little: ['little_01_', 'little_02_', 'little_03_'],
    })) {
      const chain = names.map((n) => n + side);
      if (chain.every((n) => tBones.has(n))) CHAINS.push(chain);
    }
  }
  const base = new Map();
  for (const c of CHAINS) for (const n of c) base.set(n, tBones.get(n).quaternion.clone());
  const AXES = [
    new THREE.Vector3(1, 0, 0), new THREE.Vector3(-1, 0, 0),
    new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, -1, 0),
    new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, 0, -1),
  ];
  const tipOf = (c) => tBones.get(c[2]).getWorldPosition(new THREE.Vector3());
  const setCurl = (c, axis, angle) => {
    for (const n of c) {
      const b = tBones.get(n);
      b.quaternion.copy(base.get(n)).multiply(new THREE.Quaternion().setFromAxisAngle(axis, angle));
    }
    root.updateMatrixWorld(true);
  };
  const out = [];
  for (const c of CHAINS) {
    setCurl(c, AXES[0], 0);
    const rest = tipOf(c).distanceTo(bellCentre);
    let best = { axis: AXES[0], angle: 0, err: Infinity };
    for (const axis of AXES) {
      for (let i = 0; i <= 48; i++) {
        const a = -1.2 + (3.0 * i) / 48;
        setCurl(c, axis, a);
        const err = Math.abs(tipOf(c).distanceTo(bellCentre) - bellR);
        if (err < best.err) best = { axis, angle: a, err };
      }
    }
    const angle = best.angle;
    setCurl(c, best.axis, angle);
    out.push({ chain: c[0], rest: +rest.toFixed(3), angle: +angle.toFixed(2), tip: +tipOf(c).distanceTo(bellCentre).toFixed(3) });
  }
  return out;
}


/* ---------------- experiment: carry the hand skin down the fingers ---------------- */
if (str('skinhand', '0') === '1') {
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xecebe6, roughness: 0.72, metalness: 0.0 });
  const R = parseFloat(str('skinr', '0.0085'));
  const chains = [['index_01_r','index_02_r','index_03_r'], ['middle_01_r','middle_02_r','middle_03_r'], ['ring_01_r','ring_02_r','ring_03_r'], ['little_01_r','little_02_r','little_03_r'], ['thumb_01_r','thumb_02_r']];
  let made = 0;
  for (const chain of chains) {
    for (let i = 0; i < chain.length; i++) {
      const b = tBones.get(chain[i]); if (!b) continue;
      const p0 = b.getWorldPosition(new THREE.Vector3());
      let p1;
      const next = chain[i + 1] ? tBones.get(chain[i + 1]) : null;
      if (next) p1 = next.getWorldPosition(new THREE.Vector3());
      else {
        const parent = i > 0 ? tBones.get(chain[i - 1]) : null;
        const dir = parent ? p0.clone().sub(parent.getWorldPosition(new THREE.Vector3())).normalize() : new THREE.Vector3(0, 1, 0);
        p1 = p0.clone().addScaledVector(dir, 0.022);
      }
      const len = p0.distanceTo(p1); if (!(len > 1e-4)) continue;
      const r = R * (1 - 0.18 * i);
      const geo = new THREE.CylinderGeometry(r, r * 0.94, len, 10, 1, false);
      const mesh = new THREE.Mesh(geo, skinMat);
      mesh.position.copy(p0).add(p1).multiplyScalar(0.5);
      mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), p1.clone().sub(p0).normalize());
      scene.add(mesh); made++;
    }
  }
  window.__skinHand = made;
}


/* ---------------- experiment: a whole-body skin derived from the muscle surface ---------------- */
if (str('bodyskin', '0') === '1') {
  const off = parseFloat(str('skinoffset', '0.004'));
  const op = parseFloat(str('skinopacity', '1'));
  const src = meshes.find((m) => /muscle/i.test((m.material && m.material.name) || '')) || meshes[0];
  const g0 = src.geometry;
  const geo = g0.clone();
  const pos = geo.attributes.position, nor = geo.attributes.normal;
  for (let i = 0; i < pos.count; i++) {
    pos.setXYZ(i,
      pos.getX(i) + nor.getX(i) * off,
      pos.getY(i) + nor.getY(i) * off,
      pos.getZ(i) + nor.getZ(i) * off);
  }
  if (str('smooth', '0') !== '0') {
    const n = pos.count, cell = 0.0015, map = new Map(), canon = new Int32Array(n);
    for (let i = 0; i < n; i++) {
      const k = Math.round(pos.getX(i) / cell) + '|' + Math.round(pos.getY(i) / cell) + '|' + Math.round(pos.getZ(i) / cell);
      if (!map.has(k)) map.set(k, i);
      canon[i] = map.get(k);
    }
    const adj = new Map();
    const idx = geo.index ? geo.index.array : null;
    const push = (a, b) => { let l = adj.get(a); if (!l) { l = []; adj.set(a, l); } l.push(b); };
    if (idx) for (let t = 0; t < idx.length; t += 3) {
      const a = canon[idx[t]], b = canon[idx[t + 1]], c = canon[idx[t + 2]];
      push(a, b); push(b, a); push(b, c); push(c, b); push(c, a); push(a, c);
    }
    const iters = parseInt(str('smooth', '2'), 10);
    const px = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { px[i * 3] = pos.getX(i); px[i * 3 + 1] = pos.getY(i); px[i * 3 + 2] = pos.getZ(i); }
    for (let it = 0; it < iters; it++) {
      const next = px.slice();
      for (const entry of adj) {
        const a = entry[0], list = entry[1];
        if (!list.length) continue;
        let sx = 0, sy = 0, sz = 0;
        for (const b of list) { sx += px[b * 3]; sy += px[b * 3 + 1]; sz += px[b * 3 + 2]; }
        const k = 1 / list.length, lam = 0.5;
        next[a * 3] = px[a * 3] * (1 - lam) + sx * k * lam;
        next[a * 3 + 1] = px[a * 3 + 1] * (1 - lam) + sy * k * lam;
        next[a * 3 + 2] = px[a * 3 + 2] * (1 - lam) + sz * k * lam;
      }
      px.set(next);
    }
    for (let i = 0; i < n; i++) pos.setXYZ(i, px[i * 3], px[i * 3 + 1], px[i * 3 + 2]);
    geo.computeVertexNormals();
    window.__smooth = { iterations: iters, welded: map.size, verts: n };
  }
  pos.needsUpdate = true;
  if (str('skipexisting', '1') === '1' && geo.index && src.skeleton) {
    const names = src.skeleton.bones.map((b) => b.name);
    const skipBone = (n) => /^(head|neck_02|hand_|index_|middle_|ring_|little_|thumb_|foot_|toes_)/.test(n || '');
    const si = geo.attributes.skinIndex, sw = geo.attributes.skinWeight;
    const vertSkip = new Uint8Array(pos.count);
    for (let i = 0; i < pos.count; i++) {
      let best = -1, bw = -1;
      for (let k = 0; k < 4; k++) { const w = sw.getComponent(i, k); if (w > bw) { bw = w; best = si.getComponent(i, k); } }
      vertSkip[i] = best >= 0 && skipBone(names[best]) ? 1 : 0;
    }
    const idx = geo.index.array, keep = [];
    for (let t = 0; t < idx.length; t += 3) {
      const a = idx[t], b = idx[t + 1], c = idx[t + 2];
      if (vertSkip[a] && vertSkip[b] && vertSkip[c]) continue;
      keep.push(a, b, c);
    }
    geo.setIndex(keep);
    window.__shellTris = keep.length / 3;
  }
  if (str('decimate', '0') !== '0' && geo.index) {
    const cellD = parseFloat(str('decimate', '0.004'));
    const nv = pos.count, idx = geo.index.array;
    const cells = new Map();
    const rep = new Int32Array(nv);
    const order = [];
    for (let i = 0; i < nv; i++) {
      const k = Math.round(pos.getX(i) / cellD) + '|' + Math.round(pos.getY(i) / cellD) + '|' + Math.round(pos.getZ(i) / cellD);
      let at = cells.get(k);
      if (at === undefined) { at = order.length; cells.set(k, at); order.push(i); }
      rep[i] = at;
    }
    const nv2 = order.length;
    const P = new Float32Array(nv2 * 3), N = new Float32Array(nv2 * 3);
    const SI = new Uint16Array(nv2 * 4), SW = new Float32Array(nv2 * 4);
    const siA = geo.attributes.skinIndex, swA = geo.attributes.skinWeight;
    for (let c = 0; c < nv2; c++) {
      const i = order[c];
      P[c * 3] = pos.getX(i); P[c * 3 + 1] = pos.getY(i); P[c * 3 + 2] = pos.getZ(i);
      N[c * 3] = nor.getX(i); N[c * 3 + 1] = nor.getY(i); N[c * 3 + 2] = nor.getZ(i);
      for (let k = 0; k < 4; k++) {
        if (siA) SI[c * 4 + k] = siA.getComponent(i, k);
        if (swA) SW[c * 4 + k] = swA.getComponent(i, k);
      }
    }
    const keep = [];
    for (let t = 0; t < idx.length; t += 3) {
      const a = rep[idx[t]], b = rep[idx[t + 1]], c = rep[idx[t + 2]];
      if (a === b || b === c || a === c) continue;
      keep.push(a, b, c);
    }
    geo.setAttribute('position', new THREE.BufferAttribute(P, 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(N, 3));
    if (siA) geo.setAttribute('skinIndex', new THREE.BufferAttribute(SI, 4));
    if (swA) geo.setAttribute('skinWeight', new THREE.BufferAttribute(SW, 4));
    geo.setIndex(keep);
    window.__decTris = keep.length / 3;
    window.__decVerts = nv2;
  }
  const mat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(str('skincolor', '#c79a78')), roughness: 0.62, metalness: 0.0,
    transparent: op < 0.999, opacity: op, depthWrite: op > 0.6,
  });
  const skin = new THREE.SkinnedMesh(geo, mat);
  skin.bind(src.skeleton, src.bindMatrix);
  skin.frustumCulled = false;
  skin.matrixAutoUpdate = false;
  skin.matrix.copy(src.matrix);
  src.parent.add(skin);
  window.__bodySkin = { offsetMm: Math.round(off * 1000), opacity: op, verts: pos.count };
}

/* ---------------- camera ---------------- */
const box = new THREE.Box3();
for (const m of meshes) { m.computeBoundingBox(); box.union(m.boundingBox.clone().applyMatrix4(m.matrixWorld)); }
const size = box.getSize(new THREE.Vector3()), center = box.getCenter(new THREE.Vector3());
const CLOSEUP = num('closeup', 0);
if (CLOSEUP > 0 && window.__focus) { center.fromArray(window.__focus); size.y = CLOSEUP; }
if (str('focushead', '0') === '1') { const hb = tBones.get('head') || tBones.get('neck_02'); if (hb) { center.copy(hb.getWorldPosition(new THREE.Vector3())); center.y += 0.04; size.y = CLOSEUP > 0 ? CLOSEUP : 0.24; } }
const tan = Math.tan((FOV * Math.PI) / 360);
const azr = (AZ * Math.PI) / 180, elr = (EL * Math.PI) / 180;
function placeCamera(d) {
  camera.position.set(center.x + d * Math.cos(elr) * Math.sin(azr), center.y + d * Math.sin(elr), center.z + d * Math.cos(elr) * Math.cos(azr));
  camera.lookAt(center); camera.updateMatrixWorld(true);
}
function projectedHeight() {
  const pts = [];
  for (const x of [box.min.x, box.max.x]) for (const y of [box.min.y, box.max.y]) for (const z of [box.min.z, box.max.z]) {
    const v = new THREE.Vector3(x, y, z).project(camera); pts.push((-v.y * 0.5 + 0.5) * H);
  }
  return Math.max(...pts) - Math.min(...pts);
}
let d = (size.y * H) / (2 * BODYPX * tan);
placeCamera(d); renderer.render(scene, camera);
if (CLOSEUP > 0) {
  d = (CLOSEUP * H) / (2 * BODYPX * tan);
  placeCamera(d); renderer.render(scene, camera);
} else {
  for (let i = 0; i < 4; i++) { const s = projectedHeight() / BODYPX; if (Math.abs(s - 1) < 0.004) break; d *= s; placeCamera(d); renderer.render(scene, camera); }
}

if (q.has('analyse')) {
  const rows = srcClip.tracks.map((t) => {
    const node = t.name.split('.')[0];
    const path = t.name.split('.').slice(1).join('.');
    let range = 0;
    if (path === 'quaternion') {
      const v = t.values, n = t.times.length;
      for (let i = 0; i < n; i++) {
        let d = Math.abs(v[i*4]*v[0] + v[i*4+1]*v[1] + v[i*4+2]*v[2] + v[i*4+3]*v[3]);
        d = Math.min(1, d);
        range = Math.max(range, 2 * Math.acos(d) * 180 / Math.PI);
      }
    }
    return { node, path, range: Math.round(range * 100) / 100, mapped: MAPPED_SRC.has(node) };
  });
  const rot = rows.filter((r) => r.path === 'quaternion');
  const unmapped = rot.filter((r) => !r.mapped).sort((a, b) => b.range - a.range);
  const mapped = rot.filter((r) => r.mapped);
  const med = (arr) => { const a = arr.map((r) => r.range).sort((x, y) => x - y); return a.length ? Math.round(a[Math.floor(a.length/2)] * 100) / 100 : null; };
  const ribs = unmapped.filter((r) => /^(Rib|T[0-9]|C[0-9])/.test(r.node));
  window.__analysis = {
    tracks: rows.length, rotChannels: rot.length,
    mappedRot: mapped.length, unmappedRot: unmapped.length,
    unmappedMedian: med(unmapped), unmappedMax: Math.round(Math.max(...unmapped.map((r) => r.range)) * 100) / 100,
    ribsCount: ribs.length, ribsMedian: med(ribs), ribsMax: ribs.length ? Math.max(...ribs.map((r) => r.range)) : null,
    mappedMax: Math.round(Math.max(...mapped.map((r) => r.range)) * 100) / 100,
    topUnmapped: unmapped.slice(0, 12),
    translation: rows.filter((r) => r.path === 'translation').map((r) => ({ node: r.node, mapped: r.mapped })),
  };
}

window.__stats = {
  prop: window.__prop || null,
  grip: window.__grip || null,
  mode: CONTROL ? 'control:' + CONTROL : 'retarget', ft: FT, hl: HL, painted, painted2,
  mapped: order.length, unmappedKeys: Object.keys(MAP).length - order.length,
  bodyPx: Math.round(projectedHeight() * 10) / 10,
  worldBoxY: [Math.round(box.min.y * 1000) / 1000, Math.round(box.max.y * 1000) / 1000],
  hipScale: Math.round(hipScale * 1000) / 1000, srcHipY: Math.round(srcHipY * 1000) / 1000, tgtHipY: Math.round(tgtHipY * 1000) / 1000,
  tris: 207020, mapOn: !!meshes[0].material.map, mapIsPalette: meshes[0].material.map === palette,
  clipDuration: srcClip.duration, srcTracks: srcClip.tracks.length,
};
window.__ready = true;
