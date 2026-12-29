import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const q = new URLSearchParams(location.search);
const num = (k, d) => (q.has(k) ? parseFloat(q.get(k)) : d);
const str = (k, d) => (q.has(k) ? q.get(k) : d);

const W = num('w', 378);
const H = num('h', 320);
const DPR = num('dpr', 3);
const POSE = str('pose', 'squat_bottom');
const CLIP = str('clip', '');
const CLIP_T = num('t', 1.9);
const HL = str('hl', 'quads');           // group id, or '' for none
const HL2 = str('hl2', '');              // second group (secondary)
const BODYPX = num('bodypx', 0);         // 0 = fill frame
const FILL = num('fill', 0.86);          // used when bodypx = 0
const AZ = num('az', 22);
const EL = num('el', 7);
const FOV = num('fov', 35);
const EXP = num('exp', 1.0);
const BG = str('bg', 'app');
const TINT = str('tint', '234,138,52');
const TINT2 = str('tint2', '200,74,42');
const BODY = str('body', '231,228,222');
const BONE = str('bone', '214,208,196');
const CONN = str('conn', '236,233,227');
const SHELL = str('shell', '240,238,234');
const FLOOR = str('floor', '0');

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

const key = new THREE.DirectionalLight(0xfff6ea, 2.4);
key.position.set(-1.6, 2.6, 2.4);
const fill = new THREE.DirectionalLight(0xdfe8ff, 0.7);
fill.position.set(2.2, 1.2, 1.6);
const rim = new THREE.DirectionalLight(0xffffff, 1.1);
rim.position.set(0.4, 2.0, -3.0);
scene.add(key, fill, rim, new THREE.HemisphereLight(0xffffff, 0x1a1a20, 0.35));

const camera = new THREE.PerspectiveCamera(FOV, W / H, 0.02, 40);

if (FLOOR === '1') {
  const g = new THREE.Mesh(
    new THREE.CircleGeometry(1.4, 64),
    new THREE.MeshStandardMaterial({ color: 0x101012, roughness: 1, metalness: 0 })
  );
  g.rotation.x = -Math.PI / 2;
  g.position.y = 0;
  scene.add(g);
}

const meta = await (await fetch('model/human-muscle-rig.json')).json();
const gltf = await new GLTFLoader().loadAsync('model/human-muscle-rig.male.glb');
const root = gltf.scene;
scene.add(root);

/* ---------------- palette ---------------- */
const { cells, cellPixels, rows, width, height, shadeMin } = meta.palette;
const data = new Uint8Array(width * height * 4);
const palette = new THREE.DataTexture(data, width, height, THREE.RGBAFormat);
palette.colorSpace = THREE.SRGBColorSpace;
palette.flipY = false;
palette.minFilter = palette.magFilter = THREE.LinearFilter;
palette.generateMipmaps = false;

const rgb = (s) => s.split(',').map((v) => Math.round(parseFloat(v)));
const BODY_C = rgb(BODY), BONE_C = rgb(BONE), CONN_C = rgb(CONN), SHELL_C = rgb(SHELL);
const TINT_C = rgb(TINT), TINT2_C = rgb(TINT2);

function paint(cell, [r, g, b], alpha = 255, floor = shadeMin) {
  for (let row = 0; row < rows; row++) {
    const f = floor + (1 - floor) * (row / (rows - 1));
    for (let p = 0; p < cellPixels; p++) {
      const i = (row * width + cell * cellPixels + p) * 4;
      data[i] = Math.round(r * f);
      data[i + 1] = Math.round(g * f);
      data[i + 2] = Math.round(b * f);
      data[i + 3] = alpha;
    }
  }
}

const layerColor = { muscles: BODY_C, bones: BONE_C, connective: CONN_C, shell: SHELL_C };
for (const s of meta.structures) paint(s.cell, layerColor[s.layer] ?? BODY_C);

const byId = new Map(meta.structures.map((s) => [s.id, s]));
function paintGroup(gid, color) {
  const g = meta.groups.find((x) => x.id === gid);
  if (!g) return 0;
  let n = 0;
  for (const id of g.structures) {
    const s = byId.get(id);
    if (!s) continue;
    paint(s.cell, color);
    n++;
    if (s.surface) {
      const cov = byId.get(s.surface);
      if (cov) paint(cov.cell, color);
    }
  }
  return n;
}
const painted = HL ? paintGroup(HL, TINT_C) : 0;
const painted2 = HL2 ? paintGroup(HL2, TINT2_C) : 0;
const IDS = str('ids', '');
if (IDS) for (const id of IDS.split(',')) { const s = byId.get(id.trim()); if (s) paint(s.cell, TINT_C); }
// patches: a patch cell shows the deep structure that lies under a covering one
for (const p of meta.patches || []) {
  const cover = byId.get(p.covering);
  const deep = byId.get(p.structure ?? p.deep ?? p.id);
  const isLit = deep && (HL && meta.groups.find((g) => g.id === HL)?.structures.includes(deep.id));
  paint(p.cell, isLit ? TINT_C : (cover ? (layerColor[cover.layer] ?? BODY_C) : BODY_C));
}
palette.needsUpdate = true;

const meshes = [];
root.traverse((o) => {
  if (!o.isMesh && !o.isSkinnedMesh) return;
  o.frustumCulled = false;
  const m = o.material;
  m.map = palette;
  m.roughness = 0.86;
  m.metalness = 0.0;
  m.needsUpdate = true;
  if (o.isSkinnedMesh) meshes.push(o);
});

/* ---------------- pose ---------------- */
const bones = new Map();
root.traverse((o) => { if (o.isBone) bones.set(o.name, o); });
const rootBone = root.getObjectByName('root') || bones.get('root');

function applyPose(name) {
  const pose = meta.poses[name];
  for (const b of bones.values()) b.quaternion.identity();
  if (pose.rotations) {
    for (const [joint, qq] of Object.entries(pose.rotations)) {
      const b = bones.get(joint);
      if (b) b.quaternion.fromArray(qq);
    }
  }
  const rest = meta.poses.rest.rootTranslation;
  const tr = pose.rootTranslation || rest;   // absolute offset from the origin, not a delta
  rootBone.position.set(tr[0], tr[1], tr[2]);
  root.updateMatrixWorld(true);
}

let mixer = null;
if (CLIP) {
  applyPose('rest');
  const clip = THREE.AnimationClip.findByName(gltf.animations, CLIP);
  if (!clip) throw new Error('no clip ' + CLIP);
  mixer = new THREE.AnimationMixer(root);
  const action = mixer.clipAction(clip);
  action.play();
  mixer.setTime(CLIP_T);
  root.updateMatrixWorld(true);
} else {
  applyPose(POSE);
}
for (const m of meshes) m.skeleton.update();

/* ---------------- fit camera to the posed body ---------------- */
const box = new THREE.Box3();
for (const m of meshes) { m.computeBoundingBox(); box.union(m.boundingBox.clone().applyMatrix4(m.matrixWorld)); }
const size = box.getSize(new THREE.Vector3());
const center = box.getCenter(new THREE.Vector3());

const bodyPxTarget = BODYPX > 0 ? BODYPX : H * FILL;
const tan = Math.tan((FOV * Math.PI) / 360);
const dist = (size.y * H) / (2 * bodyPxTarget * tan);

const azr = (AZ * Math.PI) / 180, elr = (EL * Math.PI) / 180;
function placeCamera(d) {
  camera.position.set(
    center.x + d * Math.cos(elr) * Math.sin(azr),
    center.y + d * Math.sin(elr),
    center.z + d * Math.cos(elr) * Math.cos(azr)
  );
  camera.lookAt(center);
  camera.updateMatrixWorld(true);
}
placeCamera(dist);

function projectedBoxPx() {
  const pts = [];
  for (const x of [box.min.x, box.max.x]) for (const y of [box.min.y, box.max.y]) for (const z of [box.min.z, box.max.z]) {
    const v = new THREE.Vector3(x, y, z).project(camera);
    pts.push([(v.x * 0.5 + 0.5) * W, (-v.y * 0.5 + 0.5) * H]);
  }
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
  return { w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys), x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) };
}

renderer.render(scene, camera);
let pbox = projectedBoxPx();
// perspective makes the projected height differ from the straight fit: converge in 2-3 steps
let d = dist;
for (let i = 0; i < 4; i++) {
  const scale = pbox.h / bodyPxTarget;
  if (Math.abs(scale - 1) < 0.004) break;
  d *= scale;
  placeCamera(d);
  renderer.render(scene, camera);
  pbox = projectedBoxPx();
}

let tris = 0;
for (const m of meshes) {
  const g = m.geometry;
  tris += (g.index ? g.index.count : g.attributes.position.count) / 3;
}

window.__stats = {
  w: W, h: H, dpr: DPR, pose: POSE, clip: CLIP, t: CLIP_T, hl: HL, painted, painted2,
  bodyPx: Math.round(pbox.h * 10) / 10, bodyW: Math.round(pbox.w * 10) / 10,
  box: [pbox.x0, pbox.y0, pbox.x1, pbox.y1].map((v) => Math.round(v * 10) / 10),
  worldBox: { min: box.min.toArray(), max: box.max.toArray() },
  tris, meshes: meshes.length,
  calls: renderer.info.render.calls, trianglesDrawn: renderer.info.render.triangles,
  bones: bones.size,
};
window.__ready = true;
