// Walking the Garden together: a room for each place, and almost nothing kept.
//
// A Worker takes  wss://<host>/room/<place>?circle=<code>&n=<copy>  and hands the socket to that room's Durable Object.
// The room asks the visitor to sign a fresh challenge with the key behind their profile (Ed25519, made at random in their browser), so nobody can use someone else's
// Garden ID, then passes between the people in it: where each one is, what they are doing, waves and bows, short
// messages (with replies, reactions and "is writing"), and the Sun Terrace's shared flow. It keeps no accounts. While people are connected, each socket carries its
// own small card (see `attach`) and the room holds their profile picture; Garden Chat's rooms also keep their last few
// messages (and the pictures beside them) for a few hours. A quiet room hibernates and costs nothing.
import { DurableObject } from 'cloudflare:workers';
import { Bell, kinCode } from './bell.js';

export { Bell };

const PLACE = /^[a-z0-9-]{1,32}$/, CIRCLE = /^[a-z0-9-]{3,40}$/;
const PUB = /^[A-Za-z0-9_-]{43}$/, SIG = /^[A-Za-z0-9_-]{86}$/;
const EMOTES = new Set(['wave', 'bow', 'heart', 'joy', 'nod', 'think', 'sit', 'stand', 'clap', 'namaste', 'stretch']);
const POSES = /^[a-z0-9-]{1,20}$/;
const KEEP_LAST = 40, KEEP_HOURS = 6; // (Garden chat's memory)
// (a private line between someone and their own familiars, kin~k…: only they and familiars bonded to them may enter, and it
// keeps more, for longer, so a familiar can leave a note while its person is away)
const KIN_LAST = 60, KIN_HOURS = 14 * 24, KIN = /^k[0-9a-f]{24}$/;
const keeps = (room) => room?.startsWith('chat~') || room?.startsWith('kin~');
const PIC = /^data:image\/(webp|jpeg|png);base64,[A-Za-z0-9+/]+={0,2}$/, PIC_MAX = 15000, BLOCKS = 12;
const MID = /^[a-z0-9]{6,12}$/, REACTS = new Set(['love', 'laugh', 'wow', 'thanks', 'grow', 'glow']); // (a chat message's id, and the reactions it can have)
const FLOWS = new Set(['sun-salutation', 'tree-and-mountain', 'gentle-stretch', 'breath-circle']);
const BOND_DAYS = 100; // (a familiar's bond lasts at most this long, then its person renews it)
const AGENTS = /^[A-Za-z0-9 .+-]{1,20}$/;
const enc = new TextEncoder();
const send = (ws, msg) => { try { ws.send(typeof msg === 'string' ? msg : JSON.stringify(msg)); } catch {} };
const fromB64u = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4)), (c) => c.charCodeAt(0));
const json = (body, status = 200, headers = {}) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', ...headers } });

function allowed(origin, list) {
  if (!origin) return false;
  return list.split(',').map((s) => s.trim()).filter(Boolean).some((rule) => {
    if (!rule.endsWith(':*')) return origin === rule;
    const base = rule.slice(0, -2);
    return origin === base || (origin.startsWith(base + ':') && /^\d+$/.test(origin.slice(base.length + 1)));
  });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url), origin = request.headers.get('Origin') || '';
    const cors = allowed(origin, env.ALLOWED_ORIGINS || '') ? { 'access-control-allow-origin': origin, vary: 'Origin' } : {};
    if (url.pathname === '/' || url.pathname === '/health') return json({ garden: 'together', ok: true, v: env.VERSION || 'dev' }, 200, cors);
    // The Garden Bell (bell.js): its public key, and what a browser asks to be rung for
    if (url.pathname.startsWith('/bell/')) {
      if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: { ...cors, 'access-control-allow-methods': 'GET, POST', 'access-control-allow-headers': 'content-type', 'access-control-max-age': '86400' } });
      if (request.method === 'POST' && !cors['access-control-allow-origin']) return json({ error: 'this page may not ring the Garden Bell' }, 403);
      const res = await env.BELL.get(env.BELL.idFromName('bell')).fetch(request);
      return new Response(res.body, { status: res.status, headers: { 'content-type': 'application/json', ...cors } });
    }
    const m = url.pathname.match(/^\/room\/([^/]+)$/);
    if (!m) return json({ error: 'not here' }, 404, cors);
    if (request.headers.get('Upgrade') !== 'websocket') return json({ error: 'a room is reached with a WebSocket' }, 426, cors);
    if (!cors['access-control-allow-origin']) return json({ error: 'this page may not open Garden rooms' }, 403);
    const place = m[1], circle = url.searchParams.get('circle') || '', n = Math.min(9, Math.max(1, Number(url.searchParams.get('n')) || 1));
    if (!PLACE.test(place) || (circle && !CIRCLE.test(circle))) return json({ error: 'no such room' }, 400, cors);
    if (place === 'kin' && !KIN.test(circle)) return json({ error: 'no such room' }, 400, cors);
    const name = `${place}~${circle || 'open'}~${n}`;
    const room = env.ROOMS.get(env.ROOMS.idFromName(name));
    const inner = new Request(request.url, request);
    inner.headers.set('x-garden-room', name);
    return room.fetch(inner);
  },
};

export class Room extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.size = Math.max(2, Math.min(60, Number(env.ROOM_SIZE) || 24));
    this.buckets = new Map(); // (rate limits, forgotten when the room sleeps, which is fine)
    // a "ping" is answered without waking the room
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
  }

  async fetch(request) {
    const name = request.headers.get('x-garden-room') || 'room';
    const here = this.ctx.getWebSockets().filter((ws) => ws.deserializeAttachment()?.s);
    const pair = new WebSocketPair(), [client, server] = Object.values(pair);
    this.ctx.acceptWebSocket(server);
    if (here.length >= this.size) {
      send(server, { t: 'full', size: this.size });
      server.close(4001, 'full');
      return new Response(null, { status: 101, webSocket: client });
    }
    const nonce = crypto.randomUUID();
    server.serializeAttachment({ nonce, room: name, since: Date.now() });
    send(server, { t: 'challenge', n: nonce, room: name, now: Date.now() });
    return new Response(null, { status: 101, webSocket: client });
  }

  /** The people in the room who said hello, with their cards. */
  people() {
    const out = [];
    for (const ws of this.ctx.getWebSockets()) { const a = ws.deserializeAttachment(); if (a?.s) out.push([ws, a]); }
    return out;
  }
  /** Passes a message on to everyone but its sender, unless either has blocked the other. */
  pass(from, a, msg) {
    const text = JSON.stringify(msg);
    for (const [ws, b] of this.people()) {
      if (ws === from) continue;
      if (apart(a, b)) continue;
      send(ws, text);
    }
  }
  /** A small allowance per person and kind of message. */
  allow(ws, kind, per10s) {
    const now = Date.now(), key = kind, map = this.buckets.get(ws) || new Map();
    this.buckets.set(ws, map);
    const b = map.get(key) || { left: per10s, at: now };
    b.left = Math.min(per10s, b.left + ((now - b.at) / 10000) * per10s); b.at = now;
    if (b.left < 1) { map.set(key, b); return false; }
    b.left -= 1; map.set(key, b);
    return true;
  }

  async webSocketMessage(ws, raw) {
    if (typeof raw !== 'string' || raw.length > PIC_MAX + 200) return ws.close(1009, 'too big');
    let msg;
    try { msg = JSON.parse(raw); } catch { return; }
    if (raw.length > 4000 && msg?.t !== 'pic') return ws.close(1009, 'too big');
    const a = ws.deserializeAttachment() || {};
    if (!a.s) {
      if (msg.t !== 'hello') return;
      return this.hello(ws, a, msg);
    }
    switch (msg.t) {
      case 'm': { // where they are: position, heading, what they are doing
        if (!this.allow(ws, 'm', 150)) return;
        const at = place(msg);
        if (!at) return;
        a.at = at;
        ws.serializeAttachment(a);
        this.pass(ws, a, { t: 'm', s: a.s, ...at });
        return;
      }
      case 'e': {
        if (!EMOTES.has(msg.e) || !this.allow(ws, 'e', 12)) return;
        return this.pass(ws, a, { t: 'e', s: a.s, e: msg.e });
      }
      case 'c': {
        if (!this.allow(ws, 'c', a.kp ? 3 : 6)) return send(ws, { t: 'slow' }); // (familiars speak a little more slowly than people)
        const text = String(msg.text ?? '').replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 200);
        if (!text) return;
        const out = { t: 'c', s: a.s, id: MID.test(msg.id || '') ? msg.id : crypto.randomUUID().replace(/-/g, '').slice(0, 10), text, at: Date.now() };
        if (MID.test(msg.re || '')) out.re = msg.re; // (a reply to an earlier message)
        this.pass(ws, a, out);
        if (keeps(a.room)) await this.keep({ ...out, pub: a.pub, card: a.card, blocks: a.blocks || [], ...(a.kp ? { kp: a.kp } : {}) }, a.room);
        if (keeps(a.room)) await this.ring(a, out);
        return;
      }
      case 'r': { // a reaction to a chat message, or taking it back
        if (!MID.test(msg.id || '') || !REACTS.has(msg.e) || !this.allow(ws, 'r', 20)) return;
        const out = { t: 'r', s: a.s, pub: a.pub, id: msg.id, e: msg.e, on: msg.on !== false };
        this.pass(ws, a, out);
        if (keeps(a.room)) await this.react(out, a.room);
        return;
      }
      case 'w': { // they're writing a message (passed on, never kept)
        if (!this.allow(ws, 'w', 5)) return;
        return this.pass(ws, a, { t: 'w', s: a.s });
      }
      case 'card': {
        if (!this.allow(ws, 'card', 4)) return;
        const card = cardOf(msg.card, a.id);
        if (!card) return;
        if (a.kp) labelled(card, a.card.ai); // (a familiar's label stays on, whatever its card says)
        a.card = card;
        ws.serializeAttachment(a);
        return this.pass(ws, a, { t: 'card', s: a.s, card });
      }
      case 'pic': { // their profile picture: a small square image, kept while they're here (and beside their chat messages)
        if (!this.allow(ws, 'pic', 3)) return;
        const data = typeof msg.data === 'string' && msg.data.length <= PIC_MAX && PIC.test(msg.data) ? msg.data : '';
        if (data) await this.ctx.storage.put('pic:' + a.pub, data); else await this.ctx.storage.delete('pic:' + a.pub);
        return this.pass(ws, a, { t: 'pic', s: a.s, pub: a.pub, data });
      }
      case 'block': { // they and this person no longer see each other here
        if (!PUB.test(msg.pub || '') || !this.allow(ws, 'block', 10)) return;
        a.blocks = [...new Set([...(a.blocks || []), msg.pub])].slice(-BLOCKS);
        ws.serializeAttachment(a);
        // (blocking someone also parts you from their familiars, and a familiar's person from you)
        for (const [other, b] of this.people()) if (apart(a, b) && (b.pub === msg.pub || b.kp === msg.pub || a.kp === msg.pub)) { send(other, { t: 'leave', s: a.s }); send(ws, { t: 'leave', s: b.s }); }
        return;
      }
      case 'flow': return this.flow(ws, a, msg);
      case 'bye': return ws.close(1000, 'bye');
    }
  }

  async hello(ws, a, msg) {
    if (!PUB.test(msg.pub || '') || !SIG.test(msg.sig || '') || !a.nonce) return ws.close(4003, 'hello');
    let ok = false;
    try {
      const key = await crypto.subtle.importKey('raw', fromB64u(msg.pub), { name: 'Ed25519' }, false, ['verify']);
      ok = await crypto.subtle.verify({ name: 'Ed25519' }, key, fromB64u(msg.sig), enc.encode(`garden-together/v1|${a.room}|${a.nonce}`));
    } catch {}
    if (!ok) { send(ws, { t: 'err', why: 'key' }); return ws.close(4003, 'key'); }
    const card = cardOf(msg.card, typeof msg.card?.id === 'string' ? msg.card.id.slice(0, 40) : 'Visitor');
    if (!card) return ws.close(4003, 'card');
    // An AI familiar comes with a bond: its person's signature over its key. The room then labels it as AI, beside its
    // person's name, and nothing the familiar sends can take that label off. Without a valid bond nobody is labelled.
    let ai = null;
    if (msg.bond) {
      ai = await bondOf(msg.bond, msg.pub);
      if (!ai) { send(ws, { t: 'err', why: 'bond' }); return ws.close(4003, 'bond'); }
      if (AGENTS.test(msg.card?.agent || '')) ai.agent = msg.card.agent;
      labelled(card, ai);
    }
    // a private line to someone's familiars: only that person, and familiars bonded to them, come in
    if (a.room?.startsWith('kin~')) {
      const code = a.room.split('~')[1];
      if (code !== (await kinCode(msg.pub)) && !(ai && code === (await kinCode(ai.keeper)))) { send(ws, { t: 'err', why: 'kin' }); return ws.close(4003, 'kin'); }
    }
    // the same person twice (another tab): the older one goes
    for (const [other, b] of this.people()) if (b.pub === msg.pub) { send(other, { t: 'moved' }); other.close(4002, 'opened elsewhere'); this.pass(other, b, { t: 'leave', s: b.s }); }
    const blocks = Array.isArray(msg.blocks) ? msg.blocks.filter((p) => PUB.test(p)).slice(-BLOCKS) : [];
    const me = { s: crypto.randomUUID().slice(0, 8), pub: msg.pub, id: card.id, card, at: place(msg.at || {}) || null, blocks, since: Date.now(), room: a.room };
    if (ai) me.kp = ai.keeper;
    ws.serializeAttachment(me);
    const peers = this.people().filter(([other, b]) => other !== ws && !apart(me, b)).map(([, b]) => ({ s: b.s, pub: b.pub, card: b.card, at: b.at }));
    const welcome = { t: 'welcome', you: me.s, peers, flow: (await this.ctx.storage.get('flow')) || null, now: Date.now(), size: this.size };
    // (Garden chat: the last few messages, so someone arriving can catch up, without anyone they or the writer blocked)
    if (keeps(a.room)) welcome.recent = (await this.recent(a.room)).filter((m) => !apart(me, m)).map(({ blocks: _, kp: __, ...m }) => m);
    // (everyone's pictures; a page that sees "pics" here knows it may send its own)
    welcome.pics = await this.pics([...new Set([...peers.map((x) => x.pub), ...(welcome.recent || []).map((m) => m.pub)])]);
    send(ws, welcome);
    this.pass(ws, me, { t: 'join', s: me.s, pub: me.pub, card: me.card, at: me.at });
  }

  // The Sun Terrace's shared practice: one person leads, everyone follows the same timed sequence.
  async flow(ws, a, msg) {
    if (!this.allow(ws, 'flow', 6)) return;
    const now = Date.now(), cur = (await this.ctx.storage.get('flow')) || null;
    const lead = cur && cur.by === a.pub;
    let next = cur;
    if (msg.do === 'start' && FLOWS.has(msg.flow) && (!cur || lead || now - cur.start > 3600e3)) next = { flow: msg.flow, by: a.pub, lead: a.card.name || a.id, start: now + 3000, paused: 0 };
    else if (msg.do === 'stop' && lead) next = null;
    else if (msg.do === 'pause' && lead && !cur.paused) next = { ...cur, paused: now };
    else if (msg.do === 'resume' && lead && cur.paused) next = { ...cur, start: cur.start + (now - cur.paused), paused: 0 };
    else if (msg.do === 'seek' && lead && Number.isFinite(msg.to) && msg.to >= 0 && msg.to < 3600) next = { ...cur, start: now - msg.to * 1000, paused: cur.paused ? now : 0 };
    else return send(ws, { t: 'flow', state: cur, now });
    if (next) await this.ctx.storage.put('flow', next); else await this.ctx.storage.delete('flow');
    const out = JSON.stringify({ t: 'flow', state: next, now });
    for (const [other] of this.people()) send(other, out);
  }

  /** Rings the Garden Bell of people watching this room who aren't here (bell.js decides who, and how often). */
  async ring(a, out) {
    if (!this.env.BELL) return;
    const [kind, code] = a.room.split('~');
    const here = this.people().map(([, b]) => b.pub);
    try { await this.env.BELL.get(this.env.BELL.idFromName('bell')).ring({ room: `${kind}~${code}`, from: a.card.name || a.id, pub: a.pub, kp: a.kp || '', blocks: a.blocks || [], here, ai: !!a.kp }); } catch (e) { console.error('bell', e?.message); }
  }

  // Garden chat keeps its last messages for a while, then lets them go.
  async recent(room = this.roomName) {
    const hours = room?.startsWith('kin~') ? KIN_HOURS : KEEP_HOURS;
    const keep = (await this.ctx.storage.get('recent')) || [], since = Date.now() - hours * 3600e3;
    return keep.filter((m) => m.at > since);
  }
  async keep(m, room) {
    const was = await this.recent(room), list = [...was, m].slice(-(room?.startsWith('kin~') ? KIN_LAST : KEEP_LAST));
    await this.ctx.storage.put('recent', list);
    if (list.length <= was.length) await this.tidy(null, room); // (a message let go may have been the last one beside a picture)
  }
  /** A reaction to a kept message: who reacted with what stays with the message ({ love: [pub, …] }). */
  async react({ pub, id, e, on }, room) {
    const list = await this.recent(room), m = list.find((x) => x.id === id);
    if (!m) return;
    const react = { ...(m.react || {}) }, who = new Set(react[e] || []);
    if (on) who.add(pub); else who.delete(pub);
    if (who.size) react[e] = [...who].slice(-24); else delete react[e];
    if (Object.keys(react).length) m.react = react; else delete m.react;
    await this.ctx.storage.put('recent', list);
  }
  /** The pictures of these people that the room holds: { pub: data URL } (up to about 600 KB in all). */
  async pics(pubs) {
    const out = {};
    let size = 0;
    for (let i = 0; i < pubs.length; i += 128) {
      for (const [k, v] of await this.ctx.storage.get(pubs.slice(i, i + 128).map((p) => 'pic:' + p))) {
        if ((size += v.length) > 600000) return out;
        out[k.slice(4)] = v;
      }
    }
    return out;
  }
  /** Lets go of the pictures of people who have gone (unless a chat message they wrote is still kept). */
  async tidy(leaving = null, room = leaving?.deserializeAttachment()?.room) {
    const keep = new Set(this.people().filter(([ws]) => ws !== leaving).map(([, b]) => b.pub));
    for (const m of await this.recent(room)) keep.add(m.pub);
    const old = [...(await this.ctx.storage.list({ prefix: 'pic:' })).keys()].filter((k) => !keep.has(k.slice(4)));
    if (old.length) await this.ctx.storage.delete(old);
  }

  async webSocketClose(ws) { await this.gone(ws); try { ws.close(1000, 'bye'); } catch {} }
  async webSocketError(ws) { await this.gone(ws); }
  async gone(ws) {
    const a = ws.deserializeAttachment();
    this.buckets.delete(ws);
    if (!a?.s) return;
    this.pass(ws, a, { t: 'leave', s: a.s });
    await this.tidy(ws);
    // the leader left: the practice carries on with whoever is still here, and the leader's place passes on
    const cur = await this.ctx.storage.get('flow');
    const left = this.people().filter(([other]) => other !== ws);
    if (cur && cur.by === a.pub) {
      if (!left.length) return this.ctx.storage.delete('flow');
      const [, heir] = left[0];
      const next = { ...cur, by: heir.pub, lead: heir.card.name || heir.id };
      await this.ctx.storage.put('flow', next);
      const out = JSON.stringify({ t: 'flow', state: next, now: Date.now() });
      for (const [other] of left) send(other, out);
    } else if (cur && !left.length) await this.ctx.storage.delete('flow');
  }
}

/** Whether two people in a room are kept apart: one blocked the other, or the person behind a familiar. */
function apart(a, b) {
  const blocks = (x, y) => !!x.blocks?.length && (x.blocks.includes(y.pub) || (!!y.kp && x.blocks.includes(y.kp)));
  return blocks(a, b) || blocks(b, a);
}

/** Puts a familiar's AI label on its card, keeping the card small enough to sit beside the socket with it. */
function labelled(card, ai) {
  card.ai = ai;
  for (const k of ['atlas', 'about', 'look']) if (JSON.stringify(card).length > 1000) delete card[k];
  return card;
}

/** A familiar's bond: { keeper, name, until, sig }, the keeper's signature of garden-familiar/v1|familiar|keeper|until|name.
 *  Gives the label the room shows, { keeper, name, until }, or null when the bond is wrong, someone else's, or out of date. */
async function bondOf(b, pub) {
  if (!b || typeof b !== 'object' || !PUB.test(b.keeper || '') || !SIG.test(b.sig || '') || b.keeper === pub) return null;
  const until = Number(b.until), name = WORD(b.name, 38);
  if (!Number.isInteger(until) || until < Date.now() || until > Date.now() + BOND_DAYS * 864e5 || !name || name !== b.name) return null;
  try {
    const key = await crypto.subtle.importKey('raw', fromB64u(b.keeper), { name: 'Ed25519' }, false, ['verify']);
    if (!(await crypto.subtle.verify({ name: 'Ed25519' }, key, fromB64u(b.sig), enc.encode(`garden-familiar/v1|${pub}|${b.keeper}|${until}|${name}`)))) return null;
  } catch { return null; }
  return { keeper: b.keeper, name, until };
}

/** Where someone is: p [x, y, z] in metres, r heading, a what they are doing, k a pose (yoga), seat a seat. */
function place(m) {
  const p = m?.p;
  if (!Array.isArray(p) || p.length !== 3 || !p.every((x) => Number.isFinite(x) && Math.abs(x) < 5000)) return null;
  const out = { p: p.map((x) => Math.round(x * 100) / 100), r: Number.isFinite(m.r) ? Math.round(m.r * 100) / 100 : 0, a: /^[a-z]{1,12}$/.test(m.a || '') ? m.a : 'idle' };
  if (POSES.test(m.k || '')) out.k = m.k;
  if (Number.isFinite(m.v) && m.v >= 0 && m.v < 20) out.v = Math.round(m.v * 10) / 10;
  return out;
}

const HEX = /^#[0-9a-f]{6}$/i, WORD = (v, n) => (typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, n) : '');
/** The card someone shows: only short, plain values (what profile.html lets them tick). */
function cardOf(c, id) {
  if (!c || typeof c !== 'object') return null;
  const out = { id: WORD(id || c.id, 40) || 'Visitor' };
  if (WORD(c.name, 38)) out.name = WORD(c.name, 38);
  if (HEX.test(c.color || '')) out.color = c.color.toLowerCase();
  if (WORD(c.about, 140)) out.about = WORD(c.about, 140);
  if (/^(look|fam-[a-z]{2,12}|p-[a-z0-9]{4,20})$/.test(c.pic || '')) out.pic = c.pic;
  if (WORD(c.pronouns, 24)) out.pronouns = WORD(c.pronouns, 24);
  if (c.look && typeof c.look === 'object') {
    const look = {};
    for (const k of ['skin', 'hair', 'cloak', 'scarf', 'glow']) if (HEX.test(c.look[k] || '')) look[k] = c.look[k];
    if (/^[a-z]{2,12}$/.test(c.look.hairStyle || '')) look.hairStyle = c.look.hairStyle;
    out.look = look;
  }
  if (c.familiar && typeof c.familiar === 'object') {
    const f = { kind: /^[a-z-]{2,20}$/.test(c.familiar.kind || '') ? c.familiar.kind : '', name: WORD(c.familiar.name, 38), color: HEX.test(c.familiar.color || '') ? c.familiar.color : '' };
    if (f.kind || f.name) out.familiar = f;
  }
  if (c.atlas && typeof c.atlas === 'object') {
    const atlas = {};
    for (const k of ['sun', 'moon', 'rising', 'element', 'herb', 'tarot', 'chapter']) if (WORD(c.atlas[k], 65)) atlas[k] = WORD(c.atlas[k], 65);
    if (Array.isArray(c.atlas.gifts)) atlas.gifts = c.atlas.gifts.slice(0, 3).map((g) => WORD(g, 24)).filter(Boolean);
    if (Object.keys(atlas).length) out.atlas = atlas;
  }
  // (a card stays small: the room keeps it beside the socket, which holds 2 KB in all)
  if (JSON.stringify(out).length > 1000) delete out.atlas;
  if (JSON.stringify(out).length > 1000) delete out.about;
  return JSON.stringify(out).length <= 1000 ? out : { id: out.id, name: out.name, color: out.color, pic: out.pic };
}
