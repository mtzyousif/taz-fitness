// The old body with only three muscles lit, to check the bone-based layer map by eye.
// biceps -> LeftArm/RightArm, abs -> Spine/Spine1, quads -> LeftUpLeg/RightUpLeg
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const q = new URLSearchParams(location.search);
const W = 378, H = 320;
const stage = document.getElementById('stage');
stage.style.width = W + 'px'; stage.style.height = H + 'px';

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
renderer.setPixelRatio(1);
renderer.setSize(W, H);
stage.appendChild(renderer.domElement);
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(28, W / H, 0.01, 100);
scene.add(new THREE.HemisphereLight(0xffffff, 0x2a2a2e, 2.1));
const key = new THREE.DirectionalLight(0xffffff, 1.5); key.position.set(1.2, 2.0, 1.6); scene.add(key);
const rim = new THREE.DirectionalLight(0xdfe6ff, 0.7); rim.position.set(-1.4, 1.2, -1.2); scene.add(rim);

const loader = new GLTFLoader();
const gltf = await loader.loadAsync('model/body.fitted.glb');
const root = gltf.scene;
scene.add(root);
root.updateMatrixWorld(true);

// the hard cases: biceps vs triceps share one bone, the rectus sits on spine bones that carry
// several layers, and the serratus is one of the three low-confidence entries.
const ARMS = ['LeftArm', 'RightArm'];
const TORSO = ['Spine', 'Spine1'];
const COLORS = { biceps: [0.92, 0.36, 0.16], triceps: [0.16, 0.45, 0.92], abs: [0.95, 0.78, 0.15], obliques: [0.75, 0.35, 0.85], serratus: [0.2, 0.8, 0.45] };

let mesh = null;
root.traverse((o) => { if (o.isSkinnedMesh && !mesh) mesh = o; });
const skel = mesh.skeleton;
const names = skel.bones.map((b) => b.name);
const si = mesh.geometry.attributes.skinIndex, sw = mesh.geometry.attributes.skinWeight;
const n = mesh.geometry.attributes.position.count;
const MAP = q.get('map') || 'derived';
const SHOW = (q.get('show') || 'biceps,triceps,abs,obliques,serratus').split(',');
// palette experiment: the app's own tokens against a muted alternative, on the same body
const TINT1 = q.get('tint1'), TINT2 = q.get('tint2');
const PRIM = (q.get('primary') || 'quads').split(',').filter(Boolean);
const SEC = (q.get('secondary') || '').split(',').filter(Boolean);
const hexRGB = (h) => [parseInt(h.slice(1,3),16)/255, parseInt(h.slice(3,5),16)/255, parseInt(h.slice(5,7),16)/255];
const PALETTE = { 'anterior-deltoid': [0.95, 0.55, 0.15], 'lateral-deltoid': [0.95, 0.8, 0.15], 'posterior-deltoid': [0.6, 0.4, 0.9], biceps: [0.92, 0.36, 0.16], triceps: [0.16, 0.45, 0.92], abs: [0.95, 0.78, 0.15], obliques: [0.75, 0.35, 0.85], serratus: [0.2, 0.8, 0.45], forearms: [0.4, 0.7, 0.5], lats: [0.3, 0.6, 0.9] };
let shipped = null;
if (MAP === 'bin') {
  const BINFILE = q.get('bin') || 'model/shell-muscles.bin';
  const raw = await (await fetch(BINFILE)).arrayBuffer();
  const bytes = new Uint8Array(raw);
  const names = (await (await fetch('model/shell-layers.json')).json()).layers;
  shipped = new Array(n);
  for (let i = 0; i < n; i++) {
    const ids = [bytes[i*6], bytes[i*6+1], bytes[i*6+2]], w = [bytes[i*6+3], bytes[i*6+4], bytes[i*6+5]];
    let k = 0; for (let j = 1; j < 3; j++) if (w[j] > w[k]) k = j;
    const id = ids[k];
    shipped[i] = id === 0 || id > names.length ? null : names[id-1];
  }
  window.__shippedCounts = {};
  for (const s of shipped) if (s) window.__shippedCounts[s] = (window.__shippedCounts[s] || 0) + 1;
}

const col = new Float32Array(n * 3);
const counts = {};
const boneAt = {};
for (const nm of [...ARMS, ...TORSO]) { const b = skel.bones.find((x) => x.name === nm); if (b) boneAt[nm] = b.getWorldPosition(new THREE.Vector3()); }
const posA = mesh.geometry.attributes.position;
const vv = new THREE.Vector3();
for (let i = 0; i < n; i++) {
  let best = -1, bw = -1;
  for (let k = 0; k < 4; k++) { const w = sw.getComponent(i, k); if (w > bw) { bw = w; best = si.getComponent(i, k); } }
  const name = best >= 0 ? names[best] : '';
  col[i * 3] = 0.86; col[i * 3 + 1] = 0.85; col[i * 3 + 2] = 0.82;
  vv.fromBufferAttribute(posA, i).applyMatrix4(mesh.matrixWorld);
  const paint = (layer) => {
    let c = PALETTE[layer] || COLORS[layer];
    if (TINT1 && PRIM.includes(layer)) c = hexRGB(TINT1);
    else if (TINT2 && SEC.includes(layer)) c = hexRGB(TINT2); if (!c || !SHOW.includes(layer)) return; col[i * 3] = c[0]; col[i * 3 + 1] = c[1]; col[i * 3 + 2] = c[2]; counts[layer] = (counts[layer] || 0) + 1; };
  if (shipped) { const s = shipped[i]; if (s) paint(s); }
  else {
    if (ARMS.includes(name) && boneAt[name]) {
      paint(vv.z >= boneAt[name].z ? 'biceps' : 'triceps');
    } else {
    // the torso: bones do not reach it on this body (Head alone dominates 3,692 of 12,010
    // vertices), so the bands are parametric in the body's own space. Measured: height 1.716 m,
    // front is +Z, depth -0.144 to 0.149.
    const x = posA.getX(i), y = posA.getY(i), z = posA.getZ(i);
    const ax = Math.abs(x);
    if (z > 0.02 && y > 0.92 && y < 1.27 && ax < 0.105) paint('abs');
    else if (z > 0.0 && y > 0.92 && y < 1.22 && ax >= 0.105 && ax < 0.165) paint('obliques');
    else if (z > 0.01 && y >= 1.20 && y < 1.32 && ax >= 0.10 && ax < 0.15) paint('serratus');
    }
  }
}
mesh.geometry.setAttribute('color', new THREE.BufferAttribute(col, 3));
mesh.material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.72, metalness: 0.0 });
mesh.frustumCulled = false;

const box = new THREE.Box3().setFromObject(root);
const size = box.getSize(new THREE.Vector3()), center = box.getCenter(new THREE.Vector3());
const AZ = parseFloat(q.get('az') || '20') * Math.PI / 180, EL = parseFloat(q.get('el') || '8') * Math.PI / 180;
const tan = Math.tan((28 * Math.PI) / 360);
const d = (size.y * H) / (2 * 269 * tan);
camera.position.set(center.x + d * Math.cos(EL) * Math.sin(AZ), center.y + d * Math.sin(EL), center.z + d * Math.cos(EL) * Math.cos(AZ));
camera.lookAt(center);
renderer.render(scene, camera);

window.__stats = { tris: mesh.geometry.index ? mesh.geometry.index.count / 3 : n / 3, verts: n, nodes: 0, counts };
window.__ready = true;
