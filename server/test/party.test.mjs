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

async function visitor(name, { circle = code, seed = crypto.getRandomValues(new Uint8Array(32)), fire = true, key } = {}) {
  const pub = b64u(await getPublicKeyAsync(seed)), ws = new WebSocket(`${BASE}/room/chat?circle=${circle}`, { headers: { Origin: ORIGIN } }), got = [];
  const v = { pub, seed, got, closed: 0, send: (m) => ws.send(JSON.stringify(m)), close: () => ws.close(), last: (t) => got.filter((m) => m.t === t).at(-1), all: (t) => got.filter((m) => m.t === t) };
  ws.onclose = (e) => { v.closed = e.code; };
  await new Promise((res) => {
    ws.onmessage = async (e) => {
      const m = JSON.parse(e.data); got.push(m);
      if (m.t === 'challenge') v.send({ t: 'hello', pub, sig: b64u(await signAsync(new TextEncoder().encode(`garden-together/v1|${m.room}|${m.n}`), seed)), card: { id: name + '-ID', name }, ...(fire ? { fire, key } : {}) });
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

// ---- what is said, and how it goes ----------------------------------------------------------------------------------------------
const own = code + '-c', ivy = await visitor('Ivy', { circle: own }); ivy.send({ t: 'group', name: 'Ivy’s fire' }); await wait();
const jo = await visitor('Jo', { circle: own }), reader = await visitor('Kit', { circle: own, fire: false });
const k1 = ivy.last('welcome').key, say = (v, id, text, ago = 0) => v.send({ t: 'say', id, text, ago });
await check(/^[\w-]{43}$/.test(k1) && jo.last('welcome').key === k1 && !('key' in reader.last('welcome')), 'everyone at the fire holds its key, and nobody else does');
say(ivy, 'spoken00', 'Before the voice'); ivy.send({ t: 'v', on: true, mic: true }); await wait(); say(ivy, 'spoken01', 'I said no'); await wait();
ivy.send({ t: 'v', on: true, mic: true, pen: true }); await wait(); say(ivy, 'spoken02', 'The lake is still tonight', 4000);
await check(() => jo.last('say')?.id === 'spoken02', 'what someone says reaches the others in words');
await check(jo.all('say').length === 1 && jo.all('v').some((m) => m.v.pen), 'only while they agree to it, and everyone sees whether they do');
await check(Math.abs(Date.now() - 4000 - jo.last('say').at) < 3000 && !reader.last('say'), 'with when it was said, and not to someone reading the group’s chat');
ivy.send({ t: 'unsay', id: 'spoken02' }); await check(() => jo.last('unsay')?.id === 'spoken02' && jo.last('unsay').pub === ivy.pub, 'and can be taken back');
ivy.send({ t: 'n', do: 'add', id: 'linekept', text: 'Bring the kettle' }); ivy.send({ t: 'c', id: 'saidhere', text: 'Written at the fire' });
await check(() => jo.last('n') && reader.last('c')?.id === 'saidhere', 'a message at the fire is seen in the group’s chat as it is written');
reader.send({ t: 'n', do: 'add', id: 'linenope', text: 'From outside' }); await wait();
const late = await visitor('Lee', { circle: own, fire: false }), at = await visitor('Lou', { circle: own });
await check(!late.last('welcome').recent.length && !late.last('welcome').notes && at.last('welcome').recent[0]?.id === 'saidhere' && at.last('welcome').notes.length === 1, 'it waits only for people at the fire, and so do the notes');
// a line drops and comes back
jo.close(); await wait(300); say(ivy, 'spoken03', 'While you were gone');
const jo2 = await visitor('Jo', { circle: own, seed: jo.seed, key: k1 });
await check(jo2.last('welcome').back === true && at.last('welcome').back === false, 'someone who was here is known by the key');
at.send({ t: 'missed', ago: 60e3 }); jo2.send({ t: 'missed', ago: 60e3 });
await check(() => ivy.all('missed').length === 1 && ivy.last('missed').s === jo2.you, 'and may ask for what they missed, which a newcomer may not');
ivy.send({ t: 'fill', to: jo2.you, lines: [{ id: 'spoken03', text: 'While you were gone', ago: 500, by: 'Someone else' }] }); ivy.send({ t: 'fill', to: at.you, lines: [{ id: 'spoken03', text: 'x', ago: 1 }] });
await check(() => jo2.last('fill')?.lines[0].text === 'While you were gone' && jo2.last('fill').pub === ivy.pub, 'each of the others hands them their own words');
await check(!at.last('fill'), 'and nobody who didn’t ask');
// everyone's line drops, and one comes back with the key; then one without it
for (const x of [ivy, jo2, at, reader, late]) x.close(); await wait(500);
const again = await visitor('Jo', { circle: own, seed: jo.seed, key: k1 });
await check(again.last('welcome').notes[0]?.text === 'Bring the kettle' && again.last('welcome').recent[0]?.id === 'saidhere', 'everyone gone for a moment: the key opens the page again');
again.close(); await wait(400);
const other = await visitor('Moss', { circle: own, key: 'A'.repeat(43) });
await check(!other.last('welcome').notes.length && !other.last('welcome').recent.length && other.last('welcome').key !== k1, 'without the key nobody can open it, and a new fire is lit');
other.close(); await wait(400);
if (!process.env.GARDEN_ROOMS) { // (a real fire waits ten minutes)
  const p = await visitor('Pim', { circle: own }); p.send({ t: 'n', do: 'add', id: 'linegone', text: 'Soon gone' }); await wait(300); const k = p.last('welcome').key; p.close(); await wait(3500);
  const q = await visitor('Pim', { circle: own, seed: p.seed, key: k });
  await check(!q.last('welcome').notes.length && q.last('welcome').key !== k, 'after a while the page is erased, for its own people too'); q.close(); await wait(300);
}
// the maker ends it for everyone
const ivy2 = await visitor('Ivy', { circle: own, seed: ivy.seed }), ned = await visitor('Ned', { circle: own });
ned.send({ t: 'end', now: true }); await wait(); await check(!ivy2.closed && !ivy2.last('over'), 'only its maker can end a party');
ivy2.send({ t: 'n', do: 'add', id: 'lastline', text: 'Good night' }); await wait(); ivy2.send({ t: 'end' });
await check(() => ned.last('closing') && ivy2.last('closing'), 'its end is told first, for the last words');
ivy2.send({ t: 'end', now: true }); await check(() => ned.last('over') && ned.closed && ivy2.closed, 'then it is over for everyone'); await wait(300);
const ghost = await visitor('Ned', { circle: own, seed: ned.seed, key: ned.last('welcome').key });
await check(!ghost.last('welcome').notes.length && !ghost.last('welcome').back && ghost.last('welcome').group?.name === 'Ivy’s fire', 'and its page is gone at once, while the group keeps its name'); ghost.close();
// cameras and a shared screen: a few cameras, one screen, only at a group's fire
const lit = code + '-cams', ring = []; for (let i = 0; i < 7; i++) ring.push(await visitor('Cam' + i, { circle: lit }));
ring[0].send({ t: 'v', on: false, cam: true }); await wait();
await check(() => ring[0].last('v') && !ring[0].last('v').v.cam, 'no camera without being in the voice');
for (const x of ring.slice(0, 6)) { x.send({ t: 'v', on: true, mic: false, cam: true }); await wait(60); }
await check(() => ring.slice(0, 6).every((x) => ring[6].all('v').filter((m) => m.s === x.you).at(-1)?.v.cam === true), 'everyone hears whose camera is on');
ring[6].send({ t: 'v', on: true, mic: true, cam: true, screen: true }); await wait();
await check(() => ring[6].last('nocam')?.max === 6 && ring[6].last('v').v.on && !ring[6].last('v').v.cam && ring[6].last('v').v.screen, 'a seventh camera waits, and they are still in the voice');
ring[0].send({ t: 'v', on: true, mic: false, cam: true, screen: true }); await wait();
await check(() => ring[0].last('nocam')?.what === 'screen' && ring[0].last('v').v.cam && !ring[0].last('v').v.screen, 'one shared screen at a time');
ring[1].send({ t: 'v', on: true, mic: false }); await wait(); ring[6].send({ t: 'v', on: true, mic: true, cam: true, screen: true }); await wait();
await check(() => ring[6].last('v').v.cam === true, 'when one goes off, another can come on');
for (const x of ring) x.close();
const plain = await visitor('Pia', { circle: 'open', fire: false }); plain.send({ t: 'v', on: true, mic: true, cam: true, screen: true }); await wait();
await check(() => plain.last('v')?.v.on && !plain.last('v').v.cam && !plain.last('v').v.screen, 'the open Campfire Circle has voice, not cameras'); plain.close();
console.log(failed ? `${failed} failed` : 'all well'); process.exit(failed ? 1 : 0);
