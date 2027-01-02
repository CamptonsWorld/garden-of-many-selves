// The Garden Bell: notifications that ring only for people who asked for them.
//
// A browser that turns the bell on gives the Bell its push address (the browser's push service makes it, and only that
// browser can read what is sent to it) and what it wants rung:
//   - dawn and/or dusk, at the minute of the day it chose, in its own time zone;
//   - chat rooms it watches (Garden Chat circles), at most once every 10 minutes for each room;
//   - its private line to its own familiars (kin~…), when a familiar leaves a note;
//   - 'dm': when a friend writes to it while it's away (the room asks, and only for people who are friends on the server);
//   - 'forum': when someone answers its topic or its answer in the forum (the forum asks), at most once in 10 minutes a topic.
// The Bell never learns what anyone wrote in Daily Tending. When dawn or dusk is kept, the page only says "skip today's
// dawn", so the bell stays quiet. Chat bells carry who wrote and where, never the words.
//
// Everything lives in one Durable Object ("bell") with a small SQLite table, and its alarm wakes it for the next bell.
// The VAPID key (which shows push services that these bells come from the Garden) is made here on first use and kept in
// the Durable Object's storage, so no secret has to be set up anywhere.
import { DurableObject } from 'cloudflare:workers';

const enc = new TextEncoder();
const b64u = (bytes) => btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const fromB64u = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4)), (c) => c.charCodeAt(0));
const hex = (bytes) => [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, '0')).join('');
const concat = (...parts) => { const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0)); let i = 0; for (const p of parts) { out.set(p, i); i += p.length; } return out; };
const sha256 = async (data) => new Uint8Array(await crypto.subtle.digest('SHA-256', typeof data === 'string' ? enc.encode(data) : data));

export const PUB = /^[A-Za-z0-9_-]{43}$/, SIG = /^[A-Za-z0-9_-]{86}$/;
export const WATCH = /^(chat~[a-z0-9-]{3,40}|chat~open|kin~k[0-9a-f]{24}|dm|forum)$/; // (dm: when a friend writes to me; forum: when someone answers me there)
const P256DH = /^[A-Za-z0-9_-]{87}$/, AUTH = /^[A-Za-z0-9_-]{22}$/;
const QUIET_MIN = 10, WATCH_MAX = 10, BLOCKS = 12, BATCH = 100;
// The push services that browsers use. Anything else is refused (a test server may be allowed with BELL_TEST_PUSH).
const SERVICES = [/^fcm\.googleapis\.com$/, /^updates\.push\.services\.mozilla\.com$/, /^web\.push\.apple\.com$/, /^[a-z0-9-]+\.notify\.windows\.com$/, /^push\.services\.mozilla\.com$/];

/** The name of someone's private line to their familiars: kin~k + 24 hex of SHA-256(their public key). */
export async function kinCode(pub) { return 'k' + hex(await sha256(fromB64u(pub))).slice(0, 24); }

/** Whether a push address is one a browser's push service gave out. */
export function pushable(endpoint, testList = '') {
  let u;
  try { u = new URL(endpoint); } catch { return false; }
  if (endpoint.length > 600) return false;
  if (testList && testList.split(',').map((s) => s.trim()).filter(Boolean).some((t) => endpoint.startsWith(t))) return true;
  return u.protocol === 'https:' && !u.port && SERVICES.some((r) => r.test(u.hostname));
}

// ---- time: a minute of the day, in someone's own time zone ----------------------------------------------------------------
const zoneOK = (tz) => { try { new Intl.DateTimeFormat('en-US', { timeZone: tz }); return typeof tz === 'string' && tz.length < 60; } catch { return false; } };
function partsIn(tz, t) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' }).formatToParts(new Date(t)).map((x) => [x.type, x.value]));
  return { y: +p.year, mo: +p.month, d: +p.day, h: +p.hour % 24, mi: +p.minute, s: +p.second };
}
/** The local day (YYYY-MM-DD) in tz at time t. */
export function dayIn(tz, t) { const p = partsIn(tz, t); return `${p.y}-${String(p.mo).padStart(2, '0')}-${String(p.d).padStart(2, '0')}`; }
/** The next moment after `now` when it is `minute` (0–1439) o'clock in tz. */
export function nextAt(tz, minute, now = Date.now()) {
  const p = partsIn(tz, now);
  for (let add = 0; add < 3; add++) {
    const wall = Date.UTC(p.y, p.mo - 1, p.d + add, Math.floor(minute / 60), minute % 60);
    let t = wall;
    for (let i = 0; i < 3; i++) { const q = partsIn(tz, t); t = wall - (Date.UTC(q.y, q.mo - 1, q.d, q.h, q.mi, q.s) - t); }
    if (t > now + 30e3) return t;
  }
  return now + 864e5;
}

// ---- Web Push (RFC 8291 payload encryption, RFC 8292 VAPID) ------------------------------------------------------------------
async function hmac(key, data) { const k = await crypto.subtle.importKey('raw', key, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']); return new Uint8Array(await crypto.subtle.sign('HMAC', k, data)); }
/** Encrypts a payload for one browser (aes128gcm): what only that browser can open. */
export async function encrypt(payload, p256dh, auth) {
  const ua = fromB64u(p256dh), secret = fromB64u(auth);
  const mine = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
  const as = new Uint8Array(await crypto.subtle.exportKey('raw', mine.publicKey));
  const theirs = await crypto.subtle.importKey('raw', ua, { name: 'ECDH', namedCurve: 'P-256' }, false, []);
  const shared = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: theirs }, mine.privateKey, 256));
  const ikm = await hmac(await hmac(secret, shared), concat(enc.encode('WebPush: info\0'), ua, as, new Uint8Array([1])));
  const salt = crypto.getRandomValues(new Uint8Array(16)), prk = await hmac(salt, ikm);
  const cek = (await hmac(prk, concat(enc.encode('Content-Encoding: aes128gcm\0'), new Uint8Array([1])))).slice(0, 16);
  const nonce = (await hmac(prk, concat(enc.encode('Content-Encoding: nonce\0'), new Uint8Array([1])))).slice(0, 12);
  const key = await crypto.subtle.importKey('raw', cek, 'AES-GCM', false, ['encrypt']);
  const sealed = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce }, key, concat(enc.encode(payload), new Uint8Array([2]))));
  return concat(salt, new Uint8Array([0, 0, 16, 0]), new Uint8Array([as.length]), as, sealed);
}

export class Bell extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    this.sql.exec(`CREATE TABLE IF NOT EXISTS bells (
      id TEXT PRIMARY KEY, endpoint TEXT, p256dh TEXT, auth TEXT, tz TEXT, dawn INTEGER, dusk INTEGER,
      next_dawn INTEGER, next_dusk INTEGER, skip_dawn TEXT, skip_dusk TEXT, pub TEXT, blocks TEXT, made INTEGER, fails INTEGER DEFAULT 0)`);
    this.sql.exec('CREATE TABLE IF NOT EXISTS watches (id TEXT, room TEXT, rang INTEGER DEFAULT 0, PRIMARY KEY (id, room))');
    this.sql.exec('CREATE INDEX IF NOT EXISTS watches_room ON watches (room)');
    this.sql.exec('CREATE TABLE IF NOT EXISTS quiet (id TEXT, k TEXT, at INTEGER, PRIMARY KEY (id, k))');
  }

  // -- the VAPID key, made once
  async vapid() {
    if (this.key) return this.key;
    let jwk = await this.ctx.storage.get('vapid');
    if (!jwk) {
      const pair = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
      jwk = await crypto.subtle.exportKey('jwk', pair.privateKey);
      await this.ctx.storage.put('vapid', jwk);
    }
    const priv = await crypto.subtle.importKey('jwk', jwk, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
    const pub = b64u(concat(new Uint8Array([4]), fromB64u(jwk.x), fromB64u(jwk.y)));
    return (this.key = { priv, pub });
  }
  async publicKey() { return (await this.vapid()).pub; }

  /** Sends one bell. Returns the push service's answer (201 when it took it). */
  async push(row, data, { ttl = 3600, urgency = 'normal', topic = '' } = {}) {
    const { priv, pub } = await this.vapid(), aud = new URL(row.endpoint).origin;
    const head = b64u(enc.encode(JSON.stringify({ typ: 'JWT', alg: 'ES256' })));
    const claims = b64u(enc.encode(JSON.stringify({ aud, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: 'https://gardenofmanyselves.com' })));
    const sig = b64u(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, priv, enc.encode(`${head}.${claims}`)));
    const headers = { 'content-encoding': 'aes128gcm', 'content-type': 'application/octet-stream', ttl: String(ttl), urgency, authorization: `vapid t=${head}.${claims}.${sig}, k=${pub}` };
    if (topic) headers.topic = topic;
    let status = 0;
    try { status = (await fetch(row.endpoint, { method: 'POST', headers, body: await encrypt(JSON.stringify(data), row.p256dh, row.auth) })).status; } catch {}
    if (status === 404 || status === 410) this.forget(row.id); // (the browser let this push address go)
    else if (status < 200 || status >= 300) this.sql.exec('UPDATE bells SET fails = fails + 1 WHERE id = ?', row.id);
    else if (row.fails) this.sql.exec('UPDATE bells SET fails = 0 WHERE id = ?', row.id);
    this.sql.exec('DELETE FROM bells WHERE fails > 30');
    return status;
  }

  forget(id) { this.sql.exec('DELETE FROM bells WHERE id = ?', id); this.sql.exec('DELETE FROM watches WHERE id = ?', id); this.sql.exec('DELETE FROM quiet WHERE id = ?', id); }
  row(id) { return this.sql.exec('SELECT * FROM bells WHERE id = ?', id).toArray()[0] || null; }

  /** What a browser asks for. Returns { ok } or { error }. */
  async set(b) {
    const sub = b?.sub;
    if (!sub || typeof sub.endpoint !== 'string' || !pushable(sub.endpoint, this.env.BELL_TEST_PUSH) || !P256DH.test(sub.keys?.p256dh || '') || !AUTH.test(sub.keys?.auth || '')) return { error: 'push address' };
    const id = hex(await sha256(sub.endpoint)).slice(0, 32), was = this.row(id);
    if (was && was.auth !== sub.keys.auth) return { error: 'push address' };
    if (b.off) { this.forget(id); await this.schedule(); return { ok: true, off: true }; }
    const tz = zoneOK(b.tz) ? b.tz : 'UTC';
    const minute = (v) => (Number.isInteger(v) && v >= 0 && v < 1440 ? v : null);
    const dawn = minute(b.dawn), dusk = minute(b.dusk);
    // chat rooms and the private line to one's familiars need a signature from the profile key behind them
    let pub = null, rooms = [];
    const asked = Array.isArray(b.rooms) ? [...new Set(b.rooms.filter((r) => typeof r === 'string' && WATCH.test(r)))].slice(0, WATCH_MAX) : [];
    if (asked.length) {
      if (!PUB.test(b.pub || '') || !SIG.test(b.sig || '') || !(await signedBy(b.pub, b.sig, `garden-bell/v1|${id}`))) return { error: 'signature' };
      pub = b.pub;
      const mine = await kinCode(pub);
      rooms = asked.filter((r) => !r.startsWith('kin~') || r === `kin~${mine}`);
    }
    const blocks = JSON.stringify(Array.isArray(b.blocks) ? b.blocks.filter((p) => PUB.test(p)).slice(-BLOCKS) : []);
    const now = Date.now(), at = (m) => (m == null ? null : nextAt(tz, m, now));
    this.sql.exec(`INSERT INTO bells (id, endpoint, p256dh, auth, tz, dawn, dusk, next_dawn, next_dusk, skip_dawn, skip_dusk, pub, blocks, made) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)
      ON CONFLICT (id) DO UPDATE SET p256dh = excluded.p256dh, tz = excluded.tz, dawn = excluded.dawn, dusk = excluded.dusk, next_dawn = excluded.next_dawn, next_dusk = excluded.next_dusk, pub = excluded.pub, blocks = excluded.blocks`,
    id, sub.endpoint, sub.keys.p256dh, sub.keys.auth, tz, dawn, dusk, at(dawn), at(dusk), was?.skip_dawn || '', was?.skip_dusk || '', pub, blocks, was?.made || now);
    const keep = new Set(rooms);
    for (const w of this.sql.exec('SELECT room FROM watches WHERE id = ?', id).toArray()) if (!keep.has(w.room)) this.sql.exec('DELETE FROM watches WHERE id = ? AND room = ?', id, w.room);
    for (const r of rooms) this.sql.exec('INSERT OR IGNORE INTO watches (id, room) VALUES (?, ?)', id, r);
    // (a test server may ask for the dawn bell in a moment, to see it ring)
    if (this.env.BELL_TEST_PUSH && b.soon === 'dawn' && dawn != null) this.sql.exec('UPDATE bells SET next_dawn = ? WHERE id = ?', now + 1500, id);
    await this.schedule();
    if (b.hello) await this.push(this.row(id), { k: 'hello' }, { ttl: 600 });
    return { ok: true, id, dawn, dusk, tz, rooms };
  }

  /** "Today's dawn (or dusk) is kept": that bell stays quiet until tomorrow. */
  async skip(b) {
    const id = typeof b?.endpoint === 'string' ? hex(await sha256(b.endpoint)).slice(0, 32) : '', row = id && this.row(id);
    if (!row || row.auth !== b.auth || !['dawn', 'dusk'].includes(b.kind) || !/^\d{4}-\d\d-\d\d$/.test(b.day || '')) return { error: 'nothing to skip' };
    this.sql.exec(`UPDATE bells SET skip_${b.kind} = ? WHERE id = ?`, b.day, id);
    return { ok: true };
  }

  /** Someone wrote in a room: rings the people watching it who aren't there and aren't kept apart from the writer. */
  async ring({ room, from = 'Someone', pub = '', kp = '', blocks = [], here = [], ai = false }) {
    if (!WATCH.test(room)) return 0;
    const now = Date.now(), present = new Set(here), theirs = new Set(blocks);
    const rows = this.sql.exec(`SELECT b.*, w.rang FROM watches w JOIN bells b ON b.id = w.id WHERE w.room = ? AND w.rang < ?`, room, now - QUIET_MIN * 60e3).toArray();
    let rung = 0;
    for (const row of rows) {
      if (!row.pub || row.pub === pub || row.pub === kp && !room.startsWith('kin~') || present.has(row.pub)) continue;
      const mine = new Set(JSON.parse(row.blocks || '[]'));
      if (theirs.has(row.pub) || mine.has(pub) || (kp && mine.has(kp))) continue;
      this.sql.exec('UPDATE watches SET rang = ? WHERE id = ? AND room = ?', now, row.id, room);
      const [kind, code] = room.split('~');
      const status = await this.push(row, { k: kind === 'kin' ? 'kin' : 'chat', room: code, from: String(from).slice(0, 38), ai: !!ai }, { ttl: 6 * 3600, topic: hex(await sha256(room)).slice(0, 32) });
      if (status >= 200 && status < 300) rung++;
    }
    return rung;
  }

  /** A friend wrote to someone who's away (the room calls this only for people who are friends on the server).
   *  Rings their bells that listen for 'dm', unless either has blocked the other, at most once in 10 minutes per writer. */
  async friend({ to = '', from = 'A friend', pub = '', handle = '', blocks = [], trade = '' } = {}) {
    if (!PUB.test(to) || !PUB.test(pub) || to === pub || (Array.isArray(blocks) && blocks.includes(to))) return 0;
    const now = Date.now(), k = (trade ? 'trade:' : 'dm:') + pub;
    this.sql.exec('DELETE FROM quiet WHERE at < ?', now - QUIET_MIN * 60e3);
    const rows = this.sql.exec(`SELECT b.* FROM watches w JOIN bells b ON b.id = w.id WHERE w.room = 'dm' AND b.pub = ? AND NOT EXISTS (SELECT 1 FROM quiet q WHERE q.id = b.id AND q.k = ?)`, to, k).toArray();
    let rung = 0;
    for (const row of rows) {
      if (JSON.parse(row.blocks || '[]').includes(pub)) continue;
      this.sql.exec('INSERT OR REPLACE INTO quiet (id, k, at) VALUES (?, ?, ?)', row.id, k, now);
      const status = await this.push(row, { k: trade ? 'trade' : 'dm', ...(trade ? { trade } : {}), from: String(from).slice(0, 38), pub, handle: /^[a-z0-9-]{2,32}$/.test(handle || '') ? handle : '' }, { ttl: 24 * 3600, topic: hex(await sha256(k)).slice(0, 32) });
      if (status >= 200 && status < 300) rung++;
    }
    return rung;
  }

  /** Someone answered `to` in the forum. Rings their bells that listen for it, unless they blocked who wrote. */
  async answered({ to = '', from = 'Someone', pub = '', topic = '' } = {}) {
    if (!PUB.test(to) || !PUB.test(pub) || to === pub || !/^[a-z0-9]{10}$/.test(topic)) return 0;
    const now = Date.now(), k = 'forum:' + topic;
    this.sql.exec('DELETE FROM quiet WHERE at < ?', now - QUIET_MIN * 60e3);
    const rows = this.sql.exec(`SELECT b.* FROM watches w JOIN bells b ON b.id = w.id WHERE w.room = 'forum' AND b.pub = ? AND NOT EXISTS (SELECT 1 FROM quiet q WHERE q.id = b.id AND q.k = ?)`, to, k).toArray();
    let rung = 0;
    for (const row of rows) {
      if (JSON.parse(row.blocks || '[]').includes(pub)) continue;
      this.sql.exec('INSERT OR REPLACE INTO quiet (id, k, at) VALUES (?, ?, ?)', row.id, k, now);
      const status = await this.push(row, { k: 'forum', from: String(from).slice(0, 38), topic }, { ttl: 24 * 3600, topic: hex(await sha256(k)).slice(0, 32) });
      if (status >= 200 && status < 300) rung++;
    }
    return rung;
  }

  /** Sets the alarm for the next dawn or dusk bell. */
  async schedule() {
    const next = this.sql.exec('SELECT MIN(t) AS t FROM (SELECT next_dawn AS t FROM bells WHERE next_dawn IS NOT NULL UNION ALL SELECT next_dusk FROM bells WHERE next_dusk IS NOT NULL)').toArray()[0]?.t;
    if (next == null) return this.ctx.storage.deleteAlarm();
    const cur = await this.ctx.storage.getAlarm();
    if (cur == null || cur > next || cur < Date.now() - 60e3) await this.ctx.storage.setAlarm(Math.max(next, Date.now() + 1000));
  }

  async alarm() {
    const now = Date.now();
    let left = BATCH;
    for (const kind of ['dawn', 'dusk']) {
      const due = this.sql.exec(`SELECT * FROM bells WHERE next_${kind} IS NOT NULL AND next_${kind} <= ? LIMIT ?`, now + 30e3, left).toArray();
      for (const row of due) {
        left--;
        const day = dayIn(row.tz, row[`next_${kind}`]);
        this.sql.exec(`UPDATE bells SET next_${kind} = ? WHERE id = ?`, nextAt(row.tz, row[kind], now + 60e3), row.id);
        if (row[`skip_${kind}`] === day) continue; // (already kept today)
        if (now - row[`next_${kind}`] > 3 * 3600e3) continue; // (long missed: wait for the next one)
        await this.push(row, { k: kind, day }, { ttl: 2 * 3600, urgency: 'low', topic: kind });
      }
    }
    if (left <= 0) await this.ctx.storage.setAlarm(Date.now() + 2000);
    else await this.schedule();
  }

  async fetch(request) {
    const url = new URL(request.url), path = url.pathname.replace(/^\/bell/, '') || '/';
    if (request.method === 'GET' && path === '/key') return Response.json({ key: await this.publicKey() });
    if (request.method !== 'POST') return Response.json({ error: 'not here' }, { status: 404 });
    let body;
    try { body = JSON.parse((await request.text()).slice(0, 8000)); } catch { return Response.json({ error: 'json' }, { status: 400 }); }
    // (/friend is for the rooms, by RPC; a test server may also call it here)
    const out = path === '/set' ? await this.set(body) : path === '/skip' ? await this.skip(body) : path === '/friend' && this.env.BELL_TEST_PUSH ? { rung: await this.friend(body) } : { error: 'not here' };
    return Response.json(out, { status: out.error ? 400 : 200 });
  }
}

async function signedBy(pub, sig, message) {
  try {
    const key = await crypto.subtle.importKey('raw', fromB64u(pub), { name: 'Ed25519' }, false, ['verify']);
    return await crypto.subtle.verify({ name: 'Ed25519' }, key, fromB64u(sig), enc.encode(message));
  } catch { return false; }
}
