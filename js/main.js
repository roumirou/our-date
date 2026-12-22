import * as THREE from 'three';
import { NAMES, INVITE, HOLD_HANDS, LETTERS, HEART_NOTES, GELATO, FLOWERS, DRINKS } from './content.js';
import { makeBouquet } from './flowers.js';
import { connect } from './net.js';
import { makeCharacter, makeCone, makeCup } from './characters.js';
import { buildWorld, moveOnLand, walkable, clampBoat, SPOTS, SEATS } from './world.js';
import { buildAirport } from './airport.js';
import { startAudio, toggleMute, chime, boom, songState } from './audio.js';

const $ = (id) => document.getElementById(id);
const me = new URLSearchParams(location.search).get('me') === 'body' ? 'body' : 'mariam';
const other = me === 'body' ? 'mariam' : 'body';
const girl = me === 'mariam';
const peerName = NAMES[other];

// Stages of the date. The number only ever goes up, so both phones always agree.
const ST = { LOBBY: 0, AIRPORT: 1, TICKET: 2, TO_GELATO: 3, GELATO: 4, TO_BOAT: 5, SAIL: 6, TO_FLOWERS: 7, FLOWERS: 8, TO_CAFE: 9, CAFE: 10, TO_PIER: 11, MOON: 12, FINALE: 13 };
const FREE = new Set([ST.AIRPORT, ST.TO_GELATO, ST.TO_BOAT, ST.TO_FLOWERS, ST.TO_CAFE, ST.TO_PIER]);
const TIME = [0, 0, 0, 0, 0.15, 0.6, 1, 1.3, 1.5, 1.8, 2.1, 2.1, 3, 3];
const HEARTS = [[22, -24], [6, -34], [-9, -46], [12, -58], [32, -44]];
const fresh = (e = 0, st = 0) => ({ e, st, t: {}, g: {}, f: {}, d: {}, h: 0 });

let S = fresh(), entered = false, ready = false, control = false, roaming = false, stageT = 0;
let done = {}; // one-off things already shown in this stage

// ---------- scene ----------
const renderer = new THREE.WebGLRenderer({ canvas: $('view'), antialias: true, powerPreference: 'high-performance' });
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.92;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(55, 1, 0.1, 1200);
await document.fonts.load('600 40px "Bodoni Moda"').catch(() => {});
await document.fonts.load('500 40px Jost').catch(() => {});
const world = buildWorld(scene); buildAirport(scene);
const chars = { body: makeCharacter('body'), mariam: makeCharacter('mariam') };
const vendor = makeCharacter('vendor'); vendor.root.position.set(-15.3, 0, 13.6); vendor.root.rotation.y = Math.PI;
const agent = makeCharacter('agent'); agent.root.position.set(6.2, 0, 304.3); agent.root.rotation.y = Math.PI;
scene.add(chars.body.root, chars.mariam.root, vendor.root, agent.root);
const mine = chars[me], theirs = chars[other];
const pos = { [me]: new THREE.Vector3(), [other]: new THREE.Vector3() };
const yaw = { body: 0, mariam: 0 };
const boat = { x: 28.4, z: -12, h: Math.PI, v: 0 };
const remote = { at: -1e9, in: false, rd: false, x: 0, z: 0, r: 0, v: 0, b: null, i: [0, 0], em: 0 };
const online = () => performance.now() - remote.at < 6000;
const together = () => online() && remote.in;

function resize() {
  const w = innerWidth, h = innerHeight; renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.75));
  renderer.setSize(w, h, false); camera.aspect = w / h; camera.fov = w / h < 0.8 ? 58 : 48; camera.updateProjectionMatrix();
}
addEventListener('resize', resize); resize();

// target marker
const marker = new THREE.Group();
const markMat = new THREE.MeshBasicMaterial({ color: '#ff6a4d' });
function heartShape(s) {
  const h = new THREE.Shape(); h.moveTo(0, -0.9 * s); h.bezierCurveTo(-1.5 * s, 0.1 * s, -0.8 * s, 1.1 * s, 0, 0.45 * s); h.bezierCurveTo(0.8 * s, 1.1 * s, 1.5 * s, 0.1 * s, 0, -0.9 * s);
  return new THREE.ExtrudeGeometry(h, { depth: 0.3 * s, bevelEnabled: true, bevelSize: 0.1 * s, bevelThickness: 0.1 * s, bevelSegments: 2, curveSegments: 12 }).center();
}
const markHeart = new THREE.Mesh(heartShape(0.26), markMat); markHeart.position.y = 2.7;
const ring = new THREE.Mesh(new THREE.RingGeometry(0.75, 0.9, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffd06b', transparent: true, opacity: 0.8 })); ring.position.y = 0.04;
marker.add(markHeart, ring); scene.add(marker);
const lakeHearts = HEARTS.map(([x, z]) => { const m = new THREE.Mesh(heartShape(0.85), new THREE.MeshBasicMaterial({ color: '#ff5f6b' })); m.position.set(x, 1.4, z); m.visible = false; scene.add(m); return m; });

// fireworks
const FN = 1100, fp = new Float32Array(FN * 3), fc = new Float32Array(FN * 3), fw = Array.from({ length: FN }, () => ({ life: 0, v: new THREE.Vector3(), c: new THREE.Color() }));
const fgeo = new THREE.BufferGeometry(); fgeo.setAttribute('position', new THREE.BufferAttribute(fp, 3)); fgeo.setAttribute('color', new THREE.BufferAttribute(fc, 3));
const fire = new THREE.Points(fgeo, new THREE.PointsMaterial({ size: 0.42, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); fire.frustumCulled = false; fire.visible = false; scene.add(fire);
let fi = 0, nextBurst = 0;
function burst() {
  const x = -29 + (Math.random() - 0.5) * 34, y = 13 + Math.random() * 10, z = -62 - Math.random() * 18;
  const col = new THREE.Color(['#ff6b6b', '#ffd36b', '#ff9ec7', '#8fd6ff', '#fff1c9'][Math.floor(Math.random() * 5)]), heart = Math.random() < 0.45;
  for (let i = 0; i < 130; i++) {
    const p = fw[fi]; p.life = 1.7 + Math.random() * 0.5; p.c.copy(col);
    if (heart) { const a = i / 130 * Math.PI * 2; p.v.set(16 * Math.sin(a) ** 3, 13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a), 0).multiplyScalar(0.42); }
    else p.v.randomDirection().multiplyScalar(6 + Math.random() * 1.5);
    fp.set([x, y, z], fi * 3); fi = (fi + 1) % FN;
  }
  boom();
}
function updateFire(dt) {
  for (let i = 0; i < FN; i++) {
    const p = fw[i]; if (p.life <= 0) { fc.fill(0, i * 3, i * 3 + 3); continue; }
    p.life -= dt; p.v.multiplyScalar(1 - 0.9 * dt); p.v.y -= 1.1 * dt;
    fp[i * 3] += p.v.x * dt; fp[i * 3 + 1] += p.v.y * dt; fp[i * 3 + 2] += p.v.z * dt;
    const k = Math.min(1, Math.max(0, p.life)); fc.set([p.c.r * k, p.c.g * k, p.c.b * k], i * 3);
  }
  fgeo.attributes.position.needsUpdate = fgeo.attributes.color.needsUpdate = true;
}

// ---------- input ----------
const input = { x: 0, y: 0 }, keys = new Set(); let camYaw = Math.PI, camPitch = 0.16, stickId = null, lookId = null, sx = 0, sy = 0, lx = 0, ly = 0;
const view = $('view');
view.addEventListener('pointerdown', (e) => {
  startAudio(); if (!entered) return;
  try { view.setPointerCapture(e.pointerId); } catch { /* pointer already gone */ }
  if (stickId === null && e.clientX < innerWidth * 0.6 && e.clientY > innerHeight * 0.4) {
    stickId = e.pointerId; sx = e.clientX; sy = e.clientY; const s = $('stick'); s.hidden = false; s.style.left = sx + 'px'; s.style.top = sy + 'px'; $('hint').style.opacity = 0;
  } else if (lookId === null) { lookId = e.pointerId; lx = e.clientX; ly = e.clientY; }
});
view.addEventListener('pointermove', (e) => {
  if (e.pointerId === stickId) {
    let dx = e.clientX - sx, dy = e.clientY - sy; const l = Math.hypot(dx, dy), k = l > 46 ? 46 / l : 1; dx *= k; dy *= k;
    input.x = dx / 46; input.y = -dy / 46; $('stick').firstElementChild.style.transform = `translate(${dx}px,${dy}px)`;
  } else if (e.pointerId === lookId) { camYaw += (e.clientX - lx) * 0.006; camPitch = THREE.MathUtils.clamp(camPitch + (e.clientY - ly) * 0.003, 0.02, 0.6); lx = e.clientX; ly = e.clientY; }
});
const release = (e) => {
  if (e.pointerId === stickId) { stickId = null; input.x = input.y = 0; $('stick').hidden = true; $('stick').firstElementChild.style.transform = ''; }
  if (e.pointerId === lookId) lookId = null;
};
view.addEventListener('pointerup', release); view.addEventListener('pointercancel', release);
addEventListener('keydown', (e) => { keys.add(e.code); $('hint').style.opacity = 0; if (e.code === 'KeyE' && !$('action').hidden && !$('action').disabled) $('action').click(); });
addEventListener('keyup', (e) => keys.delete(e.code)); addEventListener('blur', () => keys.clear());
function axes() {
  const k = (a, b) => (keys.has(a) || keys.has(b) ? 1 : 0);
  let x = input.x + k('KeyD', 'ArrowRight') - k('KeyA', 'ArrowLeft'), y = input.y + k('KeyW', 'ArrowUp') - k('KeyS', 'ArrowDown');
  const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } return l < 0.12 ? [0, 0] : [x, y];
}

// ---------- shared story ----------
function merge(sh) {
  if (!sh || sh.e < S.e) return;
  if (sh.e > S.e) { S = { ...fresh(sh.e, sh.st), t: sh.t || {}, g: sh.g || {}, f: sh.f || {}, d: sh.d || {}, h: sh.h || 0 }; if (entered) applyStage(true); return; }
  S.t = { ...sh.t, ...S.t }; S.g = { ...sh.g, ...S.g }; S.f = { ...sh.f, ...S.f }; S.d = { ...sh.d, ...S.d }; S.h |= sh.h || 0;
  if (sh.st > S.st) { S.st = sh.st; if (entered) applyStage(); }
}
function advance(n) { if (n > S.st) { S.st = n; if (entered) applyStage(); flush(); } }

function place(who, x, z, r) { pos[who].set(x, 0, z); yaw[who] = r; }
function placePair(x, z, r) { place('mariam', x - 0.38, z, r); place('body', x + 0.38, z, r); remote.x = pos[other].x; remote.z = pos[other].z; }
async function fadeTo(fn) { $('fade').classList.add('on'); await sleep(470); fn(); snapCam = true; await sleep(120); $('fade').classList.remove('on'); }
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let snapCam = true, sceneToken = 0, cups = [];
// The bouquet mixes what each of them picked.
function bouquet() { const kinds = [...new Set(['mariam', 'body'].flatMap((w) => FLOWERS.find((v) => v.id === S.f[w])?.has ?? []))]; return makeBouquet(kinds.length ? kinds : ['lily']); }

function applyStage(restart = false) {
  const st = S.st, token = ++sceneToken; stageT = 0; done = {}; control = false; roaming = false;
  $('picks').hidden = true; $('end').hidden = true; $('intro').hidden = true; $('hint').textContent = st === ST.SAIL && !host() ? '' : 'Drag here to walk';
  world.setTime(TIME[st], restart);
  const set = () => {
    if (token !== sceneToken) return;
    for (const c of Object.values(chars)) c.sitting = st === ST.SAIL || st === ST.CAFE;
    const cones = st === ST.TO_BOAT;
    for (const w of ['body', 'mariam']) { const g = GELATO.find((v) => v.id === S.g[w]); chars[w].hold(cones && g ? makeCone(g.color) : null); }
    cups.forEach((c) => scene.remove(c)); cups = [];
    if (st === ST.TO_CAFE || st >= ST.TO_PIER) chars.mariam.hold(bouquet());
    if (st === ST.CAFE) { const q = bouquet(); q.position.set(0, 0.87, 9.36); scene.add(q); cups.push(q); }
    lakeHearts.forEach((h, i) => { h.visible = st === ST.SAIL && !(S.h & (1 << i)); });
    world.lanterns(st === ST.FINALE); fire.visible = st === ST.FINALE;
    if (st === ST.AIRPORT) { placePair(...SPOTS.airport, 0); camYaw = 0; }
    if (st === ST.TICKET) {
      placePair(...SPOTS.desk, 0);
      $('invite').hidden = $('wait').hidden = true; $('pass').hidden = false; $('intro').hidden = false; $('board').disabled = false; $('board').textContent = "Let's go"; chime();
    }
    if (st === ST.TO_GELATO) { placePair(...SPOTS.start, Math.PI / 2); camYaw = Math.PI * 0.62; }
    if (st === ST.GELATO) placePair(...SPOTS.stall, 0);
    if (st === ST.TO_BOAT) { placePair(-14, 9.6, Math.PI / 2); camYaw = Math.PI * 0.55; }
    if (st === ST.SAIL) { Object.assign(boat, { x: 28.4, z: -12, h: Math.PI, v: 0 }); remote.b = null; camYaw = Math.PI; }
    if (st === ST.FLOWERS) placePair(...SPOTS.flowers, 0);
    if (st === ST.TO_CAFE) { placePair(13.4, 10.4, -Math.PI / 2); camYaw = -Math.PI * 0.55; }
    if (st === ST.TO_FLOWERS) { placePair(26, -2, 0); camYaw = -0.6; world.boat.position.set(28.4, -0.65, -5); world.boat.rotation.y = 0; }
    if (st === ST.CAFE) { place('body', ...SEATS.body, -Math.PI / 2); place('mariam', ...SEATS.mariam, Math.PI / 2); }
    if (st === ST.TO_PIER) { placePair(0, 7.6, -Math.PI / 2); camYaw = -Math.PI * 0.6; }
    if (st >= ST.MOON) placePair(...SPOTS.pier, Math.PI);
    control = FREE.has(st);
    if (st === ST.GELATO) showPicks('g', 'Pick your flavor', GELATO);
    if (st === ST.FLOWERS) showPicks('f', girl ? 'Pick your flowers' : 'Pick flowers for Roumi Rou', FLOWERS);
    if (st === ST.CAFE) showPicks('d', 'How do you want your hot chocolate?', DRINKS);
  };
  if (st === ST.FINALE && !restart) set(); else if (st === ST.TO_GELATO && !restart) flight(set, token); else fadeTo(set);
}

function showPicks(key, question, list) {
  const p = $('picks'); p.hidden = false; p.querySelector('h2').textContent = question;
  const row = p.querySelector('.row'); row.innerHTML = '';
  for (const o of list) {
    const b = document.createElement('button'), dot = document.createElement('i'); dot.style.background = o.color; b.append(dot, o.name);
    b.onclick = () => { S[key][me] = o.id; [...row.children].forEach((c) => c.classList.toggle('on', c === b)); chime(); flush(); };
    if (S[key][me] === o.id) b.classList.add('on'); row.append(b);
  }
}

let letterCb = null;
function letter(key, button, cb) { $('letterText').textContent = LETTERS[key]; $('letterFrom').textContent = NAMES.body; $('keep').textContent = button; $('letter').hidden = false; letterCb = cb; chime(); }
$('keep').onclick = () => { $('letter').hidden = true; const cb = letterCb; letterCb = null; cb?.(); };
function note(text) { const n = $('note'); n.textContent = text; n.classList.remove('show'); void n.offsetWidth; n.classList.add('show'); }

// Things that happen inside a stage once both people have done their part.
function story() {
  const st = S.st;
  if (st === ST.TICKET && S.t[me] && (S.t[other] || !together())) return advance(ST.TO_GELATO);
  const pickStage = st === ST.GELATO ? ['g', GELATO] : st === ST.FLOWERS ? ['f', FLOWERS] : st === ST.CAFE ? ['d', DRINKS] : null;
  if (pickStage) {
    const [k, list] = pickStage, a = S[k][me], b = S[k][other];
    $('picks').querySelector('p').textContent = a && !b ? `Waiting for ${peerName}` : !a && b ? `${peerName} picked ${list.find((v) => v.id === b)?.name.toLowerCase()}` : '';
    if (a && !b && !together() && !done.auto) { done.auto = true; const e = S.e; setTimeout(() => { if (S.e === e && !S[k][other] && !together()) S[k][other] = list[(list.findIndex((v) => v.id === a) + 1) % list.length].id; }, 1300); }
    if (a && b && !done.both) {
      done.both = true; const token = sceneToken;
      setTimeout(() => { $('picks').hidden = true; if (st === ST.FLOWERS) { chars.body.hold(bouquet()); setTimeout(() => { if (token !== sceneToken) return; chars.body.hold(null); chars.mariam.hold(bouquet()); chars.body.play('heart'); chime(); }, 1500); } else if (st === ST.GELATO) for (const w of ['body', 'mariam']) chars[w].hold(makeCone(GELATO.find((v) => v.id === S.g[w]).color)); else if (token === sceneToken) for (const w of ['body', 'mariam']) { const c = makeCup(S.d[w]); c.position.set(Math.sign(SEATS[w][0]) * 0.2, 0.76, 9.6); scene.add(c); cups.push(c); } chime(); }, 700);
      setTimeout(() => { if (st === ST.FLOWERS) letter('flowers', 'Keep them', () => advance(ST.TO_CAFE)); else if (st === ST.GELATO) letter('gelato', 'Keep it', () => advance(ST.TO_BOAT)); else letter('cafe', 'Let\'s walk', () => advance(ST.TO_PIER)); }, st === ST.FLOWERS ? 4600 : 3400);
    }
  }
  if (st === ST.SAIL && stageT > 1) {
    HEARTS.forEach(([x, z], i) => {
      if (!(S.h & (1 << i)) && Math.hypot(boat.x - x, boat.z - z) < 4) { S.h |= 1 << i; flush(); }
      if ((S.h & (1 << i)) && lakeHearts[i].visible) { lakeHearts[i].visible = false; chime(); note(HEART_NOTES[countHearts() - 1] ?? ''); }
    });
    if (S.h === 31 && !done.all) { done.all = true; setTimeout(() => letter('boat', 'Back to the harbour', () => advance(ST.TO_FLOWERS)), 2600); }
  }
  if (st === ST.MOON && stageT > 21 && !done.moon) { done.moon = true; letter('moon', 'Keep it', () => advance(ST.FINALE)); }
  if (st === ST.FINALE && !done.end && stageT > 9) {
    done.end = true;
    letter('finale', 'Keep it', () => {
      const name = (l, id) => l.find((v) => v.id === id)?.name ?? '';
      $('endBody').textContent = `${name(GELATO, S.g.mariam)} and ${name(GELATO, S.g.body).toLowerCase()} gelato, a boat on Lake Garda, a bouquet, hot chocolate at table 4, and one full moon.`; $('end').hidden = false;
    });
  }
}
const countHearts = () => HEARTS.filter((_, i) => S.h & (1 << i)).length;
$('stay').onclick = () => { $('end').hidden = true; roaming = control = true; };
$('again').onclick = () => { S = fresh(Date.now(), ST.AIRPORT); applyStage(true); flush(); };

const GOALS = {
  [ST.AIRPORT]: { spot: SPOTS.desk, text: 'Find the check-in desk', act: 'Check in', next: ST.TICKET, r: 2.2 },
  [ST.TO_GELATO]: { spot: [-14, 9.8], text: 'Find the gelateria', act: 'Get gelato', next: ST.GELATO, r: 2.6 },
  [ST.TO_BOAT]: { spot: SPOTS.jetty, text: 'Your boat is waiting', act: 'Hop in', next: ST.SAIL, r: 2.6 },
  [ST.TO_FLOWERS]: { spot: SPOTS.flowers, text: 'Find the flower stall', act: 'Pick flowers', next: ST.FLOWERS, r: 2.4 },
  [ST.TO_CAFE]: { spot: SPOTS.table, text: 'Find table 4', act: 'Sit down', next: ST.CAFE, r: 2.4 },
  [ST.TO_PIER]: { spot: SPOTS.pier, text: 'Walk to the lighthouse', act: 'Watch the moonrise', next: ST.MOON, r: 3 },
};
$('action').onclick = () => { const g = GOALS[S.st]; if (g) { $('action').hidden = true; advance(g.next); } };

function setText(el, t) { if (el.textContent !== t) el.textContent = t; }
function updateHud() {
  const g = GOALS[S.st], a = $('action'); let target = null, text = '';
  if (g && control) {
    target = g.spot; text = g.text;
    const near = Math.hypot(pos[me].x - g.spot[0], pos[me].z - g.spot[1]) < g.r, both = !together() || Math.hypot(pos[other].x - g.spot[0], pos[other].z - g.spot[1]) < g.r + 1.6;
    a.hidden = !near; a.disabled = !both; setText(a, both ? g.act : `Wait for ${peerName}`);
  } else a.hidden = true;
  if (S.st === ST.SAIL && S.h !== 31) {
    let best = 1e9; HEARTS.forEach((h, i) => { const d = Math.hypot(h[0] - boat.x, h[1] - boat.z); if (!(S.h & (1 << i)) && d < best) { best = d; target = h; } });
    text = host() ? `Catch the hearts on the lake ${countHearts()}/5` : `${peerName} is driving, ${countHearts()}/5 hearts`;
  }
  $('objective').hidden = !text; setText($('objText'), text);
  marker.visible = !!(g && control); if (marker.visible) marker.position.set(target[0], 0, target[1]);
  if (target) {
    const from = S.st === ST.SAIL ? boat : pos[me], ang = Math.atan2(target[0] - from.x, target[1] - from.z), f = new THREE.Vector3(); camera.getWorldDirection(f);
    $('arrow').style.transform = `rotate(${(-(ang - Math.atan2(f.x, f.z)) - Math.PI / 2)}rad)`;
  }
  setText($('status'), together() ? '' : online() ? `${peerName} is still boarding` : remote.at > 0 ? `${peerName} lost connection, coming right back` : '');
}

// ---------- name tags and emotes ----------
const tags = {}; for (const w of ['body', 'mariam']) { const t = document.createElement('div'); t.className = 'tag'; t.textContent = NAMES[w]; $('tags').append(t); tags[w] = t; }
const v3 = new THREE.Vector3();
function project(w, up) { v3.setFromMatrixPosition(chars[w].root.matrixWorld); v3.y += up; v3.project(camera); return v3.z < 1 ? [(v3.x + 1) / 2 * innerWidth, (1 - v3.y) / 2 * innerHeight] : null; }
const EMO = { heart: '🤍', wave: '👋', alabo2a: 'alabo2a' }; let emSeq = 0, emKind = null;
function floatUp(w, text, i = 0, spread = 0) {
  const p = project(w, 1.9); if (!p) return;
  const s = document.createElement('span'); s.className = text.length > 3 ? 'float word' : 'float'; s.textContent = text;
  s.style.transform = `translate(${p[0] + (Math.random() - 0.5) * spread}px,${p[1]}px) translate(-50%,-60%)`; s.style.animationDelay = i * 0.14 + 's';
  $('tags').append(s); setTimeout(() => s.remove(), 3200);
}
function showEmote(w, k) {
  if (!EMO[k]) return; chars[w].play(k === 'alabo2a' ? 'heart' : k);
  for (let i = 0; i < (k === 'heart' ? 4 : 1); i++) floatUp(w, EMO[k], i, k === 'heart' ? 70 : 0);
  if (k === 'alabo2a') { const o = w === 'body' ? 'mariam' : 'body'; setTimeout(() => { chars[o].play('heart'); floatUp(o, 'shekerbo2a 😌'); chime(); }, 1100); }
}
document.querySelectorAll('[data-em]').forEach((b) => { b.onclick = () => { emSeq++; emKind = b.dataset.em; showEmote(me, emKind); flush(); }; });

// ---------- network ----------
let net = null, lastSend = 0, lastKey = '';
const r2 = (n) => Math.round(n * 100) / 100;
let worldInput = [0, 0];
const host = () => !together() || me === 'body';
function packet() { return { sh: S, in: entered, rd: ready, x: r2(pos[me].x), z: r2(pos[me].z), r: r2(yaw[me]), v: r2(mine.speed), i: worldInput.map(r2), b: S.st === ST.SAIL && host() ? [r2(boat.x), r2(boat.z), r2(boat.h), r2(boat.v)] : 0, em: [emSeq, emKind || ''], id: ME_ID }; }
const ME_ID = Math.random().toString(36).slice(2);
function flush() { if (net) { lastSend = performance.now(); net.send({ ...packet(), t: lastSend }); } }
function tickNet() {
  const now = performance.now(), p = packet(), k = JSON.stringify(p);
  if (now - lastSend > (k !== lastKey ? 90 : 1500)) { lastKey = k; flush(); }
}
let peerId = null;
function onPacket(p) {
  const back = !together();
  remote.at = performance.now(); remote.in = !!p.in; remote.rd = !!p.rd;
  Object.assign(remote, { x: p.x, z: p.z, r: p.r, v: p.v, i: p.i || [0, 0], b: p.b || null });
  if (p.id !== peerId) { peerId = p.id; remote.em = p.em[0]; flush(); }
  if (p.em[0] !== remote.em) { remote.em = p.em[0]; if (entered) showEmote(other, p.em[1]); }
  if (back && together() && entered) note(`${peerName} is here`);
  merge(p.sh); lobby();
}

// ---------- simulation ----------
const turn = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;
function dirFrom([x, y]) { const s = Math.sin(camYaw), c = Math.cos(camYaw); return [s * y - c * x, c * y + s * x]; }

function simulate(dt) {
  const ax = axes(), d = dirFrom(ax); worldInput = entered ? d : [0, 0];
  if (!entered) return idleLobby();
  if (S.st === ST.SAIL) return sail(dt, d);
  if (control) {
    const l = Math.hypot(...d), sp = 3.1 * l, moved = l > 0 && moveOnLand(pos[me], d[0] * sp * dt, d[1] * sp * dt);
    mine.speed = moved ? sp : 0;
    if (l > 0) { yaw[me] = turn(yaw[me], Math.atan2(d[0], d[1]), 1 - Math.exp(-10 * dt)); if (lookId === null) camYaw -= ax[0] * 1.15 * dt; }
    if (together()) {
      const q = pos[other], dx = remote.x - q.x, dz = remote.z - q.z, far = Math.hypot(dx, dz), k = far > 8 ? 1 : 1 - Math.exp(-9 * dt);
      q.x += dx * k; q.z += dz * k; yaw[other] = turn(yaw[other], remote.r, 1 - Math.exp(-10 * dt)); theirs.speed = THREE.MathUtils.damp(theirs.speed, remote.v, 10, dt);
    } else follow(dt);
  } else { mine.speed = theirs.speed = 0; }
}
// When the other person is offline, their character walks along by itself.
function follow(dt) {
  const p = pos[me], q = pos[other], s = Math.sin(yaw[me]), c = Math.cos(yaw[me]), side = girl ? 1 : -1;
  let tx = p.x - c * 0.78 * side, tz = p.z + s * 0.78 * side; if (!walkable(tx, tz)) { tx = p.x - s * 0.95; tz = p.z - c * 0.95; }
  const dx = tx - q.x, dz = tz - q.z, far = Math.hypot(dx, dz);
  if (far > 9) { q.x = p.x; q.z = p.z; return; }
  if (far > 0.12) { const sp = Math.min(4.4, far * 4.5), st = Math.min(far, sp * dt); if (!moveOnLand(q, dx / far * st, dz / far * st) && far > 3) { q.x = tx; q.z = tz; } theirs.speed = THREE.MathUtils.damp(theirs.speed, sp, 8, dt); yaw[other] = turn(yaw[other], far > 0.5 ? Math.atan2(dx, dz) : yaw[me], 1 - Math.exp(-8 * dt)); }
  else { theirs.speed = THREE.MathUtils.damp(theirs.speed, 0, 12, dt); yaw[other] = turn(yaw[other], mine.speed > 0.2 ? yaw[me] : Math.atan2(p.x - q.x, p.z - q.z), 1 - Math.exp(-4 * dt)); }
}
function sail(dt, d) {
  if (host()) {
    let x = d[0], z = d[1]; // Body drives; on her own, Mariam can still steer
    const l = Math.min(1, Math.hypot(x, z)); if (S.h === 31) { x = z = 0; }
    if (l > 0.1 && (x || z)) boat.h = turn(boat.h, Math.atan2(x, z), 1 - Math.exp(-1.5 * dt));
    boat.v = THREE.MathUtils.damp(boat.v, S.h === 31 ? 0 : l * 7, 0.9, dt); boat.x += Math.sin(boat.h) * boat.v * dt; boat.z += Math.cos(boat.h) * boat.v * dt; clampBoat(boat);
  } else if (remote.b) {
    const [x, z, h, v] = remote.b, k = 1 - Math.exp(-6 * dt); boat.x += (x - boat.x) * k; boat.z += (z - boat.z) * k; boat.h = turn(boat.h, h, k); boat.v = v;
  }
  if (lookId === null) camYaw = turn(camYaw, boat.h, 1 - Math.exp(-0.9 * dt));
  mine.speed = theirs.speed = 0;
}
function idleLobby() { place(other, 0, 299, Math.PI); place(me, 1, 299, Math.PI); mine.speed = theirs.speed = 0; mine.root.visible = false; }

function pose(t) {
  const sea = S.st === ST.SAIL && entered && chars.body.sitting, seated = S.st === ST.CAFE && chars.body.sitting;
  if (sea) { world.boat.position.set(boat.x, -0.65 + Math.sin(t * 1.4) * 0.05, boat.z); world.boat.rotation.set(-boat.v * 0.008 + Math.sin(t * 1.1) * 0.015, boat.h, Math.sin(t * 0.9) * 0.025); world.boat.updateMatrixWorld(); }
  for (const w of ['body', 'mariam']) {
    const r = chars[w].root;
    if (sea) { v3.set(w === 'body' ? -0.36 : 0.36, -0.36, -0.42).applyMatrix4(world.boat.matrixWorld); r.position.copy(v3); r.rotation.set(world.boat.rotation.x, boat.h, world.boat.rotation.z); }
    else { r.position.copy(pos[w]); r.position.y = seated ? (w === 'body' ? -0.42 : -0.36) : 0; r.rotation.set(0, yaw[w], 0); }
  }
  // Hold hands whenever they are side by side.
  const dx = pos.mariam.x - pos.body.x, dz = pos.mariam.z - pos.body.z, dist = Math.hypot(dx, dz);
  const along = Math.cos(yaw.body - yaw.mariam) > 0.75, side = Math.cos(yaw.body) * dx - Math.sin(yaw.body) * dz;
  const hold = HOLD_HANDS && entered && !sea && !seated && dist > 0.35 && dist < 1.25 && along && Math.abs(side) > dist * 0.7;
  chars.body.hand = hold ? Math.sign(side) : 0; chars.mariam.hand = hold ? -Math.sign(side) : 0;
}

const camPos = new THREE.Vector3(), camAim = new THREE.Vector3(), wantP = new THREE.Vector3(), wantA = new THREE.Vector3();
function moveCamera(dt, t) {
  const tall = camera.aspect < 0.8, st = S.st; let rate = 7;
  if (!entered) { wantP.set(Math.sin(t * 0.16) * 0.8, 1.55, tall ? 294.9 : 295.4); wantA.set(0, tall ? 0.72 : 1.1, 299); }
  else if (st === ST.TICKET) { wantP.set(5 + Math.sin(t * 0.2) * 0.15, 1.75, tall ? 305.4 : 304.9); wantA.set(5, tall ? 0.6 : 0.95, 301.5); }
  else if (st === ST.GELATO) { wantP.set(-14 + Math.sin(t * 0.2) * 0.15, 1.85, tall ? 13.5 : 13.1); wantA.set(-14, tall ? 1.0 : 1.2, 10.5); }
  else if (st === ST.FLOWERS) { wantP.set(14 + Math.sin(t * 0.2) * 0.15, 1.95, tall ? 13.7 : 13.2); wantA.set(14, tall ? 1.0 : 1.15, 10.4); }
  else if (st === ST.CAFE) { wantP.set(Math.sin(t * 0.15) * 0.4, 1.65, tall ? 13.3 : 12.6); wantA.set(0, tall ? 0.72 : 0.9, 9.6); }
  else if (st >= ST.MOON && !roaming) { wantP.set(-29.3, 1.6, tall ? -19.9 : -20.6); wantA.set(-29.3, 2.55, -29); rate = 1.2; }
  else {
    const sea = st === ST.SAIL, d = sea ? 6.6 : tall ? 4.5 : 3.8, base = sea ? world.boat.position : pos[me], s = Math.sin(camYaw), c = Math.cos(camYaw), up = sea ? 1.1 : 1.3;
    wantA.set(base.x + s * 0.8, up + 0.05, base.z + c * 0.8);
    wantP.set(base.x - s * d * Math.cos(camPitch), up + 0.25 + Math.sin(camPitch) * d + (sea ? 0.8 : 0), base.z - c * d * Math.cos(camPitch));
    if (st === ST.AIRPORT) { wantP.x = THREE.MathUtils.clamp(wantP.x, -10.5, 10.5); wantP.z = THREE.MathUtils.clamp(wantP.z, 290.5, 311.4); } else if (!sea) wantP.z = Math.min(wantP.z, 15.3);
    if (stageT < 3.2 && st === ST.TO_GELATO) rate = 1.6;
  }
  if (snapCam) { snapCam = false; if (entered && st === ST.TO_GELATO) { camPos.set(-34, 9, -14); camAim.set(-18, 3, 14); } else { camPos.copy(wantP); camAim.copy(wantA); } }
  const k = 1 - Math.exp(-rate * dt); camPos.lerp(wantP, k); camAim.lerp(wantA, k); camera.position.copy(camPos); camera.lookAt(camAim);
}

// ---------- invitation ----------
$('invFrom').textContent = girl ? 'An invitation from Body Bou' : 'Her invitation is ready';
$('invTitle').textContent = girl ? INVITE.title : 'Ready for your date?';
$('invBody').textContent = girl ? INVITE.body : 'You meet at the airport as soon as Roumi Rou says ah.';
$('yes').textContent = girl ? 'ah' : "I'm ready"; $('no').hidden = !girl;
$('passNames').textContent = 'Roumi Rou & Body Bou';
$('waitTitle').textContent = `Waiting for ${peerName}`;
$('waitBody').textContent = `${peerName} is on the way to the airport.`;
$('solo').textContent = "Go now, they'll catch up";
let nos = 0; $('no').onclick = () => { nos++; $('no').style.transform = nos > 3 ? 'scale(0)' : `translate(${nos % 2 ? 26 : -8}px,${nos % 2 ? -64 : 22}px) scale(${1 - nos * 0.15})`; $('invBody').textContent = ['8alat hehhh 😂', 'There is gelato, though.', 'And a boat. And the moon.', 'So it\'s ah. 😌'][Math.min(nos, 4) - 1]; };
$('yes').onclick = () => { startAudio(); ready = true; $('invite').hidden = true; $('wait').hidden = false; flush(); lobby(); };
$('board').onclick = () => { S.t[me] = 1; $('board').disabled = true; $('board').textContent = `Waiting for ${peerName}`; flush(); };
$('solo').onclick = () => begin();
$('mute').onclick = () => { startAudio(); $('mute').classList.toggle('off', toggleMute()); };
function lobby() { if (ready && !entered && (S.st > 0 || (online() && remote.rd))) begin(); }
async function begin() {
  if (entered) return; if (S.st === 0) S.st = ST.AIRPORT;
  entered = true; mine.root.visible = true; $('hud').hidden = false;
  if (S.st > ST.TICKET) flight(() => applyStage(true), sceneToken, false); else applyStage(true); // joining late still gets the flight
  flush(); setTimeout(() => { $('hint').style.opacity = 0; }, 14000);
}
async function flight(land, token, welcome = true) {
  $('intro').hidden = true; $('flight').hidden = false;
  document.querySelector('.land').getAnimations().forEach((a) => { a.cancel(); a.play(); });
  let skip; const skipped = new Promise((r) => { skip = r; }); $('skip').onclick = skip;
  $('flightText').textContent = 'Cairo to Verona';
  const t1 = setTimeout(() => { $('flightText').textContent = "Look down, that's Lake Garda"; }, 3600);
  await Promise.race([sleep(7600), skipped]); clearTimeout(t1);
  if (token === sceneToken) { land(); snapCam = true; stageT = 0; }
  $('flight').hidden = true; flush();
  if (welcome) setTimeout(() => { if (S.st === ST.TO_GELATO) letter('arrival', "Let's go"); }, 4200);
}

// ---------- main loop ----------
let last = performance.now(), time = 0, waveT = 1;
const focus = new THREE.Vector3();
function step(dt) {
  time += dt; stageT += dt; simulate(dt); pose(time);
  if (!entered && (waveT -= dt) < 0) { waveT = 4.5; theirs.play('wave'); }
  for (const c of [mine, theirs, vendor, agent]) c.update(dt);
  if (entered) { story(); updateHud(); } else marker.visible = false;
  markHeart.rotation.y = Math.atan2(camPos.x - marker.position.x, camPos.z - marker.position.z) + Math.sin(time * 1.6) * 0.6; markHeart.position.y = 2.7 + Math.sin(time * 2.4) * 0.14; ring.scale.setScalar(1 + Math.sin(time * 2.4) * 0.08);
  lakeHearts.forEach((h, i) => { h.rotation.y = Math.atan2(camPos.x - h.position.x, camPos.z - h.position.z) + Math.sin(time * 1.2 + i) * 0.6; h.position.y = 1.5 + Math.sin(time * 1.6 + i) * 0.25; });
  if (fire.visible) { if ((nextBurst -= dt) < 0 && stageT > 1.5) { nextBurst = 0.7 + Math.random() * 1.1; burst(); } updateFire(dt); }
  world.moon(entered && S.st >= ST.MOON ? (S.st === ST.MOON ? -0.09 + 0.36 * THREE.MathUtils.smootherstep(stageT, 2.5, 20) : 0.27) : -1);
  // Night falls with every step toward the lighthouse.
  if (entered && S.st === ST.TO_PIER && control) world.setTime(THREE.MathUtils.mapLinear(THREE.MathUtils.clamp(Math.hypot(pos[me].x - SPOTS.pier[0], pos[me].z - SPOTS.pier[1]), 3, 43), 43, 3, 2.1, 2.9));
  focus.copy(S.st === ST.SAIL && entered ? world.boat.position : pos[me]); world.update(dt, time, focus); moveCamera(dt, time);
}
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now; step(dt); renderer.render(scene, camera);
  for (const w of ['body', 'mariam']) { const p = entered && S.st < ST.MOON ? project(w, chars[w].sitting ? 2.15 : 1.98) : null; tags[w].style.display = p ? '' : 'none'; if (p) tags[w].style.transform = `translate(${p[0]}px,${p[1]}px) translate(-50%,-100%)`; }
  tickNet(); requestAnimationFrame(frame);
}
setInterval(() => { if (document.hidden) tickNet(); }, 1000);
addEventListener('visibilitychange', () => { last = performance.now(); });

window.__ready = true;
window.__date = { songState, get S() { return S; }, pos, boat, remote, advance, together, renderer, step };
requestAnimationFrame(frame);
connect(me, onPacket).then((n) => { net = n; flush(); }).catch((e) => { console.error(e); $('waitBody').textContent = 'The live connection is down right now. You can still start on your own.'; });
