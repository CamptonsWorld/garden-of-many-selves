// The Garden Bell: a pretend push service on this computer receives the bells and opens them with the browser's keys.
// Run `npm run dev` first (it lets the Bell ring http://127.0.0.1:8799/). Set GARDEN_ROOMS / GARDEN_ORIGIN as for the others.
import { getPublicKeyAsync, signAsync } from '../../vendor/noble-ed25519.js';
import { createServer } from 'node:http';
import { createHash } from 'node:crypto';

const BASE = process.env.GARDEN_ROOMS || 'ws://127.0.0.1:8787', ORIGIN = process.env.GARDEN_ORIGIN || 'http://localhost:8000';
const HTTP = BASE.replace(/^ws/, 'http');
const PUSH = 'http://127.0.0.1:8799/';
// (after a deploy this runs against the live rooms, which can't reach the pretend push service here: there it checks only
// what needs no bell to arrive)
const LIVE = !/^wss?:\/\/(127\.0\.0\.1|localhost)(:|$)/.test(BASE);
const b64u = (b) => Buffer.from(b).toString('base64url');
const enc = new TextEncoder();
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
let failed = 0;
// (what is hoped for may come late from a slow machine, which saves before it speaks: keep looking for up to three seconds)
const soon = async (look) => { let v = await look(); for (let i = 0; !v && i < 60; i++) { await wait(50); v = await look(); } return v; };
const check = async (ok, what) => { if (typeof ok === 'function') ok = await soon(ok); console.log(ok ? 'ok  ' : 'FAIL', what); if (!ok) failed++; };
const hmac = async (key, data) => new Uint8Array(await crypto.subtle.sign('HMAC', await crypto.subtle.importKey('raw', key, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']), data));
const cat = (...p) => Buffer.concat(p.map((x) => Buffer.from(x)));

// ---- a pretend browser: its push keys, and the bells that reach it --------------------------------------------------------------
const inbox = new Map(); // (path → [{ data, headers }])
const browsers = new Map();
const service = createServer(async (req, res) => {
  const chunks = [];
  for await (const c of req) chunks.push(c);
  const b = browsers.get(req.url), body = Buffer.concat(chunks);
  if (!b) { res.writeHead(410).end(); return; }
  let data = null;
  try { data = JSON.parse(await open(b, body)); } catch (e) { data = { broken: e.message }; }
  (inbox.get(req.url) || inbox.set(req.url, []).get(req.url)).push({ data, headers: req.headers });
  res.writeHead(201).end();
}).listen(8799, '127.0.0.1');

async function browser(name) {
  const pair = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
  const pub = new Uint8Array(await crypto.subtle.exportKey('raw', pair.publicKey)), auth = crypto.getRandomValues(new Uint8Array(16));
  const path = `/${name}-${Math.random().toString(36).slice(2, 8)}`;
  const b = { name, pair, pub, auth, path, sub: { endpoint: PUSH.slice(0, -1) + path, keys: { p256dh: b64u(pub), auth: b64u(auth) } }, got: () => inbox.get(path) || [] };
  browsers.set(path, b);
  return b;
}
/** What a browser does with a bell (RFC 8291, aes128gcm). */
async function open(b, body) {
  const salt = body.subarray(0, 16), idlen = body[20], as = body.subarray(21, 21 + idlen), sealed = body.subarray(21 + idlen);
  const theirs = await crypto.subtle.importKey('raw', as, { name: 'ECDH', namedCurve: 'P-256' }, false, []);
  const shared = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: theirs }, b.pair.privateKey, 256));
  const ikm = await hmac(await hmac(b.auth, shared), cat(enc.encode('WebPush: info\0'), b.pub, as, [1]));
  const prk = await hmac(salt, ikm);
  const cek = (await hmac(prk, cat(enc.encode('Content-Encoding: aes128gcm\0'), [1]))).slice(0, 16);
  const nonce = (await hmac(prk, cat(enc.encode('Content-Encoding: nonce\0'), [1]))).slice(0, 12);
  const key = await crypto.subtle.importKey('raw', cek, 'AES-GCM', false, ['decrypt']);
  const plain = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: nonce }, key, sealed));
  if (plain[plain.length - 1] !== 2) throw new Error('no last-record mark');
  return new TextDecoder().decode(plain.subarray(0, -1));
}

async function key() { const seed = crypto.getRandomValues(new Uint8Array(32)); return { seed, pub: b64u(await getPublicKeyAsync(seed)) }; }
const idOf = (endpoint) => createHash('sha256').update(endpoint).digest('hex').slice(0, 32);
const kinOf = (pub) => 'k' + createHash('sha256').update(Buffer.from(pub, 'base64url')).digest('hex').slice(0, 24);
async function set(body, origin = ORIGIN) {
  const r = await fetch(`${HTTP}/bell/set`, { method: 'POST', headers: { 'content-type': 'application/json', Origin: origin }, body: JSON.stringify(body) });
  return { status: r.status, ...(await r.json().catch(() => ({}))) };
}
async function signed(k, b) { return { pub: k.pub, sig: b64u(await signAsync(enc.encode(`garden-bell/v1|${idOf(b.sub.endpoint)}`), k.seed)) }; }

async function visitor(name, place, circle, { k, bond } = {}) {
  k = k || (await key());
  const ws = new WebSocket(`${BASE}/room/${place}?circle=${circle}`, { headers: { Origin: ORIGIN } });
  const got = [];
  const v = { pub: k.pub, k, ws, got, closed: null, you: null, send: (m) => ws.send(JSON.stringify(m)), last: (t) => [...got].reverse().find((m) => m.t === t) };
  ws.onclose = (e) => { v.closed = e.code; };
  await new Promise((res) => {
    ws.onmessage = async (e) => {
      const m = JSON.parse(e.data); got.push(m);
      if (m.t === 'challenge') v.send({ t: 'hello', pub: k.pub, sig: b64u(await signAsync(enc.encode(`garden-together/v1|${m.room}|${m.n}`), k.seed)), card: { id: name + '-ID', name }, bond });
      if (m.t === 'welcome' || m.t === 'err') res();
    };
    ws.onerror = () => res();
    setTimeout(res, 3000);
  });
  await wait(100);
  return v;
}
async function bondFor(keeper, name, familiarPub, until = Date.now() + 90 * 864e5) {
  return { keeper: keeper.pub, name, until, sig: b64u(await signAsync(enc.encode(`garden-familiar/v1|${familiarPub}|${keeper.pub}|${until}|${name}`), keeper.seed)) };
}

// ---- the key ---------------------------------------------------------------------------------------------------------------
const k1 = await (await fetch(`${HTTP}/bell/key`)).json();
await check(/^[A-Za-z0-9_-]{87}$/.test(k1.key || ''), 'the Bell shows its public key (an uncompressed P-256 point)');
const k2 = await (await fetch(`${HTTP}/bell/key`)).json();
await check(k1.key === k2.key, 'and keeps the same one');

// ---- turning it on ----------------------------------------------------------------------------------------------------------
if (!LIVE) {
const ana = await browser('ana');
await check((await set({ sub: { ...ana.sub, endpoint: 'https://example.com/push/1' }, dawn: 420 })).error === 'push address', 'a push address that no browser gave out is refused');
await check((await set({ sub: ana.sub, dawn: 420 }, 'https://elsewhere.example')).status === 403, 'another site may not set the Bell');
const on = await set({ sub: ana.sub, tz: 'Pacific/Auckland', dawn: 450, dusk: 1230, hello: true });
await check(on.ok && on.tz === 'Pacific/Auckland' && on.dawn === 450 && on.dusk === 1230, 'dawn and dusk are set in the person\'s own time zone');
await wait(300);
await check(() => ana.got().some((m) => m.data.k === 'hello'), 'a hello bell arrives, and the browser can open it');
const h = ana.got()[0]?.headers || {};
await check(h['content-encoding'] === 'aes128gcm' && /^vapid t=[\w-]+\.[\w-]+\.[\w-]+, k=[\w-]{87}$/.test(h.authorization || ''), 'it is sealed (aes128gcm) and signed (VAPID)');
await check((await set({ sub: { ...ana.sub, keys: { ...ana.sub.keys, auth: b64u(crypto.getRandomValues(new Uint8Array(16))) } }, dawn: 0 })).error === 'push address', 'nobody else can change someone\'s bell');

// ---- dawn rings, and stays quiet once kept ---------------------------------------------------------------------------------------
const ben = await browser('ben');
await set({ sub: ben.sub, tz: 'UTC', dawn: 400, soon: 'dawn' });
await wait(4000);
const dawn = await soon(() => ben.got().find((m) => m.data.k === 'dawn'));
await check(!!dawn && /^\d{4}-\d\d-\d\d$/.test(dawn.data.day), 'the dawn bell rings, with nothing in it but the day');
const cal = await browser('cal');
await set({ sub: cal.sub, tz: 'UTC', dawn: 400 });
const today = new Date().toISOString().slice(0, 10);
const skip = await (await fetch(`${HTTP}/bell/skip`, { method: 'POST', headers: { 'content-type': 'application/json', Origin: ORIGIN }, body: JSON.stringify({ endpoint: cal.sub.endpoint, auth: cal.sub.keys.auth, kind: 'dawn', day: today }) })).json();
await set({ sub: cal.sub, tz: 'UTC', dawn: 400, soon: 'dawn' });
await wait(4000);
await check(() => skip.ok && !cal.got().some((m) => m.data.k === 'dawn'), 'once dawn is kept, today\'s dawn bell stays quiet');

// ---- chat -----------------------------------------------------------------------------------------------------------------------
const circle = 'test-bell-' + Math.random().toString(36).slice(2, 8);
const dee = await browser('dee'), deeK = await key();
await check((await set({ sub: dee.sub, rooms: [`chat~${circle}`], pub: deeK.pub, sig: 'x'.repeat(86) })).error === 'signature', 'watching a chat needs the profile\'s signature');
const watching = await set({ sub: dee.sub, rooms: [`chat~${circle}`], ...(await signed(deeK, dee)) });
await check(watching.ok && watching.rooms?.[0] === `chat~${circle}`, 'someone can watch a circle');
const eli = await visitor('Eli', 'chat', circle);
eli.send({ t: 'c', text: 'Is anyone by the fire?' });
await wait(600);
const bell = await soon(() => dee.got().find((m) => m.data.k === 'chat'));
await check(bell?.data.from === 'Eli' && bell.data.room === circle && !JSON.stringify(bell.data).includes('fire?'), 'a chat bell says who and where, never the words');
eli.send({ t: 'c', text: 'Hello again' });
await wait(600);
await check(() => dee.got().filter((m) => m.data.k === 'chat').length === 1, 'and rings at most once in a while for each room');
const fay = await browser('fay'), fayK = await key();
await set({ sub: fay.sub, rooms: [`chat~${circle}`], ...(await signed(fayK, fay)) });
const fayHere = await visitor('Fay', 'chat', circle, { k: fayK });
eli.send({ t: 'c', text: 'Fay?' });
await wait(600);
await check(() => !fay.got().some((m) => m.data.k === 'chat'), 'nobody is rung for a room they are already in');
fayHere.ws.close();
const gus = await browser('gus'), gusK = await key();
await set({ sub: gus.sub, rooms: [`chat~${circle}`], blocks: [eli.pub], ...(await signed(gusK, gus)) });
eli.send({ t: 'c', text: 'Gus?' });
await wait(600);
await check(() => !gus.got().some((m) => m.data.k === 'chat'), 'nobody is rung for someone they blocked');
eli.ws.close();

}

// ---- a friend writes (the rooms call friend() only for people who are friends on the server) ------------------------------
if (!LIVE) {
  const ivy = await browser('ivy'), ivyK = await key(), pal = await key(), foe = await key();
  await set({ sub: ivy.sub, rooms: ['dm'], blocks: [foe.pub], ...(await signed(ivyK, ivy)) });
  const friend = async (b) => (await (await fetch(`${HTTP}/bell/friend`, { method: 'POST', headers: { 'content-type': 'application/json', Origin: ORIGIN }, body: JSON.stringify(b) })).json()).rung;
  await check((await friend({ to: ivyK.pub, from: 'Pal', pub: pal.pub, handle: 'pal' })) === 1, 'a friend writing rings the bell of someone who asked for it');
  await wait(300);
  const dm = await soon(() => ivy.got().find((m) => m.data.k === 'dm'));
  await check(dm?.data.from === 'Pal' && dm.data.handle === 'pal' && dm.data.pub === pal.pub, 'it says who, and how to open their chat');
  await check((await friend({ to: ivyK.pub, from: 'Pal', pub: pal.pub })) === 0, 'and rings at most once in a while for each friend');
  await check((await friend({ to: ivyK.pub, from: 'Foe', pub: foe.pub })) === 0, 'never for someone they blocked');
  await check((await friend({ to: ivyK.pub, from: 'Pal2', pub: (await key()).pub, blocks: [ivyK.pub] })) === 0, 'nor for someone who blocked them');
}

// ---- the private line to one's familiars ------------------------------------------------------------------------------------------
const jen = await key(), mossK = await key(), stranger = await key();
const kin = kinOf(jen.pub);
const jenB = await browser('jen');
if (!LIVE) await check((await set({ sub: jenB.sub, rooms: [`kin~${kinOf(stranger.pub)}`], ...(await signed(jen, jenB)) })).rooms?.length === 0, 'nobody can watch someone else\'s familiar line');
if (!LIVE) await set({ sub: jenB.sub, rooms: [`kin~${kin}`], ...(await signed(jen, jenB)) });
const nosy = await visitor('Nosy', 'kin', kin);
await check(nosy.closed === 4003 && nosy.last('err')?.why === 'kin', 'a stranger can\'t enter someone\'s familiar line');
const notBonded = await visitor('Moth', 'kin', kin, { k: mossK, bond: await bondFor(stranger, 'Stranger', mossK.pub) });
await check(notBonded.closed === 4003, 'nor can someone else\'s familiar');
const moss = await visitor('Moss', 'kin', kin, { k: mossK, bond: await bondFor(jen, 'Jenny', mossK.pub) });
await check(!!moss.last('welcome'), 'a familiar bonded to them can');
moss.send({ t: 'c', text: 'I opened a pull request for the moon garden.' });
await wait(700);
const note = await soon(() => jenB.got().find((m) => m.data.k === 'kin'));
if (!LIVE) await check(note?.data.from === 'Moss' && note.data.ai === true, 'their bell rings: their familiar left a note');
moss.ws.close();
await wait(200);
const jenHere = await visitor('Jenny', 'kin', kin, { k: jen });
await check(jenHere.last('welcome')?.recent?.some((m) => m.text.startsWith('I opened')), 'and the note is waiting when they come');
await check(!(await visitor('Bad', 'kin', 'not-a-kin-code')).you, 'only kin codes name a familiar line');
jenHere.ws.close();

// ---- turning it off ------------------------------------------------------------------------------------------------------------
if (!LIVE) await check((await set({ sub: (await browser('ana2')).sub, off: true })).off === true, 'turning the bell off forgets the push address');
else await check((await set({ sub: { endpoint: 'https://example.com/x', keys: {} }, dawn: 1 })).error === 'push address', 'the live Bell refuses a push address no browser gave out');

service.close();
console.log(failed ? `${failed} failed` : 'all good');
process.exit(failed ? 1 : 0);
