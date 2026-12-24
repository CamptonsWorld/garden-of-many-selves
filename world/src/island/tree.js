// The Tree of Self, the middle of the island and its greatest tree, as the map paints it: ropes of old wood that rise from
// wide roots, wind round one another and spread into limbs, a crown of great star leaves laid pad above pad, and between
// the two front roots a stone arch, open on the hall in the heart of the Tree.
import * as THREE from '../../vendor/three/three.module.js';
import { Cards, clamp, ease, fbm, hewn, lerp, noise, rng, sheet, taperTube, TAU, tinted, V } from '../places/kit.js';
import { lanternHead, Pile, place, stuffs, wedge } from './made.js';
import { paint, U } from './light.js';
import { at, LIGHTS, PLACES } from './plan.js';
import { LEAF } from './stacks.js';

const [X, Z] = at(...PLACES.self.pin), Y = PLACES.self.y;
/** The door, measured from the Tree's middle: half its width, its height, the way in's front, and the sill. */
export const DOOR = { half: 1, high: 3, front: 3.55, sill: 0.68, back: 1.5 };
const ROPES = 11, GAP = 0.83;

/** A tube through points, each with its own thickness. */
function rope(list, seed, { seg = 40, round = 10, bump = 0.22, uvLen = 0.34 } = {}) {
  const pts = list.map((p) => V(p[0], p[1], p[2])), long = [0];
  for (let i = 1; i < pts.length; i++) long.push(long[i - 1] + pts[i].distanceTo(pts[i - 1]));
  const all = long.at(-1), thick = (t) => { const d = t * all; let i = 1; while (i < long.length - 1 && long[i] < d) i++; return lerp(list[i - 1][3], list[i][3], ease((d - long[i - 1]) / (long[i] - long[i - 1]))); };
  return taperTube(pts, thick, { seg, round, bump, seed, uvLen: all * uvLen });
}

function build(land, stacks, { sharp }) {
  const r = rng(40), floor = (x, z) => land.heightAt(X + x, Z + z) - Y, LAMPS = LIGHTS.filter((l) => l.of === 'self').map((l) => ({ ...l, at: [l.at[0] - X, l.at[1] - Y, l.at[2] - Z] }));
  const wood = new Pile({ lamps: LAMPS, floor }), crown = new Pile({ lamps: LAMPS, floor }), pads = [], limbs = [], warm = new THREE.Color(), moss = new THREE.Color('#7d8c35').multiplyScalar(0.62);

  // ---- the ropes: root, trunk and limb in one -------------------------------------------------------------------------------------------
  for (let i = 0; i < ROPES; i++) {
    // (at the foot they leave room for the door; higher up they close over it)
    const a0 = GAP + (i / (ROPES - 1)) * (TAU - 2 * GAP), a1 = ((i + 0.5) / ROPES) * TAU, kind = i % 3, twist = 0.42, out = r.in(8.4, 12.4), side = r.in(-0.35, 0.35), front = i === 0 || i === ROPES - 1;
    const on = (q, a, y, thick) => [Math.sin(a) * q, y, Math.cos(a) * q, thick], root = (q, a, up, thick) => on(q, a, floor(Math.sin(a) * q, Math.cos(a) * q) + up, thick);
    const line = [root(out, a0 + side * 1.4, -0.4, 0.06), root(out * 0.78, a0 + side * 0.9 + r.in(-0.1, 0.1), 0.02, 0.2), root(6.1, a0 + side * 0.4 + r.in(-0.08, 0.08), 0.2, 0.36), on(4.3, a0 + side * 0.1, r.in(0.5, 0.8), 0.56), on(3.3, a0, 1.35, 0.8), on(2.86, a0, front ? 2.7 : 2.5, 0.92), on(2.3, lerp(a0, a1, 0.72), 4.3, 0.9), on(1.72, a1 + twist * 0.4, 6.5, 0.78), on(1.86, a1 + twist, 8.7, 0.68)];
    const b = a1 + twist * 1.3;
    if (kind === 0) line.push(on(4.4, b + 0.06, 10.6, 0.6), on(9, b + r.in(-0.12, 0.12), 12.1, 0.44), on(14, b + r.in(-0.16, 0.16), 13.1, 0.24), on(17.6, b + r.in(-0.2, 0.2), 14.3, 0.07));
    else if (kind === 1) line.push(on(3.5, b, 11.8, 0.56), on(6.6, b + r.in(-0.14, 0.14), 14.9, 0.4), on(10.6, b + r.in(-0.18, 0.18), 17.2, 0.22), on(13, b + r.in(-0.2, 0.2), 18.6, 0.06));
    else line.push(on(2.3, b, 12.4, 0.52), on(3.9, b + r.in(-0.2, 0.2), 16.6, 0.36), on(6.3, b + r.in(-0.25, 0.25), 20.4, 0.19), on(8, b + r.in(-0.25, 0.25), 22.4, 0.06));
    wood.add('gnarl', rope(line, i * 7 + 3, { seg: 74, round: 13 }), { });
    limbs.push({ line: line.slice(8), kind, b });
    // thinner roots beside the great ones, over and under them
    for (let k = 0; k < 2; k++) {
      const c = a0 + (k ? 1 : -1) * r.in(0.09, 0.2), l = r.in(5.6, 9.4), w = r.in(-0.5, 0.5);
      if (Math.abs(Math.atan2(Math.sin(c), Math.cos(c))) < GAP - 0.05) continue;
      wood.add('gnarl', rope([on(2.95, a0 + (k ? 0.08 : -0.08), 1.5, 0.34), on(3.9, c, r.in(0.5, 0.75), 0.27), root(l * 0.66, c + w * 0.35, 0.12, 0.17), root(l * 0.86, c + w * 0.6, 0.05, 0.1), root(l, c + w, -0.3, 0.03)], i * 13 + k + 50, { seg: 22, round: 8 }));
    }
  }
  // (what shows between the ropes is more wood, in shade)
  wood.add('gnarl', rope([[0, 3.2, -0.3, 1.9], [0, 6, 0, 1.5], [0, 9.4, 0, 1.5], [0, 12, 0, 0.7], [0.3, 16, 0.2, 0.42], [0.2, 22, -0.4, 0.1]], 99, { seg: 24, round: 14 }), { open: 0.4 });

  // ---- branches, each ending in a pad of leaves ----------------------------------------------------------------------------------------------
  const spine = limbs.map((l) => new THREE.CatmullRomCurve3(l.line.map((p) => V(p[0], p[1], p[2]))));
  const dome = (q) => 13.4 + 12.4 * Math.max(0, 1 - (q / 20.5) ** 2) ** 0.62;
  limbs.forEach((l, i) => {
    const c = spine[i], tip = c.getPointAt(1); pads.push([tip, r.in(3.1, 3.9)]);
    for (let k = 0; k < 4; k++) {
      const t = lerp(0.36, 0.94, k / 3) + r.in(-0.04, 0.04), from = c.getPointAt(t), way = c.getTangentAt(t), s = k % 2 ? 1 : -1, q = Math.atan2(way.x, way.z) + s * r.in(0.7, 1.15), long = r.in(3.2, 5.4) * (l.kind === 2 ? 0.8 : 1), up = r.in(0.9, 2.5), end = V(from.x + Math.sin(q) * long, from.y + up, from.z + Math.cos(q) * long);
      const d = Math.hypot(end.x, end.z), top = dome(d) - 0.7; if (d > 19) { end.x *= 19 / d; end.z *= 19 / d; } end.y = Math.min(end.y, top);
      const mid = from.clone().lerp(end, 0.5); mid.y += r.in(-0.5, 0.2);
      wood.add('gnarl', rope([[...from.toArray(), 0.24 * (1.2 - t * 0.6)], [...mid.toArray(), 0.14], [...end.toArray(), 0.04]], i * 31 + k, { seg: 10, round: 7 }));
      pads.push([end, r.in(2.6, 3.7)]);
    }
  });
  // and the dome filled where the sky would still show through
  for (let k = 0; k < 240 && pads.length < 86; k++) {
    const a = r() * TAU, q = Math.sqrt(r()) * 17.5, p = V(Math.sin(a) * q, dome(q) - r.in(0.6, 2.4), Math.cos(a) * q);
    if (pads.some(([o, w]) => Math.hypot(o.x - p.x, (o.y - p.y) * 1.5, o.z - p.z) < w * 0.92)) continue;
    let best = null, near = 1e9; for (const c of spine) for (let t = 0.2; t <= 1; t += 0.1) { const o = c.getPointAt(t), d = o.distanceTo(p) + (o.y > p.y - 0.5 ? 6 : 0); if (d < near) { near = d; best = o; } }
    const mid = best.clone().lerp(p, 0.55); mid.y -= near * 0.08;
    wood.add('gnarl', rope([[...best.toArray(), 0.13], [...mid.toArray(), 0.09], [p.x, p.y - 0.2, p.z, 0.03]], k + 500, { seg: 8, round: 6 }));
    pads.push([p, r.in(2.5, 3.5)]);
  }

  // ---- the crown -------------------------------------------------------------------------------------------------------------------------------
  const sun = V(-0.45, 0.6, 0.35).normalize(), gold = new THREE.Color('#d6cb45'), green = new THREE.Color('#86a03a'), deep = new THREE.Color('#40632f'), tint = new THREE.Color(), n = V(), d = V(), sets = { [LEAF.stars]: new Cards(), [LEAF.maple]: new Cards(), [LEAF.mapleOpen]: new Cards() }, total = pads.reduce((s, p) => s + p[1] ** 2, 0), many = sharp ? 7600 : 4200, grow = sharp ? 1 : 1.3;
  for (const [p, rad] of pads) {
    const tone = r.in(0.88, 1.12), m = Math.round((many * rad * rad) / total);
    for (let i = 0; i < m; i++) {
      const a = r() * TAU, q = Math.sqrt(r()), up = r() < 0.8, high = Math.sqrt(Math.max(0, 1 - q * q));
      d.set(Math.cos(a) * q, (up ? high : -0.3) * 0.36 * r.in(0.5, 1.12), Math.sin(a) * q);
      const spot = p.clone().addScaledVector(d, rad), wide = V(spot.x, (spot.y - 13) * 1.3, spot.z).normalize();
      n.set(d.x * 0.8, up ? 0.95 : -0.3, d.z * 0.8).normalize().lerp(wide, 0.42).normalize();
      // (laid like shingles: out from the pad's middle, drooping at its rim)
      const u = V(Math.cos(a) + r.in(-0.5, 0.5), -0.2 - q * 0.65 + r.in(-0.3, 0.45), Math.sin(a) + r.in(-0.5, 0.5)).normalize(), s = V().crossVectors(u, V(0, 1, 0)).normalize().applyAxisAngle(u, r.in(-0.6, 0.6) + (r() < 0.5 ? 0 : Math.PI));
      const outer = up && q > 0.25, sheet1 = outer && r() < 0.6 ? LEAF.stars : r() < 0.72 ? LEAF.maple : LEAF.mapleOpen, size = (sheet1 === LEAF.stars ? 1.5 : 1.28) * grow * r.in(0.78, 1.2);
      // gold where the sun lies on it, green below, deep green within
      const depth = clamp((dome(Math.hypot(spot.x, spot.z)) - spot.y) / 5.5), light = clamp((up ? 0.42 + 0.5 * high * 0.6 + 0.3 * q : 0.05) + 0.22 * n.dot(sun) - depth * 0.75 + r.in(-0.14, 0.14));
      tint.copy(deep).lerp(green, clamp(light * 2.1)).lerp(gold, clamp((light - 0.44) * 2.1)).multiplyScalar(tone * (0.72 + 0.4 * light));
      sets[sheet1].add(spot.addScaledVector(u, -size / 2), u.clone().multiplyScalar(size), s.clone().multiplyScalar(size), n, tint);
    }
  }
  for (const [leaf, cards] of Object.entries(sets)) crown.add('leaves', cards.geometry(), { leaf: +leaf, sway: 0.09 });

  // ---- the way in: an arch of dressed stone, a lit passage, and four steps up to it ---------------------------------------------------------------
  const { half, high, front, sill, back } = DOOR, spring = high - half, q = rng(12), stone = (g, o) => wood.add('stone', g, o);
  const pale = () => new THREE.Color('#fff4e2').multiplyScalar(q.in(0.82, 1.12));
  for (let i = 0; i < 11; i++) { const a = ((i + 0.5) / 11) * Math.PI, w = (Math.PI * (half + 0.18)) / 11 - 0.02, key = i === 5; stone(hewn(w * (key ? 1.12 : 1), key ? 0.5 : 0.36, 0.62 + (key ? 0.1 : q.in(-0.04, 0.05)), i + 1, 0.025), { at: [Math.cos(a) * (half + (key ? 0.24 : 0.18)), sill + spring + Math.sin(a) * (half + (key ? 0.24 : 0.18)), front - 0.2], turn: [0, 0, a - Math.PI / 2], color: pale() }); }
  for (const s of [-1, 1]) { let y = sill - 0.08; for (let i = 0; y < sill + spring - 0.02; i++) { const h = Math.min(q.in(0.3, 0.44), sill + spring - y); stone(hewn(0.36 + (i % 2 ? 0.05 : -0.02), h - 0.015, 0.62 + q.in(-0.03, 0.04), i + s * 9 + 20, 0.025), { at: [s * (half + 0.18), y + h / 2, front - 0.2], color: pale() }); y += h; } }
  const tunnel = (g) => wood.add('wood', g, { open: 0.12, color: '#d9b083' });
  tunnel(sheet(26, 8, (u, v, p) => { const z = lerp(front - 0.4, back, v), w = half + 0.01; if (u < 0.3) p.set(-w, sill + (u / 0.3) * spring, z); else if (u > 0.7) p.set(w, sill + ((1 - u) / 0.3) * spring, z); else { const a = Math.PI * (1 - (u - 0.3) / 0.4); p.set(Math.cos(a) * w, sill + spring + Math.sin(a) * w, z); } }, (u, v) => [u * 5, v * 0.8]));
  wood.add('wood', new THREE.BoxGeometry(half * 2 + 0.1, 0.1, front - back + 0.2).translate(0, sill - 0.05, (front + back) / 2 - 0.05), { open: 0.2, color: '#c79a68' });
  // the door itself, planks and iron, thrown wide
  { const w = half * 2 - 0.08, h = w / 2, arch = new THREE.Shape(); arch.moveTo(0, 0); arch.lineTo(w, 0); arch.lineTo(w, spring - 0.04); arch.absarc(h, spring - 0.04, h, 0, Math.PI); arch.lineTo(0, 0);
    wood.add('wood', new THREE.ExtrudeGeometry(arch, { depth: 0.07, bevelEnabled: true, bevelSize: 0.01, bevelThickness: 0.01, bevelSegments: 1, curveSegments: 24 }).translate(0, 0, -0.035), { at: [-half + 0.02, sill + 0.02, front - 0.02], turn: -1.86, color: '#c9a173' });
    for (let i = 1; i < 7; i++) { const x = (i / 7) * w, tall = spring - 0.06 + Math.sqrt(h * h - (x - h) ** 2); wood.add('plain', new THREE.BoxGeometry(0.014, tall, 0.096).translate(x, tall / 2, 0), { at: [-half + 0.02, sill + 0.02, front - 0.02], turn: -1.86, color: '#2a1a10', solid: false }); }
    for (const y of [0.5, 1.85]) wood.add('plain', new THREE.BoxGeometry(w * 0.86, 0.07, 0.1).translate(w * 0.45, y, 0), { at: [-half + 0.02, sill + 0.02, front - 0.02], turn: -1.86, color: '#2b2622' }); }
  for (let k = 0; k < 4; k++) { const rad = 1.45 + k * 0.42, h = sill - k * 0.17, seg = 5 + k; for (let i = 0; i < seg; i++) stone(wedge(k ? rad - 0.5 : 0.02, rad, lerp(-1.62, 1.62, i / seg), lerp(-1.62, 1.62, (i + 1) / seg), h, k * 9 + i + 4), { at: [0, floor(0, front + 0.4), front + 0.02], color: '#fff2de' }); }

  // ---- lanterns on long cords from the lower limbs, and the two beside the door ----------------------------------------------------------------------
  const head = lanternHead();
  for (const l of LAMPS) if (l.cord) { const [x, y, z] = l.at; wood.add('plain', head.clone(), { at: [x, y + 0.26, z], scale: 1.5, solid: false }); wood.add('plain', new THREE.CylinderGeometry(0.008, 0.008, l.cord, 4).translate(0, l.cord / 2, 0), { at: [x, y + 0.26, z], color: '#3a2d22', solid: false }); }

  // moss on the roots' backs, warm wood above
  const use = stuffs(stacks, { sharp });
  for (const g of wood.kinds.get('gnarl')) {
    const p = g.attributes.position, N = g.attributes.normal, c = g.attributes.color;
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i) - floor(p.getX(i), p.getZ(i)), t = fbm(p.getX(i) * 0.9, y * 0.7, p.getZ(i) * 0.9), rd = Math.hypot(p.getX(i), p.getZ(i));
      warm.setRGB(1, 0.94, 0.86).multiplyScalar(0.8 + 0.42 * t); warm.lerp(moss, clamp((N.getY(i) - 0.3) * 1.5 + (t - 0.52) * 3) * clamp((3 - y) / 1.8) * clamp((rd - 2.4) / 1.6) * 0.8);
      c.setXYZ(i, warm.r, warm.g, warm.b);
    }
  }
  const group = new THREE.Group();
  // (under the crown the sky is mostly leaves; in the clefts between two ropes it is mostly wood)
  const body = wood.build(use, { shut: (p, m) => { const rd = Math.hypot(p.x, p.z), y = p.y; if (rd < 4.2 && y > 0.8 && y < 10 && p.z < DOOR.front - 0.3) return clamp(0.62 - 0.6 * ((m.x * p.x + m.z * p.z) / (rd || 1))) * 0.8; return clamp((14 - y) / 14) * clamp((13 - rd) / 9) * 0.34 + clamp((y - 10) / 8) * 0.24; } });
  const leaves = crown.build(use, { shut: (p) => clamp((dome(Math.hypot(p.x, p.z)) - p.y) / 7) * 0.5 });
  group.add(body, leaves);

  // the hall itself, seen through the arch: its own picture, hung well behind the wall, so it moves as you do
  const picture = new THREE.TextureLoader().load(new URL('../../places/vistas/small/heart.webp', import.meta.url).href); picture.colorSpace = THREE.SRGBColorSpace;
  const pane = new THREE.Mesh(new THREE.PlaneGeometry(half * 2 + 0.1, high + 0.1).translate(0, sill + high / 2, back + 0.02), paint({ uniforms: { map: { value: picture } }, vertex: 'varying vec3 vP, vQ; void main() { vQ = position; vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }', fragment: /* glsl */ `
    varying vec3 vP, vQ; uniform sampler2D map;
    void main() { vec3 v = normalize(vP - cameraPosition); vec2 q = vQ.xy + v.xy / max(-v.z, 0.25) * 3.4 - vec2(0.0, ${(sill + 1.9).toFixed(2)}); vec2 u = clamp(q / vec2(8.6, 4.84) + 0.5, 0.01, 0.99); vec3 c = texture2D(map, u).rgb; c = c * c * 0.4 + c * vec3(1.5, 1.2, 0.86); gl_FragColor = vec4(air(c * (0.6 + 0.35 * uLamps), vP), 1.0); }` }));
  group.add(pane);
  group.position.set(X, Y, Z); group.updateMatrixWorld(true);
  void place; void U; void noise;
  return { group, body, pads: pads.map(([p, w]) => [p.x + X, p.y + Y, p.z + Z, w]) };
}

export function create({ scene, land, stacks, sharp = true }) {
  const t = build(land, stacks, { sharp });
  scene.add(t.group);
  return { root: t.group, solid: t.body.userData.solid, pads: t.pads, at: [X, Y, Z], update() {} };
}
