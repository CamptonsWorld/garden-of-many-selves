// Pretend visitors in a room: run `npm run dev` first (or set GARDEN_ROOMS to a deployed address, GARDEN_ORIGIN to a
// page address it allows, and GARDEN_CIRCLE to keep the pretend visitors in a private circle of their own).
import { getPublicKeyAsync, signAsync } from '../../vendor/noble-ed25519.js';
const BASE = process.env.GARDEN_ROOMS || 'ws://127.0.0.1:8787', ORIGIN = process.env.GARDEN_ORIGIN || 'http://localhost:8000';
const b64u = (b) => Buffer.from(b).toString('base64url');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
// (a Wardrobe figure as a card carries it: GardenProfile.figOf in ui/src/garden-profile.js)
const FIG = 'a1.slender.full.oval.long.starry.soft.smile.star.none.braid.star-crown.staff.none.oracle.cdbde6.c8962a.7a4f8f.6a4a8e.a07ac0.e8c35a.c3a3e8.e8c35a..1.';
let failed = 0;
// (what is hoped for may come late from a slow machine, which saves before it speaks: keep looking for up to three seconds)
const soon = async (look) => { let v = await look(); for (let i = 0; !v && i < 60; i++) { await wait(50); v = await look(); } return v; };
const check = async (ok, what) => { if (typeof ok === 'function') ok = await soon(ok); console.log(ok ? 'ok  ' : 'FAIL', what); if (!ok) failed++; };

async function visitor(name, { room = 'sun', circle = process.env.GARDEN_CIRCLE || '', badSig = false, blocks = [] } = {}) {
  const seed = crypto.getRandomValues(new Uint8Array(32)), pub = b64u(await getPublicKeyAsync(seed));
  const ws = new WebSocket(`${BASE}/room/${room}${circle ? '?circle=' + circle : ''}`, { headers: { Origin: ORIGIN } });
  const got = [];
  const v = { name, pub, ws, got, closed: null, you: null,
    send: (m) => ws.send(JSON.stringify(m)),
    last: (t) => [...got].reverse().find((m) => m.t === t),
    all: (t) => got.filter((m) => m.t === t) };
  ws.onclose = (e) => { v.closed = e.code; };
  await new Promise((res, rej) => {
    ws.onerror = () => rej(new Error('socket error'));
    ws.onmessage = async (e) => {
      const m = JSON.parse(e.data); got.push(m);
      if (m.t === 'challenge') {
        const sig = await signAsync(new TextEncoder().encode(`garden-together/v1|${m.room}|${m.n}`), seed);
        if (badSig) sig[0] ^= 1;
        v.send({ t: 'hello', pub, sig: b64u(sig), card: { id: name + '-ID', name, color: '#9CC79A', about: 'Here for the  sunrises', pic: 'fam-owl', familiar: { kind: 'fox', name: 'Ember', color: '#e0703a' }, look: { cloak: '#336655', bad: 'x' }, atlas: { sun: 'Leo' }, fig: FIG, secret: 'journal' }, at: { p: [1, 0, 2], r: 0.5, a: 'idle' }, blocks });
      }
      if (m.t === 'welcome') { v.you = m.you; res(); }
      if (m.t === 'full' || m.t === 'err') res();
    };
    setTimeout(res, 3000);
  });
  return v;
}

const health = await fetch(BASE.replace(/^ws/, 'http') + '/health').then((r) => r.json()).catch(() => null);
await check(health?.ok, 'the server answers');

const refused = await new Promise((res) => { const w = new WebSocket(`${BASE}/room/sun`, { headers: { Origin: 'https://example.com' } }); w.onopen = () => { w.close(); res(false); }; w.onerror = () => res(true); setTimeout(() => res(false), 3000); });
await check(refused, 'another website may not open a room');

const ana = await visitor('Ana'), ben = await visitor('Ben');
await check(!!ana.you && !!ben.you, 'two visitors are welcomed after signing the challenge');
await check(ben.last('welcome').peers.some((p) => p.card.name === 'Ana'), 'the second sees the first already there');
await wait(150);
const join = await soon(() => ana.last('join'));
await check(join?.card?.name === 'Ben' && !('secret' in join.card) && !('bad' in join.card.look), 'the first hears the second arrive, with only the card fields allowed');
await check(join?.card?.color === '#9cc79a' && join.card.about === 'Here for the sunrises' && join.card.pic === 'fam-owl', 'the card carries their colour, a line about them and which picture they wear');
await check(join?.card?.fig === FIG, 'and their own 3D figure, as one short string');
ben.send({ t: 'card', card: { id: 'Ben-ID', name: 'Ben', fig: 'a1.<b>hi</b>' } });
await wait(150);
await check(() => ana.last('card')?.card?.name === 'Ben' && !('fig' in ana.last('card').card), 'a figure that isn’t plain ids and colours is left out');

ana.send({ t: 'm', p: [3.2, 0.1, -1.4], r: 1.2, a: 'walk', v: 1.4 });
await wait(150);
const moved = await soon(() => ben.last('m'));
await check(moved?.s === ana.you && moved.p[0] === 3.2 && moved.a === 'walk', 'movement is passed on');
await check(!ana.last('m'), 'nobody hears their own movement back');

ben.send({ t: 'e', e: 'wave' }); ben.send({ t: 'e', e: 'explode' });
ben.send({ t: 'c', text: '  hello\u0000 there \u202e friend  ' });
await wait(150);
await check(() => ana.all('e').length === 1 && ana.last('e').e === 'wave', 'waves are passed on and unknown gestures are not');
await check(() => ana.last('c')?.text === 'hello there friend', 'messages are cleaned of control characters');

for (let i = 0; i < 12; i++) ben.send({ t: 'c', text: 'spam ' + i });
await wait(250);
await check(() => ana.all('c').length <= 8 && ben.last('slow'), 'a flood of messages is slowed');

const eve = await visitor('Eve', { badSig: true });
await check(eve.last('err')?.why === 'key' && !eve.you, 'a wrong signature is turned away');

// the flow
ana.send({ t: 'flow', do: 'start', flow: 'sun-salutation' });
await wait(200);
const f = await soon(() => ben.last('flow'));
await check(f?.state?.flow === 'sun-salutation' && f.state.lead === 'Ana', 'one person starts the Sun Salutation and everyone hears it');
ben.send({ t: 'flow', do: 'stop' }); await wait(150);
await check(() => ana.last('flow')?.state?.flow === 'sun-salutation', 'only the leader can stop it');
ana.send({ t: 'flow', do: 'pause' }); await wait(150);
await check(() => ben.last('flow')?.state?.paused > 0, 'the leader can pause it');
ana.send({ t: 'flow', do: 'resume' }); await wait(150);
await check(() => ben.last('flow')?.state?.paused === 0, 'and carry on');
const cal = await visitor('Cal');
await check(cal.last('welcome')?.flow?.flow === 'sun-salutation', 'someone arriving late joins the flow in time');
ana.ws.close(); await wait(400);
await check(() => ben.last('leave')?.s === ana.you, 'leaving is passed on');
await check(() => ben.last('flow')?.state?.lead === 'Ben' || ben.last('flow')?.state?.lead === 'Cal', 'when the leader leaves, someone still there leads');

// blocking: neither sees the other
const dee = await visitor('Dee', { blocks: [cal.pub] });
await check(!dee.last('welcome').peers.some((p) => p.pub === cal.pub), 'a blocked person is not shown on arrival');
await wait(100);
await check(() => !cal.all('join').some((j) => j.pub === dee.pub), 'and does not see the one who blocked them arrive');
dee.send({ t: 'c', text: 'hi all' }); await wait(150);
await check(() => ben.last('c')?.text === 'hi all' && cal.last('c')?.text !== 'hi all', 'messages skip blocked people both ways');

// a private circle is a different room
const fay = await visitor('Fay', { circle: 'moon-friends' });
await check(fay.last('welcome').peers.length === 0, 'a private circle is a room of its own');

// Garden chat remembers its last messages for someone arriving later; other places don't
const circle = (process.env.GARDEN_CIRCLE || 'test') + '-' + Math.random().toString(36).slice(2, 7);
const gil = await visitor('Gil', { room: 'chat', circle });
gil.send({ t: 'c', text: 'first light' }); gil.send({ t: 'c', text: 'is anyone here?' }); await wait(200);
const hal = await visitor('Hal', { room: 'chat', circle });
const recent = hal.last('welcome').recent || [];
await check(recent.length === 2 && recent[1].text === 'is anyone here?' && recent[0].card?.id && recent[0].pub === gil.pub, 'the chat shows someone arriving its last messages, with who wrote them');
const ivy = await visitor('Ivy', { room: 'chat', circle, blocks: [gil.pub] });
await check((ivy.last('welcome').recent || []).length === 0, 'but not messages from someone they blocked');
await check(!('recent' in ben.last('welcome')), 'and other places keep nothing');

// the main chat at a glance, for the button on every page: a count and a time, nothing about anyone
const glance = () => fetch(BASE.replace(/^ws/, 'http') + '/chat', { headers: { Origin: ORIGIN } }).then((r) => r.json());
const was = await glance();
await check(Number.isInteger(was.here) && Number.isFinite(was.at) && Object.keys(was).length === 2, 'any page of the Garden may ask how the main chat is, and hears only a count and a time');
await check((await fetch(BASE.replace(/^ws/, 'http') + '/chat', { headers: { Origin: 'https://example.com' } })).status === 403, 'another website may not');
if (!process.env.GARDEN_CIRCLE) { // (not in the live rooms, where people would see it)
  const una = await visitor('Una', { room: 'chat' });
  await check(una.last('welcome').size === 60 && hal.last('welcome').size === 24, 'the main chat has more seats than other rooms');
  const crowd = [una]; for (let i = 0; i < 8; i++) crowd.push(await visitor(`Crowd ${i}`, { room: 'chat' })); // (each may write only so fast)
  for (const v of crowd) for (let i = 0; i < 5; i++) v.send({ t: 'c', text: `line ${i}` });
  await check(async () => (await glance()).at > was.at, 'and a new message shows at a glance');
  await wait(600);
  const vic = await visitor('Vic', { room: 'chat' }), kept = vic.last('welcome').recent || [], ours = new Set(crowd.map((v) => v.pub));
  await check(kept.filter((m) => ours.has(m.pub)).length === 45 && !('long' in kept.at(-1)), 'it remembers more than a circle does');
  for (const v of crowd) v.ws.close();
  vic.ws.close();
}

// profile pictures: passed on, given to whoever arrives, plain images only, and let go when their person leaves
const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
const pc = (process.env.GARDEN_CIRCLE || 'test') + '-pics-' + Math.random().toString(36).slice(2, 7);
const jo = await visitor('Jo', { circle: pc }), kit = await visitor('Kit', { circle: pc });
await check(typeof jo.last('welcome').pics === 'object', 'a room says it carries pictures');
jo.send({ t: 'pic', data: PNG }); await wait(250);
await check(() => kit.last('pic')?.data === PNG && kit.last('pic').pub === jo.pub, 'a picture is passed on');
const lee = await visitor('Lee', { circle: pc });
await check(lee.last('welcome').pics?.[jo.pub] === PNG, 'someone arriving gets the pictures of everyone there');
jo.send({ t: 'pic', data: 'data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=' }); await wait(250);
await check(() => kit.last('pic')?.data === '', 'a picture that isn’t a plain image is not passed on');
jo.send({ t: 'pic', data: PNG }); await wait(250);
const mo = await visitor('Mo', { circle: pc });
mo.send({ t: 'pic', data: 'data:image/png;base64,' + 'A'.repeat(20000) }); await wait(400);
await check(() => mo.closed === 1009 && kit.last('pic')?.pub === jo.pub, 'a picture too big closes the line');
jo.ws.close(); await wait(400);
const nia = await visitor('Nia', { circle: pc });
await check(!(jo.pub in (nia.last('welcome').pics || {})), 'a picture is let go when its person leaves');
gil.send({ t: 'pic', data: PNG }); await wait(250);
gil.ws.close(); await wait(400);
const oz = await visitor('Oz', { room: 'chat', circle });
await check(oz.last('welcome').pics?.[gil.pub] === PNG, 'the chat keeps a picture beside messages it still keeps');

// Garden chat: replies, reactions and "is writing"
const rc = (process.env.GARDEN_CIRCLE || 'test') + '-react-' + Math.random().toString(36).slice(2, 7);
const pia = await visitor('Pia', { room: 'chat', circle: rc }), quin = await visitor('Quin', { room: 'chat', circle: rc });
pia.send({ t: 'c', id: 'abc123def', text: 'morning all' }); await wait(150);
await check(() => quin.last('c')?.id === 'abc123def', 'a chat message keeps the id its writer gave it');
quin.send({ t: 'c', text: 'morning!', re: 'abc123def' }); quin.send({ t: 'c', text: 'and you', id: 'NOT AN ID!' }); await wait(150);
const [rep, other] = (await soon(() => pia.all('c')[1] && pia.all('c'))) || pia.all('c');
await check(rep?.re === 'abc123def' && /^[a-z0-9]{6,12}$/.test(rep.id) && /^[a-z0-9]{6,12}$/.test(other?.id || '') && other.id !== 'NOT AN ID!', 'a reply names the message it answers, and the room gives an id when there is none');
quin.send({ t: 'r', id: 'abc123def', e: 'love' }); quin.send({ t: 'r', id: 'abc123def', e: 'boom' }); await wait(150);
await check(() => pia.all('r').length === 1 && pia.last('r').e === 'love' && pia.last('r').pub === quin.pub && pia.last('r').on === true, 'reactions are passed on, and only the known ones');
quin.send({ t: 'w' }); await wait(150);
await check(() => pia.last('w')?.s === quin.you && !quin.last('w'), 'someone writing is passed on to the others');
const rae = await visitor('Rae', { room: 'chat', circle: rc });
await check((rae.last('welcome').recent || []).find((m) => m.id === 'abc123def')?.react?.love?.[0] === quin.pub, 'someone arriving sees the reactions on kept messages');
quin.send({ t: 'r', id: 'abc123def', e: 'love', on: false }); await wait(200);
const sam = await visitor('Sam', { room: 'chat', circle: rc });
await check(!(sam.last('welcome').recent || []).find((m) => m.id === 'abc123def')?.react, 'and a reaction taken back is gone');

for (const v of [ben, cal, dee, fay, hal, ivy, kit, lee, nia, oz, pia, quin, rae, sam]) v.ws.close();
await wait(300);
console.log(failed ? `${failed} failed` : 'all passed');
process.exit(failed ? 1 : 0);
