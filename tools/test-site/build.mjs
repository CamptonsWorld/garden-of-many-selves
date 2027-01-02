// Makes the team's test copy of the Garden in .test-site/ (never kept in the repository). See README.md beside this file.
//   node tools/test-site/build.mjs
// It copies what is in the repository, points every address at the test's own rooms, desk and site, marks each page as a test,
// and stops if an address of the live Garden is left anywhere. Nothing it reads is changed.
import { execFileSync } from 'node:child_process';
import { cpSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../..'), OUT = join(ROOT, '.test-site'), HERE = 'tools/test-site';
const AT = 'lensdesktop.workers.dev', SITE = `https://garden-test.${AT}`;
const SWAPS = [
  [`garden-together.${AT}`, `garden-together-test.${AT}`],
  [`garden-desk.${AT}`, `garden-desk-test.${AT}`],
  [/https:\/\/(www\.)?gardenofmanyselves\.com/g, SITE],
  [/\bgardenofmanyselves\.com/g, `garden-test.${AT}`],
  ['https://camptonsworld.github.io', SITE],
];
const LIVE = new RegExp(`garden-(together|desk)\\.${AT.replaceAll('.', '\\.')}|gardenofmanyselves\\.com|camptonsworld\\.github\\.io`);
const TEXT = new Set(['.html', '.js', '.mjs', '.css', '.json', '.webmanifest', '.svg', '.txt', '.md', '.jsonc']);
const swap = (s) => SWAPS.reduce((t, [a, b]) => t.replaceAll(a, b), s);
const MARK = '<meta name="robots" content="noindex, nofollow"><script src="/test-mark.js" defer></script>';

rmSync(OUT, { recursive: true, force: true });
const files = execFileSync('git', ['ls-files', '-z'], { cwd: ROOT, encoding: 'utf8' }).split('\0').filter(Boolean);
// (the site as GitHub Pages would serve it, without what no page asks for)
const ours = (f) => !/^(\.|docs\/|server\/|desk\/|tools\/(?!familiar\/)|CNAME$|[^/]+\.md$)/.test(f) && !f.startsWith(HERE);
const put = (from, to) => {
  const out = join(OUT, to);
  mkdirSync(dirname(out), { recursive: true });
  if (!TEXT.has(extname(from))) return cpSync(join(ROOT, from), out);
  let s = swap(readFileSync(join(ROOT, from), 'utf8'));
  if (extname(from) === '.html') {
    // (a page may leave out <head> or <html>, as HTML allows: the mark then goes first in what the browser reads as its head)
    const at = /<head(\s[^>]*)?>/i.exec(s) || /<html(\s[^>]*)?>/i.exec(s) || /<!doctype html>/i.exec(s);
    if (!at) throw new Error(`${from} doesn't begin as a page`);
    s = s.slice(0, at.index + at[0].length) + MARK + s.slice(at.index + at[0].length);
  }
  writeFileSync(out, s);
};
for (const f of files) if (ours(f)) put(f, `site/${f}`);
for (const f of files) if (/^(server|desk)\/(src|public|wrangler|package)/.test(f) || /^(ways-data|desk-data)\.js$|^lantern-nights\.json$|^vendor\/noble/.test(f)) put(f, f);
for (const to of ['site', 'desk/public']) put(`${HERE}/mark.js`, `${to}/test-mark.js`);
put(`${HERE}/worker.js`, 'gate/worker.js');
writeFileSync(join(OUT, 'site/_headers'), '/*\n  X-Robots-Tag: noindex, nofollow\n');

// The two servers keep their own settings, under other names, so Cloudflare gives them storage of their own.
const config = (dir, change) => {
  const file = join(OUT, dir, 'wrangler.jsonc'), c = JSON.parse(readFileSync(file, 'utf8').split('\n').filter((l) => !/^\s*\/\//.test(l)).join('\n'));
  if (c.routes || c.route) throw new Error(`${dir} has a route of its own: the test must not take it`);
  change(c); delete c.$schema;
  c.vars.ALLOWED_ORIGINS = SITE;
  writeFileSync(file, JSON.stringify(c, null, 2));
};
config('server', (c) => { c.name = 'garden-together-test'; });
config('desk', (c) => {
  c.name = 'garden-desk-test'; c.vars.AI_A_DAY = '20';
  for (const s of c.services) { if (s.service !== 'garden-together') throw new Error(`the desk reaches ${s.service}: give the test one of its own`); s.service = 'garden-together-test'; }
});
writeFileSync(join(OUT, 'gate/wrangler.jsonc'), JSON.stringify({
  name: 'garden-test', main: 'worker.js', compatibility_date: '2026-12-01', workers_dev: true, preview_urls: false,
  // (only pages and sound or film pass the Worker. Everything else is served free, outside the daily allowance the live rooms share)
  assets: { directory: '../site', binding: 'ASSETS', html_handling: 'none', not_found_handling: 'none', run_worker_first: ['/*.html', '/*.mp4', '/*.webm', '/*.mp3', '/*.m4a', '/*.wav', '/*.ogg'] },
  observability: { enabled: false },
}, null, 2));

// Look over everything that was made.
let count = 0; const bad = [];
(function look(dir) {
  for (const n of readdirSync(dir)) {
    const f = join(dir, n), st = statSync(f);
    if (st.isDirectory()) { look(f); continue; }
    count++;
    if (st.size > 25 * 1024 * 1024) bad.push(`${f} is over the 25 MB a file may be`);
    if (LIVE.test(readFileSync(f, 'latin1'))) bad.push(`${f} still names a live address`);
  }
})(OUT);
if (count > 20000) bad.push(`${count} files: the free plan takes 20,000`);
if (bad.length) { console.error(bad.join('\n')); process.exit(1); }
console.log(`The test copy is in .test-site/ (${count} files), for ${SITE}`);
