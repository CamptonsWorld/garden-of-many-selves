// The Heart of the Tree: the great hollow inside the Tree of Self, after the fairy door and star window of the Garden's
// Tree of Self painting. Every place in the Garden has a doorway here, so you can step from any one to any other.
// The rules it keeps: world/places/heart/design.md.
import * as THREE from '../../vendor/three/three.module.js';
import { calm, canvasTexture, ease, fbm, fitUV, glow, pillow, sheet, TAU, time, tinted, V } from './kit.js';
import { visit, PLACES } from './visit.js';

const R = 9.2, HIGH = 19, DOOR = { half: 1.02, spring: 1.95 };
/** The doorways, in the order the Garden's loop walks them; the first is the way back out to the meadow. */
const WAYS = PLACES.map(([id, name, href], i) => ({ id, name, href, a: (i / PLACES.length) * TAU, out: id === 'self' }));
const round = (a, r, y = 0) => [Math.sin(a) * r, y, Math.cos(a) * r];
/** How far the bark stands from the middle, at an angle and a height: buttressed at the foot, drawing in overhead. */
const bark = (a, y) => R * (1 - 0.42 * ease(y / HIGH) ** 1.4) + 0.55 * Math.sin(a * 12 + 0.4) * (0.35 + 0.65 * ease(1 - y / 6)) + (fbm(Math.sin(a) * 3 + 5, y * 0.22, Math.cos(a) * 3) - 0.5) * 1.1;

function archShape(half, spring) {
  const s = new THREE.Shape();
  s.moveTo(-half, 0); s.lineTo(-half, spring); s.absarc(0, spring, half, Math.PI, 0, true); s.lineTo(half, 0); s.lineTo(-half, 0);
  return s;
}
async function build(w) {
  const { root, add, std, mats } = w;
  w.land({ size: 30, rise: 0, rough: 0, seed: 91, shape: () => -0.06, soil: '#4a3524', moss: '#4f5f2c', deep: '#33401f', litter: '#6d4f30' });

  // ---- the hollow: living bark all round, drawing in to a crown of light ---------------------------------------------------------------
  const wood = new THREE.Color(), shade = (p, n, c) => {
    const y = p.y, k = fbm(p.x * 0.5, y * 0.16, p.z * 0.5), ridge = 0.5 + 0.5 * Math.sin(Math.atan2(p.x, p.z) * 12 + 0.4);
    c.set('#8a5f3a').lerp(wood.set('#4a2f1b'), ease(1 - ridge) * 0.7).lerp(wood.set('#c58a4c'), ease((k - 0.55) * 4) * 0.5);
    c.lerp(wood.set('#5e7333'), ease((0.9 - y) * 1.2) * ease((k - 0.35) * 5) * 0.7); // moss at the foot
    c.multiplyScalar(0.7 + 0.9 * ease(1 - y / (HIGH * 0.9))); // dusk up in the trunk
  };
  const hollow = sheet(144, 56, (u, v, q) => { const a = u * TAU, y = -0.4 + v * (HIGH + 0.4); q.set(Math.sin(a) * bark(a, y), y, Math.cos(a) * bark(a, y)); }, (u, v) => [u * 14, v * 7]);
  add(tinted(hollow.toNonIndexed(), shade), std({ map: mats.bark.map, vertexColors: true, roughness: 1, side: THREE.DoubleSide }), { cast: false });
  // the crown: a round of amber light with a star cut in it, as in the painting's star window
  const star = new THREE.Shape(Array.from({ length: 16 }, (_, i) => { const a = (i / 16) * TAU, r = i % 2 ? 1.05 : 2.6; return new THREE.Vector2(Math.sin(a) * r, Math.cos(a) * r); }));
  add(new THREE.CircleGeometry(R * 0.62, 48).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#2a1a3c' }), { at: [0, HIGH - 0.3, 0], cast: false, get: false }).userData.pass = true;
  add(new THREE.ShapeGeometry(star).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffe9b0', toneMapped: false }), { at: [0, HIGH - 0.4, 0], cast: false, get: false }).userData.pass = true;
  root.add(glow(V(0, HIGH - 1.2, 0), 9, '#ffd98a', 0.55));

  // ---- the floor: worn paving, a woven round in the middle ------------------------------------------------------------------------------
  add(new THREE.CircleGeometry(R + 1.4, 96).rotateX(-Math.PI / 2), w.paving({ size: (R + 1.4) * 2, step: 0.74, seed: 12, moss: 0.5, tones: ['#a98a70', '#b7967a', '#9b7d66', '#b08f72'], gap: '#4c3a2a' }), { at: [0, 0, 0], cast: false });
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

  // ---- the lantern that hangs in the middle, and smaller ones between the doors ---------------------------------------------------------
  const lamp = w.lantern([0, 4.3, 0], { scale: 3.4, hang: 9, strength: 3.2, reach: 17, gold: true });
  const ring = [];
  WAYS.forEach((q, i) => { const a = q.a + TAU / 24, r = bark(a, 3.3) - 0.5; ring.push(w.lantern(round(a, r, 3.3), { scale: 1.25, hang: 0.5, light: i % 3 === 0, strength: 2.2, reach: 7 })); });

  // ---- a doorway for every place --------------------------------------------------------------------------------------------------------
  const loader = new THREE.TextureLoader(), shape = archShape(DOOR.half, DOOR.spring), doors = [];
  for (const [i, q] of WAYS.entries()) {
    const r = Math.min(bark(q.a, 0.4), bark(q.a, 2.4)) - 0.42, g = w.group(round(q.a, r), q.a + Math.PI);
    // its stones
    const parts = [w.arch({ r: DOOR.half, thick: 0.3, deep: 0.62, n: 13, seed: 40 + i * 7, color: '#d6bd9a', moss: 0.2, key: 0.07 }).translate(0, DOOR.spring, 0)];
    for (let y = 0, j = 0; y < DOOR.spring - 0.05; j++) { const h1 = Math.min(0.33, DOOR.spring - y); for (const s of [-1, 1]) parts.push(w.block(j % 2 ? 0.44 : 0.32, h1 * 0.97, 0.62, 300 + i * 20 + j, { color: '#d6bd9a', moss: 0.2 }).translate(s * (DOOR.half + (j % 2 ? 0.22 : 0.16)), y + h1 / 2, 0)); y += h1; }
    parts.push(w.block(DOOR.half * 2 + 1.1, 0.16, 1.0, 90 + i, { color: '#cdb390', moss: 0.3 }).translate(0, 0.04, 0.2));
    add(w.planar(w.join(parts)), mats.masonry, { to: g });
    // the place itself, seen through it: its own painting from the site
    const view = fitUV(new THREE.ShapeGeometry(shape, 20).translate(0, -(DOOR.spring + DOOR.half) / 2, 0), DOOR.half * 2, DOOR.spring + DOOR.half).translate(0, (DOOR.spring + DOOR.half) / 2, 0), tex = loader.load(`../ui/thumbs/${q.id}-path.webp`, (t) => { const k = Math.min(1, ((DOOR.half * 2) / (DOOR.spring + DOOR.half)) / (t.image.width / t.image.height)); t.repeat.set(k, 1); t.offset.set((1 - k) / 2, 0); });
    tex.colorSpace = THREE.SRGBColorSpace;
    const pane = add(view, new THREE.MeshBasicMaterial({ map: tex, color: '#d8d0c8', toneMapped: false }), { to: g, at: [0, 0, -0.12], cast: false, get: false });
    const halo = glow(V(0, 1.5, 0.05), 3.2, q.out ? '#ffe3a0' : '#ffc873', 0.16); g.add(halo);
    doors.push({ q, g, pane, halo, at: V(...round(q.a, r - 0.9, 1.4)) });
  }

  // ---- what grows in here ---------------------------------------------------------------------------------------------------------------
  w.ferns(WAYS.flatMap((q, i) => [-1, 1].map((s) => { const a = q.a + s * 0.165, r = bark(a, 0.3) - 0.75; return [Math.sin(a) * r, Math.cos(a) * r, 0.55 + 0.25 * ((i * 3 + s) % 3) * 0.5, 0.02]; })), '#86a046');
  w.beds(WAYS.filter((_, i) => i % 2 === 0).map((q) => { const a = q.a + TAU / 24, r = bark(a, 0.3) - 1.0; return [Math.sin(a) * r, Math.cos(a) * r, 'violet', { count: 14, spread: 0.45, ground: () => 0.01 }]; }));
  w.sunlight({ from: [1.2, HIGH - 1, 0.8], color: '#ffd9a0', strength: 1.7, reach: 12, at: [0, 0, 0] });
  w.soft({ sky: '#d9b888', earth: '#5a4130', strength: 1.5, fill: '#ffd9a8', fillStrength: 1.2, from: [0, 6, 5] });
  w.dust([[-7, 0.3, -7], [7, 12, 7]], { count: 260, color: '#ffd58c', size: 0.03, reach: 0.5 });

  let lit = null;
  return {
    doors, lamp,
    light(id) { lit = id; },
    update() {
      const t = time.value;
      for (const d of doors) { const on = lit === d.q.id ? 1 : 0, k = calm ? 0 : 0.05 * Math.sin(t * 0.9 + d.q.a * 3); d.halo.material.opacity = 0.16 + k + on * 0.4; d.pane.material.color.setScalar(0.82 + on * 0.18 + k); }
    },
  };
}

visit({
  id: 'heart', name: 'Heart of the Tree', short: 'the heart of the Tree', painted: '../map.html#arrive-self', sit: 'Rest under the lantern',
  hello: 'This is the heart of the Tree of Self. Every place in the Garden has a door here. Choose one and step straight through.',
  lines: ['Opening the fairy door', 'Lighting the lantern'], background: '#1b120b', fog: ['#2a1c10', 0.012], exposure: 1.18, finish: { warmth: 0.1, saturation: 1.1 }, build,
  lumina: { at: [1.9, null, -0.6], toward: [0, 5], sun: [1.2, HIGH - 1, 0.8], sunColor: '#ffd9a0', sky: '#b89668', lamp: [0, 3.4, 0], lampColor: '#ffcf9a', lampStrength: 3 },
  roam: { from: [0, 5.2], face: [0, 0], at: [0, 0], reach: R - 0.4, light: 1.2 },
  views: {
    far: { at: [0, 2.2, 8.2], to: [0, 3.4, -4], wide: 74 }, path: { at: [0, 1.7, 7.2], to: [0, 2.2, -4], wide: 72 },
    seat: { at: [0.3, 1.25, 3.4], to: [0, 2.5, -6], wide: 78 },
  },
  spots: ({ world }) => WAYS.map((q) => {
    const d = world.doors.find((x) => x.q === q);
    return { id: 'door-' + q.id, label: q.out ? 'The Garden outside' : q.name, hint: q.out ? 'Walk out under the Tree' : 'Step through', at: [d.at.x, DOOR.spring + DOOR.half + 0.2, d.at.z], hit: [d.at.x, 1.4, d.at.z], size: [1.9, 2.8, 1.9], aura: 2.2, href: q.out ? './index.html?out' : q.href };
  }),
});
