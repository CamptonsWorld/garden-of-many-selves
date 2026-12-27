// What grows on the island and what lies on it: trees, undergrowth, flowers, stones, lamps and steps, set out by rule from
// the plan, the ground (land.js) and the painting's own colours. Pure sums; bake.mjs calls it once.
import { at, onMap, OWN, PLACES, SKERRIES, TOUR } from '../../world/src/island/plan.js';
import { along, fbm, GRID, noise, PATH, read, rng } from './land.js';

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), ease = (x) => { x = clamp(x); return x * x * (3 - 2 * x); }, lerp = (a, b, t) => a + (b - a) * t;
const hex = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16) / 255);

/** The kinds, by number: world/src/island/plants.js has a shape for each name. */
export const KINDS = ['maple', 'blossom', 'birch', 'young', 'round', 'tall', 'fern', 'flowers', 'spires', 'boulder', 'crag', 'step', 'lamp', 'lilac'];
const K = Object.fromEntries(KINDS.map((k, i) => [k, i]));

// The painting's woods: gold-green maples, deep green ones, pink and violet blossom, a few turning
const LEAF = { gold: ['#a9b14a', '#b9b352', '#9caa45', '#c0ac4c'], green: ['#6f8f3c', '#7d9a40', '#638538', '#87a045'], deep: ['#4a6d3a', '#55783c', '#456440'], pink: ['#dc9fbe', '#cf8cb4', '#e3b0c6'], violet: ['#a184cc', '#8f74c0', '#b698d8'], turning: ['#c9913f', '#c57c3a', '#bfa044'], spring: ['#9db75a', '#8fb052', '#a8bd62'] };
// and its low bushes in flower, thick along every path
const FLOWER = { violet: ['#a98fdc', '#9478cf', '#bba3e6', '#8d6fc6'], pink: ['#e59ac0', '#d982ae', '#efb4cf'], white: ['#f7f0f0', '#efe6f2'] };

const TREE = at(...PLACES.self.pin), FIRE = at(...PLACES.campfire.pin), OWNS = Object.values(OWN).map((o) => [...at(...o.pin), o.clear]);
/** What the pieces made in the page need left bare, 0 to 1: the Tree's foot and the way to its door, the fire's circle, and
 *  room round the arch, the den's door and the Fairy House. */
export const bareAt = (x, z) => {
  let k = 0; const on = (d, r) => { k = Math.max(k, ease((r + 0.5 - d) / 1)); };
  const tx = x - TREE[0], tz = z - TREE[1]; on(Math.hypot(tx, tz), 4.6); if (tz > 2) on(Math.abs(tx), 2.2 + (tz - 2) * 0.12 - Math.max(0, tz - 14));
  on(Math.hypot(x - FIRE[0], z - FIRE[1]), 4.1);
  for (const [a, b, r] of OWNS) { on(Math.hypot(x - a, z - b), r * 0.72); if (z > b && z < b + 9) on(Math.abs(x - a), r * 0.5 + (z - b) * 0.12); }
  return k;
};

/**
 * `land`: makeLand's; `near(x, z)`: { own: whose ground, 0-1; full: something stands here; lawn: grass may grow };
 * `painted(x, z)`: the painting's colour there, [r, g, b] 0-1; `kept`: the trees the places planted themselves, in metres.
 */
export function grow({ land, near, painted, kept }) {
  const r = rng(20261224), H = (x, z) => read(land.height, x, z), shore = (x, z) => read(land.coast, x, z), path = (x, z) => read(land.path, x, z), wet = (x, z) => read(land.wet, x, z), steepness = (x, z) => read(land.steep, x, z);
  const slope = (x, z, d = 0.8) => Math.hypot(H(x + d, z) - H(x - d, z), H(x, z + d) - H(x, z - d)) / (2 * d);
  const list = [];
  const put = (kind, x, z, { scale = 1, tint = '#ffffff', yaw = r() * 6.283, y = null, jitter = 0.08, lean = 0 } = {}) => { const c = Array.isArray(tint) ? tint : hex(tint), k = 1 + r.in(-jitter, jitter); list.push({ kind: K[kind], x, z, y, scale, yaw, lean, tint: c.map((v) => clamp(v * k * (1 + r.in(-jitter, jitter) * 0.5))) }); };
  /** Points no closer together than `apart(x, z)`, tried `n` times. */
  const spread = (n, apart, ok, make) => {
    const cell = 2, w = Math.ceil((GRID.nx * GRID.cell) / cell), held = new Map(), key = (x, z) => Math.floor((z - GRID.z0) / cell) * w + Math.floor((x - GRID.x0) / cell);
    let made = 0;
    for (let i = 0; i < n; i++) {
      const x = r.in(-122, 124), z = r.in(-104, 102);
      if (!ok(x, z)) continue;
      const s = apart(x, z), m = Math.ceil(s / cell);
      let clear = true;
      for (let b = -m; b <= m && clear; b++) for (let a = -m; a <= m && clear; a++) for (const q of held.get(key(x + a * cell, z + b * cell)) ?? []) if ((q[0] - x) ** 2 + (q[1] - z) ** 2 < s * s) { clear = false; break; }
      if (!clear) continue;
      const k = key(x, z);
      if (!held.has(k)) held.set(k, []);
      held.get(k).push([x, z]);
      make(x, z); made++;
    }
    return made;
  };
  /** Is this spot in front of a place, where people come up to it and where its picture is seen from? */
  const views = Object.values(PLACES).map((p) => { const [x, z] = at(...p.pin), s = p.turn ? -1 : 1; return { x, z, s, rx: p.core[0], rz: p.core[1] }; });
  const inView = (x, z) => views.some((v) => { const dz = (z - v.z) * v.s, dx = Math.abs(x - v.x); return dz > 0 && dz < v.rz + 9 && dx < 2.6 + dz * 0.32; });
  /** Where no tall tree may stand, so that every place can be seen from the air as it can on the painting. */
  const tree0 = at(...PLACES.self.pin);
  const inOpen = (x, z) => OWNS.some(([a, b, r]) => Math.hypot(x - a, z - b) < r + 2.2 || (z > b && z < b + 13 && Math.abs(x - a) < r * 0.6 + (z - b) * 0.24)) || Math.hypot(x - FIRE[0], z - FIRE[1]) < 8 || views.some((v) => { const dz = (z - v.z) * v.s, dx = Math.abs(x - v.x); return (dz > 0 && dz < v.rz + 14 && dx < v.rx * 0.62 + dz * 0.3) || (dx < v.rx + 4.2 && Math.abs(z - v.z) < v.rz + 3.2); });
  /** The tour's own windows: from where it comes toward a place, the line of sight to it stays open over the low bushes. */
  const sights = TOUR.flatMap((q, k) => {
    const id = PLACES[q[3]] && q[3]; if (!id || id === 'self') return [];
    const [cx, cz] = at(...PLACES[id].pin), from = [TOUR[k - 1], q, TOUR[k + 1]].filter(Boolean).flatMap((p, i, all) => { const a = at(p[0], p[1]), n = all[i + 1] && at(all[i + 1][0], all[i + 1][1]); return [[...a, p[2]], ...(n ? [[(a[0] + n[0]) / 2, (a[1] + n[1]) / 2, (p[2] + all[i + 1][2]) / 2]] : [])]; });
    return from.map(([x, z, h]) => ({ x, z, y: Math.max(0, H(x, z)) + h + 2.4, cx, cz, cy: PLACES[id].y + 0.9, wide: PLACES[id].core[0] * 0.55 }));
  });
  const hides = (x, z, tall, crown) => sights.some((s) => { const dx = s.cx - s.x, dz = s.cz - s.z, l2 = dx * dx + dz * dz, t = ((x - s.x) * dx + (z - s.z) * dz) / l2; if (t < 0.03 || t > 1) return false; const off = Math.hypot(s.x + dx * t - x, s.z + dz * t - z), y = lerp(s.y, s.cy, t), g = H(x, z); return off < crown + s.wide * t && y < g + tall && y > g + tall * 0.12; });
  const underTree = (x, z) => Math.hypot(x - tree0[0], (z - tree0[1]) * 1.06) < 22, byTree = (x, z) => Math.hypot(x - tree0[0], z - tree0[1]) < 13.5;

  // ---- trees: the painting says which colour stands where -------------------------------------------------------------------------
  const trunks = [];
  const colourOf = (x, z) => {
    let s = [0, 0, 0];
    for (const [a, b] of [[0, 0], [2, 0], [-2, 0], [0, 2], [0, -2]]) { const c = painted(x + a, z + b); s = s.map((v, i) => v + c[i] / 5); }
    const hi = Math.max(...s), lo = Math.min(...s), d = hi - lo, h = d < 1e-3 ? 0 : hi === s[0] ? ((s[1] - s[2]) / d + 6) % 6 : hi === s[1] ? (s[2] - s[0]) / d + 2 : (s[0] - s[1]) / d + 4;
    return { hue: h * 60, sat: d / (hi || 1), light: hi };
  };
  const north = (z) => ease((-30 - z) / 40);
  for (const t of kept) {
    // (a place's own near trees keep their stand and their colour)
    trunks.push([t.x, t.z, t.kind === 'bush' ? 0.6 : 2]);
    const kind = t.kind === 'birch' ? 'birch' : t.kind === 'young' ? 'young' : t.kind === 'bush' ? 'round' : 'maple';
    put(kind, t.x, t.z, { scale: t.scale * (t.kind === 'bush' ? 0.9 : 1), tint: t.leaves ?? '#7d9638', yaw: t.seed * 2.4, y: t.y, jitter: 0.03 });
  }
  const free = (x, z, gap) => { const n = near(x, z); return n.own < 0.3 && !n.full && path(x, z) > PATH + gap && wet(x, z) > 1.5; };
  let trees = 0;
  spread(26000, (x, z) => 4 + 2.6 * noise(x * 0.05 + 7, z * 0.05) + (shore(x, z) < 8 ? 0.8 : 0), (x, z) => shore(x, z) > (steepness(x, z) < 0.4 ? 8.5 : 2.6) && free(x, z, 1.2) && slope(x, z, 1.5) < 0.72 && !inOpen(x, z) && !underTree(x, z) && !trunks.some(([a, b, d]) => (a - x) ** 2 + (b - z) ** 2 < (d + 1.2) ** 2) && fbm(x * 0.035 + 20, z * 0.035) > 0.3, (x, z) => {
    const c = colourOf(x, z), edge = clamp((shore(x, z) - 3) / 16), q = r();
    // (the pool and the grove stand among birches; the painting's pinks and violets become blossom)
    const birches = [PLACES.pool, PLACES.grove].some((p) => { const [a, b] = at(...p.pin); return Math.hypot(x - a, z - b) < 21; });
    let kind = 'maple', tint = r.pick(q < 0.42 ? LEAF.gold : q < 0.78 ? LEAF.green : LEAF.deep), scale = lerp(0.56, 0.96, edge) * r.in(0.8, 1.16);
    const rosy = c.hue > 285 || c.hue < 12, blue = c.hue > 240 && c.hue <= 285;
    if ((rosy || blue) && c.sat > 0.13 && r() < 0.8) { kind = 'blossom'; tint = r.pick(blue ? LEAF.violet : LEAF.pink); scale *= 0.86; }
    else if (r() < 0.07) { kind = 'blossom'; tint = r.pick(r() < 0.6 ? LEAF.pink : LEAF.violet); scale *= 0.82; }
    else if (birches && r() < 0.62) { kind = 'birch'; tint = r.pick(LEAF.spring); scale = r.in(0.85, 1.2); }
    else if (r() < 0.05 + 0.05 * north(z)) tint = r.pick(LEAF.turning);
    else if (r() < 0.16) { kind = 'young'; tint = r.pick(LEAF.spring); scale = r.in(0.8, 1.25); }
    // (beside a path only small trees stand, so it stays open to the sky and can be followed from the air)
    if (path(x, z) < PATH + 3.1 && kind !== 'young') { if (r() < 0.55 || kind === 'blossom') { kind = 'blossom'; tint = r.pick(r() < 0.55 ? LEAF.pink : LEAF.violet); scale = r.in(0.46, 0.62); } else { kind = 'young'; tint = r.pick([...LEAF.spring, ...LEAF.gold]); scale = r.in(0.75, 1.15); } }
    { const [tall, crown] = { maple: [9.6, 3.6], blossom: [7, 3.3], birch: [9.4, 2], young: [4.4, 1.5] }[kind]; if (hides(x, z, tall * scale, crown * scale)) { if (kind !== 'young' && !hides(x, z, 3.2, 1.4)) { kind = 'young'; tint = r.pick(LEAF.spring); scale = 0.72; } else return; } }
    trunks.push([x, z, kind === 'young' ? 1.2 : 2.2 * scale]);
    put(kind, x, z, { scale, tint, lean: r.in(-0.05, 0.05) }); trees++;
  });

  // ---- undergrowth: thick between the trees, thin on the lawns, and flowers where people walk -------------------------------------------
  const wood = (() => { const m = new Map(); for (const [x, z, d] of trunks) { const k = `${Math.floor(x / 6)},${Math.floor(z / 6)}`; if (!m.has(k)) m.set(k, []); m.get(k).push([x, z, d]); } return (x, z) => { let best = 99; const i = Math.floor(x / 6), j = Math.floor(z / 6); for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) for (const [tx, tz] of m.get(`${i + a},${j + b}`) ?? []) best = Math.min(best, Math.hypot(tx - x, tz - z)); return best; }; })();
  const land1 = (x, z, gap) => shore(x, z) > (steepness(x, z) < 0.4 ? 7 : 1.4) && free(x, z, gap) && slope(x, z) < 1.05;
  const shrubs = spread(42000, (x, z) => 1.15 + 1.5 * noise(x * 0.09, z * 0.09 + 40), (x, z) => { const d = wood(x, z), p = path(x, z); return land1(x, z, 0.55) && d > 0.7 && (d < 4.6 || p < 4.6 || byTree(x, z) || r() < 0.4) && !(inView(x, z) && p > PATH + 0.9) && r() < 0.88; }, (x, z) => {
    const p = path(x, z), q = r(), c = colourOf(x, z), rosy = c.sat > 0.12 && (c.hue > 230 || c.hue < 14);
    // (round the great Tree the painting is violet and rose, with ferns between)
    if (byTree(x, z)) { if (q < 0.62) put('lilac', x, z, { scale: r.in(0.6, 1.05), tint: r.pick(noise(x * 0.16, z * 0.16 + 9) < 0.5 ? FLOWER.violet : FLOWER.pink) }); else if (q < 0.86) put('fern', x, z, { scale: r.in(0.9, 1.6), tint: r.pick(['#7fa33d', '#8fae48', '#6c9440']) }); else put('round', x, z, { scale: r.in(0.5, 0.85), tint: r.pick(LEAF.green) }); return; }
    if (r() < (rosy ? 0.62 : p < 5 ? 0.42 : 0.22) && shore(x, z) > 4) { const patch = noise(x * 0.07 + 11, z * 0.07 + 50); put('lilac', x, z, { scale: r.in(0.6, 1.1) * (p < 2.6 ? 0.72 : 1), tint: r.pick(rosy && c.hue > 290 ? FLOWER.pink : rosy ? FLOWER.violet : patch < 0.4 ? FLOWER.violet : patch < 0.62 ? FLOWER.pink : patch < 0.75 ? FLOWER.white : FLOWER.violet) }); return; }
    if (q < 0.5) put('round', x, z, { scale: r.in(0.55, 1.15) * (p < 2.4 ? 0.7 : 1), tint: r.pick([...LEAF.deep, ...LEAF.green, '#5f7f4a']) });
    else if (q < 0.62) put('round', x, z, { scale: r.in(0.5, 0.95), tint: r.pick(c.sat > 0.16 && (c.hue > 240 || c.hue < 10) ? [...LEAF.pink, ...LEAF.violet] : LEAF.gold) });
    else if (q < 0.7 && Math.hypot(x - FIRE[0], z - FIRE[1]) > 15) put('tall', x, z, { scale: r.in(0.7, 1.2), tint: r.pick(LEAF.deep) });
    else put('fern', x, z, { scale: r.in(0.6, 1.25), tint: r.pick(['#7fa33d', '#8fae48', '#6c9440', '#9aae4e']) });
  });
  const BLOOM = ['#ffffff', '#fff3d8', '#f3c6dc', '#c9a8ee', '#a98ae0', '#e58fb6', '#ffd98a'];
  const flowers = spread(30000, (x, z) => 0.95 + 1.6 * noise(x * 0.12 + 60, z * 0.12), (x, z) => { const p = path(x, z) - PATH, n = near(x, z), beds = p < 1.6 || n.own > 0.02 || fbm(x * 0.07 + 90, z * 0.07) > 0.56; return shore(x, z) > 5 && n.own < 0.6 && !n.full && p > 0.22 && wet(x, z) > 1.2 && slope(x, z) < 0.8 && beds; }, (x, z) => {
    const patch = Math.floor(noise(x * 0.1, z * 0.1 + 200) * 6.99), tint = r() < 0.75 ? BLOOM[patch] : r.pick(BLOOM);
    if (r() < 0.16) put('spires', x, z, { scale: r.in(0.7, 1.15), tint: r.pick(['#d58bc0', '#b48ae0', '#e7a6c8', '#9d86dc']) });
    else put('flowers', x, z, { scale: r.in(0.75, 1.3), tint });
  });

  // ---- stones ----------------------------------------------------------------------------------------------------------------------------------
  const STONE = ['#f1ece6', '#e3ddd8', '#efe6da', '#d9d2cd', '#ece4de'];
  spread(5200, () => 4.2, (x, z) => land1(x, z, 0.7) && wood(x, z) > 1, (x, z) => put('boulder', x, z, { scale: r.in(0.35, 1.15) * (r() < 0.12 ? 1.7 : 1), tint: r.pick(STONE) }));
  // rock breaking through wherever the ground is too steep to hold earth, and along the water
  const crags = spread(60000, (x, z) => (slope(x, z, 1) > 1.2 ? 1.55 : 2.3) + 1.2 * noise(x * 0.2, z * 0.2), (x, z) => { const d = shore(x, z), s = steepness(x, z), g = slope(x, z, 1); return s > 0.36 && near(x, z).own < 0.3 && path(x, z) > PATH + 1 && ((d > -2.6 && d < 1.6) || g > 0.95); }, (x, z) => {
    const g = slope(x, z, 1), s = clamp((steepness(x, z) - 0.5) / 3.5), low = shore(x, z) < 1.2;
    // (set back into the slope it breaks through, so that only its face stands out)
    const size = r.in(0.7, 1.35) * lerp(1, 2.1, s) * (low && g < 1 ? 0.75 : 1), dx = H(x + 1, z) - H(x - 1, z), dz = H(x, z + 1) - H(x, z - 1), l = Math.hypot(dx, dz) || 1, into = size * 0.52 * clamp((g - 0.6) / 1.2);
    put('crag', x + (dx / l) * into, z + (dz / l) * into, { y: H(x, z) - size * 0.2 * clamp(g - 0.6), scale: size, tint: r.pick(['#ece4db', '#f3eadf', '#dcd3cc', '#eadfd8', '#e2dad2']), jitter: 0.06 });
  });
  for (const [a, b, size] of SKERRIES) { const [x, z] = at(a, b); for (let i = 0, n = 2 + Math.round(size); i < n; i++) put('crag', x + r.in(-size, size) * 0.7, z + r.in(-size, size) * 0.7, { scale: size * r.in(0.55, 1.05), y: r.in(-0.6, 0.1), tint: r.pick(['#ece4db', '#dcd3cc', '#f3eadf']) }); }
  // (stones lie about on the beaches)
  spread(5000, () => 2.6, (x, z) => { const d = shore(x, z); return steepness(x, z) < 0.42 && d > -3 && d < 7 && near(x, z).own < 0.3 && path(x, z) > 1.4 && r() < 0.3; }, (x, z) => put('boulder', x, z, { scale: r.in(0.12, 0.5), tint: r.pick(['#f4ecdf', '#e8dfd3', '#fff5e6']) }));

  // ---- the paths: steps where they climb, and lamps ---------------------------------------------------------------
  let lamps = 0, steps = 0;
  const lampAt = [], taken = (x, z, d) => lampAt.some(([a, b]) => Math.hypot(a - x, b - z) < d);
  for (const { name, stairs, line, y } of land.lines) {
    let gone = 3, walked = 0;
    for (let i = 1; i < line.length - 1; i++) {
      const [x, z] = line[i], [ax, az] = line[i - 1], [bx, bz] = line[i + 1], l = Math.hypot(bx - ax, bz - az) || 1, dx = (bx - ax) / l, dz = (bz - az) / l, climb = (y[i + 1] - y[i - 1]) / l, own = near(x, z).own;
      gone += 0.5; walked += 0.5;
      // steps: one for every 15 cm the path rises, laid across it
      if (stairs && Math.abs(climb) > 0.12 && shore(x, z) > 0.6 && own < 0.7) {
        const before = Math.floor(y[i - 1] / 0.15), after = Math.floor(y[i] / 0.15);
        if (before !== after) { put('step', x, z, { yaw: Math.atan2(dx, dz) + (climb < 0 ? Math.PI : 0), scale: 1, y: Math.max(before, after) * 0.15 - 0.02, tint: r.pick(['#f1eae0', '#e8e0d6', '#f6eee2']), jitter: 0.05 }); steps++; }
        continue;
      }
      if (gone > 11 && own < 0.3 && shore(x, z) > 2) {
        const side = (lamps % 2 ? 1 : -1) * (PATH + 0.45), px = x - dz * side, pz = z + dx * side;
        if (path(px, pz) < PATH + 0.15 || taken(px, pz, 8)) continue;
        put('lamp', px, pz, { yaw: Math.atan2(-dz * -Math.sign(side), -(dx * Math.sign(side))), scale: r.in(0.95, 1.12), tint: '#ffffff', jitter: 0 });
        lampAt.push([px, pz]); lamps++; gone = 0;
      }
    }
    void name; void walked;
  }
  return { list, trunks, lampAt, said: { trees, kept: kept.length, shrubs, flowers, crags, lamps, steps, all: list.length } };
}

/** The list as small numbers: places to a centimetre or so, colours as square roots. */
export function packed(list, height) {
  const order = [...list].sort((a, b) => a.kind - b.kind || Math.floor(a.z / 16) - Math.floor(b.z / 16) || a.x - b.x), n = order.length;
  const where = new Int16Array(n * 3), how = new Uint8Array(n * 4), tint = new Uint8Array(n * 3), count = {};
  order.forEach((q, i) => {
    where.set([Math.round(q.x * 220), Math.round((q.y ?? read(height, q.x, q.z)) * 220), Math.round(q.z * 220)], i * 3);
    how.set([q.kind, Math.round((((q.yaw % 6.2832) + 6.2832) % 6.2832) / 6.2832 * 255), Math.round(clamp(q.scale / 5) * 255), Math.round((q.lean + 0.5) * 255)], i * 4);
    tint.set(q.tint.map((c) => Math.round(clamp(c) * 255)), i * 3);
    count[KINDS[q.kind]] = (count[KINDS[q.kind]] ?? 0) + 1;
  });
  return { where, how, tint, count };
}
void along; void onMap;
