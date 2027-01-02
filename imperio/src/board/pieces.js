// Modelos 3D montados com primitivas: peões, construções, árvores e dados.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const materials = new Map();
export function mat(color, options = {}) {
  const key = color + JSON.stringify(options);
  if (!materials.has(key)) materials.set(key, new THREE.MeshStandardMaterial({ color, roughness: 0.45, metalness: 0.05, ...options }));
  return materials.get(key);
}
const mesh = (geometry, material, x = 0, y = 0, z = 0) => {
  const m = new THREE.Mesh(geometry, material);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
};
const box = (w, h, d, c, x, y, z) => mesh(new RoundedBoxGeometry(w, h, d, 2, Math.min(w, h, d) * 0.12), mat(c), x, y, z);
const cyl = (r1, r2, h, c, x, y, z, n = 20) => mesh(new THREE.CylinderGeometry(r1, r2, h, n), typeof c === 'string' ? mat(c) : c, x, y, z);
const ball = (r, c, x, y, z) => mesh(new THREE.SphereGeometry(r, 20, 14), mat(c), x, y, z);
const group = (...items) => { const g = new THREE.Group(); g.add(...items); return g; };

export const PAWN_SCALE = 1.4;
const PAWN = {
  foguete(c) {
    const fins = [0, 1, 2].map((k) => { const f = box(0.04, 0.16, 0.14, '#14213d', Math.sin(k * 2.09) * 0.13, 0.2, Math.cos(k * 2.09) * 0.13); f.rotation.y = k * 2.09; return f; });
    return [cyl(0.12, 0.13, 0.32, c, 0, 0.34, 0), mesh(new THREE.ConeGeometry(0.125, 0.2, 20), mat('#ffffff'), 0, 0.6, 0), ball(0.06, '#9be7ff', 0, 0.4, 0.1), cyl(0.07, 0.1, 0.07, '#ffb800', 0, 0.15, 0), ...fins];
  },
  coroa(c) {
    const gold = mat('#ffc62e', { metalness: 0.5, roughness: 0.25 });
    const spikes = Array.from({ length: 6 }, (_, k) => { const a = (k / 6) * Math.PI * 2; return [mesh(new THREE.ConeGeometry(0.07, 0.2, 4), gold, Math.sin(a) * 0.16, 0.42, Math.cos(a) * 0.16), mesh(new THREE.SphereGeometry(0.035, 10, 8), mat(c), Math.sin(a) * 0.16, 0.54, Math.cos(a) * 0.16)]; }).flat();
    return [cyl(0.21, 0.19, 0.2, gold, 0, 0.24, 0), cyl(0.215, 0.215, 0.06, c, 0, 0.18, 0), ...spikes];
  },
  diamante(c) {
    const m = mat(c, { flatShading: true, roughness: 0.08, metalness: 0.3 });
    const tip = mesh(new THREE.ConeGeometry(0.23, 0.32, 8), m, 0, 0.32, 0); tip.rotation.x = Math.PI;
    return [tip, mesh(new THREE.CylinderGeometry(0.13, 0.23, 0.12, 8), m, 0, 0.54, 0), cyl(0.1, 0.13, 0.08, '#ffc62e', 0, 0.14, 0)];
  },
  carro(c) {
    const wheels = [[-1, -1], [-1, 1], [1, -1], [1, 1]].map(([x, z]) => { const w = cyl(0.075, 0.075, 0.06, '#14213d', x * 0.14, 0.17, z * 0.14); w.rotation.x = Math.PI / 2; return w; });
    return [box(0.48, 0.13, 0.27, c, 0, 0.25, 0), box(0.26, 0.13, 0.23, '#d8f4ff', -0.02, 0.37, 0), box(0.28, 0.03, 0.25, c, -0.02, 0.44, 0), ...wheels];
  },
  barco(c) {
    const hull = mesh(new THREE.CylinderGeometry(0.28, 0.17, 0.16, 20), mat(c), 0, 0.2, 0); hull.scale.z = 0.55;
    const sail = mesh(new THREE.ConeGeometry(0.19, 0.38, 3), mat('#ffffff'), 0.03, 0.52, 0); sail.scale.z = 0.25;
    return [hull, cyl(0.016, 0.016, 0.5, '#8a5a3b', 0, 0.48, 0), sail, box(0.12, 0.05, 0.02, '#ffc62e', 0.06, 0.74, 0)];
  },
  aviao(c) {
    const body = mesh(new THREE.CapsuleGeometry(0.085, 0.34, 6, 16), mat('#ffffff'), 0, 0.38, 0); body.rotation.z = Math.PI / 2;
    return [body, box(0.13, 0.03, 0.58, c, 0.02, 0.37, 0), box(0.09, 0.025, 0.24, c, -0.22, 0.42, 0), box(0.1, 0.15, 0.03, c, -0.22, 0.49, 0), cyl(0.02, 0.03, 0.2, '#14213d', 0, 0.2, 0)];
  },
};

export function makePawn(type, color) {
  const g = group(cyl(0.21, 0.24, 0.07, color, 0, 0.035, 0, 28), cyl(0.19, 0.21, 0.025, '#ffffff', 0, 0.08, 0, 28), ...(PAWN[type] || PAWN.foguete)(color));
  g.scale.setScalar(PAWN_SCALE);
  return g;
}

function house(color) {
  const roof = mesh(new THREE.ConeGeometry(0.135, 0.12, 4), mat('#d9402f'), 0, 0.2, 0); roof.rotation.y = Math.PI / 4;
  return group(box(0.16, 0.15, 0.16, color, 0, 0.075, 0), roof);
}
function windows(w, h, d, rows) {
  return Array.from({ length: rows }, (_, k) => box(w + 0.012, 0.045, d + 0.012, '#bfefff', 0, 0.09 + (k * (h - 0.1)) / rows, 0));
}
function tower() { return group(box(0.26, 0.56, 0.24, '#2f7bff', 0, 0.28, 0), ...windows(0.26, 0.56, 0.24, 5), box(0.14, 0.06, 0.12, '#14213d', 0, 0.59, 0)); }
function hotel() {
  return group(box(0.68, 0.34, 0.25, '#ff4d3d', 0, 0.17, 0), box(0.3, 0.78, 0.25, '#ff6a50', 0, 0.39, 0), ...windows(0.3, 0.78, 0.25, 6), ...windows(0.68, 0.34, 0.25, 2),
    mesh(new THREE.ConeGeometry(0.11, 0.18, 4), mat('#ffc62e', { metalness: 0.5, roughness: 0.25 }), 0, 0.87, 0));
}
/** Construções de um nível, alinhadas ao eixo X. */
export function makeBuildings(kind, level) {
  if (kind !== 'cor') return group(box(0.2, 0.34, 0.2, '#fff6df', 0, 0.17, 0), cyl(0.17, 0.11, 0.14, '#28b6d8', 0, 0.41, 0), box(0.5, 0.12, 0.2, '#ffb800', 0, 0.06, 0));
  if (level === 5) return hotel();
  if (level === 4) return tower();
  const g = new THREE.Group();
  for (let k = 0; k < level; k++) { const h = house(['#ffffff', '#ffe9b8', '#d7f3ff'][k]); h.position.x = (k - (level - 1) / 2) * 0.27; g.add(h); }
  return g;
}

export function makeTree(scale = 1) {
  const g = group(cyl(0.03, 0.04, 0.16, '#8a5a3b', 0, 0.08, 0, 8), ball(0.15, '#2f9e5b', 0, 0.27, 0), ball(0.1, '#45b96d', 0.06, 0.38, 0.03));
  g.scale.setScalar(scale);
  return g;
}
export function makeSkyscraper(w, h, color) {
  return group(box(w, h, w, color, 0, h / 2, 0), ...windows(w, h, w, Math.round(h / 0.16)), box(w * 0.5, 0.06, w * 0.5, '#14213d', 0, h + 0.03, 0));
}

function face(value) {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const x = c.getContext('2d');
  x.fillStyle = '#ffffff'; x.fillRect(0, 0, 128, 128);
  x.fillStyle = value === 1 ? '#ff4d3d' : '#14213d';
  const P = { 1: [[1, 1]], 2: [[0, 0], [2, 2]], 3: [[0, 0], [1, 1], [2, 2]], 4: [[0, 0], [0, 2], [2, 0], [2, 2]], 5: [[0, 0], [0, 2], [2, 0], [2, 2], [1, 1]], 6: [[0, 0], [0, 1], [0, 2], [2, 0], [2, 1], [2, 2]] };
  for (const [a, b] of P[value]) { x.beginPath(); x.arc(32 + a * 32, 32 + b * 32, value === 1 ? 19 : 13, 0, 7); x.fill(); }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshStandardMaterial({ map: t, roughness: 0.25 });
}
// Ordem das faces do BoxGeometry: +x −x +y −y +z −z
const FACES = [3, 4, 1, 6, 2, 5];
const UP = { 1: [0, 0, 0], 6: [Math.PI, 0, 0], 2: [-Math.PI / 2, 0, 0], 5: [Math.PI / 2, 0, 0], 3: [0, 0, Math.PI / 2], 4: [0, 0, -Math.PI / 2] };
export const dieRotation = (value, yaw) => new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(...UP[value])));
export function makeDie() {
  return mesh(new RoundedBoxGeometry(0.62, 0.62, 0.62, 4, 0.09), FACES.map(face), 0, 0.31, 0);
}
