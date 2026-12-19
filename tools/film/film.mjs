#!/usr/bin/env node
// Films the Garden: opens real pages of the site (and the filming stage in drafts/marketing/stage/) in a headless
// browser at phone shape, steps their clocks one frame at a time so every frame is drawn in full however slow the
// computer is, lays the captions over them, and hands the frames and the music to ffmpeg.
//
//   node tools/film/film.mjs drafts/marketing/films/walk-the-garden.film.mjs            the whole film
//   node tools/film/film.mjs <film> --only heart,wardrobe      just those shots (kept apart in the out folder)
//   node tools/film/film.mjs <film> --draft                    quick look: half the frames, softer 3D
//   node tools/film/film.mjs <film> --stills                   one picture from the middle of each shot, and a sheet
//   node tools/film/film.mjs <film> --join                     no filming: put the shots already filmed together again
//
// Needs: Node 22+, Playwright's Chromium (npx playwright install chromium) and ffmpeg on the path.
// Nothing here is part of the live site. A person watches and approves a film before it goes anywhere public.
//
// A film is a module whose default export is:
//   { name, title, fps: 30, size: [1080, 1920], view: [360, 640], music: 'path.wav' | null, out: 'folder',
//     shots: [{ id, url, seconds,
//               ready:   'expression true when the page can be filmed' (default: window.__shotReady === true),
//               hide:    'css selectors to hide',  css: 'extra css',
//               start:   () => {...}     run in the page once it is ready, before the clock is taken over
//               begin:   () => {...}     run in the page at the first frame (clock taken over)
//               frame:   (t, dt) => {}   run in the page before every frame (t: seconds into the shot)
//               at:      [[seconds, () => {...}], ...]   things to do at moments of the shot
//               step:    false           the page has its own stepped clock; `frame` drives it
//               view:    [720, 1280]     the page's size in CSS pixels for this shot (default: the film's, a phone's)
//               captions:[{ from, to, text, kind: 'hook'|'line'|'small'|'end', at: 'top'|'middle'|'low' }],
//                        or, for a hosted film: kind 'word' (one or two spoken words, large, popping in),
//                        'title' (top left, large) and 'step' (top left, typed out; `n: '1/6'` is its gold counter).
//                        In these three, *stars* turn words gold, `type: seconds` types the text out, and
//                        `size` is the letter height (360 to the frame's width).
//               pixel:   true            the 3D canvas keeps its big square pixels (give the page a low ?dpr=)
//               fadeIn, fadeOut: seconds through warm dark }],
//     voice: [{ file: 'ui/voice/xxxx.mp3', at: seconds into the film, gain: 1.5 }],   spoken lines, laid over the music
//     musicGain: 0.25 (a number, or an ffmpeg volume expression in t) }
import { spawn, spawnSync } from 'node:child_process';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync, rmSync } from 'node:fs';
import { dirname, extname, join, normalize, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url)), root = resolve(here, '../..');
const args = process.argv.slice(2);
const flag = (name) => { const i = args.indexOf('--' + name); return i < 0 ? null : args.splice(i, 2)[1]; };
const has = (name) => { const i = args.indexOf('--' + name); if (i < 0) return false; args.splice(i, 1); return true; };
const only = flag('only')?.split(','), outFlag = flag('out'), draft = has('draft'), stills = has('stills'), joinOnly = has('join'), keep = has('keep');
if (!args[0]) { console.error('Which film? e.g. node tools/film/film.mjs drafts/marketing/films/walk-the-garden.film.mjs'); process.exit(1); }
const filmPath = resolve(args[0]);
const film = (await import(pathToFileURL(filmPath).href)).default;
const FPS = draft ? Math.round((film.fps ?? 30) / 2) : film.fps ?? 30;
const [W, H] = film.size ?? [1080, 1920], VIEW = film.view ?? [360, 640];
const outDir = resolve(outFlag ?? film.out ?? join(here, 'out', film.name));
mkdirSync(outDir, { recursive: true });

function playwright() {
  const tries = [process.cwd() + '/', root + '/', '/opt/node22/lib/node_modules/', '/usr/lib/node_modules/', '/usr/local/lib/node_modules/'];
  for (const from of tries) { try { return createRequire(from)('playwright'); } catch {} }
  throw new Error('Playwright was not found. Run: npm i -g playwright && npx playwright install chromium');
}

// ---- the site, served from this folder ---------------------------------------------------------------------------
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.glb': 'model/gltf-binary', '.wasm': 'application/wasm', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.wav': 'audio/wav', '.mp4': 'video/mp4', '.woff2': 'font/woff2', '.ico': 'image/x-icon', '.webmanifest': 'application/manifest+json' };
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

// ---- the clock, taken over inside the page -------------------------------------------------------------------------
// Until `on`, the page runs as it always does (so it can load). After, time only moves when the film says so:
// performance.now, Date.now, requestAnimationFrame, setTimeout, setInterval and CSS animations all follow `step`.
const CLOCK = `(() => {
  const R = { now: performance.now.bind(performance), date: Date.now.bind(Date), raf: requestAnimationFrame.bind(window), caf: cancelAnimationFrame.bind(window),
    st: setTimeout.bind(window), ct: clearTimeout.bind(window), si: setInterval.bind(window), ci: clearInterval.bind(window) };
  const F = window.__film = { on: false, t: 0, base: 0, dateBase: 0, rafs: new Map(), timers: new Map(), n: 2e9, seen: new Map(), real: R };
  performance.now = () => (F.on ? F.base + F.t : R.now());
  Date.now = () => (F.on ? Math.round(F.dateBase + F.t) : R.date());
  window.requestAnimationFrame = (cb) => {
    const id = ++F.n;
    if (F.on) { F.rafs.set(id, cb); return id; }
    const realId = R.raf((ts) => { F.rafs.delete(id); if (F.on) F.rafs.set(id, cb); else cb(ts); });
    F.rafs.set(id, { realId });
    return id;
  };
  window.cancelAnimationFrame = (id) => { const x = F.rafs.get(id); if (x && x.realId) R.caf(x.realId); F.rafs.delete(id); };
  window.setTimeout = (cb, ms = 0, ...a) => { if (!F.on || typeof cb !== 'function') return R.st(cb, ms, ...a); const id = ++F.n; F.timers.set(id, { due: F.t + Math.max(0, ms), cb, a }); return id; };
  window.setInterval = (cb, ms = 0, ...a) => { if (!F.on || typeof cb !== 'function') return R.si(cb, ms, ...a); const id = ++F.n; F.timers.set(id, { due: F.t + Math.max(4, ms), every: Math.max(4, ms), cb, a }); return id; };
  window.clearTimeout = (id) => { if (F.timers.has(id)) F.timers.delete(id); else R.ct(id); };
  window.clearInterval = (id) => { if (F.timers.has(id)) F.timers.delete(id); else R.ci(id); };
  F.take = () => { F.base = R.now(); F.dateBase = R.date(); F.t = 0; F.on = true; F.anims(); };
  // CSS animations and transitions: held, and moved by hand
  F.anims = () => {
    if (!document.getAnimations) return;
    for (const a of document.getAnimations()) {
      let s = F.seen.get(a);
      if (!s) { s = { at: F.t, from: Number(a.currentTime) || 0 }; F.seen.set(a, s); try { a.pause(); } catch {} }
      try { a.currentTime = s.from + (F.t - s.at); } catch {}
    }
  };
  F.step = (ms) => {
    const end = F.t + ms;
    // timers that fall due, in order (a timer may set another)
    for (let guard = 0; guard < 2000; guard++) {
      let next = null, nid = 0;
      for (const [id, x] of F.timers) if (x.due <= end && (!next || x.due < next.due)) { next = x; nid = id; }
      if (!next) break;
      F.t = Math.max(F.t, next.due);
      if (next.every) next.due += next.every; else F.timers.delete(nid);
      try { next.cb(...next.a); } catch (e) { console.error(e); }
    }
    F.t = end;
    const run = [...F.rafs].filter(([, cb]) => typeof cb === 'function');
    for (const [id] of run) F.rafs.delete(id);
    for (const [, cb] of run) { try { cb(F.base + F.t); } catch (e) { console.error(e); } }
    F.anims();
  };
})();`;

// ---- the words over the picture --------------------------------------------------------------------------------------
// Kept inside the middle of the frame: the apps put their own buttons over the top, the right edge and the bottom.
const OVER_CSS = `
@font-face{font-family:"FilmCinzel";src:url(/vendor/fonts/cinzel-latin-600-normal.woff2) format("woff2");font-weight:600}
@font-face{font-family:"FilmCinzel";src:url(/vendor/fonts/cinzel-latin-400-normal.woff2) format("woff2");font-weight:400}
@font-face{font-family:"FilmCormorant";src:url(/vendor/fonts/cormorant-garamond-latin-600-normal.woff2) format("woff2");font-weight:600}
@font-face{font-family:"FilmCormorant";src:url(/vendor/fonts/cormorant-garamond-latin-500-normal.woff2) format("woff2");font-weight:500}
#film-over{--u:calc(100vw / 360);position:fixed;inset:0;z-index:2147483000;pointer-events:none;font-family:"FilmCormorant",Georgia,serif;color:#fff6dc;overflow:hidden}
#film-over .veil{position:absolute;inset:0;background:#120d08;opacity:0}
#film-over .fc{position:absolute;left:7%;right:13%;display:flex;justify-content:center;align-items:flex-start;text-align:center;opacity:0;will-change:transform,opacity}
#film-over .fc-top{top:15%} #film-over .fc-middle{top:40%} #film-over .fc-low{bottom:25%;align-items:flex-end}
#film-over .fc span{display:inline-block;padding:.5em .85em .55em;border-radius:.9em;background:rgba(24,17,10,.8);box-shadow:0 0 0 1px rgba(233,198,120,.5),0 .5em 1.6em rgba(0,0,0,.35);
  font-weight:600;font-size:calc(21 * var(--u));line-height:1.22;letter-spacing:.005em;text-wrap:balance;white-space:pre-line;max-width:100%}
#film-over .fc-hook span{font-family:"FilmCinzel",serif;font-weight:600;font-size:calc(23 * var(--u));line-height:1.25;letter-spacing:.03em;color:#ffe9b0;background:rgba(24,17,10,.82)}
#film-over .fc-small span{font-size:calc(15.5 * var(--u));font-weight:500;padding:.4em .8em .45em;color:#f4e6c4}
#film-over .fc-word{top:66%;left:5%;right:5%}
#film-over .fc-word span,#film-over .fc-title span,#film-over .fc-step span{background:none;box-shadow:none;padding:0;border-radius:0;font-family:"FilmCinzel",serif;font-weight:600;color:#fffaf0;
  --o:calc(2.6 * var(--u));text-shadow:calc(1.000 * var(--o)) calc(0.000 * var(--o)) 0 #1c120a,calc(0.966 * var(--o)) calc(0.259 * var(--o)) 0 #1c120a,calc(0.866 * var(--o)) calc(0.500 * var(--o)) 0 #1c120a,calc(0.707 * var(--o)) calc(0.707 * var(--o)) 0 #1c120a,calc(0.500 * var(--o)) calc(0.866 * var(--o)) 0 #1c120a,calc(0.259 * var(--o)) calc(0.966 * var(--o)) 0 #1c120a,calc(0.000 * var(--o)) calc(1.000 * var(--o)) 0 #1c120a,calc(-0.259 * var(--o)) calc(0.966 * var(--o)) 0 #1c120a,calc(-0.500 * var(--o)) calc(0.866 * var(--o)) 0 #1c120a,calc(-0.707 * var(--o)) calc(0.707 * var(--o)) 0 #1c120a,calc(-0.866 * var(--o)) calc(0.500 * var(--o)) 0 #1c120a,calc(-0.966 * var(--o)) calc(0.259 * var(--o)) 0 #1c120a,calc(-1.000 * var(--o)) calc(0.000 * var(--o)) 0 #1c120a,calc(-0.966 * var(--o)) calc(-0.259 * var(--o)) 0 #1c120a,calc(-0.866 * var(--o)) calc(-0.500 * var(--o)) 0 #1c120a,calc(-0.707 * var(--o)) calc(-0.707 * var(--o)) 0 #1c120a,calc(-0.500 * var(--o)) calc(-0.866 * var(--o)) 0 #1c120a,calc(-0.259 * var(--o)) calc(-0.966 * var(--o)) 0 #1c120a,calc(-0.000 * var(--o)) calc(-1.000 * var(--o)) 0 #1c120a,calc(0.259 * var(--o)) calc(-0.966 * var(--o)) 0 #1c120a,calc(0.500 * var(--o)) calc(-0.866 * var(--o)) 0 #1c120a,calc(0.707 * var(--o)) calc(-0.707 * var(--o)) 0 #1c120a,calc(0.866 * var(--o)) calc(-0.500 * var(--o)) 0 #1c120a,calc(0.966 * var(--o)) calc(-0.259 * var(--o)) 0 #1c120a,0 calc(4.4 * var(--u)) 0 #1c120a,calc(1.6 * var(--u)) calc(4 * var(--u)) 0 #1c120a,calc(-1.6 * var(--u)) calc(4 * var(--u)) 0 #1c120a;letter-spacing:.03em}
#film-over .fc-word span{font-size:calc(36 * var(--u));line-height:1.1}
#film-over .fc-title,#film-over .fc-step{top:13.5%;left:5.5%;right:14%;justify-content:flex-start;text-align:left}
#film-over .fc-title span{font-size:calc(27 * var(--u));line-height:1.16}
#film-over .fc-step span{font-size:calc(21 * var(--u));line-height:1.2;--o:calc(2.2 * var(--u))}
#film-over .fc-word-high{top:14%}
#film-over .fc-step-under{top:19.6%}
#film-over .fc em{font-style:normal;color:#ffd166}
#film-over .fc-step b{color:#ffd166;font-weight:600;margin-right:.35em}
#film-over .fc-end{top:0;bottom:0;left:9%;right:9%;align-items:center}
#film-over .fc-end span{background:radial-gradient(ellipse closest-side,rgba(18,13,8,.66) 40%,rgba(18,13,8,0) 100%);padding:4.2em 2.4em;border-radius:0;box-shadow:none;font-family:"FilmCinzel",serif;font-size:calc(26 * var(--u));line-height:1.3;letter-spacing:.06em;color:#ffe9b0;text-shadow:0 calc(2 * var(--u)) calc(14 * var(--u)) rgba(0,0,0,.7)}
#film-over .fc-end span small{display:block;margin-top:.9em;font-family:"FilmCormorant",serif;font-size:calc(17 * var(--u));letter-spacing:.02em;color:#fff6dc;font-weight:600}
#film-over .fc-end span b{display:block;margin-top:1.1em;font-size:calc(15 * var(--u));letter-spacing:.12em;font-weight:400;padding:.6em 1em;border:1px solid rgba(233,198,120,.7);border-radius:calc(99 * var(--u));background:rgba(24,17,10,.55)}
#film-over .fc-end img{display:block;width:calc(84 * var(--u));height:calc(84 * var(--u));margin:0 auto 1em;filter:drop-shadow(0 calc(2 * var(--u)) calc(10 * var(--u)) rgba(0,0,0,.6))}
`;
const OVER_JS = `(() => {
  const el = (t, c) => { const e = document.createElement(t); if (c) e.className = c; return e; };
  const root = el('div'); root.id = 'film-over'; root.setAttribute('aria-hidden', 'true');
  const veil = el('div', 'veil'); root.append(veil);
  const style = el('style'); style.textContent = window.__filmCss; document.head.append(style);
  document.documentElement.append(root);
  const caps = (window.__filmCaps || []).map((c) => {
    const own = c.kind === 'word' || c.kind === 'title' || c.kind === 'step';
    const box = el('div', 'fc fc-' + (c.kind || 'line') + ' fc-' + (c.kind === 'end' ? 'whole' : own ? 'own' + (c.at ? ' fc-' + c.kind + '-' + c.at : '') : c.at || (c.kind === 'hook' ? 'top' : 'low'))), s = el('span');
    if (c.kind === 'end') { const m = el('img'); m.src = '/ui/emblem.svg'; m.alt = ''; s.append(m); const parts = c.text.split('|'); s.append(parts[0]); if (parts[1]) { const sm = el('small'); sm.textContent = parts[1]; s.append(sm); } if (parts[2]) { const b = el('b'); b.textContent = parts[2]; s.append(b); } }
    else if (c.kind === 'word' || c.kind === 'title' || c.kind === 'step') {
      // *stars* make gold words; the pieces are kept so the text can be typed out a letter at a time
      const parts = [];
      if (c.n) { const b = el('b'); b.textContent = c.n; s.append(b); }
      if (c.size) s.style.fontSize = 'calc(' + c.size + ' * var(--u))';
      String(c.text).split('*').forEach((piece, i) => { if (!piece) return; const n = i % 2 ? el('em') : document.createTextNode(''); n.textContent = piece; s.append(n); parts.push({ n, full: piece }); });
      box.append(s); root.append(box); return { ...c, box, parts, letters: parts.reduce((k, x) => k + x.full.length, 0) };
    }
    else s.textContent = c.text;
    box.append(s); root.append(box); return { ...c, box };
  });
  const ease = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
  window.__filmOver = (t, total, fadeIn, fadeOut) => {
    for (const c of caps) {
      if (c.kind === 'word') {
        // a spoken word pops in a little large and settles; the next one takes its place at once
        const on = t >= c.from && t < c.to, p = Math.min(1, Math.max(0, (t - c.from) / 0.1));
        c.box.style.opacity = on ? '1' : '0';
        c.box.style.transform = 'scale(' + (1.22 - 0.22 * ease(p)).toFixed(4) + ')';
        continue;
      }
      const a = ease((t - c.from) / (c.parts ? 0.1 : 0.22)), b = ease((c.to - t) / (c.parts ? 0.1 : 0.18)), k = Math.min(a, b);
      c.box.style.opacity = k.toFixed(3);
      if (c.parts) {
        if (c.type) { let left = Math.ceil(c.letters * Math.min(1, Math.max(0, (t - c.from) / c.type))); for (const x of c.parts) { const take = Math.min(left, x.full.length); x.n.textContent = x.full.slice(0, take); left -= take; } }
        continue;
      }
      c.box.style.transform = 'translateY(' + ((1 - a) * 2.8).toFixed(2) + 'vw) scale(' + (0.97 + 0.03 * a).toFixed(4) + ')';
    }
    let v = 0;
    if (fadeIn) v = Math.max(v, 1 - ease(t / fadeIn));
    if (fadeOut) v = Math.max(v, 1 - ease((total - t) / fadeOut));
    veil.style.opacity = v.toFixed(3);
  };
  return document.fonts ? document.fonts.ready.then(() => Promise.all(['600 20px FilmCinzel', '400 20px FilmCinzel', '600 20px FilmCormorant', '500 20px FilmCormorant'].map((f) => document.fonts.load(f)))).then(() => true) : true;
})()`;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const fn = (f) => (typeof f === 'function' ? `(${f.toString()})` : null);

async function filmShot(browser, site, shot, index) {
  const file = join(outDir, `${String(index + 1).padStart(2, '0')}-${shot.id}.mp4`), frames = Math.round(shot.seconds * FPS), problems = [];
  // (a phone's width by default, so the site lays itself out as it does on a phone; a shot of the 3D alone can ask for a
  // wider `view`, which the places take as a sign to draw their fuller selves)
  const [vw, vh] = shot.view ?? VIEW, phoneLike = shot.mobile ?? vw < 600;
  const context = await browser.newContext({ viewport: { width: vw, height: vh }, deviceScaleFactor: W / vw, isMobile: phoneLike, hasTouch: phoneLike, reducedMotion: 'no-preference' });
  await context.addInitScript(CLOCK);
  if (shot.storage) await context.addInitScript(`try { for (const [k, v] of Object.entries(${JSON.stringify(shot.storage)})) localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v)); } catch {}`);
  const page = await context.newPage();
  page.on('pageerror', (e) => problems.push(String(e.message).slice(0, 300)));
  const t0 = Date.now();
  let url = (/^https?:/.test(shot.url) ? '' : site) + shot.url;
  if (draft && shot.draftUrl) url = site + shot.draftUrl;
  await page.goto(url, { waitUntil: 'load', timeout: 120000 });
  const ready = shot.ready ?? 'window.__shotReady === true', until = Date.now() + (shot.wait ?? 240) * 1000;
  let ok = false;
  while (Date.now() < until) { try { if (await page.evaluate(ready)) { ok = true; break; } } catch {} await sleep(300); }
  if (!ok) problems.push(`not ready after ${shot.wait ?? 240} s`);
  await page.addStyleTag({ content: `${shot.hide ? `${shot.hide}{display:none!important}` : ''}${shot.pixel ? 'canvas{image-rendering:pixelated!important}' : ''}${shot.css ?? ''}*{caret-color:transparent!important}::-webkit-scrollbar{display:none}` });
  if (shot.start) await page.evaluate(`${fn(shot.start)}()`);
  await page.evaluate(`window.__filmCss = ${JSON.stringify(OVER_CSS)}; window.__filmCaps = ${JSON.stringify(shot.captions ?? [])}; ${OVER_JS}`);
  if (shot.step !== false) await page.evaluate('window.__film.take()');
  // (what these start is not waited for: a glide or a walk only finishes as the film's clock is stepped)
  if (shot.begin) await page.evaluate(`(() => { ${fn(shot.begin)}(); })()`);
  const frameFn = fn(shot.frame), dt = 1 / FPS, moments = (shot.at ?? []).map(([t, f]) => ({ t, f: fn(f), done: false }));
  const pick = stills ? [Math.floor(frames * (shot.still ?? 0.5))] : null;
  let ff = null;
  if (!stills) {
    ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'mjpeg', '-i', '-', '-an',
      '-vf', `scale=${W}:${H}:flags=lanczos,format=yuv420p`, '-c:v', 'libx264', '-preset', 'medium', '-crf', '15', '-r', String(FPS), file], { stdio: ['pipe', 'inherit', 'inherit'] });
  }
  // (for a still, the scene is run forward in coarse steps to the moment wanted, and only that frame is kept)
  const coarse = stills ? Math.max(1, Math.round(FPS / 8)) : 1;
  for (let i = 0; i < frames; i += coarse) {
    if (pick && i > pick[0]) break;
    const t = i * dt, last = !pick || i + coarse > pick[0];
    let run = '';
    for (const m of moments) if (!m.done && t >= m.t) { m.done = true; run += `${m.f}();`; }
    if (frameFn) run += `${frameFn}(${t}, ${dt * coarse});`;
    run += `window.__filmOver(${t}, ${shot.seconds}, ${shot.fadeIn ?? 0}, ${shot.fadeOut ?? 0});`;
    if (shot.step !== false) run += `window.__film.step(${dt * coarse * 1000});`;
    await page.evaluate(`(async () => { ${run} })()`);
    if (pick && !last) continue;
    const shotBuf = await page.screenshot({ type: 'jpeg', quality: 96 });
    if (pick) writeFileSync(join(outDir, `${String(index + 1).padStart(2, '0')}-${shot.id}.jpg`), shotBuf);
    else if (!ff.stdin.write(shotBuf)) await new Promise((r) => ff.stdin.once('drain', r));
    if (i % 30 === 0) process.stdout.write(`\r  ${shot.id}: frame ${i + 1} of ${frames}  (${((Date.now() - t0) / 1000).toFixed(0)} s)   `);
  }
  if (ff) { ff.stdin.end(); await new Promise((r) => ff.on('close', r)); }
  await context.close();
  process.stdout.write(`\r  ${shot.id}: ${frames} frames in ${((Date.now() - t0) / 1000).toFixed(0)} s${problems.length ? '  PROBLEMS: ' + [...new Set(problems)].join(' | ') : ''}              \n`);
  return file;
}

function join_(files) {
  const list = join(outDir, 'shots.txt'), out = join(outDir, `${film.name}${draft ? '-draft' : ''}.mp4`);
  writeFileSync(list, files.map((f) => `file '${f.replace(/'/g, "'\\''")}'`).join('\n'));
  const total = film.shots.reduce((s, x) => s + x.seconds, 0), music = film.music && existsSync(resolve(root, film.music)) ? resolve(root, film.music) : null;
  const a = ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', list];
  if (music) a.push('-i', music);
  // spoken lines (film.voice) are laid over the music, which is turned down under them (film.musicGain)
  const voice = (film.voice ?? []).filter((v) => existsSync(resolve(root, v.file)));
  for (const v of voice) a.push('-i', resolve(root, v.file));
  a.push('-c:v', 'libx264', '-preset', 'slow', '-crf', String(film.crf ?? 20), '-pix_fmt', 'yuv420p', '-r', String(FPS), '-movflags', '+faststart');
  const fade = `afade=t=in:d=0.05,afade=t=out:st=${Math.max(0, total - 0.6).toFixed(2)}:d=0.6`;
  if (voice.length) {
    const first = music ? 2 : 1, parts = [], names = [];
    if (music) { parts.push(`[1:a]aresample=48000,aformat=channel_layouts=stereo,volume='${film.musicGain ?? 0.25}':eval=frame[m]`); names.push('[m]'); }
    voice.forEach((v, i) => { parts.push(`[${first + i}:a]aresample=48000,aformat=channel_layouts=stereo,volume=${v.gain ?? 1.5},adelay=${Math.round(v.at * 1000)}:all=1[v${i}]`); names.push(`[v${i}]`); });
    parts.push(`${names.join('')}amix=inputs=${names.length}:normalize=0:duration=longest,alimiter=limit=0.89:level=false,apad,${fade}[out]`);
    a.push('-filter_complex', parts.join(';'), '-map', '0:v', '-map', '[out]', '-c:a', 'aac', '-b:a', '192k', '-t', total.toFixed(3));
  } else if (music) a.push('-af', fade, '-c:a', 'aac', '-b:a', '192k', '-t', total.toFixed(3));
  a.push('-metadata', `title=${film.title ?? film.name}`, '-metadata', 'comment=Garden of Many Selves. Human-led, AI-assisted. Draft for the team to approve.', out);
  const r = spawnSync('ffmpeg', a, { stdio: 'inherit' });
  if (r.status) throw new Error('ffmpeg could not join the shots');
  return out;
}

const shots = film.shots.map((s, i) => [s, i]).filter(([s]) => !only || only.includes(s.id));
const fileOf = (s, i) => join(outDir, `${String(i + 1).padStart(2, '0')}-${s.id}.mp4`);
if (!joinOnly) {
  const { server, url } = await serve();
  const { chromium } = playwright();
  const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--use-angle=swiftshader', '--mute-audio', '--autoplay-policy=no-user-gesture-required', '--disable-background-timer-throttling', '--disable-renderer-backgrounding'] });
  console.log(`${film.title ?? film.name}: ${shots.length} shot${shots.length === 1 ? '' : 's'}, ${W}x${H} at ${FPS} frames a second${draft ? ' (draft)' : ''}`);
  try { for (const [s, i] of shots) await filmShot(browser, url, s, i); }
  finally { await browser.close(); server.close(); }
}
if (!stills && !only) {
  const missing = film.shots.filter((s, i) => !existsSync(fileOf(s, i)));
  if (missing.length) console.log('Not joined: still to film: ' + missing.map((s) => s.id).join(', '));
  else { const out = join_(film.shots.map(fileOf)); console.log('Film: ' + out); if (!keep && !draft) rmSync(join(outDir, 'shots.txt'), { force: true }); }
}
