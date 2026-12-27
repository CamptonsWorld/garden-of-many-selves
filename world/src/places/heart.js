import {doorPicture} from './door-picture.js';
// The Heart of the Tree: the great hollow inside the Tree of Self, after the fairy door and star window of the Garden's
// Tree of Self painting. Every place in the Garden has a doorway here, with its name over it and a real way through
// behind it, so you can step from any one to any other.
// The rules it keeps: world/places/heart/design.md.
import * as THREE from '../../vendor/three/three.module.js';
import { calm, canvasTexture, ease, fbm, glow, glowTexture, lerp, pillow, rng, sheet, taperTube, TAU, time, tinted, V } from './kit.js';
import { visit, PLACES } from './visit.js';
import { hopAt, loadFairies, loadWild, stir } from '../garden/wild.js';
import { stepThrough, warm } from './step.js';

const R = 10.2, HIGH = 19, DOOR = { half: 1.02, spring: 1.95 };
const SECT = TAU / PLACES.length;
/** From the middle to the face of a doorway's frame, to the flat of the bark behind it, and how far its way runs on. */
const D = R - 0.35, PLANE = D + 0.18, WAY = 7.5;
/** What is cut out of the bark behind each frame (the frame hides its edge). */
const HOLE = { half: 1.2, top: 3.1 };
const FRAME = { half: 1.72, hole: 1.08, deep: 0.35 };
/** What each place's light and flowers are, for the way that leads to it. */
const MOOD = {
  self: ['#ffd9a0', 'white'], oracle: ['#c9a0ff', 'lavender'], grove: ['#bfe8a0', 'white'], pool: ['#9fd0ff', 'violet'], moon: ['#b9c8ff', 'lilac'], intuition: ['#9fb0ff', 'aster'],
  cove: ['#ffc17b', 'lilac'], water: ['#9fe8e0', 'white'], sun: ['#ffe08a', 'gold'], library: ['#ffc880', 'magnolia'], atlas: ['#ffc0d0', 'pink'], crypt: ['#a890d0', 'clematis'], labyrinth: ['#ffb080', 'lupin'],
};
/** The doorways, in the order the Garden's loop walks them; the first is the way back out to the island. */
const WAYS = PLACES.map(([id, name, href], i) => ({
  id, name, href, a: i * SECT, out: id === 'self', glow: MOOD[id]?.[0] ?? '#ffc873', flower: MOOD[id]?.[1] ?? 'violet',
  vista: `./places/vistas/${id === 'self' ? 'garden' : id}.webp`, painting: `../ui/thumbs/${id}-path.webp`,
  /** Where stepping through leads: on your feet, told that you came this way. */
  to: id === 'self' ? './index.html?out&via=heart' : `${href}?walk&via=heart`,
}));
const round = (a, r, y = 0) => [Math.sin(a) * r, y, Math.cos(a) * r];
/** A point given in a doorway's own terms: x to its left as you face it from the hall, y up, z out toward the middle. */
const local = (q, x, y, z) => { const s = Math.sin(q.a), c = Math.cos(q.a); return [s * D - c * x - s * z, y, c * D + s * x - c * z]; };
/** How far the living bark stands from the middle: ribbed between the doorways, drawing in overhead. */
const bark = (a, y) => R * (1 - 0.42 * ease(y / HIGH) ** 1.4) + 0.6 * Math.cos(a * PLACES.length) * (0.35 + 0.65 * ease(1 - y / 6)) + (fbm(Math.sin(a) * 3 + 5, y * 0.22, Math.cos(a) * 3) - 0.5) * 1.0;
/** ...and where the wall really is: flat behind each doorway and its sign, so frame and bark meet cleanly. */
function wallAt(a, y) {
  const da = a - Math.round(a / SECT) * SECT, s = PLANE * Math.tan(da);
  const k = (1 - ease((Math.abs(s) - 1.9) / 0.7)) * (1 - ease((y - 5.2) / 1.2));
  return lerp(bark(a, y), PLANE / Math.cos(da), k);
}

function archShape(half, spring) {
  const s = new THREE.Shape();
  s.moveTo(-half, 0); s.lineTo(-half, spring); s.absarc(0, spring, half, Math.PI, 0, true); s.lineTo(half, 0); s.lineTo(-half, 0);
  return s;
}
/** The hollow's wall as one skin, with an opening behind every doorway. Its columns fall exactly on the openings' edges. */
function shell() {
  const cols = [], rows = [-0.4, 0, 0.6, 1.2, 1.8, 2.4, HOLE.top, 3.6, 4.1, 4.6, 5.2, 5.8, 6.4];
  for (let y = 6.9; y < HIGH; y += 0.5) rows.push(y);
  rows.push(HIGH);
  const across = [-2.2, -1.75, -HOLE.half, -0.6, 0, 0.6, HOLE.half, 1.75, 2.2];
  for (let i = 0; i < PLACES.length; i++) { for (const s of across) cols.push(i * SECT + Math.atan(s / PLANE)); cols.push((i + 0.5) * SECT); }
  cols.push(cols[0] + TAU);
  const pos = [], uv = [], index = [], nc = cols.length;
  for (const y of rows) for (const a of cols) { const r = wallAt(a, y); pos.push(Math.sin(a) * r, y, Math.cos(a) * r); uv.push((a / TAU) * 14, ((y + 0.4) / (HIGH + 0.4)) * 7); }
  for (let j = 0; j < rows.length - 1; j++) for (let i = 0; i < nc - 1; i++) {
    const a = (cols[i] + cols[i + 1]) / 2, y = (rows[j] + rows[j + 1]) / 2, da = a - Math.round(a / SECT) * SECT;
    if (Math.abs(PLANE * Math.tan(da)) < HOLE.half && y < HOLE.top) continue; // the way through
    const k = j * nc + i;
    index.push(k, k + 1, k + nc, k + 1, k + nc + 1, k + nc);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}
/** A carved board: the place's name, and what you do there. */
function signTexture(name, line, tint) {
  return canvasTexture(1024, 360, (g, W, H) => {
    const q = rng(name.length * 7 + 3);
    g.fillStyle = '#5a3c22'; g.fillRect(0, 0, W, H);
    for (let i = 0; i < 140; i++) { g.strokeStyle = `rgba(${q() < 0.5 ? '30,18,8' : '150,104,60'},${q.in(0.06, 0.22)})`; g.lineWidth = q.in(1, 5); const y = q() * H; g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(W * 0.3, y + q.in(-9, 9), W * 0.7, y + q.in(-9, 9), W, y + q.in(-5, 5)); g.stroke(); }
    const edge = g.createLinearGradient(0, 0, 0, H); edge.addColorStop(0, 'rgba(255,220,160,.16)'); edge.addColorStop(0.5, 'rgba(0,0,0,0)'); edge.addColorStop(1, 'rgba(0,0,0,.34)');
    g.fillStyle = edge; g.fillRect(0, 0, W, H);
    g.strokeStyle = '#2c1b0d'; g.lineWidth = 16; g.strokeRect(8, 8, W - 16, H - 16);
    g.strokeStyle = '#d9b872'; g.lineWidth = 3; g.strokeRect(27, 27, W - 54, H - 54);
    for (const [x, y] of [[52, 52], [W - 52, 52], [52, H - 52], [W - 52, H - 52]]) { g.fillStyle = '#d9b872'; g.beginPath(); g.arc(x, y, 9, 0, TAU); g.fill(); g.fillStyle = '#2c1b0d'; g.beginPath(); g.arc(x, y, 3.5, 0, TAU); g.fill(); }
    g.textAlign = 'center'; g.textBaseline = 'middle';
    let px = 104;
    do { px -= 3; g.font = `600 ${px}px Cinzel, "EB Garamond", Georgia, serif`; } while (g.measureText(name.toUpperCase()).width > W - 150);
    const carve = (text, y, fill) => { g.fillStyle = 'rgba(20,10,4,.75)'; g.fillText(text, W / 2 + 3, y + 4); g.fillStyle = fill; g.fillText(text, W / 2, y); };
    carve(name.toUpperCase(), line ? 136 : H / 2, '#f6dc9c');
    if (!line) return;
    g.strokeStyle = tint; g.lineWidth = 3; g.beginPath(); g.moveTo(W / 2 - 190, 204); g.lineTo(W / 2 - 22, 204); g.moveTo(W / 2 + 22, 204); g.lineTo(W / 2 + 190, 204); g.stroke();
    g.fillStyle = tint; g.beginPath(); g.moveTo(W / 2, 194); g.lineTo(W / 2 + 10, 204); g.lineTo(W / 2, 214); g.lineTo(W / 2 - 10, 204); g.fill();
    px = 56;
    do { px -= 2; g.font = `italic 400 ${px}px "EB Garamond", Georgia, serif`; } while (g.measureText(line).width > W - 130);
    carve(line, 266, '#f3e6c8');
  });
}

async function build(w) {
  const { root, add, std, mats } = w;
  await Promise.all([document.fonts.load('600 80px Cinzel'), document.fonts.load('italic 400 48px "EB Garamond"')]).catch(() => {});
  w.land({ size: 44, rise: 0, rough: 0, seed: 91, shape: () => -0.06, soil: '#4a3524', moss: '#4f5f2c', deep: '#33401f', litter: '#6d4f30' });
  const invite = window.GardenTrail?.invitation ?? {};
  const says = (q) => (q.out ? 'Walk out under the Tree' : invite[q.id] ?? 'Step through');

  // ---- the hollow: living bark all round, drawing in to a crown of light ---------------------------------------------------------------
  const wood = new THREE.Color(), shade = (p, n, c) => {
    const y = p.y, k = fbm(p.x * 0.5, y * 0.16, p.z * 0.5), rib = 0.5 - 0.5 * Math.cos(Math.atan2(p.x, p.z) * PLACES.length);
    c.set('#8a5f3a').lerp(wood.set('#4a2f1b'), ease(1 - rib) * 0.55).lerp(wood.set('#c58a4c'), ease((k - 0.55) * 4) * 0.5);
    c.lerp(wood.set('#5e7333'), ease((0.9 - y) * 1.2) * ease((k - 0.35) * 5) * 0.7); // moss at the foot
    c.multiplyScalar(0.7 + 0.9 * ease(1 - y / (HIGH * 0.9))); // dusk up in the trunk
  };
  const skin = std({ map: mats.bark.map, vertexColors: true, roughness: 1, side: THREE.DoubleSide });
  add(tinted(shell().toNonIndexed(), shade), skin, { cast: false });
  // great roots stand between the doorways and climb into the wall
  for (let i = 0; i < PLACES.length; i++) {
    const a = (i + 0.5) * SECT, at = (y, inn) => V(...round(a + 0.03 * Math.sin(y * 0.9 + i), wallAt(a, y) - inn, y));
    add(taperTube([V(...round(a, D - 1.7, -0.35)), at(0.5, 0.95), at(2.4, 0.55), at(5, 0.36), at(8.4, 0.1), at(11, -0.2)], [0.7, 0.46, 0.33, 0.26, 0.17, 0.08], { seg: 26, round: 9, bump: 0.05, seed: 60 + i, uvLen: 3 }), mats.bark);
  }
  // the crown: a round of amber light with a star cut in it, as in the painting's star window
  const star = new THREE.Shape(Array.from({ length: 16 }, (_, i) => { const a = (i / 16) * TAU, r = i % 2 ? 1.05 : 2.6; return new THREE.Vector2(Math.sin(a) * r, Math.cos(a) * r); }));
  add(new THREE.CircleGeometry(R * 0.62, 48).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#2a1a3c' }), { at: [0, HIGH - 0.3, 0], cast: false, get: false }).userData.pass = true;
  add(new THREE.ShapeGeometry(star).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffe9b0', toneMapped: false }), { at: [0, HIGH - 0.4, 0], cast: false, get: false }).userData.pass = true;
  root.add(glow(V(0, HIGH - 1.2, 0), 9, '#ffd98a', 0.55));
  // little lit windows up the trunk: others live here too
  {
    const q = rng(77), n = 46, lights = new THREE.InstancedMesh(new THREE.CircleGeometry(0.17, 12), new THREE.MeshBasicMaterial({ color: '#ffd28a', toneMapped: false }), n), frames = new THREE.InstancedMesh(new THREE.RingGeometry(0.17, 0.235, 14), std({ color: '#3a2616', roughness: 1 }), n), m = new THREE.Matrix4(), turn = new THREE.Quaternion(), one = V(1, 1, 1);
    for (let i = 0; i < n; i++) {
      const a = q() * TAU, y = q.in(6.6, 15.5), s = q.in(0.7, 1.5);
      turn.setFromEuler(new THREE.Euler(0, a + Math.PI, 0));
      m.compose(V(...round(a, wallAt(a, y) - 0.12, y)), turn, one.setScalar(s)); lights.setMatrixAt(i, m);
      m.compose(V(...round(a, wallAt(a, y) - 0.13, y)), turn, one); frames.setMatrixAt(i, m);
      if (i % 3 === 0) root.add(glow(V(...round(a, wallAt(a, y) - 0.3, y)), 1.5 * s, '#ffc878', 0.34));
    }
    for (const x of [lights, frames]) { x.userData.pass = true; x.frustumCulled = false; root.add(x); }
  }

  // ---- the floor: worn paving, a woven round in the middle, older stones out along the ways -------------------------------------------------
  add(new THREE.CircleGeometry(R + 1.4, 96).rotateX(-Math.PI / 2), w.paving({ size: (R + 1.4) * 2, step: 0.74, seed: 12, moss: 0.5, tones: ['#a98a70', '#b7967a', '#9b7d66', '#b08f72'], gap: '#4c3a2a' }), { at: [0, 0, 0], cast: false });
  add(new THREE.RingGeometry(R + 1.3, D + WAY + 2, 96, 1).rotateX(-Math.PI / 2), w.paving({ size: (D + WAY + 2) * 2, step: 0.8, seed: 31, moss: 0.75, tones: ['#8f7a64', '#9c866c', '#84705c', '#93805f'], gap: '#3b2d20' }), { at: [0, -0.005, 0], cast: false });
  const rug = canvasTexture(1024, 1024, (g, s) => {
    g.clearRect(0, 0, s, s); g.translate(s / 2, s / 2);
    for (const [r, c] of [[500, '#4a2238'], [470, '#d9b872'], [455, '#63304a'], [330, '#3d4f2a'], [315, '#d9b872'], [300, '#56283f'], [120, '#d9b872'], [108, '#3a2234']]) { g.fillStyle = c; g.beginPath(); g.arc(0, 0, r, 0, TAU); g.fill(); }
    g.strokeStyle = '#f1d9a0'; g.lineWidth = 7;
    for (let i = 0; i < 12; i++) { g.rotate(TAU / 12); g.beginPath(); g.moveTo(0, -130); g.quadraticCurveTo(60, -215, 0, -292); g.quadraticCurveTo(-60, -215, 0, -130); g.stroke(); g.beginPath(); g.arc(0, -392, 26, 0, TAU); g.stroke(); }
  });
  add(new THREE.CircleGeometry(3.3, 72).rotateX(-Math.PI / 2), std({ map: rug, transparent: true, roughness: 1 }), { at: [0, 0.012, 0], cast: false });
  // cushions to sit on, round the lantern's light
  const cloth = (c) => w.once('cush' + c, () => std({ color: c, roughness: 1 }));
  [[1.5, 0.5, '#7a2f52'], [-1.35, 0.9, '#3d4f2a'], [0.2, -1.7, '#b78a3c'], [-1.0, -1.2, '#5b2440']].forEach(([x, z, c], i) => add(pillow(0.78, 0.78, 0.22).rotateX(-Math.PI / 2), cloth(c), { at: [x, 0.12, z], turn: [0, i * 1.3, 0] }));

  // ---- the lantern that hangs in the middle, and smaller ones on the roots between the doors ---------------------------------------------
  const lamp = w.lantern([0, 4.3, 0], { scale: 3.4, hang: 9, strength: 3.4, reach: 19, gold: true });
  WAYS.forEach((q, i) => { const a = q.a + SECT / 2; w.lantern(round(a, wallAt(a, 3.4) - 1.05, 3.4), { scale: 1.25, hang: 0.5, light: i % 3 === 0, strength: 2.2, reach: 7 }); });
  // flags run from the lantern's chain out to every root, like the roof of a tent
  {
    const pos = [], col = [], c = new THREE.Color(), CLOTH = ['#7a2f52', '#e9c983', '#6f8f52', '#b79ad8', '#d98aa0', '#f4efe2'], rope = new THREE.LineBasicMaterial({ color: '#2c1f14' });
    for (let i = 0; i < PLACES.length; i++) {
      const a = (i + 0.5) * SECT, from = V(0, 10.2, 0), to = V(...round(a, wallAt(a, 6.9) - 0.5, 6.9)), n = 16, pts = [], across = V(Math.cos(a), 0, -Math.sin(a));
      for (let k = 0; k <= n; k++) { const t = k / n, p = from.clone().lerp(to, t); p.y -= 1.5 * 4 * t * (1 - t); pts.push(p); }
      for (let k = 1; k < n; k++) {
        const m = pts[k].clone().lerp(pts[k + 1] ?? pts[k], 0.5), half = 0.17;
        c.set(CLOTH[(k + i) % CLOTH.length]);
        pos.push(m.x - across.x * half, m.y, m.z - across.z * half, m.x + across.x * half, m.y, m.z + across.z * half, m.x, m.y - 0.42, m.z);
        for (let v = 0; v < 3; v++) col.push(c.r, c.g, c.b);
      }
      root.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), rope));
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.computeVertexNormals();
    add(g, std({ vertexColors: true, side: THREE.DoubleSide, roughness: 1 }), { cast: false, get: false }).userData.pass = true;
  }

  // ---- a doorway for every place: its frame, its sign, and the way that runs on behind it ------------------------------------------------
  const loader = new THREE.TextureLoader(), doors = [];
  const casing = w.once('casing', () => std({ map: mats.wood.map, color: '#b89472', roughness: 0.9 }));
  const frameShape = archShape(FRAME.half, DOOR.spring); frameShape.holes.push(archShape(FRAME.hole, DOOR.spring));
  const frameGeo = w.planar(new THREE.ExtrudeGeometry(frameShape, { depth: FRAME.deep, bevelEnabled: false, curveSegments: 24 }).translate(0, 0, -FRAME.deep).toNonIndexed(), 0.6);
  const board = new THREE.BoxGeometry(3.0, 1.05, 0.08), plank = std({ color: '#4a301b', roughness: 0.9 });
  const bulb = new THREE.SphereGeometry(1, 8, 6);
  for (const [i, q] of WAYS.entries()) {
    const g = w.group(round(q.a, D), q.a + Math.PI), tint = new THREE.Color(q.glow);
    add(frameGeo, casing, { to: g });
    // its stones
    const parts = [w.arch({ r: DOOR.half, thick: 0.3, deep: 0.62, n: 13, seed: 40 + i * 7, color: '#d6bd9a', moss: 0.2, key: 0.07 }).translate(0, DOOR.spring, 0)];
    for (let y = 0, j = 0; y < DOOR.spring - 0.05; j++) { const h1 = Math.min(0.33, DOOR.spring - y); for (const s of [-1, 1]) parts.push(w.block(j % 2 ? 0.44 : 0.32, h1 * 0.97, 0.62, 300 + i * 20 + j, { color: '#d6bd9a', moss: 0.2 }).translate(s * (DOOR.half + (j % 2 ? 0.22 : 0.16)), y + h1 / 2, 0)); y += h1; }
    parts.push(w.block(DOOR.half * 2 + 1.1, 0.16, 1.0, 90 + i, { color: '#cdb390', moss: 0.3 }).translate(0, 0.0, 0.2));
    add(w.planar(w.join(parts)), mats.masonry, { to: g });

    // its sign: where the door goes, and what you do there
    const face = signTexture(q.out ? 'The Garden outside' : q.name, says(q), q.glow);
    const sign = add(board, [plank, plank, plank, plank, std({ map: face, emissive: '#ffffff', emissiveMap: face, emissiveIntensity: 0.34, roughness: 0.85 }), plank], { to: g, at: [0, 4.22, 0.5], turn: [0.16, 0, 0], cast: false });
    sign.userData.pass = true;
    for (const s of [-1, 1]) {
      add(new THREE.CylinderGeometry(0.012, 0.012, 0.62, 5), mats.iron, { to: g, at: [s * 1.3, 5.0, 0.56], cast: false }).userData.pass = true;
      add(new THREE.CylinderGeometry(0.03, 0.03, 0.95, 6).rotateX(Math.PI / 2), mats.iron, { to: g, at: [s * 1.3, 5.3, 0.14], cast: false }).userData.pass = true;
    }
    add(new THREE.CylinderGeometry(0.028, 0.028, 2.9, 6).rotateZ(Math.PI / 2), mats.iron, { to: g, at: [0, 5.3, 0.58], cast: false }).userData.pass = true;

    // the way behind it: an arched run through the roots, lit from its far end by the place it leads to
    const run = sheet(16, 22, (u, v, p) => {
      const half = 1.3 + 0.24 * Math.sin(u * Math.PI), legs = 1.95, arc = Math.PI * half, s = v * (legs * 2 + arc), z = -FRAME.deep - u * (WAY + 0.4);
      let x, y;
      if (s < legs) { x = -half; y = s - 0.12; } else if (s < legs + arc) { const t = (s - legs) / half; x = -half * Math.cos(t); y = legs - 0.12 + half * Math.sin(t); } else { x = half; y = legs - 0.12 - (s - legs - arc); }
      const n = (fbm(x * 1.1 + i * 3, y * 1.1, z * 0.8) - 0.5) * 0.5 * ease(u * 5); // (true at the mouth, so it meets the frame)
      p.set(x * (1 + n * 0.35), y < 0.1 ? y : y * (1 + n * 0.2), z);
    }, (u, v) => [u * 3, v * 3]);
    add(tinted(run, (p, n, c) => {
      const u = (-p.z - FRAME.deep) / WAY, k = fbm(p.x * 2 + i, p.y * 2, p.z * 0.7);
      c.set('#8a6238').multiplyScalar(0.5 + 0.9 * k).lerp(wood.set('#4f6a2e'), ease((0.7 - p.y) * 1.4) * 0.6).lerp(wood.copy(tint), ease(u * 1.2 - 0.1) * 0.4).multiplyScalar(0.8 + 1.1 * ease(u));
    }), skin, { to: g });
    for (const [k, z] of [-1.9, -4.1, -6.3].entries()) {
      const half = 1.3 + 0.24 * Math.sin(((-z - FRAME.deep) / WAY) * Math.PI) - 0.06, lean = 0.5 * Math.sin(i * 2 + k * 1.7), pts = [V(-half - 0.1, -0.2, z - lean * 0.4)];
      for (let n = 0; n <= 8; n++) { const t = (n / 8) * Math.PI; pts.push(V(-half * Math.cos(t), 1.83 + half * Math.sin(t), z + lean * Math.sin(t) * 0.5 - lean * 0.4 * Math.cos(t))); }
      pts.push(V(half + 0.1, -0.2, z + lean * 0.4));
      add(taperTube(pts, (t) => 0.1 + 0.07 * Math.abs(Math.cos(t * Math.PI)), { seg: 26, round: 7, bump: 0.03, seed: 200 + i * 5 + k, uvLen: 2 }), mats.bark, { to: g });
    }
    // what you see at its end is the place itself, as it looks the moment you arrive (tools/shots makes these)
    const view = new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false, fog: false });
    const approach = doorPicture(loader, view, q, THREE.SRGBColorSpace);
    add(new THREE.PlaneGeometry(8.2, 4.6), view, { to: g, at: [0, 2.0, -FRAME.deep - WAY - 0.4], cast: false, get: false });
    const far = glow(V(0, 1.9, -FRAME.deep - WAY + 1.2), 5.2, q.glow, 0.4), halo = glow(V(0, 1.6, -0.5), 3.4, q.glow, 0.14);
    g.add(far, halo);
    // glow-caps along its walls, in the place's own light
    const caps = [];
    for (let k = 0; k < 9; k++) {
      const s = k % 2 ? 1 : -1, z = -0.9 - k * 0.78, y = 0.35 + 1.5 * ((k * 7) % 5) / 5, x = s * (1.16 + 0.2 * Math.sin(((-z - FRAME.deep) / WAY) * Math.PI));
      const m = add(bulb, new THREE.MeshBasicMaterial({ color: tint.clone().lerp(wood.set('#ffffff'), 0.35), toneMapped: false }), { to: g, at: [x, y, z], scale: [0.06, 0.045, 0.06], cast: false, get: false });
      m.userData.pass = true;
      const lit = glow(V(x - s * 0.3, y, z), 0.62, q.glow, 0.55); g.add(lit); caps.push(lit);
    }
    doors.push({ q, g, far, halo, caps, approach, at: V(...local(q, 0, 1.4, 0.95)), inside: V(...local(q, 0, 0, -4.6)) });
  }

  // ---- what grows in here ---------------------------------------------------------------------------------------------------------------
  w.ferns(WAYS.flatMap((q, i) => [-1, 1].flatMap((s) => [[...local(q, s * 2.05, 0, 0.55), 0.6 + 0.2 * ((i + s + 3) % 3)], [...local(q, s * 1.05, 0, -1.3 - (i % 3) * 0.6), 0.42]].map(([x, , z, size]) => [x, z, size, 0.02]))), '#86a046');
  w.beds(WAYS.flatMap((q) => [[1.75, 0.75, 12], [-1.75, 0.75, 12], [0.95, -2.4, 9], [-0.95, -3.6, 9], [0.95, -5.0, 9]].map(([x, z, count]) => { const p = local(q, x, 0, z); return [p[0], p[2], q.flower, { count, spread: 0.38, ground: () => 0.01 }]; })));
  w.wisteria(WAYS.flatMap((q, i) => [-1.45, -0.75, 0.75, 1.45].map((x, k) => { const p = local(q, x, 5.26, 0.58); return [p[0], p[1], p[2], 0.55 + 0.3 * (((i + k) * 5) % 3) / 2]; })), 'lilac');
  // (day falls in through the crown far above, and the leaves up there dapple the floor)
  w.sunlight({ from: [1.8, HIGH - 1, 1.2], color: '#ffd08c', strength: 3.4, reach: 20, at: [0, 0, 0], leaves: 0.72, open: 0.5 });
  w.soft({ sky: '#c9a47a', earth: '#5a4130', strength: 1.15, fill: '#ffcf98', fillStrength: 1.0, from: [0, 6, 5] });
  w.rays([[-2.4, 9, -2.2, 1.6, 0.34, -0.14, 13], [0.6, 9.4, -3.4, 2.2, 0.36, -0.1, 13], [3.4, 9, -1.4, 1.5, 0.26, -0.16, 13], [1.2, 9.2, 2.2, 1.8, 0.24, -0.12, 13], [-4.6, 8.6, 1.2, 1.3, 0.22, -0.15, 12]], '#ffdc9c');
  w.petals([-7, 0.03, -7], [7, 9, 7], ['#d9b8f2', '#f4d6ea', '#d8b24e'], { count: 90, size: 0.075, fall: 0.3, light: '#ffe4b4', shade: '#9a7a6a' });
  w.dust([[-7, 0.3, -7], [7, 12, 7]], { count: 260, color: '#ffd58c', size: 0.03, reach: 0.5 });

  // ---- who lives in here: fairies about the lantern, and small creatures along the wall ---------------------------------------------------
  const FAIRIES = 16, TRAIL = 18, HUES = ['#ffe9a6', '#ffc6e0', '#c9b6ff', '#b9f0d0', '#fff3d0'];
  const fairies = Array.from({ length: FAIRIES }, (_, i) => { const q = rng(500 + i); return { c: new THREE.Color(HUES[i % HUES.length]), a0: q() * TAU, w: (q() < 0.5 ? -1 : 1) * q.in(0.45, 1.2), r0: q.in(1.4, 6.4), r1: q.in(0.4, 1.8), wr: q.in(0.5, 1.2), h0: q.in(2.2, 11), h1: q.in(0.5, 2.4), wh: q.in(0.5, 1.3), p: q() * TAU }; });
  const fairyAt = (f, t, out) => { const a = f.a0 + f.w * t, r = f.r0 + f.r1 * Math.sin(f.wr * t + f.p); return out.set(Math.sin(a) * r, f.h0 + f.h1 * Math.sin(f.wh * t + f.p * 2), Math.cos(a) * r); };
  const headPos = new Float32Array(FAIRIES * 3), headCol = new Float32Array(FAIRIES * 3), trailPos = new Float32Array(FAIRIES * TRAIL * 3), trailCol = new Float32Array(FAIRIES * TRAIL * 3);
  fairies.forEach((f, i) => { headCol.set([f.c.r * 0.22, f.c.g * 0.22, f.c.b * 0.22], i * 3); for (let k = 0; k < TRAIL; k++) { const fade = (1 - k / TRAIL) ** 1.6 * 0.8; trailCol.set([f.c.r * fade, f.c.g * fade, f.c.b * fade], (i * TRAIL + k) * 3); } });
  const cloud = (pos, col, size) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const p = new THREE.Points(g, new THREE.PointsMaterial({ map: glowTexture, vertexColors: true, size, sizeAttenuation: true, depthWrite: false, transparent: true, blending: THREE.AdditiveBlending, toneMapped: false, fog: false }));
    p.frustumCulled = false; root.add(p);
    return g;
  };
  const headGeo = cloud(headPos, headCol, 0.62), trailGeo = cloud(trailPos, trailCol, 0.3);

  const phone = matchMedia('(pointer: coarse)').matches || Math.min(innerWidth, innerHeight) < 600;
  // (should any of these not arrive, the hall opens without them)
  await loadFairies(fairies.map((f) => ({ from: [0, f.h0, 0], way: [f.a0, f.w, f.r0, f.r1], rise: [f.wr, f.h1, f.wh, f.p], colour: f.c })), { size: 1.7, sight: 60, light: phone }).then((g) => root.add(g), (e) => console.warn('The fairies could not come in.', e));

  const make = await loadWild(['rabbit', 'squirrel', 'mouse', 'owl'], { phone }).catch((e) => { console.warn('The creatures could not come in.', e); return null; }), critters = [];
  const keep = (kind, c, o) => { root.add(c.g); critters.push(Object.assign(c, { kind, ...o })); };
  if (make) {
  // squirrels run laps of the hall and stop to look about; mice keep to the foot of the wall
  [[7.9, 1, 0.3], [8.5, -1, 2.2], [6.9, 1, 4.4]].forEach(([r, dir, p]) => { const c = make('squirrel'); c.g.scale.setScalar(1.2); keep('squirrel', c, { r, dir, p, rate: 0.34 }); });
  [[1, 0.6], [4, 2.9], [7, 1.7], [10, 4.1]].forEach(([i, p]) => { const c = make('mouse'); c.g.scale.setScalar(1.3); keep('mouse', c, { a: (i + 0.5) * SECT, p }); });
  [[5.6, 2.2, 0xe9e0d2], [-5.2, -3.4, 0xb89a7a]].forEach(([x, z, fur], i) => { const c = make('rabbit', { fur }); keep('rabbit', c, { home: V(x, 0, z), r: 1.1 + i * 0.4, p: i * 2.1, speed: 0.3 }); });
  // owls watch from a sign's rail and from a root
  { const q = WAYS.find((x) => x.id === 'library') ?? WAYS[1], c = make('owl'); c.g.position.set(...local(q, 0.9, 5.33, 0.58)); c.g.rotation.y = q.a + Math.PI; keep('owl', c, { p: 0.4 }); }
  { const a = 3.5 * SECT, c = make('owl', { fur: 0x7a6a5e }); c.g.position.set(...round(a, wallAt(a, 5) - 0.62, 5.2)); c.g.rotation.y = a + Math.PI; keep('owl', c, { p: 2.2 }); }
  }

  // ---- stepping through ---------------------------------------------------------------------------------------------------------------
  let lit = null, leaving = false;
  addEventListener('pageshow', (e) => { if (e.persisted) leaving = false; });
  /** Through the door: the place's own picture comes up over the hall, and the place opens under it. */
  function leave(q) {
    if (leaving) return;
    leaving = true;
    stepThrough(q.to, [q.vista, q.painting]);
  }
  /** Asked to go through a door: on her feet she walks in; from the cushions the eye goes for her. */
  async function enter(q, ctx) {
    const d = doors.find((x) => x.q === q);
    d.approach(true);
    warm(q.to);
    if (ctx.walking) { ctx.walkTo(d.inside.x, d.inside.z); return; }
    await ctx.goTo({ at: V(...local(q, 0, 1.6, 3.4)), to: V(...local(q, 0, 1.6, -6)), wide: 66, tall: 0.62, shift: 0 }, 1.5);
    ctx.goTo({ at: V(...local(q, 0, 1.6, -2.6)), to: V(...local(q, 0, 1.7, -9)), wide: 66, tall: 0.62, shift: 0 }, 1.5);
    setTimeout(() => leave(q), calm ? 0 : 800);
  }

  const v = V();
  return {
    doors, lamp, enter,
    light(id) { lit = id; },
    update(dt, ctx) {
      const t = time.value, eye = ctx?.camera?.position;
      for (const d of doors) {
        const on = lit === d.q.id ? 1 : 0, k = calm ? 0 : 0.05 * Math.sin(t * 0.9 + d.q.a * 3);
        d.halo.material.opacity = 0.14 + k + on * 0.3;
        d.far.material.opacity = 0.34 + k * 1.5 + on * 0.2;
        d.caps.forEach((c, i) => (c.material.opacity = 0.5 + (calm ? 0 : 0.22 * Math.sin(t * 1.7 + i * 1.9 + d.q.a * 5))));
      }
      // on her feet: the door she nears is fetched ahead; well into its way, she is through
      const feet = ctx?.walking ? ctx.feet : null;
      if (!feet && !leaving) for (const d of doors) {
        if (d.near) { d.near=false; d.approach(false); }
      }
      if (feet && !leaving) for (const d of doors) {
        const s = Math.sin(d.q.a), c = Math.cos(d.q.a), out = feet.x * s + feet.z * c - D, side = Math.abs(feet.x * c - feet.z * s);
        const near = side < (d.near ? 2.9 : 2.2) && out > (d.near ? -5.4 : -4.5);
        if (near !== !!d.near) {
          d.near=near;
          d.approach(near);
          if(near) warm(d.q.to);
        }
        if (side < 1.9 && out > 3.7) leave(d.q);
      }
      for (let i = 0; i < FAIRIES; i++) {
        const f = fairies[i];
        fairyAt(f, t, v); headPos.set([v.x, v.y, v.z], i * 3);
        for (let k = 0; k < TRAIL; k++) { fairyAt(f, t - (k + 1) * 0.03, v); trailPos.set([v.x, v.y, v.z], (i * TRAIL + k) * 3); }
      }
      headGeo.attributes.position.needsUpdate = trailGeo.attributes.position.needsUpdate = true;
      for (const c of critters) {
        c.from(eye ? Math.hypot(eye.x - c.g.position.x, eye.y - c.g.position.y, eye.z - c.g.position.z) : 9);
        if (c.kind === 'squirrel') {
          // a dash of a few metres in quick bounds, then up to look about
          const n = t * 0.24 + c.p, k = Math.floor(n), many = Math.max(3, Math.round((0.55 * c.r) / 0.55)), at = ((n - k) / 0.24) / 0.25, i = Math.floor(at), hop = i < many ? at - i : null, a = c.dir * (k + (hop === null ? 1 : (i + hopAt(hop)) / many)) * 0.55 + c.p;
          c.g.position.set(Math.sin(a) * c.r, 0, Math.cos(a) * c.r); c.g.rotation.y = a + (c.dir > 0 ? Math.PI / 2 : -Math.PI / 2); stir(c, t, { hop });
        } else if (c.kind === 'mouse') {
          // back and forth past a root, from one doorway's ferns to the next
          const n = t * 0.22 + c.p, k = Math.sin(n) * 0.5 + 0.5, a = c.a + (k - 0.5) * SECT * 0.5, r = wallAt(a, 0.2) - 1.75 - 0.5 * Math.sin(k * Math.PI);
          c.g.position.set(Math.sin(a) * r, 0, Math.cos(a) * r);
          c.g.rotation.y = a + (Math.cos(n) > 0 ? Math.PI / 2 : -Math.PI / 2); stir(c, t, { hop: Math.abs(Math.cos(n)) > 0.12 ? 0 : null });
        } else if (c.kind === 'rabbit') {
          const HOPS = 5, long = 0.46, whole = HOPS * long + 6, n = t / whole + c.p, into = (n - Math.floor(n)) * whole, i = Math.floor(into / long), hop = i < HOPS ? into / long - i : null, a = c.p + (Math.floor(n) * HOPS + (hop === null ? HOPS : i + hopAt(hop))) * (0.6 / c.r);
          c.g.position.set(c.home.x + Math.cos(a) * c.r, 0, c.home.z + Math.sin(a) * c.r); c.g.rotation.y = -a; stir(c, t, { hop });
        } else stir(c, t);
      }
    },
  };
}

visit({
  id: 'heart', name: 'Heart of the Tree', short: 'the heart of the Tree', painted: '../map.html#arrive-self', sit: 'Rest under the lantern',
  hello: 'This is the heart of the Tree of Self. Every place in the Garden has a door here, with its name over it. Choose one and walk straight through.',
  lines: ['Entering the Tree', 'Lighting the lantern'], background: '#1b120b', fog: ['#2a1c10', 0.012], exposure: 1.18, finish: { warmth: 0.1, saturation: 1.1 }, build,
  lumina: { at: [1.9, null, -0.6], toward: [0, 5], sun: [1.2, HIGH - 1, 0.8], sunColor: '#ffd9a0', sky: '#b89668', lamp: [0, 3.4, 0], lampColor: '#ffcf9a', lampStrength: 3 },
  roam: { from: [0, 5.6], face: [0, 0], at: [0, 0], reach: D + WAY - 0.6, light: 1.2, ceiling: 13 },
  views: {
    far: { at: [0, 2.3, 8.8], to: [0, 3.4, -4], wide: 74 }, path: { at: [0, 1.7, 7.8], to: [0, 2.2, -4], wide: 72 },
    seat: { at: [0.3, 1.25, 3.4], to: [0, 2.5, -6], wide: 78 }, up: { at: [0, 1.3, 3.2], to: [0, 13, -0.8], wide: 92 },
    // (each doorway square on, and the way behind it: for checking them by eye with tools/shots)
    ...Object.fromEntries(WAYS.flatMap((q) => [[`door-${q.id}`, { at: local(q, 0, 2.3, 6.4), to: local(q, 0, 2.7, -2), wide: 64 }], [`way-${q.id}`, { at: local(q, 0.25, 1.6, 0.6), to: local(q, 0, 1.6, -8), wide: 74 }]])),
  },
  spots: ({ world }) => WAYS.map((q) => {
    const d = world.doors.find((x) => x.q === q), say = q.out ? 'Walk out under the Tree' : window.GardenTrail?.invitation?.[q.id] ?? 'Step through';
    return { id: 'door-' + q.id, label: q.out ? 'The Garden outside' : q.name, hint: say, at: [d.at.x, 1.15, d.at.z], hit: [d.at.x, 1.4, d.at.z], size: [1.9, 2.8, 1.9], aura: 2.2, color: q.glow, href: q.to, enter: (ctx) => world.enter(q, ctx) };
  }),
});
