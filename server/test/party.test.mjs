// Groups at the fire (gather.html): voice introductions, shared notes, the Board. Run as the other tests are.
import { getPublicKeyAsync, signAsync } from '../../vendor/noble-ed25519.js';
const BASE = process.env.GARDEN_ROOMS || 'ws://127.0.0.1:8787', ORIGIN = process.env.GARDEN_ORIGIN || 'http://localhost:8000';
const b64u = (b) => Buffer.from(b).toString('base64url'), wait = (ms = 200) => new Promise((r) => setTimeout(r, ms));
const code = 'party-test-' + Math.random().toString(36).slice(2, 10);
let failed = 0;
// (what is hoped for may come late from a slow machine, which saves before it speaks: keep looking for up to three seconds)
const soon = async (look) => { let v = await look(); for (let i = 0; !v && i < 60; i++) { await wait(50); v = await look(); } return v; };
const check = async (ok, what) => { if (typeof ok === 'function') ok = await soon(ok); console.log(ok ? 'ok  ' : 'FAIL', what); if (!ok) failed++; };
const board = () => fetch(BASE.replace(/^ws/, 'http') + '/party', { headers: { Origin: ORIGIN } }).then((r) => r.json());
const mine = async () => (await board()).groups.find((g) => g.code === code);

async function visitor(name, { circle = code, seed = crypto.getRandomValues(new Uint8Array(32)) } = {}) {
  const pub = b64u(await getPublicKeyAsync(seed)), ws = new WebSocket(`${BASE}/room/chat?circle=${circle}`, { headers: { Origin: ORIGIN } }), got = [];
  const v = { pub, seed, got, closed: 0, send: (m) => ws.send(JSON.stringify(m)), close: () => ws.close(), last: (t) => got.filter((m) => m.t === t).at(-1), all: (t) => got.filter((m) => m.t === t) };
  ws.onclose = (e) => { v.closed = e.code; };
  await new Promise((res) => {
    ws.onmessage = async (e) => {
      const m = JSON.parse(e.data); got.push(m);
      if (m.t === 'challenge') v.send({ t: 'hello', pub, sig: b64u(await signAsync(new TextEncoder().encode(`garden-together/v1|${m.room}|${m.n}`), seed)), card: { id: name + '-ID', name } });
      if (m.t === 'welcome') { v.you = m.you; res(); }
      if (m.t === 'err') res();
    };
    setTimeout(res, 4000);
  });
  return v;
}

const ana = await visitor('Ana');
ana.send({ t: 'group', name: ' Moon  <b>circle ', about: 'New moon hopes', open: false }); await wait();
await check(() => ana.last('group')?.group.name === 'Moon bcircle' && ana.last('group').group.host === ana.pub, 'the first person in names the group');
await check(!(await mine()), 'a private group is not on the board');
ana.send({ t: 'group', name: 'Moon circle', about: 'New moon hopes', open: true }); await wait(300);
await check(async () => { const g = await mine(); return g?.n === 1 && g.name === 'Moon circle'; }, 'opened to everyone, it is on the board with how many are there');
const ben = await visitor('Ben'), cat = await visitor('Cat');
await check(ben.last('welcome').group?.name === 'Moon circle', 'someone arriving learns its name');
ben.send({ t: 'group', name: 'Ben’s now', open: true }); await wait();
await check(() => ana.last('group').group.name === 'Moon circle', 'only its maker can change it');

// voice
ana.send({ t: 'rtc', to: ben.you, d: { type: 'offer', sdp: 'v=0' } }); await wait();
await check(() => !ben.last('rtc'), 'nothing is passed on before both are in the voice');
ana.send({ t: 'v', on: true, mic: true }); ben.send({ t: 'v', on: true, mic: false }); await wait();
await check(() => ana.all('v').some((m) => m.s === ana.you && m.v.on) && cat.all('v').length === 2, 'everyone hears who is in the voice, themselves too');
ana.send({ t: 'rtc', to: ben.you, d: { type: 'offer', sdp: 'v=0', extra: 1 } }); await wait();
await check(() => ben.last('rtc')?.s === ana.you && ben.last('rtc').d.sdp === 'v=0' && !('extra' in ben.last('rtc').d) && !cat.last('rtc'), 'an introduction reaches only the one it is for');
ana.send({ t: 'rtc', to: ben.you, d: { type: 'offer', sdp: 'v=0' + 'x'.repeat(8000) } }); await wait();
await check(() => ben.last('rtc').d.sdp.length > 8000 && !ana.closed, 'a long introduction fits');
ana.send({ t: 'v', on: true, mic: true, talk: true }); ben.send({ t: 'v', on: true, mic: false, talk: true, hand: true }); await wait();
// (two people's words may arrive in either order, so each is looked for by who it is from)
const heard = (who) => cat.all('v').filter((m) => m.s === who.you).at(-1);
await check(() => cat.all('v').some((m) => m.s === ana.you && m.talk) && heard(ben)?.v.hand > 0 && !cat.all('v').some((m) => m.s === ben.you && m.talk), 'talking shows, muted people never show as talking, and a hand goes up');
const dee = await visitor('Dee');
await check(dee.last('welcome').peers.find((p) => p.s === ben.you)?.v.hand > 0, 'someone arriving sees who is in the voice and whose hand is up');
ana.send({ t: 'ice' }); await wait(400);
await check(() => ana.last('ice')?.servers?.[0]?.urls, 'the room says how browsers find each other');
await check((await mine()).voice === 2, 'the board says how many are talking');

// notes
ana.send({ t: 'n', do: 'add', id: 'line001', text: 'Bring lanterns', kind: 'todo' }); ben.send({ t: 'n', do: 'add', id: 'line002', text: 'Meet at dusk' }); await wait();
await check(() => cat.all('n').length === 2 && ana.all('n').length === 2, 'a line reaches everyone');
ben.send({ t: 'n', do: 'edit', id: 'line001', text: 'Mine now', done: true }); await wait();
await check(() => cat.last('n').line.done && cat.last('n').line.text === 'Bring lanterns', 'anyone can tick a line, and only its writer can change the words');
cat.send({ t: 'n', do: 'drop', id: 'line002' }); cat.send({ t: 'n', do: 'clear' }); await wait();
const eli = await visitor('Eli');
await check(eli.last('welcome').notes.length === 2, 'someone else can’t take lines away, and a latecomer gets the notes');
ben.send({ t: 'c', text: 'Notes from Moon circle', note: { title: 'Moon circle', text: 'To do\n- Bring lanterns\u202e' + ' .'.repeat(2500) } }); await wait();
await check(() => cat.last('c')?.note?.text.startsWith('To do\n- Bring lanterns') && !cat.last('c').note.text.includes('\u202e'), 'a page of notes goes to the group chat');
await check((await visitor('Fay')).last('welcome').recent.at(-1)?.note?.title === 'Moon circle', 'and waits there');
ana.send({ t: 'n', do: 'clear' }); ana.send({ t: 'timer', min: 5 }); await wait();
await check(() => cat.last('n').clear && cat.last('timer')?.timer.min === 5, 'the maker can start a fresh page, and a timer is shared');

// asked to leave
ana.send({ t: 'out', pub: cat.pub }); await wait(400);
await check(() => cat.last('err')?.why === 'out', 'the maker can ask someone to leave');
await check((await visitor('Cat', { seed: cat.seed })).last('err')?.why === 'out', 'and they stay out for the day');
ben.send({ t: 'out', pub: dee.pub }); await wait();
await check(() => !dee.closed, 'nobody else can');

// reports: three people rest someone here, their voice too, and their group leaves the board
if (!process.env.GARDEN_ROOMS) {
  for (const x of [ben, dee, eli]) x.send({ t: 'report', pub: ana.pub, why: 'unkind' });
  await wait(500);
  await check(async () => ben.all('v').some((m) => m.s === ana.you && !m.v.on) && !(await mine()), 'someone rested loses their voice here, and their group leaves the board');
}
// a circle already in use can't be taken over
const old = code + '-b', g = await visitor('Gil', { circle: old }), hal = await visitor('Hal', { circle: old });
hal.send({ t: 'group', name: 'Now public', open: true }); await wait();
await check(() => hal.last('group')?.group === null, 'a circle in use can’t be opened by someone in it');
const lone = await fetch(BASE.replace(/^ws/, 'http') + '/party', { headers: { Origin: 'https://example.com' } });
await check(lone.status === 403, 'another website may not read the board');
for (const x of [ana, ben, dee, eli, g, hal]) x.close();
console.log(failed ? `${failed} failed` : 'all well'); process.exit(failed ? 1 : 0);
