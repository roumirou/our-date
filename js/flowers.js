import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

function paint(geo, fn) {
  const g = geo.index ? geo.toNonIndexed() : geo; g.deleteAttribute('uv');
  const p = g.attributes.position, a = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) { const c = fn(p.getX(i), p.getY(i), p.getZ(i)); a.set([c.r, c.g, c.b], i * 3); }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g;
}
const solid = (geo, color) => { const c = new THREE.Color(color); return paint(geo, () => c); };

// One petal, growing out along +z and up along +y.
function petal(len, height, width, curl, from, to) {
  const N = 8, M = 4, pos = [], idx = [], a = new THREE.Color(from), b = new THREE.Color(to);
  for (let i = 0; i <= N; i++) for (let j = 0; j <= M; j++) {
    const t = i / N, u = (j / M - 0.5) * 2, w = width * Math.sin(Math.PI * (t * 0.88 + 0.1)) ** 0.8;
    pos.push(u * w, height * t ** 0.7 - curl * t ** 4 + u * u * w * 0.45, 0.012 + len * t ** 1.5);
  }
  for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { const q = i * (M + 1) + j; idx.push(q, q + M + 1, q + 1, q + M + 1, q + M + 2, q + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  return paint(g, (x, y, z) => a.clone().lerp(b, Math.min(1, z / (len * 0.45))));
}

function stem(len) { return solid(new THREE.CylinderGeometry(0.006, 0.007, len, 6).translate(0, -len / 2, 0), '#5f8a4c'); }

function lily(len) {
  const parts = [stem(len)];
  for (let i = 0; i < 6; i++) parts.push(petal(i % 2 ? 0.12 : 0.13, 0.13, i % 2 ? 0.034 : 0.044, 0.055, '#cfdc98', '#fffdf8').rotateY(i * Math.PI / 3));
  for (let i = 0; i < 6; i++) {
    const a = i * Math.PI / 3 + 0.4, tilt = 0.34;
    parts.push(solid(new THREE.CylinderGeometry(0.002, 0.002, 0.12, 4).translate(0, 0.06, 0).rotateX(tilt).rotateY(a), '#dfe8b0'));
    parts.push(solid(new THREE.SphereGeometry(0.0085, 6, 5).scale(1, 0.7, 1.7).translate(0, 0.12, 0).rotateX(tilt).rotateY(a), '#c9702b'));
  }
  return mergeGeometries(parts);
}

function sunflower(len) {
  const parts = [stem(len)];
  for (const [n, l, h, off] of [[14, 0.12, 0.028, 0], [14, 0.1, 0.05, 0.22]]) for (let i = 0; i < n; i++) parts.push(petal(l, h, 0.022, 0.01, '#f0a92a', '#ffd84a').rotateY(i / n * Math.PI * 2 + off));
  parts.push(solid(new THREE.SphereGeometry(0.052, 14, 8).scale(1, 0.42, 1).translate(0, 0.028, 0), '#4f3018'));
  parts.push(solid(new THREE.SphereGeometry(0.03, 12, 8).scale(1, 0.42, 1).translate(0, 0.043, 0), '#7a4d24'));
  return mergeGeometries(parts);
}

const MAKE = { lily, sunflower };
export const flowerMat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });

// list: [kind, x, y, z, scale, tiltX, tiltZ, stemLength]
export function flowerBed(list) {
  const cache = {};
  const geos = list.map(([kind, x, y, z, s, rx, rz, len = 0.3], i) => {
    const base = (cache[kind + len] ??= MAKE[kind](len));
    return base.clone().applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, i * 1.3, rz, 'XZY')), new THREE.Vector3(s, s, s)));
  });
  const m = new THREE.Mesh(mergeGeometries(geos), flowerMat); m.castShadow = true; return m;
}

// kinds: which flowers go in, e.g. ['lily', 'sunflower']
export function makeBouquet(kinds) {
  const g = new THREE.Group(), list = [[0, 0]];
  for (let i = 0; i < 6; i++) list.push([1, i / 6 * Math.PI * 2]);
  g.add(flowerBed(list.map(([q, a], i) => { const x = Math.sin(a) * q * 0.088, z = Math.cos(a) * q * 0.088; return [kinds[i % kinds.length], x, 0.19 - q * 0.03, z, 0.66, z * 6.5, -x * 6.5, 0.22]; })));
  const wrap = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.022, 0.25, 18, 1, true), new THREE.MeshLambertMaterial({ color: '#d6e6f7', side: THREE.DoubleSide })); wrap.position.y = 0.055; wrap.castShadow = true;
  const ribbon = new THREE.Mesh(new THREE.TorusGeometry(0.043, 0.009, 8, 20).rotateX(Math.PI / 2), new THREE.MeshLambertMaterial({ color: '#7b2d43' })); ribbon.position.y = -0.02;
  g.add(wrap, ribbon); return g;
}
