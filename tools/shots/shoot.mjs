#!/usr/bin/env node
// Pictures of the 3D Garden, taken the same way every time, so a change can be checked by eye against the last one.
// It serves the site itself, opens each page in a headless Chrome, waits for the page to say it is ready
// (window.__shotReady, which every 3D page sets when opened with ?shot), and saves what it sees.
//
//   node tools/shots/shoot.mjs               every set in shots.json
//   node tools/shots/shoot.mjs hall          one set (or several: hall vistas)
//   node tools/shots/shoot.mjs vistas:grove,pool     only these of a set
//   node tools/shots/shoot.mjs --url "world/pool.html?shot=far" --out pool.png [--size 1280x720]
//
// Each set also gets a contact sheet (tools/shots/out/<set>-sheet.jpg): every picture side by side, for a quick look.
// No packages to install: it talks to Chrome directly. Set CHROME to the browser's path if it is not found.
import { spawn, spawnSync } from 'node:child_process';
import { createServer } from 'node:http';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, extname, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

if (typeof WebSocket === 'undefined') { // (older Node keeps it behind a flag)
  const r = spawnSync(process.execPath, ['--experimental-websocket', '--no-warnings', ...process.argv.slice(1)], { stdio: 'inherit' });
  process.exit(r.status ?? 1);
}

const here = dirname(fileURLToPath(import.meta.url)), root = resolve(here, '../..'), outDir = join(here, 'out');
const args = process.argv.slice(2), flag = (name) => { const i = args.indexOf('--' + name); return i < 0 ? null : args.splice(i, 2)[1]; };
const oneUrl = flag('url'), oneOut = flag('out'), sizeArg = flag('size'), base = flag('base'), wait = Number(flag('wait') ?? 120);
const plan = JSON.parse(readFileSync(join(here, 'shots.json'), 'utf8'));
const SIZE = (sizeArg ?? '').split('x').map(Number).filter(Boolean).length === 2 ? sizeArg.split('x').map(Number) : plan.size ?? [1280, 720];

// ---- the site, served from this folder -------------------------------------------------------------------------------
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.glb': 'model/gltf-binary', '.wasm': 'application/wasm', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2', '.ico': 'image/x-icon', '.ktx2': 'image/ktx2', '.hdr': 'application/octet-stream' };
function serve() {
  return new Promise((done) => {
    const server = createServer((req, res) => {
      let path = normalize(join(root, decodeURIComponent(new URL(req.url, 'http://x').pathname)));
      if (!path.startsWith(root)) { res.writeHead(403).end(); return; }
      if (existsSync(path) && statSync(path).isDirectory()) path = join(path, 'index.html');
      if (!existsSync(path)) { res.writeHead(404).end('not found'); return; }
      res.writeHead(200, { 'content-type': TYPES[extname(path).toLowerCase()] ?? 'application/octet-stream', 'cache-control': 'no-store' });
      res.end(readFileSync(path));
    }).listen(0, '127.0.0.1', () => done({ server, url: `http://127.0.0.1:${server.address().port}/` }));
  });
}

// ---- Chrome ---------------------------------------------------------------------------------------------------------
function findChrome() {
  const env = process.env, list = [env.CHROME, env.CHROME_PATH,
    `${env.PROGRAMFILES}\\Google\\Chrome\\Application\\chrome.exe`, `${env['PROGRAMFILES(X86)']}\\Google\\Chrome\\Application\\chrome.exe`, `${env.LOCALAPPDATA}\\Google\\Chrome\\Application\\chrome.exe`,
    `${env['PROGRAMFILES(X86)']}\\Microsoft\\Edge\\Application\\msedge.exe`, `${env.PROGRAMFILES}\\Microsoft\\Edge\\Application\\msedge.exe`,
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/opt/pw-browsers/chromium', '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'];
  const found = list.find((p) => p && existsSync(p));
  if (!found) throw new Error('No Chrome or Edge found. Set CHROME to its path.');
  return found;
}
function launch() {
  const profile = mkdtempSync(join(tmpdir(), 'garden-shots-'));
  const child = spawn(findChrome(), ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`, `--window-size=${SIZE[0]},${SIZE[1]}`, '--hide-scrollbars', '--mute-audio', '--no-first-run', '--no-default-browser-check',
    '--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', '--autoplay-policy=no-user-gesture-required', 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
  return new Promise((done, fail) => {
    let text = '';
    const timer = setTimeout(() => fail(new Error('Chrome did not start')), 30000);
    child.stderr.on('data', (d) => { text += d; const m = text.match(/DevTools listening on (ws:\/\/\S+)/); if (m) { clearTimeout(timer); done({ child, profile, ws: m[1] }); } });
    child.on('exit', () => fail(new Error('Chrome closed before it was ready')));
  });
}
function connect(url) {
  return new Promise((done, fail) => {
    const ws = new WebSocket(url), waiting = new Map(), listeners = new Set();
    let n = 0;
    ws.onopen = () => done({
      send: (method, params = {}, sessionId) => new Promise((ok, no) => { const id = ++n; waiting.set(id, { ok, no, method }); ws.send(JSON.stringify({ id, method, params, sessionId })); }),
      on: (fn) => listeners.add(fn), close: () => ws.close(),
    });
    ws.onerror = () => fail(new Error('Could not reach Chrome'));
    ws.onmessage = (e) => {
      const m = JSON.parse(e.data);
      if (m.id) { const w = waiting.get(m.id); waiting.delete(m.id); if (m.error) w.no(new Error(`${w.method}: ${m.error.message}`)); else w.ok(m.result); }
      else for (const fn of listeners) fn(m);
    };
  });
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** One picture. `shot`: { url, out, size, run (script to run in the page first), format, quality, ready (expression) } */
async function take(cdp, site, shot) {
  const [width, height] = shot.size ?? SIZE, problems = [];
  const { targetId } = await cdp.send('Target.createTarget', { url: 'about:blank' });
  const { sessionId } = await cdp.send('Target.attachToTarget', { targetId, flatten: true });
  const send = (m, p) => cdp.send(m, p, sessionId);
  const hear = (m) => {
    if (m.sessionId !== sessionId) return;
    if (m.method === 'Runtime.exceptionThrown') problems.push(m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text);
    if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') problems.push(m.params.args.map((a) => a.value ?? a.description ?? '').join(' '));
  };
  cdp.on(hear);
  try {
    await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: shot.scale ?? 1, mobile: !!shot.mobile });
    if (shot.mobile) await send('Emulation.setTouchEmulationEnabled', { enabled: true });
    await send('Page.enable'); await send('Runtime.enable');
    await send('Page.navigate', { url: /^https?:/.test(shot.url) ? shot.url : site + shot.url });
    const ask = async (expression, awaitPromise = false) => (await send('Runtime.evaluate', { expression, awaitPromise, returnByValue: true })).result?.value;
    const ready = shot.ready ?? 'window.__shotReady === true', until = Date.now() + wait * 1000;
    let ok = false;
    while (Date.now() < until) { try { if (await ask(ready)) { ok = true; break; } } catch {} await sleep(250); }
    if (!ok) problems.push(`not ready after ${wait} s`);
    if (shot.run) await ask(`(async () => { ${shot.run} })()`, true);
    await sleep(shot.settle ?? 400);
    const format = shot.format ?? (/\.webp$/.test(shot.out) ? 'webp' : /\.jpe?g$/.test(shot.out) ? 'jpeg' : 'png');
    const { data } = await send('Page.captureScreenshot', { format, ...(format === 'png' ? {} : { quality: shot.quality ?? 82 }) });
    mkdirSync(dirname(shot.out), { recursive: true });
    writeFileSync(shot.out, Buffer.from(data, 'base64'));
  } finally {
    await cdp.send('Target.closeTarget', { targetId }).catch(() => {});
  }
  return problems;
}

/** The pictures of a set, side by side, as one. */
async function sheet(cdp, site, name, shots) {
  const cols = Math.min(4, Math.ceil(Math.sqrt(shots.length))), w = 480, h = Math.round((w * SIZE[1]) / SIZE[0]) + 22, rows = Math.ceil(shots.length / cols);
  const rel = (p) => p.slice(root.length + 1).replaceAll('\\', '/');
  const html = `<!doctype html><meta charset="utf-8"><style>body{margin:0;background:#191410;display:grid;grid-template-columns:repeat(${cols},${w}px);font:13px/22px system-ui;color:#e9dcc0}figure{margin:0;position:relative}img{display:block;width:${w}px;height:${h - 22}px;object-fit:cover}figcaption{height:22px;padding:0 8px;overflow:hidden;white-space:nowrap}</style>` +
    shots.map((s) => `<figure><img src="/${rel(s.out)}"><figcaption>${s.name}</figcaption></figure>`).join('') + '<script>Promise.all([...document.images].map(i=>i.decode().catch(()=>0))).then(()=>window.__shotReady=true)</script>';
  const page = join(outDir, `${name}-sheet.html`), out = join(outDir, `${name}-sheet.jpg`);
  writeFileSync(page, html);
  await take(cdp, site, { url: rel(page), out, size: [cols * w, rows * h], quality: 86 });
  return out;
}

/** The same picture again, small (320 wide), for where many are shown at once. */
async function smaller(cdp, site, shot) {
  const w = 320, h = Math.round((w * SIZE[1]) / SIZE[0]), page = join(outDir, `small-${shot.name}.html`);
  mkdirSync(outDir, { recursive: true });
  writeFileSync(page, `<!doctype html><style>body{margin:0}img{display:block;width:${w}px;height:${h}px}</style><img src="/${shot.out.slice(root.length + 1).replaceAll('\\', '/')}"><script>document.images[0].decode().then(()=>window.__shotReady=true)</script>`);
  await take(cdp, site, { url: page.slice(root.length + 1).replaceAll('\\', '/'), out: shot.small, size: [w, h], quality: 80 });
}

const fill = (text, id) => text.replaceAll('{id}', id).replaceAll('{page}', plan.pages?.[id] ?? id);
function shotsOf(setName, only = null) {
  const list = [];
  for (const s of plan.sets[setName] ?? []) {
    const ids = s.each ? plan[s.each] : [null];
    for (const id of ids) {
      const name = id ? fill(s.name, id) : s.name;
      if (only && !only.includes(name)) continue;
      list.push({ ...s, name, small: s.small && resolve(root, id ? fill(s.small, id) : s.small), url: id ? fill(s.url, id) : s.url, run: s.run && id ? fill(s.run, id) : s.run, out: resolve(root, s.out ? (id ? fill(s.out, id) : s.out) : join('tools/shots/out', `${name}.${s.format === 'jpeg' ? 'jpg' : s.format ?? 'png'}`)) });
    }
  }
  return list;
}

const site = base ? { url: base.endsWith('/') ? base : base + '/' } : await serve();
const chrome = await launch(), cdp = await connect(chrome.ws);
let bad = 0;
try {
  if (oneUrl) {
    const out = resolve(oneOut ?? join(outDir, 'shot.png')), problems = await take(cdp, site.url, { url: oneUrl, out });
    console.log(out, problems.length ? '\n  ' + problems.join('\n  ') : '');
    bad += problems.length;
  } else {
    const sets = args.length ? args : Object.keys(plan.sets);
    for (const set of sets) {
      const [name, only] = set.split(':'), shots = shotsOf(name, only?.split(','));
      if (!shots.length) { console.log(`No set called ${name}. Sets: ${Object.keys(plan.sets).join(', ')}`); continue; }
      for (const s of shots) {
        const t = Date.now();
        let problems = await take(cdp, site.url, s);
        if (problems.some((p) => /Shader Error|not ready/.test(p))) problems = await take(cdp, site.url, s); // (a lost picture: once more)
        console.log(`${name}/${s.name}  ${((Date.now() - t) / 1000).toFixed(1)} s${problems.length ? '\n  ' + [...new Set(problems)].slice(0, 4).join('\n  ') : ''}`);
        bad += problems.length;
        if (s.small) await smaller(cdp, site.url, s);
      }
      if (!only) console.log('sheet:', await sheet(cdp, site.url, name, shots));
    }
  }
} finally {
  cdp.close();
  chrome.child.kill();
  site.server?.close();
  await sleep(300);
  try { rmSync(chrome.profile, { recursive: true, force: true }); } catch {}
}
process.exit(bad ? 2 : 0);
