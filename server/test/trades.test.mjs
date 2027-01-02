// Trading: both say yes to the same table or nothing changes hands, whoever's line drops. Run `npm run dev` first.
import { getPublicKeyAsync, signAsync } from '../../vendor/noble-ed25519.js';

const BASE = process.env.GARDEN_ROOMS || 'ws://127.0.0.1:8787', ORIGIN = process.env.GARDEN_ORIGIN || 'http://localhost:8000';
const HTTP = BASE.replace(/^ws/, 'http'), b64u = (b) => Buffer.from(b).toString('base64url'), enc = new TextEncoder();
let failed = 0;
const check = (ok, what) => { console.log(ok ? 'ok  ' : 'FAIL', what); if (!ok) failed++; };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
async function person(name) { const seed = crypto.getRandomValues(new Uint8Array(32)); return { seed, name, pub: b64u(await getPublicKeyAsync(seed)), card: { id: `Fern-Heron-${name}`, name } }; }
async function post(who, path, data, { bad = false, origin = ORIGIN, t = Date.now() } = {}) {
  const body = JSON.stringify(data), sig = await signAsync(enc.encode(`garden-door/v1|${path}|${t}|${body}`), who.seed);
  if (bad) sig[3] ^= 1;
  const res = await fetch(HTTP + path, { method: 'POST', headers: { Origin: origin, 'content-type': 'text/plain' }, body: JSON.stringify({ pub: who.pub, t, sig: b64u(sig), data: body }) });
  return { status: res.status, body: await res.json().catch(() => null) };
}
const newId = () => crypto.randomUUID().replace(/-/g, '').slice(0, 20), at = (who, id, op, more = {}, o) => post(who, `/trade/${id}`, { op, ...more }, o);
const [ana, ben, cat] = await Promise.all(['Ana', 'Ben', 'Cat'].map(person));
const table = async (to = ben) => { const id = newId(); await at(ana, id, 'open', { card: ana.card, with: to?.pub || '' }); if (to) await at(to, id, 'sit', { card: to.card }); return id; };
const lay = async (id, a, b) => { await at(ana, id, 'offer', { things: a.things || [], coins: a.coins || 0 }); const r = await at(ben, id, 'offer', { things: b.things || [], coins: b.coins || 0 }); return r.body.rev; };

{ // who may sit
  const id = newId(), one = await at(ana, id, 'open', { card: ana.card });
  check(one.status === 200 && one.body.phase === 'open' && one.body.them === null, 'someone lays a table');
  check((await at(ben, id, 'open', { card: ben.card })).status === 409, 'nobody else can lay the same one');
  const peek = await at(ben, id, 'look');
  check(peek.body.phase === 'seat' && peek.body.from.card.name === 'Ana' && !('you' in peek.body), 'whoever has the link hears only who laid it');
  check((await at(ana, id, 'yes', { rev: 1 })).body.error === 'alone', 'no yes while the other seat is empty');
  check((await at(ben, id, 'sit', { card: ben.card })).body.them.card.name === 'Ana', 'and may take the other seat');
  check((await at(cat, id, 'look')).status === 403 && (await at(cat, id, 'sit', { card: cat.card })).status === 403, 'a third person may not look or sit');
  check((await at(cat, newId(), 'look')).status === 404, 'a table nobody laid is not there');
  const mine = newId(); await at(ana, mine, 'open', { card: ana.card, with: ben.pub });
  check((await at(cat, mine, 'sit', { card: cat.card })).status === 403, 'a table laid for one person is only for them');
  check((await at(ana, mine, 'look', {}, { bad: true })).status === 401 && (await at(ana, mine, 'look', {}, { t: Date.now() - 6e5 })).status === 401, 'a wrong or old signature is refused');
  check((await at(ana, mine, 'look', {}, { origin: 'https://elsewhere.example' })).status === 403, 'only from the Garden’s own pages');
  const door = await post(ben, `/door/${ben.pub}/read`, {});
  check(door.body.knocks.some((k) => k.kind === 'trade' && k.trade === mine && k.from === ana.pub && k.card.name === 'Ana'), 'the person it is for hears of it at their door');
  const no = await at(ben, mine, 'off'); check(no.body.phase === 'off' && (await at(ana, mine, 'look')).body.off === 'them', 'and may say not now');
}
{ // what may be offered
  const id = await table(), bad = async (things, coins = 0) => (await at(ana, id, 'offer', { things, coins })).status === 400;
  check((await Promise.all([bad(['<b>']), bad(['den-a', 'den-a']), bad(Array.from({ length: 13 }, (_, i) => `den-x${i}`)), bad([], -1), bad([], 501), bad([], 1.5), bad('den-a'), bad([], '5')])).every(Boolean), 'only den things, twelve at most, and whole coins up to 500');
  check((await at(ana, id, 'yes', { rev: 1 })).status === 400, 'an empty table can’t be agreed to');
}
{ // both say yes
  const id = await table(), rev = await lay(id, { things: ['den-harp', 'den-pond'], coins: 5 }, { things: ['den-moon-lamp'] });
  check((await at(ana, id, 'yes', { rev })).body.error === 'wait', 'a yes waits a moment after a change');
  await wait(1600);
  check((await at(ana, id, 'yes', { rev: rev - 1 })).body.error === 'changed', 'a yes to how it was before is refused');
  const a = await at(ana, id, 'yes', { rev, card: ana.card });
  check(a.body.you.yes && a.body.phase === 'open', 'one yes changes nothing');
  const c = await at(ben, id, 'offer', { things: [], coins: 0 });
  check(!c.body.them.yes && c.body.rev > rev, 'when one changes what they give, the other’s yes is taken back');
  check((await at(ana, id, 'yes', { rev })).status === 409, 'and the old yes can’t be used again');
  const r2 = (await at(ben, id, 'offer', { things: ['den-moon-lamp'], coins: 0 })).body.rev; await wait(1600);
  const both = await Promise.all([at(ana, id, 'yes', { rev: r2 }), at(ben, id, 'yes', { rev: r2 })]);
  check(both.filter((x) => x.body.phase === 'done').length >= 1, 'two yeses at once make one trade');
  const [A, B] = [(await at(ana, id, 'look')).body, (await at(ben, id, 'look')).body];
  check(A.phase === 'done' && B.phase === 'done' && JSON.stringify([A.you.offer, A.them.offer]) === JSON.stringify([B.them.offer, B.you.offer]), 'and both hear the same of it, as often as they ask');
  check((await at(ana, id, 'off')).body.phase === 'done' && (await at(ana, id, 'no')).body.phase === 'done' && (await at(ben, id, 'offer', { things: [], coins: 1 })).status === 409, 'nothing undoes or changes a trade that is made');
  check((await at(ana, id, 'got')).body.you.got === true && (await at(ben, id, 'look')).body.phase === 'done', 'one writing it down leaves it there for the other');
}
{ // away, and back
  const id = await table(), rev = await lay(id, { coins: 20 }, {}); await wait(1600);
  await at(ben, id, 'yes', { rev, card: ben.card });
  check((await at(ana, id, 'off')).body.phase === 'off' && (await at(ben, id, 'look')).body.off === 'them' && (await at(ben, id, 'yes', { rev })).status === 409, 'a table put away stays away, whoever had said yes');
}
{ // the line
  const id = await table(), a = (await at(ana, id, 'look')).body, b = (await at(ben, id, 'look')).body, heard = [];
  const line = (k) => new Promise((res) => { const ws = new WebSocket(`${BASE}/trade/${id}/live?k=${k}`, { headers: { Origin: ORIGIN } }); ws.onopen = () => res(ws); ws.onerror = () => res(null); });
  const one = await line(a.k); one.onmessage = (e) => heard.push(JSON.parse(e.data).t);
  check(a.k !== b.k && !(await line('0'.repeat(32))), 'the line opens only with one’s own ticket');
  const two = await line(b.k); await wait(200);
  check((await at(ana, id, 'look')).body.them.here === true, 'each hears that the other is here');
  const n = heard.length; await at(ben, id, 'offer', { things: [], coins: 3 }); await wait(200);
  check(heard.length > n, 'and that something changed'); two.close(); await wait(300);
  check((await at(ana, id, 'look')).body.them.here === false, 'and that they went'); one.close();
}
console.log(failed ? `${failed} failed` : 'all well');
process.exit(failed ? 1 : 0);
