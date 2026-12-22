import * as THREE from 'three';
import { Batch, sign, canvasTex, BOX, CYL, SPH, BLOB } from './world.js';

// A small terminal, far behind the town so neither place can be seen from the other.
// Room: x -11..11, z 290..312, with tall windows on the far side looking at the plane.
export function buildAirport(scene) {
  const shell = new Batch(), b = new Batch(), glow = new Batch();

  const floor = canvasTex(512, 512, (g) => {
    g.fillStyle = '#e9e4da'; g.fillRect(0, 0, 512, 512); g.strokeStyle = '#d5cdbf'; g.lineWidth = 4;
    for (let i = 0; i <= 512; i += 128) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 512); g.moveTo(0, i); g.lineTo(512, i); g.stroke(); }
  });
  floor.wrapS = floor.wrapT = THREE.RepeatWrapping; floor.repeat.set(5, 5);
  const fm = new THREE.Mesh(new THREE.PlaneGeometry(22, 22).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ map: floor })); fm.position.set(0, 0.005, 301); fm.receiveShadow = true; scene.add(fm);

  shell.add(BOX, '#f3eee4', [0, 2.6, 289.9], [0, 0, 0], [22.4, 5.2, 0.2]).add(BOX, '#dfe8f6', [-11.1, 2.6, 301], [0, 0, 0], [0.2, 5.2, 22.4]).add(BOX, '#dfe8f6', [11.1, 2.6, 301], [0, 0, 0], [0.2, 5.2, 22.4]);
  glow.add(BOX, '#c9d3e6', [0, 5.25, 301], [0, 0, 0], [22.4, 0.1, 22.4]);
  shell.add(BOX, '#6495ed', [0, 0.35, 290.05], [0, 0, 0], [22, 0.7, 0.1]);
  for (let x = -11; x <= 11; x += 2.75) shell.add(BOX, '#5b6f9c', [x, 2.6, 312], [0, 0, 0], [0.12, 5.2, 0.16]);
  shell.add(BOX, '#5b6f9c', [0, 0.2, 312], [0, 0, 0], [22, 0.4, 0.2]).add(BOX, '#5b6f9c', [0, 3.9, 312], [0, 0, 0], [22, 0.1, 0.16]);
  for (const x of [-6, 0, 6]) for (const z of [294, 299, 304, 309]) glow.add(BOX, '#fff6dc', [x, 5.18, z], [0, 0, 0], [2.6, 0.05, 0.5]);

  // check-in desk and departures board
  b.add(BOX, '#2f4f9a', [5, 0.52, 303.3], [0, 0, 0], [3.4, 1.04, 0.7]).add(BOX, '#fffdf6', [5, 1.07, 303.3], [0, 0, 0], [3.6, 0.07, 0.85]).add(BOX, '#f7e08a', [5, 0.52, 302.93], [0, 0, 0], [3.4, 0.12, 0.03]);
  b.add(BOX, '#1d2e5e', [3.95, 1.32, 303.35], [0, 0, 0], [0.5, 0.36, 0.05]).add(BOX, '#1d2e5e', [3.95, 1.14, 303.35], [0, 0, 0], [0.06, 0.12, 0.05]);
  for (const x of [3.5, 6.5]) b.add(CYL, '#5b6f9c', [x, 2.7, 304.9], [0, 0, 0], [0.04, 5.2, 0.04]);
  sign('Check-in', 2.4, 0.5, '#2f4f9a', '#fffdf6', 5, 2.62, 304.85, Math.PI, scene);
  const board = canvasTex(1024, 512, (g) => {
    g.fillStyle = '#101b3a'; g.fillRect(0, 0, 1024, 512); g.fillStyle = '#f7e08a'; g.font = '600 62px Jost, sans-serif'; g.fillText('DEPARTURES', 48, 88);
    g.font = '500 44px Jost, sans-serif';
    [['11:40', 'Boarding', 'Gate 2'], ['12:11', 'Roumi Rou & Body Bou', 'Gate 4'], ['12:30', 'On time', 'Gate 7'], ['01:05', 'On time', 'Gate 1']].forEach((r, i) => {
      const y = 180 + i * 88; if (i === 1) { g.fillStyle = '#2f4f9a'; g.fillRect(24, y - 56, 976, 80); }
      g.fillStyle = i === 1 ? '#fffdf6' : '#9fb4dc'; g.fillText(r[0], 48, y); g.fillText(r[1], 240, y); g.fillText(r[2], 826, y);
    });
  });
  const bm = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 1.8), new THREE.MeshBasicMaterial({ map: board })); bm.position.set(5, 3.95, 304.84); bm.rotation.y = Math.PI; scene.add(bm);
  b.add(BOX, '#0b1430', [5, 3.95, 304.92], [0, 0, 0], [3.8, 2, 0.1]);

  // seats, plants, suitcases
  for (const [x, z] of [[-7, 296], [-7, 300.5], [-7, 305]]) {
    for (let i = -1; i <= 1; i++) b.add(BOX, '#6495ed', [x + i * 0.72, 0.45, z], [0, 0, 0], [0.62, 0.08, 0.55]).add(BOX, '#6495ed', [x + i * 0.72, 0.78, z - 0.27], [-0.12, 0, 0], [0.62, 0.55, 0.07]);
    b.add(BOX, '#5b6f9c', [x, 0.36, z], [0, 0, 0], [2.2, 0.06, 0.1]); for (const s of [-0.9, 0.9]) b.add(BOX, '#5b6f9c', [x + s, 0.18, z], [0, 0, 0], [0.06, 0.36, 0.45]);
  }
  for (const [x, z] of [[-10, 291.2], [10, 291.2], [10, 309.5], [-10, 309.5]]) { b.add(CYL, '#fffdf6', [x, 0.3, z], [0, 0, 0], [0.35, 0.6, 0.35]); for (let i = 0; i < 6; i++) b.add(BLOB, i % 2 ? '#5d8048' : '#86a55a', [x + Math.sin(i) * 0.3, 0.95 + i * 0.16, z + Math.cos(i * 2) * 0.3], [i, i, 0], [0.36, 0.36, 0.36]); }
  for (const [x, z, c, h] of [[3.0, 302.7, '#ee5444', 0.62], [2.45, 302.75, '#343b52', 0.72]]) b.add(BOX, c, [x, h / 2 + 0.05, z], [0, 0, 0], [0.42, h, 0.26]).add(BOX, '#c9d3e6', [x, h + 0.2, z], [0, 0, 0], [0.24, 0.03, 0.03]).add(BOX, '#c9d3e6', [x - 0.11, h + 0.1, z], [0, 0, 0], [0.02, 0.2, 0.02]).add(BOX, '#c9d3e6', [x + 0.11, h + 0.1, z], [0, 0, 0], [0.02, 0.2, 0.02]);

  // apron and the plane outside
  shell.add(BOX, '#a9adb5', [0, -0.25, 372], [0, 0, 0], [320, 0.3, 120]).add(BOX, '#8fae72', [0, -0.3, 520], [0, 0, 0], [900, 0.3, 200]);
  for (let i = -6; i <= 6; i++) shell.add(BOX, '#f7e08a', [i * 7, -0.09, 324], [0, 0, 0], [3.5, 0.02, 0.25]);
  const px = -2, py = 3.4, pz = 336;
  b.add(new THREE.CapsuleGeometry(1.9, 24, 10, 24), '#fffdf6', [px, py, pz], [0, 0, Math.PI / 2]);
  b.add(BOX, '#6495ed', [px, py - 0.55, pz - 1.84], [0, 0, 0], [23, 0.22, 0.08]);
  for (let i = -9; i <= 9; i++) b.add(BOX, '#3b4f7c', [px + i * 1.15, py + 0.35, pz - 1.87], [0, 0, 0], [0.42, 0.55, 0.06]);
  b.add(BOX, '#e3e8f1', [px + 1, py - 0.9, pz - 7], [0, 0.42, 0], [3.4, 0.25, 12]).add(BOX, '#e3e8f1', [px + 1, py - 0.9, pz + 7], [0, -0.42, 0], [3.4, 0.25, 12]);
  b.add(BOX, '#2f4f9a', [px + 12.4, py + 3.6, pz], [0, 0, -0.42], [2.6, 5, 0.3]).add(BOX, '#e3e8f1', [px + 12.6, py + 0.9, pz], [0, 0, 0], [2, 0.2, 8]);
  b.add(SPH, '#f7e08a', [px + 12.5, py + 4.2, pz - 0.2], [0, 0, 0], [0.8, 0.8, 0.1]);
  b.add(CYL, '#5b6f9c', [px - 0.6, py - 1.9, pz - 6.2], [0, 0, Math.PI / 2], [0.85, 2.6, 0.85]);
  for (const x of [-9, 3]) b.add(CYL, '#2b2f3a', [px + x, 0.5, pz], [Math.PI / 2, 0, 0], [0.55, 1.6, 0.55]).add(BOX, '#9aa3b5', [px + x, 1.3, pz], [0, 0, 0], [0.2, 1.6, 0.2]);

  const mat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  const s = shell.mesh(mat); s.receiveShadow = true; const f = b.mesh(mat); f.castShadow = f.receiveShadow = true;
  scene.add(s, f, glow.mesh(new THREE.MeshBasicMaterial({ vertexColors: true })));
}
