import * as THREE from 'three';
import { MARIAM_HIJAB } from './content.js';

const ramp = new THREE.DataTexture(new Uint8Array([175, 225, 255]), 3, 1, THREE.RedFormat);
ramp.minFilter = ramp.magFilter = THREE.NearestFilter; ramp.needsUpdate = true;
const toon = (color, side = THREE.FrontSide) => new THREE.MeshToonMaterial({ color, gradientMap: ramp, side });

function mesh(geo, mat, x = 0, y = 0, z = 0, parent) {
  const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; parent?.add(m); return m;
}

function faceTexture(o, closed) {
  const c = document.createElement('canvas'); c.width = c.height = 512;
  const g = c.getContext('2d');
  g.lineCap = 'round';
  for (const s of [-1, 1]) {
    const x = 256 + s * 98, y = 250;
    g.fillStyle = 'rgba(240,110,100,.28)'; g.beginPath(); g.ellipse(x + s * 26, y + 92, 36, 18, 0, 0, 7); g.fill();
    g.strokeStyle = o.brow; g.lineWidth = o.female ? 7 : 12;
    g.beginPath(); g.moveTo(x - 42, y - 84 + (s > 0 ? 6 : 0)); g.quadraticCurveTo(x, y - 102, x + 42, y - 84 + (s < 0 ? 6 : 0)); g.stroke();
    g.strokeStyle = '#2a1714';
    if (closed) {
      g.lineWidth = 11; g.beginPath(); g.arc(x, y - 14, 44, 0.35, Math.PI - 0.35); g.stroke(); continue;
    }
    const h = o.female ? 60 : 50;
    g.save(); g.beginPath(); g.ellipse(x, y, 43, h, 0, 0, 7); g.clip();
    g.fillStyle = '#fff'; g.fillRect(x - 60, y - 80, 120, 160);
    const ir = g.createLinearGradient(0, y - h, 0, y + h); ir.addColorStop(0, '#24120d'); ir.addColorStop(1, o.eye);
    g.fillStyle = ir; g.beginPath(); g.ellipse(x - s * 3, y + 4, 33, h - 6, 0, 0, 7); g.fill();
    g.fillStyle = '#160b09'; g.beginPath(); g.ellipse(x - s * 3, y + 4, 14, 20, 0, 0, 7); g.fill();
    g.fillStyle = '#fff'; g.beginPath(); g.arc(x - 14, y - 18, 12, 0, 7); g.fill(); g.beginPath(); g.arc(x + 13, y + 22, 6, 0, 7); g.fill();
    g.restore();
    g.lineWidth = o.female ? 13 : 11; g.beginPath(); g.ellipse(x, y, 45, h + 2, 0, Math.PI * 1.08, Math.PI * 1.92); g.stroke();
    if (o.female) { g.lineWidth = 8; g.beginPath(); g.moveTo(x + s * 42, y - 22); g.lineTo(x + s * 60, y - 38); g.stroke(); }
  }
  if (o.stubble) {
    // light stubble: soft jaw shadow and a faint moustache
    g.save(); g.filter = 'blur(9px)'; g.fillStyle = 'rgba(45,28,24,.36)';
    g.beginPath(); g.moveTo(0, 270); g.quadraticCurveTo(60, 380, 150, 410); g.quadraticCurveTo(256, 372, 362, 410); g.quadraticCurveTo(452, 380, 512, 270); g.lineTo(512, 512); g.lineTo(0, 512); g.fill();
    g.beginPath(); g.ellipse(256, 334, 50, 10, 0, 0, 7); g.fill(); g.restore();
  }
  g.strokeStyle = 'rgba(150,75,55,.55)'; g.lineWidth = 5; g.beginPath(); g.arc(256, 292, 9, 0.5, Math.PI - 0.5); g.stroke();
  g.strokeStyle = o.female ? '#c4514c' : '#9b4a40'; g.lineWidth = 8; g.beginPath(); g.arc(256, 334, 34, 0.4, Math.PI - 0.4); g.stroke();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

const LOOKS = {
  body: { skin: '#eebf99', hair: '#2a2022', eye: '#7a4a2c', brow: '#2a2022', scale: 1, stubble: true, glasses: true, top: '#343b52', leg: '#2d3348', shoe: '#1b1b22', tie: '#1b9aa3' },
  mariam: { skin: '#fbd9c1', hair: '#ab8d62', eye: '#7b5a34', brow: '#8a6236', scale: 0.94, female: true, hijab: MARIAM_HIJAB && '#f5d9c6', top: '#ee5444', leg: '#ee5444', shoe: '#f3d8c6' },
  agent: { skin: '#e9b48c', hair: '#5a3b2a', eye: '#4a6b8a', brow: '#5a3b2a', scale: 0.98, top: '#2f4f9a', leg: '#1d2e5e', shoe: '#1b1b22', tie: '#f7e08a' },
  vendor: { skin: '#efc3a0', hair: '#6b4a35', eye: '#5b4632', brow: '#6b4a35', scale: 1, top: '#fbf3e4', leg: '#4c3b33', shoe: '#5a3423', tie: '#2f4f9a' },
};

// Softer jaw: narrows a head-shaped geometry toward the chin.
function jaw(geo, R) {
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) { const k = Math.min(1, Math.max(0, -p.getY(i) / R)), n = 1 - 0.34 * k ** 1.6; p.setXYZ(i, p.getX(i) * n, p.getY(i) * (1 + 0.05 * k), p.getZ(i) * (1 - 0.16 * k ** 2)); }
  geo.computeVertexNormals(); return geo;
}
// A tapered lock of hair along a curve.
function lockGeo(points, r) {
  const curve = new THREE.CatmullRomCurve3(points), N = 18, M = 7, g = new THREE.TubeGeometry(curve, N, r, M), p = g.attributes.position;
  for (let i = 0; i <= N; i++) {
    const t = i / N, c = curve.getPointAt(t), f = Math.min(1, 0.55 + t * 1.6) * (t > 0.55 ? Math.sqrt(Math.max(0.0004, 1 - ((t - 0.55) / 0.45) ** 2)) : 1);
    for (let j = 0; j <= M; j++) { const q = i * (M + 1) + j; p.setXYZ(q, c.x + (p.getX(q) - c.x) * f, c.y + (p.getY(q) - c.y) * f, c.z + (p.getZ(q) - c.z) * f); }
  }
  g.computeVertexNormals(); return g;
}
const onHead = (az, el, r) => new THREE.Vector3(Math.sin(az) * Math.cos(el) * r, Math.sin(el) * r, Math.cos(az) * Math.cos(el) * r);

// Coral dress with a big cream lily on the front of the skirt.
function dressTexture() {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const g = c.getContext('2d');
  g.fillStyle = '#ee5444'; g.fillRect(0, 0, 1024, 512);
  g.strokeStyle = '#4d5a3c'; g.lineWidth = 9; g.lineCap = 'round'; g.beginPath(); g.moveTo(520, 512); g.quadraticCurveTo(505, 370, 540, 230); g.stroke();
  const petal = (x, y, a, l, w) => { g.save(); g.translate(x, y); g.rotate(a); const f = g.createLinearGradient(0, 0, 0, -l); f.addColorStop(0, '#d98f86'); f.addColorStop(0.35, '#fbe6d2'); f.addColorStop(1, '#fff6ea'); g.fillStyle = f; g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(-w, -l * 0.35, -w * 0.8, -l * 0.8, 0, -l); g.bezierCurveTo(w * 0.8, -l * 0.8, w, -l * 0.35, 0, 0); g.fill(); g.restore(); };
  for (const [x, y, k] of [[540, 230, 1], [470, 330, 0.8]]) { for (const a of [-2.1, -1.25, -0.4, 0.45, 1.3, 2.2]) petal(x, y, a, 120 * k, 40 * k); g.strokeStyle = '#a63c34'; g.lineWidth = 4; for (const a of [-0.5, 0, 0.5]) { g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.sin(a) * 48 * k, y - Math.cos(a) * 48 * k); g.stroke(); } }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export function makeCharacter(kind) {
  const L = LOOKS[kind], F = !!L.female, vendor = kind === 'vendor';
  const skin = toon(L.skin), hair = toon(L.hair, THREE.DoubleSide);
  const top = toon(L.top), legM = toon(L.leg), shoe = toon(L.shoe), white = toon('#fbf6ec');

  const root = new THREE.Group(); root.scale.setScalar(L.scale);
  const body = new THREE.Group(); body.position.y = 0.88; root.add(body);

  // torso
  const outline = (F ? [[0.12, 0.08], [0.116, 0.15], [0.135, 0.3], [0.142, 0.39], [0.115, 0.47], [0.05, 0.525]] : [[0.168, -0.09], [0.152, 0.08], [0.17, 0.27], [0.19, 0.39], [0.16, 0.47], [0.055, 0.535]]).map((p) => new THREE.Vector2(...p));
  const torso = mesh(new THREE.LatheGeometry(new THREE.SplineCurve(outline).getPoints(20), 28), top, 0, 0, 0, body); torso.scale.z = 0.68;
  mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.14, 12), skin, 0, 0.58, 0, body);
  let skirt, lap;
  if (F) {
    const pts = [[0.36, -0.79], [0.35, -0.7], [0.29, -0.42], [0.225, -0.14], [0.165, 0.04], [0.125, 0.13]].map((p) => new THREE.Vector2(...p));
    const cloth = new THREE.MeshToonMaterial({ map: dressTexture(), gradientMap: ramp, side: THREE.DoubleSide });
    skirt = mesh(new THREE.LatheGeometry(pts, 32).rotateY(Math.PI), cloth, 0, 0, 0, body);
    lap = new THREE.Group(); lap.visible = false; body.add(lap);
    const over = mesh(new THREE.CapsuleGeometry(0.15, 0.28, 6, 16), top, 0, 0, 0.2, lap); over.rotation.x = Math.PI / 2; over.scale.set(1.2, 1, 0.85);
    mesh(new THREE.CylinderGeometry(0.17, 0.23, 0.42, 20), top, 0, -0.2, 0.42, lap).scale.z = 0.55;
    const chain = mesh(new THREE.TorusGeometry(0.068, 0.004, 6, 30), toon('#e8c15a'), 0, 0.5, 0.012, body); chain.rotation.x = Math.PI / 2 + 0.35;
  } else {
    mesh(new THREE.BoxGeometry(0.11, 0.32, 0.03), white, 0, 0.36, 0.112, body);
    mesh(new THREE.BoxGeometry(0.042, 0.29, 0.016), toon(L.tie), 0, 0.35, 0.134, body);
    for (const s of [-1, 1]) { const m = mesh(new THREE.BoxGeometry(0.05, 0.27, 0.02), top, s * 0.068, 0.38, 0.13, body); m.rotation.z = -s * 0.16; const co = mesh(new THREE.BoxGeometry(0.06, 0.035, 0.03), white, s * 0.035, 0.515, 0.095, body); co.rotation.z = s * 0.5; }
    if (!vendor) mesh(new THREE.BoxGeometry(0.035, 0.025, 0.01), toon(L.tie), 0.105, 0.4, 0.125, body);
    if (vendor) mesh(new THREE.BoxGeometry(0.3, 0.42, 0.03), toon('#2f4f9a'), 0, 0, 0.13, body);
  }

  // head
  const head = new THREE.Group(); head.position.y = 0.76; body.add(head);
  const R = 0.18;
  const skull = mesh(jaw(new THREE.SphereGeometry(R, 36, 28), R), skin, 0, 0, 0, head); skull.scale.set(0.95, 1.05, 0.95);
  const open = faceTexture(L, false), shut = faceTexture(L, true);
  const faceMat = new THREE.MeshBasicMaterial({ map: open, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
  const face = new THREE.Mesh(jaw(new THREE.SphereGeometry(R * 1.014, 30, 30, Math.PI / 2 - 0.95, 1.9, 0.85, 1.6), R * 1.014), faceMat);
  face.scale.copy(skull.scale); head.add(face);
  if (!L.hijab) for (const s of [-1, 1]) mesh(new THREE.SphereGeometry(0.032, 10, 8), skin, s * 0.172, -0.02, 0, head).scale.x = 0.5;

  if (L.glasses) {
    const frame = toon('#46506e');
    for (const s of [-1, 1]) {
      const rim = mesh(new THREE.TorusGeometry(0.05, 0.0055, 8, 32), frame, s * 0.064, -0.012, 0.176, head); rim.rotation.y = s * 0.3; rim.scale.y = 0.92;
      const arm = mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.15, 6), frame, s * 0.146, 0.005, 0.082, head); arm.rotation.set(Math.PI / 2, 0, s * -0.36);
    }
    const bridge = mesh(new THREE.CylinderGeometry(0.0045, 0.0045, 0.034, 6), frame, 0, -0.002, 0.187, head); bridge.rotation.z = Math.PI / 2;
  }

  // hijab or hair
  if (F && !L.hijab) {
    const cap = mesh(new THREE.SphereGeometry(R * 1.07, 32, 24, 0, Math.PI * 2, 0, 1.75), hair, 0, 0.012, -0.012, head); cap.rotation.x = -0.6;
    const V = (x, y, z) => new THREE.Vector3(x, y, z);
    for (let i = 0; i < 15; i++) { // long soft waves down the back and over the shoulders
      const a = (i / 14 - 0.5) * 3.9, sx = Math.sin(a), cz = -Math.cos(a), wv = i % 2 ? 0.018 : -0.018, len = 0.5 + (i % 3) * 0.03 - Math.abs(a) * 0.045;
      mesh(lockGeo([V(sx * 0.1, 0.13, cz * 0.1), V(sx * 0.186, 0.01, cz * 0.17 - 0.012), V(sx * 0.182 + wv, -0.16, cz * 0.165 - 0.015), V(sx * 0.2 - wv, -0.31, cz * 0.165 - 0.02), V(sx * 0.165 + wv, -len, cz * 0.15 - 0.02)], 0.046), hair, 0, 0, 0, head);
    }
    const sweep = [[[-0.15, 1.15], [0.2, 0.85], [0.68, 0.5], [1.02, 0.08], [1.14, -0.35]], [[-0.15, 1.15], [0.08, 0.9], [0.4, 0.68], [0.76, 0.42]], [[-0.22, 1.15], [-0.5, 0.82], [-0.86, 0.46], [-1.08, 0.05], [-1.16, -0.35]], [[-0.22, 1.15], [-0.36, 0.9], [-0.58, 0.68], [-0.82, 0.42]]];
    for (const s of sweep) mesh(lockGeo(s.map(([az, el]) => onHead(az, el, 0.192)), 0.034), hair, 0, 0, 0, head);
  } else if (F) {
    const veil = toon(L.hijab, THREE.DoubleSide), HR = R * 1.13, ex = 0.7, ey = 0.84, oy = -0.07;
    const src = new THREE.SphereGeometry(1, 64, 48).toNonIndexed(), p = src.attributes.position, keep = [];
    for (let i = 0; i < p.count; i += 3) {
      let x = 0, y = 0, z = 0; for (let j = 0; j < 3; j++) { x += p.getX(i + j) / 3; y += p.getY(i + j) / 3; z += p.getZ(i + j) / 3; }
      if (z > 0 && (x / ex) ** 2 + ((y - oy) / ey) ** 2 < 1) continue;
      for (let j = 0; j < 3; j++) keep.push(p.getX(i + j), p.getY(i + j), p.getZ(i + j));
    }
    const vg = new THREE.BufferGeometry(); vg.setAttribute('position', new THREE.Float32BufferAttribute(keep, 3)); vg.setAttribute('normal', new THREE.Float32BufferAttribute(keep, 3));
    mesh(vg, veil, 0, 0, -0.008, head).scale.set(HR, HR * 1.05, HR * 1.02);
    const rim = []; for (let i = 0; i < 48; i++) { const a = i / 48 * Math.PI * 2, x = Math.cos(a) * ex, y = Math.sin(a) * ey + oy; rim.push(new THREE.Vector3(x * HR, y * HR * 1.05, Math.sqrt(Math.max(0.02, 1 - x * x - y * y)) * HR * 1.02 - 0.008)); }
    mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rim, true), 80, 0.013, 8, true), veil, 0, 0, 0, head);
    const neck = [[0.2, -0.34], [0.165, -0.27], [0.12, -0.2], [0.125, -0.13], [0.15, -0.08]].map((q) => new THREE.Vector2(...q));
    mesh(new THREE.LatheGeometry(neck, 28), veil, 0, 0, -0.005, head).scale.z = 0.84;
    for (const [y, r, rx, rz] of [[-0.215, 0.105, 0.22, 0.1], [-0.25, 0.128, 0.3, -0.14]]) { const m = mesh(new THREE.TorusGeometry(r, 0.03, 10, 30), veil, 0, y, 0.01, head); m.rotation.set(Math.PI / 2 + rx, rz, 0); m.scale.y = 0.86; }
    const tail = mesh(new THREE.CapsuleGeometry(0.1, 0.42, 6, 16), veil, 0.06, -0.5, -0.118, head); tail.scale.z = 0.26; tail.rotation.z = 0.06;
  } else if (vendor) {
    const cap = mesh(new THREE.SphereGeometry(R * 1.1, 28, 20, 0, Math.PI * 2, 0, 1.6), hair, 0, 0.01, -0.012, head); cap.rotation.x = -0.5;
    mesh(new THREE.CylinderGeometry(0.19, 0.18, 0.1, 18), white, 0, 0.17, -0.01, head);
  } else {
    // short sides, tousled waves on top
    const cap = mesh(new THREE.SphereGeometry(R * 1.045, 32, 24, 0, Math.PI * 2, 0, 1.72), hair, 0, 0.012, -0.012, head); cap.rotation.x = -0.5;
    for (let row = 0; row < 4; row++) for (let i = 0; i < 9 - row; i++) {
      const n = 9 - row, az = (i / (n - 1) - 0.5) * (2.5 - row * 0.2), el = 0.72 + row * 0.22, side = (i % 2 ? 0.26 : -0.12) + 0.12;
      mesh(lockGeo([onHead(az * 0.9, el + 0.42, 0.178), onHead(az + side * 0.3, el + 0.2, 0.206 + (i % 3) * 0.005), onHead(az + side, el - 0.02, 0.19)], 0.029), hair, 0, 0, -0.008, head);
    }
    for (let i = 0; i < 9; i++) { const az = Math.PI + (i / 8 - 0.5) * 2.6; mesh(lockGeo([onHead(az, 1.15, 0.186), onHead(az + 0.1, 0.75, 0.208), onHead(az + 0.2, 0.3, 0.19)], 0.036), hair, 0, 0, -0.008, head); }
  }

  // limbs: [shoulder/hip pivot, elbow/knee pivot]
  function limb(x, y, r, l1, l2, m1, m2, end) {
    const a = new THREE.Group(); a.position.set(x, y, 0); body.add(a);
    const tube = (r1, r2, l, m, p) => { mesh(new THREE.CylinderGeometry(r1, r2, l, 16), m, 0, -l / 2, 0, p); mesh(new THREE.SphereGeometry(r1, 16, 12), m, 0, 0, 0, p); };
    tube(r, r * 0.86, l1, m1, a);
    const b = new THREE.Group(); b.position.y = -l1; a.add(b);
    tube(r * 0.86, r * 0.72, l2, m2, b);
    end(b, l2); return [a, b];
  }
  const hand = (b, l) => mesh(new THREE.SphereGeometry(0.043, 12, 10), skin, 0, -l - 0.015, 0, b);
  const foot = (b, l) => { const f = mesh(new THREE.CapsuleGeometry(0.047, 0.11, 4, 10), shoe, 0, -l + 0.005, 0.045, b); f.rotation.x = Math.PI / 2; };
  const sx = F ? 0.138 : 0.178;
  const armR = limb(-sx, 0.43, 0.052, 0.25, 0.23, top, top, hand);
  const armL = limb(sx, 0.43, 0.052, 0.25, 0.23, top, top, hand);
  const legR = limb(-0.08, 0, 0.078, 0.42, 0.4, legM, legM, foot);
  const legL = limb(0.08, 0, 0.078, 0.42, 0.4, legM, legM, foot);
  const grip = new THREE.Group(); grip.position.set(0, -0.26, 0.03);
  let itemSide = kind === 'body' ? 1 : -1; (itemSide > 0 ? armL : armR)[1].add(grip);

  const ch = { root, kind, sitting: false, speed: 0, hand: 0, emote: null, emoteT: 0, item: null };
  let phase = Math.random() * 6, t = Math.random() * 9, blink = 2;
  const cur = {};
  const to = (k, v, dt, set, rate = 12) => { cur[k] = THREE.MathUtils.damp(cur[k] ?? v, v, rate, dt); set(cur[k]); };

  ch.hold = (obj) => { grip.clear(); ch.item = obj; if (obj) grip.add(obj); };
  ch.play = (k) => { ch.emote = k; ch.emoteT = k === 'wave' ? 2.2 : 1.4; };

  ch.update = (dt) => {
    t += dt; phase += dt * (2 + ch.speed * 3.1) * (ch.speed > 0.1 ? 1 : 0);
    if (ch.emoteT > 0 && (ch.emoteT -= dt) <= 0) ch.emote = null;
    blink -= dt; if (blink < 0) blink = 2 + Math.random() * 3;
    const happy = ch.emote === 'heart' || ch.emote === 'kiss';
    const map = blink < 0.13 || happy ? shut : open; if (faceMat.map !== map) faceMat.map = map;

    const w = ch.sitting ? 0 : Math.min(1, ch.speed / 2.4), s = Math.sin(phase), c = Math.cos(phase);
    let lr = -s * 0.62 * w, ll = s * 0.62 * w, kr = Math.max(0, c) * 0.85 * w, kl = Math.max(0, -c) * 0.85 * w;
    if (F) { lr *= 0.42; ll *= 0.42; kr *= 0.2; kl *= 0.2; }
    let ar = s * 0.5 * w, al = -s * 0.5 * w, er = -0.18 - 0.25 * w, el = er, zr = -0.1, zl = 0.1;
    if (ch.sitting) { lr = ll = -1.5; kr = kl = 1.5; ar = al = -0.55; er = el = -0.7; }
    const holding = ch.hand; // the item always moves to the free hand
    if (ch.item && holding === itemSide) { itemSide = -itemSide; (itemSide > 0 ? armL : armR)[1].add(grip); }
    if (ch.item) { const e = -1.35 - (Math.sin(t * 0.7) > 0.8 ? 0.65 : 0); if (itemSide > 0) { al = -0.55; el = e; zl = -0.1; } else { ar = -0.55; er = e; zr = 0.1; } }
    if (holding > 0) { zl = 0.42; al = 0; el = -0.1; }
    if (holding < 0) { zr = -0.42; ar = 0; er = -0.1; }
    if (ch.emote === 'wave') { al = -2.75; el = -0.25; zl = 0.25 + Math.sin(t * 11) * 0.3; }
    if (happy) { al = -1.25; el = -1.5; zl = -0.3; if (!ch.item) { ar = -1.25; er = -1.5; zr = 0.3; } }
    to('lr', lr, dt, (v) => legR[0].rotation.x = v, 18); to('ll', ll, dt, (v) => legL[0].rotation.x = v, 18);
    to('kr', kr, dt, (v) => legR[1].rotation.x = v, 18); to('kl', kl, dt, (v) => legL[1].rotation.x = v, 18);
    to('ar', ar, dt, (v) => armR[0].rotation.x = v); to('al', al, dt, (v) => armL[0].rotation.x = v);
    to('er', er, dt, (v) => armR[1].rotation.x = v); to('el', el, dt, (v) => armL[1].rotation.x = v);
    to('zr', zr, dt, (v) => armR[0].rotation.z = v); to('zl', zl, dt, (v) => armL[0].rotation.z = v);
    grip.rotation.x = itemSide > 0 ? -(cur.al + cur.el) : -(cur.ar + cur.er);
    body.position.y = 0.88 + Math.abs(c) * 0.035 * w + Math.sin(t * 1.8) * 0.004;
    torso.scale.x = 1 + Math.sin(t * 1.8) * 0.012;
    head.rotation.z = Math.sin(t * 0.6) * 0.035; head.rotation.x = Math.sin(t * 0.43) * 0.03 + 0.03 * w;
    if (skirt) {
      skirt.visible = !ch.sitting; lap.visible = ch.sitting;
      skirt.scale.z = 1 + 0.16 * w; skirt.rotation.z = Math.sin(phase) * 0.035 * w; skirt.rotation.x = 0.05 * w;
    }
  };
  return ch;
}

export function makeCone(color) {
  const g = new THREE.Group();
  const cone = mesh(new THREE.ConeGeometry(0.042, 0.14, 12), toon('#d9a05b'), 0, 0.02, 0, g); cone.rotation.x = Math.PI;
  mesh(new THREE.SphereGeometry(0.052, 14, 12), toon(color), 0, 0.115, 0, g);
  mesh(new THREE.SphereGeometry(0.042, 14, 12), toon(color), 0.008, 0.175, 0, g);
  return g;
}

export function makeCup(drink) {
  const g = new THREE.Group(), china = toon('#fffaf0', THREE.DoubleSide);
  mesh(new THREE.CylinderGeometry(0.1, 0.07, 0.015, 20), china, 0, 0.008, 0, g);
  mesh(new THREE.CylinderGeometry(0.055, 0.04, 0.085, 20, 1, true), china, 0, 0.06, 0, g);
  mesh(new THREE.TorusGeometry(0.024, 0.008, 8, 14), china, 0.062, 0.06, 0, g);
  mesh(new THREE.CylinderGeometry(0.051, 0.051, 0.006, 20), toon('#4a2617'), 0, 0.09, 0, g);
  if (drink === 'panna') for (let i = 0; i < 3; i++) mesh(new THREE.SphereGeometry(0.043 - i * 0.012, 12, 10), toon('#fff6e6'), 0, 0.1 + i * 0.022, 0, g).scale.y = 0.6;
  if (drink === 'marsh') for (let i = 0; i < 5; i++) mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.018, 10), toon(i % 2 ? '#ffffff' : '#f7b6c4'), Math.cos(i * 1.26) * 0.027, 0.102, Math.sin(i * 1.26) * 0.027, g);
  return g;
}
