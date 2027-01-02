// Writes world/places/den/things.json, what trade.html knows of the den's things without opening anything 3D:
// { id: [name, shelf, price] }, only those that cost coins. Run it after adding or renaming a piece, with the site served:
//   node tools/den/things.mjs      (SITE=http://localhost:8099)
import { createRequire } from 'node:module';
import { writeFile } from 'node:fs/promises';
const { chromium } = createRequire(import.meta.url)('playwright');
const SITE = process.env.SITE ?? 'http://localhost:8099', b = await chromium.launch(), p = await b.newPage();
await p.goto(`${SITE}/den.html`);
const all = await p.evaluate(async () => { const { PIECES } = await import('./world/src/den/index.js'); return Object.fromEntries(PIECES.filter((x) => x.price && !x.gone).map((x) => [x.id, [x.name, x.cat, x.price]])); });
await writeFile(new URL('../../world/places/den/things.json', import.meta.url), JSON.stringify(all)); console.log(Object.keys(all).length, 'things'); await b.close();
