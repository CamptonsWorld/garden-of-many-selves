// The clearing round the Tree of Self, dressed as the Garden's paintings dress it: wisteria arbours over the walk in,
// bunting and banners, toadstool rings, tiny lit doors among the roots, a signpost where each worn path leaves for its
// place, fairies streaking about on trails of light, and a few small creatures who live here.
// Plain flat colour throughout (the paint finish rounds it into strokes like the rest of the valley).
import * as THREE from '../../vendor/three/three.module.js';
import { ADD, glowTexture } from './tree-of-self.js';

const TAU = Math.PI * 2;
const flat = (hex, o = {}) => new THREE.MeshBasicMaterial({ color: hex, ...o });
const CLOTH = [0x7a2f52, 0xe9c983, 0x6f8f52, 0xb79ad8, 0xd98aa0, 0xf4efe2];

/**
 * @param field   the valley's meadow (heightAt)
 * @param tree    [x, z] of the great tree
 * @param toward  unit [x, z] from the tree to where the walk begins
 * @param girth   metres from the tree's middle to its bark
 * @param ways    [id, name, x, z]: the way to each of the Garden's places (unit vectors)
 */
export function createFairyClearing(field, tree, toward, girth, ways = []) {
  const group = new THREE.Group();
  const [tx, tz] = tree;
  const dir = new THREE.Vector2(toward[0], toward[1]);
  const side = new THREE.Vector2(dir.y, -dir.x);
  const ground = (x, z) => field.heightAt(x, z);
  /** A point d metres out along the walk in and s metres to its right, h above the ground. */
  const along = (d, s = 0, h = 0) => { const x = tx + dir.x * d + side.x * s, z = tz + dir.y * d + side.y * s; return new THREE.Vector3(x, ground(x, z) + h, z); };
  /** A point r metres from the tree at angle a (0 looks along +z), h above the ground. */
  const polar = (a, r, h = 0) => { const x = tx + Math.sin(a) * r, z = tz + Math.cos(a) * r; return new THREE.Vector3(x, ground(x, z) + h, z); };
  const walkIn = Math.atan2(dir.x, dir.y);
  let seed = 11;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const add = (geo, mat, at, to = group) => { const m = new THREE.Mesh(geo, mat); if (at) m.position.copy(at); to.add(m); return m; };
  const glowMap = glowTexture('rgba(255,248,220,1)', 'rgba(255,196,110,0.55)');
  const glows = [];
  const glow = (at, size, color = 0xffd08a, strength = 0.8, to = group) => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowMap, color, depthWrite: false, transparent: true, opacity: strength, ...ADD }));
    s.position.copy(at); s.scale.setScalar(size); s.userData = { base: strength, seed: rnd() * TAU };
    to.add(s); glows.push(s);
    return s;
  };
  const wood = flat(0x4b3524), woodHi = flat(0x6a4c33);

  // ---- bunting: a sagging line of little flags between two points -------------------------------------------------
  const flagPos = [], flagCol = [], lines = [], colour = new THREE.Color();
  function bunting(a, b, sag = 0.9, every = 0.62) {
    const n = Math.max(3, Math.round(a.distanceTo(b) / every)), pts = [];
    const across = new THREE.Vector3().subVectors(b, a).setY(0).normalize();
    for (let i = 0; i <= n; i++) { const t = i / n, p = a.clone().lerp(b, t); p.y -= sag * 4 * t * (1 - t); pts.push(p); }
    for (let i = 0; i < n; i++) {
      const p = pts[i], q = pts[i + 1], w = 0.5 * every, m = p.clone().lerp(q, 0.5);
      colour.setHex(CLOTH[(i + lines.length) % CLOTH.length]);
      flagPos.push(m.x - across.x * w * 0.5, m.y, m.z - across.z * w * 0.5, m.x + across.x * w * 0.5, m.y, m.z + across.z * w * 0.5, m.x, m.y - 0.46, m.z);
      for (let k = 0; k < 3; k++) flagCol.push(colour.r, colour.g, colour.b);
    }
    lines.push(new THREE.BufferGeometry().setFromPoints(pts));
  }

  // ---- wisteria arbours over the walk in --------------------------------------------------------------------------
  const blossom = new THREE.LatheGeometry([[0.001, 0], [0.13, -0.08], [0.2, -0.26], [0.17, -0.5], [0.09, -0.8], [0.001, -1]].map(([x, y]) => new THREE.Vector2(x, y)), 7);
  const wisteria = [new THREE.InstancedMesh(blossom, flat(0xb48be0), 420), new THREE.InstancedMesh(blossom, flat(0x8f6bc8), 420), new THREE.InstancedMesh(blossom, flat(0xd9c2f2), 420)];
  const counts = [0, 0, 0], m4 = new THREE.Matrix4(), quat = new THREE.Quaternion(), one = new THREE.Vector3();
  const hang = (at, length, wide = 1) => { const k = Math.floor(rnd() * 3); if (counts[k] >= 420) return; m4.compose(at, quat.setFromEuler(new THREE.Euler((rnd() - 0.5) * 0.14, rnd() * TAU, (rnd() - 0.5) * 0.14)), one.set(wide, length, wide)); wisteria[k].setMatrixAt(counts[k]++, m4); };
  const leafGeo = new THREE.IcosahedronGeometry(1, 0);
  const leaves = new THREE.InstancedMesh(leafGeo, flat(0x5f7d3a), 260), gold = new THREE.InstancedMesh(leafGeo, flat(0xc9b04a), 140);
  let nLeaf = 0, nGold = 0;
  const tuft = (at, s) => { const useGold = rnd() < 0.3 && nGold < 140; if (!useGold && nLeaf >= 260) return; m4.compose(at, quat.setFromEuler(new THREE.Euler(rnd() * 3, rnd() * 3, 0)), one.set(s, s * 0.6, s)); (useGold ? gold : leaves).setMatrixAt(useGold ? nGold++ : nLeaf++, m4); };
  const posts = [];
  const ARBOURS = [girth + 12, girth + 25, girth + 38]; // (well short of where the walk begins, so the first is seen whole)
  for (const d of ARBOURS) {
    const half = 3.6, high = 5.0, feet = [along(d, -half), along(d, half)], base = Math.min(feet[0].y, feet[1].y), pts = [];
    for (let i = 0; i <= 14; i++) { const t = i / 14, p = feet[0].clone().lerp(feet[1], t); p.y = base + high + Math.sin(t * Math.PI) * 1.9; pts.push(p); }
    for (const [i, f] of feet.entries()) {
      const top = pts[i ? 14 : 0], h = top.y - f.y + 0.4;
      add(new THREE.CylinderGeometry(0.16, 0.24, h, 8), i ? wood : woodHi, new THREE.Vector3(f.x, f.y + h / 2 - 0.4, f.z));
      posts.push(top.clone());
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    add(new THREE.TubeGeometry(curve, 28, 0.16, 7), wood);
    add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p, i) => p.clone().add(new THREE.Vector3(dir.x * 0.5, 0.15 + 0.1 * Math.sin(i), dir.y * 0.5)))), 28, 0.1, 6), woodHi);
    for (let i = 0; i < 110; i++) {
      const t = rnd(), p = curve.getPoint(t).add(new THREE.Vector3((rnd() - 0.5) * 1.3 * dir.x, 0, (rnd() - 0.5) * 1.3 * dir.y));
      hang(p.clone().add(new THREE.Vector3(0, -0.05, 0)), 0.6 + rnd() * 1.3 * (0.5 + Math.sin(t * Math.PI) * 0.5), 0.7 + rnd() * 0.6);
      if (i % 2) tuft(p.clone().add(new THREE.Vector3(0, 0.25 + rnd() * 0.3, 0)), 0.45 + rnd() * 0.5);
    }
    // a lantern hung under the middle of the arch
    const mid = curve.getPoint(0.5), lamp = mid.clone().add(new THREE.Vector3(0, -1.5, 0));
    add(new THREE.CylinderGeometry(0.012, 0.012, 1.2, 4), wood, mid.clone().add(new THREE.Vector3(0, -0.7, 0)));
    add(new THREE.BoxGeometry(0.3, 0.42, 0.3), flat(0xffd98c), lamp);
    add(new THREE.ConeGeometry(0.27, 0.2, 4).rotateY(Math.PI / 4), flat(0x2e2219), lamp.clone().add(new THREE.Vector3(0, 0.31, 0)));
    glow(lamp, 3.2, 0xffc878, 0.85);
  }
  // flags from arch to arch down both sides of the walk, and from the first arch up to the gateway's lantern posts
  for (let i = 0; i + 3 < posts.length; i += 2) { bunting(posts[i], posts[i + 2], 1.3); bunting(posts[i + 1], posts[i + 3], 1.3); }
  if (posts.length) for (const s of [0, 1]) bunting(posts[s], along(girth + 0.6, (s ? 1 : -1) * girth * 0.3, girth * 0.95), 1.6);

  // ---- a ring of flag poles round the trodden ring, lanterns on their tops, flags strung between -------------------
  const POLES = 14, poleTops = [];
  for (let i = 0; i < POLES; i++) {
    const a = walkIn + ((i + 0.5) / POLES) * TAU, foot = polar(a, 31 + 1.5 * Math.sin(i * 2.1)), h = 5.6 + 0.7 * Math.sin(i * 1.3);
    add(new THREE.CylinderGeometry(0.07, 0.11, h, 7), i % 2 ? wood : woodHi, foot.clone().add(new THREE.Vector3(0, h / 2 - 0.2, 0)));
    const top = foot.clone().add(new THREE.Vector3(0, h - 0.25, 0));
    add(new THREE.SphereGeometry(0.17, 8, 6), flat(0xffe3a0), top.clone().add(new THREE.Vector3(0, 0.22, 0)));
    glow(top.clone().add(new THREE.Vector3(0, 0.22, 0)), 2.1, 0xffd08a, 0.7);
    poleTops.push(top);
  }
  for (let i = 0; i < POLES - 1; i++) bunting(poleTops[i], poleTops[i + 1], 1.5); // (the span over the walk in is left open)

  // ---- two tall banners either side of the gateway -----------------------------------------------------------------
  const banners = [];
  for (const s of [-1, 1]) {
    const foot = along(girth + 7.5, s * (girth * 0.55 + 4.5)), h = 10.5;
    add(new THREE.CylinderGeometry(0.1, 0.16, h, 8), wood, foot.clone().add(new THREE.Vector3(0, h / 2 - 0.3, 0)));
    add(new THREE.ConeGeometry(0.22, 0.5, 6), flat(0xe9c983), foot.clone().add(new THREE.Vector3(0, h - 0.05, 0)));
    const shape = new THREE.Shape();
    shape.moveTo(0, 0); shape.lineTo(1.7, 0); shape.lineTo(1.7, -5.6); shape.lineTo(0.85, -4.7); shape.lineTo(0, -5.6); shape.lineTo(0, 0);
    const cloth = new THREE.Group();
    cloth.position.copy(foot).add(new THREE.Vector3(0, h - 0.7, 0));
    cloth.rotation.y = Math.atan2(side.x * s, side.y * s) - Math.PI / 2;
    add(new THREE.ShapeGeometry(shape), flat(s < 0 ? 0x7a2f52 : 0x3d5a3a, { side: THREE.DoubleSide }), null, cloth).position.x = 0.12;
    const edge = new THREE.Shape();
    edge.moveTo(0.12, -0.12); edge.lineTo(1.58, -0.12); edge.lineTo(1.58, -0.24); edge.lineTo(0.12, -0.24);
    for (const z of [0.012, -0.012]) { const g = add(new THREE.ShapeGeometry(edge), flat(0xe9c983, { side: THREE.DoubleSide }), null, cloth); g.position.set(0.12, 0, z); }
    // the Garden's mark: an arch with a light in it
    const mark = new THREE.Shape();
    mark.moveTo(-0.42, -0.5); mark.lineTo(-0.42, 0.1); mark.absarc(0, 0.1, 0.42, Math.PI, 0, true); mark.lineTo(0.42, -0.5); mark.lineTo(0.3, -0.5); mark.lineTo(0.3, 0.1); mark.absarc(0, 0.1, 0.3, 0, Math.PI, false); mark.lineTo(-0.3, -0.5);
    for (const z of [0.014, -0.014]) {
      const g = add(new THREE.ShapeGeometry(mark), flat(0xe9c983, { side: THREE.DoubleSide }), null, cloth); g.position.set(0.97, -2.0, z);
      const dot = add(new THREE.CircleGeometry(0.13, 12), flat(0xfff0c4, { side: THREE.DoubleSide }), null, cloth); dot.position.set(0.97, -2.05, z);
    }
    group.add(cloth);
    banners.push({ cloth, base: cloth.rotation.y, p: rnd() * TAU });
  }

  // ---- toadstools: rings and drifts of them ------------------------------------------------------------------------
  const CAPS = 190;
  const caps = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 6, 0, TAU, 0, Math.PI / 2), flat(0xffffff), CAPS);
  const stems = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.22, 0.3, 1, 7).translate(0, 0.5, 0), flat(0xefe6d2), CAPS);
  const spots = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 6, 4), flat(0xfff7e6), CAPS * 4);
  let nCap = 0, nSpot = 0;
  const CAP_COLOURS = [0xc23b34, 0xc23b34, 0xd9703a, 0x9a78c8, 0xe0b85a];
  function toadstool(x, z, s) {
    if (nCap >= CAPS) return;
    const y = ground(x, z), high = s * (0.9 + rnd() * 0.7), r = s * (0.55 + rnd() * 0.35);
    m4.compose(new THREE.Vector3(x, y - 0.03, z), quat.identity(), one.set(s * 0.5, high, s * 0.5)); stems.setMatrixAt(nCap, m4);
    m4.compose(new THREE.Vector3(x, y + high - 0.02, z), quat.identity(), one.set(r, r * 0.62, r)); caps.setMatrixAt(nCap, m4);
    caps.setColorAt(nCap++, colour.setHex(CAP_COLOURS[Math.floor(rnd() * CAP_COLOURS.length)]));
    for (let k = 0; k < 4; k++) { const a = rnd() * TAU, e = 0.25 + rnd() * 0.5; m4.compose(new THREE.Vector3(x + Math.cos(a) * r * Math.cos(e) * 0.96, y + high - 0.02 + r * 0.62 * Math.sin(e) * 0.97, z + Math.sin(a) * r * Math.cos(e) * 0.96), quat.identity(), one.setScalar(r * 0.11)); spots.setMatrixAt(nSpot++, m4); }
  }
  const rings = [along(girth + 20, -9), along(girth + 34, 10), along(girth + 49, -8), polar(walkIn + 1.9, 37), polar(walkIn - 2.3, 40), polar(walkIn + 3.0, 34)];
  for (const c of rings) {
    const n = 9 + Math.floor(rnd() * 4), r = 1.5 + rnd() * 0.9;
    for (let i = 0; i < n; i++) { const a = (i / n) * TAU + rnd() * 0.2; toadstool(c.x + Math.cos(a) * r, c.z + Math.sin(a) * r, 0.16 + rnd() * 0.2); }
    glow(new THREE.Vector3(c.x, c.y + 0.3, c.z), r * 2.6, 0xc9b6ff, 0.28);
  }
  // big ones among the roots, and a scatter by the walk
  for (let i = 0; i < 16; i++) { const a = walkIn + (rnd() < 0.5 ? 1 : -1) * (0.35 + rnd() * 2.6), p = polar(a, girth + 2 + rnd() * 9); toadstool(p.x, p.z, 0.5 + rnd() * 0.9); }
  for (let i = 0; i < 46; i++) { const p = along(girth + 6 + rnd() * 60, (rnd() < 0.5 ? 1 : -1) * (3.6 + rnd() * 9)); toadstool(p.x, p.z, 0.12 + rnd() * 0.22); }

  // ---- tiny doors in the roots, each with its lit window ----------------------------------------------------------
  const arch = (w, h) => { const s = new THREE.Shape(); s.moveTo(-w / 2, 0); s.lineTo(-w / 2, h - w / 2); s.absarc(0, h - w / 2, w / 2, Math.PI, 0, true); s.lineTo(w / 2, 0); return s; };
  const doorGeo = new THREE.ShapeGeometry(arch(0.5, 0.86), 10), frameGeo = new THREE.ShapeGeometry(arch(0.66, 0.98), 10), DOORS = [0x7a4a2a, 0x5b6f3c, 0x7a2f52, 0x3d5a78, 0xb5582e];
  for (let i = 0; i < 9; i++) {
    const a = walkIn + 0.45 + (i / 8) * (TAU - 0.9), r = girth + 0.5 + 0.5 * rnd(), p = polar(a, r, 0.05), g = new THREE.Group();
    g.position.copy(p); g.rotation.y = a;
    add(frameGeo, flat(0xb9ab92), new THREE.Vector3(0, 0, 0), g);
    add(doorGeo, flat(DOORS[i % DOORS.length]), new THREE.Vector3(0, 0, 0.02), g);
    add(new THREE.SphereGeometry(0.03, 6, 5), flat(0xe9c983), new THREE.Vector3(0.14, 0.38, 0.05), g);
    const win = add(new THREE.CircleGeometry(0.16, 12), flat(0xffe3a0), new THREE.Vector3(0.1 + 0.5 * Math.sin(i * 2), 1.5 + 0.3 * Math.cos(i * 3), 0.02), g);
    add(new THREE.RingGeometry(0.16, 0.205, 14), flat(0xb9ab92), win.position.clone().setZ(0.025), g);
    group.add(g);
    glow(p.clone().add(new THREE.Vector3(Math.sin(a) * 0.3, win.position.y, Math.cos(a) * 0.3)), 1.5, 0xffc878, 0.6);
  }

  // ---- a signpost where each path leaves the ring for its place ---------------------------------------------------
  const board = new THREE.Shape();
  board.moveTo(-0.95, -0.2); board.lineTo(0.75, -0.2); board.lineTo(1.05, 0); board.lineTo(0.75, 0.2); board.lineTo(-0.95, 0.2); board.lineTo(-0.95, -0.2);
  const boardGeo = new THREE.ShapeGeometry(board);
  { const p = boardGeo.attributes.position, uv = boardGeo.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, (p.getX(i) + 0.95) / 2, (p.getY(i) + 0.2) / 0.4); }
  const sign = (text, back) => {
    const c = document.createElement('canvas'); c.width = 512; c.height = 102;
    const g = c.getContext('2d'); g.fillStyle = '#6a4c33'; g.fillRect(0, 0, 512, 102);
    g.strokeStyle = 'rgba(40,24,12,.5)'; g.lineWidth = 2; for (let i = 0; i < 7; i++) { g.beginPath(); g.moveTo(0, 12 + i * 13 + Math.sin(i) * 3); g.lineTo(512, 14 + i * 13 + Math.cos(i * 2) * 3); g.stroke(); }
    g.fillStyle = '#fbe7b4'; g.textAlign = 'center'; g.textBaseline = 'middle';
    let px = 52; do { g.font = `600 ${px}px "EB Garamond", "Cormorant Garamond", Georgia, serif`; px -= 2; } while (g.measureText(text).width > 410);
    if (back) { g.translate(512, 0); g.scale(-1, 1); }
    g.fillText(text, 232, 54);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  };
  const perches = [];
  for (const [, name, wx, wz] of ways) {
    const a = Math.atan2(wx, wz), foot = polar(a + 0.085, 30.5), g = new THREE.Group();
    g.position.copy(foot);
    add(new THREE.CylinderGeometry(0.07, 0.1, 3.1, 7), wood, new THREE.Vector3(0, 1.4, 0), g);
    const arm = new THREE.Group(); arm.position.y = 2.55; arm.rotation.y = a - Math.PI / 2; // the board's point looks down the path
    add(boardGeo, new THREE.MeshBasicMaterial({ map: sign(name, false) }), new THREE.Vector3(0, 0, 0.03), arm);
    add(boardGeo, new THREE.MeshBasicMaterial({ map: sign(name, true), side: THREE.BackSide }), new THREE.Vector3(0, 0, -0.03), arm);
    g.add(arm); group.add(g);
    perches.push(foot.clone().add(new THREE.Vector3(0, 2.95, 0)));
  }

  // ---- small creatures ------------------------------------------------------------------------------------------------
  const ball = new THREE.SphereGeometry(1, 10, 8), cone = new THREE.ConeGeometry(1, 1, 6), leg = new THREE.CylinderGeometry(1, 0.8, 1, 6).translate(0, -0.5, 0);
  const part = (to, geo, mat, x, y, z, sx, sy, sz, rx = 0, rz = 0) => { const m = add(geo, mat, new THREE.Vector3(x, y, z), to); m.scale.set(sx, sy, sz); m.rotation.set(rx, 0, rz); return m; };
  const critters = [];
  function rabbit(at, colourHex) {
    const g = new THREE.Group(), fur = flat(colourHex), pale = flat(0xf1e9dc);
    part(g, ball, fur, 0, 0.2, 0, 0.16, 0.17, 0.25);
    part(g, ball, fur, 0, 0.36, 0.2, 0.11, 0.11, 0.13);
    const ears = [part(g, ball, fur, -0.05, 0.56, 0.17, 0.03, 0.13, 0.045, -0.2), part(g, ball, fur, 0.05, 0.56, 0.17, 0.03, 0.13, 0.045, -0.2)];
    part(g, ball, pale, 0, 0.22, -0.24, 0.07, 0.07, 0.07);
    part(g, ball, flat(0x241812), -0.07, 0.39, 0.29, 0.018, 0.018, 0.018); part(g, ball, flat(0x241812), 0.07, 0.39, 0.29, 0.018, 0.018, 0.018);
    g.scale.setScalar(1.25); group.add(g);
    critters.push({ kind: 'rabbit', g, ears, home: at.clone(), r: 1.6 + rnd() * 2.6, p: rnd() * TAU, speed: 0.25 + rnd() * 0.3 });
  }
  function deer(at, yaw, small) {
    const g = new THREE.Group(), coat = flat(small ? 0xb98556 : 0xa8754a), dark = flat(0x5a3d28), pale = flat(0xf1e4cf), k = small ? 0.62 : 1;
    part(g, ball, coat, 0, 1.0, 0, 0.3, 0.3, 0.62);
    for (const [x, z] of [[-0.17, 0.42], [0.17, 0.42], [-0.17, -0.42], [0.17, -0.42]]) part(g, leg, dark, x, 0.82, z, 0.055, 0.84, 0.055);
    const neck = new THREE.Group(); neck.position.set(0, 1.12, 0.5); g.add(neck);
    part(neck, ball, coat, 0, 0.3, 0.12, 0.13, 0.36, 0.14, 0.5);
    part(neck, ball, coat, 0, 0.62, 0.34, 0.11, 0.12, 0.2);
    part(neck, ball, dark, 0, 0.6, 0.53, 0.035, 0.035, 0.035);
    part(neck, ball, coat, -0.13, 0.76, 0.26, 0.035, 0.1, 0.06, 0, 0.5); part(neck, ball, coat, 0.13, 0.76, 0.26, 0.035, 0.1, 0.06, 0, -0.5);
    if (!small) for (const s of [-1, 1]) { part(neck, leg, dark, s * 0.07, 1.1, 0.26, 0.018, 0.34, 0.018, 0, -s * 0.35); part(neck, leg, dark, s * 0.2, 1.05, 0.26, 0.014, 0.2, 0.014, 0, -s * 0.9); }
    part(g, ball, pale, 0, 1.1, -0.62, 0.08, 0.1, 0.06);
    if (small) for (let i = 0; i < 5; i++) part(g, ball, pale, (rnd() - 0.5) * 0.3, 1.22 + rnd() * 0.06, (rnd() - 0.5) * 0.7, 0.03, 0.02, 0.03);
    g.scale.setScalar(k * 1.15); g.position.copy(at); g.rotation.y = yaw; group.add(g);
    critters.push({ kind: 'deer', g, neck, p: rnd() * TAU });
  }
  function squirrel(a) {
    const g = new THREE.Group(), fur = flat(0xb5582e);
    part(g, ball, fur, 0, 0.14, 0, 0.08, 0.1, 0.13);
    part(g, ball, fur, 0, 0.26, 0.11, 0.06, 0.06, 0.07);
    const tail = part(g, ball, flat(0xc9703c), 0, 0.3, -0.16, 0.07, 0.19, 0.08, -0.35);
    part(g, cone, fur, -0.035, 0.34, 0.1, 0.02, 0.05, 0.02); part(g, cone, fur, 0.035, 0.34, 0.1, 0.02, 0.05, 0.02);
    g.scale.setScalar(1.5); group.add(g);
    critters.push({ kind: 'squirrel', g, tail, a, p: rnd() * TAU });
  }
  function owl(at, yaw) {
    const g = new THREE.Group(), feather = flat(0x8a7358);
    part(g, ball, feather, 0, 0.3, 0, 0.19, 0.3, 0.17);
    const head = new THREE.Group(); head.position.y = 0.62; g.add(head);
    part(head, ball, flat(0x9c8566), 0, 0, 0, 0.19, 0.16, 0.16);
    for (const s of [-1, 1]) { part(head, ball, flat(0xffe9a8), s * 0.075, 0.02, 0.135, 0.05, 0.05, 0.02); part(head, ball, flat(0x1c130d), s * 0.075, 0.02, 0.152, 0.022, 0.022, 0.012); part(head, cone, feather, s * 0.12, 0.17, 0, 0.04, 0.1, 0.04); }
    part(head, cone, flat(0xd9a03c), 0, -0.03, 0.16, 0.025, 0.06, 0.025, Math.PI / 2);
    part(g, ball, flat(0xcbb793), 0, 0.26, 0.1, 0.13, 0.2, 0.09);
    g.position.copy(at); g.rotation.y = yaw; g.scale.setScalar(1.3); group.add(g);
    critters.push({ kind: 'owl', g, head, p: rnd() * TAU });
  }
  [[girth + 52, 6.5, 0xb89a7a], [girth + 45, -7.5, 0xe9e0d2], [girth + 30, 8, 0x8f7558], [girth + 18, -7, 0xb89a7a], [girth + 9, 9, 0xe9e0d2]].forEach(([d, s, c]) => rabbit(along(d, s), c));
  rabbit(polar(walkIn + 2.2, 34), 0xb89a7a); rabbit(polar(walkIn - 1.7, 36), 0x8f7558);
  { const a = walkIn + 0.62, p = polar(a, 52); deer(p, a + Math.PI * 0.75, false); deer(polar(a + 0.06, 49.5), a + Math.PI * 0.6, true); }
  { const a = walkIn - 0.95, p = polar(a, 58); deer(p, a + Math.PI * 1.2, false); }
  for (const a of [walkIn + 0.42, walkIn - 0.5, walkIn + 1.7, walkIn - 2.4]) squirrel(a);
  if (posts.length) owl(posts[1].clone().add(new THREE.Vector3(0, 0.1, 0)), walkIn);
  if (perches.length > 3) { owl(perches[3], Math.atan2(tx - perches[3].x, tz - perches[3].z)); }

  // ---- fairies: quick lights on trails, looping the trunk, the arches and the lanterns --------------------------------
  const FAIRIES = 26, TRAIL = 22, HUES = [0xffe9a6, 0xffc6e0, 0xc9b6ff, 0xb9f0d0, 0xfff3d0];
  const fairies = [];
  for (let i = 0; i < FAIRIES; i++) {
    const near = i % 3 === 0; // every third keeps to the walk in, weaving through the arches
    fairies.push({
      c: new THREE.Color(HUES[i % HUES.length]), near,
      a0: rnd() * TAU, w: (rnd() < 0.5 ? -1 : 1) * (near ? 0.5 + rnd() * 0.4 : 0.16 + rnd() * 0.22),
      r0: near ? 3 + rnd() * 3.5 : girth + 5 + rnd() * 30, r1: near ? 1.5 : 3 + rnd() * 9, wr: 0.5 + rnd() * 0.9,
      h0: near ? 2.6 + rnd() * 2 : 2 + rnd() * 13, h1: 0.8 + rnd() * 2.6, wh: 0.7 + rnd() * 1.3, p: rnd() * TAU,
      d: girth + 12 + rnd() * 46, wd: 0.11 + rnd() * 0.12,
    });
  }
  const fairyAt = (f, t, out) => {
    const a = f.a0 + f.w * t, r = f.r0 + f.r1 * Math.sin(f.wr * t + f.p);
    if (f.near) { const d = f.d + 20 * Math.sin(f.wd * t + f.p), s = Math.sin(a) * r, x = tx + dir.x * d + side.x * s, z = tz + dir.y * d + side.y * s; return out.set(x, ground(x, z) + f.h0 + f.h1 * Math.sin(f.wh * t + f.p * 2) + Math.cos(a) * 1.2, z); }
    const x = tx + Math.sin(a) * r, z = tz + Math.cos(a) * r;
    return out.set(x, ground(x, z) + f.h0 + f.h1 * Math.sin(f.wh * t + f.p * 2), z);
  };
  const headPos = new Float32Array(FAIRIES * 3), headCol = new Float32Array(FAIRIES * 3), trailPos = new Float32Array(FAIRIES * TRAIL * 3), trailCol = new Float32Array(FAIRIES * TRAIL * 3);
  fairies.forEach((f, i) => { headCol.set([f.c.r, f.c.g, f.c.b], i * 3); for (let k = 0; k < TRAIL; k++) { const fade = (1 - k / TRAIL) ** 1.6 * 0.85; trailCol.set([f.c.r * fade, f.c.g * fade, f.c.b * fade], (i * TRAIL + k) * 3); } });
  const cloud = (pos, col, size) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const p = new THREE.Points(g, new THREE.PointsMaterial({ map: glowMap, vertexColors: true, size, sizeAttenuation: true, depthWrite: false, transparent: true, ...ADD }));
    p.frustumCulled = false; group.add(p);
    return g;
  };
  const headGeo = cloud(headPos, headCol, 2.1), trailGeo = cloud(trailPos, trailCol, 0.95);

  // ---- put the gathered things in ---------------------------------------------------------------------------------
  const flags = new THREE.BufferGeometry();
  flags.setAttribute('position', new THREE.Float32BufferAttribute(flagPos, 3));
  flags.setAttribute('color', new THREE.Float32BufferAttribute(flagCol, 3));
  add(flags, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }));
  const cord = new THREE.LineBasicMaterial({ color: 0x3b2a1d });
  for (const l of lines) group.add(new THREE.Line(l, cord));
  wisteria.forEach((w, k) => { w.count = counts[k]; w.instanceMatrix.needsUpdate = true; w.frustumCulled = false; group.add(w); });
  leaves.count = nLeaf; gold.count = nGold;
  caps.count = stems.count = nCap; spots.count = nSpot;
  for (const m of [leaves, gold, caps, stems, spots]) { m.instanceMatrix.needsUpdate = true; m.frustumCulled = false; group.add(m); }
  if (caps.instanceColor) caps.instanceColor.needsUpdate = true;

  let clock = 0;
  const v = new THREE.Vector3();
  return {
    group,
    /** `dusk` 0 by day to 1 at sunset: the lights grow as the light goes. `still` holds everything where it is. */
    update(dt, dusk = 0.5, still = false) {
      if (!still) clock += dt;
      const t = clock;
      for (const g of glows) g.material.opacity = g.userData.base * (0.5 + 0.5 * dusk) * (0.9 + 0.1 * Math.sin(t * 6.1 + g.userData.seed));
      for (const b of banners) b.cloth.rotation.y = b.base + 0.16 * Math.sin(t * 0.9 + b.p) + 0.05 * Math.sin(t * 2.3 + b.p * 2);
      for (let i = 0; i < FAIRIES; i++) {
        const f = fairies[i];
        fairyAt(f, t, v); headPos.set([v.x, v.y, v.z], i * 3);
        for (let k = 0; k < TRAIL; k++) { fairyAt(f, t - (k + 1) * 0.034, v); trailPos.set([v.x, v.y, v.z], (i * TRAIL + k) * 3); }
      }
      headGeo.attributes.position.needsUpdate = trailGeo.attributes.position.needsUpdate = true;
      for (const c of critters) {
        if (c.kind === 'rabbit') {
          // a few hops round its patch, then a sit
          const cycle = (t * c.speed + c.p) % 4, moving = cycle < 2.4, a = c.p + (Math.floor((t * c.speed + c.p) / 4) * 2.4 + Math.min(cycle, 2.4)) * 1.1;
          const x = c.home.x + Math.cos(a) * c.r, z = c.home.z + Math.sin(a) * c.r;
          c.g.position.set(x, ground(x, z) + (moving ? Math.abs(Math.sin(cycle * 6.5)) * 0.22 : 0), z);
          c.g.rotation.y = -a + (moving ? 0 : 0.6 * Math.sin(t * 0.7 + c.p));
          for (const e of c.ears) e.rotation.x = -0.2 + (moving ? -0.5 : 0.12 * Math.sin(t * 3 + c.p));
        } else if (c.kind === 'deer') {
          const graze = 0.5 + 0.5 * Math.sin(t * 0.23 + c.p);
          c.neck.rotation.x = graze > 0.62 ? (graze - 0.62) * 3.4 : 0;
          c.neck.rotation.y = graze < 0.4 ? 0.5 * Math.sin(t * 0.5 + c.p) : 0;
        } else if (c.kind === 'squirrel') {
          const k = 0.5 + 0.5 * Math.sin(t * 0.6 + c.p), r = girth + 1.2 + k * 9, x = tx + Math.sin(c.a) * r, z = tz + Math.cos(c.a) * r;
          c.g.position.set(x, ground(x, z) + 0.05, z);
          c.g.rotation.y = c.a + (Math.cos(t * 0.6 + c.p) > 0 ? 0 : Math.PI);
          c.tail.rotation.x = -0.35 + 0.25 * Math.sin(t * 5 + c.p);
        } else c.head.rotation.y = 1.1 * Math.sin(t * 0.3 + c.p) * (Math.sin(t * 0.11 + c.p) > 0 ? 1 : 0.2);
      }
    },
  };
}
