import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { flowerBed } from './flowers.js';

// Axes: +x along the promenade, -z out over the lake, town behind z = 16.
export const SPOTS = {
  start: [-26, 6], stall: [-14, 10.5], jetty: [26, -5.6], table: [0, 9.6], flowers: [14, 10.4], pier: [-29.3, -25], airport: [0, 296.5], desk: [5, 301.5],
};
export const SEATS = { body: [0.72, 9.6], mariam: [-0.72, 9.6] };

const WALK = [[-44, 7.4, 0.7, 15], [7.4, 20.6, 9.7, 15], [20.6, 44, 0.7, 15], [-31, -28.7, -22, 1], [-34.4, -26.8, -27, -21.4], [25, 27, -7, 1], [-10.2, 10.2, 291.2, 310.5]];
const BLOCKS = [[-16.3, -11.7, 11.6, 15.5], [-0.75, 0.75, 9, 10.2], [11.9, 16.1, 11.7, 15.5], [2.1, 6.9, 302.5, 305.2], [-8.2, -5.8, 295.6, 296.4], [-8.2, -5.8, 300.1, 300.9], [-8.2, -5.8, 304.6, 305.4]];
const POSTS = [[-32.8, -24.6, 1.5]];

const inWalk = (x, z) => WALK.some((r) => x >= r[0] && x <= r[1] && z >= r[2] && z <= r[3])
  && !BLOCKS.some((r) => x > r[0] - 0.25 && x < r[1] + 0.25 && z > r[2] - 0.25 && z < r[3] + 0.25)
  && !POSTS.some((p) => (x - p[0]) ** 2 + (z - p[1]) ** 2 < p[2] ** 2);
export const walkable = inWalk;

export function moveOnLand(p, dx, dz) {
  if (inWalk(p.x + dx, p.z + dz)) { p.x += dx; p.z += dz; return true; }
  if (dx && inWalk(p.x + dx, p.z)) { p.x += dx; return true; }
  if (dz && inWalk(p.x, p.z + dz)) { p.z += dz; return true; }
  return false;
}

export function clampBoat(b) {
  b.x = THREE.MathUtils.clamp(b.x, -75, 75); b.z = THREE.MathUtils.clamp(b.z, -95, -10);
  if (b.x > -38 && b.x < -23 && b.z > -31) { // keep off the pier
    const l = b.x + 38, r = -23 - b.x, f = b.z + 31, m = Math.min(l, r, f);
    if (m === l) b.x = -38; else if (m === r) b.x = -23; else b.z = -31;
  }
}

export class Batch {
  parts = [];
  add(geo, color, p = [0, 0, 0], r = [0, 0, 0], s = [1, 1, 1]) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    g.deleteAttribute('uv');
    g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)), new THREE.Vector3(...s)));
    const c = new THREE.Color(color), n = g.attributes.position.count, a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(a, 3));
    this.parts.push(g); return this;
  }
  mesh(mat) { const m = new THREE.Mesh(mergeGeometries(this.parts), mat); this.parts = []; return m; }
}

export const BOX = new THREE.BoxGeometry(1, 1, 1), CYL = new THREE.CylinderGeometry(1, 1, 1, 14), SPH = new THREE.SphereGeometry(1, 14, 10);
export const BLOB = new THREE.IcosahedronGeometry(1, 1), CONE = new THREE.ConeGeometry(1, 1, 12);
const ROOF = new THREE.ConeGeometry(Math.SQRT1_2, 1, 4).rotateY(Math.PI / 4);

let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

export function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

export function sign(text, w, h, bg, fg, x, y, z, ry, scene) {
  const tex = canvasTex(1024, Math.round(1024 * h / w), (g, W, H) => {
    g.fillStyle = bg; g.fillRect(0, 0, W, H); g.strokeStyle = fg; g.lineWidth = 6; g.strokeRect(14, 14, W - 28, H - 28);
    let s = H * 0.56; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = fg;
    do { g.font = `600 ${s}px Fraunces, Georgia, serif`; s -= 4; } while (g.measureText(text).width > W * 0.88);
    g.fillText(text, W / 2, H * 0.53);
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshLambertMaterial({ map: tex, emissiveMap: tex, emissive: '#ffffff', emissiveIntensity: 0.22 }));
  m.position.set(x, y, z); m.rotation.y = ry; scene.add(m); return m;
}

function awning(b, x, y, z, w, d, c1, c2) {
  const n = Math.round(w / 0.4), sw = w / n;
  for (let i = 0; i < n; i++) {
    const col = i % 2 ? c2 : c1, px = x - w / 2 + sw * (i + 0.5);
    b.add(BOX, col, [px, y, z], [-0.32, 0, 0], [sw, 0.05, d]);
    b.add(BOX, col, [px, y - Math.sin(0.32) * d / 2 - 0.12, z - Math.cos(0.32) * d / 2], [0, 0, 0], [sw, 0.24, 0.04]);
  }
}

function makeBoat(color, big) {
  const g = new THREE.Group(), L = 4.8, W = 0.92, N = 18, M = 10, pos = [], idx = [];
  const wid = (t) => W * Math.pow(Math.sin(Math.PI * Math.min(1, 0.2 + t * 0.8)), 0.6);
  for (let i = 0; i <= N; i++) for (let j = 0; j <= M; j++) {
    const t = i / N, a = (j / M - 0.5) * Math.PI, w = Math.max(0.001, wid(t));
    pos.push(w * Math.sin(a), 0.42 + t * t * 0.2 - Math.cos(a) * (0.62 - t * t * 0.18), (t - 0.5) * L);
  }
  for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { const a = i * (M + 1) + j, b = a + M + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  const hull = new THREE.BufferGeometry(); hull.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); hull.setIndex(idx); hull.computeVertexNormals();
  const hm = new THREE.Mesh(hull, new THREE.MeshLambertMaterial({ color, side: THREE.DoubleSide })); hm.castShadow = true; g.add(hm);
  // deck that keeps the lake out, and a closed stern
  const dp = [], di = []; for (let i = 0; i <= N; i++) { const t = i / N, w = wid(t) * 0.9 * (1 - t * t * 0.25); dp.push(-w, 0.12, (t - 0.5) * L, w, 0.12, (t - 0.5) * L); if (i < N) { const q = i * 2; di.push(q, q + 2, q + 1, q + 1, q + 2, q + 3); } }
  const c0 = dp.length / 3; dp.push(0, 0.42, -L / 2); for (let j = 0; j <= M; j++) dp.push(pos[j * 3], pos[j * 3 + 1], pos[j * 3 + 2]); for (let j = 0; j < M; j++) di.push(c0, c0 + j + 1, c0 + j + 2);
  const dg = new THREE.BufferGeometry(); dg.setAttribute('position', new THREE.Float32BufferAttribute(dp, 3)); dg.setIndex(di); dg.computeVertexNormals();
  g.add(new THREE.Mesh(dg, new THREE.MeshLambertMaterial({ color: '#a9713f', side: THREE.DoubleSide, flatShading: true })));
  const b = new Batch();
  for (let i = 0; i < N; i++) for (const s of [-1, 1]) {
    const t = (i + 0.5) / N, dz = L / N, dw = (wid((i + 1) / N) - wid(i / N)) * s;
    b.add(BOX, '#f6e7c8', [s * wid(t), 0.44 + t * t * 0.2, (t - 0.5) * L], [0, Math.atan2(dw, dz), 0], [0.08, 0.06, Math.hypot(dz, dw) + 0.02]);
  }
  b.add(BOX, '#f6e7c8', [0, 0.44, -L / 2], [0, 0, 0], [wid(0) * 2 + 0.06, 0.06, 0.08]);
  b.add(BOX, '#8f5a33', [0, 0.13, -0.2], [0, 0, 0], [1.3, 0.05, 3.2]);
  b.add(BOX, '#fbf0da', [0, 0.32, -0.45], [0, 0, 0], [1.6, 0.12, 0.5]);
  b.add(BOX, '#d9583b', [0, 0.58, -0.76], [-0.15, 0, 0], [1.55, 0.5, 0.1]);
  b.add(BOX, '#a86b3c', [0, 0.38, 1.35], [0, 0, 0], [1.2, 0.07, 0.9]);
  b.add(BOX, '#7b4526', [0, 0.36, -1.9], [0, 0, 0], [1.1, 0.07, 0.7]);
  if (big) {
    b.add(CYL, '#7b4526', [0, 1.0, 1.95], [0, 0, 0], [0.03, 1.1, 0.03]);
  }
  const d = b.mesh(new THREE.MeshLambertMaterial({ vertexColors: true })); d.castShadow = true; g.add(d);
  if (big) { const l = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 10), new THREE.MeshBasicMaterial({ color: '#ffd58a' })); l.position.set(0, 1.6, 1.95); g.add(l); }
  return g;
}

const PALETTES = [
  { top: '#6495ed', mid: '#f0cdb8', hor: '#f9e29a', sun: '#ffd998', fog: '#efd3ba', hemi: 1.25, dir: 2.4, lamp: 0.15, night: 0, y: 0.2, mt: '#8f9cc6' },
  { top: '#4a68bd', mid: '#f4a28c', hor: '#fbd07e', sun: '#ffb06c', fog: '#e9ab98', hemi: 1.05, dir: 2.2, lamp: 0.5, night: 0.05, y: 0.1, mt: '#6d6aa3' },
  { top: '#22367a', mid: '#8a6da8', hor: '#f4a28c', sun: '#dc958a', fog: '#7a699c', hemi: 0.95, dir: 1.1, lamp: 1, night: 0.5, y: 0.015, mt: '#424a86' },
  { top: '#0c1736', mid: '#1a3068', hor: '#3d5da6', sun: '#b4c8f8', fog: '#22386f', hemi: 0.85, dir: 0.9, lamp: 1, night: 1, y: -0.12, mt: '#172551' },
];

export function buildWorld(scene) {
  const b = new Batch(), glow = new Batch(), bulbs = [];
  const stone = '#cdb99a', dark = '#a5947b';

  // --- quay, harbour basin, pier, jetty
  const slab = (x0, x1, z0, z1, h = 3) => b.add(BOX, dark, [(x0 + x1) / 2, -h / 2 - 0.01, (z0 + z1) / 2], [0, 0, 0], [x1 - x0, h, z1 - z0]);
  slab(-90, 8, 0, 60); slab(8, 20, 9, 60); slab(20, 90, 0, 60); slab(-31.5, -28.3, -22, 0); slab(-35.2, -26.2, -27.8, -21);
  const cobble = canvasTex(512, 512, (g) => {
    g.fillStyle = '#b39f83'; g.fillRect(0, 0, 512, 512);
    for (let r = 0; r < 12; r++) for (let c = -1; c < 9; c++) {
      const w = 60, h = 40, l = 63 + rnd() * 11; g.fillStyle = `hsl(${30 + rnd() * 10},${22 + rnd() * 10}%,${l}%)`;
      g.beginPath(); g.roundRect(c * 64 + (r % 2 ? 32 : 0) + 2, r * 42.67 + 2, w, h - 1, 7); g.fill();
    }
  });
  cobble.wrapS = cobble.wrapT = THREE.RepeatWrapping;
  const paveMat = new THREE.MeshLambertMaterial({ map: cobble });
  for (const [x0, x1, z0, z1] of [[-90, 8, 0, 16], [8, 20, 9, 16], [20, 90, 0, 16], [-31.5, -28.3, -22, 0], [-35.2, -26.2, -27.8, -21]]) {
    const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0).rotateX(-Math.PI / 2).translate((x0 + x1) / 2, 0.005, (z0 + z1) / 2);
    const p = g.attributes.position, u = g.attributes.uv; for (let i = 0; i < p.count; i++) u.setXY(i, p.getX(i) / 3.2, p.getZ(i) / 3.2);
    const m = new THREE.Mesh(g, paveMat); m.receiveShadow = true; scene.add(m);
  }
  const curb = (x0, x1, z0, z1) => b.add(BOX, '#efe2c8', [(x0 + x1) / 2, 0.06, (z0 + z1) / 2], [0, 0, 0], [Math.max(0.35, x1 - x0), 0.16, Math.max(0.35, z1 - z0)]);
  curb(-90, -31.5, 0.17, 0.17); curb(-28.3, 8, 0.17, 0.17); curb(20, 24.7, 0.17, 0.17); curb(27.3, 90, 0.17, 0.17); curb(7.83, 7.83, 0, 9); curb(20.17, 20.17, 0, 9); curb(8, 20, 9.17, 9.17);
  curb(-31.35, -31.35, -21, 0); curb(-28.45, -28.45, -21, 0); curb(-35.2, -26.2, -27.65, -27.65); curb(-35.05, -35.05, -27.8, -21); curb(-26.35, -26.35, -27.8, -21);
  for (let z = 0; z > -7.6; z -= 0.42) b.add(BOX, rnd() > 0.5 ? '#9b6b43' : '#8a5c39', [26, 0.02, z], [0, 0, 0], [2.5, 0.09, 0.37]);
  for (const z of [-1, -4, -7.3]) for (const x of [24.8, 27.2]) b.add(CYL, '#6f4a2f', [x, -0.4, z], [0, 0, 0], [0.12, 2.6, 0.12]);

  // --- buildings
  const cols = ['#e8b36a', '#d98a5f', '#f0d5a0', '#e6a28a', '#f3e2c0', '#d9a066', '#eac0a0', '#cf7d5a'];
  let x = -66, k = 0;
  while (x < 66) {
    const w = 6 + rnd() * 3, floors = 2 + Math.floor(rnd() * 2.4), h = 3.6 + floors * 2.9, cx = x + w / 2, col = cols[k++ % cols.length];
    b.add(BOX, col, [cx, h / 2, 20.5], [0, 0, 0], [w, h, 9]);
    b.add(BOX, '#f7ead0', [cx, h + 0.05, 20.4], [0, 0, 0], [w + 0.3, 0.25, 9.4]);
    b.add(ROOF, '#b5573a', [cx, h + 1.0, 20.5], [0, 0, 0], [w + 1, 1.8, 10.4]);
    b.add(BOX, '#d8c7a8', [cx, 0.45, 15.96], [0, 0, 0], [w, 0.9, 0.08]);
    b.add(BOX, '#f7ead0', [cx, 3.45, 15.95], [0, 0, 0], [w, 0.14, 0.16]);
    const n = w > 7.4 ? 3 : 2, sh = ['#3f6b52', '#476b7d', '#7a4a34'][k % 3];
    for (let i = 0; i < n; i++) {
      const wx = x + w * (i + 0.5) / n;
      // ground-floor archway
      const lit = rnd() > 0.45;
      b.add(BOX, '#f7ead0', [wx, 1.3, 15.95], [0, 0, 0], [1.6, 2.6, 0.1]);
      (lit ? glow : b).add(BOX, lit ? '#ffc873' : '#5a4336', [wx, 1.2, 15.9], [0, 0, 0], [1.25, 2.4, 0.06]);
      b.add(BOX, '#5a3a28', [wx, 1.2, 15.86], [0, 0, 0], [0.07, 2.4, 0.05]).add(BOX, '#5a3a28', [wx, 1.75, 15.86], [0, 0, 0], [1.25, 0.07, 0.05]);
      for (let f = 0; f < floors; f++) {
        const y = 5 + f * 2.9, on = rnd() > 0.5;
        b.add(BOX, '#fbf1dc', [wx, y, 15.96], [0, 0, 0], [1.15, 1.75, 0.1]);
        (on ? glow : b).add(BOX, on ? '#ffcf85' : '#54667a', [wx, y, 15.9], [0, 0, 0], [0.9, 1.5, 0.05]);
        b.add(BOX, '#fbf1dc', [wx, y, 15.87], [0, 0, 0], [0.06, 1.5, 0.04]);
        for (const s of [-1, 1]) b.add(BOX, sh, [wx + s * 0.78, y, 15.88], [0, s * 0.12, 0], [0.5, 1.6, 0.06]);
        if (rnd() > 0.55) {
          b.add(BOX, '#7b4a32', [wx, y - 0.95, 15.72], [0, 0, 0], [1.1, 0.2, 0.3]);
          for (let q = 0; q < 6; q++) b.add(BLOB, ['#d9384a', '#f08aa0', '#4f8a4d', '#fff1f1'][Math.floor(rnd() * 4)], [wx - 0.45 + q * 0.18, y - 0.8, 15.68], [0, 0, 0], [0.12, 0.12, 0.12]);
        }
      }
    }
    x += w;
  }

  // --- castle and hills behind the town
  b.add(SPH, '#6f8a56', [-20, -4, 82], [0, 0, 0], [55, 24, 34]).add(SPH, '#7d945c', [45, -6, 90], [0, 0, 0], [60, 22, 36]).add(SPH, '#647f52', [-85, -6, 85], [0, 0, 0], [50, 20, 36]);
  b.add(BOX, '#c9b28c', [-20, 22, 72], [0, 0, 0], [22, 9, 14]);
  for (const [cx, cz, h] of [[-31, 65, 15], [-9, 65, 13], [-20, 66, 20]]) {
    b.add(BOX, '#d3bd97', [cx, 17 + h / 2, cz], [0, 0, 0], [5, h, 5]);
    for (let i = -2; i <= 2; i++) b.add(BOX, '#d3bd97', [cx + i * 1.05, 17 + h + 0.5, cz - 2.3], [0, 0, 0], [0.6, 1.1, 0.5]);
  }

  // --- lamp posts, strings of lights, trees, planters, benches
  const lampAt = (lx, lz) => {
    b.add(CYL, '#26332f', [lx, 1.7, lz], [0, 0, 0], [0.05, 3.4, 0.05]).add(CYL, '#26332f', [lx, 0.2, lz], [0, 0, 0], [0.14, 0.4, 0.14]).add(CONE, '#26332f', [lx, 3.92, lz], [0, 0, 0], [0.26, 0.22, 0.26]);
    glow.add(SPH, '#ffdf9e', [lx, 3.62, lz], [0, 0, 0], [0.17, 0.2, 0.17]); bulbs.push([lx, 3.62, lz, 1.7]); POSTS.push([lx, lz, 0.4]);
  };
  const string = (x0, y0, z0, x1, y1, z1, sag, n) => {
    let prev;
    for (let i = 0; i <= n; i++) {
      const t = i / n, p = [x0 + (x1 - x0) * t, y0 + (y1 - y0) * t - Math.sin(Math.PI * t) * sag, z0 + (z1 - z0) * t];
      if (prev) { const d = [p[0] - prev[0], p[1] - prev[1], p[2] - prev[2]], l = Math.hypot(...d); const q = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(1, 0, 0), new THREE.Vector3(...d).normalize())); b.add(BOX, '#2b2b2b', [(p[0] + prev[0]) / 2, (p[1] + prev[1]) / 2, (p[2] + prev[2]) / 2], [q.x, q.y, q.z], [l, 0.015, 0.015]); }
      if (i && i < n) { glow.add(SPH, '#ffe0a0', [p[0], p[1] - 0.07, p[2]], [0, 0, 0], [0.06, 0.07, 0.06]); bulbs.push([p[0], p[1] - 0.07, p[2], 0.55]); }
      prev = p;
    }
  };
  const lx = [-42, -34, -25, -16, -7, 2, 24, 33, 42]; lx.forEach((v) => lampAt(v, 1.4));
  for (let i = 0; i < lx.length - 1; i++) if (lx[i] !== 2) string(lx[i], 3.4, 1.4, lx[i + 1], 3.4, 1.4, 0.55, 9);
  lampAt(8.2, 10.4); lampAt(19.8, 10.4); string(8.2, 3.4, 10.4, 19.8, 3.4, 10.4, 0.6, 12);
  const tree = (tx, tz, s = 1) => {
    b.add(CYL, '#765139', [tx, 1.1 * s, tz], [0, 0, 0.04], [0.14 * s, 2.2 * s, 0.14 * s]);
    for (let i = 0; i < 7; i++) b.add(BLOB, ['#6f9150', '#86a55a', '#5d8048'][i % 3], [tx + (rnd() - 0.5) * 1.7 * s, (2.7 + rnd() * 1.1) * s, tz + (rnd() - 0.5) * 1.7 * s], [rnd(), rnd(), 0], [0.75 * s, 0.65 * s, 0.75 * s]);
    b.add(CYL, '#d8c7a8', [tx, 0.12, tz], [0, 0, 0], [0.7, 0.24, 0.7]); POSTS.push([tx, tz, 0.85]);
  };
  tree(-38, 11); tree(-21, 12.4, 1.1); tree(-7.4, 12.5); tree(24, 12, 1.1); tree(33, 11.5); tree(40, 12, 1.2);
  for (const cx of [-41, -35.5, 30, 37]) { b.add(CONE, '#3f6244', [cx, 3, 14.6], [0, 0, 0], [0.7, 5.6, 0.7]).add(CYL, '#b5573a', [cx, 0.3, 14.6], [0, 0, 0], [0.45, 0.6, 0.45]); POSTS.push([cx, 14.6, 0.8]); }
  const planter = (px, pz, w) => {
    b.add(BOX, '#b5573a', [px, 0.25, pz], [0, 0, 0], [w, 0.5, 0.5]);
    for (let i = 0; i < w * 9; i++) b.add(BLOB, ['#d9384a', '#f3a6b0', '#5d8048', '#5d8048', '#ffe08a'][Math.floor(rnd() * 5)], [px + (rnd() - 0.5) * w, 0.55 + rnd() * 0.2, pz + (rnd() - 0.5) * 0.4], [0, 0, 0], [0.13, 0.13, 0.13]);
    BLOCKS.push([px - w / 2, px + w / 2, pz - 0.25, pz + 0.25]);
  };
  planter(-20.5, 1.6, 2.4); planter(-3, 1.6, 2.4); planter(28.5, 1.6, 1.8); planter(-10, 14.6, 2); planter(-18, 14.6, 2); planter(36, 1.6, 2);
  const bench = (px, pz) => {
    for (const d of [-0.16, 0, 0.16]) b.add(BOX, '#8a5c39', [px, 0.46, pz + d], [0, 0, 0], [1.8, 0.05, 0.12]);
    b.add(BOX, '#8a5c39', [px, 0.8, pz + 0.27], [0.15, 0, 0], [1.8, 0.4, 0.05]);
    for (const s of [-0.75, 0.75]) b.add(BOX, '#26332f', [px + s, 0.23, pz], [0, 0, 0], [0.06, 0.46, 0.44]);
    BLOCKS.push([px - 0.9, px + 0.9, pz - 0.25, pz + 0.3]);
  };
  bench(-29, 3.4); bench(-11, 3.4); bench(38, 3.4);

  // --- gelato stall
  b.add(BOX, '#f7ead0', [-14, 0.5, 12.3], [0, 0, 0], [3.8, 1, 0.8]).add(BOX, '#7fa9ec', [-14, 0.5, 11.88], [0, 0, 0], [3.8, 0.5, 0.04]).add(BOX, '#fffaf0', [-14, 1.02, 12.3], [0, 0, 0], [4, 0.06, 0.95]);
  ['#a9c46c', '#f08a94', '#fff3dc', '#7a4a34', '#ffd36b', '#f6b26b', '#c59be0'].forEach((c, i) => { const tx = -15.5 + i * 0.5; b.add(CYL, '#dfe6e6', [tx, 1.08, 12.3], [0, 0, 0], [0.17, 0.06, 0.17]).add(SPH, c, [tx, 1.09, 12.3], [0, 0, 0], [0.15, 0.08, 0.15]); });
  for (const s of [-1.9, 1.9]) for (const z of [11.9, 14.6]) b.add(CYL, '#fffaf0', [-14 + s, 1.35, z], [0, 0, 0], [0.04, 2.7, 0.04]);
  awning(b, -14, 2.85, 13, 4.4, 3.4, '#7fa9ec', '#fffaf0');
  sign('GELATERIA', 3.4, 0.62, '#fffaf0', '#2f4f9a', -14, 3.35, 11.4, Math.PI, scene);
  string(-16, 2.55, 11.7, -12, 2.55, 11.7, 0.15, 9);

  // --- flower stall: lilies and sunflowers
  const beds = [];
  const bucket = (bx, by, bz, kind, col) => {
    b.add(new THREE.CylinderGeometry(0.17, 0.13, 0.32, 14), col, [bx, by + 0.16, bz]);
    for (let i = 0; i < 6; i++) { const a = i * 1.05 + bx, q = i ? 0.13 : 0; beds.push([kind, bx + Math.sin(a) * q, by + 0.5 + (i ? 0 : 0.07) + (i % 2) * 0.04, bz + Math.cos(a) * q, 1.05, Math.cos(a) * q * 3.4, -Math.sin(a) * q * 3.4, 0.3]); }
  };
  b.add(BOX, '#a9713f', [14, 0.22, 12.35], [0, 0, 0], [3.7, 0.44, 0.7]).add(BOX, '#a9713f', [14, 0.45, 14.4], [0, 0, 0], [3.7, 0.9, 0.7]);
  [-1.55, -0.93, -0.31, 0.31, 0.93, 1.55].forEach((dx, i) => { bucket(14 + dx, 0.44, 12.35, i % 2 ? 'sunflower' : 'lily', i % 2 ? '#8fb4e8' : '#dfe6ea'); bucket(14 + dx, 0.9, 14.4, i % 2 ? 'lily' : 'sunflower', '#dfe6ea'); });
  for (const dx of [-1.6, -0.55, 0.55, 1.6]) bucket(14 + dx, 0, 11.85, 'lily', '#8fb4e8');
  for (const q of [-1.95, 1.95]) for (const z of [12, 14.7]) b.add(CYL, '#fffaf0', [14 + q, 1.35, z], [0, 0, 0], [0.04, 2.7, 0.04]);
  awning(b, 14, 2.85, 13.2, 4.4, 3.2, '#f7e08a', '#fffaf0');
  sign('Fiori', 2.2, 0.62, '#fffaf0', '#7b2d43', 14, 3.35, 11.65, Math.PI, scene);
  string(12, 2.55, 11.95, 16, 2.55, 11.95, 0.15, 9);
  // lilies along the walk
  for (const [px, pz, w] of [[-20.5, 1.6, 2.4], [-3, 1.6, 2.4], [28.5, 1.6, 1.8], [36, 1.6, 2]]) for (let i = 0; i < 5; i++) beds.push(['lily', px + ((i + 0.5) / 5 - 0.5) * w, 0.86 + (i % 2) * 0.09, pz + (i % 2 ? 0.1 : -0.08), 1.1, (i % 2 ? 0.3 : -0.35), (i - 2) * -0.12, 0.3]);
  scene.add(flowerBed(beds));

  // --- cafe
  awning(b, 0, 3.05, 14.9, 8, 2.6, '#7b2d43', '#fbf0da');
  sign('Caffè del Porto', 5.2, 0.8, '#3a1f1a', '#f6d9a0', 0, 3.95, 15.8, Math.PI, scene);
  const seat = (cx, cz, face) => {
    b.add(CYL, '#d9b27c', [cx, 0.36, cz], [0, 0, 0], [0.23, 0.05, 0.23]);
    b.add(BOX, '#c79a60', [cx - face * 0.23, 0.68, cz], [0, 0, 0], [0.04, 0.5, 0.42]);
    for (const a of [-0.15, 0.15]) for (const c of [-0.15, 0.15]) b.add(CYL, '#5a3a28', [cx + a, 0.17, cz + c], [0, 0, 0], [0.016, 0.34, 0.016]);
  };
  const table = (tx, tz) => {
    b.add(CYL, '#fffaf0', [tx, 0.72, tz], [0, 0, 0], [0.4, 0.04, 0.4]).add(CYL, '#26332f', [tx, 0.36, tz], [0, 0, 0], [0.03, 0.72, 0.03]).add(CYL, '#26332f', [tx, 0.02, tz], [0, 0, 0], [0.24, 0.04, 0.24]);
    b.add(CYL, '#f7ead0', [tx, 0.79, tz - 0.22], [0, 0, 0], [0.035, 0.1, 0.035]).add(BLOB, '#d9384a', [tx, 0.89, tz - 0.22], [0, 0, 0], [0.06, 0.06, 0.06]);
    seat(tx - 0.72, tz, 1); seat(tx + 0.72, tz, -1);
  };
  table(0, 9.6);
  sign('4', 0.13, 0.13, '#fffdf6', '#2f4f9a', 0.16, 0.84, 9.82, 0, scene); sign('12:11', 1.5, 0.62, '#1d2e5e', '#f7e08a', -6, 3.95, 15.8, Math.PI, scene);
  for (const [tx, tz] of [[-3.4, 12.6], [3.4, 12.6], [5.2, 9.8]]) { table(tx, tz); BLOCKS.push([tx - 0.95, tx + 0.95, tz - 0.4, tz + 0.4]); }
  string(-4, 3.2, 13.6, 2, 3.4, 1.4, 0.5, 14); string(4, 3.2, 13.6, 2, 3.4, 1.4, 0.5, 14); string(-4, 3.2, 13.6, -7, 3.4, 1.4, 0.5, 14);

  // --- boat stand, welcome sign
  sign('Giro in Barca', 2.2, 0.55, '#12414a', '#fbf0da', 23.3, 1.75, 1.1, 0, scene); sign('Giro in Barca', 2.2, 0.55, '#12414a', '#fbf0da', 23.3, 1.75, 1.05, Math.PI, scene);
  for (const s of [-1, 1]) b.add(CYL, '#6f4a2f', [23.3 + s * 0.95, 0.9, 1.08], [0, 0, 0], [0.04, 1.8, 0.04]);
  sign('Desenzano del Garda', 4.2, 0.7, '#fbf0da', '#12414a', -26, 2.2, 14.3, Math.PI, scene);
  for (const s of [-1.9, 1.9]) b.add(CYL, '#6f4a2f', [-26 + s, 1.1, 14.36], [0, 0, 0], [0.05, 2.2, 0.05]);

  // --- lighthouse at the end of the pier
  b.add(CYL, '#e8dabd', [-32.8, 0.35, -24.6], [0, 0, 0], [1.4, 0.7, 1.4]).add(new THREE.CylinderGeometry(0.62, 0.95, 6.4, 18), '#fbf3e2', [-32.8, 3.8, -24.6]);
  b.add(CYL, '#c2452f', [-32.8, 7.05, -24.6], [0, 0, 0], [0.95, 0.16, 0.95]).add(CONE, '#c2452f', [-32.8, 8.7, -24.6], [0, 0, 0], [0.8, 0.8, 0.8]).add(BOX, '#7b4526', [-31.98, 1.6, -24.6], [0, 0, 0.05], [0.1, 1.8, 0.8]);
  glow.add(CYL, '#fff0b8', [-32.8, 7.75, -24.6], [0, 0, 0], [0.5, 1.2, 0.5]); bulbs.push([-32.8, 7.75, -24.6, 4]);

  const solid = b.mesh(new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true })); solid.castShadow = solid.receiveShadow = true; scene.add(solid);
  const glowMat = new THREE.MeshBasicMaterial({ vertexColors: true }); scene.add(glow.mesh(glowMat));

  // --- halos around bulbs
  const halo = canvasTex(64, 64, (g) => { const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,215,140,.9)'); r.addColorStop(0.25, 'rgba(255,190,100,.32)'); r.addColorStop(1, 'rgba(255,170,80,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); });
  const hg = new THREE.BufferGeometry(); hg.setAttribute('position', new THREE.Float32BufferAttribute(bulbs.flatMap((v) => v.slice(0, 3)), 3)); hg.setAttribute('size', new THREE.Float32BufferAttribute(bulbs.map((v) => v[3]), 1));
  const haloMat = new THREE.PointsMaterial({ map: halo, size: 1, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 });
  haloMat.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('uniform float size;', 'attribute float size;'); };
  scene.add(new THREE.Points(hg, haloMat));
  const points = [[0, 3, 10.5, 16], [-14, 2.5, 11, 14], [-29.5, 3.5, -23, 18], [26, 3, 1, 14], [14, 2.5, 11.2, 11]].map(([px, py, pz, d]) => { const l = new THREE.PointLight('#ffb866', 0, d, 1.5); l.position.set(px, py, pz); scene.add(l); return l; });

  // --- mountains
  const mtMats = [];
  for (const [dist, h, f, shade] of [[430, 95, 5, 0], [335, 55, 7, 1]]) {
    const pos = [], idx = [], n = 260;
    for (let i = 0; i <= n; i++) {
      const a = (i / n - 0.5) * 4.4, valley = 0.3 + 0.7 * Math.min(1, Math.abs(a + 0.05) / 0.7);
      const y = h * valley * (0.55 + 0.25 * Math.sin(a * f + dist) + 0.15 * Math.sin(a * f * 2.7 + 1) + 0.07 * Math.sin(a * f * 7.1));
      const mx = Math.sin(a) * dist, mz = -Math.cos(a) * dist;
      pos.push(mx, -3, mz, mx, y, mz); if (i < n) { const q = i * 2; idx.push(q, q + 2, q + 1, q + 1, q + 2, q + 3); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
    const m = new THREE.MeshBasicMaterial({ fog: false, side: THREE.DoubleSide }); m.userData.shade = shade; mtMats.push(m); scene.add(new THREE.Mesh(g, m));
  }
  const farLights = []; for (let i = 0; i < 90; i++) farLights.push((rnd() - 0.5) * 620, 0.5 + rnd() * 9 * rnd(), -325);
  const fg = new THREE.BufferGeometry(); fg.setAttribute('position', new THREE.Float32BufferAttribute(farLights, 3));
  const farMat = new THREE.PointsMaterial({ color: '#ffd089', size: 2.4, transparent: true, opacity: 0, fog: false }); scene.add(new THREE.Points(fg, farMat));

  // --- sky and water share these uniforms
  const U = { uTop: { value: new THREE.Color() }, uMid: { value: new THREE.Color() }, uHor: { value: new THREE.Color() }, uSun: { value: new THREE.Color() }, uFog: { value: new THREE.Color() }, uDir: { value: new THREE.Vector3() }, uNight: { value: 0 }, uTime: { value: 0 }, uMoon: { value: new THREE.Vector3(0, -1, -1) } };
  const NOISE = 'float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);} float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}';
  const VS = 'varying vec3 vW; void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}';
  const HEAD = 'uniform vec3 uTop,uMid,uHor,uSun,uFog,uDir,uMoon;uniform float uNight,uTime;varying vec3 vW;' + NOISE + 'vec3 sky(vec3 d){float y=max(d.y,0.);vec3 c=mix(uHor,uMid,smoothstep(0.,.17,y));c=mix(c,uTop,smoothstep(.1,.62,y));float s=max(dot(d,normalize(uDir)),0.);c+=uSun*(pow(s,7.)*.28+pow(s,60.)*.45)*(1.-uNight*.75);return c;}';
  const TAIL = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n';
  const sky = new THREE.Mesh(new THREE.SphereGeometry(800, 32, 20), new THREE.ShaderMaterial({ uniforms: U, side: THREE.BackSide, depthWrite: false, vertexShader: VS, fragmentShader: HEAD + `void main(){vec3 d=normalize(vW-cameraPosition);vec3 c=sky(d);
    float s=dot(d,normalize(uDir));c=mix(c,uSun*1.7+.15,smoothstep(.9988,.9992,s)*(1.-uNight));
    vec2 q=d.xz/(d.y+.22);float cl=ns(q*2.2+uTime*.006)*.55+ns(q*5.+3.)*.3+ns(q*11.)*.15;c=mix(c,mix(uSun*1.05,uMid,.35),smoothstep(.52,.85,cl)*smoothstep(.02,.16,d.y)*.55*(1.-uNight*.8));
    vec2 g=vec2(atan(d.x,d.z)*70.,d.y*90.);float st=step(.986,h2(floor(g)));st*=smoothstep(.35,.0,length(fract(g)-.5))*(.6+.4*sin(uTime*2.+h2(floor(g)+9.)*30.));c+=st*uNight*smoothstep(.05,.3,d.y)*1.3;
    vec3 md=normalize(uMoon),mr=normalize(cross(vec3(0.,1.,0.),md)),mu=cross(md,mr);float md2=dot(d,md);
    vec2 mp=vec2(dot(d,mr),dot(d,mu))/.074;float low=1.-smoothstep(.0,.3,uMoon.y);vec3 mc=mix(vec3(1.,.965,.82),vec3(1.,.74,.42),low);
    float sea=smoothstep(.42,.72,ns(mp*1.7+4.)*.65+ns(mp*4.+9.)*.35);float disc=(1.-smoothstep(.96,1.,length(mp)))*step(0.,md2);
    c+=mc*(pow(max(md2,0.),260.)*.42+pow(max(md2,0.),24.)*.12)*smoothstep(-.12,.06,uMoon.y)*uNight;
    c=mix(c,mc*(1.3-.42*sea)*(1.-.22*dot(mp,mp)),disc*uNight);
    gl_FragColor=vec4(c,1.);${TAIL}}` }));
  scene.add(sky);
  const water = new THREE.Mesh(new THREE.PlaneGeometry(1400, 900).rotateX(-Math.PI / 2).translate(0, -0.7, -436), new THREE.ShaderMaterial({ uniforms: U, vertexShader: VS, fragmentShader: HEAD + `void main(){
    vec3 V=cameraPosition-vW;float dist=length(V);V/=dist;vec2 p=vW.xz;float t=uTime;
    vec2 e=vec2(.12,0.);
    #define W(q) (ns((q)*.55+vec2(t*.25,t*.12))*.6+ns((q)*1.5-vec2(t*.3,-t*.2))*.28+ns((q)*4.+t*.5)*.1)
    float a=W(p),k=1./(1.+dist*.018);vec3 N=normalize(vec3((a-W(p+e.xy))*1.5*k,1.,(a-W(p+e.yx))*1.5*k));
    vec3 R=reflect(-V,N);R.y=abs(R.y);float f=.12+.88*pow(1.-max(dot(N,V),0.),3.);
    vec3 deep=mix(vec3(.035,.2,.24),vec3(.008,.025,.07),uNight);vec3 c=mix(deep,sky(R),f);
    float up=smoothstep(.03,.12,uMoon.y);float nt=step(.7,uNight);vec3 L=normalize(mix(vec3(uDir.x,max(uDir.y,.05),uDir.z),vec3(uMoon.x,max(uMoon.y,.05),uMoon.z),nt));
    float rl=max(dot(R,L),0.);c+=mix(uSun*pow(rl,220.)*1.6,vec3(1.,.9,.68)*(pow(rl,150.)*1.9+pow(rl,18.)*.13)*up,nt);
    c=mix(c,uFog,smoothstep(120.,420.,dist)*.6);gl_FragColor=vec4(c,1.);${TAIL}}` }));
  scene.add(water);

  // --- lights
  const hemi = new THREE.HemisphereLight('#ffffff', '#b09070', 1); scene.add(hemi);
  const sun = new THREE.DirectionalLight('#ffffff', 2); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); sun.shadow.bias = -0.0008; sun.shadow.normalBias = 0.03;
  Object.assign(sun.shadow.camera, { left: -15, right: 15, top: 15, bottom: -15, near: 1, far: 90 }); scene.add(sun, sun.target);
  scene.fog = new THREE.Fog('#ffffff', 60, 380);

  // --- boats
  const moored = [['#d9583b', 10.6, 3, 0.1], ['#3c7f8f', 13.4, 5.2, -0.15], ['#f0c25a', 16.4, 2.6, 0.2], ['#fbf0da', 17.8, 6.6, -0.05], ['#2f6b56', -4, -2.6, 1.5], ['#e08a94', -18, -2.4, 1.65]].map(([c, bx, bz, r]) => { const m = makeBoat(c); m.position.set(bx, -0.75, bz); m.rotation.y = r; m.userData.r = r; scene.add(m); return m; });
  const boat = makeBoat('#1f5b6b', true); boat.position.set(28.4, -0.75, -5); scene.add(boat);

  // --- floating lanterns for the last scene
  const lanterns = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.28, 0.2, 0.5, 8), new THREE.MeshBasicMaterial({ color: '#ffb35c' }), 70); lanterns.visible = false; lanterns.frustumCulled = false; scene.add(lanterns);
  const LS = Array.from({ length: 70 }, () => [-29 + (rnd() - 0.5) * 70, rnd() * 26, -34 - rnd() * 50, 0.4 + rnd() * 0.6, rnd() * 6]), dummy = new THREE.Object3D();

  // --- time of day
  const P = PALETTES.map((p) => { const o = { ...p }; for (const c of ['top', 'mid', 'hor', 'sun', 'fog', 'mt']) o[c] = new THREE.Color(p[c]); return o; });
  let tod = 0, goal = 0; const tmp = new THREE.Color();
  function applyTime() {
    const i = Math.min(2, Math.floor(tod)), f = tod - i, A = P[i], B = P[i + 1], num = (n) => A[n] + (B[n] - A[n]) * f;
    for (const [u, n] of [['uTop', 'top'], ['uMid', 'mid'], ['uHor', 'hor'], ['uSun', 'sun'], ['uFog', 'fog']]) U[u].value.lerpColors(A[n], B[n], f);
    U.uDir.value.set(-0.42, num('y'), -0.9).normalize(); U.uNight.value = num('night');
    scene.fog.color.copy(U.uFog.value); hemi.intensity = num('hemi'); hemi.color.lerpColors(U.uMid.value, tmp.set('#ffffff'), 0.55); hemi.groundColor.set('#a88a6c').lerp(tmp.set('#33406a'), num('night'));
    sun.color.copy(U.uSun.value); sun.intensity = num('dir');
    const lamp = num('lamp'); glowMat.color.setScalar(0.72 + lamp * 0.55); haloMat.opacity = lamp * 0.85; points.forEach((l) => { l.intensity = lamp * lamp * 12; }); farMat.opacity = num('night');
    mtMats.forEach((m) => m.color.lerpColors(A.mt, B.mt, f).lerp(U.uHor.value, m.userData.shade ? 0.08 : 0.42));
  }
  applyTime();

  return {
    boat,
    setTime(v, now) { goal = v; if (now) { tod = v; applyTime(); } },
    lanterns(on) { lanterns.visible = on; },
    moon(e) { U.uMoon.value.set(0.03, e, -1); },
    update(dt, t, focus) {
      U.uTime.value = t;
      if (Math.abs(goal - tod) > 0.001) { tod += Math.sign(goal - tod) * Math.min(Math.abs(goal - tod), dt * 0.12); applyTime(); }
      sun.target.position.copy(focus); sun.position.copy(focus).add(new THREE.Vector3(-14, 22, -30));
      moored.forEach((m, i) => { m.position.y = -0.75 + Math.sin(t * 1.1 + i) * 0.05; m.rotation.z = Math.sin(t * 0.9 + i * 2) * 0.04; });
      if (lanterns.visible) {
        LS.forEach((l, i) => { dummy.position.set(l[0] + Math.sin(t * 0.3 + l[4]) * 1.5, (l[1] + t * l[3]) % 30 - 0.5, l[2]); dummy.updateMatrix(); lanterns.setMatrixAt(i, dummy.matrix); });
        lanterns.instanceMatrix.needsUpdate = true;
      }
    },
  };
}
