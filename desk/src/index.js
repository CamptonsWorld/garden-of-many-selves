// The Garden's desk. Three doors, all to one Durable Object (desk.js):
//   the form      pages on the Garden's site send an answer, see what they sent, take it back, or open a guide they have a code for
//   the dashboard the team's own pages (public/), behind a passkey
//   the assistant an AI the team trusts may read answers without names and suggest; it can never decide
import { Desk } from './desk.js';
export { Desk };

const SITE = new Set(['/open', '/answer', '/mine', '/mine/remove', '/pass', '/guide']);
const json = (body, status = 200, headers = {}) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', ...headers } });
// (the dashboard loads nothing from anywhere else, runs no inline script, and can't be shown inside another page)
const SAFE = {
  'content-security-policy': "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data:; font-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
  'x-frame-options': 'DENY', 'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer', 'x-robots-tag': 'noindex, nofollow',
  'cross-origin-opener-policy': 'same-origin', 'cross-origin-resource-policy': 'same-origin', 'strict-transport-security': 'max-age=31536000',
  'permissions-policy': 'camera=(), microphone=(), geolocation=(), publickey-credentials-get=(self), publickey-credentials-create=(self)',
};

function allowed(origin, list) {
  if (!origin) return false;
  return list.split(',').map((s) => s.trim()).filter(Boolean).some((rule) => {
    if (!rule.endsWith(':*')) return origin === rule;
    const base = rule.slice(0, -2);
    return origin === base || (origin.startsWith(base + ':') && /^\d+$/.test(origin.slice(base.length + 1)));
  });
}
let seen = { at: 0, open: false }; // (every visit to the form asks whether it's open: remembered here for a minute, so the desk can sleep)

export default {
  async fetch(request, env) {
    const url = new URL(request.url), origin = request.headers.get('Origin') || '', path = url.pathname;
    const desk = env.DESK.get(env.DESK.idFromName('desk'));
    const ask = async (body, more = {}) => desk.fetch('https://desk' + path, { method: 'POST', body, headers: { 'x-from': request.headers.get('CF-Connecting-IP') || '', 'x-origin': url.origin, 'x-cookie': request.headers.get('Cookie') || '', 'x-key': request.headers.get('Authorization') || '', ...more } });
    if (path === '/health') return json({ garden: 'desk', ok: true, v: env.VERSION || 'dev' });

    if (SITE.has(path)) {
      if (!allowed(origin, env.ALLOWED_ORIGINS || '')) return json({ error: 'this page may not ask' }, 403);
      const cors = { 'access-control-allow-origin': origin, vary: 'Origin' };
      if (path === '/open') {
        try { if (Date.now() - seen.at > 60e3 || env.EASY) seen = { at: Date.now(), open: (await (await ask('{}')).json()).open }; } catch { return json({ error: 'down' }, 503, cors); }
        return json({ open: seen.open }, 200, cors);
      }
      if (request.method !== 'POST') return json({ error: 'not here' }, 405, cors);
      const body = await read(request, 12000);
      if (body === null) return json({ error: 'long' }, 413, cors);
      try { const r = await ask(body); return json(await r.json(), r.status, cors); } catch { return json({ error: 'down' }, 503, cors); } // (so the form can say so kindly)
    }

    if (path.startsWith('/assistant/')) {
      const body = request.method === 'POST' ? await read(request, 12000) : '{}';
      if (body === null) return json({ error: 'long' }, 413);
      const r = await ask(body, { 'x-method': request.method });
      return json(await r.json(), r.status);
    }

    if (path.startsWith('/auth/') || path.startsWith('/api/')) {
      // (only the dashboard's own page may ask, whatever a browser would allow)
      if (request.method !== 'POST' || origin !== url.origin) return json({ error: 'not here' }, 403);
      const body = await read(request, 90000);
      if (body === null) return json({ error: 'long' }, 413);
      const r = await ask(body), cookie = r.headers.get('set-cookie');
      return json(await r.json(), r.status, cookie ? { 'set-cookie': cookie } : {});
    }

    if (request.method !== 'GET' && request.method !== 'HEAD') return json({ error: 'not here' }, 405);
    const page = await env.ASSETS.fetch(new Request(new URL(path === '/' ? '/' : path, url), request));
    const res = new Response(page.body, page);
    for (const [k, v] of Object.entries(SAFE)) res.headers.set(k, v);
    res.headers.set('cache-control', path.startsWith('/fonts/') ? 'public, max-age=604800' : 'no-cache');
    return res;
  },
};

async function read(request, max) {
  if (Number(request.headers.get('content-length') || 0) > max) return null;
  const text = await request.text();
  return text.length > max ? null : text;
}
