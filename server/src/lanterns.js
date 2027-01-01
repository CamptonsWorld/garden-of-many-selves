// The Night of Lanterns: one sky that every page and every copy of the island shares.
//
//   GET  /lanterns?night=<id>&since=<n>   how many lanterns are up, and the ones after the nth (colour and time, never whose)
//   POST /lanterns                        let one go: { night, c } signed like a knock on a door (garden-door/v1|/lanterns|…)
//
// Each night (lantern-nights.json) is its own Sky object. A key may let one lantern go in a night, and one connection forty,
// because keys are free to make. To tell, the sky keeps a hash of the key for that night and of the place for that day; both
// are erased when the night closes, and only colours and times stay. What someone writes on a lantern is never sent here.
// The rehearsal sky is always open, lets a key go again after a minute, and forgets each lantern after an hour.
import { DurableObject } from 'cloudflare:workers';
import { nights } from '../../lantern-nights.json';

export const REHEARSAL = 'rehearsal';
const COLOURS = 6, FROM_ONE_PLACE = 40, LAST = 400, HOUR = 3600e3, AGAIN = 60e3, MOST = 50000;

/** Which night this is, when there is such a night: { id, opens, closes } in milliseconds. */
export function nightOf(id, env) {
  if (id === REHEARSAL) return { id, opens: 0, closes: Infinity };
  // (a test server has three nights of its own)
  const now = Date.now(), tests = env.LANTERN_TEST ? { 'test-soon': [now + HOUR, now + 2 * HOUR], 'test-open': [now - HOUR, now + HOUR], 'test-over': [now - 2 * HOUR, now - HOUR] } : {};
  if (Object.hasOwn(tests, id)) return { id, opens: tests[id][0], closes: tests[id][1] };
  const n = nights.find((x) => x.id === id);
  return n ? { id, opens: Date.parse(n.opens), closes: Date.parse(n.closes) } : null;
}

export class Sky extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    this.sql.exec('CREATE TABLE IF NOT EXISTS up (n INTEGER PRIMARY KEY AUTOINCREMENT, at INTEGER NOT NULL, c INTEGER NOT NULL)');
    this.sql.exec('CREATE TABLE IF NOT EXISTS who (k TEXT PRIMARY KEY, at INTEGER NOT NULL)');
    this.sql.exec('CREATE TABLE IF NOT EXISTS place (k TEXT PRIMARY KEY, many INTEGER NOT NULL)');
  }
  /** The sky as it is: `count` up, and the lanterns after the nth, at most the last 400 of them, oldest first. */
  look(night, since = 0) {
    const old = night.id === REHEARSAL ? Date.now() - HOUR : 0;
    // (a night's count is kept in memory: counting every lantern at each look would read the whole sky each time)
    if (old || this.count == null) this.count = this.sql.exec('SELECT COUNT(*) AS n FROM up WHERE at > ?', old).one().n;
    const up = this.sql.exec('SELECT n, at, c FROM up WHERE n > ? AND at > ? ORDER BY n DESC LIMIT ?', since, old, LAST).toArray().reverse();
    return { night: night.id, now: Date.now(), count: this.count, up: up.map((l) => [l.n, l.at, l.c]) };
  }
  async let(night, who, place, c) {
    const now = Date.now(), practice = night.id === REHEARSAL;
    if (practice) { this.sql.exec('DELETE FROM up WHERE at <= ?', now - HOUR); this.sql.exec('DELETE FROM who WHERE at <= ?', now - AGAIN); }
    const had = this.sql.exec('SELECT at FROM who WHERE k = ?', who).toArray()[0];
    if (had) return { error: practice ? 'wait' : 'already' };
    const many = place ? this.sql.exec('SELECT many FROM place WHERE k = ?', place).toArray()[0]?.many || 0 : 0;
    if (many >= FROM_ONE_PLACE || this.look(night, MOST * 9).count >= MOST) return { error: 'many' };
    const { n } = this.sql.exec('INSERT INTO up (at, c) VALUES (?, ?) RETURNING n', now, c).one();
    this.sql.exec('INSERT INTO who (k, at) VALUES (?, ?)', who, now);
    this.count++;
    if (place) this.sql.exec('INSERT INTO place (k, many) VALUES (?, 1) ON CONFLICT (k) DO UPDATE SET many = many + 1', place);
    await this.ctx.storage.put('practice', practice);
    if ((await this.ctx.storage.getAlarm()) == null) await this.ctx.storage.setAlarm(practice ? now + HOUR + 1000 : night.closes + HOUR);
    return { ok: true, n, at: now };
  }
  /** A night that has closed forgets who came. The rehearsal sky clears itself every hour. */
  async alarm() {
    this.sql.exec('DELETE FROM who'); this.sql.exec('DELETE FROM place');
    if (!(await this.ctx.storage.get('practice'))) return;
    this.sql.exec('DELETE FROM up WHERE at <= ?', Date.now() - HOUR);
    if (this.sql.exec('SELECT n FROM up LIMIT 1').toArray().length) await this.ctx.storage.setAlarm(Date.now() + HOUR);
  }
}
const sky = (env, id) => env.SKY.get(env.SKY.idFromName(id));

/** The two requests. `tools` are index.js's own: how it answers, checks a signature and hashes. */
export async function lanterns(request, env, url, cors, { json, signed, hashed, placeOf }) {
  if (!cors['access-control-allow-origin']) return json({ error: 'this page may not see the lanterns' }, 403);
  const fresh = { ...cors, 'cache-control': 'no-store' };
  if (request.method === 'GET') {
    const night = nightOf(url.searchParams.get('night') || '', env), since = Math.max(0, Math.floor(Number(url.searchParams.get('since')) || 0));
    return night ? json(await sky(env, night.id).look(night, since), 200, fresh) : json({ error: 'no such night' }, 404, cors);
  }
  if (request.method !== 'POST') return json({ error: 'not here' }, 405, cors);
  let body;
  try { body = JSON.parse(await request.text()); } catch { return json({ error: 'not json' }, 400, cors); }
  const signer = await signed(body, '/lanterns');
  if (!signer) return json({ error: 'not signed' }, 401, cors);
  const night = nightOf(String(signer.data.night || ''), env), c = signer.data.c, now = Date.now();
  if (!night) return json({ error: 'no such night' }, 404, cors);
  if (!Number.isInteger(c) || c < 0 || c >= COLOURS) return json({ error: 'colour' }, 400, cors);
  if (now < night.opens || now >= night.closes) return json({ error: now < night.opens ? 'early' : 'over' }, 409, cors);
  const r = await sky(env, night.id).let(night, (await hashed(`garden-lantern|${night.id}|${signer.pub}`)).slice(0, 24), await placeOf(request), c);
  return json(r, r.ok ? 200 : 429, fresh);
}
