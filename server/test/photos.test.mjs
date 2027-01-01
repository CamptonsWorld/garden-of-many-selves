// Photos, long messages and taking a message back, with pretend visitors (see rooms.test.mjs for how to run it).
import { createHash } from 'node:crypto';
import { getPublicKeyAsync, signAsync } from '../../vendor/noble-ed25519.js';
const BASE = process.env.GARDEN_ROOMS || 'ws://127.0.0.1:8787', ORIGIN = process.env.GARDEN_ORIGIN || 'http://localhost:8000';
const b64u = (b) => Buffer.from(b).toString('base64url'), wait = (ms) => new Promise((r) => setTimeout(r, ms)), tag = Math.random().toString(36).slice(2, 7);
let failed = 0;
const soon = async (look) => { let v = await look(); for (let i = 0; !v && i < 60; i++) { await wait(50); v = await look(); } return v; };
const check = async (ok, what) => { if (typeof ok === 'function') ok = await soon(ok); console.log(ok ? 'ok  ' : 'FAIL', what); if (!ok) failed++; };
const person = async (name) => { const seed = crypto.getRandomValues(new Uint8Array(32)); return { name, seed, pub: b64u(await getPublicKeyAsync(seed)) }; };
async function visit(p, place, circle = '', more = {}) {
  const ws = new WebSocket(`${BASE}/room/${place}${circle ? '?circle=' + circle : ''}`, { headers: { Origin: ORIGIN } }), got = [];
  const v = { ...p, ws, send: (m) => ws.send(JSON.stringify(m)), last: (t) => got.filter((m) => m.t === t).at(-1), all: (t) => got.filter((m) => m.t === t) };
  await new Promise((res) => {
    ws.onmessage = async (e) => {
      const m = JSON.parse(e.data); got.push(m);
      if (m.t === 'challenge') v.send({ ...more, t: 'hello', pub: p.pub, sig: b64u(await signAsync(new TextEncoder().encode(`garden-together/v1|${m.room}|${m.n}`), p.seed)), card: { id: p.name + '-ID', name: p.name } });
      if (m.t === 'welcome' || m.t === 'err') res();
    };
    setTimeout(res, 4000);
  });
  return v;
}
const jpeg = (n = 3000) => 'data:image/jpeg;base64,/9j/' + 'A'.repeat(n);
const photo = (data = jpeg()) => ({ w: 1200, h: 900, data });
const circle = (process.env.GARDEN_CIRCLE || 'test') + '-photos-' + tag;
const see = async (v, id) => { const n = v.all('photo').length; v.send({ t: 'see', id }); await soon(() => v.all('photo').length > n); return v.last('photo')?.data; };

const ana = await visit(await person('Ana'), 'chat', circle), ben = await visit(await person('Ben'), 'chat', circle);
await check(ana.last('welcome').chat?.words === 1000 && ana.last('welcome').chat.photos, 'the room says what it takes');
ana.send({ t: 'c', id: 'long0001', text: 'a'.repeat(1500) + 'b' });
await check(() => ben.last('c')?.text === 'a'.repeat(1000), 'a message may be a thousand characters');
ana.send({ t: 'c', id: 'long0002', text: '  one \r\n\r\n\r\n\r\ntwo\u202e  three ' });
await check(() => ben.last('c')?.text === 'one\n\ntwo three', 'with lines of its own, and no hidden characters');

ana.send({ t: 'c', id: 'pic00001', photo: photo(jpeg(250000)) });
await check(() => ben.last('c')?.id === 'pic00001' && ben.last('c').photo?.w === 1200 && !('data' in ben.last('c').photo) && ben.last('c').text === 'A photo', 'a photo is told of, not sent to everyone');
await check((await see(ben, 'pic00001')) === jpeg(250000), 'and given to whoever asks to see it');
for (const [id, p, what] of [['pic00002', photo('data:image/svg+xml;base64,PHN2Zz4='), 'not a jpeg'], ['pic00003', photo(jpeg(310000)), 'too large'], ['pic00001', photo(), 'under a name already used'], ['pic00004', { data: jpeg() }, 'with no size']]) {
  ben.send({ t: 'c', id, photo: p });
  await check(() => ben.last('nophoto')?.id === id, `a photo is refused: ${what}`);
}
const cal = await visit(await person('Cal'), 'chat', circle);
await check(cal.last('welcome').recent.find((m) => m.id === 'pic00001')?.photo?.h === 900 && (await see(cal, 'pic00001')).length > 1000, 'someone arriving later can see it too');
ben.send({ t: 'x', id: 'pic00001' }); await wait(200);
await check(!cal.last('x') && (await see(cal, 'pic00001')).length > 1000, 'nobody else can take it back');
ana.send({ t: 'x', id: 'pic00001' });
await check(() => cal.last('x')?.id === 'pic00001', 'its sender can, for everyone');
await check((await see(cal, 'pic00001')) === '', 'and then it is gone');
ana.send({ t: 'c', id: 'pic00005', text: 'look', photo: { ...photo(), words: true } }); await soon(() => cal.last('c')?.id === 'pic00005');
cal.send({ t: 'report', pub: ben.pub, why: 'unsafe', id: 'pic00005' }); await wait(200);
await check(!cal.last('down'), 'a report that names someone else leaves it');
cal.send({ t: 'report', pub: ana.pub, why: 'unsafe', id: 'pic00005' });
await check(() => ben.last('down')?.id === 'pic00005', 'one report takes a photo down for everyone');
await check((await see(ben, 'pic00005')) === '', 'and it is no longer there to see');
const dee = await visit(await person('Dee'), 'chat', circle);
await check(dee.last('welcome').recent.find((m) => m.id === 'pic00005')?.photo?.down === true, 'the words stay, and say the photo was taken down');

// a private chat: the photo is sealed by the browsers, and only the two may ask
const pair = 'p' + createHash('sha256').update([ana.pub, ben.pub].sort().join('|')).digest('hex').slice(0, 32);
const a1 = await visit(ana, 'dm', pair, { with: ben.pub }), b1 = await visit(ben, 'dm', pair, { with: ana.pub }), box = 'q'.repeat(300000);
a1.send({ t: 'c', id: 'dmpic001', box: 'w'.repeat(5000), photo: photo(box) });
await check(() => b1.last('c')?.id === 'dmpic001' && b1.last('c').photo?.w === 1200, 'a friend hears of a sealed photo, with long sealed words');
await check((await see(b1, 'dmpic001')) === box, 'and gets the sealed box');
a1.send({ t: 'c', id: 'dmpic002', box: 'w'.repeat(50), photo: photo() });
await check(() => a1.last('nophoto')?.id === 'dmpic002', 'a photo that isn’t sealed is refused there');

if (!process.env.GARDEN_CIRCLE) { // (the main chat itself: on the test server only)
  const m1 = await visit(await person('Mo'), 'chat'), m2 = await visit(await person('Ned'), 'chat');
  if (!m1.last('welcome').chat.photos) {
    m1.send({ t: 'c', id: `main${tag}x`, text: 'hello', photo: photo() });
    await check(() => m1.last('nophoto')?.why === 'here', 'the main chat takes no photos while OPEN_PHOTOS is off');
    await check(!m2.last('c'), 'and nobody there hears of one');
  } else {
  for (let i = 0; i < 4; i++) m1.send({ t: 'c', id: `main${tag}${i}`.slice(0, 12), photo: photo() });
  await wait(300);
  for (let i = 4; i < 8; i++) m2.send({ t: 'c', id: `main${tag}${i}`.slice(0, 12), photo: photo() });
  await check(() => m2.last('nophoto')?.why === 'many', 'in the main chat a few photos an hour are enough, and a new name doesn’t begin the count again');
  for (const v of [m1, m2]) for (let i = 0; i < 8; i++) v.send({ t: 'x', id: `main${tag}${i}`.slice(0, 12) });
  await wait(300);
  }
  m1.ws.close(); m2.ws.close();
}
for (const v of [ana, ben, cal, dee, a1, b1]) v.ws.close();
console.log(failed ? `${failed} failed` : 'all passed');
process.exit(failed ? 1 : 0);
