// Makes world/island/: the whole Garden as one island, from the painted map's plan (world/src/island/plan.js) and the 3D
// places' own code. Run it after changing either one, then commit what it makes:
//   cd tools/island && npm install && node bake.mjs            (all of it, about two minutes)
//   node bake.mjs pool moon                                    (only these places; the rest are read from the last run)
//   node bake.mjs ground                                       (no place at all: only what grows, and the ground)
// It opens the site's own files in a browser without a window, on its own small server.
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { extname, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import { at, LIGHTS, PLACES } from '../../world/src/island/plan.js';
import { pack } from '../../world/src/island/crate.js';
import { coreOf, GRID, makeLand } from './land.js';
import { bareAt, grow, packed } from './grow.js';
import { paintGround } from './paint.js';
import { HALF, SIDE } from './size.js';

const HERE = fileURLToPath(new URL('.', import.meta.url)), ROOT = resolve(HERE, '../..'), OUT = join(ROOT, 'world/island'), KEPT = join(HERE, '.kept');
const { chromium } = createRequire(import.meta.url)('playwright');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.wasm': 'application/wasm' };
const loose = new Map();   // things handed to the pages that are not files
const server = createServer((req, res) => {
  const name = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (loose.has(name)) { res.writeHead(200, { 'content-type': 'application/octet-stream' }).end(loose.get(name)); return; }
  if (name === '/bake.html') { res.writeHead(200, { 'content-type': 'text/html' }).end('<!doctype html><script type="importmap">{"imports":{"three":"/world/vendor/three/three.module.js"}}</script><body data-place="x"><canvas id="view"></canvas>'); return; }
  const path = normalize(join(ROOT, name));
  if (!path.startsWith(ROOT) || !existsSync(path) || statSync(path).isDirectory()) { res.writeHead(404).end(); return; }
  res.writeHead(200, { 'content-type': TYPES[extname(path)] ?? 'application/octet-stream' }).end(readFileSync(path));
});
await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
const URL_ = `http://127.0.0.1:${server.address().port}`;
const browser = await chromium.launch({ args: ['--ignore-gpu-blocklist', '--enable-unsafe-swiftshader', '--use-angle=swiftshader'] });
const started = Date.now(), clock = () => `${((Date.now() - started) / 1000).toFixed(0)}s`.padStart(5);
const say = (...a) => console.log(clock(), ...a);
const bytes = (text) => Buffer.from(text, 'base64');
const HELP = () => {
  globalThis.text64 = (a) => { const b = new Uint8Array(a.buffer, a.byteOffset, a.byteLength); let s = ''; for (let i = 0; i < b.length; i += 32768) s += String.fromCharCode(...b.subarray(i, i + 32768)); return btoa(s); };
  globalThis.get = async (name, T) => new T(await (await fetch(name)).arrayBuffer());
};
async function open(name) {
  const page = await browser.newPage({ viewport: { width: 320, height: 200 } });
  page.on('pageerror', (e) => console.log(name, e.message));
  page.on('console', (m) => { if (m.type() === 'error') console.log(name, m.text().slice(0, 300)); });
  await page.goto(`${URL_}/bake.html?calm`);
  await page.evaluate(HELP);
  return page;
}
/** Does `job` for each of `list`, as many at once as there are hands. */
const each = async (list, job, hands = 4) => { const queue = [...list]; await Promise.all(Array.from({ length: hands }, async () => { for (let x; (x = queue.shift()) !== undefined;) await job(x); })); };

// ---- 1. every place builds itself, and says what ground it stands on ---------------------------------------------------------------
mkdirSync(OUT, { recursive: true }); mkdirSync(KEPT, { recursive: true });
const BUILT = Object.keys(PLACES).filter((id) => PLACES[id].page !== null), only = process.argv.slice(2).filter((a) => !a.startsWith('-')), todo = only.length ? BUILT.filter((id) => only.includes(id)) : BUILT;
const pages = {}, insets = {}, pictures = existsSync(join(KEPT, 'pictures.json')) ? JSON.parse(readFileSync(join(KEPT, 'pictures.json'))) : {};
await each(todo, async (id) => {
  const page = (pages[id] = await open(id));
  const r = await page.evaluate(async ({ id, p }) => {
    const { take } = await import('/tools/island/take.js'), { inset } = await import('/tools/island/stand.js');
    globalThis.T = await take(p.page ?? id);
    globalThis.G = inset(T, p);
    const pics = {}, leafy = new Set(T.cards.map((c) => c.pic));
    for (const [name, t] of T.pictures) {
      // (each picture drawn small, on a square)
      const big = !leafy.has(name) && t.image.width >= 1000 && t.image.height >= 1000, side = big ? 1024 : 256, c = document.createElement('canvas');
      c.width = c.height = side;
      const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(t.image, 0, 0, side, side);
      pics[name] = { stack: leafy.has(name) ? 'leaf' : big ? 'floor' : 'paint', data: c.toDataURL('image/webp', leafy.has(name) ? 0.86 : 0.8).split(',')[1] };
    }
    return { pics, y: text64(G.y), soil: text64(G.soil), lawn: text64(G.lawn) };
  }, { id, p: PLACES[id] });
  Object.assign(pictures, r.pics);
  for (const k of ['y', 'soil', 'lawn']) writeFileSync(join(KEPT, `${id}.${k}`), bytes(r[k]));
  say('built', id);
});
for (const id of BUILT) if (existsSync(join(KEPT, `${id}.y`))) { const b = readFileSync(join(KEPT, `${id}.y`)); insets[id] = { size: 161, half: 20, y: new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)) }; }
if (todo.length) writeFileSync(join(KEPT, 'pictures.json'), JSON.stringify(pictures));

// ---- 2. the island's ground, with theirs let into it ------------------------------------------------------------------------------------
const land = makeLand(insets), raw = (a) => Buffer.from(a.buffer, a.byteOffset, a.byteLength);
loose.set('/__land/height', raw(land.height));
say('ground made');

// ---- 3. the paint: one stack of leaves, one of small pictures, one of floors ------------------------------------------------------------------
const stacks = { paint: [], floor: [], leaf: [] };
for (const [name, p] of Object.entries(pictures)) stacks[p.stack].push(name);
const STACK = { paint: 0, floor: 1, leaf: 2 }, layer = {};
for (const [k, names] of Object.entries(stacks)) names.forEach((name, i) => (layer[name] = [STACK[k], i]));

// ---- 4. each place set down on it ------------------------------------------------------------------------------------------------------------
await each(todo, async (id) => {
  const r = await pages[id].evaluate(async ({ p, layer, seed }) => {
    const { stand } = await import('/tools/island/stand.js'), { pack } = await import('/world/src/island/crate.js');
    const R = await stand({ T, p, heights: await get('/__land/height', Float32Array), layer, seed });
    return { near: text64(R.near), far: text64(pack({ ...R.far.solids, ...R.far.leaves })), note: R.note, walk: text64(R.walk), full: text64(R.full), lit: text64(R.lit), said: R.said };
  }, { p: PLACES[id], layer, seed: BUILT.indexOf(id) + 1 });
  const near = gzipSync(bytes(r.near), { level: 9 });
  writeFileSync(join(OUT, `${id}.bin`), near);
  writeFileSync(join(KEPT, `${id}.far`), bytes(r.far)); writeFileSync(join(KEPT, `${id}.walk`), bytes(r.walk)); writeFileSync(join(KEPT, `${id}.full`), bytes(r.full)); writeFileSync(join(KEPT, `${id}.lit`), bytes(r.lit)); writeFileSync(join(KEPT, `${id}.note.json`), JSON.stringify(r.note));
  say('stood', id, `${(near.length / 1024).toFixed(0)} KB near, ${(gzipSync(bytes(r.far)).length / 1024).toFixed(0)} KB far`, JSON.stringify(r.said));
  await pages[id].close();
});

// ---- 5. what grows between them, the ground's colours, and everything put away in files --------------------------------------------------------
const kept = (id, k, T) => { const b = readFileSync(join(KEPT, `${id}.${k}`)); return new T(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); };
const all = (k, T) => Object.fromEntries(BUILT.map((id) => [id, kept(id, k, T)])), notes = Object.fromEntries(BUILT.map((id) => [id, JSON.parse(readFileSync(join(KEPT, `${id}.note.json`)))]));
const soils = all('soil', Uint8Array), lawns = all('lawn', Uint8Array), fulls = all('full', Uint8Array), lits = all('lit', Float32Array), pads = Object.entries(PLACES).map(([id, p]) => [id, p, at(...p.pin)]);
const near = (x, z) => {
  let own = bareAt(x, z), full = 0;
  for (const [id, p, c] of pads) {
    if (p.page === null) continue;
    if (Math.abs(x - c[0]) > HALF || Math.abs(z - c[1]) > HALF) continue;
    own = Math.max(own, coreOf(p, x, z));
    if (fulls[id]) full ||= fulls[id][Math.round(((z - c[1] + HALF) / (HALF * 2)) * (SIDE - 1)) * SIDE + Math.round(((x - c[0] + HALF) / (HALF * 2)) * (SIDE - 1))];
  }
  return { own, full };
};
const page = await open('ground');
const map = bytes(await page.evaluate(async () => {
  // the painting, a pixel to the metre
  const i = new Image(); i.src = '/art/world-coastal-map.webp'; await i.decode();
  const c = document.createElement('canvas'); c.width = 264; c.height = 208;
  const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.filter = 'blur(1px)'; g.drawImage(i, 0, 0, 264, 208);
  return text64(g.getImageData(0, 0, 264, 208).data);
}));
const painted = (x, z) => { const i = Math.min(263, Math.max(0, Math.round(x + 132))), j = Math.min(207, Math.max(0, Math.round(z + 104))), k = (j * 264 + i) * 4; return [map[k] / 255, map[k + 1] / 255, map[k + 2] / 255]; };
const G = grow({ land, near, painted, kept: BUILT.flatMap((id) => { const c = at(...PLACES[id].pin); return notes[id].trees.map((t) => ({ ...t, x: t.x + c[0], z: t.z + c[1], y: t.y === null ? null : t.y + PLACES[id].y })); }) });
say('grown', JSON.stringify(G.said));
const ground = paintGround({ land, insets, soils, lawns, fulls, lits, list: G.list, lampAt: G.lampAt, lights: LIGHTS, painted });
say('painted');
const plants = packed(G.list, land.height);
const file = (name, lists, note) => { const b = gzipSync(pack(lists, note), { level: 9 }); writeFileSync(join(OUT, name), b); say(name, `${(b.length / 1024).toFixed(0)} KB`); };
// (heights by the half centimetre)
file('land.bin', { height: [Int16Array.from(land.height, (h) => Math.round(h * 200)), -GRID.nx], matter: [ground.matter, 4], lamp: [ground.lamp, 3], sea: [ground.sea, 2] }, { grid: GRID });
file('plants.bin', { where: [plants.where, 3], how: plants.how, tint: plants.tint }, { count: plants.count });
{
  const { open: openCrate } = await import('../../world/src/island/crate.js'), lists = {}, note = { places: {} };
  for (const id of BUILT) { const c = openCrate(readFileSync(join(KEPT, `${id}.far`))); for (const [k, v] of Object.entries(c)) if (k !== 'note') lists[`${id}.${k}`] = [v, { pos: 3, nor: 3, uv: 2, col: 4, lit: 3, kind: 4, idx: 1, foot: 3, up: 3, side: 3, face: 3, tint: 3, glow: 3, leaf: 3 }[k]]; note.places[id] = notes[id]; }
  file('far.bin', lists, { ...note, stacks: Object.fromEntries(Object.entries(stacks).map(([k, v]) => [k, v.length])) });
  // what a walker stands on and bumps into, every place in one file: it comes with the figure
  const walk = {};
  for (const id of BUILT) { const c = openCrate(readFileSync(join(KEPT, `${id}.walk`))); walk[`${id}.pos`] = [c.pos, 3]; walk[`${id}.idx`] = [c.idx, 1]; }
  file('walk.bin', walk);
}
loose.set('/__ground', Buffer.from(ground.rgb.buffer));
writeFileSync(join(OUT, 'ground.webp'), bytes(await page.evaluate(async ({ w, h }) => { const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').putImageData(new ImageData(await get('/__ground', Uint8ClampedArray), w, h), 0, 0); return c.toDataURL('image/webp', 0.84).split(',')[1]; }, { w: GRID.nx, h: GRID.nz })));
for (const [k, names] of Object.entries(stacks)) {
  // each stack as one tall picture, sheet under sheet
  const side = k === 'floor' ? 1024 : 256;
  loose.set('/__sheets', Buffer.from(JSON.stringify(names.map((n) => pictures[n].data))));
  writeFileSync(join(OUT, `${k}.webp`), bytes(await page.evaluate(async ({ side, k }) => {
    const list = await (await fetch('/__sheets')).json(), wide = k === 'floor' ? 4 : 8, c = document.createElement('canvas'), g = c.getContext('2d');
    c.width = side * wide; c.height = side * Math.ceil(list.length / wide);
    for (const [i, d] of list.entries()) { const p = new Image(); p.src = `data:image/webp;base64,${d}`; await p.decode(); g.drawImage(p, (i % wide) * side, Math.floor(i / wide) * side); }
    return c.toDataURL('image/webp', k === 'leaf' ? 0.9 : 0.8).split(',')[1];
  }, { side, k })));
}
say('pictures', JSON.stringify(Object.fromEntries(['ground', 'paint', 'floor', 'leaf'].map((k) => [k, `${(statSync(join(OUT, `${k}.webp`)).size / 1024).toFixed(0)} KB`]))));
await browser.close();
server.close();
say('done');
