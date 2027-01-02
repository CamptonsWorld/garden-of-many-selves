// Star Observatory, after art/intuition-room.webp and intuition-path.webp. The rules it keeps: world/places/observatory/design.md.
// The chart is worked out by the site's own star-chart-model.js and the Astronomy Engine; the questions are observatory.js's.
import * as THREE from '../../vendor/three/three.module.js';
import { calm, canvasTexture, clamp, ease, fbm, glow, lerp, rng, sheet, taperTube, TAU, time, turned, V } from './kit.js';
import { visit } from './visit.js';
import { nice } from './rites.js';

const R = 4.3, TABLE = V(0.35, 0.76, 0.95), DAIS = V(0.75, 0.34, -2.35), DOOR = 0.31, ARCH = -2.02, BAYS = [2.2, 3.553, 6];
const round = (a, r = R, y = 0) => V(Math.sin(a) * r, y, Math.cos(a) * r);
const NAMES = ['Aries', 'Taurus', 'Gemini', 'Cancer', 'Leo', 'Virgo', 'Libra', 'Scorpio', 'Sagittarius', 'Capricorn', 'Aquarius', 'Pisces'];
// the signs, drawn as lines so every device shows the same ones (24 by 24)
const SIGNS = [
  'M12 21V9C12 4 9 3 7 3S3 5 4 8M12 9c0-5 3-6 5-6s4 2 3 5', 'M5 3c1 4 4 5 7 5s6-1 7-5M18 14.5a6 6 0 1 1-12 0 6 6 0 0 1 12 0', 'M5 3c4 2 10 2 14 0M5 21c4-2 10-2 14 0M9 4.5v15M15 4.5v15',
  'M10 10a3 3 0 1 1-6 0 3 3 0 0 1 6 0M4 10C5 4 15 3 20 6M20 14a3 3 0 1 1-6 0 3 3 0 0 1 6 0M20 14C19 20 9 21 4 18', 'M10 14a3 3 0 1 1-6 0 3 3 0 0 1 6 0M9 12C4 6 8 3 12 3s7 4 4 9-3 9 4 8',
  'M3 5c2 0 2 2 2 3v9M5 8c0-4 5-4 5 0v9M10 8c0-4 5-4 5 0v9c0 2 2 4 4 4M15 11c3-4 6 0 4 3s-5 5-7 6', 'M3 20h18M3 16h6c-3-2-4-5-2-8s8-3 10 0 1 6-2 8h6', 'M3 5c2 0 2 2 2 3v9M5 8c0-4 5-4 5 0v9M10 8c0-4 5-4 5 0v8c0 3 2 4 5 3M18 16l3 3-3 3',
  'M4 20L20 4M11 4h9v9M6 11l7 7', 'M3 5c3 0 3 3 3 5v6M6 9c0-5 6-5 6 0v7c0 3-1 5-3 5M12 15a3.5 3.5 0 1 1 3.5 3.5c-2 0-3.5-1.5-3.5-3.5', 'M3 10l4-3 3 3 4-3 3 3 4-3M3 17l4-3 3 3 4-3 3 3 4-3', 'M6 3c4 5 4 13 0 18M18 3c-4 5-4 13 0 18M4 12h16',
];
const MARKS = { sun: 'M20 12a8 8 0 1 1-16 0 8 8 0 0 1 16 0M12.6 12a.6.6 0 1 1-1.2 0 .6.6 0 0 1 1.2 0', moon: 'M15 3a9 9 0 1 0 0 18 11 11 0 0 1 0-18', rising: 'M12 21V4M5 11l7-7 7 7M4 21h16' };
const draw = (g, path, x, y, size, width = 1.7) => { g.save(); g.translate(x, y); g.scale(size / 24, size / 24); g.translate(-12, -12); g.lineWidth = width; g.lineCap = g.lineJoin = 'round'; g.stroke(new Path2D(path)); g.restore(); };
const glyph = (path, color) => canvasTexture(96, 96, (g) => { g.strokeStyle = color; g.shadowColor = color; g.shadowBlur = 12; draw(g, path, 48, 48, 60, 1.9); });

async function build(w) {
  const { root, add, std, mats, leaf } = w, pale = { color: '#e3d3c4', moss: 0.24 }, cut = w.planar, stone = mats.masonry;
  const stair = (z) => -1.5 * clamp((z - 4.95) / 3.3);
  w.land({ paths: [[[0.7, 18], [-0.5, 14], [0.4, 10.5], [0, 8], [0, 5], [0, 0]]], width: 1.1, clear: [[0, 0, 4.7]], size: 46, rise: 0, rough: 0.5, soil: '#5c4a45', moss: '#5a6b3a', deep: '#3c4b34', litter: '#6d5547', pathColor: '#6f5f5a', seed: 22,
    shape: (x, z, y) => {
      const r = Math.hypot(x, z), side = ease((Math.abs(x) - 1.5) / 1.6), hill = -ease((r - 5) / 8) * 2.6 + (fbm(x * 0.5 + 3, z * 0.5) - 0.5) * 1.1 * ease((r - 5) / 2);
      const front = z > 4.6 ? stair(z) : 0, far = -ease((r - 14) / 16) * 9 * ease((6 - z) / 14);
      return lerp(front, z > 8.2 ? -1.5 + y : lerp(hill, Math.max(hill, front - 0.1), 0.55), r < 4.9 && z < 4.9 ? 0 : side) + far;
    } });

  // Amanda’s portrait stands on an easel at the guide hotspot behind the reading desk.
  const easel = w.group([1.33, 0.02, -0.55], -0.29), frame = w.group([0, 0.98, 0], 0, easel);
  frame.name = 'Amanda, Star Observatory guide';
  frame.rotation.x = -0.07;
  add(w.join([[-0.09, -0.4, -0.05, 0.03], [0.09, 0.4, -0.05, 0.03], [0, 0, -0.07, -0.52]].map(([top, foot, back, out], i) => taperTube([V(top, 1.74, back), V(lerp(top, foot, 0.5), 0.86, lerp(back, out, 0.5) - 0.045), V(foot, 0, out)], [0.019, 0.026, 0.021], { seg: 5, round: 7, seed: i + 3 }))), mats.dark, { to: easel });
  add(new THREE.BoxGeometry(0.94, 0.045, 0.13), mats.dark, { to: easel, at: [0, 0.445, 0.055] });
  for (const [y, wide, high] of [[0.5, 0.86, 0.05], [-0.5, 0.86, 0.05]]) add(new THREE.BoxGeometry(wide, high, 0.075), std({ color: '#c9963f', metalness: 0.46, roughness: 0.4 }), { to: frame, at: [0, y, 0] });
  for (const x of [-0.405, 0.405]) add(new THREE.BoxGeometry(0.05, 1.05, 0.075), std({ color: '#c9963f', metalness: 0.46, roughness: 0.4 }), { to: frame, at: [x, 0, 0] });
  add(new THREE.BoxGeometry(0.8, 0.98, 0.04), mats.dark, { to: frame, at: [0, 0, -0.01] });
  const portrait = new THREE.TextureLoader().load(new URL('../../../art/guides/amanda-observatory.webp',import.meta.url).href);
  portrait.colorSpace = THREE.SRGBColorSpace;
  const picture = new THREE.Mesh(new THREE.PlaneGeometry(.76,.95),new THREE.MeshBasicMaterial({map:portrait,toneMapped:false}));
  picture.position.z=.032;
  picture.userData.picture = 'art/guides/amanda-observatory.webp';
  frame.add(picture);

  // ---- the round wall, with its door, windows, side arch and open colonnade -------------------------------------------------------------
  const holes = [{ a: 0, half: 1.22, base: -1, spring: 1.72 }, { a: ARCH, half: 0.66, base: -1, spring: 1.75 }, ...[0.86, 1.34, -0.86, -1.34].map((a) => ({ a, half: 0.34, base: 0.95, spring: 1.7 }))];
  const turnTo = (a, b) => { let d = a - b; while (d > Math.PI) d -= TAU; while (d < -Math.PI) d += TAU; return d; };
  const inBays = (a) => { const t = a < 0 ? a + TAU : a; return t > BAYS[0] && t < BAYS[1]; };
  const open = (a, y, half, high) => {
    for (const q of holes) { const d = Math.max(0, Math.abs(turnTo(a, q.a)) * R - half * 0.7); if (y + high > q.base && (y < q.spring ? d < q.half : Math.hypot(d, Math.max(0, y - high * 0.5 - q.spring)) < q.half + 0.12)) return true; }
    return inBays(a) && y - high < 2.4;
  };
  add(cut(w.wall({ from: -Math.PI, to: Math.PI, y0: -0.4, y1: 3.02, row: 0.285, long: 0.5, deep: 0.46, radius: R, seed: 4, ...pale, skip: open })), stone);
  const cap = []; for (let i = 0; i < 46; i++) { const a = (i / 46) * TAU; cap.push(w.block((TAU * R) / 46 - 0.012, 0.15, 0.7, 200 + i, { ...pale, moss: 0.62 }).rotateY(a).translate(Math.sin(a) * R, 3.09, Math.cos(a) * R)); }
  add(cut(w.join(cap)), stone);
  for (const [i, q] of holes.entries()) {
    const g = w.group(round(q.a, R, q.spring), q.a), big = q.half > 0.5;
    add(cut(w.arch({ r: q.half, thick: big ? 0.3 : 0.2, deep: 0.6, n: big ? 15 : 9, seed: 40 + i * 20, ...pale, key: big ? 0.07 : 0.03 })), stone, { to: g });
    if (big) { const post = []; for (const s of [-1, 1]) for (let j = 0; j < 6; j++) post.push(w.block(0.3, 0.3, 0.6, 70 + i * 13 + j * 2 + s, pale).translate(s * (q.half + 0.15), -0.15 - j * 0.3, 0)); add(cut(w.join(post)), stone, { to: g }); }
    else add(cut(w.block(0.95, 0.12, 0.62, 90 + i, pale)), stone, { to: g, at: [0, q.base - q.spring - 0.02, 0] });
  }
  {
    const [a0, a1, n] = BAYS, step = (a1 - a0) / n, col = [], bal = [], shaft = [[0.15, 0], [0.15, 0.1], [0.115, 0.14], [0.105, 0.3], [0.1, 1.5], [0.098, 1.78], [0.125, 1.84], [0.16, 1.9], [0.16, 1.98]];
    for (let i = 0; i <= n; i++) { const p = round(a0 + i * step); col.push(w.round(shaft, { ...pale, seed: 3 + i, sides: 20, smooth: 2 }).translate(p.x, 0.02, p.z)); }
    for (let i = 0; i < n; i++) {
      const a = a0 + (i + 0.5) * step;
      add(cut(w.arch({ r: (step * R) / 2 - 0.1, thick: 0.2, deep: 0.42, n: 9, seed: 300 + i * 11, ...pale })), stone, { to: w.group(round(a, R, 2.0), a) });
      for (let j = 0; j < 5; j++) { const p = round(a0 + (i + (j + 0.5) / 5) * step); bal.push(w.round([[0.05, 0], [0.04, 0.06], [0.062, 0.2], [0.035, 0.42], [0.05, 0.52]], { ...pale, seed: j, sides: 10, smooth: 2 }).translate(p.x, 0.12, p.z)); }
    }
    const between = []; for (let i = 0; i <= n; i++) { const a = a0 + i * step; between.push(w.block(0.34, 0.2, 0.4, 400 + i, pale).rotateY(a).translate(Math.sin(a) * R, 2.36, Math.cos(a) * R), w.block(0.2, 0.28, 0.4, 420 + i, pale).rotateY(a).translate(Math.sin(a) * R, 2.14, Math.cos(a) * R)); }
    add(cut(w.join(between)), stone);
    add(w.join(col), stone);
    add(w.join(bal), stone);
    const rail = []; for (let i = 0; i < n * 2; i++) for (const [y, h] of [[0.06, 0.13], [0.7, 0.12]]) { const a = a0 + ((i + 0.5) * step) / 2; rail.push(w.block((step * R) / 2 - 0.01, h, 0.3, i + y * 99, pale).rotateY(a).translate(Math.sin(a) * R, y, Math.cos(a) * R)); }
    add(cut(w.join(rail)), stone);
  }

  // ---- the floor, the dais, the stairs ---------------------------------------------------------------------------------------------------
  add(new THREE.CircleGeometry(R, 64).rotateX(-Math.PI / 2), std({ color: '#4e403a', roughness: 1 }), { at: [0, 0.002, 0], cast: false });
  w.flags([-4.2, 4.2, -4.2, 4.6], (x, z) => Math.hypot(x, z) < 4.15 && Math.hypot(x - DAIS.x, z - DAIS.z) > 1.35 && Math.hypot(x - TABLE.x, z - TABLE.z) > 1.8, { step: 0.5, size: [0.25, 0.3], seed: 33, tone: '#f0ddcc', lift: 0.012 });
  for (const [r, y, s] of [[1.75, 0.09, 1], [1.32, 0.26, 2]]) { const n = Math.round(r * 8), l = []; for (let i = 0; i < n; i++) { const a = (i / n) * TAU; l.push(w.block((TAU * r) / n - 0.02, 0.17, 0.5, s * 50 + i, pale).rotateY(a).translate(Math.sin(a) * (r - 0.22), y, Math.cos(a) * (r - 0.22))); } add(cut(w.join(l)), stone, { at: [DAIS.x, 0, DAIS.z] }); add(cut(w.round([[r - 0.4, y + 0.08], [0, y + 0.081]], { ...pale, smooth: 0 }).toNonIndexed()), stone, { at: [DAIS.x, 0, DAIS.z] }); }
  const steps = []; for (let i = 0; i < 9; i++) { const z = 4.95 + i * 0.37; for (let j = 0; j < 3; j++) steps.push(w.block(1.02, 0.2, 0.44, i * 7 + j, { ...pale, moss: 0.42 }).translate(-1.06 + j * 1.06 + Math.sin(i * 5) * 0.04, stair(z + 0.18) + 0.04, z)); }
  add(cut(w.join(steps)), stone);
  w.flags([-1.6, 1.6, 8.3, 16], (x, z, j) => w.pathDistance(x, z) < 0.95 + j * 0.4, { step: 0.62, size: [0.3, 0.39], seed: 61, tone: '#e0d0cc' });

  // ---- the rug and the table ---------------------------------------------------------------------------------------------------------------
  add(new THREE.CircleGeometry(1.95, 64).rotateX(-Math.PI / 2), std({ roughness: 1, map: canvasTexture(512, 512, (g, W) => {
    const r = rng(5), c = W / 2;
    g.fillStyle = '#5e2436'; g.fillRect(0, 0, W, W);
    for (const [k, col, wide] of [[0.96, '#b98a52', 8], [0.9, '#3d1626', 22], [0.82, '#b98a52', 5], [0.5, '#b98a52', 5], [0.44, '#40182a', 16]]) { g.strokeStyle = col; g.lineWidth = wide; g.beginPath(); g.arc(c, c, c * k, 0, TAU); g.stroke(); }
    g.fillStyle = '#c79a5e';
    for (let i = 0; i < 28; i++) { g.save(); g.translate(c, c); g.rotate((i / 28) * TAU); g.beginPath(); g.ellipse(c * 0.66, 0, 26, 8, 0, 0, TAU); g.fill(); g.beginPath(); g.arc(c * 0.9, 0, 4, 0, TAU); g.fill(); g.restore(); }
    for (let i = 0; i < 9000; i++) { g.fillStyle = r() < 0.5 ? 'rgba(0,0,0,.1)' : 'rgba(255,220,180,.07)'; g.fillRect(r() * W, r() * W, 3, 1.4); }
  }) }), { at: [TABLE.x, 0.05, TABLE.z], cast: false });
  add(turned([[0, 0], [1.2, 0], [1.25, 0.018], [1.25, 0.045], [1.22, 0.06], [0, 0.06]], 72, 0), std({ roughness: 0.34, map: canvasTexture(1024, 1024, (g, W) => {
    // (a lathe's paint runs round it, so the boards are laid by hand on the disc below; this one is for the edge)
    g.fillStyle = '#5a3219'; g.fillRect(0, 0, W, W);
  }) }), { at: [TABLE.x, TABLE.y - 0.06, TABLE.z] });
  const boards = canvasTexture(1024, 1024, (g, W) => {
    const r = rng(17);
    for (let i = 0; i < 8; i++) { const y = (i / 8) * W, f = g.createLinearGradient(0, y, 0, y + W / 8), base = ['#6f3f20', '#7a4826', '#64371b', '#83502b'][i % 4]; f.addColorStop(0, base); f.addColorStop(1, '#5a3018'); g.fillStyle = f; g.fillRect(0, y, W, W / 8); }
    for (let i = 0; i < 1500; i++) { const y = r() * W, x = r() * W, l = r.in(60, 340); g.strokeStyle = r.pick(['#3a1d0d', '#8e5a32', '#4a2713', '#a36d40']); g.globalAlpha = r.in(0.06, 0.28); g.lineWidth = r.in(0.7, 3); g.beginPath(); g.moveTo(x, y); g.bezierCurveTo(x + l * 0.3, y + r.in(-5, 5), x + l * 0.7, y + r.in(-5, 5), x + l, y + r.in(-3, 3)); g.stroke(); }
    g.globalAlpha = 1; g.fillStyle = '#25110a'; for (let i = 1; i < 8; i++) g.fillRect(0, (i / 8) * W - 2, W, 3.5);
  });
  add(new THREE.CircleGeometry(1.215, 72).rotateX(-Math.PI / 2), std({ map: boards, roughness: 0.5, color: '#cdbfba' }), { at: [TABLE.x, TABLE.y + 0.002, TABLE.z], cast: false });
  add(turned([[0.5, 0], [0.48, 0.05], [0.2, 0.11], [0.12, 0.2], [0.17, 0.34], [0.1, 0.5], [0.16, 0.62], [0.4, 0.7]], 30), mats.dark, { at: [TABLE.x, 0.03, TABLE.z] });
  const on = (x, z, y = 0) => V(TABLE.x + x, TABLE.y + y, TABLE.z + z);
  const lamp = w.tableLamp(on(0.92, -0.42), { scale: 1.05, strength: 3.2, reach: 6.5, shadow: !w.phone });
  w.jug(on(0.46, -0.78), { scale: 0.9, kinds: ['lilac', 'white'] });
  for (const [c, y, t, yaw] of [['#33523f', 0, 0.045, 0.2], ['#7b4a2a', 0.045, 0.035, -0.12]]) { const b = w.group(on(0.74, -0.06, y), yaw); add(new THREE.BoxGeometry(0.32, t * 0.76, 0.22), std({ color: '#e3d2ac' }), { to: b, at: [0.006, t / 2, 0] }); for (const s of [0, 1]) add(new THREE.BoxGeometry(0.34, t * 0.12, 0.24), std({ color: c, roughness: 0.6 }), { to: b, at: [0, s * t * 0.94 + t * 0.03, 0] }); add(new THREE.BoxGeometry(0.012, t, 0.24), std({ color: c, roughness: 0.6 }), { to: b, at: [-0.166, t / 2, 0] }); }
  w.candle(on(-0.86, -0.5), { high: 0.13, strength: 0.7 });

  // the zodiac wheel: an enamelled brass plate that turns
  const wheel = w.group(on(-0.22, 0.12, 0.004), 0), face = canvasTexture(1024, 1024, (g, W) => {
    const c = W / 2, f = g.createRadialGradient(c, c, 20, c, c, c);
    f.addColorStop(0, '#2b2c66'); f.addColorStop(0.6, '#1a1c47'); f.addColorStop(1, '#131436');
    g.fillStyle = f; g.fillRect(0, 0, W, W);
    const r = rng(8); for (let i = 0; i < 260; i++) { const a = r() * TAU, d = Math.sqrt(r()) * c * 0.56; g.globalAlpha = r.in(0.3, 1); g.fillStyle = '#f7e6bd'; g.beginPath(); g.arc(c + Math.cos(a) * d, c + Math.sin(a) * d, r.in(0.8, 2.6), 0, TAU); g.fill(); }
    g.globalAlpha = 1; g.strokeStyle = '#d9ab58';
    for (const [k, wide] of [[0.97, 14], [0.6, 6], [0.2, 4]]) { g.lineWidth = wide; g.beginPath(); g.arc(c, c, c * k, 0, TAU); g.stroke(); }
    for (let i = 0; i < 12; i++) { g.save(); g.translate(c, c); g.rotate(((i + 0.5) / 12) * TAU); g.lineWidth = 4; g.beginPath(); g.moveTo(0, -c * 0.6); g.lineTo(0, -c * 0.96); g.stroke(); g.restore(); g.save(); g.translate(c, c); g.rotate((i / 12) * TAU); g.strokeStyle = '#f4cf86'; draw(g, SIGNS[i], 0, -c * 0.78, 110, 1.9); g.strokeStyle = '#d9ab58'; g.restore(); }
    g.fillStyle = '#f0c877'; g.beginPath(); for (let i = 0; i < 32; i++) { const a = (i / 32) * TAU - Math.PI / 2, d = c * (i % 4 === 0 ? 0.52 : i % 2 === 0 ? 0.36 : 0.16); g.lineTo(c + Math.cos(a) * d, c + Math.sin(a) * d); } g.closePath(); g.globalAlpha = 0.85; g.fill(); g.globalAlpha = 1;
  });
  add(turned([[0, 0], [0.43, 0], [0.45, 0.01], [0.44, 0.026], [0.42, 0.022], [0, 0.02]], 64, 0), mats.brass, { to: wheel });
  const dial = add(new THREE.CircleGeometry(0.42, 64).rotateX(-Math.PI / 2), std({ map: face, roughness: 0.35, metalness: 0.15, emissive: '#ffffff', emissiveMap: face, emissiveIntensity: 0.22 }), { to: wheel, at: [0, 0.0235, 0], cast: false });
  add(new THREE.ConeGeometry(0.022, 0.07, 3).rotateX(Math.PI / 2).rotateY(Math.PI), mats.brass, { to: wheel, at: [0, 0.035, -0.46] });

  // paper, pencil and the notes already kept, as a small stack
  const paper = w.once('paper', () => std({ color: '#efe1c4', side: THREE.DoubleSide, roughness: 0.95 }));
  for (const [x, z, t, y] of [[0.46, 0.5, 0.34, 0.004], [0.4, 0.46, 0.12, 0.007], [0.43, 0.53, -0.08, 0.01]]) add(sheet(6, 6, (u, v, q) => q.set((u - 0.5) * 0.36, 0.006 * Math.sin(u * 5 + v * 4) + 0.004, (v - 0.5) * 0.26)), paper, { at: on(x, z, y), turn: [0, t, 0] });
  add(w.join([new THREE.CylinderGeometry(0.0075, 0.0075, 0.2, 6).rotateZ(Math.PI / 2), new THREE.ConeGeometry(0.0075, 0.025, 6).rotateZ(-Math.PI / 2).translate(0.112, 0, 0)]), std({ color: '#4b2d5c', roughness: 0.5 }), { at: on(0.5, 0.5, 0.027), turn: [0, 0.55, 0] });

  // chairs, one with the green throw
  const mine = w.chair(V(-0.95, 0.03, 1.62), Math.PI - 0.85, { arms: false, scale: 1.04 });
  w.throwOver([[0, 0.5, -0.44], [0, 0.82, -0.4], [0, 1.045, -0.335], [0, 0.98, -0.28], [0, 0.72, -0.24], [0, 0.5, -0.17]], [1, 0, 0], 0.44, w.knit('#37543a', '#4d6e4b', '#25402b'), { to: mine, fringe: '#5c7c55' });
  w.chair(V(1.5, 0.03, 0.0), -1.3, { scale: 1.02 });

  // ---- shelves ---------------------------------------------------------------------------------------------------------------------------------
  const shelf = (a, seed, wide = 1.15) => {
    const g = w.group(round(a, R - 0.42), a + Math.PI), list = [], books = [], r = rng(seed);
    for (const s of [-1, 1]) list.push(w.block(0.07, 2.3, 0.32, 4 + s).translate(s * wide * 0.5, 1.15, 0));
    for (let i = 0; i < 6; i++) { const y = 0.16 + i * 0.42; list.push(w.block(wide, 0.045, 0.34, 9 + i).translate(0, y, 0)); if (i < 5) w.bookRow(books, r, -wide / 2 + 0.06, wide / 2 - 0.05, y + 0.022, 0.02, { tall: [0.22, 0.33], gaps: i === 3 ? [[-0.1, 0.16]] : i === 1 ? [[0.2, 0.36]] : [] }); }
    const wood = w.join(list), c = wood.attributes.color; for (let i = 0; i < c.count; i++) c.setXYZ(i, 1, 1, 1);
    add(wood, w.mats.dark, { to: g });
    add(w.join(books), w.bookMat(), { to: g });
    g.updateMatrixWorld(true);
    return g;
  };
  const left = shelf(-2.46, 71), right = shelf(1.93, 73);
  add(new THREE.SphereGeometry(0.1, 28, 20), std({ color: '#5a6fae', roughness: 0.25, metalness: 0.2, emissive: '#26306a', emissiveIntensity: 0.4 }), { to: left, at: [0.03, 1.56, 0.05] });
  add(turned([[0.07, 0], [0.05, 0.015], [0.018, 0.03], [0.02, 0.05]], 20), mats.brass, { to: left, at: [0.03, 1.442, 0.05] });

  // ---- the telescope --------------------------------------------------------------------------------------------------------------------------------
  const scope = w.group([DAIS.x, DAIS.y, DAIS.z], 0), legs = [];
  for (let i = 0; i < 3; i++) { const a = (i / 3) * TAU + 0.5; legs.push(taperTube([V(Math.sin(a) * 0.05, 0.92, Math.cos(a) * 0.05), V(Math.sin(a) * 0.24, 0.48, Math.cos(a) * 0.24), V(Math.sin(a) * 0.44, 0, Math.cos(a) * 0.44)], [0.03, 0.028, 0.02], { seg: 8, round: 8 })); }
  add(w.join(legs), mats.dark, { to: scope });
  add(w.join([turned([[0.1, 0.4], [0.11, 0.42], [0.1, 0.44]], 24, 0), turned([[0.07, 0.86], [0.085, 0.9], [0.075, 0.97], [0.04, 1.0], [0.035, 1.1]], 24), ...[-1, 1].map((s) => new THREE.BoxGeometry(0.02, 0.24, 0.06).translate(s * 0.115, 1.2, 0)), new THREE.BoxGeometry(0.25, 0.025, 0.06).translate(0, 1.09, 0)]), mats.brass, { to: scope });
  const tube = w.group([0, 1.25, 0], 0, scope), gold = std({ color: '#d6a04a', metalness: 0.5, roughness: 0.3, emissive: '#5a380c', emissiveIntensity: 0.5 });
  add(turned([[0, -0.86], [0.03, -0.86], [0.034, -0.82], [0.026, -0.79], [0.03, -0.66], [0.048, -0.65], [0.05, -0.42], [0.062, -0.41], [0.064, -0.36], [0.082, -0.35], [0.084, 0.5], [0.1, 0.51], [0.1, 0.56], [0.09, 0.57], [0.096, 0.78], [0.112, 0.79], [0.112, 0.84], [0.1, 0.84], [0.098, 0.8], [0, 0.8]], 40, 0), gold, { to: tube });
  add(turned([[0.02, -0.5], [0.02, -0.08], [0.026, -0.07], [0.026, 0.0], [0, 0]], 18, 0), gold, { to: tube, at: [0, 0, 0.125] });
  add(new THREE.CylinderGeometry(0.02, 0.02, 0.27, 14).rotateZ(Math.PI / 2), gold, { to: tube });
  for (const s of [-1, 1]) add(new THREE.CylinderGeometry(0.045, 0.045, 0.025, 20).rotateZ(Math.PI / 2), gold, { to: tube, at: [s * 0.145, 0, 0] });
  tube.rotation.set(-1.02, 0, 0);
  scope.rotation.y = -0.62;

  // ---- the sky wheel: the signs stand in the sky beyond the colonnade ------------------------------------------------------------------------------------
  const sky = w.group([0.8, 8.5, -7.6]), RING = 3.15, gild = '#f3cb84', lines = [], at = (deg, r = RING) => { const a = (deg / 360) * TAU; return V(-Math.cos(a) * r, -Math.sin(a) * r, 0); };
  sky.rotation.x = 0.55;
  const line = new THREE.MeshBasicMaterial({ color: gild, transparent: true, opacity: 0, depthWrite: false, fog: false });
  for (const [r, t] of [[RING + 0.42, 0.012], [RING - 0.42, 0.009]]) lines.push(new THREE.TorusGeometry(r, t, 6, 120));
  for (let i = 0; i < 12; i++) { const a = at(i * 30, RING), b = new THREE.BoxGeometry(0.84, 0.01, 0.01); b.rotateZ(Math.atan2(a.y, a.x)); b.translate(a.x, a.y, 0); lines.push(b); }
  add(w.join(lines), line, { to: sky, cast: false, get: false });
  const marks = NAMES.map((n, i) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glyph(SIGNS[i], gild), transparent: true, opacity: 0, depthWrite: false, fog: false })); s.position.copy(at(i * 30 + 15)); s.scale.setScalar(0.62); sky.add(s); return s; });
  const bodies = Object.entries(MARKS).map(([key, path], i) => { const color = ['#ffd27a', '#dfe4ff', '#ffb3c9'][i], s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glyph(path, color), transparent: true, opacity: 0, depthWrite: false, fog: false })), g = glow(V(), 1.7, color, 0), l = new THREE.Mesh(new THREE.BoxGeometry(1, 0.012, 0.012).translate(0.5, 0, 0), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0, depthWrite: false, fog: false })); s.scale.setScalar(0.62); sky.add(s, g, l); return { key, s, g, l, on: 0, want: 0 }; });

  // ---- what grows on it and round it --------------------------------------------------------------------------------------------------------------------------
  const ivyC = '#6b8741', rim = (a0, a1, r = R - 0.3, y = 3.1) => Array.from({ length: 10 }, (_, i) => round(lerp(a0, a1, i / 9), r, y + Math.sin(i * 2.3) * 0.06));
  const inward = (p) => V(-p.x, 0.5, -p.z).normalize(), outward = (p) => V(p.x, 0.5, p.z).normalize();
  for (const [s, a0, a1] of [[3, -2.9, -1.5], [4, 1.5, 2.6], [5, 2.6, 3.6]]) w.climb(s, rim(a0, a1), inward, { size: 0.13, every: 0.009, spread: 0.22, color: ivyC });
  for (const [s, a0, a1] of [[6, -1.5, -0.1], [7, 0.1, 1.5], [8, -0.9, 0.3]]) w.climb(s, rim(a0, a1, R + 0.34), outward, { size: 0.15, every: 0.012, spread: 0.26, color: ivyC });
  for (const [s, a, r, f] of [[11, -2.22, R - 0.3, inward], [12, -2.72, R - 0.26, inward], [13, 2.12, R - 0.3, inward], [14, 0.46, R + 0.3, outward], [15, -0.46, R + 0.3, outward], [16, -1.1, R + 0.3, outward], [17, 1.1, R + 0.3, outward]]) w.climb(s, [round(a, r, 0.05), round(a + 0.05, r, 0.9), round(a - 0.04, r, 1.9), round(a + 0.02, r, 3.05)], f, { size: 0.12, every: 0.018, spread: 0.16, color: ivyC });
  const hang = []; for (const [a, l, r] of [[-2.3, 0.7, 3.95], [-2.1, 0.5, 3.95], [-1.85, 0.8, 3.95], [-2.75, 0.55, 3.95], [2.15, 0.6, 3.95], [2.5, 0.35, 3.95], [-0.42, 1.0, 4.7], [-0.32, 0.75, 4.72], [-0.2, 0.5, 4.72], [0.28, 0.6, 4.72], [0.38, 0.95, 4.72], [0.5, 0.7, 4.7], [-0.6, 0.8, 4.7], [0.95, 0.6, 4.7], [-1.0, 0.6, 4.7]]) { const p = round(a, r, 3.05); hang.push([p.x, p.y, p.z, l], [p.x + 0.12, p.y - 0.05, p.z + 0.05, l * 0.7]); }
  w.wisteria(hang);
  const green = leaf('spray', '#6f8a4c', { glow: 1.4 }), dusk = leaf('spray', '#59705f', { glow: 1.1 }), gilt = leaf('spray', '#97a04a', { glow: 1.8 });
  w.oldTree(31, [[-5.6, -1.8, 9.2], [-5.2, -0.4, 9.0], [-4.5, 1.2, 8.5], [-3.2, 2.6, 7.9], [-1.4, 3.5, 7.3], [0.6, 3.9, 7.0]], [0.6, 0.46, 0.36, 0.24, 0.12, 0.03], { leaves: gilt, size: 0.4, roots: 8, moss: 0.6, limbs: [[0.4, [-1.5, 1.7, 0.2], 0.18], [0.6, [0.4, 1.2, 0.8], 0.09], [0.78, [0.9, 0.5, 0.6], 0.05]], clumps: [[-5.9, 4.0, 8.6, 1.3, 120], [-3.8, 4.0, 8, 1, 100], [-2, 4.2, 7.4, 0.9, 80], [-0.4, 4.3, 7.1, 0.7, 56], [0.8, 3.9, 7, 0.45, 30]] });
  w.woods({ seed: 61, count: 70, tries: 3000, from: 10, to: 34, apart: 2, size: [0.55, 0.95], avoid: (x, z) => (Math.abs(x) < 4 && z > 0) || (z < -2 && Math.abs(x + z * 0.1) < 12 && Math.hypot(x, z) < 17), mix: [['oak', dusk, 5], ['young', green, 2]] });
  for (const [x, z, s] of [[5.2, 4.9, 0.9], [-5.6, 4.4, 0.9], [-5.4, 1.2, 1], [5.5, 2.0, 1], [-5.6, -3.0, 1.2], [-4.2, -4.9, 1.1], [4.6, -4.6, 1.1], [1.8, -6.0, 1], [-1.6, -6.1, 1.1]]) w.tree('bush', x, z, { leaves: x > 0 ? green : dusk, scale: s, seed: Math.round(x * 5 + 40) });
  w.rocks([[-2.5, 8.3, 0.75, 3], [2.5, 7.4, 0.6, 5], [3.4, 8.9, 1.15, 7], [-2.4, 10.2, 0.75, 9], [-3.6, 6.3, 0.9, 11], [4.4, 6.8, 0.9, 13], [2.4, 11.2, 0.5, 15], [-5.3, 5.9, 0.8, 17]], { tone: '#e9dce6', moss: 0.75 });
  w.ferns([[-1.9, 8.9, 0.6], [2.0, 8.6, 0.65], [-2.0, 6.6, 0.5], [2.1, 6.4, 0.5], [3.0, 10.3, 0.8], [-3.2, 11.2, 0.8], [2.6, 5.3, 0.5]], '#7c9a4a');
  w.spires([[-3.4, 10.4, 0.95, 'lupin', 8], [-1.9, 9.6, 0.5, 'lupin', 4], [2.0, 9.4, 0.5, 'lupin', 5], [-2.2, 7.4, 0.55, 'lupin', 5], [3.4, 7.6, 0.6, 'lupin', 5]], '#66804a');
  w.beds([[-1.75, 8.4, 'white'], [1.8, 8.0, 'white'], [2.1, 10.2, 'lilac', { count: 26, spread: 0.6 }], [-2.0, 5.6, 'white'], [2.1, 5.7, 'lilac'], [-1.8, 11.2, 'white', { count: 24, spread: 0.6 }], [1.75, 12, 'violet', { count: 24, spread: 0.6 }], [-3.0, 8.9, 'lilac', { count: 20, spread: 0.5 }]], '#718a4c');
  w.grass({ count: 8000, reach: 14, from: 5, color: '#68824a', size: [0.1, 0.24], gap: 0.2 });
  w.climb(21, [round(ARCH, 5, 0.02), round(ARCH - 0.1, 5.6, 0.0), round(ARCH + 0.1, 6.2, -0.3)], () => V(0, 1, 0.2), { size: 0.12, color: ivyC });

  // ---- light, sky, valley ------------------------------------------------------------------------------------------------------------------------------------------
  const SUN = V(-6.5, 0.35, -8.6);
  w.sky({ top: '#0b0f38', mid: '#312d78', low: '#5b4488', ground: '#2f2a58', clouds: '#8d5f96', cloudAmount: 0.24, stars: 1.5, milky: 1.3, sun: SUN, sunColor: '#8a3d24' });
  w.hills([[70, 15, '#6a4b86', 3, -9, 0.5], [52, 13, '#4b3c74', 7, -10, 0.7], [38, 11, '#352f5e', 11, -10.5, 0.9], [27, 8, '#2a2a4c', 17, -9.5, 1]], { sun: SUN, light: '#c98aa0' });
  w.mist([[-9, -2, -8, 15], [7, -2.4, -11, 16], [-14, -1.5, 0, 14], [12, -1.6, 1, 13], [-6, -1.3, 8, 7], [6.5, -1.2, 8, 8], [0, -2.6, -14, 18]], '#a795cf', 0.3);
  const doors = [[-1.75, 4.78], [1.75, 4.78]].map(([x, z], i) => w.lantern([x, 1.5, z], { scale: 1.1, strength: i ? 1.8 : 1.8, reach: 4 }));
  for (const [x, z] of [[-2.05, 6.0], [2.05, 6.0], [-2.1, 8.0]]) { const y = Math.max(w.ground(x, z), stair(z)); add(cut(w.join([w.block(0.42, 0.85, 0.42, x * 9 + z, pale).translate(0, 0.3, 0), w.block(0.52, 0.1, 0.52, x * 9 + z + 1, pale).translate(0, 0.76, 0)])), stone, { at: [x, y, z] }); w.lantern([x, y + 0.81, z], { scale: 1.15, light: false }); }
  w.lantern([-2.45, w.ground(-2.45, 10.2) + 0.78, 10.2], { scale: 1.7, strength: 4, reach: 6 });
  w.sunlight({ from: [-5, 4.4, -4.2], color: '#aab6ff', strength: 3, reach: 9, at: [0, 0.5, 1] });
  w.soft({ sky: '#6474c8', earth: '#5a3c2c', strength: 1.15, fill: '#ffbd8a', fillStrength: 1.35, from: [2, 4, 9] });
  // lamplight on the books, and a few petals off the wisteria
  w.flame(V(2.7, 1.7, -0.6), { color: '#ffae62', strength: 2.6, reach: 4.6, halo: 0 });
  w.petals([-4.5, 0.02, -4], [4.5, 3.4, 7], ['#cbb0f2', '#e8d8ff', '#a98be0'], { count: 44, size: 0.05, fall: 0.2, light: '#ffe6d2', shade: '#6f6cb0' });
  w.flame(V(-2.2, 2.2, -2.2), { strength: 1.5, reach: 5, halo: 0 });
  w.dust([[-4, 0.2, -4], [4, 3, 5]], { count: 110, color: '#ffe0a0', size: 0.018 });

  // ---- what turns and lights ------------------------------------------------------------------------------------------------------------------------------------------
  let dialTo = 0, sky01 = 0, skyWant = 0, picked = -1;
  const place = (b, deg) => { const p = at(deg, RING + 0.86), q = at(deg, RING + 0.42); b.s.position.copy(p); b.g.position.copy(p); b.l.position.copy(q); b.l.scale.x = 0.24; b.l.rotation.z = Math.atan2(p.y, p.x); };
  return {
    lamp, tube, scope, dial,
    /** The wheel in the sky, faint or lit. */
    sky(on) { skyWant = on ? 1 : 0; if (!on) for (const b of bodies) b.want = 0; },
    pick(i) { picked = i; if (i >= 0) { const to = (i / 12) * TAU; dialTo = to + Math.round((dial.rotation.y - to) / TAU) * TAU; } },
    /** Marks on the sky wheel: { sun, moon, rising } in degrees, or null for one that isn't known. */
    chart(c) { for (const b of bodies) { const v = c?.[b.key]; b.want = v ? 1 : 0; if (v) place(b, v.longitude); } },
    update(dt) {
      const k = Math.min(1, dt * 1.8), t = time.value;
      sky01 += (skyWant - sky01) * (calm ? 1 : k);
      dial.rotation.y += (dialTo - dial.rotation.y) * (calm ? 1 : Math.min(1, dt * 2.4));
      line.opacity = sky01 * 0.55;
      marks.forEach((s, i) => { const me = picked === i ? 1 : 0; s.material.opacity = sky01 * (0.62 + me * 0.38); s.scale.setScalar(0.6 + me * (0.34 + 0.04 * Math.sin(t * 2))); });
      for (const b of bodies) { b.on += (b.want - b.on) * (calm ? 1 : k); b.s.material.opacity = b.on; b.l.material.opacity = b.on * 0.8; b.g.material.opacity = b.on * (0.32 + 0.06 * Math.sin(t * 1.6)); }
      tube.rotation.x = -1.02 + sky01 * 0.12 + (calm ? 0 : Math.sin(t * 0.2) * 0.01);
      scope.rotation.y = -0.62 + sky01 * 0.42;
    },
  };
}

// ---- the site's chart, zodiac questions and notes ------------------------------------------------------------------------------------------------------------------------
const NOTES = 'garden-star-observations-v1', SITE = new URL('../../../', import.meta.url);
const ZODIAC = () => globalThis.GardenZodiacPrompts ?? [];
const loadNotes = () => { const rows = JSON.parse(localStorage.getItem(NOTES) || '[]'); if (!Array.isArray(rows)) throw new Error('notes'); return rows.filter((x) => typeof x?.id === 'string' && typeof x.text === 'string' && typeof x.date === 'string' && Number.isFinite(Date.parse(x.date))).slice(0, 40); };
const script = (src) => new Promise((yes, no) => { const s = document.createElement('script'); s.src = new URL(src, SITE); s.onload = yes; s.onerror = no; document.head.append(s); });
let engine = null, cities = null;
const astronomy = () => (engine ??= (globalThis.Astronomy ? Promise.resolve() : script('vendor/astronomy-engine-2.1.19.js')).then(() => globalThis.Astronomy).catch((e) => { engine = null; throw e; }));
const plain = (s) => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
const cityList = () => (cities ??= fetch(new URL('vendor/geonames-places.json', SITE)).then((r) => { if (!r.ok) throw new Error('cities'); return r.json(); }).then((rows) => rows.map((row) => ({ row, n: plain(row[0]), full: plain(`${row[0]} ${row[1]} ${row[2]} ${row[6]}`) }))).catch((e) => { cities = null; throw e; }));
const ROLES = {
  sun: ['Sun', 'In astrology, a lens on identity and what helps you feel most like yourself.'],
  moon: ['Moon', 'A lens on comfort, feelings, and what helps you feel supported.'],
  rising: ['Rising', 'The part of the zodiac rising in the east; a lens on how you meet what’s new.'],
};
// a question carried from the wheel or the chart to the notes
let carried = null;

visit({
  id: 'intuition', name: 'Star Observatory', short: 'the table', painted: '../observatory.html', sit: 'Climb to the dome', hello: 'Amanda’s portrait is by the table. Ask her a question or look through the telescope.',
  lines: ['Climbing the hill', 'Waiting for the stars'], background: '#2b2b62', fog: ['#38366f', 0.017], exposure: 1.14, finish: { warmth: 0.06, saturation: 1.1 }, build,
  lumina: { at: [-1.35, 0.05, -1.75], toward: [0, 3], sun: [-5, 4.4, -4.2], sunColor: '#c79be0', sky: '#6f6aa8', lamp: [0.9, 1.4, 0.3], lampStrength: 3.2 },
  roam: { from: [0.1, 9.6], face: [0, 0], at: [0, 2], reach: 8.8, eye: 2.8, light: 1.6, block: (x, z) => z < -1.1 && Math.hypot(x, z) > R - 0.5 },
  views: {
    far: { at: [0.5, 0.2, 17], to: [0, 1.1, 0], wide: 60 }, path: { at: [0.35, 0.3, 12.9], to: [0, 1.35, 0], wide: 62 },
    seat: { at: [0.1, 1.62, 3.15], to: [0.25, 1.15, -1.6], wide: 80 }, sky: { at: [0.55, 1.45, 1.35], to: [0.8, 7.9, -7.9], wide: 82 },
    wheel: { at: [0.13, 1.72, 1.95], to: [0.13, 0.76, 1.02], wide: 54 }, notes: { at: [0.7, 1.4, 2.3], to: [0.78, 0.76, 1.4], wide: 50 },
  },
  spots: ({ world, h, button, link, row, open }) => [
    { id: 'amanda', label: 'Ask Amanda', hint: 'Meet your guide', at: [1.43, 0.98, -0.48], hit: [1.33, 0.94, -0.55], size: [0.72, 1.65, 0.52], aura: 1.2, href: '../observatory.html#ask-amanda' },
    { id: 'telescope', label: 'Brass telescope', hint: 'See your birth sky', at: [0.75, 0.95, -2.35], hit: [0.75, 1.35, -2.4], size: [1.1, 1.7, 1.1], aura: 2, view: 'sky', title: 'A map of your birth sky',
      open(body) {
        world.sky(true);
        world.chart(null);
        body.append(row(link('Ask Amanda about the stars', '../observatory.html?from=sky#amanda'), link('Fly into the Cosmic Compass', './crossing.html')));
        astronomy().catch(() => {});
        const date = h('input', { type: 'date', min: '1900-01-01', max: new Date().toISOString().slice(0, 10), autocomplete: 'off' }), clock = h('input', { type: 'time', autocomplete: 'off' }), unknown = h('input', { type: 'checkbox' });
        const find = h('input', { type: 'search', placeholder: 'e.g. Kansas City', autocomplete: 'off', spellcheck: 'false' }), match = h('select', h('option', { value: '' }, 'Search first')), found = h('p.soft', { 'aria-live': 'polite' });
        const offset = h('select'), offsetBox = h('label.field', { hidden: true }, 'This local time occurred twice. Which offset was recorded?', offset), status = h('p.reader-status', { role: 'status' }), result = h('div');
        let shown = [], turn = 0;
        const clear = () => { offsetBox.hidden = true; offset.replaceChildren(); status.textContent = ''; };
        unknown.onchange = () => { clock.disabled = unknown.checked; clear(); };
        date.oninput = clock.oninput = match.onchange = clear;
        find.oninput = async () => {
          const me = ++turn, q = plain(find.value);
          shown = [];
          match.replaceChildren(h('option', { value: '' }, 'Choose a place'));
          clear();
          if (q.length < 2) { found.textContent = q ? 'Enter at least two letters.' : ''; return; }
          found.textContent = 'Finding places in the local city list…';
          try {
            const all = await cityList();
            if (me !== turn) return;
            const terms = q.split(/\s+|,/).filter(Boolean), hits = all.filter((c) => terms.every((t) => c.full.includes(t))).sort((a, b) => Number(b.n === q) - Number(a.n === q) || Number(b.n.startsWith(q)) - Number(a.n.startsWith(q)));
            shown = hits.slice(0, 16).map((c) => c.row);
            match.append(...shown.map((r, i) => h('option', { value: String(i) }, [r[0], r[1], r[2]].filter(Boolean).join(', '))));
            found.textContent = shown.length ? (hits.length > shown.length ? 'Showing the first 16 matches. Add a region to narrow down.' : 'Choose the city and region that match.') : 'No match. Try a nearby city in the same time zone, or enter coordinates on the full page.';
          } catch { if (me === turn) found.textContent = 'The city list couldn’t open. The full page also takes coordinates.'; }
        };
        const card = (key, position, signs = []) => {
          const [label, about] = ROLES[key], list = position ? [position.sign] : signs, box = h('li', h('b', label), h('p.ask', position ? `${position.sign} · ${position.degree.toFixed(1)}°` : list.length ? list.join(' or ') : 'Not calculated'), h('p.soft', about));
          for (const s of list) { const e = ZODIAC().find((x) => x[0] === s); if (!e) continue; const ask = e[key === 'moon' ? 4 : 3]; box.append(h('p', ask), row(button('Take this question to Notes', () => { carried = [`${label} · ${s}`, ask]; open('notes'); }, 'quiet'))); }
          if (!list.length) box.append(h('p', position === null && signs === null ? 'The eastern intersection is indeterminate at these inputs.' : 'A birth time is needed for a rising sign.'));
          return box;
        };
        const go = button('Show my birth sky', async () => {
          status.textContent = '';
          const model = globalThis.GardenStarChart;
          let engineNow;
          try { engineNow = await astronomy(); if (!model || !engineNow) throw new Error('engine'); } catch { status.textContent = 'The chart calculator didn’t load. The wheel on the table and your notes still work.'; return; }
          try {
            const spot = match.value !== '' ? shown[Number(match.value)] : null;
            if (!date.value || date.value > date.max) throw new RangeError('Enter a birth date between 1900 and today.');
            if (!spot) throw new RangeError('Choose the birthplace from the city results.');
            const [, , , lat, lon, zone] = spot;
            let cards, why;
            if (unknown.checked) {
              const d = model.signsForLocalDay(engineNow, date.value, zone), start = (s) => (s.length === 1 ? { longitude: NAMES.indexOf(s[0]) * 30 + 15 } : null);
              cards = [card('sun', null, d.sun), card('moon', null, d.moon), card('rising', null, [])];
              why = 'Birth time unknown. These are the possible Sun and Moon signs for that local date; no rising sign or degrees are shown.';
              world.chart({ sun: start(d.sun), moon: start(d.moon) });
            } else {
              if (!clock.value) throw new RangeError('Enter the local birth time, or select “I don’t know my birth time.”');
              const times = model.wallTimeChoices(date.value, clock.value, zone);
              if (!times.length) throw new RangeError('That local time did not occur in this time zone, usually because the clocks jumped. Check the recorded time or use the unknown-time option.');
              if (times.length > 1 && offsetBox.hidden) { offset.replaceChildren(h('option', { value: '' }, 'Choose the recorded offset'), ...times.map((t, i) => h('option', { value: String(i) }, `${model.offsetLabel(t.offset)}${i ? ' · second occurrence' : ' · first occurrence'}`))); offsetBox.hidden = false; }
              if (times.length > 1 && offset.value === '') { status.textContent = 'Choose the recorded time-zone offset first. If you don’t know it, you can use the date-only view.'; offset.focus(); return; }
              const t = times.length > 1 ? times[Number(offset.value)] : times[0], c = model.calculate(engineNow, t.stamp, lat, lon);
              cards = [card('sun', c.sun), card('moon', c.moon), card('rising', c.rising, c.rising ? [] : null)];
              why = `The positions use the local time and place you selected (${zone}, ${model.offsetLabel(t.offset)}). Look up: they are marked on the wheel in the sky. Pick a question that feels worth exploring.`;
              world.chart(c);
            }
            const head = h('h3', { tabindex: '-1' }, 'Your birth sky');
            form.hidden = true;
            result.replaceChildren(head, h('p', why), h('ul.kept', ...cards), row(button('Change the details', () => { result.replaceChildren(); form.hidden = false; world.chart(null); date.focus(); }, 'quiet')),
              h('p.reader-note', 'Tropical astrology; city centers are approximate and historical time-zone records can vary. The chart calculates sky positions; the meanings are symbolic.'));
            head.focus({ preventScroll: true });
            head.scrollIntoView({ block: 'nearest' });
          } catch (e) { status.textContent = e instanceof RangeError ? e.message : 'The chart could not be calculated from those details. Check the date and place, or explore the wheel on the table.'; }
        });
        const form = h('div', h('p', 'See where the Sun and Moon were, and which sign was rising, when you were born. Your details stay on this page: they aren’t sent anywhere or saved.'), h('div.pair', h('label.field', 'Birth date', date), h('label.field', 'Local birth time', clock)), h('label.tick', unknown, ' I don’t know my birth time'),
          h('label.field', 'Search for a birth city', find), h('label.field', 'Choose the exact city and region', match), found, offsetBox, row(go, link('Enter coordinates instead', '../observatory.html#birth-chart')), status);
        body.append(form, result);
        return () => { world.sky(false); world.chart(null); date.value = clock.value = find.value = ''; };
      } },
    { id: 'wheel', label: 'Zodiac wheel', hint: 'Turn it to a question', at: [0.0, 0.8, 1.35], hit: [0.13, 0.8, 1.07], size: [0.95, 0.16, 0.95], aura: 1.2, view: 'wheel', title: 'What catches your eye?',
      open(body) {
        let now = -1, other = false;
        const name = h('h3', ''), theme = h('p.soft', 'Turn the wheel by choosing a sign. You can keep one question or try another.'), ask = h('p.ask', { 'aria-live': 'polite' }), more = button('Another question', () => { other = !other; show(); }, 'quiet'), keep = button('Reflect on this in Notes', () => { carried = [ZODIAC()[now][0], ask.textContent]; open('notes'); });
        const show = () => { const z = ZODIAC()[now]; name.textContent = z[0]; theme.textContent = z[2]; ask.textContent = z[other ? 4 : 3]; more.hidden = keep.hidden = false; };
        more.hidden = keep.hidden = true;
        const grid = h('div.signs', { role: 'group', 'aria-label': 'Zodiac signs' });
        ZODIAC().forEach(([n], i) => { const b = h('button.sign', { type: 'button', 'aria-label': n, title: n, 'aria-pressed': 'false', html: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${SIGNS[i]}"/></svg>`, onclick: () => { now = i; other = false; for (const x of grid.children) x.setAttribute('aria-pressed', String(x === b)); world.pick(i); show(); } }); grid.append(b); });
        body.append(grid, name, theme, ask, row(keep, more), h('p.reader-note', 'These themes are symbolic. Choose a sign you’re curious about; it doesn’t have to be your own.'));
        return () => world.pick(-1);
      } },
    { id: 'notes', label: 'Observation Notes', hint: 'Read or keep a note here', at: [1.0, 0.8, 1.62], hit: [0.78, 0.8, 1.45], size: [0.5, 0.12, 0.4], aura: 0.9, view: 'notes', title: 'Observation Notes',
      open(body) {
        const from = carried, area = h('textarea', { rows: 4, maxlength: 1200, autocomplete: 'off', placeholder: 'A thought, a question, or what felt relevant today.' }), status = h('p.reader-status', { role: 'status' }), list = h('ul.kept'), prompt = h('p.ask', { hidden: !from }, from ? `${from[0]}: ${from[1]}` : '');
        carried = null;
        let topic = from ? from[0].slice(0, 75) : '';
        const fill = () => {
          let rows;
          try { rows = loadNotes(); } catch { list.replaceChildren(h('li', 'This browser couldn’t open saved notes.')); return; }
          list.replaceChildren(...rows.map((n) => {
            let sure = false;
            const gone = button('Remove note', () => { if (!sure) { sure = true; gone.textContent = 'Remove it for good?'; return; } try { localStorage.setItem(NOTES, JSON.stringify(loadNotes().filter((x) => x.id !== n.id))); fill(); status.textContent = 'Note removed.'; area.focus({ preventScroll: true }); } catch { status.textContent = 'This browser couldn’t remove the note.'; } }, 'quiet');
            gone.onblur = () => { sure = false; gone.textContent = 'Remove note'; };
            return h('li', h('time', { datetime: n.date }, nice(n.date)), n.topic ? h('b', n.topic) : null, h('p', n.text), gone);
          }));
        };
        const save = button('Keep my note', () => {
          const text = area.value.trim().slice(0, 1200);
          if (!text) { status.textContent = 'Write a few words first, or keep exploring.'; area.focus({ preventScroll: true }); return; }
          try {
            const rows = loadNotes();
            if (rows.length >= 40) { status.textContent = 'This browser has 40 Observation Notes. Remove one before adding another.'; return; }
            rows.unshift({ id: crypto.randomUUID?.() ?? String(Date.now()) + Math.random(), text, date: new Date().toISOString(), topic });
            localStorage.setItem(NOTES, JSON.stringify(rows));
            area.value = topic = '';
            prompt.hidden = true;
            status.textContent = 'Observation saved on this browser only.';
            fill();
          } catch { status.textContent = 'This browser couldn’t save the note. Your text is still here.'; }
        });
        body.append(h('p', 'What did you notice? Keep the question, not just the answer.'), prompt, h('label.field', 'Your observation', area), row(save), status, h('p.reader-note', 'Notes stay in this browser and don’t sync or appear in the Reflection Pool. Anyone using the same browser profile may be able to open them, so avoid private details on a shared device.'), list);
        fill();
      } },
  ],
});
