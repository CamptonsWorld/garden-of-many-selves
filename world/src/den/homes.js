// The homes a den can have. Each is open at the front, like a doll's house, so everything inside can be seen and moved.
// A home gives: its shell, its roof (which can be lifted off while decorating), its floor, where the floor is, and
// where its walls stand. Four colours: a outside, b roof, c inside, f floor.
import { Build, clamp, dark, ease, fbm, mix, pale, rng, sheet, TAU, THREE, V } from './build.js';
import { lerp } from '../places/kit.js';

export const FLOORS = [['boards', 'Boards'], ['stone', 'Stone'], ['moss', 'Moss'], ['tiles', 'Tiles'], ['petals', 'Petals']];
export const HIGH = 0.09; // how high the floor lies
export const HOMES = [], HOME = {};
const home = (id, name, price, o, make) => { const h = { id, name, price, a: '#8a6a4c', b: '#8fae4a', c: '#e8d9b8', f: '#c9a876', floor: 'boards', ...o, make }; HOMES.push(h); HOME[id] = h; };

/** A round wall open at the front. `r(y, a)` its radius, `open(y)` half the width of the way in (radians), thick walls. */
function shell(b, key, inKey, { r, high, open, thick = 0.16, inTo = high, nu = 72, nv = 34, moss, uv = 5, vary = 0.18 }, c, inside) {
  const at = (k, y, a, q) => { const R = Math.max(0.01, r(y, a) - k); return q.set(Math.sin(a) * R, y, Math.cos(a) * R); };
  const ang = (u, y) => { const o = open(y); return lerp(o, TAU - o, u); };
  b.add(key, sheet(nu, nv, (u, v, q) => at(0, (1 - v) * high, ang(u, (1 - v) * high), q), (u, v) => [u * uv * 2, v * uv]), c, null, null, 1, { moss, vary });
  b.add(inKey, sheet(nu, nv, (u, v, q) => at(thick, (1 - v) * inTo, ang(u, (1 - v) * inTo), q), (u, v) => [u * uv * 2, v * uv]), inside, null, null, 1, { foot: false, vary: 0.1 });
  // the thickness of the wall, where the way in is cut
  for (const s of [0, 1]) b.add(key, sheet(3, nv, (u, v, q) => at(u * thick, (1 - v) * inTo, ang(s, (1 - v) * inTo), q), (u, v) => [u * 0.3, v * uv]), pale(c, 0.12), null, null, 1, { foot: false });
}
/** An arched way in: `wide` radians at the foot, up to height `top`. */
const arch = (wide, top) => (y) => (y >= top ? 0.0001 : wide * Math.sqrt(1 - (y / top) ** 2.6));
const inRound = (R, z = 0) => (x, y) => Math.hypot(x, y - z) < R;
const roundWall = (R, wide, t = 0.3) => (x, z) => { const d = Math.hypot(x, z); return Math.abs(d - R) < t && Math.abs(Math.atan2(x, z)) > wide; };
const window = (b, a, y, R, s, c, rim) => { const at = (k) => [Math.sin(a) * (R + k), y, Math.cos(a) * (R + k)]; b.add('glow', new THREE.CircleGeometry(s, 24), c, at(0.03), [0, a, 0]); b.add('wood', new THREE.TorusGeometry(s, 0.035, 8, 30), rim, at(0.04), [0, a, 0]); for (const t of [0, Math.PI / 2]) b.add('wood', new THREE.CylinderGeometry(0.014, 0.014, s * 2, 6), rim, at(0.045), new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), a).multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), t))).toArray().slice(0, 3)); };
const lampIn = (b, y, c = '#ffb870') => { b.rod('metal', 0.006, 0.4, '#5a4a3a', [0, y, 0]); b.ball('glow', 0.12, '#ffdf9a', [0, y - 0.05, 0], [1, 1.15, 1], 12); b.ring('metal', 0.125, 0.008, '#8a7350', [0, y - 0.05, 0], [Math.PI / 2, 0, 0]); b.light([0, y - 0.1, 0.5], c, 3, 6.5, 1.6); };

/** The floor: `kind`, its colour, and the test for what is inside. */
function layFloor(b, kind, c, inside, reach) {
  const y = HIGH - 0.03, step = { boards: 0.24, tiles: 0.36 }[kind];
  if (kind === 'boards') for (let x = -reach; x <= reach; x += step) { let z0 = null; for (let z = -reach; z <= reach + 0.05; z += 0.05) { const on = inside(x, z) && z < reach; if (on && z0 === null) z0 = z; if (!on && z0 !== null) { b.board(step - 0.012, 0.06, z - z0, mix(c, dark(c, 0.5), b.r() * 0.45), [x, y, (z + z0) / 2]); z0 = null; } } }
  if (kind === 'tiles') for (let i = -Math.ceil(reach / step); i <= reach / step; i++) for (let j = -Math.ceil(reach / step); j <= reach / step; j++) { const x = i * step, z = j * step; if (inside(x * 1.02, z * 1.02)) b.add('glaze', new THREE.BoxGeometry(step - 0.012, 0.06, step - 0.012), (i + j) % 2 ? c : '#f6efe0', [x, y, z], null, 1, { foot: false, vary: 0.08 }); }
  const base = kind === 'moss' ? mix(c, '#7f9a3c', 0.75) : kind === 'petals' ? mix(c, '#f7bfd0', 0.6) : dark(c, kind === 'stone' ? 0.5 : 0.6), pts = [];
  // (what shows between: one smooth bed to the wall's foot)
  for (let i = 0; i < 64; i++) { const a = (i / 64) * TAU; let r = reach * 1.5; while (r > 0 && !inside(Math.sin(a) * r, Math.cos(a) * r)) r -= 0.04; pts.push(new THREE.Vector2(Math.sin(a) * r, -Math.cos(a) * r)); }
  b.add(kind === 'stone' || kind === 'boards' ? 'stone' : 'plain', new THREE.ExtrudeGeometry(new THREE.Shape(pts), { depth: kind === 'boards' || kind === 'tiles' ? 0.04 : HIGH, bevelEnabled: false, curveSegments: 1 }).rotateX(-Math.PI / 2), base, [0, 0, 0], null, 1, { foot: false, vary: 0.3 });
  if (kind === 'stone') { const put = []; for (let k = 0; k < 420 && put.length < 70; k++) { const x = b.r.in(-reach, reach), z = b.r.in(-reach, reach), s = b.r.in(0.2, 0.36); if (!inside(x * 1.1, z * 1.1) || put.some((p) => Math.hypot(p[0] - x, p[1] - z) < (p[2] + s) * 0.92)) continue; put.push([x, z, s]); b.add('stone', new THREE.CylinderGeometry(s * 0.95, s, 0.05, 7 + (k % 3)), mix(c, k % 2 ? '#8a8078' : '#efe6d8', b.r() * 0.4), [x, HIGH - 0.005, z], [0, b.r() * 3, 0], [1, 1, b.r.in(0.8, 1)], { foot: false }); } }
  if (kind === 'moss') for (let k = 0; k < 160; k++) { const x = b.r.in(-reach, reach), z = b.r.in(-reach, reach); if (!inside(x * 1.06, z * 1.06)) continue; if (k % 4) b.tuft([x, HIGH - 0.01, z], b.r.in(0.05, 0.1), mix(base, '#cfe07a', b.r() * 0.4), { n: 1, wide: 1.6 }); else b.bloom('daisy', [x, HIGH + 0.03, z], 0.06, '#fffaf0', [0, 1, 0.2]); }
  if (kind === 'petals') for (let k = 0; k < 420; k++) { const x = b.r.in(-reach, reach), z = b.r.in(-reach, reach); if (inside(x * 1.05, z * 1.05)) b.bloom('bloom5', [x, HIGH + 0.012, z], b.r.in(0.06, 0.12), pale(base, b.r() * 0.6), [b.r.in(-0.3, 0.3), 1, b.r.in(-0.3, 0.3)]); }
}

// ---- the homes ----------------------------------------------------------------------------------------------------------
home('root', 'A root den', 0, { a: '#8a6a4c', b: '#8fae4a', c: '#c9a07a', hint: 'A hollow in the foot of a great old tree' }, (p, b, roof) => {
  const rad = (y, a) => {
    const k = clamp(y / 2.9), body = lerp(2.85, 1.05, ease(clamp((y - 1.3) / 2.6))) * lerp(1, 0.8, clamp((y - 4) / 3));
    const roots = 0.75 * Math.exp(-y * 1.5) * Math.max(0, Math.cos(a * 7 + 0.6)) ** 1.5;
    return body + roots + 0.13 * Math.sin(a * 11 + y * 0.9) * (1 - k * 0.5) * 0.7 + 0.35 * (fbm(Math.cos(a) * 2 + 4, y * 0.8, Math.sin(a) * 2) - 0.5);
  };
  const cave = { r: rad, high: 6.6, open: arch(1.02, 2.45), thick: 0.24, inTo: 2.75, nu: 110, nv: 60, moss: 0.3, uv: 3, vary: 0.4 };
  shell(b, 'wood', 'wood', cave, p.a, p.c);
  b.add('wood', new THREE.SphereGeometry(1.95, 28, 10, 0, TAU, 0, Math.PI / 2), dark(p.c, 0.15), [0, 2.35, 0], null, [1, 0.42, 1], { foot: false });
  for (const [a, y, l] of [[1.25, 0.3, 2.3], [2.2, 0.2, 2.6], [3.1, 0.3, 2], [4.0, 0.25, 2.5], [5.0, 0.2, 2.3]]) { const s = Math.sin(a), c = Math.cos(a); b.tube('wood', [[s * 3.0, y + 0.4, c * 3.0], [s * 3.5, y * 0.7, c * 3.5], [s * (3 + l * 0.5), 0, c * (3 + l * 0.5) + 0.2], [s * (2.6 + l), -0.2, c * (2.6 + l)]], [0.34, 0.27, 0.18, 0.06], p.a, { seg: 16, round: 10, bump: 0.2, moss: 0.4 }); }
  for (let i = 0; i < 7; i++) { const a = i * 0.9 + 0.3, s = Math.sin(a), c = Math.cos(a), y = 5 + (i % 3) * 0.5, l = 2.2 + (i % 2) * 0.7; roof.tube('wood', [[s * 0.5, y, c * 0.5], [s * l * 0.6, y + 0.9, c * l * 0.6], [s * l, y + 1.3, c * l]], [0.32, 0.18, 0.06], p.a, { seg: 12, round: 8, bump: 0.2 }); roof.puff([s * l, y + 1.4, c * l], 1.25, 190, mix(p.b, i % 2 ? '#ffffff' : '#3a5a2a', 0.08), { size: 0.62, squash: 0.72 }); }
  roof.puff([0, 7.9, 0], 1.9, 320, p.b, { size: 0.66, squash: 0.7 });
  roof.puff([0, 6.8, 0], 1.5, 150, dark(p.b, 0.15), { size: 0.6, squash: 0.7 });
  for (const [a, y] of [[-1.35, 1.75], [1.42, 1.6]]) { window(b, a, y, rad(y, a < 0 ? a + TAU : a) - 0.02, 0.24, '#ffd98a', dark(p.a, 0.2)); }
  for (let i = 0; i < 9; i++) { const a = b.r.in(1.2, 5), y = b.r.in(0.4, 2.2), R = rad(y, a); b.add('plain', new THREE.SphereGeometry(0.13, 10, 6, 0, TAU, 0, Math.PI / 2), '#e8a45a', [Math.sin(a) * R, y, Math.cos(a) * R], [0, a, 0], [1.2, 0.4, 0.9]); }
  for (let i = 0; i < 26; i++) { const t = i / 25, a = lerp(-1.02, 1.02, t), y = 2.45 * (1 - Math.abs(a / 1.02) ** 2.6) ** (1 / 2.6), R = rad(y, a < 0 ? a + TAU : a) + 0.02; b.puff([Math.sin(a) * R, y + 0.02, Math.cos(a) * R], 0.15, 9, mix(p.b, '#5d7a34', 0.4), { size: 0.17, key: 'ivy' }); }
  lampIn(b, 2.3);
  return { inside: inRound(2.55), wall: roundWall(2.75, 0.95, 0.42), reach: 2.6, top: 9.5 };
});

home('sky', 'Open sky', 0, { a: '#cfc4b0', b: '#8fae4a', c: '#e8d9b8', f: '#cbbda4', floor: 'stone', hint: 'No walls at all, only a floor in the grass' }, (p, b) => {
  for (let i = 0; i < 26; i++) { const a = (i / 26) * TAU + 0.05, k = 2.92; if (Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) < 0.35) continue; b.rock(i + 5, b.r.in(0.13, 0.2), mix(p.a, '#8a8078', b.r() * 0.4), [Math.sin(a) * k, 0, Math.cos(a) * k], 0.35, 0.7); }
  for (let i = 0; i < 18; i++) { const a = b.r.in(0.5, TAU - 0.5), k = b.r.in(3.0, 3.3); b.tuft([Math.sin(a) * k, 0, Math.cos(a) * k], b.r.in(0.18, 0.34), p.b, { n: 2 }); if (i % 2) b.bloom('daisy', [Math.sin(a) * k, 0.2, Math.cos(a) * k], 0.12, '#fffaf0'); }
  return { inside: inRound(2.8), wall: () => false, reach: 2.8, top: 3 };
});

home('tent', 'A moon tent', 50, { a: '#263f7c', b: '#f4c95a', c: '#cbb8ea', f: '#a02c4d', hint: 'Night-blue cloth with a gold moon on top' }, (p, b, roof) => {
  const tall = 4.1, fold = (y, a) => 1 + 0.022 * Math.cos(a * 22) * clamp(1.1 - y / tall), rad = (y, a) => (y < 1 ? 2.75 - 0.06 * y : 2.69 * Math.pow(1 - (y - 1) / (tall - 1), 0.82) + 0.05) * fold(y, a);
  const open = (y) => (y > 2.75 ? 0.0001 : 0.78 * Math.pow(1 - y / 2.75, 0.62));
  shell(b, 'cloth', 'cloth', { r: rad, high: 1.02, open, thick: 0.05, nu: 120, nv: 8 }, p.a, p.c);
  const up = { r: (y, a) => rad(y + 1, a), high: tall - 1.02, open: (y) => open(y + 1), thick: 0.05, nu: 120, nv: 30 }, k = new Build(p.a, p.b, 4);
  shell(k, 'cloth', 'cloth', up, p.a, p.c);
  for (const g of k.parts.get('cloth')) { g.translate(0, 1, 0); (roof.parts.get('cloth') ?? roof.parts.set('cloth', []).get('cloth')).push(g); }
  for (let i = 0; i < 40; i++) { const a = lerp(0.62, TAU - 0.62, i / 39), R = rad(1, a) + 0.03; roof.add('cloth', new THREE.CircleGeometry(0.21, 14, Math.PI, Math.PI), i % 2 ? p.b : pale(p.b, 0.5), [Math.sin(a) * R, 1.04, Math.cos(a) * R], [0, a, 0], 1, { foot: false }); }
  for (const s of [-1, 1]) for (let i = 0; i < 2; i++) { const pts = Array.from({ length: 10 }, (_, j) => { const y = (j / 9) * 2.7, a = s * open(y), R = rad(y, 0) + 0.03; return [Math.sin(a) * R, y, Math.cos(a) * R]; }); b.tube('cloth', pts, [0.055, 0.03], i ? p.b : p.b, { seg: 24, round: 7 }); }
  for (let i = 0; i < 44; i++) { const a = b.r.in(0.9, TAU - 0.9), y = b.r.in(1.25, 3.3), R = rad(y, a) + 0.03; roof.star('metal', b.r.in(0.05, 0.11), p.b, [Math.sin(a) * R, y, Math.cos(a) * R], [0, a, 0], 0.01); }
  roof.rod('metal', 0.03, 0.55, p.b, [0, tall - 0.1, 0]); const m = new THREE.Shape(); m.absarc(0, 0, 0.3, 0.6, 5.2, false); m.absarc(0.12, 0.03, 0.24, 5.0, 0.9, true); roof.add('glow', new THREE.ExtrudeGeometry(m, { depth: 0.05, bevelEnabled: false }), mix(p.b, '#ffffff', 0.35), [0, tall + 0.66, 0], [0, 0, 0.5]);
  for (const a of [0.95, 2.1, 3.3, 4.4, 5.3]) { const s = Math.sin(a), c = Math.cos(a); b.tube('cloth', [[s * 2.7, 1, c * 2.7], [s * 3.6, 0, c * 3.6]], 0.012, '#e8dcc0', { seg: 2, round: 5 }); b.rod('wood', 0.03, 0.24, '#8a6a4c', [s * 3.6, -0.05, c * 3.6], [c * 0.3, 0, -s * 0.3]); }
  lampIn(b, 2.7, '#ffc88a');
  return { inside: inRound(2.62), wall: roundWall(2.68, 0.72, 0.22), reach: 2.65, top: 5 };
});

home('mushroom', 'A toadstool house', 60, { a: '#f6ead2', b: '#d8503f', c: '#f3dcc0', hint: 'A fat stem to live in and a spotted cap' }, (p, b, roof) => {
  const rad = (y, a) => 2.55 - 0.34 * Math.sin((clamp(y / 2.7)) * Math.PI * 0.95) + 0.08 * (fbm(Math.cos(a) * 2, y, Math.sin(a) * 2) - 0.5);
  shell(b, 'plain', 'plain', { r: rad, high: 2.7, open: arch(0.95, 2.3), thick: 0.2, nu: 90, nv: 30 }, p.a, p.c);
  roof.lathe('cloth', [[0.4, 2.62], [2.3, 2.56], [3.9, 2.3], [4.08, 2.42], [3.85, 2.95], [2.9, 3.9], [1.5, 4.55], [0, 4.75]], p.b, null, null, 1, 64, 6);
  for (let i = 0; i < 60; i++) { const a = (i / 60) * TAU; roof.tube('plain', [[Math.sin(a) * 2.4, 2.53, Math.cos(a) * 2.4], [Math.sin(a) * 3.8, 2.33, Math.cos(a) * 3.8]], 0.022, pale(p.a, 0.3), { seg: 2, round: 4 }); }
  for (let i = 0; i < 24; i++) { const a = i * 2.4, k = 0.5 + 3.0 * Math.sqrt((i + 0.3) / 24), y = 4.74 - k * k * 0.082 - (k > 2.9 ? (k - 2.9) * 0.75 : 0), s = b.r.in(0.16, 0.36); roof.add('plain', new THREE.SphereGeometry(s, 16, 8, 0, TAU, 0, Math.PI / 2), '#fff8ea', [Math.sin(a) * k, y - 0.06, Math.cos(a) * k], [Math.cos(a) * k * 0.23, 0, -Math.sin(a) * k * 0.23], [1, 0.34, 1], { foot: false, vary: 0.06 }); }
  for (const a of [-1.4, 1.4]) window(b, a, 1.45, rad(1.45, a), 0.3, '#ffd98a', '#a9764a');
  roof.lathe('stone', [[0.2, 0], [0.2, 0.75], [0.26, 0.8], [0.26, 0.9], [0.14, 0.9]], '#b9ae9e', [1.7, 3.95, -0.6], null, 1, 12, 0);
  for (let i = 0; i < 16; i++) { const a = b.r.in(1.05, TAU - 1.05); b.tuft([Math.sin(a) * 2.75, 0, Math.cos(a) * 2.75], b.r.in(0.2, 0.4), '#7f9a3e', { n: 2 }); }
  lampIn(b, 2.25);
  return { inside: inRound(2.36), wall: roundWall(2.5, 0.88, 0.3), reach: 2.4, top: 5.2 };
});

home('acorn', 'An acorn house', 70, { a: '#b9854e', b: '#7a5a34', c: '#ecd6ac', hint: 'Round and warm, with a scaly cap' }, (p, b, roof) => {
  const rad = (y) => 2.75 * Math.sqrt(Math.max(0.05, 1 - ((y - 1.55) / 2.6) ** 2)) * (y < 0.4 ? 0.94 + 0.15 * y : 1);
  shell(b, 'wood', 'plain', { r: rad, high: 3.0, open: arch(0.98, 2.55), thick: 0.18, nu: 80, nv: 36, uv: 2, vary: 0.24 }, p.a, p.c);
  const cap = (t) => { const a = t * Math.PI * 0.5; return [3.05 * Math.cos(a), 2.75 + 1.7 * Math.sin(a)]; };
  roof.lathe('wood', [[2.5, 2.72], [3.02, 2.66], ...[0.05, 0.25, 0.45, 0.65, 0.85, 1].map(cap)], dark(p.b, 0.3), null, null, 1, 44, 3);
  const g = new THREE.SphereGeometry(0.2, 8, 5);
  for (let j = 0; j < 13; j++) { const [R, y] = cap(j / 13), n = Math.max(4, Math.round((R * TAU) / 0.34)); for (let i = 0; i < n; i++) { const a = ((i + (j % 2) / 2) / n) * TAU; roof.add('wood', g, mix(p.b, '#d8b070', 0.1 + 0.3 * roof.r()), [Math.sin(a) * R, y, Math.cos(a) * R], [0, a, 0], [0.95, 0.72, 0.5], { foot: false }); } }
  roof.tube('wood', [[0, 4.35, 0], [0.05, 4.85, 0], [0.3, 5.2, 0.1]], [0.16, 0.1], p.b, { seg: 10, bump: 0.2 });
  roof.puff([0.55, 5.2, 0.1], 0.5, 34, '#8fae4a', { size: 0.42 });
  for (const a of [-1.45, 1.45]) window(b, a, 1.6, rad(1.6), 0.3, '#ffd98a', dark(p.b, 0.1));
  lampIn(b, 2.45);
  return { inside: inRound(2.32), wall: roundWall(2.5, 0.92, 0.34), reach: 2.4, top: 5.4 };
});

const LONG = { w: 5.6, d: 4.3 };
const inBox = (w, d) => (x, z) => Math.abs(x) < w / 2 && Math.abs(z) < d / 2;
const boxWall = (w, d, t = 0.22) => (x, z) => (Math.abs(Math.abs(x) - w / 2) < t && Math.abs(z) < d / 2 + t) || (Math.abs(z + d / 2) < t && Math.abs(x) < w / 2 + t);
home('cottage', 'A stone cottage', 100, { a: '#c4b8a4', b: '#d2b56e', c: '#f4ead4', hint: 'Thick walls, a thatched roof and a chimney' }, (p, b, roof) => {
  const { w, d } = LONG, h = 2.35, r = rng(9), T = 0.3;
  // the walls, laid stone by stone outside and smooth inside
  const lay = (len, high, at) => { for (let y = 0, k = 0; y < high; k++) { const sh = r.in(0.2, 0.3); for (let x = -len / 2 + (k % 2) * 0.12; x < len / 2 - 0.05;) { const sw = Math.min(r.in(0.28, 0.6), len / 2 - x); at(x + sw / 2, y + sh / 2, sw - 0.02, Math.min(sh, high - y) - 0.02); x += sw; } y += sh; } };
  const stone = (pos, rot, sw, sh) => b.add('stone', new THREE.BoxGeometry(1, 1, 1, 3, 2, 2), mix(p.a, r() < 0.5 ? '#8d8378' : '#efe4d0', r() * 0.42), pos, rot, [sw, sh, T * r.in(0.55, 0.72)], { moss: r() < 0.12 ? 0.35 : 0 });
  lay(w, h, (x, y, sw, sh) => stone([x, y, -d / 2 - 0.08], null, sw, sh));
  for (const s of [-1, 1]) lay(d, h, (z, y, sw, sh) => { if (Math.abs(z) < 0.5 && y > 0.85 && y < 1.85) return; stone([s * (w / 2 + 0.08), y, z], [0, Math.PI / 2, 0], sw, sh); });
  b.board(w, h, 0.06, p.c, [0, h / 2, -d / 2 + 0.06], null, 'plain');
  for (const s of [-1, 1]) {
    for (const [ww, hh, y, z] of [[d / 2 - 0.5, h, h / 2, -d / 4 - 0.25], [d / 2 - 0.5, h, h / 2, d / 4 + 0.25], [1.02, 0.85, 0.42, 0], [1.02, h - 1.85, (h + 1.85) / 2, 0]]) b.board(0.06, hh, ww, p.c, [s * (w / 2 - 0.06), y, z], null, 'plain');
    b.add('glass', new THREE.PlaneGeometry(1, 1), '#ffeab8', [s * w / 2, 1.35, 0], [0, Math.PI / 2, 0]); b.board(0.12, 0.06, 1.16, '#8a6a4c', [s * w / 2, 0.86, 0]); b.board(0.12, 0.06, 1.16, '#8a6a4c', [s * w / 2, 1.86, 0]); for (const z of [-0.52, 0, 0.52]) b.board(0.08, 1, 0.045, '#8a6a4c', [s * w / 2, 1.35, z]);
    b.soft(0.24, 0.2, 1.1, '#8a6a4c', [s * (w / 2 + 0.3), 0.62, 0], null, 'wood'); b.puff([s * (w / 2 + 0.3), 0.92, 0], 0.4, 40, '#7f9a3e', { size: 0.18, squash: 0.35 }); for (let i = 0; i < 16; i++) b.bloom('full', [s * (w / 2 + 0.3 + b.r.in(-0.1, 0.14)), b.r.in(0.92, 1.1), b.r.in(-0.5, 0.5)], 0.13, i % 3 ? '#e2574a' : '#fffaf0', [s, 0.4, 0]);
    b.board(0.22, h + 0.1, 0.22, '#7a5a3c', [s * (w / 2 - 0.02), h / 2, d / 2 - 0.02]);
  }
  b.board(w + 0.3, 0.24, 0.24, '#7a5a3c', [0, h + 0.02, d / 2 - 0.02]);
  // the roof: two thick falls of thatch, combed down, and the gables under them
  const up = 2.0, over = 0.55, ww = w / 2 + over;
  const fall = (s, k) => sheet(26, 22, (u, v, q) => { const x = v * ww, y = h + up * (1 - Math.pow(x / ww, 1.18)) - 0.12 + k, z = lerp(-d / 2 - 0.5, d / 2 + 0.5, u); q.set(s * x, y - 0.05 * Math.cos((u - 0.5) * Math.PI) + 0.05 * (fbm(u * 9, v * 4) - 0.5), z); }, (u, v) => [u * 3, v * 1.5]);
  for (const s of [-1, 1]) { roof.add('thatch', fall(s, 0.24), p.b, null, null, 1, { foot: false, vary: 0.3 }); roof.add('thatch', fall(s, 0), dark(p.b, 0.35), null, null, 1, { foot: false }); }
  for (const e of [-1, 1]) { const z = e * (d / 2 + 0.5); for (const s of [-1, 1]) roof.tube('thatch', Array.from({ length: 9 }, (_, i) => { const x = (i / 8) * ww; return [s * x, h + up * (1 - Math.pow(x / ww, 1.18)) - 0.01, z]; }), 0.15, dark(p.b, 0.08), { seg: 20, round: 8 }); }
  for (const s of [-1, 1]) roof.tube('thatch', [[s * ww, h - 0.02, -d / 2 - 0.5], [s * ww, h - 0.02, d / 2 + 0.5]], 0.14, dark(p.b, 0.1), { seg: 8, round: 8 });
  roof.tube('thatch', [[0, h + up + 0.16, -d / 2 - 0.6], [0, h + up + 0.1, 0], [0, h + up + 0.16, d / 2 + 0.6]], 0.2, dark(p.b, 0.12), { seg: 14, round: 9 });
  const gable = Array.from({ length: 17 }, (_, i) => { const x = -w / 2 + (i / 16) * w; return [x, up * (1 - Math.pow(Math.abs(x) / ww, 1.18)) - 0.1]; }); roof.cut('plain', [[-w / 2, 0], ...gable, [w / 2, 0]], 0.12, p.c, [0, h, -d / 2 - 0.02]);
  for (let y = 0; y < 3.1; y += 0.26) for (const [x, z] of [[-0.2, -0.16], [0.2, -0.16], [-0.2, 0.16], [0.2, 0.16]]) roof.add('stone', new THREE.BoxGeometry(0.39, 0.25, 0.31, 2, 2, 2), mix(p.a, '#8d8378', r() * 0.5), [w / 2 - 0.9 + x, 2.1 + y, -1.2 + z], null, 1, { foot: false });
  lampIn(b, 2.55);
  return { inside: inBox(w, d), wall: boxWall(w, d), reach: w / 2, top: 5 };
});

home('shell', 'A seashell hollow', 110, { a: '#f7cfc4', b: '#fbf0e2', c: '#fbe6e0', f: '#e8d9b8', floor: 'tiles', hint: 'A great spiral shell, pearl inside' }, (p, b, roof) => {
  const turn = (y, a) => y * 1.15 + a / TAU, ridge = (y, a) => Math.abs(Math.sin(turn(y, a) * Math.PI)), rad = (y, a) => (2.75 * Math.pow(Math.max(0, 1 - y / 5.6), 0.9) + 0.02) * (0.9 + 0.17 * ridge(y, a) ** 0.6) * (1 + 0.012 * Math.cos(a * 60));
  const g = (Y0, Y1, into) => { const k = new Build(p.a, p.b, 3); shell(k, 'glaze', 'glaze', { r: (y, a) => rad(y + Y0, a), high: Y1 - Y0, open: (y) => arch(1.0, 2.5)(y + Y0), thick: 0.14, nu: 130, nv: 60 }, '#ffffff', p.c); for (const [key, list] of k.parts) for (const q of list) { const c = q.attributes.color, s = q.attributes.position; for (let i = 0; i < s.count; i++) { const y = s.getY(i) + Y0, a = Math.atan2(s.getX(i), s.getZ(i)), t = mix(p.a, p.b, ease(ridge(y, a < 0 ? a + TAU : a))); if (list.indexOf(q) !== 1) c.setXYZ(i, c.getX(i) * t.r, c.getY(i) * t.g, c.getZ(i) * t.b); } q.translate(0, Y0, 0); (into.parts.get(key) ?? into.parts.set(key, []).get(key)).push(q); } };
  g(0, 2.5, b); g(2.5, 5.55, roof);
  for (let i = 0; i < 24; i++) { const a = lerp(-1, 1, i / 23), y = 2.5 * (1 - Math.abs(a) ** 2.6) ** (1 / 2.6), R = rad(y, a < 0 ? a + TAU : a); b.ball('glaze', 0.085, i % 2 ? p.b : p.a, [Math.sin(a) * R, y, Math.cos(a) * R], 1, 8); }
  b.star('plain', 0.3, '#f0a35e', [2.1, 0.16, 2.2], [-1.2, 0, 0.3], 0.06);
  lampIn(b, 2.35, '#ffd0b0');
  return { inside: inRound(2.3), wall: roundWall(2.55, 0.94, 0.3), reach: 2.35, top: 5.6 };
});

home('glass', 'A glass house', 150, { a: '#f6f2e6', b: '#dff0ea', c: '#f6f2e6', f: '#d8c8ae', floor: 'tiles', hint: 'White ribs and clear panes, like an old palm house' }, (p, b, roof) => {
  const { w, d } = LONG, base = 0.62, n = 9;
  const rib = (t) => { const a = t * Math.PI; return [-(w / 2) * Math.cos(a), base + 1.35 + (Math.sin(a) > 0 ? 1.95 * Math.pow(Math.sin(a), 0.8) : 0)]; };
  const arc = Array.from({ length: 17 }, (_, i) => rib(i / 16)), line = [[-w / 2, base], ...arc, [w / 2, base]];
  for (let i = 0; i < n; i++) { const z = lerp(-d / 2, d / 2, i / (n - 1)), thick = i === 0 || i === n - 1 ? 0.055 : 0.032; for (const s of [-1, 1]) b.rod('metal', thick, 1.35, p.a, [s * w / 2, base, z], null, thick, 8); roof.tube('metal', arc.map(([x, y]) => [x, y, z]), thick, p.a, { seg: 40, round: 7 }); }
  for (const t of [0, 0.12, 0.26, 0.4, 0.5, 0.6, 0.74, 0.88, 1]) { const [x, y] = rib(t); roof.tube('metal', [[x, y, -d / 2], [x, y, d / 2]], t === 0.5 ? 0.05 : 0.022, p.a, { seg: 2, round: 6 }); }
  roof.add('glass', sheet(1, 32, (u, v, q) => { const [x, y] = rib(v); q.set(x, y, lerp(-d / 2, d / 2, u)); }), p.b); for (const s of [-1, 1]) b.add('glass', new THREE.PlaneGeometry(d, 1.35), p.b, [s * w / 2, base + 0.675, 0], [0, Math.PI / 2, 0]);
  const back = new THREE.Shape(line.map(([x, y]) => new THREE.Vector2(x, y))); b.add('glass', new THREE.ShapeGeometry(back), p.b, [0, 0, -d / 2]);
  for (let i = 1; i < 8; i++) { const x = -w / 2 + (i / 8) * w, t = Math.acos(clamp(-x / (w / 2), -1, 1)) / Math.PI; b.rod('metal', 0.022, rib(t)[1] - base, p.a, [x, base, -d / 2], null, 0.022, 6); } b.tube('metal', [[-w / 2, base + 1.35, -d / 2], [w / 2, base + 1.35, -d / 2]], 0.026, p.a, { seg: 2, round: 6 });
  const brick = (len, at, rot) => { for (let j = 0; j < 4; j++) for (let x = -len / 2; x < len / 2 - 0.05; x += 0.3) { const sw = Math.min(0.29, len / 2 - x); b.add('stone', new THREE.BoxGeometry(sw, 0.14, 0.2), mix(p.f, j % 2 ? '#a88a6c' : '#efe0c8', b.r() * 0.4), [at[0] + (rot ? 0 : x + sw / 2), 0.08 + j * 0.152, at[1] + (rot ? x + sw / 2 : 0)], [0, rot ? Math.PI / 2 : 0, 0]); } };
  brick(w, [0, -d / 2], 0); brick(d, [-w / 2, 0], 1); brick(d, [w / 2, 0], 1);
  roof.cone('metal', 0.05, 0.4, p.a, [0, base + 3.3, d / 2], null, 8); roof.star('metal', 0.18, '#d8a94e', [0, base + 3.85, d / 2], null, 0.03);
  for (const s of [-1, 1]) for (let i = 0; i < 12; i++) { const z = lerp(-d / 2, d / 2 - 0.2, i / 11); b.puff([s * (w / 2 + 0.22), 0.25, z], 0.24, 9, '#7f9a3e', { size: 0.24 }); }
  lampIn(b, 3.1);
  return { inside: inBox(w - 0.1, d), wall: boxWall(w, d, 0.2), reach: w / 2, top: 4.6 };
});

const cache = new Map();
/** Builds a home in its colours: { shell, roof, floor } as shapes, and { inside, wall, top }. */
export function makeHome(id, { a, b, c, f, floor } = {}) {
  const h = HOME[id] ?? HOME.root, k = [h.id, a, b, c, f, floor].join('|');
  if (cache.has(k)) return cache.get(k);
  const p = { a: a || h.a, b: b || h.b, c: c || h.c, f: f || h.f }, walls = new Build(p.a, p.b, 21), roof = new Build(p.a, p.b, 22), ground = new Build(p.a, p.b, 23);
  const is = h.make(p, walls, roof);
  layFloor(ground, floor || h.floor, p.f, is.inside, is.reach);
  const made = { shell: walls.done(), roof: roof.done(), floor: ground.done(), ...is };
  cache.clear(); cache.set(k, made);   // (one at a time: a home is large)
  return made;
}
