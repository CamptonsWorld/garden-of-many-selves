// Looking after the Garden: who may moderate the chats and the forum, what people have reported, and who is resting.
//
// The team's board is the Garden's desk (../../desk/, its own Worker). It reaches this one by a service binding to `Keeping`, which has
// no address on the internet. The desk decides who is on the team; here we only keep which Garden profile (public key) is theirs, so the
// same person has the moderators' buttons inside Garden Chat and the forum.
//
//   POST /care/join { code }   a moderator ties their Garden profile to their place on the team, with a one-time code the desk made (signed)
//
// Someone asked to rest can read but not write, in every open chat and in the forum. Their friends and private circles stay open to them.
import { DurableObject, WorkerEntrypoint } from 'cloudflare:workers';

/** The chats open to everyone: each is one circle of Garden Chat with moderators, more seats and a longer memory. */
export const OPENS = { open: 'The Campfire Circle', cafe: 'The Cosmic Cafe' };
export const isMain = (room) => /^chat~(open|cafe)~/.test(room || '');
/** The live talk beside a forum topic (circle topic-<id>): anyone who reads the topic may come, so it has no host and no photos. */
export const isTalk = (room) => /^chat~topic-[a-z0-9]{10}~/.test(room || '');
/** Anyone may come in, so moderators look after it. */
export const isOpen = (room) => isMain(room) || isTalk(room);

const PUB = /^[A-Za-z0-9_-]{43}$/, DAY = 864e5, TICKET = DAY, LONGEST = 3650;
const COPIES = 3; // (a full room opens another copy of itself: how many of each we look into)
const KEEP = { done: 30, open: 180, log: 365 }; // (days)
const b64u = (b) => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const hashOf = async (s) => b64u(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(String(s))));
const newId = () => [...crypto.getRandomValues(new Uint8Array(12))].map((b) => 'abcdefghijklmnopqrstuvwxyz0123456789'[b % 36]).join('');
const word = (v, n) => String(v ?? '').replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);
export const care = (env) => env.CARE.get(env.CARE.idFromName('care'));
const roomOf = (env, name) => env.ROOMS.get(env.ROOMS.idFromName(name)), forumOf = (env) => env.FORUM.get(env.FORUM.idFromName('forum'));
/** What a place is called on the board. A private circle's own code is never shown there: it would let a moderator walk in. */
const called = (room) => OPENS[room.split('~')[1]] || (isTalk(room) ? 'A talk beside a topic' : 'A private circle');

export class Care extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    this.sql.exec(`
      CREATE TABLE IF NOT EXISTS keepers (pub TEXT PRIMARY KEY, member TEXT NOT NULL, name TEXT NOT NULL, garden TEXT NOT NULL, at INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS tickets (hash TEXT PRIMARY KEY, member TEXT NOT NULL, name TEXT NOT NULL, until INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS reports (id TEXT PRIMARY KEY, room TEXT NOT NULL, msg TEXT NOT NULL, pub TEXT NOT NULL, name TEXT NOT NULL, said TEXT NOT NULL, photo INTEGER NOT NULL, by TEXT NOT NULL, why TEXT NOT NULL, at INTEGER NOT NULL, done INTEGER NOT NULL DEFAULT 0);
      CREATE INDEX IF NOT EXISTS waiting ON reports (done, at);
      CREATE TABLE IF NOT EXISTS resting (pub TEXT PRIMARY KEY, name TEXT NOT NULL, until INTEGER NOT NULL, by TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS log (at INTEGER NOT NULL, who TEXT NOT NULL, what TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS settings (k TEXT PRIMARY KEY, v TEXT NOT NULL);`);
    ctx.blockConcurrencyWhile(async () => { if ((await ctx.storage.getAlarm()) === null) await ctx.storage.setAlarm(Date.now() + DAY); });
  }
  /** Once a day, lets go of what has had its time (privacy.html gives the same numbers). */
  async alarm() {
    const now = Date.now();
    this.sql.exec('DELETE FROM reports WHERE (done > 0 AND done < ?) OR at < ?', now - KEEP.done * DAY, now - KEEP.open * DAY);
    this.sql.exec('DELETE FROM log WHERE at < ?', now - KEEP.log * DAY);
    this.sql.exec('DELETE FROM tickets WHERE until < ?', now);
    this.sql.exec('DELETE FROM resting WHERE until < ?', now);
    await this.ctx.storage.setAlarm(now + DAY);
  }
  rows(q, ...a) { return this.sql.exec(q, ...a).toArray(); }
  one(q, ...a) { return this.rows(q, ...a)[0] || null; }
  log(who, what) { this.sql.exec('INSERT INTO log VALUES (?, ?, ?)', Date.now(), who, what); }
  /** { photos, paused }: what the open chats allow now. Photos follow OPEN_PHOTOS (wrangler.jsonc) until someone on the team changes them. */
  rules() {
    const s = Object.fromEntries(this.rows('SELECT k, v FROM settings').map((r) => [r.k, JSON.parse(r.v)]));
    return { photos: s.photos ?? this.env.OPEN_PHOTOS === 'yes', paused: s.paused === true };
  }
  keeper(pub) { return this.one('SELECT member, name FROM keepers WHERE pub = ?', pub); }
  /** What an open room needs to know about someone coming in. */
  about(pub) { return { mod: !!this.keeper(pub), rest: this.one('SELECT until FROM resting WHERE pub = ? AND until > ?', pub, Date.now())?.until || 0, rules: this.rules() }; }

  // ---- the team's Garden profiles ---------------------------------------------------------------------------------------------
  async ticket({ member, name }) {
    const code = b64u(crypto.getRandomValues(new Uint8Array(24)));
    this.sql.exec('DELETE FROM tickets WHERE until < ? OR member = ?', Date.now(), member);
    this.sql.exec('INSERT INTO tickets VALUES (?, ?, ?, ?)', await hashOf(code), member, word(name, 40), Date.now() + TICKET);
    return { code };
  }
  async join({ pub, code, garden }) {
    const hash = await hashOf(code), t = this.one('SELECT * FROM tickets WHERE hash = ? AND until > ?', hash, Date.now());
    if (!t) return { error: 'code', status: 403 };
    this.sql.exec('DELETE FROM tickets WHERE hash = ?', hash);
    // (one profile each: a new one takes the place of the last)
    this.sql.exec('DELETE FROM keepers WHERE member = ? OR pub = ?', t.member, pub);
    this.sql.exec('INSERT INTO keepers VALUES (?, ?, ?, ?, ?)', pub, t.member, t.name, word(garden, 40), Date.now());
    this.sql.exec('DELETE FROM resting WHERE pub = ?', pub);
    this.log(t.name, 'can now moderate inside the Garden');
    await this.changed([pub]);
    return { ok: true, name: t.name };
  }
  /** Someone has left the team, or asked to untie their profile. */
  async untie(member) {
    const pubs = this.rows('SELECT pub FROM keepers WHERE member = ?', member).map((r) => r.pub);
    this.sql.exec('DELETE FROM tickets WHERE member = ?', member);
    this.sql.exec('DELETE FROM keepers WHERE member = ?', member);
    await this.changed(pubs);
    return { ok: true };
  }
  /** Tells the open rooms, so buttons come and go without anyone opening the page again. */
  async changed(pubs = []) {
    const who = Object.fromEntries(pubs.map((p) => [p, !!this.keeper(p)])), rules = this.rules();
    await this.each((room, name) => room.heed(name, rules, who));
  }
  async each(run) { return Promise.all(Object.keys(OPENS).flatMap((c) => Array.from({ length: COPIES }, (_, i) => `chat~${c}~${i + 1}`)).map(async (name) => { try { return await run(roomOf(this.env, name), name); } catch (e) { console.error('room', e?.message); return null; } })); }

  // ---- reports from the chats (the forum keeps its own) ---------------------------------------------------------------------------
  report({ room, msg, pub, name, said, photo, by, why }) {
    const now = Date.now();
    if (this.one('SELECT 1 FROM reports WHERE room = ? AND msg = ? AND pub = ? AND by = ? AND done = 0', room, msg, pub, by)) return;
    if (this.one('SELECT COUNT(*) AS n FROM reports WHERE done = 0').n >= 2000) return;
    this.sql.exec('INSERT INTO reports VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0)', newId(), room, msg, pub, word(name, 40), String(said || '').slice(0, 1000), photo ? 1 : 0, by, why, now);
  }
  /** Chat reports that wait, several about the same words as one. Never who sent them. */
  waiting() {
    const groups = new Map();
    for (const r of this.rows('SELECT * FROM reports WHERE done = 0 ORDER BY at DESC LIMIT 400')) {
      const k = `${r.room}|${r.msg || r.pub}|${r.pub}`, g = groups.get(k);
      if (g) { g.by.add(r.by); g.whys.add(r.why); } else groups.set(k, { id: r.id, from: 'chat', place: called(r.room), open: isOpen(r.room), pub: r.pub, name: r.name, said: r.said, photo: !!r.photo, msg: !!r.msg, at: r.at, by: new Set([r.by]), whys: new Set([r.why]) });
    }
    return [...groups.values()].slice(0, 100).map(({ by, whys, ...g }) => ({ ...g, people: by.size, whys: [...whys] }));
  }
  async count() { return this.waiting().length + (await forumOf(this.env).waiting()); }

  // ---- what moderators do. `who` is their name, for the record -----------------------------------------------------------------------
  async act(who, x) {
    const pub = PUB.test(x.pub || '') ? x.pub : '', days = Math.max(1, Math.min(LONGEST, Number(x.days) || 1));
    switch (x.do) {
      case 'rest': {
        if (!pub) return { error: 'who' };
        if (this.keeper(pub)) return { error: 'keeper' };
        const until = Date.now() + days * DAY, name = word(x.name, 40) || 'Someone';
        this.sql.exec('INSERT OR REPLACE INTO resting VALUES (?, ?, ?, ?)', pub, name, until, who);
        await forumOf(this.env).keep({ pub: '' }, { pub, do: 'rest', days });
        await this.each((room, n) => room.quiet(n, pub, until));
        this.log(who, `asked ${name} to rest for ${days === 1 ? 'a day' : days === LONGEST ? 'good' : `${days} days`}`);
        return { ok: true, until };
      }
      case 'wake': {
        if (!pub) return { error: 'who' };
        const name = this.one('SELECT name FROM resting WHERE pub = ?', pub)?.name || word(x.name, 40) || 'someone';
        this.sql.exec('DELETE FROM resting WHERE pub = ?', pub);
        await forumOf(this.env).keep({ pub: '' }, { pub, do: 'wake' });
        await this.each((room, n) => room.quiet(n, pub, 0));
        this.log(who, `let ${name} write again`);
        return { ok: true };
      }
      case 'down': { // a message, from the room itself or from the board's list of what was said
        if (!isOpen(x.room) || !/^[a-z0-9]{6,12}$/.test(x.id || '')) return { error: 'what' };
        const was = await roomOf(this.env, x.room).takeDown(x.room, x.id);
        if (!was) return { error: 'gone' };
        this.sql.exec('UPDATE reports SET done = ? WHERE room = ? AND msg = ? AND done = 0', Date.now(), x.room, x.id);
        this.log(who, `took down a message by ${was.name} in ${called(x.room)}`);
        return { ok: true };
      }
      case 'fine': case 'remove': { // a report, answered
        const r = this.one('SELECT * FROM reports WHERE id = ?', String(x.report || ''));
        if (!r || r.done) return { error: 'gone' };
        // (the message may have gone already, by its time or its writer's hand: the report is answered all the same)
        if (x.do === 'remove' && r.msg) await roomOf(this.env, r.room).takeDown(r.room, r.msg);
        this.sql.exec('UPDATE reports SET done = ? WHERE room = ? AND msg = ? AND pub = ? AND done = 0', Date.now(), r.room, r.msg, r.pub);
        this.log(who, x.do === 'remove' ? `took down a reported message by ${r.name || 'someone'} in ${called(r.room)}` : `looked at a report about ${r.name || 'someone'} in ${called(r.room)} and left it`);
        return { ok: true };
      }
      case 'forum': { // something in the forum: remove, back, pin, unpin, close, open, move
        const r = await forumOf(this.env).keep({ pub: '' }, { id: String(x.id || ''), pub: '', do: String(x.what || ''), area: String(x.area || '') });
        if (r.error) return { error: r.error === 'nobody' ? 'gone' : 'what' };
        this.log(who, `${{ remove: 'removed something', back: 'left a reported post up', pin: 'kept a topic at the top', unpin: 'took a topic off the top', close: 'closed a topic to answers', open: 'opened a topic to answers', move: 'moved a topic' }[x.what]} in the forum`);
        return { ok: true };
      }
      case 'group': { // a group at the fire, taken off the list anyone can see (the group itself stays, for those with its link)
        if (!/^[a-z0-9-]{3,40}$/.test(x.code || '') || OPENS[x.code]) return { error: 'what' };
        for (let i = 1; i <= COPIES; i++) await roomOf(this.env, `chat~${x.code}~${i}`).unlist(`chat~${x.code}~${i}`);
        this.log(who, 'took a group at the fire off the open list');
        return { ok: true };
      }
      case 'rules': {
        for (const k of ['photos', 'paused']) if (typeof x[k] === 'boolean') {
          this.sql.exec('INSERT OR REPLACE INTO settings VALUES (?, ?)', k, JSON.stringify(x[k]));
          this.log(who, k === 'photos' ? `turned photos in the open chats ${x[k] ? 'on' : 'off'}` : x[k] ? 'paused the open chats' : 'opened the chats again');
        }
        await this.changed();
        return { ok: true };
      }
    }
    return { error: 'what' };
  }

  /** Everything the board shows, in one answer. */
  async board() {
    const f = forumOf(this.env), now = Date.now();
    this.sql.exec('DELETE FROM resting WHERE until < ?', now);
    const [rooms, desk, list, areas, fires] = await Promise.all([this.each((room, name) => room.look(name)), f.desk(), f.list({ area: '', sort: 'talk', before: '' }), f.areas(), this.env.BOARD.get(this.env.BOARD.idFromName('board')).list()]);
    const mine = this.rows('SELECT pub, name, until, by FROM resting ORDER BY until DESC LIMIT 200'), had = new Set(mine.map((r) => r.pub));
    const name = (pub, from) => from[pub]?.name || from[pub]?.id || 'Someone';
    return {
      rules: this.rules(), chats: Object.entries(OPENS).map(([code, title]) => { const some = rooms.filter((r) => r?.room.startsWith(`chat~${code}~`)); return { code, title, here: some.reduce((n, r) => n + r.here, 0), said: some.flatMap((r) => r.said).sort((a, b) => b.at - a.at).slice(0, 60) }; }),
      reports: [...this.waiting(), ...desk.reports.map((r) => ({ id: r.id, from: 'forum', place: 'The Forum', open: true, topic: r.topic, pub: r.pub, name: name(r.pub, desk.people), title: r.title, said: r.body, at: r.told, people: r.people, whys: r.whys, hidden: r.resting, msg: true }))].sort((a, b) => b.at - a.at),
      // (the day's rest that three reports give is kept by the forum itself, so it joins the list here)
      resting: [...mine, ...desk.resting.filter((r) => !had.has(r.pub)).map((r) => ({ pub: r.pub, name: r.card.name || r.card.id || 'Someone', until: r.until, by: 'reports' }))],
      topics: list.topics.map((t) => ({ id: t.id, title: t.title, area: t.area, at: t.last, replies: t.replies, pinned: !!t.pinned, locked: !!t.locked, by: name(t.pub, list.people) })), posts: Object.values(areas.areas).reduce((n, a) => n + a.topics, 0),
      fires: fires.groups, keepers: this.rows('SELECT member, garden, at FROM keepers'), log: this.rows('SELECT at, who, what FROM log ORDER BY at DESC LIMIT 100'),
    };
  }
}

/** The desk's way in: only a Worker of the same Cloudflare account, bound to this by name, can call it. */
export class Keeping extends WorkerEntrypoint {
  board() { return care(this.env).board(); }
  count() { return care(this.env).count(); }
  act(who, x) { return care(this.env).act(word(who, 40) || 'The team', x || {}); }
  ticket(who) { return care(this.env).ticket(who); }
  untie(member) { return care(this.env).untie(String(member)); }
}

/** POST /care/join, from moderator.html. */
export async function joinCare(request, env, cors, { json, signed }) {
  if (request.method !== 'POST' || !cors['access-control-allow-origin']) return json({ error: 'not here' }, 405, cors);
  let body;
  try { body = JSON.parse(await request.text()); } catch { return json({ error: 'not json' }, 400, cors); }
  const who = await signed(body, '/care/join');
  if (!who) return json({ error: 'not signed' }, 401, cors);
  const r = await care(env).join({ pub: who.pub, code: String(who.data.code || ''), garden: who.data.name });
  return json(r, r.status || 200, { ...cors, 'cache-control': 'no-store' });
}
