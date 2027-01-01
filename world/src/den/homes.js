// The homes a den can have. Each is open at the front, like a doll's house, so everything inside can be seen and moved.
// A home gives: its shell, its roof (which can be lifted off while decorating), its floor, where the floor is, and
// where its walls stand. Four colours: a outside, b roof, c inside, f floor.
import { Build, clamp, dark, ease, fbm, mix, pale, rng, sheet, TAU, THREE, V } from './build.js';
import { lerp } from '../places/kit.js';

export const FLOORS = [['boards', 'Boards'], ['stone', 'Stone'], ['moss', 'Moss'], ['tiles', 'Tiles'], ['petals', 'Petals'], ['parquet', 'Parquet'], ['carpet', 'Carpet'], ['sand', 'Sand'], ['starlight', 'Starlight'], ['hexes', 'Honeycomb'], ['pebbles', 'Pebbles']];
/** How big the home is: [id, name, coins, how much wider]. Its height grows less than its width. */
export const SIZES = [['cosy', 'Cosy', 0, 1], ['roomy', 'Roomy', 60, 1.28], ['grand', 'Grand', 120, 1.6]];
export const wideOf = (id) => (SIZES.find(([x]) => x === id) ?? SIZES[0])[3], highOf = (id) => 1 + (wideOf(id) - 1) * 0.6;
export const HIGH = 0.09; // how high the floor lies
export const HOMES = [], HOME = {};
const home = (id, name, price, o, make) => { const h = { id, name, price, a: '#8a6a4c', b: '#8fae4a', c: '#e8d9b8', f: '#c9a876', floor: 'boards', ...o, make }; HOMES.push(h); HOME[id] = h; };

/** A round wall open at the front. `r(y, a)` its radius, `open(y)` half the width of the way in (radians), thick walls. */
function shell(b, key, inKey, { r, high, open, thick = 0.16, inTo = high, nu = 72, nv = 34, moss, uv = 5, vary = 0.18, foot = true }, c, inside) {
  const at = (k, y, a, q) => { const R = Math.max(0.01, r(y, a) - k); return q.set(Math.sin(a) * R, y, Math.cos(a) * R); };
  const ang = (u, y) => { const o = open(y); return lerp(o, TAU - o, u); };
  b.add(key, sheet(nu, nv, (u, v, q) => at(0, (1 - v) * high, ang(u, (1 - v) * high), q), (u, v) => [u * uv * 2, v * uv]), c, null, null, 1, { moss, vary, foot });
  const round = TAU * r(high * 0.4, Math.PI), lay = b.paper ? [round / (uv * 2), inTo / uv] : null; if (b.paper) inKey = `plain~${b.paper}`;
  b.add(inKey, sheet(nu, nv, (u, v, q) => at(thick, (1 - v) * inTo, ang(u, (1 - v) * inTo), q), (u, v) => [u * uv * 2, v * uv]), inside, null, null, 1, { foot: false, vary: 0.1, lay });
  // the thickness of the wall, where the way in is cut
  for (const s of [0, 1]) b.add(key, sheet(3, nv, (u, v, q) => at(u * thick, (1 - v) * inTo, ang(s, (1 - v) * inTo), q), (u, v) => [u * 0.3, v * uv]), pale(c, 0.12), null, null, 1, { foot: false });
}
/** An arched way in: `wide` radians at the foot, up to height `top`. */
const arch = (wide, top) => (y) => (y >= top ? 0.0001 : wide * Math.sqrt(1 - (y / top) ** 2.6));
const inRound = (R, z = 0) => (x, y) => Math.hypot(x, y - z) < R;
const roundWall = (R, wide, t = 0.3) => (x, z) => { const d = Math.hypot(x, z); return Math.abs(d - R) < t && Math.abs(Math.atan2(x, z)) > wide; };
const window = (b, a, y, R, s, c, rim) => { const at = (k) => [Math.sin(a) * (R + k), y, Math.cos(a) * (R + k)]; b.add('glow', new THREE.CircleGeometry(s, 24), c, at(0.03), [0, a, 0]); b.add('wood', new THREE.TorusGeometry(s, 0.035, 8, 30), rim, at(0.04), [0, a, 0]); for (const t of [0, Math.PI / 2]) b.add('wood', new THREE.CylinderGeometry(0.014, 0.014, s * 2, 6), rim, at(0.045), new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), a).multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), t))).toArray().slice(0, 3)); };
const lampIn = (b, y, c = '#ffb870') => { b.rod('metal', 0.006, 0.4, '#5a4a3a', [0, y, 0]); b.ball('glow', 0.12, '#ffdf9a', [0, y - 0.05, 0], [1, 1.15, 1], 12); b.ring('metal', 0.125, 0.008, '#8a7350', [0, y - 0.05, 0], [Math.PI / 2, 0, 0]); b.light([0, y - 0.1, 0.5], c, 3, 6.5, 1.6); };

const PEBBLE = new THREE.SphereGeometry(1, 8, 6);
/** The floor: `kind`, its colour, and the test for what is inside. */
function layFloor(b, kind, c, inside, reach) {
  const y = HIGH - 0.03, step = { boards: 0.24, tiles: 0.36 }[kind];
  if (kind === 'boards') for (let x = -reach; x <= reach; x += step) { let z0 = null; for (let z = -reach; z <= reach + 0.05; z += 0.05) { const on = inside(x, z) && z < reach; if (on && z0 === null) z0 = z; if (!on && z0 !== null) { b.board(step - 0.012, 0.06, z - z0, mix(c, dark(c, 0.5), b.r() * 0.45), [x, y, (z + z0) / 2]); z0 = null; } } }
  if (kind === 'tiles') for (let i = -Math.ceil(reach / step); i <= reach / step; i++) for (let j = -Math.ceil(reach / step); j <= reach / step; j++) { const x = i * step, z = j * step; if (inside(x * 1.02, z * 1.02)) b.add('glaze', new THREE.BoxGeometry(step - 0.012, 0.06, step - 0.012), (i + j) % 2 ? c : '#f6efe0', [x, y, z], null, 1, { foot: false, vary: 0.08 }); }
  if (kind === 'parquet') { const L = 0.6, n = Math.ceil(reach / L) + 1; for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) for (let k = 0; k < 4; k++) { const o = (k - 1.5) * (L / 4), t = (i + j) % 2, x = i * L + (t ? o : 0), z = j * L + (t ? 0 : o); if (inside(x * 1.06, z * 1.06)) b.add('wood', new THREE.BoxGeometry(t ? L / 4 - 0.008 : L - 0.008, 0.06, t ? L - 0.008 : L / 4 - 0.008), mix(c, dark(c, 0.5), b.r() * 0.45 + (t ? 0.12 : 0)), [x, y, z], null, 1, { foot: false }); } }
  if (kind === 'hexes') { const s = 0.2; for (let i = -18; i <= 18; i++) for (let j = -18; j <= 18; j++) { const x = (i + (j % 2 ? 0.5 : 0)) * s * 1.732, z = j * s * 1.5; if (inside(x * 1.03, z * 1.03) && Math.hypot(x, z) < reach * 1.5) b.add('glaze', new THREE.CylinderGeometry(s * 0.95, s * 0.95, 0.06, 6), (i * 2 + j) % 3 === 0 ? pale(c, 0.55) : mix(c, pale(c, 0.3), b.r() * 0.6), [x, y, z], null, 1, { foot: false, vary: 0.06 }); } }
  const base = kind === 'moss' ? mix(c, '#7f9a3c', 0.75) : kind === 'petals' ? mix(c, '#f7bfd0', 0.6) : kind === 'carpet' ? c : kind === 'sand' ? mix(c, '#ecd9ae', 0.6) : kind === 'starlight' ? mix(c, '#141c44', 0.86) : kind === 'pebbles' ? mix(c, '#8a8278', 0.6) : dark(c, kind === 'stone' ? 0.5 : 0.6), pts = [];
  // (what shows between: one smooth bed to the wall's foot)
  for (let i = 0; i < 64; i++) { const a = (i / 64) * TAU; let r = reach * 1.5; while (r > 0 && !inside(Math.sin(a) * r, Math.cos(a) * r)) r -= 0.04; pts.push(new THREE.Vector2(Math.sin(a) * r, -Math.cos(a) * r)); }
  if (pts.every((p) => p.length() < 0.05)) return;
  b.add(kind === 'carpet' ? 'cloth' : kind === 'stone' || kind === 'boards' ? 'stone' : 'plain', new THREE.ExtrudeGeometry(new THREE.Shape(pts), { depth: ['boards', 'tiles', 'parquet', 'hexes'].includes(kind) ? 0.04 : HIGH, bevelEnabled: false, curveSegments: 1 }).rotateX(-Math.PI / 2), base, [0, 0, 0], null, 1, { foot: false, vary: 0.3 });
  if (kind === 'stone') { const put = []; for (let k = 0; k < 420 && put.length < 70; k++) { const x = b.r.in(-reach, reach), z = b.r.in(-reach, reach), s = b.r.in(0.2, 0.36); if (!inside(x * 1.1, z * 1.1) || put.some((p) => Math.hypot(p[0] - x, p[1] - z) < (p[2] + s) * 0.92)) continue; put.push([x, z, s]); b.add('stone', new THREE.CylinderGeometry(s * 0.95, s, 0.05, 7 + (k % 3)), mix(c, k % 2 ? '#8a8078' : '#efe6d8', b.r() * 0.4), [x, HIGH - 0.005, z], [0, b.r() * 3, 0], [1, 1, b.r.in(0.8, 1)], { foot: false }); } }
  if (kind === 'starlight') for (let k = 0; k < 190; k++) { const x = b.r.in(-reach, reach), z = b.r.in(-reach, reach); if (inside(x * 1.06, z * 1.06)) k % 6 ? b.add('glow', new THREE.CircleGeometry(b.r.in(0.008, 0.02), 6).rotateX(-Math.PI / 2), k % 3 ? '#fff6d8' : '#cfe0ff', [x, HIGH + 0.003, z]) : b.star('glow', b.r.in(0.04, 0.09), '#ffeeb0', [x, HIGH + 0.002, z], [-Math.PI / 2, 0, b.r() * 6], 0.003); }
  if (kind === 'pebbles') for (let k = 0; k < 900; k++) { const x = b.r.in(-reach, reach), z = b.r.in(-reach, reach), s = b.r.in(0.05, 0.12); if (inside(x * 1.05, z * 1.05)) b.add('stone', PEBBLE, mix(c, ['#8a8078', '#efe6d8', '#b0826a'][k % 3], b.r() * 0.6), [x, HIGH - 0.012, z], [0, b.r() * 3, 0], [s, 0.03, s * b.r.in(0.65, 1)], { foot: false }); }
  if (kind === 'sand') for (let k = 0; k < 16; k++) { const x = b.r.in(-reach, reach), z = b.r.in(-reach, reach); if (inside(x * 1.15, z * 1.15)) k % 3 ? b.ball('plain', 0.03, '#fbeee0', [x, HIGH + 0.005, z], [1.3, 0.5, 1], 6) : b.star('plain', 0.07, '#f0a35e', [x, HIGH + 0.008, z], [-Math.PI / 2, 0, k], 0.02); }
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
  b.board(w, h, 0.06, p.c, [0, h / 2, -d / 2 + 0.06], null, b.papered('plain'));
  for (const s of [-1, 1]) {
    for (const [ww, hh, y, z] of [[d / 2 - 0.5, h, h / 2, -d / 4 - 0.25], [d / 2 - 0.5, h, h / 2, d / 4 + 0.25], [1.02, 0.85, 0.42, 0], [1.02, h - 1.85, (h + 1.85) / 2, 0]]) b.board(0.06, hh, ww, p.c, [s * (w / 2 - 0.06), y, z], null, b.papered('plain'));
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

// ---- homes added in January 2027 (new ones always go at the end: den links store a home by its place) ---------------------
home('bare', 'Only the garden', 0, { a: '#cfc4b0', b: '#8fae4a', c: '#e8d9b8', hint: 'Nothing at all, to build your own on' }, () => ({ inside: () => false, wall: () => false, reach: 0.5, top: 3 }));

home('willow', 'A living willow room', 40, { a: '#9a7a52', b: '#93b85a', c: '#c9b88a', f: '#8fae4a', floor: 'moss', hint: 'Woven green branches, with the light coming through' }, (p, b, roof) => {
  const R = (y) => 2.6 * Math.sqrt(Math.max(0, 1 - (y / 3.35) ** 2.4)), on = (a, y, k = 0) => [Math.sin(a) * (R(y) + k), y, Math.cos(a) * (R(y) + k)];
  for (let i = 0; i < 30; i++) for (const s of [-1, 1]) { const a0 = lerp(0.85, TAU - 0.85, i / 29), pts = []; for (let j = 0; j <= 9; j++) { const y = (j / 9) * 3.3, a = a0 + s * 0.5 * (j / 9); pts.push(on(a, y)); } const low = pts.slice(0, 7), high = pts.slice(6); b.tube('wood', low, [0.045, 0.032], mix(p.a, '#d8b88a', b.r() * 0.3), { seg: 14, round: 6 }); roof.tube('wood', high, [0.032, 0.014], p.a, { seg: 8, round: 5 }); }
  for (const s of [-1, 1]) b.tube('wood', Array.from({ length: 10 }, (_, j) => on(s * 0.85 * Math.sqrt(1 - (j / 9) ** 2.4), (j / 9) * 2.35, 0.03)), [0.08, 0.06], p.a, { seg: 24, round: 8 });
  for (let i = 0; i < 90; i++) { const a = b.r.in(0.95, TAU - 0.95), y = b.r.in(0.1, 2.1); b.puff(on(a, y), 0.26, 9, mix(p.b, '#5d7a34', b.r() * 0.5), { size: 0.24, hang: 0.2 }); }
  for (let i = 0; i < 90; i++) { const a = b.r() * TAU, y = b.r.in(2.2, 3.3); roof.puff(on(a, y), 0.36, 12, mix(p.b, '#d8e08a', b.r() * 0.4), { size: 0.3, hang: 0.2 }); }
  for (let i = 0; i < 26; i++) b.bloom('bloom5', on(b.r.in(1, TAU - 1), b.r.in(0.5, 2.2), 0.18), 0.16, i % 3 ? '#fffaf0' : '#f7bfd0', [0, 0.4, 1]);
  lampIn(b, 2.75);
  return { inside: inRound(2.45), wall: roundWall(2.6, 0.82, 0.24), reach: 2.5, top: 4 };
});

home('skep', 'A straw hive', 60, { a: '#dcb766', b: '#c89a48', c: '#f0dca8', floor: 'hexes', f: '#e8b548', hint: 'Coils of straw, and honeycomb underfoot' }, (p, b, roof) => {
  const rad = (y) => 2.72 * Math.sqrt(Math.max(0.0, 1 - (y / 4.3) ** 2.5));
  shell(b, 'thatch', 'thatch', { r: (y) => rad(y) - 0.04, high: 2.6, open: arch(0.92, 2.35), thick: 0.16, nu: 80, nv: 26 }, p.a, p.c);
  for (let i = 0; i < 13; i++) { const y = 0.1 + i * 0.2, o = y < 2.35 ? 0.92 * Math.sqrt(1 - (y / 2.35) ** 2.6) + 0.03 : 0.0; b.add('thatch', new THREE.TorusGeometry(rad(y), 0.125, 9, 90, TAU - o * 2), mix(p.a, p.b, (i % 2) * 0.5 + b.r() * 0.2), [0, y, 0], [Math.PI / 2, 0, Math.PI / 2 + o], 1, { vary: 0.25 }); }
  for (let i = 13; i < 22; i++) { const y = 0.1 + i * 0.2; if (rad(y) > 0.1) roof.ring('thatch', rad(y), 0.125, mix(p.a, p.b, (i % 2) * 0.5), [0, y, 0], [Math.PI / 2, 0, 0]); }
  roof.lathe('thatch', [[0.9, 3.95], [0.55, 4.2], [0.2, 4.36], [0, 4.4]], p.b, null, null, 1, 30, 3); roof.ring('thatch', 0.17, 0.05, p.b, [0, 4.5, 0]);
  for (const s of [-1, 1]) b.tube('wood', Array.from({ length: 12 }, (_, j) => { const y = (j / 11) * 2.35, a = s * 0.92 * (1 - (y / 2.35) ** 2.6) ** 0.5, R = rad(y) + 0.08; return [Math.sin(a) * R, y, Math.cos(a) * R]; }), 0.075, '#8a6238', { seg: 26, round: 8 });
  for (const a of [-1.45, 1.45]) window(b, a, 1.5, rad(1.5) + 0.1, 0.27, '#ffd98a', '#8a6238');
  lampIn(b, 2.7); return { inside: inRound(2.45), wall: roundWall(2.62, 0.88, 0.28), reach: 2.5, top: 4.8 };
});

home('pumpkin', 'A pumpkin house', 80, { a: '#e88a3a', b: '#6f8f3c', c: '#f7cf8a', f: '#c98a4b', hint: 'Hollowed out and lit from inside' }, (p, b, roof) => {
  const body = (y) => 2.95 * Math.sqrt(Math.max(0.0, 1 - ((y - 1.55) / 1.95) ** 2)), rad = (y, a) => Math.max(0.05, body(Math.max(0.05, y))) * (0.9 + 0.1 * Math.abs(Math.sin(a * 6)) ** 0.55);
  shell(b, 'plain', 'plain', { r: rad, high: 2.5, open: arch(0.9, 2.2), thick: 0.2, nu: 150, nv: 34, vary: 0.2 }, p.a, p.c);
  const k = new Build(p.a, p.b, 5); shell(k, 'plain', 'plain', { r: (y, a) => rad(y + 2.5, a), high: 0.95, open: () => 0.0001, thick: 0.1, nu: 150, nv: 14, vary: 0.2, foot: false }, p.a, p.c); for (const g of k.parts.get('plain')) { g.translate(0, 2.5, 0); (roof.parts.get('plain') ?? roof.parts.set('plain', []).get('plain')).push(g); }
  roof.lathe('plain', [[1.25, 3.32], [0.8, 3.38], [0.3, 3.3], [0, 3.28]], p.a, null, null, 1, 40, 3);
  roof.tube('wood', [[0, 3.2, 0], [0.02, 3.7, 0], [0.22, 4.15, 0.05], [0.6, 4.35, 0.1]], [0.36, 0.2, 0.16, 0.2], p.b, { seg: 16, round: 10, bump: 0.25 });
  for (const [s, l] of [[1, 2.2], [-1, 1.7]]) { roof.tube('plain', Array.from({ length: 14 }, (_, j) => { const t = j / 13; return [s * (0.2 + t * l), 3.65 - t * t * 1.0 + 0.12 * Math.sin(t * 14), 0.25 + 0.2 * Math.cos(t * 14)]; }), [0.045, 0.015], p.b, { seg: 50, round: 6 }); for (let i = 0; i < 4; i++) roof.add('cloth', new THREE.CircleGeometry(0.36, 7), mix(p.b, '#cfd66a', i * 0.12), [s * (0.5 + i * 0.5), 3.72 - (0.12 * i) ** 1.1 * 3, 0.4], [-1.1, i, s * 0.3], [1, 0.8, 1]); }
  for (const a of [-1.35, 1.35]) for (const [d, y] of [[0, 1.6]]) window(b, a + d, y, rad(y, a + d) + 0.02, 0.3, '#ffe08a', '#8a5a2c');
  lampIn(b, 2.5); return { inside: inRound(2.38), wall: roundWall(2.62, 0.86, 0.34), reach: 2.45, top: 4.6 };
});

home('wagon', 'A painted wagon', 90, { a: '#3f8f8a', b: '#c8443c', c: '#f6e6c4', f: '#a9764a', hint: 'High wheels, a round roof and room for one dreamer' }, (p, b, roof) => {
  const w = 4.2, d = 4.3, h = 2.1, r = 1.15;
  for (const s of [-1, 1]) {
    for (let i = 0; i < 14; i++) b.board(0.07, h, d / 14 - 0.012, mix(p.a, i % 2 ? '#ffffff' : '#1d1410', 0.07), [s * w / 2, h / 2, -d / 2 + (i + 0.5) * (d / 14)]);
    b.board(0.03, h, d, p.c, [s * (w / 2 - 0.06), h / 2, 0], null, b.papered('plain')); for (const y of [0.14, h - 0.06]) b.board(0.14, 0.12, d + 0.1, '#e8b84e', [s * w / 2, y, 0]); b.board(0.16, h + 0.1, 0.16, '#e8b84e', [s * w / 2, h / 2, d / 2]);
    for (const z of [-1.2, 1.1]) { const at = [s * (w / 2 + 0.24), 0.66, z], turn = [0, Math.PI / 2, 0]; b.ring('wood', 0.62, 0.06, p.b, at, turn); b.ring('metal', 0.69, 0.02, '#5a4a3a', at, turn); b.ball('wood', 0.13, '#e8b84e', at, [1.1, 1, 1], 9); for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU; b.tube('wood', [[at[0], at[1], at[2]], [at[0], at[1] + Math.sin(a) * 0.6, z + Math.cos(a) * 0.6]], [0.03, 0.022], i % 2 ? '#e8b84e' : p.b, { seg: 2, round: 6 }); } }
    b.add('glow', new THREE.PlaneGeometry(0.75, 0.62), '#ffdf9a', [s * (w / 2 + 0.045), 1.35, -0.05], [0, s * Math.PI / 2, 0]); for (const [hh, dd, y, z] of [[0.07, 0.95, 1.69, -0.05], [0.07, 0.95, 1.01, -0.05], [0.7, 0.06, 1.35, -0.47], [0.7, 0.06, 1.35, 0.37], [0.7, 0.04, 1.35, -0.05]]) b.board(0.08, hh, dd, '#fbf3e2', [s * (w / 2 + 0.05), y, z]);
    for (const z of [-0.68, 0.58]) { b.board(0.05, 0.72, 0.26, p.b, [s * (w / 2 + 0.05), 1.35, z]); b.cut('plain', [[0, -0.07], [-0.07, 0.02], [-0.035, 0.07], [0, 0.04], [0.035, 0.07], [0.07, 0.02]], 0.01, '#fbf3e2', [s * (w / 2 + 0.085), 1.35, z], [0, Math.PI / 2, 0]); }
  }
  b.board(w, h, 0.07, p.a, [0, h / 2, -d / 2]); b.board(w - 0.1, h, 0.03, p.c, [0, h / 2, -d / 2 + 0.06], null, b.papered('plain'));
  const arc = (k, z) => Array.from({ length: 17 }, (_, i) => { const a = Math.PI * (i / 16); return [-Math.cos(a) * (w / 2 + k), h + Math.sin(a) * (r + k * 0.6), z]; });
  const skin = (k, c, key) => roof.add(key, sheet(1, 30, (u, v, q) => { const a = Math.PI * v; q.set(-Math.cos(a) * (w / 2 + k), h + Math.sin(a) * (r + k * 0.6), lerp(-d / 2 - 0.25, d / 2 + 0.45, u)); }, (u, v) => [u * 3, v * 4]), c, null, null, 1, { foot: false }); skin(0.16, p.b, 'wood'); skin(0.1, p.c, 'plain');
  for (const z of [-d / 2 - 0.25, d / 2 + 0.45]) roof.tube('wood', arc(0.14, z), 0.07, '#e8b84e', { seg: 40, round: 7 }); for (let i = 0; i < 15; i++) { const a = Math.PI * ((i + 0.5) / 15); roof.add('wood', new THREE.CircleGeometry(0.17, 12), i % 2 ? '#fbf3e2' : p.b, [-Math.cos(a) * (w / 2 + 0.02), h + Math.sin(a) * (r + 0.02), d / 2 + 0.47]); }
  roof.cut('wood', [[-w / 2, 0], ...Array.from({ length: 17 }, (_, i) => { const a = Math.PI * (i / 16); return [-Math.cos(a) * w / 2, Math.sin(a) * r]; }), [w / 2, 0]], 0.06, p.a, [0, h, -d / 2]);
  for (let i = 0; i < 3; i++) b.board(1.3 - i * 0.14, 0.06, 0.24, '#a9764a', [0, 0.05 - i * 0.02, d / 2 + 0.2 + i * 0.24]); roof.lathe('metal', [[0.1, 0], [0.1, 0.8], [0.18, 0.84], [0.02, 1.02]], '#4a423c', [1.2, h + 0.8, -1.1], null, 1, 12, 0);
  lampIn(b, 2.6); return { inside: inBox(w - 0.15, d), wall: boxWall(w, d, 0.2), reach: d / 2, top: 4 };
});

home('teapot', 'A giant teapot', 110, { a: '#dce8f4', b: '#3f74b5', c: '#f6efe0', f: '#dfe8f2', floor: 'tiles', hint: 'Someone’s best china, and it holds a whole room' }, (p, b, roof) => {
  const rad = (y) => 2.9 * Math.pow(Math.max(0, 1 - Math.abs((y - 1.45) / 2.2) ** 2.3), 0.5);
  shell(b, 'glaze', 'glaze', { r: rad, high: 2.75, open: arch(0.9, 2.3), thick: 0.13, nu: 90, nv: 40, vary: 0.05 }, p.a, p.c);
  for (const [y, t] of [[0.34, 0.05], [2.5, 0.05]]) { const o = y < 2.3 ? 0.95 : 0; b.add('glaze', new THREE.TorusGeometry(rad(y) + 0.01, t, 8, 90, TAU - o * 2), p.b, [0, y, 0], [Math.PI / 2, 0, Math.PI / 2 + o]); }
  for (let i = 0; i < 9; i++) { const a = 1.25 + (i / 8) * (TAU - 2.5), R = rad(1.45) + 0.02; for (let j = 0; j < 6; j++) { const t = (j / 6) * TAU; b.ball('glaze', 0.13, p.b, [Math.sin(a + Math.cos(t) * 0.075) * R, 1.45 + Math.sin(t) * 0.22, Math.cos(a + Math.cos(t) * 0.075) * R], [1, 1, 1], 7); } b.ball('glaze', 0.11, '#f4b13e', [Math.sin(a) * (R + 0.05), 1.45, Math.cos(a) * (R + 0.05)], 1, 7); for (const s of [-1, 1]) b.tube('glaze', [0, 0.5, 1].map((t) => { const A = a + s * 0.11 * t; return [Math.sin(A) * (rad(1.1 - t * 0.35) + 0.02), 1.15 - t * 0.35, Math.cos(A) * (rad(1.1 - t * 0.35) + 0.02)]; }), [0.05, 0.02], mix(p.b, '#4f8a5a', 0.6), { seg: 6, round: 6 }); }
  b.tube('glaze', [[2.5, 0.9, 0], [3.3, 1.05, 0], [3.75, 1.9, 0], [4.3, 2.75, 0]], [0.62, 0.42, 0.27, 0.24], p.a, { seg: 30, round: 18 }); b.ring('glaze', 0.26, 0.05, p.b, [4.3, 2.76, 0], [Math.PI / 2, 0.5, 0]);
  b.tube('glaze', [[-2.55, 2.1, 0], [-3.5, 2.45, 0], [-4.0, 1.6, 0], [-3.5, 0.7, 0], [-2.65, 0.7, 0]], [0.16, 0.19, 0.19, 0.16], p.a, { seg: 36, round: 12 });
  roof.lathe('glaze', [[2.0, 2.75], [2.06, 2.84], [1.9, 2.98], [1.2, 3.42], [0.4, 3.6], [0.16, 3.66], [0.14, 3.76], [0.3, 3.9], [0.3, 4.06], [0.12, 4.2], [0, 4.22]], p.a, null, null, 1, 60, 5); roof.lathe('glaze', [[2.02, 2.8], [2.12, 2.86], [2.0, 2.92]], p.b, null, null, 1, 60, 3); roof.ball('glaze', 0.27, p.b, [0, 4.0, 0], [1, 0.8, 1]);
  for (let i = 0; i < 4; i++) roof.move('rise', [4.4, 2.8, 0], { h: 1.5, wide: 0.1, phase: i / 4 }, (k) => k.ball('veil', 0.13, '#dfe8f0', [0, 0, 0], 1, 8));
  lampIn(b, 2.5); return { inside: inRound(2.36), wall: roundWall(2.62, 0.86, 0.34), reach: 2.42, top: 4.6 };
});

home('paper', 'A paper tea house', 120, { a: '#6a4329', b: '#4f6a78', c: '#fbf3e0', f: '#cfc07a', floor: 'carpet', hint: 'Dark beams, glowing screens and a wide low roof' }, (p, b, roof) => {
  const { w, d } = LONG, h = 2.3, post = (x, z) => b.board(0.15, h, 0.15, p.a, [x, h / 2, z]);
  const screen = (x, z, len, turn) => { const t = [0, turn ? Math.PI / 2 : 0, 0], at = (k, y) => (turn ? [x, y, z + k] : [x + k, y, z]); b.add(b.paper ? `plain~${b.paper}` : 'glow', new THREE.PlaneGeometry(len, h - 0.5), b.paper ? p.c : mix(p.c, '#ffdf9a', 0.45), at(0, h / 2 + 0.1), t, 1, { foot: false }); const n = Math.round(len / 0.34); for (let i = 0; i <= n; i++) b.board(turn ? 0.045 : 0.025, h - 0.5, turn ? 0.025 : 0.045, p.a, at(-len / 2 + (i / n) * len, h / 2 + 0.1)); for (let j = 0; j <= 5; j++) b.board(turn ? 0.045 : len, 0.025, turn ? len : 0.045, p.a, at(0, 0.36 + j * ((h - 0.5) / 5))); b.board(turn ? 0.07 : len, 0.24, turn ? len : 0.07, mix(p.a, '#c9a876', 0.25), at(0, 0.2)); };
  for (const x of [-1, 0, 1]) { post(x * w / 2, -d / 2); if (x) { post(x * w / 2, 0); post(x * w / 2, d / 2); } } for (const s of [-1, 1]) { screen(s * w / 4, -d / 2, w / 2 - 0.16, false); screen(s * w / 2, -d / 4, d / 2 - 0.16, true); screen(s * w / 2, d / 4, d / 2 - 0.16, true); }
  for (const z of [-d / 2, d / 2]) b.board(w + 0.5, 0.17, 0.17, p.a, [0, h, z]); for (const x of [-w / 2, w / 2]) b.board(0.17, 0.17, d + 0.5, p.a, [x, h + 0.02, 0]);
  const W = w / 2 + 0.95, D = d / 2 + 0.95, rise = 1.75, up = (k) => h + rise * Math.pow(1 - k, 1.35) + 0.22 * k ** 5;
  for (const [s, side] of [[1, 0], [-1, 0], [1, 1], [-1, 1]]) { const f = (o) => sheet(26, 16, (u, v, q) => { const k = 0.02 + v * 0.98, e = (u - 0.5) * 2, X = side ? s * k * W : e * (0.55 + (W - 0.55) * k), Z = side ? e * k * D : s * k * D, cx = side ? X * 1 + s * 0.55 * (1 - k) : X; q.set(cx, up(k) + 0.16 * k * k * Math.abs(e) ** 4 + 0.025 * Math.cos(e * 46) * (o ? 0 : 1) - o, Z); }, (u, v) => [u * 6, v * 2]); roof.add('glaze', f(0), p.b, null, null, 1, { foot: false }); roof.add('wood', f(0.1), mix(p.a, '#c9a876', 0.3), null, null, 1, { foot: false }); }
  for (const x of [-1, 1]) for (const z of [-1, 1]) roof.tube('glaze', [0.03, 0.35, 0.7, 1].map((k) => [x * (0.55 + (W - 0.55) * k), up(k) + 0.16 * k * k + 0.03, z * k * D]), [0.08, 0.075], dark(p.b, 0.25), { seg: 20, round: 8 }); roof.tube('glaze', [[-0.72, h + rise + 0.08, 0], [0, h + rise + 0.03, 0], [0.72, h + rise + 0.08, 0]], 0.12, dark(p.b, 0.25), { seg: 12, round: 9 });
  for (const s of [-1, 1]) { b.rod('metal', 0.007, 0.34, '#5a4a3a', [s * w / 2 * 0.96, h - 0.42, d / 2 + 0.5]); b.lathe('glow', [[0.07, 0], [0.16, 0.08], [0.18, 0.2], [0.16, 0.32], [0.07, 0.4]], '#ffcf8a', [s * w / 2 * 0.96, h - 0.8, d / 2 + 0.5], null, 1, 18, 3); b.light([s * w / 2 * 0.96, h - 0.6, d / 2 + 0.6], '#ffb870', 1.1, 4, 1.1); }
  b.board(w + 0.3, 0.09, 0.75, p.a, [0, 0.035, d / 2 + 0.4]); lampIn(b, 2.3); return { inside: inBox(w - 0.05, d), wall: boxWall(w, d, 0.18), reach: w / 2, top: 4.3 };
});

home('boat', 'An upturned boat', 130, { a: '#3f5a6e', b: '#c8443c', c: '#e8d9b8', f: '#c9b08a', hint: 'An old hull come ashore, with its keel to the sky' }, (p, b, roof) => {
  const L = 3.9, top = (z) => 2.95 - 0.3 * (z / L) ** 2, half = (z) => 2.55 * Math.pow(Math.max(0, 1 - Math.abs((z + 0.9) / 3.9) ** 2.6), 0.6), F = 2.15, B = -4.6;
  const skin = (k, part, key, c, v0, v1) => part.add(key, sheet(40, 30, (u, v, q) => { const z = lerp(B, F, u), a = lerp(v0, v1, v) * Math.PI, H = half(z) - k, y = Math.pow(Math.max(0, Math.sin(a)), 0.72) * (top(z) - k); q.set(-Math.sign(Math.cos(a)) * Math.abs(Math.cos(a)) ** 0.8 * H, y, z); }, (u, v) => [u * 3, v * 7]), c, null, null, 1, { vary: 0.25, moss: part === roof ? 0.1 : 0 });
  for (const [v0, v1] of [[0, 0.24], [0.76, 1]]) { skin(0, b, 'wood', p.a, v0, v1); skin(0.1, b, b.papered('wood'), p.c, v0, v1); } skin(0, roof, 'wood', p.b, 0.24, 0.76); skin(0.1, roof, 'wood', p.c, 0.24, 0.76);
  for (const z of [1.8, 0.7, -0.4, -1.5, -2.6]) { const H = half(z) - 0.12, pts = Array.from({ length: 15 }, (_, i) => { const a = (i / 14) * Math.PI; return [-Math.sign(Math.cos(a)) * Math.abs(Math.cos(a)) ** 0.8 * H, Math.pow(Math.sin(a), 0.72) * (top(z) - 0.13), z]; }); b.tube('wood', pts.slice(0, 4), 0.055, '#8a6238', { seg: 10, round: 7 }); b.tube('wood', pts.slice(-4), 0.055, '#8a6238', { seg: 10, round: 7 }); roof.tube('wood', pts.slice(3, 12), 0.055, '#8a6238', { seg: 20, round: 7 }); }
  roof.tube('wood', [[0, top(F) + 0.05, F + 0.1], [0, 3.05, 0], [0, top(-3) + 0.06, -3], [0, 1.9, -4.5]], [0.1, 0.11, 0.09], '#6a4329', { seg: 20, round: 8 });
  for (const s of [-1, 1]) { b.tube('wood', [[s * half(F), 0, F], [s * half(F) * 1.01, 0.9, F], [s * half(F) * 0.9, 1.7, F]], 0.09, '#6a4329', { seg: 10 }); b.add('glow', new THREE.CircleGeometry(0.2, 20), '#ffe0a0', [s * (half(-0.6) + 0.0), 1.05, -0.6], [0, s * Math.PI / 2, 0]); b.ring('metal', 0.21, 0.04, '#d8a94e', [s * (half(-0.6) + 0.01), 1.05, -0.6], [0, Math.PI / 2, 0]); }
  b.ring('cloth', 0.34, 0.085, '#fbf3e2', [-half(1.2) - 0.1, 0.9, 1.3], [0, Math.PI / 2, 0]); for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU + 0.4; b.ball('cloth', 0.11, p.b, [-half(1.2) - 0.1, 0.9 + Math.sin(a) * 0.34, 1.3 + Math.cos(a) * 0.34], [0.9, 1, 1], 7); }
  lampIn(b, 2.3); return { inside: (x, z) => z > B + 0.4 && z < F && Math.abs(x) < half(z) - 0.2, wall: (x, z) => z > B - 0.1 && z < F + 0.1 && Math.abs(Math.abs(x) - half(z)) < 0.26, reach: 4.2, top: 3.6 };
});

home('dome', 'A stargazer’s dome', 160, { a: '#d8cfc0', b: '#4f8a86', c: '#263f7c', f: '#7a4d2b', floor: 'parquet', hint: 'Copper-green, with a slit open to the sky' }, (p, b, roof) => {
  const R = 2.75, h = 1.95, r = rng(6);
  for (let j = 0; j < 9; j++) { const n = 34, y = j * 0.215; for (let i = 0; i < n; i++) { const a = ((i + (j % 2) / 2) / n) * TAU, q = Math.atan2(Math.sin(a), Math.cos(a)); if (Math.abs(q) < 0.9) continue; b.add('stone', new THREE.BoxGeometry(0.5, 0.2, 0.2, 2, 1, 1), mix(p.a, r() < 0.5 ? '#a59b8c' : '#f6efe2', r() * 0.45), [Math.sin(a) * R, y + 0.11, Math.cos(a) * R], [0, a, 0]); } }
  shell(b, 'plain', 'plain', { r: () => R - 0.1, high: h, open: () => 0.9, thick: 0.02, nu: 70, nv: 6 }, p.c, p.c); const o = 0.9; for (const [y, t, c] of [[h + 0.02, 0.1, '#d8a94e'], [0.05, 0.08, mix(p.a, '#8a8078', 0.4)]]) b.add(c === '#d8a94e' ? 'metal' : 'stone', new THREE.TorusGeometry(R, t, 9, 90, y > 1 ? TAU : TAU - o * 2), c, [0, y, 0], [Math.PI / 2, 0, y > 1 ? 0 : Math.PI / 2 + o]);
  for (const s of [-1, 1]) b.lathe('stone', [[0.17, 0], [0.18, 0.1], [0.12, 0.18], [0.11, h - 0.2], [0.17, h - 0.1], [0.17, h]], p.a, [s * Math.sin(0.92) * R, 0, Math.cos(0.92) * R], null, 1, 16, 2);
  const gap = 0.2, half2 = (k, c, key) => roof.add(key, sheet(70, 22, (u, v, q) => { const A = lerp(gap, TAU - gap, u), e = v * Math.PI / 2, K = R + 0.02 - k; q.set(Math.sin(A) * Math.cos(e) * K, h + Math.sin(e) * K * 0.92, Math.cos(A) * Math.cos(e) * K); }, (u, v) => [u * 8, v * 3]), c, null, null, 1, { foot: false }); half2(0, p.b, 'metal'); half2(0.07, p.c, 'plain');
  for (let i = 0; i < 12; i++) { const A = (i / 12) * TAU + 0.26; roof.tube('metal', Array.from({ length: 9 }, (_, j) => { const e = (j / 8) * Math.PI / 2, K = R + 0.04; return [Math.sin(A) * Math.cos(e) * K, h + Math.sin(e) * K * 0.92, Math.cos(A) * Math.cos(e) * K]; }), 0.028, dark(p.b, 0.2), { seg: 18, round: 5 }); }
  for (let i = 0; i < 60; i++) { const A = r.in(0.4, TAU - 0.4), e = r.in(0.1, 1.3), K = R - 0.09; roof.add('glow', new THREE.CircleGeometry(r.in(0.012, 0.035), 6), '#fff3c4', [Math.sin(A) * Math.cos(e) * K, h + Math.sin(e) * K * 0.92, Math.cos(A) * Math.cos(e) * K], [e, A, 0]); } roof.ball('metal', 0.14, '#d8a94e', [0, h + R * 0.93 + 0.1, 0]);
  lampIn(b, 2.35, '#ffcf9a'); return { inside: inRound(2.58), wall: roundWall(R, 0.88, 0.24), reach: 2.6, top: 5 };
});

home('crystal', 'A crystal hollow', 170, { a: '#8a8298', b: '#b79cf0', c: '#6a5a96', f: '#cbb8ea', floor: 'starlight', hint: 'Plain rock outside, and light all through the inside' }, (p, b, roof) => {
  const rad = (y, a) => (2.9 * Math.sqrt(Math.max(0.01, 1 - (y / 4.1) ** 2)) + 0.5 * (fbm(Math.cos(a) * 1.6 + 3, y * 0.7, Math.sin(a) * 1.6) - 0.5) + 0.12 * Math.sin(a * 5 + y));
  shell(b, 'stone', 'gem', { r: rad, high: 2.6, open: arch(0.95, 2.4), thick: 0.3, nu: 60, nv: 22, moss: 0.25, vary: 0.35 }, p.a, p.c);
  const k = new Build(p.a, p.b, 5); shell(k, 'stone', 'gem', { r: (y, a) => rad(y + 2.6, a), high: 1.5, open: () => 0.0001, thick: 0.25, nu: 60, nv: 12, moss: 0.25, vary: 0.35, foot: false }, p.a, p.c); for (const [key, list] of k.parts) for (const g of list) { g.translate(0, 2.6, 0); (roof.parts.get(key) ?? roof.parts.set(key, []).get(key)).push(g); }
  const shard = (t, at, dir, l, w, c) => { const q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), V(...dir).normalize()), e = new THREE.Euler().setFromQuaternion(q), g = new THREE.CylinderGeometry(w * 0.75, w, l, 6).translate(0, l / 2, 0), c2 = new THREE.ConeGeometry(w * 0.75, w * 1.5, 6).translate(0, l + w * 0.75, 0); for (const x of [g, c2]) t.add('gem', x, c, at, [e.x, e.y, e.z], 1, { vary: 0.2, foot: false }); };
  for (let i = 0; i < 80; i++) { const a = b.r.in(1.0, TAU - 1.0), y = b.r.in(0.1, 2.5), R = rad(y, a) - 0.34, d = [-Math.sin(a), b.r.in(-0.4, 0.5), -Math.cos(a)]; shard(b, [Math.sin(a) * R, y, Math.cos(a) * R], d.map((x) => x + b.r.in(-0.3, 0.3)), b.r.in(0.1, 0.34), b.r.in(0.04, 0.09), mix(p.b, ['#ffffff', '#7cc4dd', '#f0b0e0'][i % 3], b.r() * 0.5)); }
  for (let i = 0; i < 20; i++) { const a = b.r() * TAU, y = b.r.in(2.6, 3.9), R = rad(y, a) - 0.05; shard(roof, [Math.sin(a) * R, y, Math.cos(a) * R], [Math.sin(a), 0.9, Math.cos(a)], b.r.in(0.4, 1.1), b.r.in(0.1, 0.2), mix(p.b, '#ffffff', b.r() * 0.4)); }
  for (const [a, l] of [[1.15, 1.3], [-1.15, 1.5], [2.2, 0.9], [4.2, 1]]) for (let i = 0; i < 4; i++) shard(b, [Math.sin(a + i * 0.1) * 3.2, -0.1, Math.cos(a + i * 0.1) * 3.2], [Math.sin(a) * 0.4 + (i - 1.5) * 0.25, 1, Math.cos(a) * 0.4], l * b.r.in(0.5, 1), 0.16, mix(p.b, '#ffffff', i * 0.14));
  b.light([0, 1.6, -0.6], p.b, 2.6, 6.5, 1.2); b.light([0, 1.9, 0.6], '#ffd0a0', 1.6, 5, 0); return { inside: inRound(2.45), wall: roundWall(2.72, 0.9, 0.34), reach: 2.5, top: 5 };
});

home('tower', 'A castle tower', 180, { a: '#c9c0b4', b: '#5a6a98', c: '#efe2c8', f: '#a9a094', floor: 'stone', hint: 'Thick stone, a pointed roof and a flag' }, (p, b, roof) => {
  const R = 2.75, h = 3.3, r = rng(12), o = (y) => (y < 2.3 ? 0.86 * Math.sqrt(1 - (y / 2.35) ** 2.8) : 0);
  const course = (t, y, R2, n, skip, c = p.a) => { for (let i = 0; i < n; i++) { const a = ((i + r() * 0.1 + (Math.round(y / 0.27) % 2) / 2) / n) * TAU, q = Math.atan2(Math.sin(a), Math.cos(a)); if (skip && Math.abs(q) < skip) continue; t.add('stone', new THREE.BoxGeometry((TAU * R2) / n - 0.02, 0.25, 0.28, 2, 1, 1), mix(c, r() < 0.5 ? '#8d8378' : '#f2ead8', r() * 0.45), [Math.sin(a) * R2, y, Math.cos(a) * R2], [0, a, 0], 1, { moss: r() < 0.1 ? 0.3 : 0 }); } };
  for (let j = 0; j < 9; j++) course(b, 0.13 + j * 0.27, R, 30, o(0.13 + j * 0.27) + 0.05); for (let j = 9; j < 13; j++) course(roof, 0.13 + j * 0.27, R, 30, 0);
  shell(b, 'plain', 'plain', { r: () => R - 0.12, high: 2.45, open: (y) => o(y) + 0.0001, thick: 0.03, nu: 90, nv: 22 }, p.c, p.c); course(roof, h + 0.28, R + 0.2, 34, 0, mix(p.a, '#8d8378', 0.2)); for (let i = 0; i < 14; i++) { const a = (i / 14) * TAU; roof.add('stone', new THREE.BoxGeometry(0.6, 0.42, 0.28, 2, 2, 1), mix(p.a, '#8d8378', r() * 0.3), [Math.sin(a) * (R + 0.2), h + 0.6, Math.cos(a) * (R + 0.2)], [0, a, 0]); }
  for (let j = 0; j < 12; j++) { const t = j / 12, R2 = 2.5 * (1 - t) + 0.02, n = Math.max(7, Math.round(R2 * 13)), y = h + 0.5 + t * 3.1; for (let i = 0; i < n; i++) { const a = ((i + (j % 2) / 2) / n) * TAU; roof.add('glaze', new THREE.BoxGeometry((TAU * R2) / n * 1.04, 0.36, 0.05), mix(p.b, i % 3 ? '#ffffff' : '#15244a', r() * 0.16), [Math.sin(a) * R2, y, Math.cos(a) * R2], [0.0, a, 0], 1, { foot: false }); } } roof.cone('glaze', 2.45, 3.25, dark(p.b, 0.3), [0, h + 0.42, 0], null, 40);
  roof.rod('metal', 0.03, 1.3, '#d8a94e', [0, h + 3.5, 0]); roof.ball('metal', 0.08, '#d8a94e', [0, h + 4.84, 0]); roof.move('sway', [0, h + 4.45, 0], { amp: 0.35, speed: 1.2 }, (k) => k.cut('cloth', [[0.03, 0.22], [0.95, 0.1], [0.7, 0], [0.95, -0.14], [0.03, -0.22]], 0.012, p.b, [0, 0, 0]));
  for (const a of [-1.4, 1.4, 3.1]) { const at = (k) => [Math.sin(a) * (R + k), 1.5, Math.cos(a) * (R + k)]; b.add('glow', new THREE.PlaneGeometry(0.34, 0.8), '#ffdf9a', at(0.16), [0, a, 0]); b.add('glow', new THREE.CircleGeometry(0.17, 16), '#ffdf9a', [at(0.161)[0], 1.9, at(0.161)[2]], [0, a, 0]); } for (let i = 0; i < 22; i++) { const a = r.in(1.1, 2.3); b.puff([Math.sin(a) * (R + 0.2), r.in(0, 2.2), Math.cos(a) * (R + 0.2)], 0.22, 9, '#6f8f3c', { size: 0.2, key: 'ivy' }); }
  lampIn(b, 2.5); return { inside: inRound(2.55), wall: roundWall(R, 0.82, 0.3), reach: 2.6, top: 7.6 };
});

home('cloud', 'A house of cloud', 200, { a: '#ffffff', b: '#f7d6e4', c: '#e6ecf8', f: '#f6f2fa', floor: 'carpet', hint: 'Soft all the way through, and it never rains inside' }, (p, b, roof) => {
  shell(b, 'plain', 'cloth', { r: (y) => 2.55 * Math.sqrt(Math.max(0.02, 1 - (y / 3.6) ** 2)), high: 2.4, open: arch(0.98, 2.3), thick: 0.06, nu: 70, nv: 20 }, p.a, p.c); const r = b.r, ball = (t, x, y, z, s, c) => t.add('plain', new THREE.IcosahedronGeometry(s, 3), c, [x, y, z], [r(), r() * 3, 0], [1.12, 0.9, 1], { foot: false, vary: 0.06 });
  for (let i = 0; i < 46; i++) { const a = lerp(1.06, TAU - 1.06, (i % 23) / 22) + r.in(-0.05, 0.05), y = (i < 23 ? 0.25 : 1.25) + r.in(-0.1, 0.25), R = (i < 23 ? 2.95 : 2.75) + r.in(-0.1, 0.15); ball(b, Math.sin(a) * R, y, Math.cos(a) * R, r.in(0.52, 0.78), mix(p.a, p.b, r() * 0.45)); }
  for (const s of [-1, 1]) for (let j = 0; j < 5; j++) { const y = 0.25 + j * 0.46, a = s * (0.98 * Math.sqrt(Math.max(0, 1 - (y / 2.45) ** 2.6)) + 0.12), R = 2.62 - j * 0.1; ball(b, Math.sin(a) * R, y, Math.cos(a) * R, 0.34, mix(p.a, p.b, 0.3)); }
  for (let i = 0; i < 40; i++) { const k = (i + 0.5) / 40, a = i * 2.4, R = 2.5 * Math.sqrt(k); ball(roof, Math.sin(a) * R, 3.35 - R * R * 0.17 + r.in(-0.1, 0.2), Math.cos(a) * R, r.in(0.6, 0.95), mix(p.a, p.b, r() * 0.5)); }
  for (let i = 0; i < 7; i++) { const a = 1.2 + i * 0.65, l = r.in(0.3, 0.9); b.move('bob', [Math.sin(a) * 3.2, 2.6 - l, Math.cos(a) * 3.2], { amp: 0.06, speed: 0.8, phase: i }, (k) => { k.rod('metal', 0.004, l + 0.3, '#d8c48a', [0, 0.08, 0]); k.star('glow', 0.11, '#fff0b0', [0, 0, 0], null, 0.03); }); }
  lampIn(b, 2.25, '#ffdcb0'); return { inside: inRound(2.36), wall: roundWall(2.62, 0.92, 0.3), reach: 2.42, top: 4.6 };
});

const cache = new Map();
/** Builds a home in its colours: { shell, roof, floor } as shapes, and { inside, wall, top }. */
export function makeHome(id, { a, b, c, f, floor, paper = '', ink = '' } = {}) {
  const h = HOME[id] ?? HOME.root, k = [h.id, a, b, c, f, floor, paper, ink].join('|');
  if (cache.has(k)) return cache.get(k);
  const p = { a: a || h.a, b: b || h.b, c: c || h.c, f: f || h.f }, walls = new Build(p.a, p.b, 21), roof = new Build(p.a, p.b, 22), ground = new Build(p.a, p.b, 23);
  walls.paper = paper; walls.c = ink;
  const is = h.make(p, walls, roof);
  layFloor(ground, floor || h.floor, p.f, is.inside, is.reach);
  const made = { shell: walls.done(), roof: roof.done(), floor: ground.done(), ...is };
  cache.clear(); cache.set(k, made);   // (one at a time: a home is large)
  return made;
}
