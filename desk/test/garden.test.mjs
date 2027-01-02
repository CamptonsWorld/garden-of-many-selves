// Moderators, with a real room server beside the desk: desk.test.mjs runs this once its first admin is in.
// It needs `npm run dev` in server/ too. Without it, the desk must say so plainly and keep working.
const ROOMS = process.env.GARDEN_ROOMS || 'http://localhost:8787', SITE = 'http://localhost:8000';
const enc = new TextEncoder(), b64u = (b) => Buffer.from(b).toString('base64url'), wait = (ms) => new Promise((r) => setTimeout(r, ms));
async function person(name) {
  const k = await crypto.subtle.generateKey('Ed25519', true, ['sign', 'verify']), pub = b64u(await crypto.subtle.exportKey('raw', k.publicKey));
  return { name, pub, card: { id: name, name, mod: 1 }, sign: async (s) => b64u(await crypto.subtle.sign('Ed25519', k.privateKey, enc.encode(s))) }; // (mod: a label nobody can give themselves)
}
async function post(who, path, x) {
  const t = Date.now(), data = JSON.stringify(x), r = await fetch(ROOMS + path, { method: 'POST', headers: { Origin: SITE }, body: JSON.stringify({ pub: who.pub, t, sig: await who.sign(`garden-door/v1|${path}|${t}|${data}`), data }) });
  return { status: r.status, body: await r.json() };
}
/** Someone in a chat: { got, last(t), send, close }. */
async function sit(who, circle) {
  const ws = new WebSocket(`${ROOMS.replace('http', 'ws')}/room/chat${circle ? '?circle=' + circle : ''}`, { headers: { Origin: SITE } }), got = [];
  await new Promise((ok, no) => { setTimeout(() => no(new Error('no welcome')), 5000); ws.onmessage = async (e) => { const m = JSON.parse(e.data); got.push(m); if (m.t === 'challenge') ws.send(JSON.stringify({ t: 'hello', pub: who.pub, sig: await who.sign(`garden-together/v1|${m.room}|${m.n}`), card: who.card })); if (m.t === 'welcome') ok(); }; });
  return { got, hello: got.find((m) => m.t === 'welcome'), last: (t) => got.filter((m) => m.t === t).at(-1), send: async (m) => { ws.send(JSON.stringify(m)); await wait(350); }, close: () => ws.close() };
}

export async function garden({ check, api, join, device, own, boss }) {
  if (!(await fetch(ROOMS + '/health').then((r) => r.ok, () => false))) {
    check((await api('/api/garden', {}, boss)).status === 503 && (await api('/api/all', {}, boss)).status === 200, 'without the rooms, the board says so and the rest of the desk works');
    console.log('      (start server/ too, to try the moderators)');
    if (process.env.CI) check(false, 'the room server is running');
    return;
  }
  const board = async (who = boss) => (await api('/api/garden', {}, who)).body, tend = (x, who = boss) => api('/api/tend', x, who);

  // a link makes a moderator, who sees the Garden and nothing anyone wrote on the form
  const inv = (await api('/api/invite', { name: 'Moss', role: 'moderator' }, boss)).body, moss = { ...own, cookie: (await join(inv.code, '', await device())).cookie };
  const all = (await api('/api/all', {}, moss)).body;
  check(all.me.role === 'moderator' && !all.people.length && !JSON.stringify(all).includes('example.org'), 'a link makes a moderator, who gets nothing from the form');
  const shut = []; for (const op of ['person', 'money', 'guides', 'team', 'invite', 'role', 'leave', 'export', 'settings', 'task', 'suggest']) shut.push((await api('/api/' + op, {}, moss)).status);
  check(shut.every((s) => s === 403), 'and every other page of the desk is closed to them');
  check((await board(moss)).chats.length === 2 && Array.isArray((await board(moss)).fires) && (await tend({ do: 'rules', paused: true }, moss)).status === 403, 'they see the board, and the big switches aren’t theirs');

  // tying a Garden profile to them
  const mod = await person('Moss'), ana = await person('Ana'), ben = await person('Ben'), eve = await person('Eve');
  const code = async (who) => (await api('/api/tie', {}, who)).body.url.split('#code=')[1], one = await code(moss);
  check((await post(eve, '/care/join', { code: 'x'.repeat(32), name: 'Eve' })).status === 403, 'a made-up code makes nobody a moderator');
  check((await post(mod, '/care/join', { code: one, name: 'Moss' })).status === 200 && (await post(eve, '/care/join', { code: one, name: 'Eve' })).status === 403, 'their code ties one profile, once');
  check((await board(moss)).tied?.garden === 'Moss' && !JSON.stringify(await board()).includes(mod.pub), 'the board knows, and doesn’t show their key');

  // in the chats
  for (const circle of ['', 'cafe']) {
    const a = await sit(ana, circle), m = await sit(mod, circle), e = await sit(eve, circle), id = (circle || 'fire') + 'aaaa1';
    check(m.hello.chat.mod === true && !e.hello.chat.mod && !('group' in e.hello) && m.hello.peers.find((p) => p.pub === ana.pub)?.card.mod === undefined && e.hello.peers.find((p) => p.pub === mod.pub)?.card.mod === 1, `${circle || 'the fire'}: the room knows its moderator, and nobody can give themselves the label`);
    await a.send({ t: 'c', text: 'something unkind', id });
    await e.send({ t: 'mod', do: 'down', id });
    check(e.got.some((x) => x.t === 'c' && x.id === id) && !e.last('x'), 'someone else can’t take a message down');
    await e.send({ t: 'report', pub: ana.pub, why: 'unkind', id });
    const r = (await board(moss)).reports.find((x) => x.said === 'something unkind');
    check(r?.people === 1 && r.place === (circle ? 'The Cosmic Cafe' : 'The Campfire Circle') && !JSON.stringify(r).includes(eve.pub), 'one report reaches the board, without who sent it');
    check((await board()).chats.find((c) => c.code === (circle || 'open')).said.some((x) => x.id === id), 'the board shows what was said');
    await m.send({ t: 'mod', do: 'down', id });
    check(e.last('x')?.id === id && m.last('modded')?.ok && !(await board()).reports.some((x) => x.id === r.id), 'a moderator takes it down for everyone, and the report is answered');
    a.close(); m.close(); e.close();
  }

  // resting, everywhere at once
  const a = await sit(ana, ''), c = await sit(ana, 'cafe'), m = await sit(mod, 'cafe');
  await m.send({ t: 'mod', do: 'rest', pub: ana.pub, days: 7 });
  const far = Date.now() + 6 * 864e5;
  check(a.last('hushed')?.until > far && c.last('hushed')?.until > far && (await post(ana, '/forum/me', {})).body.rest > far, 'a rest counts in both open chats and the forum');
  await a.send({ t: 'c', text: 'still here', id: 'aaaaaa2' });
  check(!(await board()).chats.some((x) => x.said.some((y) => y.text === 'still here')) && (await board()).resting.find((x) => x.pub === ana.pub)?.by === 'Moss', 'they can’t write, and the board says who asked');
  const b = await sit(ana, 'a-quiet-circle'); await b.send({ t: 'c', text: 'hello', id: 'aaaaaa3' }); await wait(200);
  check(!b.last('hushed'), 'their private circles stay open to them');
  await m.send({ t: 'mod', do: 'rest', pub: mod.pub, days: 7 });
  check(m.last('modded')?.error === 'keeper', 'nobody on the team can be asked to rest');
  await tend({ do: 'wake', pub: ana.pub, name: 'Ana' });
  check(a.last('hushed')?.until === 0 && (await post(ana, '/forum/me', {})).body.rest === 0, 'and the board lets them write again');

  // a private circle: only the reported words, and no way in
  const q = await sit(ben, 'a-quiet-circle'); await b.send({ t: 'c', text: 'a private unkind word', id: 'aaaaaa4' }); await q.send({ t: 'report', pub: ana.pub, why: 'unsafe', id: 'aaaaaa4' });
  const p = (await board(moss)).reports.find((x) => x.said === 'a private unkind word');
  check(p && !p.open && p.place === 'A private circle' && !JSON.stringify(await board(moss)).includes('a-quiet-circle'), 'a report from a private circle brings its words and not its code');
  await tend({ do: 'fine', report: p.id }, moss);
  check(!(await board()).reports.some((x) => x.id === p.id) && (await tend({ do: 'fine', report: p.id }, moss)).status === 409, 'a report can be left as it is, once');

  // the forum
  const t = (await post(ben, '/forum/post', { area: 'hello', title: 'A topic to look at ' + Date.now(), body: 'hm', card: ben.card, agree: true })).body.id;
  await post(eve, '/forum/report', { id: t, why: 'spam' });
  check((await post(mod, '/forum/me', {})).body.keeper === true && (await post(eve, '/forum/keep', { id: t, do: 'pin' })).status === 403, 'the forum knows the same moderator, and nobody else');
  check((await board(moss)).reports.some((x) => x.from === 'forum' && x.id === t), 'forum reports are on the same board');
  await tend({ do: 'forum', what: 'pin', id: t }, moss);
  check((await board()).topics.find((x) => x.id === t)?.pinned === true, 'topics can be kept at the top from there');
  await post(mod, '/forum/keep', { id: t, do: 'remove' });
  check(!(await board()).topics.some((x) => x.id === t) && (await board()).log.some((l) => l.who === 'Moss' && /forum/.test(l.what)), 'and what is done in the forum is written down too');

  // the switches
  await tend({ do: 'rules', paused: true, photos: true });
  await wait(300); await c.send({ t: 'c', text: 'during the pause', id: 'aaaaaa5' }); await m.send({ t: 'c', text: 'back soon', id: 'aaaaaa6' });
  const cafe = (await board()).chats.find((x) => x.code === 'cafe').said.map((x) => x.text);
  check(c.last('rules')?.paused && c.last('rules').photos && c.last('paused') && !cafe.includes('during the pause') && cafe.includes('back soon'), 'a pause: people read, the team can write');
  const late = await sit(ben, 'cafe'); check(late.hello.chat.paused && late.hello.chat.photos, 'someone who comes in meanwhile is told'); late.close();
  await tend({ do: 'rules', paused: false, photos: false });

  // and taken back
  const id = (await api('/api/all', {}, boss)).body.team.find((x) => x.name === 'Moss').id;
  await api('/api/leave', { member: id }, boss); await wait(300);
  await c.send({ t: 'c', text: 'hi again', id: 'aaaaaa7' }); await m.send({ t: 'mod', do: 'down', id: 'aaaaaa7' });
  check(m.last('mod')?.on === false && !c.last('x') && (await post(mod, '/forum/me', {})).body.keeper !== true && (await api('/api/garden', {}, moss)).status === 401, 'taken off the team, they lose the board, the chats and the forum at once');
  for (const s of [a, b, c, m, q]) s.close();
}
