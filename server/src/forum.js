// The Garden Forum: topics people start, and answers that stay. Garden Chat is for talking now; the forum is for what should
// still be there next week. Everything lives in one Durable Object ("forum") with a small SQLite database.
//
// Anyone may read. Writing needs a profile: every write is a signed POST, as at the doors (see `signed` in index.js), so nobody
// can write as someone else, and no account, email or address is kept. The first time someone writes, their page says the forum
// is public and asks that they are 18 or over; the server takes nothing until it says they agreed.
//
//   GET  /forum                        the areas, each with how many topics it has and when someone last wrote
//   GET  /forum/list?area&sort&before  topics, 20 at a time (sort: talk, the last answer first; new, the newest topic first)
//   GET  /forum/topic/<id>?after&me    a topic and its answers, 50 at a time; with me (a public key), which reactions are theirs
//   GET  /forum/find?q                 topics and answers with these words
//   GET  /forum/by?p                   what someone has written
//   GET  /forum/news?t                 when each of these topics was last answered (for the ones a browser follows)
//   GET  /forum/faces?p                the photos of up to 20 people, kept apart because they are large
//   POST /forum/post, /reply, /edit, /drop, /react, /report, /me, /forget          (signed)
//   POST /forum/desk, /forum/keep      for moderators: people the team's desk let in (care.js), and KEEPERS in wrangler.jsonc, public keys
//
// Reports: three different people from three different places rest a post (nobody sees it) until a keeper has looked, and its
// writer can't write for a day. A post a keeper has put back stays until a keeper takes it down.
import { DurableObject } from 'cloudflare:workers';
import { care } from './care.js';

/** The areas (forum-data.js has their names and words for the page). */
export const AREAS = new Set(['hello', 'garden', 'practice', 'making', 'creators', 'gather', 'ideas']);
const PUB = /^[A-Za-z0-9_-]{43}$/, ID = /^[a-z0-9]{10}$/;
const REACTS = new Set(['love', 'laugh', 'wow', 'thanks', 'grow', 'glow']), WHY = new Set(['unkind', 'spam', 'unsafe', 'other']);
const TITLE = [3, 120], BODY = 5000, REPLY = 3000, PAGE = 20, ANSWERS = 50, TOPIC_MAX = 1000, DAY = 864e5;
// (how much someone may write: each person, and each place they connect from, since a new key costs nothing)
const LIMITS = { post: [[DAY, 6, 15]], reply: [[600e3, 15, 40], [DAY, 120, 400]], report: [[DAY, 20, 40]], react: [[600e3, 60, 200]] };
const UP = 0, RESTING = 1, GONE = 2; // (a post is up, resting after reports until a keeper looks, or gone with its words)
const newId = () => [...crypto.getRandomValues(new Uint8Array(10))].map((b) => 'abcdefghijklmnopqrstuvwxyz0123456789'[b % 36]).join('');

/** The Worker's side: checks who is asking and that what they send is well formed, then asks the one Forum object. */
export async function forum(request, env, url, cors, { signed, cardOf, placeOf, wordsOf, WORD, json, hushPlaces, isPic }) {
  if (!cors['access-control-allow-origin']) return json({ error: 'this page may not use the Garden forum' }, 403);
  const reply = (r) => json(r, r.status || 200, { ...cors, 'cache-control': 'no-store' });
  const it = env.FORUM.get(env.FORUM.idFromName('forum')), path = url.pathname.replace(/\/+$/, ''), q = url.searchParams;
  const keys = (v, re, n) => [...new Set(String(v || '').split(','))].filter((x) => re.test(x)).slice(0, n);
  if (request.method === 'GET') {
    const t = path.match(/^\/forum\/topic\/([a-z0-9]{10})$/);
    if (path === '/forum') return reply(await it.areas());
    if (path === '/forum/list') return reply(await it.list({ area: AREAS.has(q.get('area')) ? q.get('area') : '', sort: q.get('sort') === 'new' ? 'new' : 'talk', before: q.get('before') || '' }));
    if (t) return reply(await it.topic({ id: t[1], after: Math.max(0, Number(q.get('after')) || 0), me: PUB.test(q.get('me') || '') ? q.get('me') : '' }));
    if (path === '/forum/find') return reply(await it.find(WORD(q.get('q'), 80)));
    if (path === '/forum/by') return PUB.test(q.get('p') || '') ? reply(await it.by(q.get('p'))) : reply({ error: 'who', status: 400 });
    if (path === '/forum/news') return reply(await it.news(keys(q.get('t'), ID, 60)));
    if (path === '/forum/faces') { const r = await it.faces(keys(q.get('p'), PUB, 20)); return json(r, 200, { ...cors, 'cache-control': 'public, max-age=300' }); }
    return reply({ error: 'not here', status: 404 });
  }
  const act = path.match(/^\/forum\/(post|reply|edit|drop|react|report|me|forget|desk|keep)$/)?.[1];
  if (request.method !== 'POST' || !act) return reply({ error: 'not here', status: act ? 405 : 404 });
  let body;
  try { body = JSON.parse(await request.text()); } catch { return reply({ error: 'not json', status: 400 }); }
  const who = await signed(body, path, 60000); // (a long post, beside a card and a photo)
  if (!who) return reply({ error: 'not signed', status: 401 });
  const d = who.data, me = { pub: who.pub, place: (await placeOf(request)) || who.pub, keeper: keepers(env).has(who.pub) };
  let mod = null; // (someone the team's desk made a moderator: care.js. Asked only where it matters)
  if (['desk', 'keep', 'me', 'edit', 'reply'].includes(act)) { try { mod = await care(env).keeper(who.pub); } catch (e) { console.error('care', e?.message); } me.keeper ||= !!mod; }
  if ((act === 'desk' || act === 'keep') && !me.keeper) return reply({ error: 'keepers', status: 403 });
  if (act === 'post' || act === 'reply') {
    const card = cardOf(d.card, typeof d.card?.id === 'string' ? d.card.id : 'Visitor');
    if (!card?.name && !card?.handle && !card?.id) return reply({ error: 'card', status: 400 });
    delete card.fig; delete card.atlas; // (a forum needs a face and a name, not a figure or an Atlas)
    me.card = card; me.pic = isPic(d.pic) ? d.pic : '';
  }
  const text = { title: WORD(d.title, TITLE[1]), body: wordsOf(d.body, act === 'reply' ? REPLY : BODY) };
  switch (act) {
    case 'post': return reply(await it.post(me, { id: ID.test(d.id || '') ? d.id : '', area: AREAS.has(d.area) ? d.area : '', ...text, agree: d.agree === true }));
    case 'reply': return reply(await it.reply(me, { id: ID.test(d.id || '') ? d.id : '', topic: String(d.topic || ''), re: ID.test(d.re || '') ? d.re : '', body: text.body, agree: d.agree === true }));
    case 'edit': return reply(await it.edit(me, { id: String(d.id || ''), ...text }));
    case 'drop': return reply(await it.drop(me, String(d.id || '')));
    case 'react': return REACTS.has(d.e) ? reply(await it.react(me, { id: String(d.id || ''), e: d.e, on: d.on !== false })) : reply({ error: 'which', status: 400 });
    case 'report': return WHY.has(d.why) ? reply(await it.report(me, { id: String(d.id || ''), why: d.why, places: hushPlaces(env) })) : reply({ error: 'why', status: 400 });
    case 'me': return reply(await it.me(me));
    case 'forget': return reply(await it.forget(me));
    case 'desk': return reply(await it.desk());
    case 'keep': {
      const x = { id: ID.test(d.id || '') ? d.id : '', pub: PUB.test(d.pub || '') ? d.pub : '', do: String(d.do || ''), area: AREAS.has(d.area) ? d.area : '', days: Number(d.days) || 0 }, rest = x.do === 'rest' || x.do === 'wake';
      if (rest && (!x.pub || x.pub === me.pub)) return reply(no('who'));
      // (by way of care.js, so it is written down and a rest counts in the open chats too)
      const r = await care(env).act(mod?.name || 'A keeper of the forum', rest ? { do: x.do, pub: x.pub, days: x.days, name: WORD((await it.cards([x.pub]))[x.pub]?.name, 40) } : { do: 'forum', what: x.do, id: x.id, area: x.area });
      return reply(r.error ? no(r.error, r.error === 'gone' ? 404 : 400) : r);
    }
  }
}
const keepers = (env) => new Set(String(env.KEEPERS || '').split(',').map((s) => s.trim()).filter((s) => PUB.test(s)));
const short = (s) => { const t = s.slice(0, 400).replace(/\s+/g, ' '); return t.length > 180 ? t.slice(0, 178).replace(/\s+\S*$/, '') + '…' : t; };
const no = (error, status = 400, more = {}) => ({ error, status, ...more });

export class Forum extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    // a topic's own post has topic '' and a title; its answers carry its id. `n` is the order they came in
    this.sql.exec(`
      CREATE TABLE IF NOT EXISTS posts (n INTEGER PRIMARY KEY AUTOINCREMENT, id TEXT UNIQUE NOT NULL, topic TEXT NOT NULL DEFAULT '', area TEXT NOT NULL DEFAULT '',
        title TEXT NOT NULL DEFAULT '', body TEXT NOT NULL, pub TEXT NOT NULL, re TEXT NOT NULL DEFAULT '', at INTEGER NOT NULL, edited INTEGER NOT NULL DEFAULT 0,
        state INTEGER NOT NULL DEFAULT 0, cleared INTEGER NOT NULL DEFAULT 0, locked INTEGER NOT NULL DEFAULT 0, pinned INTEGER NOT NULL DEFAULT 0,
        replies INTEGER NOT NULL DEFAULT 0, last INTEGER NOT NULL DEFAULT 0, lastpub TEXT NOT NULL DEFAULT '');
      CREATE INDEX IF NOT EXISTS by_talk ON posts (topic, state, last, n);
      CREATE INDEX IF NOT EXISTS by_area ON posts (topic, state, area, last, n);
      CREATE INDEX IF NOT EXISTS by_topic ON posts (topic, n);
      CREATE INDEX IF NOT EXISTS by_pub ON posts (pub, n);
      CREATE TABLE IF NOT EXISTS people (pub TEXT PRIMARY KEY, card TEXT NOT NULL DEFAULT '{}', pic TEXT NOT NULL DEFAULT '', agreed INTEGER NOT NULL DEFAULT 0, rest INTEGER NOT NULL DEFAULT 0);
      CREATE TABLE IF NOT EXISTS reacts (post TEXT NOT NULL, pub TEXT NOT NULL, e TEXT NOT NULL, PRIMARY KEY (post, pub, e)) WITHOUT ROWID;
      CREATE TABLE IF NOT EXISTS reports (post TEXT NOT NULL, by TEXT NOT NULL, place TEXT NOT NULL, why TEXT NOT NULL, at INTEGER NOT NULL, PRIMARY KEY (post, by)) WITHOUT ROWID;
      CREATE TABLE IF NOT EXISTS acts (kind TEXT NOT NULL, who TEXT NOT NULL, at INTEGER NOT NULL);
      CREATE INDEX IF NOT EXISTS by_act ON acts (kind, who, at);
      CREATE INDEX IF NOT EXISTS by_act_at ON acts (at);
      CREATE VIRTUAL TABLE IF NOT EXISTS words USING fts5(title, body, tokenize = 'porter unicode61 remove_diacritics 2');`);
  }
  rows(q, ...a) { return this.sql.exec(q, ...a).toArray(); }
  one(q, ...a) { return this.rows(q, ...a)[0] || null; }

  // ---- reading ---------------------------------------------------------------------------------------------------------------
  /** The people in these rows, each once: a card, and whether they have a photo to ask for. */
  cards(pubs) {
    const out = {}, list = [...new Set(pubs)].filter(Boolean);
    for (let i = 0; i < list.length; i += 50) {
      const some = list.slice(i, i + 50);
      for (const r of this.rows(`SELECT pub, card, pic <> '' AS face FROM people WHERE pub IN (${some.map(() => '?')})`, ...some)) out[r.pub] = { ...JSON.parse(r.card), ...(r.face ? { face: 1 } : {}) };
    }
    return out;
  }
  faces(pubs) {
    if (!pubs.length) return {};
    return Object.fromEntries(this.rows(`SELECT pub, pic FROM people WHERE pic <> '' AND pub IN (${pubs.map(() => '?')})`, ...pubs).map((r) => [r.pub, r.pic]));
  }
  areas() {
    const areas = Object.fromEntries([...AREAS].map((a) => [a, { topics: 0, at: 0 }]));
    for (const r of this.rows(`SELECT area, COUNT(*) AS topics, MAX(last) AS at FROM posts WHERE topic = '' AND state = ${UP} GROUP BY area`)) if (areas[r.area]) areas[r.area] = { topics: r.topics, at: r.at };
    return { areas };
  }
  brief(r) { return { id: r.id, area: r.area, title: r.title, line: short(r.body), pub: r.pub, at: r.at, replies: r.replies, last: r.last, lastpub: r.lastpub, ...(r.pinned ? { pinned: 1 } : {}), ...(r.locked ? { locked: 1 } : {}) }; }
  list({ area, sort, before }) {
    const where = `topic = '' AND state = ${UP}${area ? ' AND area = ?' : ''}`, args = area ? [area] : [], [x, n] = before.split('.').map(Number);
    const from = Number.isFinite(x) && Number.isFinite(n) && before, by = sort === 'new' ? 'n' : 'last';
    const some = this.rows(`SELECT * FROM posts WHERE ${where} AND pinned = 0${from ? (by === 'n' ? ' AND n < ?' : ' AND (last, n) < (?, ?)') : ''} ORDER BY ${by === 'n' ? 'n DESC' : 'last DESC, n DESC'} LIMIT ${PAGE + 1}`, ...args, ...(from ? (by === 'n' ? [n] : [x, n]) : []));
    const more = some.length > PAGE ? (some.pop(), `${some.at(-1).last}.${some.at(-1).n}`) : '';
    const pinned = from ? [] : this.rows(`SELECT * FROM posts WHERE ${where} AND pinned > 0 ORDER BY pinned DESC LIMIT 10`, ...args);
    const topics = [...pinned, ...some];
    return { topics: topics.map((r) => this.brief(r)), people: this.cards(topics.flatMap((r) => [r.pub, r.lastpub])), more };
  }
  topic({ id, after, me }) {
    const t = this.one(`SELECT * FROM posts WHERE id = ? AND topic = ''`, id);
    if (!t || (t.state === GONE && !t.replies)) return no('nobody', 404);
    if (t.state === RESTING) return no('resting', 410);
    const some = this.rows('SELECT * FROM posts WHERE topic = ? AND n > ? ORDER BY n LIMIT ?', id, after, ANSWERS + 1);
    const more = some.length > ANSWERS ? (some.pop(), some.at(-1).n) : 0, all = after ? some : [t, ...some], marks = this.marks(all.map((r) => r.id), me);
    // (an answer that is resting or gone keeps its place, without its words or whose it was)
    const post = (r) => (r.state !== UP ? { id: r.id, at: r.at, gone: r.state } : { id: r.id, body: r.body, pub: r.pub, at: r.at, ...(r.edited ? { edited: r.edited } : {}), ...(r.re ? { re: r.re } : {}), reacts: marks[r.id] || {} });
    return { ...this.brief(t), ...(t.state !== UP ? { line: '', pub: '', gone: 1 } : {}), post: after ? undefined : post(t), answers: some.map(post), upto: some.at(-1)?.n || after, people: this.cards(all.filter((r) => r.state === UP).map((r) => r.pub)), more };
  }
  /** Reactions on these posts: { post: { love: [how many, whether `me` is one of them] } } */
  marks(ids, me = '') {
    const out = {};
    for (let i = 0; i < ids.length; i += 50) {
      const some = ids.slice(i, i + 50);
      for (const r of this.rows(`SELECT post, e, COUNT(*) AS n, MAX(pub = ?) AS mine FROM reacts WHERE post IN (${some.map(() => '?')}) GROUP BY post, e`, me, ...some)) (out[r.post] ||= {})[r.e] = [r.n, r.mine];
    }
    return out;
  }
  find(q) {
    // (each word as it is, in quotes, so nothing in it is taken as a search command; the last one may be half written)
    const words = q.replace(/["*]/g, ' ').split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).slice(0, 8);
    if (!words.length) return { found: [], people: {} };
    const match = words.map((w, i) => `"${w}"${i === words.length - 1 ? '*' : ''}`).join(' ');
    const hits = this.rows(`SELECT p.*, snippet(words, 1, '', '', '…', 24) AS bit FROM words JOIN posts p ON p.n = words.rowid WHERE words MATCH ? AND p.state = ${UP} ORDER BY bm25(words, 6.0, 1.0) LIMIT 30`, match);
    return this.found(hits);
  }
  by(pub) { return this.found(this.rows(`SELECT * FROM posts WHERE pub = ? AND state = ${UP} ORDER BY n DESC LIMIT 40`, pub)); }
  found(hits) {
    const heads = {}, ids = [...new Set(hits.map((h) => h.topic).filter(Boolean))];
    if (ids.length) for (const t of this.rows(`SELECT id, title, area, state FROM posts WHERE id IN (${ids.map(() => '?')})`, ...ids)) heads[t.id] = t;
    const found = hits.map((h) => { const t = h.topic ? heads[h.topic] : h; return !t || t.state === RESTING ? null : { id: h.id, topic: t.id, title: t.title, area: t.area, answer: !!h.topic, line: h.bit == null ? short(h.body) : String(h.bit).replace(/\s+/g, ' '), pub: h.pub, at: h.at }; }).filter(Boolean);
    return { found, people: this.cards(found.map((f) => f.pub)) };
  }
  news(ids) {
    const at = this.one(`SELECT MAX(last) AS at FROM posts WHERE topic = '' AND state = ${UP}`)?.at || 0;
    return { at, topics: ids.length ? this.rows(`SELECT id, title, last, lastpub, replies FROM posts WHERE topic = '' AND state = ${UP} AND id IN (${ids.map(() => '?')})`, ...ids) : [] };
  }

  // ---- writing ---------------------------------------------------------------------------------------------------------------
  /** Whether someone may do this now, counting it when they may. */
  allow(kind, me) {
    const now = Date.now();
    this.sql.exec('DELETE FROM acts WHERE at < ?', now - DAY);
    for (const [ms, mine, here] of LIMITS[kind]) {
      if (this.one('SELECT COUNT(*) AS c FROM acts WHERE kind = ? AND who = ? AND at > ?', kind, me.pub, now - ms).c >= mine) return false;
      if (this.one('SELECT COUNT(*) AS c FROM acts WHERE kind = ? AND who = ? AND at > ?', kind, '@' + me.place, now - ms).c >= here) return false;
    }
    this.sql.exec('INSERT INTO acts (kind, who, at) VALUES (?, ?, ?), (?, ?, ?)', kind, me.pub, now, kind, '@' + me.place, now);
    return true;
  }
  /** What stops someone writing: not agreed yet, resting, or too much at once. Keeps their card when nothing does. */
  writer(kind, me, agree) {
    const p = this.one('SELECT agreed, rest FROM people WHERE pub = ?', me.pub), now = Date.now();
    if (!p?.agreed && !agree) return no('agree', 428);
    if (p?.rest > now) return no('resting', 403, { until: p.rest });
    if (!this.allow(kind, me)) return no('slow', 429);
    this.sql.exec('INSERT INTO people (pub, card, pic, agreed) VALUES (?, ?, ?, ?) ON CONFLICT (pub) DO UPDATE SET card = excluded.card, pic = excluded.pic, agreed = CASE WHEN agreed > 0 THEN agreed ELSE excluded.agreed END', me.pub, JSON.stringify(me.card), me.pic, now);
    return null;
  }
  index(n, title, body) { this.sql.exec('INSERT INTO words (rowid, title, body) VALUES (?, ?, ?)', n, title, body); }
  unindex(n) { this.sql.exec('DELETE FROM words WHERE rowid = ?', n); }

  post(me, { id, area, title, body, agree }) {
    if (!area || title.length < TITLE[0] || !body) return no('words');
    const was = id && this.one('SELECT pub FROM posts WHERE id = ?', id);
    if (was) return was.pub === me.pub ? { ok: true, id } : no('words'); // (sent twice, when the first answer got lost)
    const stop = this.writer('post', me, agree);
    if (stop) return stop;
    const at = Date.now(); id ||= newId();
    const { n } = this.one('INSERT INTO posts (id, area, title, body, pub, at, last, lastpub) VALUES (?, ?, ?, ?, ?, ?, ?, ?) RETURNING n', id, area, title, body, me.pub, at, at, me.pub);
    this.index(n, title, body);
    return { ok: true, id };
  }
  async reply(me, { id, topic, re, body, agree }) {
    const t = this.one(`SELECT * FROM posts WHERE id = ? AND topic = ''`, topic);
    if (!body) return no('words');
    if (!t || t.state === RESTING || (t.state === GONE && !t.replies)) return no('nobody', 404);
    const was = id && this.one('SELECT pub FROM posts WHERE id = ?', id);
    if (was) return was.pub === me.pub ? { ok: true, id } : no('words');
    if (t.locked && !me.keeper) return no('closed', 403);
    if (t.replies >= TOPIC_MAX) return no('full', 403);
    const to = re && this.one(`SELECT pub FROM posts WHERE id = ? AND topic = ? AND state = ${UP}`, re, topic);
    const stop = this.writer('reply', me, agree);
    if (stop) return stop;
    const at = Date.now(); id ||= newId();
    const { n } = this.one('INSERT INTO posts (id, topic, body, pub, re, at) VALUES (?, ?, ?, ?, ?, ?) RETURNING n', id, topic, body, me.pub, to ? re : '', at);
    this.index(n, '', body);
    this.count(topic);
    // whoever started the topic, and whoever is being answered, if they asked the Garden Bell to ring for it
    for (const pub of new Set([t.state === UP ? t.pub : '', to?.pub || ''])) if (pub && pub !== me.pub) await this.ring(pub, me, topic);
    return { ok: true, id, n };
  }
  async ring(to, me, topic) {
    try { await this.env.BELL.get(this.env.BELL.idFromName('bell')).answered({ to, from: me.card?.name || 'Someone', pub: me.pub, topic }); } catch (e) { console.error('bell', e?.message); }
  }
  /** A topic's count and last answer, worked out again. */
  count(topic) {
    const last = this.one(`SELECT at, pub FROM posts WHERE topic = ? AND state = ${UP} ORDER BY n DESC LIMIT 1`, topic);
    this.sql.exec(`UPDATE posts SET replies = (SELECT COUNT(*) FROM posts r WHERE r.topic = ? AND r.state = ${UP}), last = COALESCE(?, at), lastpub = COALESCE(?, pub) WHERE id = ?`, topic, last?.at ?? null, last?.pub ?? null, topic);
  }
  edit(me, { id, title, body }) {
    const p = this.one('SELECT * FROM posts WHERE id = ?', id), head = p?.topic === '';
    if (!p || p.pub !== me.pub || p.state !== UP) return no('not yours', 403);
    if (!body || (head && title.length < TITLE[0])) return no('words');
    if (this.one('SELECT rest FROM people WHERE pub = ?', me.pub)?.rest > Date.now()) return no('resting', 403);
    if ((head ? p : this.one('SELECT locked FROM posts WHERE id = ?', p.topic))?.locked && !me.keeper) return no('closed', 403);
    if (!this.allow('react', me)) return no('slow', 429);
    body = body.slice(0, head ? BODY : REPLY);
    this.sql.exec('UPDATE posts SET title = ?, body = ?, edited = ? WHERE id = ?', head ? title : '', body, Date.now(), id);
    this.unindex(p.n); this.index(p.n, head ? title : '', body);
    return { ok: true };
  }
  /** Takes a post's words away for good. A topic others have answered keeps its place, without its first words. */
  clear(p) {
    this.unindex(p.n);
    this.sql.exec('DELETE FROM reacts WHERE post = ?', p.id);
    this.sql.exec('DELETE FROM reports WHERE post = ?', p.id);
    if (p.topic === '' && !p.replies) return this.erase(p.id);
    this.sql.exec(`UPDATE posts SET state = ${GONE}, title = ?, body = '', pub = '', edited = 0, pinned = 0 WHERE id = ?`, p.topic === '' ? 'A topic taken back' : '', p.id);
    this.count(p.topic || p.id);
    // (a topic already taken back, whose last answer has gone too)
    if (p.topic && this.one(`SELECT 1 FROM posts WHERE id = ? AND state = ${GONE} AND replies = 0`, p.topic)) this.erase(p.topic);
  }
  /** A whole topic, with whatever is left under it. */
  erase(id) {
    for (const r of this.rows('SELECT n, id FROM posts WHERE id = ? OR topic = ?', id, id)) {
      this.unindex(r.n);
      this.sql.exec('DELETE FROM reacts WHERE post = ?', r.id);
      this.sql.exec('DELETE FROM reports WHERE post = ?', r.id);
    }
    this.sql.exec('DELETE FROM posts WHERE id = ? OR topic = ?', id, id);
  }
  drop(me, id) {
    const p = this.one('SELECT * FROM posts WHERE id = ?', id);
    if (!p || p.pub !== me.pub) return no('not yours', 403);
    this.clear(p);
    return { ok: true };
  }
  react(me, { id, e, on }) {
    const p = this.one(`SELECT id FROM posts WHERE id = ? AND state = ${UP}`, id);
    if (!p) return no('nobody', 404);
    if (this.one('SELECT rest FROM people WHERE pub = ?', me.pub)?.rest > Date.now()) return no('resting', 403);
    if (!this.allow('react', me)) return no('slow', 429);
    this.sql.exec(on ? 'INSERT OR IGNORE INTO reacts (post, pub, e) VALUES (?, ?, ?)' : 'DELETE FROM reacts WHERE post = ? AND pub = ? AND e = ?', id, me.pub, e);
    return { ok: true, reacts: this.marks([id], me.pub)[id] || {} };
  }
  me(me) {
    const p = this.one('SELECT agreed, rest FROM people WHERE pub = ?', me.pub);
    return { agreed: !!p?.agreed, rest: p?.rest > Date.now() ? p.rest : 0, ...(me.keeper ? { keeper: true, waiting: this.one('SELECT COUNT(DISTINCT post) AS c FROM reports').c } : {}) };
  }
  /** Everything someone wrote, and what the forum knows of them, taken away. (A rest stays, so leaving doesn't end it.) */
  forget(me) {
    for (const { id } of this.rows('SELECT id FROM posts WHERE pub = ? ORDER BY n DESC', me.pub)) { const p = this.one('SELECT * FROM posts WHERE id = ?', id); if (p) this.clear(p); }
    this.sql.exec('DELETE FROM reacts WHERE pub = ?', me.pub);
    const rest = this.one('SELECT rest FROM people WHERE pub = ?', me.pub)?.rest || 0;
    if (rest > Date.now()) this.sql.exec(`UPDATE people SET card = '{}', pic = '', agreed = 0 WHERE pub = ?`, me.pub);
    else this.sql.exec('DELETE FROM people WHERE pub = ?', me.pub);
    return { ok: true };
  }

  // ---- looking after it --------------------------------------------------------------------------------------------------------
  report(me, { id, why, places }) {
    const p = this.one(`SELECT * FROM posts WHERE id = ? AND state <> ${GONE}`, id), now = Date.now();
    if (!p || p.pub === me.pub) return no('nobody', 404);
    if (!this.allow('report', me)) return no('slow', 429);
    this.sql.exec('INSERT OR REPLACE INTO reports (post, by, place, why, at) VALUES (?, ?, ?, ?, ?)', id, me.pub, me.place, why, now);
    const n = this.one('SELECT COUNT(*) AS people, COUNT(DISTINCT place) AS places FROM reports WHERE post = ?', id);
    if (p.state !== UP || p.cleared || n.people < 3 || n.places < places) return { ok: true };
    this.sql.exec(`UPDATE posts SET state = ${RESTING} WHERE id = ?`, id);
    this.sql.exec('UPDATE people SET rest = MAX(rest, ?) WHERE pub = ?', now + DAY, p.pub);
    if (p.topic) this.count(p.topic);
    return { ok: true, rested: true };
  }
  /** What waits for a keeper: reported posts with their words and why, and who is resting. */
  waiting() { return this.one('SELECT COUNT(DISTINCT r.post) AS c FROM reports r JOIN posts p ON p.id = r.post').c; }
  desk() {
    const list = this.rows('SELECT p.*, r.c, r.whys, r.at AS told FROM (SELECT post, COUNT(*) AS c, GROUP_CONCAT(why) AS whys, MAX(at) AS at FROM reports GROUP BY post ORDER BY at DESC LIMIT 60) r JOIN posts p ON p.id = r.post ORDER BY p.state DESC, r.at DESC');
    const resting = this.rows('SELECT pub, card, rest FROM people WHERE rest > ? ORDER BY rest DESC LIMIT 60', Date.now());
    return {
      reports: list.map((p) => ({ id: p.id, topic: p.topic || p.id, title: p.title, body: p.body, pub: p.pub, at: p.at, resting: p.state === RESTING, people: p.c, whys: [...new Set(p.whys.split(','))], told: p.told })),
      resting: resting.map((r) => ({ pub: r.pub, until: r.rest, card: JSON.parse(r.card) })),
      people: this.cards(list.map((p) => p.pub)),
    };
  }
  keep(me, { id, pub, do: what, area, days }) {
    if (what === 'rest' || what === 'wake') {
      if (!pub || pub === me.pub) return no('who');
      const until = what === 'wake' ? 0 : Date.now() + Math.max(1, Math.min(3650, days || 1)) * DAY;
      this.sql.exec('INSERT INTO people (pub, rest) VALUES (?, ?) ON CONFLICT (pub) DO UPDATE SET rest = excluded.rest', pub, until);
      return { ok: true, until };
    }
    const p = this.one(`SELECT * FROM posts WHERE id = ? AND state <> ${GONE}`, id);
    if (!p) return no('nobody', 404);
    const head = p.topic === '';
    if (what === 'remove') this.clear(p);
    else if (what === 'back') {
      this.sql.exec(`UPDATE posts SET state = ${UP}, cleared = 1 WHERE id = ?`, id);
      this.sql.exec('DELETE FROM reports WHERE post = ?', id);
      this.sql.exec('UPDATE people SET rest = 0 WHERE pub = ? AND rest <= ?', p.pub, Date.now() + DAY); // (the day's rest that the reports gave)
      if (!head) this.count(p.topic);
    } else if (head && (what === 'pin' || what === 'unpin')) this.sql.exec('UPDATE posts SET pinned = ? WHERE id = ?', what === 'pin' ? Date.now() : 0, id);
    else if (head && (what === 'close' || what === 'open')) this.sql.exec('UPDATE posts SET locked = ? WHERE id = ?', what === 'close' ? 1 : 0, id);
    else if (head && what === 'move' && area) this.sql.exec('UPDATE posts SET area = ? WHERE id = ?', area, id);
    else return no('what');
    return { ok: true };
  }
}
