// Draws the pictures in the den's basket: node tools/den/thumbs.mjs (with the site served, SITE=http://localhost:8099).
// Each shelf of the basket has a sheet of its own (world/places/den/pics/<shelf>.webp), so opening the den fetches only the
// shelves somebody looks at; the homes and places are on views.webp, the ships and what is outside them on ships.webp, the ready-made corners on sets.webp
// and the tabs' own small pictures on faces.webp. thumbs.json says
// where each picture is: { sheets: { key: { file, cols, rows } }, at: { id: [key, n] } }. Run it again after adding or
// changing a piece (all of them, or: node tools/den/thumbs.mjs kitchen craft). Needs Playwright.
import { createRequire } from 'node:module';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
const { chromium } = createRequire(import.meta.url)('playwright');
const SITE = process.env.SITE ?? 'http://localhost:8099', OUT = new URL('../../world/places/den/', import.meta.url), CELL = 144;
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage();
page.on('pageerror', (e) => console.error(e.message));
await page.goto(`${SITE}/tools/shots/den-pieces.html?quiet&size=${CELL * 2}`);
await page.waitForFunction('window.__ready');
const only = process.argv.slice(2), shelves = await page.evaluate(() => { const all = {}; for (const p of window.pieces()) (all[p.cat] ??= []).push(p.id); return { faces: window.faces(), ...all, views: window.views(), ships: window.ships(), sets: window.sets() }; });
const old = await readFile(new URL('thumbs.json', OUT), 'utf8').then(JSON.parse).catch(() => ({})), index = { sheets: {}, at: {} };
await mkdir(new URL('pics/', OUT), { recursive: true });
for (const [key, ids] of Object.entries(shelves)) {
  const wide = key === 'views' || key === 'ships' || key === 'sets', cols = wide ? 5 : key === 'faces' ? ids.length : 10, rows = Math.ceil(ids.length / cols);
  index.sheets[key] = { file: `pics/${key}.webp`, cols, rows }; ids.forEach((id, n) => { index.at[id] = [key, n]; });
  if (only.length && !only.includes(key) && old.sheets?.[key]) continue;
  const url = await page.evaluate(async ({ ids, cols, rows, w, h, how }) => {
    const c = document.createElement('canvas'); c.width = cols * w; c.height = rows * h; const g = c.getContext('2d'); g.imageSmoothingQuality = 'high';
    for (const [n, id] of ids.entries()) { const i = new Image(); i.src = await window[how](id); await i.decode(); g.drawImage(i, (n % cols) * w, Math.floor(n / cols) * h, w, h); }
    return c.toDataURL('image/webp', 0.8);
  }, { ids, cols, rows, w: wide ? 320 : key === 'faces' ? 96 : CELL, h: wide ? 240 : key === 'faces' ? 96 : CELL, how: key === 'ships' ? 'ship' : key === 'views' ? 'view' : key === 'sets' ? 'corner' : 'draw' });
  const bytes = Buffer.from(url.split(',')[1], 'base64'); await writeFile(new URL(index.sheets[key].file, OUT), bytes); console.log(key, ids.length, 'pictures', Math.round(bytes.length / 1024), 'KB');
}
await writeFile(new URL('thumbs.json', OUT), JSON.stringify(index));
await browser.close();
