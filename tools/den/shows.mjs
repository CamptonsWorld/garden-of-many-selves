// The example dens people can look round (on den.html): set out here by hand, then photographed and turned into den links.
//   node tools/den/shows.mjs [id]      with the site served (SITE=http://localhost:8099)
// Writes art/den/<id>.webp (and <id>-tall.webp for the first) and world/places/den/shows.json. Needs Playwright.
import { createRequire } from 'node:module';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
const { chromium } = createRequire(import.meta.url)('playwright');
const SITE = process.env.SITE ?? 'http://localhost:8099', ROOT = new URL('../../', import.meta.url), only = process.argv[2];

// one piece: [what, x, z, turn, size, { a, b (colours), on (stands on a table), up (lifted) }]
const row = (id, from, to, n, o = {}) => Array.from({ length: n }, (_, i) => { const t = n < 2 ? 0 : i / (n - 1); return [Array.isArray(id) ? id[i % id.length] : id, from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t, o.r ?? i * 1.7, o.s ?? 1, o]; });
const ring = (id, x, z, rad, n, o = {}) => Array.from({ length: n }, (_, i) => { const a = (o.from ?? 0) + (i / (o.to ? n - 1 : n)) * ((o.to ?? Math.PI * 2) - (o.from ?? 0)); return [Array.isArray(id) ? id[i % id.length] : id, x + Math.sin(a) * rad, z + Math.cos(a) * rad, o.face ? a + (o.turn ?? 0) : i * 1.9, o.s ?? 1, o]; });
const SHOWS = [
  { id: 'lantern-wood', name: 'The Lantern Wood', line: 'A root den at dusk, lamps in every branch', home: { id: 'root', floor: 'boards' }, land: 'wood', season: 'summer', hour: 'dusk', weather: 'fireflies', items: [
    ['round-rug', 0, -3, 0, 1.3], ['wing-chair', -1.15, -3.7, 0.8], ['tea-table', -0.1, -4.05, 0, 0.85], ['tea-set', -0.1, -4.05, 0.4, 1, { on: true }], ['canopy-bed', 1.35, -4.2, -0.4, 0.8], ['bookcase', -1.75, -4.75, 0.7, 0.8], ['book-stack', -0.75, -2.7, 0.4], ['moon-lamp', 0.55, -2.4, 0, 0.8], ['guest-cat', 0.0, -2.5, 0.5, 0.9],
    ['stepping-path', 0.25, 0.4, 0.1], ['stepping-path', 0, 3, -0.12], ['stepping-path', -0.2, 5.6, 0.05], ['wisteria-arbour', -0.2, 5.2, 0, 1.05], ['lantern-post', -1.7, 0.4, 0], ['lantern-post', 1.9, 1.2, Math.PI], ['lantern-post', -1.8, 3.4, 0],
    ['lantern-tree', -5.6, -2.2, 0, 1.15], ['lantern-tree', 6.2, -2.6, 1, 1.1], ['cherry', -7.6, 2.4, 2, 1], ['paper-lanterns', -3.8, 0.4, 0.5], ['string-lights', 4.6, 0.6, -0.35], ['pond', 4.4, 4.2, 0, 1.15], ['frog', 3.2, 3.6, 0.6], ['bridge', 4.4, 4.2, 0.7, 0.75], ['campfire', -4.4, 4.4, 0, 1], ['log-bench', -5.9, 4.0, 1.4], ['log-bench', -4.0, 6.0, 3.1], ['guest-fox', -3.1, 3.7, -1.2], ['guest-owl', -5.9, 4.0, 1.4, 1, { on: true }],
    ...ring('glow-mushrooms', -6.4, 6.2, 0.9, 3, { s: 0.8 }), ...row(['foxgloves', 'ferns', 'moonflowers'], [-3.4, -1.2], [-2.6, -0.4], 3), ...row(['ferns', 'foxgloves', 'hydrangea'], [2.6, -1.2], [4.0, -0.6], 3), ...row(['violets', 'forget-me-nots'], [-1.2, 1.6], [-1.4, 5.0], 3), ...row(['daisies', 'violets', 'forget-me-nots'], [1.1, 2.4], [1.5, 6.0], 3), ['moon-moths', -2.6, 1.6, 0], ['fireflies', 2.9, 6.6, 0], ['stone-fox', 1.7, 6.9, -0.4], ['reeds', 6.0, 4.9, 0], ['portal', 7.2, 1.6, -0.9, 0.95], ['hammock', -7.4, -0.4, 1.1], ['fairy-door', 2.35, -2.0, 0.5, 1], ['mushrooms', 6.0, 7.0, 0], ['wind-chimes', -2.9, -1.4, 0] ],
    eye: { yaw: 0.26, pitch: 0.2, dist: 14.6, at: [0, 1.7, -0.3] } },
  { id: 'shell-cove', name: 'The Shell by the Sea', line: 'Sand, salt air and a little blue boat', home: { id: 'shell', floor: 'tiles' }, land: 'cove', season: 'summer', hour: 'gold', weather: 'clear', items: [
    ['round-rug', 0, -3.1, 0, 1.15, { a: '#7cc4bd', b: '#fbf3e2' }], ['cushions', -0.7, -3.6, 0.5, 1], ['cushions', 0.7, -3.7, 2, 0.9], ['low-table', 0, -3.1, 0, 0.7], ['fruit-bowl', 0, -3.1, 0, 1, { on: true }], ['star-lamp', 0, -3.9, 0, 0.9, { up: -0.2 }], ['harp', -1.35, -3.9, 0.8, 0.85],
    ['deck', 0.1, -0.3, 0, 1.1], ['curved-path', -0.2, 2.6, 0.2], ['lighthouse', 7.0, -3.4, 0, 1.25], ['sailing-boat', 5.2, 1.6, -0.6, 1.2], ['picnic', -3.8, 3.7, 0.4, 1.1], ['hanging-egg', -4.4, -0.6, 0.6, 1.05], ['hammock', 4.3, 5.2, -0.5], ['stone-arch', -7.0, 0.6, 1.0, 1.1], ['duck-pond', 2.2, 7.0, 0, 0.9], ['guest-duckling', 1.0, 5.2, 0.6], ['sundial', -1.9, 5.7, 0], ['bunting', -3.7, 1.4, 0.35], ['wind-chimes', 2.2, 0.0, 0], ['pinwheels', 6.6, 4.4, 0], ['telescope', -6.6, 4.8, 0.6],
    ...row(['pot-lavender', 'pot-geranium', 'pot-lemon'], [-1.9, 0.6], [-1.9, -1.1], 3), ...row(['pot-lemon', 'pot-succulents', 'pot-lavender'], [2.1, 1.3], [2.3, -1.1], 3), ...row(['star-lilies', 'meadow-grass', 'cosmos'], [-6.0, 2.4], [-5.0, 6.4], 4), ...row(['cosmos', 'star-lilies', 'meadow-grass'], [3.4, -0.6], [7.4, -0.2], 4), ['rock-trio', -7.4, -2.6, 0], ['boulder', 8.0, 2.8, 0, 0.7], ['songbirds', 3.0, 3.0, 0], ['torch', -2.3, 2.0, 0], ['torch', 2.0, 3.0, 0], ['cairn', -0.8, 7.4, 0, 1.3] ],
    eye: { yaw: 0.34, pitch: 0.2, dist: 14.6, at: [0.2, 1.6, -0.2] } },
  { id: 'cloud-glasshouse', name: 'The Glasshouse in the Clouds', line: 'A greenhouse on an isle of its own', home: { id: 'glass', floor: 'petals' }, land: 'clouds', season: 'spring', hour: 'dawn', weather: 'petals', items: [
    ['moon-chair', -0.9, -3.6, 0.6, 1], ['tea-table', 0.2, -3.2, 0, 0.85], ['cake', 0.2, -3.2, 0, 1, { on: true }], ['pot-lemon', 1.6, -4.4, 0, 1.1], ['pot-bonsai', -1.7, -2.3, 0], ['pot-herbs', 1.7, -2.4, 0], ['hanging-basket', -1.2, -4.6, 0], ['hanging-basket', 1.1, -3.4, 0], ['wisteria-tree', -0.4, -5.0, 0, 0.6], ['book-stack', -1.7, -3.4, 0],
    ['mosaic', 0.2, 1.4, 0, 1.25], ['tiered-fountain', 0.2, 1.4, 0, 0.9], ['brick-path', 0.1, -0.4, 0, 0.9], ['brick-path', 0.3, 4.2, 0, 0.9], ['rainbow', -5.6, -1.6, 0.5, 1.5], ['balloon', 6.2, 0.6, 0, 1.15], ['floating-isle', -4.0, 1.6, 0, 1.3, { up: 0.6 }], ['floating-isle', 4.0, -1.2, 1, 1, { up: 1.4 }], ['carousel', -5.6, 4.2, 0, 1.15], ['cherry', -7.8, 0.2, 0, 1], ['cherry', 7.8, -2.6, 1, 1.05], ['blossom-bush', -3.3, -1.0, 0], ['blossom-bush', 3.4, -1.6, 0], ['koi-pool', 4.8, 4.6, 0, 1.05], ['swing-seat', 7.2, 3.0, -1.0], ['topiary-heart', -1.6, 3.6, 0], ['topiary-heart', 2.0, 3.6, 0], ['topiary-tiers', -1.6, -0.2, 0], ['topiary-tiers', 1.9, -0.2, 0],
    ...ring(['peonies', 'tulips', 'cosmos', 'anemones'], 0.2, 1.4, 2.5, 8, { from: 0.5, to: 5.8 }), ...row(['delphiniums', 'peonies', 'lupins'], [-3.2, 5.9], [-1.4, 6.8], 3), ...row(['lupins', 'tulips', 'delphiniums'], [2.0, 6.6], [3.0, 7.2], 2), ['butterflies', -2.6, 3.0, 0], ['butterflies', 3.0, 2.4, 1], ['guest-fawn', -3.0, 2.6, 0.8], ['harp', 3.2, 2.9, -0.6], ['garden-gate', 0.4, 6.6, 0], ['guest-butterfly', 2.6, 0.4, 0] ],
    eye: { yaw: 0.24, pitch: 0.23, dist: 15, at: [0, 1.75, 0] } },
  { id: 'winter-acorn', name: 'The Winter Acorn', line: 'Snow outside, a fire within, and the northern lights', home: { id: 'acorn', floor: 'boards' }, land: 'meadow', season: 'winter', hour: 'aurora', weather: 'snow', items: [
    ['braided-rug', 0, -3.0, 0, 1.2, { a: '#a02c4d', b: '#f6efe0' }], ['fireplace', 0, -5.0, 0, 0.85], ['armchair', -1.0, -3.4, 0.7, 1, { a: '#a02c4d' }], ['guest-dragon', 0.55, -3.2, -0.6, 0.85], ['pouf', 1.2, -3.9, 0, 1, { a: '#3f6a4a' }], ['long-rug', 0, -1.4, 0, 0.8], ['snow-globe', 1.2, -3.9, 0, 0.9, { on: true }], ['candles', -1.7, -2.6, 0], ['candles', 1.7, -2.6, 0], ['toy-chest', -1.5, -4.4, 0.8, 0.85],
    ['curved-path', 0, 0.8, 0], ['stepping-path', 0.3, 3.7, 0.2], ['lantern-post', -1.8, 0.3, 0], ['lantern-post', 1.9, 2.0, Math.PI], ['snow-pine', -5.2, -2.4, 0, 1.3], ['snow-pine', -7.4, -0.2, 1, 1.05], ['snow-pine', 5.4, -3.0, 2, 1.4], ['snow-pine', 7.6, -0.6, 0, 1.1], ['snow-pine', 7.8, 4.2, 0, 0.8], ['snow-pine', -8.0, 3.8, 0, 0.85], ['lantern-tree', -4.4, 1.0, 0, 1], ['telescope', 4.2, 0.2, -0.5, 1.15], ['orrery', 5.6, 2.0, 0, 1.1], ['campfire', -3.6, 4.8, 0, 1.1], ['log-bench', -5.2, 4.6, 1.4], ['log-bench', -3.4, 6.4, 3.1], ['guest-hedgehog', -2.4, 4.0, -0.6],
    ...ring('standing-stone', 4.4, 5.6, 1.7, 7, { from: 0.4, to: 5.9, face: true, s: 0.75 }), ['crystals', 4.4, 5.6, 0, 1.3], ['paper-lanterns', -2.6, 1.9, 0.4], ['candelabra', 1.4, 0.5, 0], ['firefly-jar', -5.2, 4.6, 0, 1.1, { on: true }], ['hedge', 3.2, -1.4, 0.3, 0.9], ['topiary-ball', -2.5, -0.9, 0], ['string-lights', 2.7, -0.6, -0.3], ['stone-rabbit', 1.6, 6.4, 0.3], ['dragon-egg', 5.6, 2.9, 0, 1.2] ],
    eye: { yaw: 0.28, pitch: 0.17, dist: 14.8, at: [0, 2.1, -0.4] } },
  { id: 'harvest-cottage', name: 'Harvest Cottage', line: 'Pumpkins, bees and something in the oven', home: { id: 'cottage', floor: 'stone' }, land: 'meadow', season: 'autumn', hour: 'day', weather: 'leaves', items: [
    ['wood-stove', -1.7, -4.7, 0.4], ['long-table', 0.2, -3.5, 0, 0.8], ['bread-board', -0.1, -3.5, 0.3, 1, { on: true }], ['vase', 0.55, -3.5, 0, 1, { on: true }], ['wooden-stool', -0.5, -2.7, 0], ['wooden-stool', 0.9, -2.7, 0], ['dresser', 1.7, -4.8, -0.2, 0.85], ['round-rug', 0.2, -3.2, 0, 1.2, { a: '#e8b84e', b: '#8a5a34' }], ['cat-basket', -1.7, -2.4, 0], ['guest-cat', -1.7, -2.4, 0.4, 0.85, { up: 0.1 }],
    ['gravel', 0.1, 0, 0, 1], ['brick-path', 0.1, 2.0, 0, 1], ['brick-path', 0.1, 4.4, 0, 1], ['garden-gate', 0.1, 6.6, 0, 1.05], ...row('picket-fence', [-6.6, 6.6], [-1.6, 6.6], 4, { r: 0 }), ...row('picket-fence', [1.8, 6.6], [6.8, 6.6], 4, { r: 0 }), ['windmill', 7.0, -2.8, -0.3, 1.2], ['wishing-well', 3.2, 0.6, 0.3], ['apple-tree', -6.0, -0.8, 0, 1.15], ['apple-tree', -7.6, 2.6, 1, 0.95], ['maple', 7.8, 1.4, 0, 1], ['golden-ginkgo', -5.6, -4.4, 0, 1.1], ['bee-skep', -4.3, 0.8, 0.4, 1.1], ['garden-set', -4.4, 2.9, 0.3], ['tea-set', -4.4, 2.9, 0, 1, { on: true }],
    ['veg-bed', 3.6, 3.4, 0], ['cabbages', 5.6, 3.3, 0], ['pumpkins', 3.7, 5.2, 0, 1.1], ['pumpkins', 5.6, 5.1, 2, 1], ['strawberries', -2.3, 5.4, 0], ['flower-wheelbarrow', -2.3, 1.7, 0.8], ['water-barrel', 2.5, -1.4, 0], ...row('sunflowers', [-5.8, 5.6], [-3.6, 5.8], 3), ...row(['marigolds', 'asters', 'poppies'], [-1.1, 1.2], [-1.1, 5.4], 3), ...row(['asters', 'marigolds', 'poppies'], [1.4, 1.6], [1.4, 5.4], 3), ['hollyhocks', -2.7, -1.2, 0], ['hollyhocks', 2.9, -2.0, 0], ['songbirds', -0.6, 6.9, 0], ['weathervane', 6.4, 1.6, 0], ['guest-hedgehog', 2.4, 4.4, -1] ],
    eye: { yaw: 0.3, pitch: 0.24, dist: 15.2, at: [0, 1.5, 0.2] } },
];

const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
await mkdir(new URL('art/den/', ROOT), { recursive: true });
const file = new URL('world/places/den/shows.json', ROOT), kept = await readFile(file, 'utf8').then(JSON.parse).catch(() => []);
await Promise.all(SHOWS.filter((s) => !only || s.id === only).map(async ({ id, name, line, eye, items, ...d }, i) => {
  const page = await browser.newPage({ viewport: { width: 900, height: 600 } });
  page.on('pageerror', (e) => console.error(id, e.message));
  await page.goto(`${SITE}/world/den.html?step`); await page.waitForFunction('window.__shotReady', null, { timeout: 60000 });
  const out = await page.evaluate(async ({ d, items, name, eye, tall }) => {
    const { pack } = await import('./src/den/state.js'), { BY_ID } = await import('./src/den/index.js');
    const bad = items.map((q) => q[0]).filter((x) => !BY_ID[x]);
    const den = __den.load({ ...d, name, items: items.map(([i, x, z, r = 0, s = 1, o = {}]) => ({ i, x, z, y: 0, r, s, a: o.a ?? '', b: o.b ?? '', on: o.on, up: o.up })) });
    __den.step(0.05, 60);
    const at = __den.view.at.clone().set(...eye.at), shot = (w, h, k) => __den.develop(w, h, { yaw: eye.yaw, pitch: eye.pitch, dist: eye.dist * k, at }).toDataURL('image/webp', 0.86);
    return { bad, n: den.items.length, see: pack(den), wide: shot(1600, 1000, 1), tall: tall ? shot(900, 1400, 1.12) : '' };
  }, { d, items, name, eye, tall: id === SHOWS[0].id });
  if (out.bad.length) console.error(id, 'no such piece:', out.bad.join(', '));
  const save = async (n, url) => { const b = Buffer.from(url.split(',')[1], 'base64'); await writeFile(new URL(`art/den/${n}.webp`, ROOT), b); return Math.round(b.length / 1024); };
  console.log(id, out.n, 'pieces, link', out.see.length, 'letters,', await save(id, out.wide), 'KB', out.tall ? await save(`${id}-tall`, out.tall) : '');
  const k = SHOWS.findIndex((s) => s.id === id); kept[k] = { id, name, line, see: out.see };
  await page.close();
}));
await writeFile(file, JSON.stringify(kept, null, 1));
await browser.close();
