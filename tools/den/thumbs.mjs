// Draws the pictures in the den's basket: node tools/den/thumbs.mjs (with the site served, SITE=http://localhost:8099).
// Every piece goes on one sheet (world/places/den/thumbs.webp), the homes and places on another (views.webp), and
// thumbs.json says where each one is. Run it again after adding or changing a piece. Needs Playwright.
import { createRequire } from 'node:module';
import { writeFile } from 'node:fs/promises';
const { chromium } = createRequire(import.meta.url)('playwright');
const SITE = process.env.SITE ?? 'http://localhost:8099', OUT = new URL('../../world/places/den/', import.meta.url), CELL = 144;
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage();
page.on('pageerror', (e) => console.error(e.message));
await page.goto(`${SITE}/tools/shots/den-pieces.html?quiet&size=${CELL * 2}`);
await page.waitForFunction('window.__ready');
const made = await page.evaluate(async (cell) => {
  const load = (src) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
  const lay = async (ids, draw, w, h, cols, smooth) => { const c = document.createElement('canvas'), at = {}, rows = Math.ceil(ids.length / cols); c.width = cols * w; c.height = rows * h; const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; for (const [n, id] of ids.entries()) { at[id] = n; g.drawImage(await load(await draw(id)), (n % cols) * w, Math.floor(n / cols) * h, w, h); } return { cols, rows, at, url: c.toDataURL('image/webp', smooth) }; };
  return { pieces: await lay(window.pieces().map((p) => p.id), window.draw, cell, cell, 16, 0.82), views: await lay(window.views(), window.view, 320, 240, 4, 0.8) };
}, CELL);
const index = {};
for (const [name, file] of [['pieces', 'thumbs.webp'], ['views', 'views.webp']]) { const { url, ...rest } = made[name]; index[name] = rest; const bytes = Buffer.from(url.split(',')[1], 'base64'); await writeFile(new URL(file, OUT), bytes); console.log(file, Object.keys(rest.at).length, 'pictures', Math.round(bytes.length / 1024), 'KB'); }
await writeFile(new URL('thumbs.json', OUT), JSON.stringify(index));
await browser.close();
