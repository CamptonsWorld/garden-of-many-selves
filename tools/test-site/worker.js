// The team's test copy of the Garden (see README.md). It serves the pages, asks for the team's password when one is set
// (TEST_SITE_PASSWORD), and answers what GitHub Pages would: a folder's index.html, 404.html, and parts of a sound or film for Safari.
const NAME = '__Host-garden-test', DAYS = 60;
const enc = new TextEncoder();
const hex = (b) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');
const pass = async (word) => hex(await crypto.subtle.sign('HMAC', await crypto.subtle.importKey('raw', enc.encode(word), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']), enc.encode('garden-test/v1')));
const same = (a, b) => { const x = enc.encode(a), y = enc.encode(b); return x.length === y.length && crypto.subtle.timingSafeEqual(x, y); };
const QUIET = { 'x-robots-tag': 'noindex, nofollow', 'cache-control': 'no-store' };

const door = (wrong, to) => new Response(`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Test site · Garden of Many Selves</title>
<style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#0a1712;color:#f3ead2;font:18px/1.5 Georgia,serif}main{max-width:22rem;padding:1.5rem}h1{font-size:1.5rem;font-weight:400}input,button{font:inherit;width:100%;box-sizing:border-box;padding:.7rem;border-radius:.6rem;border:1px solid #b99a55;margin-top:.7rem}button{background:#d8b96c;color:#0a1712}a{color:#e6cd8f}</style></head>
<body><main><h1>The Garden’s test site</h1><p>This is where the team tries new things. What you write here stays here and may be cleared at any time.</p>
<form method="post" action="/test-door"><input type="hidden" name="to" value="${to.replace(/[&"<>]/g, (c) => `&#${c.charCodeAt(0)};`)}"><label>The team’s password<input type="password" name="word" autocomplete="current-password" required autofocus></label>${wrong ? '<p role="alert">That isn’t it. Try once more.</p>' : ''}<button>Come in</button></form>
<p>Looking for the Garden itself? Ask the team for its address.</p></main></body></html>`, { status: wrong ? 403 : 401, headers: { ...QUIET, 'content-type': 'text/html; charset=utf-8' } });

// (Workers sends a whole file when a browser asks for a part, and Safari then won't play it)
async function part(request, res) {
  const m = res.status === 200 && /^bytes=(\d*)-(\d*)$/.exec(request.headers.get('range') || '');
  const out = new Response(res.body, res); out.headers.set('accept-ranges', 'bytes');
  if (!m || (!m[1] && !m[2])) return out;
  const all = await out.arrayBuffer(), size = all.byteLength;
  const from = m[1] ? Number(m[1]) : Math.max(0, size - Number(m[2])), to = m[1] && m[2] ? Math.min(Number(m[2]), size - 1) : size - 1;
  const headers = new Headers(res.headers); headers.set('accept-ranges', 'bytes'); headers.delete('content-length');
  if (from > to || from >= size) { headers.set('content-range', `bytes */${size}`); return new Response(null, { status: 416, headers }); }
  headers.set('content-range', `bytes ${from}-${to}/${size}`);
  return new Response(all.slice(from, to + 1), { status: 206, headers });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url), word = env.TEST_SITE_PASSWORD || '', path = url.pathname;
    if (path === '/health') return Response.json({ garden: 'test', ok: true, v: env.VERSION || 'dev', password: !!word }, { headers: QUIET });
    if (path === '/test-door' && request.method === 'POST') {
      const f = await request.formData().catch(() => new FormData()), asked = String(f.get('to') || '/'), to = /^\/(?![/\\])/.test(asked) ? asked : '/';
      if (!word || !same(String(f.get('word') || '').trim(), word)) return word ? door(true, to) : Response.redirect(new URL('/', url), 303);
      return new Response(null, { status: 303, headers: { ...QUIET, location: to, 'set-cookie': `${NAME}=${await pass(word)}; Path=/; Max-Age=${DAYS * 86400}; HttpOnly; Secure; SameSite=Lax` } });
    }
    if (request.method !== 'GET' && request.method !== 'HEAD') return new Response('Not here', { status: 405, headers: QUIET });
    if (/\.(mp4|webm|mp3|m4a|wav|ogg)$/i.test(path)) return part(request, await env.ASSETS.fetch(request));
    if (word) {
      const got = (request.headers.get('cookie') || '').match(new RegExp(`(?:^|;\\s*)${NAME}=([0-9a-f]{64})`))?.[1] || '';
      if (!same(got, await pass(word))) return door(false, path + url.search);
    }
    const ask = (p) => env.ASSETS.fetch(new Request(new URL(p, url), { method: request.method, headers: request.headers }));
    let res = await ask(path.endsWith('/') ? `${path}index.html` : path), status = 0;
    // (GitHub Pages opens /chat as chat.html, and a folder without its slash)
    if (res.status === 404 && !/\.[a-z0-9]+$/i.test(path) && !path.endsWith('/')) {
      const page = await ask(`${path}.html`);
      if (page.status !== 404) res = page;
      else if ((await ask(`${path}/index.html`)).status !== 404) return Response.redirect(new URL(`${path}/${url.search}`, url), 301);
    }
    if (res.status === 404) { res = await env.ASSETS.fetch(new Request(new URL('/404.html', url))); status = 404; }
    const out = new Response(request.method === 'HEAD' ? null : res.body, { status: status || res.status, headers: res.headers });
    out.headers.set('cache-control', 'private, no-cache'); out.headers.set('x-robots-tag', QUIET['x-robots-tag']);
    return out;
  },
};
