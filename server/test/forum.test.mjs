// The Garden Forum: topics, answers, reactions, reports and the people who look after it. Run `npm run dev` first (or set
// GARDEN_ROOMS and GARDEN_ORIGIN as for rooms.test.mjs). Against the live server it only reads, and checks that what should be
// refused is: nothing is ever posted there by a test.
import { getPublicKeyAsync, signAsync } from '../../vendor/noble-ed25519.js';
import { createHash } from 'node:crypto';
import { createServer } from 'node:http';

const BASE = process.env.GARDEN_ROOMS || 'ws://127.0.0.1:8787', ORIGIN = process.env.GARDEN_ORIGIN || 'http://localhost:8000';
const HTTP = BASE.replace(/^ws/, 'http'), LOCAL = /^wss?:\/\/(127\.0\.0\.1|localhost)(:|$)/.test(BASE);
const b64u = (b) => Buffer.from(b).toString('base64url'), enc = new TextEncoder(), tag = Math.random().toString(36).slice(2, 8);
let failed = 0;
const check = (ok, what, more) => { console.log(ok ? 'ok  ' : 'FAIL', what, ok ? '' : JSON.stringify(more ?? '')); if (!ok) failed++; };
const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

async function person(name, seed = crypto.getRandomValues(new Uint8Array(32))) { return { name, seed, pub: b64u(await getPublicKeyAsync(seed)), card: { id: name + '-Fern-0001', name, color: '#5fbfae', about: 'Here to test' } }; }
// (each person writes from a place of their own; the local server believes this header, Cloudflare writes its own)
let places = 0;
async function post(who, path, data = {}, { badSig = false, place = (who.place ||= `10.1.${places >> 8}.${places++ & 255}`) } = {}) {
  const t = Date.now(), body = JSON.stringify(data), sig = await signAsync(enc.encode(`garden-door/v1|${path}|${t}|${body}`), who.seed);
  if (badSig) sig[3] ^= 1;
  const res = await fetch(HTTP + path, { method: 'POST', headers: { Origin: ORIGIN, 'content-type': 'text/plain', 'X-Forwarded-For': place, 'CF-Connecting-IP': place }, body: JSON.stringify({ pub: who.pub, t, sig: b64u(sig), data: body }) });
  return { status: res.status, body: await res.json().catch(() => null) };
}
const get = async (path, origin = ORIGIN) => { const res = await fetch(HTTP + path, { headers: origin ? { Origin: origin } : {} }); return { status: res.status, body: await res.json().catch(() => null) }; };

const ana = await person('Ana'), ben = await person('Ben');
let r = await get('/forum');
check(r.status === 200 && ['hello', 'garden', 'practice', 'making', 'creators', 'gather', 'ideas'].every((a) => r.body.areas[a]), 'the forum opens, with its seven areas', r);
check((await get('/forum', 'https://example.com')).status === 403, 'only the Garden’s own pages may ask');
r = await get('/forum/list');
check(r.status === 200 && Array.isArray(r.body.topics), 'topics can be read by anyone', r);
check((await get('/forum/topic/aaaaaaaaaa')).status === 404, 'a topic that isn’t there says so');
check((await post(ana, '/forum/post', { area: 'hello', title: 'Hello', body: 'Hi', card: ana.card, agree: true }, { badSig: true })).status === 401, 'a wrong signature is turned away');
check((await post(ana, '/forum/post', { area: 'hello', title: 'Hello', body: 'Hi', card: ana.card })).status === 428, 'nothing is taken until they agree that it is public and they are 18 or over');
check((await post(ana, '/forum/desk')).status === 403 && (await post(ana, '/forum/keep', { do: 'remove', id: 'aaaaaaaaaa' })).status === 403, 'the keepers’ desk is shut to everyone else');

if (LOCAL) {
  // ---- a topic and its answers ----
  const W = `lantern${tag}`, long = 'A long evening by the water. '.repeat(120);
  r = await post(ana, '/forum/post', { id: `a${tag}0`.padEnd(10, 'x').slice(0, 10), area: 'making', title: `A ${W} I made <b>`, body: `First line\n\nSecond *line* https://example.com/mine`, card: { ...ana.card, fig: 'a1' + '.'.repeat(25), secret: 1 }, pic: PNG, agree: true });
  const id = r.body?.id;
  check(r.status === 200 && id, 'someone starts a topic', r);
  check((await post(ana, '/forum/post', { id, area: 'making', title: 'Again', body: 'twice', card: ana.card })).body?.id === id, 'sending it twice makes one topic');
  check((await post(ben, '/forum/post', { id, area: 'making', title: 'Mine now', body: 'x', card: ben.card, agree: true })).status === 400, 'and nobody else can take its place');
  r = await get(`/forum/topic/${id}`);
  check(r.body.title === `A ${W} I made b` && r.body.post.body.includes('First line\n\nSecond') && r.body.people[ana.pub].name === 'Ana' && r.body.people[ana.pub].face === 1 && !('fig' in r.body.people[ana.pub]) && !('secret' in r.body.people[ana.pub]), 'anyone reads it, with who wrote it and only the card fields allowed', r.body);
  check((await get(`/forum/faces?p=${ana.pub}`)).body[ana.pub] === PNG, 'their photo is fetched apart');
  check((await post(ana, '/forum/post', { area: 'nowhere', title: 'Hello', body: 'x', card: ana.card })).status === 400 && (await post(ana, '/forum/post', { area: 'hello', title: 'Hi', body: 'x', card: ana.card })).status === 400 && (await post(ana, '/forum/post', { area: 'hello', title: 'Hello', body: '  ', card: ana.card })).status === 400, 'a topic needs a real area, a title and words');

  // ---- an answer, and the Garden Bell ----
  const rang = new Map(), pushes = createServer((req, res) => { req.resume(); req.on('end', () => { rang.set(req.url, (rang.get(req.url) || 0) + 1); res.writeHead(201).end(); }); }).listen(8799, '127.0.0.1');
  const pair = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']), bell = `/forum-${tag}`, endpoint = `http://127.0.0.1:8799${bell}`;
  const sub = { endpoint, keys: { p256dh: b64u(new Uint8Array(await crypto.subtle.exportKey('raw', pair.publicKey))), auth: b64u(crypto.getRandomValues(new Uint8Array(16))) } };
  const set = await fetch(`${HTTP}/bell/set`, { method: 'POST', headers: { 'content-type': 'application/json', Origin: ORIGIN }, body: JSON.stringify({ sub, rooms: ['forum'], pub: ana.pub, sig: b64u(await signAsync(enc.encode(`garden-bell/v1|${createHash('sha256').update(endpoint).digest('hex').slice(0, 32)}`), ana.seed)) }) });
  check((await set.json()).rooms?.includes('forum'), 'the Garden Bell can listen for answers');
  r = await post(ben, '/forum/reply', { topic: id, body: `Lovely. ${long}`, card: ben.card, agree: true });
  const answer = r.body?.id;
  check(r.status === 200 && answer, 'someone answers', r);
  check(rang.get(bell) === 1, 'and it rings for whoever started the topic', [...rang]);
  await post(ben, '/forum/reply', { topic: id, body: 'And one more thing', card: ben.card });
  check(rang.get(bell) === 1, 'but not again within ten minutes');
  r = await post(ana, '/forum/reply', { topic: id, re: answer, body: 'Thank you, Ben', card: ana.card });
  const thanks = r.body?.id;
  r = await get(`/forum/topic/${id}`);
  check(r.body.replies === 3 && r.body.answers.length === 3 && r.body.answers[2].re === answer && r.body.answers[0].body.length <= 3000, 'answers come in order, and say which one they answer', r.body.answers?.map((a) => a.id));
  check((await get('/forum/list?area=making')).body.topics.some((t) => t.id === id && t.replies === 3 && t.lastpub === ana.pub) && !(await get('/forum/list?area=hello')).body.topics.some((t) => t.id === id), 'the list shows it in its own area, with how many answers');
  check((await get(`/forum/news?t=${id}`)).body.topics[0]?.replies === 3, 'a browser can ask what is new in the topics it follows');
  check((await get(`/forum/find?q=${W}`)).body.found[0]?.topic === id && (await get('/forum/find?q=' + encodeURIComponent('thank" OR (*'))).status === 200, 'it can be searched, and odd signs in a search do no harm');
  check((await get(`/forum/by?p=${ben.pub}`)).body.found.length === 2, 'someone’s page lists what they wrote');

  // ---- reactions ----
  r = await post(ben, '/forum/react', { id, e: 'glow' });
  await post(ben, '/forum/react', { id, e: 'glow' }); await post(ana, '/forum/react', { id, e: 'glow' });
  r = (await get(`/forum/topic/${id}?me=${ben.pub}`)).body.post.reacts;
  check(r.glow[0] === 2 && r.glow[1] === 1, 'a reaction counts once for each person', r);
  check((await post(ben, '/forum/react', { id, e: 'glow', on: false })).body.reacts.glow[0] === 1, 'and can be taken back');

  // ---- changing and taking back ----
  check((await post(ben, '/forum/edit', { id, title: 'Ben’s now', body: 'x' })).status === 403 && (await post(ben, '/forum/drop', { id })).status === 403, 'nobody changes or takes down someone else’s words');
  await post(ana, '/forum/edit', { id, title: 'A kite I made', body: 'It flew.' });
  r = await get(`/forum/topic/${id}`);
  check(r.body.title === 'A kite I made' && r.body.post.edited > 0 && !(await get(`/forum/find?q=${W}`)).body.found.length, 'a changed topic says so, and the old words can’t be found', r.body.post);
  await post(ana, '/forum/drop', { id: thanks });
  r = await get(`/forum/topic/${id}`);
  check(r.body.replies === 2 && r.body.answers[2].gone === 2 && !('body' in r.body.answers[2]) && !('pub' in r.body.answers[2]), 'an answer taken back leaves its place, without words or name', r.body.answers?.[2]);
  await post(ana, '/forum/drop', { id });
  r = await get(`/forum/topic/${id}`);
  check(r.status === 200 && r.body.gone && !r.body.post.body && r.body.answers[0].body.startsWith('Lovely'), 'a topic taken back keeps the answers others wrote', r.body);
  await post(ben, '/forum/forget');
  check((await get(`/forum/topic/${id}`)).status === 404 && !(await get(`/forum/by?p=${ben.pub}`)).body.found.length && !(await post(ben, '/forum/me')).body.agreed, 'someone can take everything of theirs away, and an empty topic goes with it');

  // ---- limits ----
  const cat = await person('Cat');
  const sent = []; for (let i = 0; i < 8; i++) sent.push((await post(cat, '/forum/post', { area: 'garden', title: `Topic ${i} ${tag}`, body: 'x', card: cat.card, agree: true })).status);
  check(sent.filter((s) => s === 200).length === 6 && sent.at(-1) === 429, 'six new topics a day, then it asks them to wait', sent);

  // ---- reports: three people from three places, then a keeper looks ----
  // (the test server's keeper: a key made from a fixed seed, so it opens nothing anywhere else; package.json `dev`)
  const keeper = await person('Kit', new Uint8Array(32).fill(7));
  const zed = await person('Zed');
  const bad = (await post(zed, '/forum/post', { area: 'hello', title: `Something unkind ${tag}`, body: 'unkind words', card: zed.card, agree: true })).body.id;
  const three = [await person('R1'), await person('R2'), await person('R3')];
  for (const p of three.slice(0, 2)) await post(p, '/forum/report', { id: bad, why: 'unkind' });
  await post(three[0], '/forum/report', { id: bad, why: 'spam' });
  check((await get(`/forum/topic/${bad}`)).status === 200, 'two people are not enough, and one person counts once');
  await post(three[2], '/forum/report', { id: bad, why: 'unsafe' });
  check((await get(`/forum/topic/${bad}`)).status === 410 && !(await get('/forum/list')).body.topics.some((t) => t.id === bad), 'three people: it rests, and nobody sees it until a keeper has looked');
  check((await post(zed, '/forum/post', { area: 'hello', title: 'Another one', body: 'x', card: zed.card })).status === 403, 'and its writer rests for a day');
  check((await post(keeper, '/forum/me')).body.keeper === true, 'the keeper named in KEEPERS is known', await post(keeper, '/forum/me'));
  r = await post(keeper, '/forum/desk');
  const row = r.body?.reports?.find((x) => x.id === bad);
  check(row?.resting && row.people === 3 && row.body === 'unkind words' && !JSON.stringify(row).includes(three[0].pub), 'the keeper sees what was said and why it was reported, and not who told', row);
  await post(keeper, '/forum/keep', { id: bad, do: 'back' });
  check((await get(`/forum/topic/${bad}`)).status === 200 && (await post(zed, '/forum/me')).body.rest === 0, 'a keeper can put it back, and its writer may write again');
  for (const p of three) await post(p, '/forum/report', { id: bad, why: 'unkind' });
  check((await get(`/forum/topic/${bad}`)).status === 200 && (await post(keeper, '/forum/desk')).body.reports.some((x) => x.id === bad), 'after that, reports reach the keeper but don’t hide it by themselves');
  await post(keeper, '/forum/keep', { id: bad, do: 'pin' }); await post(keeper, '/forum/keep', { id: bad, do: 'close' }); await post(keeper, '/forum/keep', { id: bad, do: 'move', area: 'ideas' });
  r = (await get('/forum/list?area=ideas')).body.topics[0];
  check(r?.id === bad && r.pinned && r.locked && (await post(three[0], '/forum/reply', { topic: bad, body: 'hi', card: three[0].card, agree: true })).status === 403, 'a keeper can pin, close and move a topic', r);
  await post(keeper, '/forum/keep', { pub: zed.pub, do: 'rest', days: 7 });
  check((await post(zed, '/forum/me')).body.rest > Date.now() + 6 * 864e5, 'and ask someone to rest for longer');
  await post(zed, '/forum/forget');
  check((await post(zed, '/forum/me')).body.rest > Date.now(), 'which leaving and coming back doesn’t end');
  check((await get(`/forum/topic/${bad}`)).status === 404, 'and their words went when they asked');

  // ---- many answers ----
  const many = (await post(three[0], '/forum/post', { area: 'garden', title: `Many ${tag}`, body: 'x', card: three[0].card, agree: true })).body.id;
  for (let i = 0; i < 60; i++) { const who = i % 15 ? null : await person('P' + i); if (who) globalThis.now = who; await post(globalThis.now, '/forum/reply', { topic: many, body: `answer ${i}`, card: globalThis.now.card, agree: true }); }
  r = (await get(`/forum/topic/${many}`)).body;
  const rest = (await get(`/forum/topic/${many}?after=${r.more}`)).body;
  check(r.answers.length === 50 && r.more && rest.answers.length === 10 && !rest.more && rest.answers[9].body === 'answer 59', 'a long topic comes in parts', [r.answers.length, rest.answers?.length]);
  const p1 = (await get('/forum/list')).body, seen = new Set(p1.topics.map((t) => t.id));
  check(!p1.more || (await get(`/forum/list?before=${p1.more}`)).body.topics.every((t) => !seen.has(t.id)), 'and so does a long list, without repeating');

  // ---- the live talk beside a topic is open to anyone who reads it: no host, no photos ----
  const ws = new WebSocket(`${BASE}/room/chat?circle=topic-${many}`, { headers: { Origin: ORIGIN } });
  const welcome = await new Promise((ok) => { setTimeout(() => ok(null), 3000); ws.onmessage = async (e) => { const m = JSON.parse(e.data); if (m.t === 'challenge') ws.send(JSON.stringify({ t: 'hello', pub: ana.pub, sig: b64u(await signAsync(enc.encode(`garden-together/v1|${m.room}|${m.n}`), ana.seed)), card: ana.card })); if (m.t === 'welcome') ok(m); }; });
  check(welcome && welcome.chat.photos === false && !('group' in welcome), 'the live talk beside a topic has no host and takes no photos', welcome?.chat);
  ws.close();
  pushes.close();
}
console.log(failed ? `\n${failed} failed` : '\nAll good.');
process.exit(failed ? 1 : 0);
