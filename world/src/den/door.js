// The door to the visitor's den, to stand anywhere in the 3D Garden: an arched door in the foot of a stout old tree, with
// a lamp beside it and a path stone before it. The door is 1.5 m tall and the tree about 3.4 m, its foot at y = 0, facing
// +z. It has no lights of its own (the lamp only looks bright), so a place can light it as it likes; `userData.tick(t)`
// sways the lamp. It opens DEN.
import * as THREE from '../../vendor/three/three.module.js';
import { Build } from './build.js';
import { dress } from './stage.js';

export const DEN = './den.html?walk&via=world';
const arch = (w, h, deep) => { const s = new THREE.Shape(); s.moveTo(-w, 0); s.lineTo(w, 0); s.lineTo(w, h - w); s.absarc(0, h - w, w, 0, Math.PI); return new THREE.ExtrudeGeometry(s, { depth: deep, bevelEnabled: false, curveSegments: 20 }); };
export function makeDenDoor({ colour = '#7a4a86', leaves = '#7f9a3e' } = {}) {
  const b = new Build(colour, '#e8b84e'), BARK = '#8a6a4c', W = 0.46, H = 1.5, Z = 0.7;
  // the trunk, its roots and its crown
  b.lathe('wood', [[0.9, -0.05], [0.84, 0.2], [0.78, 0.6], [0.7, 1.2], [0.6, 1.8], [0.55, 2.2], [0.3, 2.42], [0, 2.46]], BARK, null, null, 1, 40, 5);
  for (const [a, l] of [[0.92, 1.7], [1.7, 1.5], [2.5, 1.6], [3.6, 1.5], [4.5, 1.7], [5.4, 1.6]]) b.tube('wood', [0, 0.35, 0.7, 1].map((t) => [Math.sin(a + t * 0.25) * (0.62 + t * (l - 0.62)), 0.42 * (1 - t) ** 1.6 - 0.05, Math.cos(a + t * 0.25) * (0.62 + t * (l - 0.62))]), [0.27, 0.2, 0.12, 0.04], BARK, { seg: 14, round: 12, bump: 0.2, moss: 0.4 });
  for (const [x, y, z, s] of [[0, 2.72, -0.05, 0.78], [-0.66, 2.44, 0.05, 0.56], [0.68, 2.5, 0, 0.58], [0.12, 2.38, 0.5, 0.46], [-0.2, 2.5, -0.6, 0.6]]) b.puff([x, y, z], s, 64, leaves, { size: 0.34 });
  // the doorway: a deep wooden arch, the door in it, its hinges and its handle
  b.add('wood', arch(W + 0.13, H + 0.13, 0.62), '#6e4c34', [0, 0, Z - 0.35], null, 1, { vary: 0.2, moss: 0.25 });
  b.add('wood', arch(W, H, 0.04), colour, [0, 0.02, Z + 0.26], null, 1, { vary: 0.14, foot: false });
  for (let i = -2; i <= 2; i++) { const x = i * 0.18; b.board(0.01, H - 0.06 - Math.abs(x) * 0.4, 0.008, '#4c2c56', [x, (H - 0.06 - Math.abs(x) * 0.4) / 2 + 0.03, Z + 0.304]); }
  for (const y of [0.34, 1.0]) { b.board(0.56, 0.05, 0.016, '#3f352c', [-0.16, y, Z + 0.31], null, 'metal'); b.star('metal', 0.055, '#3f352c', [0.13, y, Z + 0.31], [0, 0, 0.3], 0.016, 4); }
  b.ball('metal', 0.042, '#f0c24a', [0.32, 0.68, Z + 0.345], 1, 14);
  // a small window with a flower of glass in it
  b.add('glow', new THREE.CircleGeometry(0.13, 26), '#ffd48a', [0, 1.23, Z + 0.306]); b.ring('wood', 0.13, 0.02, '#6e4c34', [0, 1.23, Z + 0.308]);
  for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; b.add('glow', new THREE.CircleGeometry(0.036, 12), i % 2 ? '#f29ac0' : '#b79af2', [Math.cos(a) * 0.066, 1.23 + Math.sin(a) * 0.066, Z + 0.309]); }
  // the lamp on its bracket, the stone before the door, and what grows round it
  b.tube('metal', [[0.62, 1.42, 0.5], [0.74, 1.6, 0.74], [0.78, 1.56, 0.94]], 0.018, '#3a332c', { seg: 10, round: 6 });
  b.move('sway', [0.78, 1.55, 0.94], { r: 0.08, speed: 0.9 }, (k) => { k.lathe('metal', [[0.001, 0], [0.06, -0.05], [0.08, -0.08]], '#3a332c'); k.ball('glow', 0.058, '#ffcf7a', [0, -0.14, 0], 1, 14); k.lathe('metal', [[0.05, -0.2], [0.03, -0.22], [0.001, -0.225]], '#3a332c'); k.light([0, -0.14, 0], '#ffbf6a', 0, 0, 0.6); });
  b.rock(5, 0.44, '#a99f90', [0, -0.02, 1.42], 0.1, 0.2);
  for (let i = 0; i < 13; i++) { const a = 0.12 + (i / 12) * (Math.PI - 0.24); b.puff([Math.cos(a) * (W + 0.12), H - W + Math.sin(a) * (W + 0.14), Z + 0.24], 0.09, 5, i % 3 ? leaves : '#a3b050', { size: 0.15, key: 'ivy' }); }
  for (const [x, z] of [[-0.86, 0.94], [0.95, 0.98], [-1.2, 0.6], [1.3, 0.5]]) { b.tuft([x, 0, z], 0.26, '#7c9a40', { n: 9, wide: 1 }); for (let i = 0; i < 3; i++) b.bloom('daisy', [x + (i - 1) * 0.09, 0.2 + (i % 2) * 0.05, z + 0.05], 0.09, x > 0 ? '#fff4e2' : '#f3c9dd', [0, 0.7, 0.8]); }
  const door = dress(b.done()); door.name = 'den-door';
  return door;
}
