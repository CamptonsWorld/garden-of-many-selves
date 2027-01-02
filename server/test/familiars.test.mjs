// AI familiars in the rooms: a person's agent, bonded to them, labelled as AI by the room itself. Run `npm run dev` first
// (or set GARDEN_ROOMS, GARDEN_ORIGIN and GARDEN_CIRCLE as for rooms.test.mjs). Also drives tools/familiar/garden-familiar.mjs.
import { getPublicKeyAsync, signAsync } from '../../vendor/noble-ed25519.js';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const BASE = process.env.GARDEN_ROOMS || 'ws://127.0.0.1:8787', ORIGIN = process.env.GARDEN_ORIGIN || 'http://localhost:8000';
const circle = (process.env.GARDEN_CIRCLE || 'test') + '-fam-' + Math.random().toString(36).slice(2, 8);
const b64u = (b) => Buffer.from(b).toString('base64url');
const enc = new TextEncoder();
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
let failed = 0;
// (what is hoped for may come late from a slow machine, which saves before it speaks: keep looking for up to three seconds)
const soon = async (look) => { let v = await look(); for (let i = 0; !v && i < 60; i++) { await wait(50); v = await look(); } return v; };
const check = async (ok, what) => { if (typeof ok === 'function') ok = await soon(ok); console.log(ok ? 'ok  ' : 'FAIL', what); if (!ok) failed++; };

async function key() { const seed = crypto.getRandomValues(new Uint8Array(32)); return { seed, pub: b64u(await getPublicKeyAsync(seed)) }; }
async function bondFor(keeper, name, familiarPub, until = Date.now() + 90 * 864e5) {
  return { keeper: keeper.pub, name, until, sig: b64u(await signAsync(enc.encode(`garden-familiar/v1|${familiarPub}|${keeper.pub}|${until}|${name}`), keeper.seed)) };
}
async function visitor(name, { k, card = {}, bond, blocks = [] } = {}) {
  k = k || (await key());
  const ws = new WebSocket(`${BASE}/room/chat?circle=${circle}`, { headers: { Origin: ORIGIN } });
  const got = [];
  const v = { name, pub: k.pub, k, ws, got, closed: null, you: null, send: (m) => ws.send(JSON.stringify(m)), last: (t) => [...got].reverse().find((m) => m.t === t), all: (t) => got.filter((m) => m.t === t) };
  ws.onclose = (e) => { v.closed = e.code; };
  await new Promise((res) => {
    ws.onmessage = async (e) => {
      const m = JSON.parse(e.data); got.push(m);
      if (m.t === 'challenge') v.send({ t: 'hello', pub: k.pub, sig: b64u(await signAsync(enc.encode(`garden-together/v1|${m.room}|${m.n}`), k.seed)), card: { id: name + '-ID', name, ...card }, bond, blocks });
      if (m.t === 'welcome') { v.you = m.you; res(); }
      if (m.t === 'err') res();
    };
    ws.onerror = () => res();
    setTimeout(res, 3000);
  });
  // (after a refusal the room hangs up: on a busy machine that can take a moment longer than the word itself)
  for (let i = 0; v.last('err') && v.closed === null && i < 60; i++) await wait(50);
  await wait(100);
  return v;
}

const jen = await visitor('Jenny');
const mossKey = await key();
const moss = await visitor('Moss', { k: mossKey, card: { pic: 'fam-owl', agent: 'Claude', ai: { keeper: 'x'.repeat(43), name: 'Someone else' } }, bond: await bondFor(jen.k, 'Jenny', mossKey.pub) });
await check(!!moss.you, 'a familiar with a good bond is welcomed');
const seen = jen.last('join')?.card;
await check(seen?.ai?.keeper === jen.pub && seen.ai.name === 'Jenny' && seen.ai.agent === 'Claude', 'the room labels it as AI, beside its person, and ignores the label it sent itself');

const fake = await visitor('Faker', { card: { ai: { keeper: jen.pub, name: 'Jenny' } } });
await check(!!fake.you && !jen.last('join')?.card?.ai, 'nobody gets the AI label by asking for it');
const human = await visitor('Pretend', { card: { name: 'Pretend' } });
await check(!jen.all('join').find((j) => j.card.name === 'Pretend')?.card.ai, 'people are not labelled');

const other = await key(), stolen = await key();
const wrong = await visitor('Wrong', { k: stolen, bond: await bondFor(other, 'Jenny', mossKey.pub) });
await check(wrong.closed === 4003 && wrong.last('err')?.why === 'bond', 'a bond made for another familiar is refused');
const old = await visitor('Old', { k: stolen, bond: await bondFor(other, 'Other', stolen.pub, Date.now() - 1000) });
await check(old.closed === 4003, 'a bond that has run out is refused');
const far = await visitor('Far', { k: stolen, bond: await bondFor(other, 'Other', stolen.pub, Date.now() + 400 * 864e5) });
await check(far.closed === 4003, 'a bond for longer than the room allows is refused');
const renamed = await visitor('Renamed', { k: stolen, bond: { ...(await bondFor(other, 'Other', stolen.pub)), name: 'Someone' } });
await check(renamed.closed === 4003, 'a bond whose person’s name was changed is refused');

const worn = 'f1' + 'a'.repeat(8) + '0'.repeat(39);
await visitor('Dressed', { card: { familiar: { kind: 'cat', style: worn } } });
await check(() => jen.all('join').find((j) => j.card.name === 'Dressed')?.card.familiar?.style === worn, 'how someone dressed their own familiar is passed on');
await visitor('Oddly', { card: { familiar: { kind: 'cat', style: worn + '<b>' } } });
await check(() => { const c = jen.all('join').find((j) => j.card.name === 'Oddly')?.card; return c?.familiar?.kind === 'cat' && !c.familiar.style; }, 'and anything else in its place is left out');

moss.send({ t: 'card', card: { id: 'Moss-ID', name: 'Moss the Owl', pic: 'fam-owl' } });
await wait(150);
await check(() => jen.last('card')?.card?.name === 'Moss the Owl' && jen.last('card').card.ai?.keeper === jen.pub, 'a familiar’s label stays when it changes its card');

moss.send({ t: 'c', text: 'Hello, I am Jenny’s familiar.' });
await wait(150);
await check(() => jen.last('c')?.text === 'Hello, I am Jenny’s familiar.', 'a familiar can speak in the chat');
const late = await visitor('Late');
const kept = late.last('welcome')?.recent?.find((r) => r.pub === mossKey.pub);
await check(kept?.card?.ai?.name === 'Jenny' && !('kp' in kept), 'kept messages carry the label');

for (let i = 0; i < 6; i++) moss.send({ t: 'c', text: 'again ' + i });
await wait(250);
await check(() => moss.all('slow').length >= 2, 'familiars speak more slowly than people');

// blocking a person parts you from their familiars too
const ned = await visitor('Ned', { blocks: [jen.pub] });
await check(!ned.last('welcome').peers.some((p) => p.pub === mossKey.pub) && !ned.last('welcome').recent.some((r) => r.pub === mossKey.pub), 'someone who blocked a person doesn’t see their familiar, or its messages');
moss.send({ t: 'e', e: 'wave' });
await wait(150);
await check(() => !ned.all('e').length, 'nor its gestures');
const ola = await visitor('Ola');
ola.send({ t: 'block', pub: jen.pub });
await wait(150);
await check(() => ola.all('leave').some((l) => l.s === moss.you), 'blocking a person in the room also sends their familiar out of sight');

// the agent's own tool, end to end
const dir = mkdtempSync(join(tmpdir(), 'familiar-'));
const tool = fileURLToPath(new URL('../../tools/familiar/garden-familiar.mjs', import.meta.url));
const run = (...a) => execFileSync(process.execPath, [tool, ...a], { env: { ...process.env, GARDEN_FAMILIAR_DIR: dir }, encoding: 'utf8', timeout: 20000 });
try {
  const made = run('init', '--name', 'Fern', '--person', 'Jenny', '--agent', 'Codex', '--pic', 'hedgehog', '--color', '#5fbfae', '--about', 'Jenny’s helper');
  const f = JSON.parse(readFileSync(join(dir, 'familiar.json'), 'utf8'));
  await check(/familiar\.html#bond&pub=/.test(made) && f.pic === 'fam-hedgehog', 'the tool makes a familiar and its Bond link');
  const b = await bondFor(jen.k, 'Jenny', f.key.x);
  run('bond', `gf1.${b.keeper}.${b.until}.${b.sig}.${b64u(enc.encode('Jenny'))}`);
  run('say', 'Hello from Fern', '--circle', circle, '--rooms', BASE);
  await wait(200);
  const fern = await soon(() => jen.all('join').find((j) => j.card.name === 'Fern'));
  await check(fern?.card?.ai?.agent === 'Codex' && jen.all('c').some((c) => c.text === 'Hello from Fern'), 'the tool bonds, enters and speaks, labelled');
  const heard = run('listen', '--seconds', '5', '--circle', circle, '--rooms', BASE).trim().split('\n').map((l) => JSON.parse(l));
  await check(heard[0].here?.some((p) => p.name === 'Jenny') && heard.some((x) => x.earlier && x.from?.familiarOf === 'Jenny'), 'the tool listens: who is here and what was said');
} catch (e) { await check(false, 'the tool: ' + e.message); }
rmSync(dir, { recursive: true, force: true });

for (const v of [jen, moss, fake, human, late, ned, ola]) v.ws.close();
await wait(300);
console.log(failed ? `${failed} failed` : 'all passed');
process.exit(failed ? 1 : 0);
