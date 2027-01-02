// Makes world/creatures/*.bin from figures.mjs. Run it after changing a figure, then commit what it makes:
//   cd tools/creatures && npm install && node bake.mjs [stag doe fam-fox ...]        (a few seconds; see them at tools/shots/wild.html)
import { mkdirSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { MeshoptSimplifier as M } from 'meshoptimizer';
import { pack } from '../../world/src/island/crate.js';
import { FIGURES as WILD } from './figures.mjs';
import { FAMILIARS } from './familiars.mjs';
const FIGURES = { ...WILD, ...FAMILIARS };   // (a person's familiar: fam-fox ... its colours are zones, filled in when it is shown)
const OUT = new URL('../../world/creatures/', import.meta.url); mkdirSync(OUT, { recursive: true });
await M.ready;
// how many triangles a figure keeps up close, and further off
const KEEP = { stag: [9500, 2600], doe: [8500, 2300], fawn: [8500, 2300], rabbit: [6000, 1500], squirrel: [6000, 1500], mouse: [2200, 600], owl: [8000, 2200], fairy: [1900, 800] }, FAMILIAR = [7000, 2200];
const only = process.argv.slice(2);
for (const [name, make] of Object.entries(FIGURES)) {
  if (only.length && !only.includes(name)) continue;
  const f = make(), lists = {}, big = Math.max(...[...f.skin.p, ...f.coat.p].flat().map(Math.abs)) * 1.0001;
  // (the points stay as they were; only which triangles are drawn changes, sparing the places where the paint turns)
  const at = Float32Array.from(f.skin.p.flat()), look = Float32Array.from(f.skin.p.flatMap((_, i) => [...f.skin.n[i], ...(f.skin.l ?? f.skin.c)[i].map((v) => v * 1.5)])), full = Uint32Array.from(f.skin.i), still = Uint8Array.from(f.skin.c, (c) => (c[3] > 0.9 ? 1 : 0));   // (eyes keep every point)
  const lighter = (n, from) => M.simplifyWithAttributes(from, at, 3, look, 7, [0.4, 0.4, 0.4, 1, 1, 1, 1], still, n * 3, 0.05, [])[0], near = lighter((KEEP[name] ?? FAMILIAR)[0], full), far = lighter((KEEP[name] ?? FAMILIAR)[1], near);
  { // (points no longer used are left out)
    const to = new Map(), use = [near, far].map((l) => Array.from(l, (i) => { if (!to.has(i)) to.set(i, to.size); return to.get(i); })), from = [...to.keys()];
    for (const k of ['p', 'n', 'c', 'k', 'w', 'z']) if (f.skin[k]) f.skin[k] = from.map((i) => f.skin[k][i]); [f.skin.i, f.skin.far] = use;
  }
  const u8 = (l, n) => Uint8Array.from(l.flatMap((q) => Array.from({ length: n }, (_, i) => Math.round((q[i] ?? 0) * 255))));
  for (const k of ['skin', 'coat']) {
    const o = f[k]; if (!o.p.length) continue; if (o.p.length > 65535) throw Error(name + ' has too many points');
    lists[k + '.p'] = [Int16Array.from(o.p.flat().map((v) => Math.round((v / big) * 32767))), 3]; lists[k + '.n'] = Int8Array.from(o.n.flat().map((v) => Math.round(v * 127)));
    lists[k + '.c'] = u8(o.c, 4); lists[k + '.k'] = u8(o.k, 4); if (o.z) lists[k + '.z'] = u8(o.z, 4); lists[k + '.b'] = Uint8Array.from(o.w.flatMap((w) => [0, 1, 2, 3].map((i) => w[i]?.[0] ?? 0)));
    lists[k + '.w'] = Uint8Array.from(o.w.flatMap((w) => { const q = [0, 1, 2, 3].map((i) => Math.round((w[i]?.[1] ?? 0) * 255)); q[0] += 255 - q.reduce((a, b) => a + b); return q; })); lists[k + '.i'] = [Uint16Array.from(o.i), 3]; if (o.far) lists[k + '.far'] = [Uint16Array.from(o.far), 3];
  }
  if (f.wings) { lists['wings.p'] = Float32Array.from(f.wings.p.flat()); lists['wings.uv'] = Float32Array.from(f.wings.uv.flat()); lists['wings.i'] = Uint16Array.from(f.wings.i); }
  const z = gzipSync(pack(lists, { ...f.note, size: big, bones: f.bones.map((b) => [b.name, b.parent, b.at.map((v) => +v.toFixed(5))]) }), { level: 9 });
  writeFileSync(new URL(name + '.bin', OUT), z);
  console.log(name.padEnd(9), 'skin', f.skin.i.length / 3, 'far', f.skin.far.length / 3, 'tufts', f.coat.i.length / 3, 'triangles', (z.length / 1024).toFixed(0) + ' KB');
}
