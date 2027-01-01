// The Night of Lanterns: one lantern each, one count for everyone, and nothing that says whose. Run `npm run dev` first.
// After a deploy this also runs against the live server, where it uses the rehearsal sky only.
import { getPublicKeyAsync, signAsync } from '../../vendor/noble-ed25519.js';

const BASE = process.env.GARDEN_ROOMS || 'ws://127.0.0.1:8787', ORIGIN = process.env.GARDEN_ORIGIN || 'http://localhost:8000';
const HTTP = BASE.replace(/^ws/, 'http'), LOCAL = /^wss?:\/\/(127\.0\.0\.1|localhost)(:|$)/.test(BASE);
const b64u = (b) => Buffer.from(b).toString('base64url'), enc = new TextEncoder();
let failed = 0;
const check = (ok, what) => { console.log(ok ? 'ok  ' : 'FAIL', what); if (!ok) failed++; };
async function person() { const seed = crypto.getRandomValues(new Uint8Array(32)); return { seed, pub: b64u(await getPublicKeyAsync(seed)) }; }
async function release(who, data, { t = Date.now(), bad = false, origin = ORIGIN } = {}) {
  const body = JSON.stringify(data), sig = await signAsync(enc.encode(`garden-door/v1|/lanterns|${t}|${body}`), who.seed);
  if (bad) sig[3] ^= 1;
  const res = await fetch(`${HTTP}/lanterns`, { method: 'POST', headers: { Origin: origin, 'content-type': 'text/plain' }, body: JSON.stringify({ pub: who.pub, t, sig: b64u(sig), data: body }) });
  return { status: res.status, body: await res.json().catch(() => null) };
}
const look = async (night, since = 0, origin = ORIGIN) => { const res = await fetch(`${HTTP}/lanterns?night=${night}&since=${since}`, { headers: { Origin: origin } }); return { status: res.status, body: await res.json().catch(() => null) }; };

const ana = await person(), ben = await person();
const before = await look('rehearsal');
check(before.status === 200 && Number.isInteger(before.body.count) && Array.isArray(before.body.up), 'anyone may look at the rehearsal sky');
const one = await release(ana, { night: 'rehearsal', c: 2, words: 'for my grandmother' });
if (one.body?.error === 'many' && !LOCAL) console.log('ok   this connection has let many go already, so the rest is skipped');
else {
  check(one.status === 200 && one.body.n > 0, 'a lantern goes up');
  const after = await look('rehearsal', one.body.n - 1);
  check(after.body.up.some(([n, , c]) => n === one.body.n && c === 2), 'and everyone who looks sees it, in its colour');
  check(after.body.count >= 1, 'and it is counted');
  const said = JSON.stringify((await look('rehearsal')).body);
  check(!said.includes(ana.pub) && !said.includes('grandmother'), 'the sky never says whose it is, or what was written');
  check((await release(ana, { night: 'rehearsal', c: 1 })).body.error === 'wait', 'the same person waits a minute before another rehearsal lantern');
  check((await look('rehearsal', one.body.n + 100000)).body.up.length === 0, 'asking for what came after the last one brings nothing');
}
check((await release(ben, { night: 'rehearsal', c: 0 }, { bad: true })).status === 401, 'a wrong signature is refused');
check((await release(ben, { night: 'rehearsal', c: 0 }, { t: Date.now() - 600e3 })).status === 401, 'an old signature is refused');
check((await release(ben, { night: 'rehearsal', c: 6 })).status === 400 && (await release(ben, { night: 'rehearsal', c: 'red' })).status === 400, 'only the six colours');
check((await release(ben, { night: '1999-01-01', c: 0 })).status === 404 && (await look('constructor')).status === 404, 'only nights there are');
check((await look('rehearsal', 0, 'https://elsewhere.example')).status === 403 && (await release(ben, { night: 'rehearsal', c: 0 }, { origin: 'https://elsewhere.example' })).status === 403, 'only from the Garden’s own pages');

if (LOCAL) {
  check((await release(ben, { night: 'test-soon', c: 0 })).body.error === 'early', 'before the night opens, lanterns wait');
  check((await release(ben, { night: 'test-over', c: 0 })).body.error === 'over', 'after it closes, no more go up');
  const start = (await look('test-open')).body.count;
  const both = await Promise.all([release(ben, { night: 'test-open', c: 3 }), release(ben, { night: 'test-open', c: 4 })]);
  check(both.filter((r) => r.body.ok).length === 1 && both.some((r) => r.body.error === 'already'), 'one lantern each a night, even when two are sent at once');
  check((await look('test-open')).body.count === start + 1, 'and the count goes up by one');
  const crowd = await Promise.all(Array.from({ length: 45 }, async () => release(await person(), { night: 'test-open', c: 5 })));
  const up = crowd.filter((r) => r.body.ok).length;
  check(up >= 1 && up <= 40 && crowd.some((r) => r.body.error === 'many'), `one connection can't fill the sky with made-up people (${up} of 45 went up)`);
}
console.log(failed ? `${failed} failed` : 'all well');
process.exit(failed ? 1 : 0);
