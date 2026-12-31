// Friends: the directory of friend links (/u/<name>), doors (friend requests and notes), private chats for two keys, and
// reports in open chat rooms. Run `npm run dev` first (or set GARDEN_ROOMS, GARDEN_ORIGIN and GARDEN_CIRCLE as for
// rooms.test.mjs).
import { getPublicKeyAsync, signAsync } from '../../vendor/noble-ed25519.js';
import { createHash } from 'node:crypto';
import { createServer } from 'node:http';

const BASE = process.env.GARDEN_ROOMS || 'ws://127.0.0.1:8787', ORIGIN = process.env.GARDEN_ORIGIN || 'http://localhost:8000';
const HTTP = BASE.replace(/^ws/, 'http'), tag = Math.random().toString(36).slice(2, 7);
const b64u = (b) => Buffer.from(b).toString('base64url');
const enc = new TextEncoder();
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
let failed = 0;
// (what is hoped for may come late from a slow machine, which saves before it speaks: keep looking for up to three seconds)
const soon = async (look) => { let v = await look(); for (let i = 0; !v && i < 60; i++) { await wait(50); v = await look(); } return v; };
const check = async (ok, what) => { if (typeof ok === 'function') ok = await soon(ok); console.log(ok ? 'ok  ' : 'FAIL', what); if (!ok) failed++; };
const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

async function person(name) { const seed = crypto.getRandomValues(new Uint8Array(32)); return { name, seed, pub: b64u(await getPublicKeyAsync(seed)), card: { id: name + '-Fern-0001', name, color: '#5fbfae', about: 'Here to test' } }; }
/** A signed POST, as a page sends it (text, so no preflight). */
async function post(who, path, data, { t = Date.now(), badSig = false } = {}) {
  const body = JSON.stringify(data);
  const sig = await signAsync(enc.encode(`garden-door/v1|${path}|${t}|${body}`), who.seed);
  if (badSig) sig[3] ^= 1;
  const res = await fetch(HTTP + path, { method: 'POST', headers: { Origin: ORIGIN, 'content-type': 'text/plain' }, body: JSON.stringify({ pub: who.pub, t, sig: b64u(sig), data: body }) });
  return { status: res.status, body: await res.json().catch(() => null) };
}
const get = async (path) => { const res = await fetch(HTTP + path, { headers: { Origin: ORIGIN } }); return { status: res.status, body: await res.json().catch(() => null) }; };
const pairCode = (a, b) => 'p' + createHash('sha256').update([a, b].sort().join('|')).digest('hex').slice(0, 32);
// (on the test server, a pretend push service counts the Garden Bells that reach each browser; bell.test.mjs checks what's in them)
const LOCAL = /^wss?:\/\/(127\.0\.0\.1|localhost)(:|$)/.test(BASE), rang = new Map();
const pushes = LOCAL ? createServer((req, res) => { req.resume(); req.on('end', () => { rang.set(req.url, (rang.get(req.url) || 0) + 1); res.writeHead(201).end(); }); }).listen(8799, '127.0.0.1') : null;
async function bellFor(who, rooms) {
  const pair = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
  const path = `/${who.name}-${tag}`, endpoint = `http://127.0.0.1:8799${path}`;
  const sub = { endpoint, keys: { p256dh: b64u(new Uint8Array(await crypto.subtle.exportKey('raw', pair.publicKey))), auth: b64u(crypto.getRandomValues(new Uint8Array(16))) } };
  const sig = b64u(await signAsync(enc.encode(`garden-bell/v1|${createHash('sha256').update(endpoint).digest('hex').slice(0, 32)}`), who.seed));
  const res = await fetch(`${HTTP}/bell/set`, { method: 'POST', headers: { 'content-type': 'application/json', Origin: ORIGIN }, body: JSON.stringify({ sub, rooms, pub: who.pub, sig }) });
  return { path, ok: (await res.json().catch(() => ({}))).rooms?.includes('dm') };
}

async function visit(who, room, circle, extra = {}) {
  const ws = new WebSocket(`${BASE}/room/${room}?circle=${circle}`, { headers: { Origin: ORIGIN } });
  const got = [];
  const v = { ...who, ws, got, closed: null, you: null, send: (m) => ws.send(JSON.stringify(m)), last: (t) => [...got].reverse().find((m) => m.t === t), all: (t) => got.filter((m) => m.t === t) };
  ws.onclose = (e) => { v.closed = e.code; };
  await new Promise((res) => {
    ws.onmessage = async (e) => {
      const m = JSON.parse(e.data); got.push(m);
      if (m.t === 'challenge') v.send({ t: 'hello', pub: who.pub, sig: b64u(await signAsync(enc.encode(`garden-together/v1|${m.room}|${m.n}`), who.seed)), card: who.card, ...extra });
      if (m.t === 'welcome') { v.you = m.you; res(); }
      if (m.t === 'err') res();
    };
    ws.onerror = () => res();
    setTimeout(res, 3000);
  });
  await wait(100);
  return v;
}

const health = await get('/health');
await check(health.body?.ok, 'the server answers');
const ana = await person('Ana'), ben = await person('Ben'), eve = await person('Eve');

// ---- friend links: /u/<name> ----
const name = `ana-${tag}`, other = `ana-new-${tag}`;
let r = await post(ana, `/u/${name}`, { card: { ...ana.card, secret: 'journal' }, pic: PNG });
await check(r.status === 200 && r.body.handle === name, 'someone puts their card under a short name');
r = await get(`/u/${name}`);
await check(r.status === 200 && r.body.pub === ana.pub && r.body.card.name === 'Ana' && r.body.pic === PNG && !('secret' in r.body.card), 'anyone with the link sees their card and picture, and only the card fields allowed');
r = await post(ben, `/u/${name}`, { card: ben.card });
await check(r.status === 409, 'a name already taken stays theirs');
r = await post(ben, `/u/admin`, { card: ben.card });
await check(r.status === 409, 'a few names are kept for the Garden');
r = await post(ben, `/u/ben-${tag}`, { card: ben.card }, { badSig: true });
await check(r.status === 401, 'a wrong signature is turned away');
r = await post(ben, `/u/ben-${tag}`, { card: ben.card }, { t: Date.now() - 600e3 });
await check(r.status === 401, 'and so is an old one');
r = await post(ana, `/u/${other}`, { card: ana.card });
await check(r.status === 200 && (await get(`/u/${name}`)).status === 404 && (await get(`/u/${other}`)).body?.pub === ana.pub, 'changing names lets the old one go');
await post(ben, `/u/ben-${tag}`, { card: ben.card });

// ---- doors: friend requests ----
r = await post(ben, `/door/${ana.pub}`, { kind: 'friend', handle: `ben-${tag}`, card: ben.card });
await check(r.status === 200, 'someone knocks on a door to ask to be friends');
r = await post(ana, `/door/${ana.pub}/read`, {});
const knock = r.body?.knocks?.find((k) => k.from === ben.pub);
await check(knock?.kind === 'friend' && knock.handle === `ben-${tag}` && knock.card.name === 'Ben', 'the door’s owner sees who knocked');
r = await post(ben, `/door/${ana.pub}/read`, {});
await check(r.status === 403, 'nobody else can read their door');
r = await post(ana, `/door/${ana.pub}`, { kind: 'friend', card: ana.card });
await check(r.status === 400, 'nobody knocks on their own door');
await post(ana, `/door/${ben.pub}`, { kind: 'yes', handle: other, card: ana.card });
await check((await post(ben, `/door/${ben.pub}/read`, {})).body?.knocks?.some((k) => k.from === ana.pub && k.kind === 'yes'), 'a yes goes back the same way');
await check((await post(ana, `/door/${ana.pub}/read`, {})).body?.friends?.includes(ben.pub) && (await post(ben, `/door/${ben.pub}/read`, {})).body?.friends?.includes(ana.pub), 'a yes to an ask makes them friends on both doors');
await post(eve, `/door/${ana.pub}`, { kind: 'yes', card: eve.card });
await check(!(await post(ana, `/door/${ana.pub}/read`, {})).body?.friends?.includes(eve.pub), 'a yes nobody asked for makes no one a friend');
await post(ana, `/door/${ana.pub}/clear`, { knocks: [`${ben.pub}|friend`, `${eve.pub}|yes`] });
await check(!(await post(ana, `/door/${ana.pub}/read`, {})).body?.knocks?.length, 'and a door is cleared once answered');

// ---- private chats: a room for exactly two keys ----
const code = pairCode(ana.pub, ben.pub);
const a1 = await visit(ana, 'dm', code, { with: ben.pub });
await check(!!a1.you && Array.isArray(a1.last('welcome').recent), 'a private chat opens for one of its two people');
const e1 = await visit(eve, 'dm', code, { with: ben.pub });
await check(!e1.you && e1.last('err')?.why === 'pair', 'and not for anyone else');
const box = b64u(crypto.getRandomValues(new Uint8Array(60)));
const benBell = LOCAL ? await bellFor(ben, ['dm']) : null;
a1.send({ t: 'c', id: 'dm0001aa', box });
a1.send({ t: 'c', id: 'dm0002aa', text: 'plain words' });
await wait(300);
r = await post(ben, `/door/${ben.pub}/read`, {});
const note = r.body?.dms?.find((d) => d.from === ana.pub);
await check(note?.n === 1 && note.card.name === 'Ana', 'a message while they’re away leaves a note on their door (and plain words aren’t taken)');
if (LOCAL) {
  await check(benBell.ok && rang.get(benBell.path) === 1, 'and rings their Garden Bell, when they asked to hear when a friend writes');
  const e2 = await visit(eve, 'dm', pairCode(eve.pub, ben.pub), { with: ben.pub });
  e2.send({ t: 'c', id: 'dm0004aa', box }); await wait(300);
  await check((await post(ben, `/door/${ben.pub}/read`, {})).body?.dms?.some((d) => d.from === eve.pub) && rang.get(benBell.path) === 1, 'someone who isn’t their friend leaves a note, but rings no bell');
  e2.ws.close();
  await post(ben, `/door/${ben.pub}/clear`, { dms: [eve.pub] });
}
const b1 = await visit(ben, 'dm', code, { with: ana.pub });
const kept = b1.last('welcome').recent || [];
await check(kept.length === 1 && kept[0].box === box && !('text' in kept[0]) && kept[0].pub === ana.pub, 'when they come, the sealed message is waiting for them');
b1.send({ t: 'c', id: 'dm0003aa', box }); await wait(200);
await check(() => a1.last('c')?.box === box && a1.last('c').id === 'dm0003aa', 'and they talk while both are there');
r = await post(ana, `/door/${ana.pub}/read`, {});
await check(!r.body?.dms?.some((d) => d.from === ben.pub), 'with no note when the other is already there');
await post(ben, `/door/${ben.pub}/clear`, { dms: [ana.pub] });
await check(!(await post(ben, `/door/${ben.pub}/read`, {})).body?.dms?.length, 'a note is cleared once read');

// ---- reports in an open chat room ----
const circle = (process.env.GARDEN_CIRCLE || 'test') + '-report-' + tag;
const zed = await visit(await person('Zed'), 'chat', circle);
zed.send({ t: 'c', id: 'zz0001aa', text: 'something unkind' }); await wait(150);
const r1 = await visit(await person('Rae'), 'chat', circle), r2 = await visit(await person('Sol'), 'chat', circle), r3 = await visit(await person('Tam'), 'chat', circle);
r1.send({ t: 'report', pub: zed.pub, why: 'unkind', id: 'zz0001aa' }); await wait(150);
await check(() => r1.last('reported')?.pub === zed.pub && !zed.last('hushed'), 'a report is taken, and one report alone changes nothing for them');
r1.send({ t: 'report', pub: zed.pub, why: 'unkind' }); r2.send({ t: 'report', pub: zed.pub, why: 'spam' }); await wait(150);
await check(() => !zed.last('hushed'), 'two people are not enough (and one person reporting twice counts once)');
r3.send({ t: 'report', pub: zed.pub, why: 'unsafe' }); await wait(300);
if (health.body?.hushFrom === 1) {
  await check(() => zed.last('hushed')?.until > Date.now() && r1.last('quiet')?.pub === zed.pub, 'three people: the room quiets them for a day, and everyone hears');
  zed.send({ t: 'c', text: 'still here' }); await wait(200);
  await check(() => r2.last('c')?.text !== 'still here', 'what they write isn’t passed on');
  const late = await visit(await person('Uma'), 'chat', circle);
  await check(!(late.last('welcome').recent || []).some((m) => m.pub === zed.pub), 'and what the room kept of theirs is gone');
  late.ws.close();
} else console.log('(live rooms count three different places, so quieting is checked on the test server)');
const z2 = await visit(zed, 'chat', circle + '-x');
z2.send({ t: 'report', pub: ana.pub, why: 'unkind' }); await wait(100);
await check(() => !z2.last('quiet'), 'reports only count in the room they were made in');

r = await post(eve, `/door/${ana.pub}/unfriend`, { pub: ben.pub });
await check(r.status === 403, 'only you can unfriend at your own door');
await post(ana, `/door/${ana.pub}/unfriend`, { pub: ben.pub });
await check(!(await post(ana, `/door/${ana.pub}/read`, {})).body?.friends?.includes(ben.pub) && !(await post(ben, `/door/${ben.pub}/read`, {})).body?.friends?.includes(ana.pub), 'removing a friend ends it on both doors');
await post(ana, `/u/${other}/drop`, {}); await post(ben, `/u/ben-${tag}/drop`, {});
await check((await get(`/u/${other}`)).status === 404, 'a name can be taken down');
await check((await post(ana, `/door/${ana.pub}/read`, {})).body?.handle === '', 'and their door forgets it too');
for (const v of [a1, b1, zed, r1, r2, r3, z2, e1]) v.ws.close();
await wait(200);
pushes?.close();
console.log(failed ? `${failed} failed` : 'all passed');
process.exit(failed ? 1 : 0);
