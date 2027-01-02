// Walking the Garden together: a room for each place, and almost nothing kept.
//
// A Worker takes  wss://<host>/room/<place>?circle=<code>&n=<copy>  and hands the socket to that room's Durable Object.
// The room asks the visitor to sign a fresh challenge with the key behind their profile (Ed25519, made at random in their browser), so nobody can use someone else's
// Garden ID, then passes between the people in it: where each one is, what they are doing, waves and bows, short
// messages (with replies, reactions and "is writing"), and the Sun Terrace's shared flow. It keeps no accounts. While people are connected, each socket carries its
// own small card (see `attach`) and the room holds their profile picture; Garden Chat's rooms also keep their last
// messages (and the pictures beside them) for a month. A quiet room hibernates and costs nothing.
//
// Friends: someone may put their public card in the Garden's directory under a short name (gardenofmanyselves.com/u/<name>),
// and everyone has a door, kept by a Door object for their key, where friends knock (a friend request, a yes) and where a
// private chat leaves a note when it has something new. A private chat is a room for exactly two keys (place "dm", its
// circle made from both); its messages are sealed by the two browsers, so the room only ever holds sealed boxes.
// Open chat rooms take reports: when three different people (from three different places) report someone within a day,
// the room quiets them there for a day.
//
// Groups at the fire (gather.html): a Garden Chat circle can have a name, voice and shared notes. Voice goes straight between
// the browsers (WebRTC); the room only introduces them to each other (`rtc`) and says who is in it (`v`). It never carries,
// hears or records a voice. What is said there is written down by each speaker's own browser, and those words are passed on
// (`say`) but never stored. Notes and messages at the fire are stored only sealed, and go when the party does ("A fire's
// page"). A group its
// maker opened to everyone is listed on the Board while people are in it.
//
// The Night of Lanterns, one sky for everyone, is in lanterns.js. Who moderates, reports and rests: care.js.
// Trading den things and coins is in trades.js.
import { DurableObject } from 'cloudflare:workers';
import { Bell, kinCode } from './bell.js';
import { Forum, forum } from './forum.js';
import { lanterns, Sky } from './lanterns.js';
import { Table, TRADE, trades } from './trades.js';
import { Care, Keeping, care, isMain, isOpen, isTalk, joinCare } from './care.js';

export { Bell, Forum, Sky, Care, Keeping, Table };

const PLACE = /^[a-z0-9-]{1,32}$/, CIRCLE = /^[a-z0-9-]{3,40}$/;
const PUB = /^[A-Za-z0-9_-]{43}$/, KEY = PUB, SIG = /^[A-Za-z0-9_-]{86}$/;
const EMOTES = new Set(['wave', 'bow', 'heart', 'joy', 'nod', 'think', 'sit', 'stand', 'clap', 'namaste', 'stretch']);
const POSES = /^[a-z0-9-]{1,20}$/;
const KEEP_LAST = 40, KEEP_HOURS = 6; // (the words typed at a fire, and a note left anywhere else)
// (the Campfire Circle is the Garden's main chat: it has more seats than a place to walk in, and remembers more, for longer)
// (a private circle remembers as much, for as long, so people find their chat again)
const CHAT = 'chat~', MAIN_LAST = 200, MAIN_DAYS = 30, MAIN_SIZE = 60;
const DM_LAST = 200, DM_DAYS = 30; // (a private chat's memory: sealed boxes only)
const WORDS_MAX = 1000; // (a message in Garden Chat; in the places people walk, 200)
// Photos in Garden Chat: made small by the browser that sends them, kept apart from the messages, and given only to whoever asks
// to see one. They go with their message. In a private chat they are sealed, like the words.
const SHOT = /^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+={0,2}$/, SHOT_BOX = /^[A-Za-z0-9_-]{24,}$/, SHOT_MAX = 300000, SHOT_BOX_MAX = 420000;
const SHOTS_LAST = 40, SHOTS_HOUR = { main: 6, other: 30 }; // (how many a room holds, and how many someone may send in an hour)
const KEPT_MAX = 1.4e6; // (a room's kept messages sit in one stored value, which may be 2 MB at most)
const BOX = /^[A-Za-z0-9_-]{24,6000}$/, HANDLE = /^[a-z0-9](?:[a-z0-9]|-(?!-)){1,22}[a-z0-9]$/;
const RESERVED = new Set(['admin', 'administrator', 'all', 'api', 'campfire', 'claude', 'everyone', 'garden', 'gardener', 'help', 'lumina', 'me', 'mod', 'moderator', 'mods', 'nova', 'null', 'official', 'root', 'staff', 'support', 'system', 'team', 'undefined', 'you']);
const KINDS = new Set(['friend', 'yes']), WHY = new Set(['unkind', 'spam', 'unsafe', 'other']);
const HUSH_REPORTS = 3, HUSH_HOURS = 24;
// (a private line between someone and their own familiars, kin~k…: only they and familiars bonded to them may enter, and it
// keeps more, for longer, so a familiar can leave a note while its person is away)
const KIN_LAST = 60, KIN_HOURS = 14 * 24, KIN = /^k[0-9a-f]{24}$/;
const keeps = (room) => room?.startsWith('chat~') || room?.startsWith('kin~');
const PIC = /^data:image\/(webp|jpeg|png);base64,[A-Za-z0-9+/]+={0,2}$/, PIC_MAX = 15000, BLOCKS = 12;
const isPic = (v) => typeof v === 'string' && v.length <= PIC_MAX && PIC.test(v);
const MID = /^[a-z0-9]{6,12}$/, REACTS = new Set(['love', 'laugh', 'wow', 'thanks', 'grow', 'glow']); // (a chat message's id, and the reactions it can have)
const FLOWS = new Set(['sun-salutation', 'tree-and-mountain', 'gentle-stretch', 'breath-circle']);
const BOND_DAYS = 100; // (a familiar's bond lasts at most this long, then its person renews it)
const CAMS = 6; // (how many cameras at one fire: each is sent straight to everyone in the voice, so more would strain a home line)
const VOICES = 10; // (how many can talk in one room: each browser sends its voice to every other)
const NOTE_KINDS = new Set(['note', 'todo', 'choice']), NOTES_MAX = 200, NOTE_DAYS = 30, CARD_MAX = 6000, OUT_HOURS = 24;
const GRACE = 10 * 60e3; // (how long an empty fire waits for someone whose line dropped, before its page is erased)
const BIG = { fill: PIC_MAX, pic: PIC_MAX + 200, rtc: 32000, c: SHOT_BOX_MAX + 9000 }; // (messages that may be longer than 4000 characters)
const STUN = [{ urls: 'stun:stun.cloudflare.com:3478' }];
const AGENTS = /^[A-Za-z0-9 .+-]{1,20}$/;
const enc = new TextEncoder();
const send = (ws, msg) => { try { ws.send(typeof msg === 'string' ? msg : JSON.stringify(msg)); } catch {} };
const b64u = (bytes) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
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
    if (url.pathname === '/' || url.pathname === '/health') return json({ garden: 'together', ok: true, v: env.VERSION || 'dev', hushFrom: hushPlaces(env) }, 200, cors);
    if (url.pathname === '/party') { // the groups anyone may join, and how many are at the open fire
      if (request.method !== 'GET' || !cors['access-control-allow-origin']) return json({ error: 'this page may not ask' }, 403);
      return json(await env.BOARD.get(env.BOARD.idFromName('board')).list(), 200, { ...cors, 'cache-control': 'no-store' });
    }
    if (url.pathname === '/care/join') return joinCare(request, env, cors, { json, signed });
    if (url.pathname === '/chat') { // an open chat, from any page: how many are there, and when someone last wrote (never who, or what). ?circle=cafe for the Cosmic Cafe
      if (request.method !== 'GET' || !cors['access-control-allow-origin']) return json({ error: 'this page may not ask' }, 403);
      return json(await env.ROOMS.get(env.ROOMS.idFromName(url.searchParams.get('circle') === 'cafe' ? 'chat~cafe~1' : 'chat~open~1')).glance(), 200, { ...cors, 'cache-control': 'no-store' });
    }
    if (url.pathname === '/lanterns') return lanterns(request, env, url, cors, { json, signed, hashed: async (words) => hex(await crypto.subtle.digest('SHA-256', enc.encode(words))), placeOf });
    if (url.pathname.startsWith('/trade/')) return trades(request, env, url, cors, { json, signed, cardOf, door, ring: (x) => env.BELL?.get(env.BELL.idFromName('bell')).friend(x).catch(() => 0) });
    if (/^\/forum(\/|$)/.test(url.pathname)) return forum(request, env, url, cors, { signed, cardOf, placeOf, wordsOf, WORD, json, hushPlaces, isPic });
    if (/^\/(u|door)\//.test(url.pathname)) return friends(request, env, url, cors);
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
    inner.headers.set('x-garden-from', await placeOf(request));
    return room.fetch(inner);
  },
};

export class Room extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.size = Math.max(2, Math.min(60, Number(env.ROOM_SIZE) || 24));
    this.page = null; this.saving = Promise.resolve(); this.asked = new Map(); // (a fire's page: see "A fire's page")
    ctx.blockConcurrencyWhile(async () => { this.rules = (await ctx.storage.get('rules')) || { photos: env.OPEN_PHOTOS === 'yes', paused: false }; }); // (an open chat's: care.js)
    this.buckets = new Map(); // (rate limits, forgotten when the room sleeps, which is fine)
    // a "ping" is answered without waking the room
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
  }

  async fetch(request) {
    const name = request.headers.get('x-garden-room') || 'room';
    const here = this.ctx.getWebSockets().filter((ws) => ws.deserializeAttachment()?.s), size = this.seats(name);
    const pair = new WebSocketPair(), [client, server] = Object.values(pair);
    this.ctx.acceptWebSocket(server);
    if (here.length >= size) {
      send(server, { t: 'full', size });
      server.close(4001, 'full');
      return new Response(null, { status: 101, webSocket: client });
    }
    const nonce = crypto.randomUUID();
    server.serializeAttachment({ nonce, room: name, since: Date.now(), from: (request.headers.get('x-garden-from') || '').slice(0, 12) });
    send(server, { t: 'challenge', n: nonce, room: name, now: Date.now() });
    return new Response(null, { status: 101, webSocket: client });
  }

  /** How many this room holds. */
  seats(name) { return isMain(name) ? Math.max(this.size, MAIN_SIZE) : this.size; }
  /** The main chat at a glance, for the button on every page. */
  async glance() {
    return { here: this.people().filter(([, b]) => !b.kp).length, at: (await this.recent()).at(-1)?.at || 0 };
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
    if (typeof raw !== 'string' || raw.length > Math.max(...Object.values(BIG))) return ws.close(1009, 'too big');
    let msg;
    try { msg = JSON.parse(raw); } catch { return; }
    if (raw.length > (Object.hasOwn(BIG, msg?.t) ? BIG[msg.t] : 4000)) return ws.close(1009, 'too big');
    const a = ws.deserializeAttachment() || {};
    if (!a.s) {
      if (msg.t !== 'hello') return;
      return this.hello(ws, a, msg);
    }
    if (Date.now() - (this.told || 0) > 600e3) await this.tell(a.room); // (so the Board knows the fire is still lit)
    switch (msg.t) {
      case 'v': return this.voice(ws, a, msg);
      case 'rtc': { // one browser's introduction to another, for voice: passed on to that one person, never kept
        if (!a.v?.on || !this.allow(ws, 'rtc', 400)) return;
        const d = signalOf(msg.d), to = this.people().find(([, b]) => b.s === msg.to);
        if (!d || !to || !to[1].v?.on || apart(a, to[1])) return;
        return send(to[0], { t: 'rtc', s: a.s, d });
      }
      case 'ice': { // how two browsers find each other
        if (!this.allow(ws, 'ice', 4)) return;
        return send(ws, { t: 'ice', ...(await iceOf(this.env)) });
      }
      case 'n': return this.note(ws, a, msg);
      case 'group': return this.group(ws, a, msg);
      case 'timer': { // a shared quiet countdown
        if (!isGroup(a.room) || a.kp || !this.allow(ws, 'timer', 6) || (await this.hushed(ws, a))) return;
        const min = Number(msg.min), timer = Number.isFinite(min) && min > 0 && min <= 120 ? { min, end: Date.now() + min * 60e3 } : null;
        if (timer) await this.ctx.storage.put('timer', timer); else await this.ctx.storage.delete('timer');
        return this.all({ t: 'timer', timer, by: a.card.name || a.id, now: Date.now() });
      }
      case 'out': { // whoever made the group asks someone to leave it, for a day
        const g = await this.ctx.storage.get('group');
        if (!g || g.host !== a.pub || !PUB.test(msg.pub || '') || msg.pub === a.pub || !this.allow(ws, 'out', 6)) return;
        await this.ctx.storage.put('out:' + msg.pub, Date.now() + OUT_HOURS * 3600e3);
        await this.touch();
        for (const [other, b] of this.people()) if (b.pub === msg.pub || b.kp === msg.pub) { send(other, { t: 'err', why: 'out' }); other.close(4004, 'out'); }
        return;
      }
      // What people say at a group's fire, as their own browser wrote it down (pen.js): passed on to the people at the fire,
      // never kept here, and never given to an AI familiar. Everyone's own page keeps the copy.
      case 'say': {
        if (!a.fire || !a.v?.on || !a.v.pen || !MID.test(msg.id || '') || !this.allow(ws, 'say', 20) || (await this.hushed(ws, a))) return;
        const text = WORD(msg.text, 800);
        if (text) this.fire({ t: 'say', s: a.s, id: msg.id, text, at: since(msg.ago) }, a, ws);
        return;
      }
      case 'unsay': // (a line taken back by whoever said it: each page checks that)
        if (a.fire && MID.test(msg.id || '') && this.allow(ws, 'say', 20)) this.fire({ t: 'unsay', s: a.s, pub: a.pub, id: msg.id }, a, ws);
        return;
      case 'missed': // someone is back after their line dropped: each of the others hands them their own words from meanwhile
        if (!a.fire || !a.back || !this.allow(ws, 'missed', 2)) return;
        this.asked.set(a.s, Date.now());
        return this.fire({ t: 'missed', s: a.s, ago: Math.min(3600e3, Math.max(0, Number(msg.ago) || 0)) }, a, ws);
      case 'fill': {
        const to = this.people().find(([, b]) => b.s === msg.to);
        if (!a.fire || !to?.[1].fire || !Array.isArray(msg.lines) || !(Date.now() - this.asked.get(msg.to) < 60e3) || apart(a, to[1]) || !this.allow(ws, 'fill', 20)) return;
        const lines = msg.lines.slice(0, 100).map((l) => ({ id: l?.id, text: WORD(l?.text, 800), at: since(l?.ago, 3600e3) })).filter((l) => MID.test(l.id || '') && l.text);
        return send(to[0], { t: 'fill', s: a.s, pub: a.pub, name: a.card.name || a.id, lines });
      }
      case 'end': { // whoever made the group ends the party for everyone: first a moment for the last words, then the page is erased
        const g = await this.ctx.storage.get('group');
        if (!a.fire || g?.host !== a.pub || !this.allow(ws, 'end', 4)) return;
        if (msg.now !== true) return this.fire({ t: 'closing', by: a.card.name || a.id });
        this.fire({ t: 'over', by: a.card.name || a.id });
        await this.erase();
        for (const [other, b] of this.people()) if (b.fire) { other.serializeAttachment({ ...b, fire: false, k: undefined }); other.close(4005, 'over'); }
        return;
      }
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
        if (!EMOTES.has(msg.e) || !this.allow(ws, 'e', 12) || (await this.hushed(ws, a))) return;
        return this.pass(ws, a, { t: 'e', s: a.s, e: msg.e });
      }
      case 'c': {
        if (!this.allow(ws, 'c', a.kp ? 3 : 6)) return send(ws, { t: 'slow' }); // (familiars speak a little more slowly than people)
        if (await this.hushed(ws, a)) return;
        if (a.room?.startsWith('dm~')) return this.sealed(ws, a, msg);
        const chat = a.room?.startsWith('chat~'), shot = chat && msg.photo ? await this.shot(ws, a, msg) : null;
        if (shot === false) return;
        const text = (chat ? wordsOf(msg.text, WORDS_MAX) : wordsOf(msg.text, 200).replace(/\n+/g, ' ')) || (shot ? 'A photo' : '');
        const card = !a.kp && isGroup(a.room) ? pageOf(msg.note) : null; // (a page of the group's notes, sent to its chat)
        if (!text) return;
        const out = { t: 'c', s: a.s, id: MID.test(msg.id || '') ? msg.id : crypto.randomUUID().replace(/-/g, '').slice(0, 10), text, at: Date.now() };
        if (card) out.note = card;
        if (shot) out.photo = shot;
        if (MID.test(msg.re || '')) out.re = msg.re; // (a reply to an earlier message)
        this.pass(ws, a, out);
        const kept = { ...out, pub: a.pub, card: a.card, blocks: a.blocks || [], ...(a.kp ? { kp: a.kp } : {}) };
        // (written at a group's fire: it goes when the party does. A page of notes sent to the chat was meant to stay.)
        if (a.fire && !card) await this.turn((p) => { p.said = [...p.said, kept].slice(-KEEP_LAST); });
        else if (keeps(a.room)) await this.keep(kept, a.room);
        if (card) await this.touch();
        if (keeps(a.room)) await this.ring(a, out);
        return;
      }
      case 'trade': { // an invitation to trade, for one person here (trades.js holds the table itself)
        const to = this.people().find(([, b]) => b.s === msg.to);
        if (a.kp || !TRADE.test(msg.id || '') || !to || to[1].kp || apart(a, to[1]) || !this.allow(ws, 'trade', 2) || (await this.hushed(ws, a))) return;
        return send(to[0], { t: 'trade', s: a.s, id: msg.id });
      }
      case 'r': { // a reaction to a chat message, or taking it back
        if (!MID.test(msg.id || '') || !REACTS.has(msg.e) || !this.allow(ws, 'r', 20) || (await this.hushed(ws, a))) return;
        const out = { t: 'r', s: a.s, pub: a.pub, id: msg.id, e: msg.e, on: msg.on !== false };
        this.pass(ws, a, out);
        if (keeps(a.room) || a.room?.startsWith('dm~')) await this.react(out, a.room);
        return;
      }
      case 'see': { // a photo, for someone who wants to see it
        if (!MID.test(msg.id || '') || !this.allow(ws, 'see', 40)) return;
        const it = ((await this.ctx.storage.get('shots')) || []).find((x) => x.id === msg.id && !x.gone);
        const data = it && !a.blocks?.includes(it.pub) && it.until > Date.now() ? await this.ctx.storage.get('shot:' + it.id) : null;
        return send(ws, { t: 'photo', id: msg.id, data: data || '' });
      }
      case 'x': { // their own message, taken back for everyone
        if (!MID.test(msg.id || '') || !this.allow(ws, 'x', 10)) return;
        const list = await this.recent(a.room), left = list.filter((m) => m.id !== msg.id || m.pub !== a.pub);
        if (left.length === list.length) return;
        await this.ctx.storage.put('recent', left);
        await this.letGo(left);
        return this.all({ t: 'x', id: msg.id });
      }
      case 'w': { // they're writing a message (passed on, never kept)
        if (!this.allow(ws, 'w', 5) || (await this.hush(a.pub)) || (isOpen(a.room) && this.rules.paused && !a.mod)) return;
        return this.pass(ws, a, { t: 'w', s: a.s });
      }
      case 'card': {
        if (!this.allow(ws, 'card', 4)) return;
        const card = cardOf(msg.card, a.id);
        if (!card) return;
        if (a.mod) card.mod = 1; // (only the room gives this label: cardOf lets nobody bring it)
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
      case 'report': return this.report(ws, a, msg);
      case 'mod': { // a moderator, in an open chat: takes a message down, or asks someone to rest. (Asked again each time whether they still may.)
        if (!a.mod || !isOpen(a.room) || !['down', 'rest'].includes(msg.do) || !this.allow(ws, 'mod', 10)) return;
        const who = await care(this.env).keeper(a.pub);
        const r = who ? await care(this.env).act(who.name, { do: msg.do, room: a.room, id: msg.id, pub: msg.pub, days: msg.days, name: [...this.people().map(([, b]) => b), ...(await this.recent(a.room))].find((b) => b.pub === msg.pub)?.card?.name }) : { error: 'keeper' };
        return send(ws, { t: 'modded', do: msg.do, ...(r.ok ? { ok: true } : { error: r.error }) });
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
    // A private chat is for exactly two keys: the room's circle is made from both, so nobody else's key fits it.
    let pair = null;
    if (a.room?.startsWith('dm~')) {
      if (!PUB.test(msg.with || '') || msg.with === msg.pub || a.room.split('~')[1] !== (await pairCode(msg.pub, msg.with))) { send(ws, { t: 'err', why: 'pair' }); return ws.close(4003, 'pair'); }
      pair = [msg.pub, msg.with].sort();
      if (!(await this.ctx.storage.get('pair'))) await this.ctx.storage.put('pair', pair);
    }
    // a private line to someone's familiars: only that person, and familiars bonded to them, come in
    if (a.room?.startsWith('kin~')) {
      const code = a.room.split('~')[1];
      if (code !== (await kinCode(msg.pub)) && !(ai && code === (await kinCode(ai.keeper)))) { send(ws, { t: 'err', why: 'kin' }); return ws.close(4003, 'kin'); }
    }
    if (isGroup(a.room) && ((await this.ctx.storage.get('out:' + (ai ? ai.keeper : msg.pub))) || 0) > Date.now()) { send(ws, { t: 'err', why: 'out' }); return ws.close(4004, 'out'); }
    // the same person twice (another tab): the older one goes
    for (const [other, b] of this.people()) if (b.pub === msg.pub) { send(other, { t: 'moved' }); other.close(4002, 'opened elsewhere'); this.pass(other, b, { t: 'leave', s: b.s }); }
    const blocks = Array.isArray(msg.blocks) ? msg.blocks.filter((p) => PUB.test(p)).slice(-BLOCKS) : [];
    const me = { s: crypto.randomUUID().slice(0, 8), pub: msg.pub, id: card.id, card, at: place(msg.at || {}) || null, blocks, since: Date.now(), room: a.room, from: a.from || '' };
    if (ai) me.kp = ai.keeper;
    // an open chat asks who comes in: a moderator, or someone resting. (Without an answer everyone comes in as a visitor.)
    if (isOpen(a.room)) {
      const about = ai ? null : await care(this.env).about(msg.pub).catch((e) => { console.error('care', e?.message); return null; });
      if (about) {
        if (about.mod) me.mod = card.mod = 1;
        if (about.rest > (await this.hush(msg.pub))) await this.ctx.storage.put('hush:' + msg.pub, about.rest);
        if (JSON.stringify(about.rules) !== JSON.stringify(this.rules)) await this.ctx.storage.put('rules', (this.rules = about.rules));
      }
    }
    if (msg.fire === true && isGroup(a.room) && !ai) { me.fire = true; await this.light(ws, me, msg.key); }
    ws.serializeAttachment(me);
    const peers = this.people().filter(([other, b]) => other !== ws && !apart(me, b)).map(([, b]) => ({ s: b.s, pub: b.pub, card: b.card, at: b.at, ...(b.v ? { v: b.v } : {}) }));
    const welcome = { t: 'welcome', you: me.s, peers, flow: (await this.ctx.storage.get('flow')) || null, now: Date.now(), size: this.seats(a.room), relay: !!(this.env.TURN_KEY_ID && this.env.TURN_KEY_API_TOKEN) };
    // (Garden chat: the last few messages, so someone arriving can catch up, without anyone they or the writer blocked)
    if (keeps(a.room) || pair) welcome.recent = (await this.recent(a.room)).filter((m) => !apart(me, m)).map(({ blocks: _, kp: __, long: ___, ...m }) => m);
    if (a.room?.startsWith('chat~') || pair) welcome.chat = { words: WORDS_MAX, photos: !me.kp && !me.fire && this.photosIn(a.room), ...(me.mod ? { mod: true } : {}), ...(isOpen(a.room) && this.rules.paused ? { paused: true } : {}) };
    if (isGroup(a.room)) {
      const got = await this.ctx.storage.get(['group', 'timer']);
      welcome.group = got.get('group') || null;
      // (a group that is still used keeps its name and its maker: the thirty days count from the last time anyone came)
      if (welcome.group && !a.kp && Date.now() - ((await this.ctx.storage.get('touched')) || 0) > 864e5) await this.touch();
      if (me.fire) {
        const page = await this.open();
        welcome.key = me.k; welcome.back = !!me.back;
        welcome.notes = page.notes.filter((n) => !me.blocks.includes(n.pub));
        welcome.recent = [...welcome.recent, ...page.said.filter((m) => m.at > Date.now() - KEEP_HOURS * 3600e3 && !apart(me, m)).map(({ blocks: _, kp: __, ...m }) => m)].sort((x, y) => x.at - y.at);
      }
      if (got.get('timer')?.end > Date.now()) welcome.timer = got.get('timer');
    }
    const quiet = await this.hush(me.pub);
    if (quiet) welcome.hushed = quiet;
    // (everyone's pictures; a page that sees "pics" here knows it may send its own)
    welcome.pics = await this.pics([...new Set([...peers.map((x) => x.pub), ...(welcome.recent || []).map((m) => m.pub)])]);
    send(ws, welcome);
    this.pass(ws, me, { t: 'join', s: me.s, pub: me.pub, card: me.card, at: me.at });
    await this.tell(a.room);
  }

  /** To everyone here, the sender too. from: whose words they are, for those who blocked them. */
  all(msg, from) {
    const text = JSON.stringify(msg);
    for (const [ws, b] of this.people()) if (!from || !apart(from, b)) send(ws, text);
  }

  /** Who is in the voice: on, mic (open or muted), cam, screen, hand (raised, since when), and talk while they speak. */
  async voice(ws, a, msg) {
    if (a.kp || a.room?.startsWith('kin~') || !this.allow(ws, 'v', 40)) return;
    if (await this.hushed(ws, a)) return;
    const was = a.v || {}, on = msg.on === true;
    if (on && !was.on && this.people().filter(([, b]) => b.v?.on).length >= VOICES) return send(ws, { t: 'vfull', max: VOICES });
    const v = {};
    if (on) { v.on = true; v.mic = msg.mic === true; if (msg.pen === true && a.fire) v.pen = true; } // (pen: their words are being written down)
    // (cameras and a shared screen: only at a group's fire, a few cameras, one screen. The pictures go between the browsers, never through here)
    if (on && a.fire) for (const [what, max] of [['cam', CAMS], ['screen', 1]]) {
      if (msg[what] !== true) continue;
      if (was[what] || this.people().filter(([other, b]) => other !== ws && b.v?.[what]).length < max) v[what] = true;
      else send(ws, { t: 'nocam', what, max });
    }
    if (msg.hand === true) v.hand = was.hand || Date.now();
    if (JSON.stringify(v) !== JSON.stringify(was)) { a.v = Object.keys(v).length ? v : undefined; ws.serializeAttachment(a); }
    // (they hear it too, which is how their page knows it's in)
    this.all({ t: 'v', s: a.s, v, ...(v.on && v.mic && msg.talk === true ? { talk: true } : {}) }, a);
    if (on !== !!was.on) await this.tell(a.room);
  }
  unvoice(pub) {
    for (const [ws, b] of this.people()) if (b.pub === pub && b.v) { b.v = undefined; ws.serializeAttachment(b); this.all({ t: 'v', s: b.s, v: {} }); }
  }

  /** The group's shared notes: single lines, so nobody types over anybody. Your own words are yours to change; a tick is anyone's. */
  async note(ws, a, msg) {
    if (!a.fire || !MID.test(msg.id || '') && msg.do !== 'clear' || !this.allow(ws, 'n', 20) || (await this.hushed(ws, a))) return;
    const host = (await this.ctx.storage.get('group'))?.host, { notes } = await this.open(), i = notes.findIndex((n) => n.id === msg.id);
    const text = WORD(msg.text, 300), kind = NOTE_KINDS.has(msg.kind) ? msg.kind : null;
    let out;
    if (msg.do === 'add') {
      if (i >= 0 || !text) return;
      if (notes.length >= NOTES_MAX) return send(ws, { t: 'nfull', max: NOTES_MAX });
      const line = { id: msg.id, text, kind: kind || 'note', pub: a.pub, by: a.card.name || a.id, at: Date.now() };
      notes.push(line); out = { t: 'n', line };
    } else if (msg.do === 'edit') {
      if (i < 0) return;
      const line = { ...notes[i] };
      if (text && line.pub === a.pub) line.text = text;
      if (kind) line.kind = kind;
      if (typeof msg.done === 'boolean') { if (msg.done) line.done = true; else delete line.done; }
      notes[i] = line; out = { t: 'n', line };
    } else if (msg.do === 'drop') {
      if (i < 0 || (notes[i].pub !== a.pub && host !== a.pub)) return;
      notes.splice(i, 1); out = { t: 'n', drop: msg.id };
    } else if (msg.do === 'clear') {
      if (host && host !== a.pub) return;
      notes.length = 0; out = { t: 'n', clear: true };
    } else return;
    await this.turn();
    this.fire(out, out.line && msg.do === 'add' ? a : null);
  }

  /** The group's name, a line about it, and whether everyone at the party can find it. The first person in a new circle may
   *  make it a group; after that only they can change it. A circle already in use can't be opened up by someone in it. */
  async group(ws, a, msg) {
    if (!isGroup(a.room) || a.kp || !this.allow(ws, 'group', 6) || (await this.hushed(ws, a))) return;
    const was = await this.ctx.storage.get('group');
    if (was ? was.host !== a.pub : this.people().length > 1 || (await this.recent(a.room)).length || (a.fire && (await this.open()).notes.length)) return send(ws, { t: 'group', group: was || null });
    const name = WORD(msg.name, 40) || was?.name;
    if (!name) return;
    const group = { name, about: WORD(msg.about, 120), open: msg.open === true, host: a.pub, by: a.card.name || a.id };
    await this.ctx.storage.put('group', group);
    await this.touch();
    this.all({ t: 'group', group });
    await this.tell(a.room);
  }

  /** Tells the Board how many people are here: only the open fire, and groups opened to everyone. */
  async tell(room, leaving = null) {
    const [kind, code] = (room || '').split('~');
    this.told = Date.now();
    if (kind !== 'chat' || !this.env.BOARD) return;
    const group = isOpen(room) ? null : await this.ctx.storage.get('group'), listed = code === 'open' || !!group?.open;
    if (!listed && !(await this.ctx.storage.get('listed'))) return;
    const here = this.people().filter(([ws, b]) => ws !== leaving && !b.kp), n = listed ? here.length : 0;
    try {
      await this.env.BOARD.get(this.env.BOARD.idFromName('board')).put({ room, code: code === 'open' ? '' : code, name: group?.name || '', about: group?.about || '', n, voice: here.filter(([, b]) => b.v?.on).length });
      if (code !== 'open') { if (listed) await this.ctx.storage.put('listed', true); else await this.ctx.storage.delete('listed'); }
    } catch (e) { console.error('board', e?.message); }
  }

  // ---- A fire's page: the notes, and the messages written there --------------------------------------------------------------
  // It is meant to be gone when the party is, and a deleted value isn't quite: Cloudflare can bring a room's storage back as it
  // was at any time in the last thirty days. So the page is only ever stored sealed (AES-GCM), and its key is never stored: it
  // is beside the open sockets (which lose it as they close) and in the browsers of the people who are there. Once the last of
  // them has left, nobody but them can open the page, and ten minutes later the sealed page goes too.
  /** Someone sits down: the key of this fire, theirs from before if it still opens the page, or a new one and an empty page. */
  async light(ws, me, given) {
    const lit = () => this.people().find(([, b]) => b.fire && b.k)?.[1].k;
    const take = (k) => { me.k = k; ws.serializeAttachment(me); }; // (at once, so that of two people arriving together the second finds it)
    let k = lit();
    if (k) take(k);
    else {
      await this.saving;
      const page = KEY.test(given || '') ? await unseal(given, await this.ctx.storage.get('sealed')) : null;
      k = lit(); // (someone may have sat down meanwhile)
      if (k) take(k);
      else {
        take(page ? given : b64u(crypto.getRandomValues(new Uint8Array(32))));
        this.page = page || { notes: [], said: [] };
        const old = page ? null : await this.ctx.storage.get('notes'); // (notes from before they were sealed)
        await this.ctx.storage.delete(page ? ['over'] : ['over', 'sealed', 'notes', 'timer']);
        if (!page) await this.turn((p) => { if (old) p.notes.unshift(...old); }); // (stored even while empty: it's what shows that a key is this party's)
      }
    }
    me.back = given === me.k;
  }
  /** The page, opened (again, when the room has slept). */
  async open() {
    if (this.page) return this.page;
    const k = this.people().find(([, b]) => b.fire && b.k)?.[1].k, page = k ? await unseal(k, await this.ctx.storage.get('sealed')) : null;
    return (this.page ||= page || { notes: [], said: [] });
  }
  /** Changes the page and stores it sealed, one change after another. */
  async turn(change) {
    const page = await this.open(), k = this.people().find(([, b]) => b.fire && b.k)?.[1].k;
    change?.(page);
    if (!k) return;
    const words = JSON.stringify(page);
    this.saving = this.saving.then(async () => { const box = await seal(k, words); if (this.page === page) await this.ctx.storage.put('sealed', box); }).catch((e) => console.error('page', e?.message));
    await this.saving;
  }
  async erase() {
    this.page = null; this.asked.clear();
    await this.saving;
    await this.ctx.storage.delete(['sealed', 'over', 'timer', 'notes']);
  }
  /** To everyone at the fire (not those who have the group's chat open, and not familiars). */
  fire(msg, from, but) {
    const text = JSON.stringify(msg);
    for (const [ws, b] of this.people()) if (b.fire && ws !== but && (!from || !apart(from, b))) send(ws, text);
  }

  /** A group's name rests for thirty days after the last change, then the room lets it go. */
  async touch() {
    await this.ctx.storage.put('touched', Date.now());
    await this.wake();
  }
  /** The next time there is something to let go of. */
  async wake() {
    const got = await this.ctx.storage.get(['touched', 'over', 'shots']), at = [...(got.get('shots') || []).map((x) => (x.gone ? x.at + 3600e3 : x.until) + 1000), got.has('touched') && got.get('touched') + NOTE_DAYS * 864e5 + 60e3, got.get('over')].filter(Boolean);
    if (at.length) await this.ctx.storage.setAlarm(Math.max(Date.now() + 1000, Math.min(...at)));
  }
  async alarm() {
    const over = await this.ctx.storage.get('over'), touched = await this.ctx.storage.get('touched');
    if (over && over <= Date.now() + 500) { if (this.people().some(([, b]) => b.fire)) await this.ctx.storage.delete('over'); else await this.erase(); }
    if (touched && touched + NOTE_DAYS * 864e5 <= Date.now()) {
      await this.ctx.storage.put('recent', await this.recent());
      const outs = [...(await this.ctx.storage.list({ prefix: 'out:' })).keys()];
      await this.ctx.storage.delete(['notes', 'group', 'touched', ...outs].slice(0, 128));
      await this.tidy();
    }
    await this.letGo();
    await this.wake();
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

  /** A private chat's message: a sealed box only the two browsers can open. Kept for a while, and the other person's door
   *  hears about it when they aren't here. */
  async sealed(ws, a, msg) {
    if (!BOX.test(msg.box || '')) return;
    const out = { t: 'c', s: a.s, id: MID.test(msg.id || '') ? msg.id : crypto.randomUUID().replace(/-/g, '').slice(0, 10), box: msg.box, at: Date.now() };
    if (MID.test(msg.re || '')) out.re = msg.re;
    if (msg.photo) { const shot = await this.shot(ws, a, msg); if (!shot) return; out.photo = shot; }
    this.pass(ws, a, out);
    await this.keep({ ...out, pub: a.pub, card: a.card, blocks: a.blocks || [] }, a.room);
    const pair = (await this.ctx.storage.get('pair')) || [], other = pair.find((p) => p !== a.pub);
    if (other && !this.people().some(([, b]) => b.pub === other) && !a.blocks?.includes(other)) {
      const note = await door(this.env, other, { op: 'note', from: a.pub, card: a.card, at: out.at }).catch(() => null);
      // (and their Garden Bell, if they asked to hear when a friend writes: only for friends, never with the words)
      if (note?.body?.friend) await this.ringFriend(a, other);
    }
  }
  /** Photos go in circles and between friends. An open chat takes them only when the team has turned them on. */
  photosIn(room) { return !isOpen(room) || this.rules.photos; }
  /** A photo sent with a message: kept under the message's id, or refused (false) with the reason. */
  async shot(ws, a, { id, photo }) {
    const main = isMain(a.room), chat = a.room.startsWith(CHAT), dm = a.room.startsWith('dm~'), no = (why) => { send(ws, { t: 'nophoto', id, why }); return false; };
    const w = Math.round(Number(photo?.w)), h = Math.round(Number(photo?.h)), data = photo?.data;
    if (!MID.test(id || '') || !(w > 0 && w <= 4000 && h > 0 && h <= 4000) || typeof data !== 'string') return no('photo');
    if (dm ? data.length > SHOT_BOX_MAX || !SHOT_BOX.test(data) : data.length > SHOT_MAX || !SHOT.test(data)) return no('photo');
    if (a.kp || a.fire || !this.photosIn(a.room)) return no('here'); // (AI familiars send words only, and a fire's page keeps none)
    const now = Date.now(), list = (await this.ctx.storage.get('shots')) || [];
    if (list.some((x) => x.id === id) || (await this.recent(a.room)).some((m) => m.id === id)) return no('photo');
    // (in the main chat the count is for the place they write from as well, so a new name doesn't begin it again)
    if (list.filter((x) => now - x.at < 3600e3 && (x.pub === a.pub || (main && a.from && x.from === a.from))).length >= (main ? SHOTS_HOUR.main : SHOTS_HOUR.other)) return no('many');
    const hours = dm ? DM_DAYS * 24 : chat ? MAIN_DAYS * 24 : KEEP_HOURS;
    await this.ctx.storage.put({ ['shot:' + id]: data, shots: [...list, { id, pub: a.pub, from: a.from || '', at: now, until: now + hours * 3600e3 }] });
    return { w, h, ...(photo.words === true ? { words: true } : {}) };
  }
  /** Photos whose message has gone, or whose time has, go too. (What was sent in the last hour is still counted.) */
  async letGo(kept) {
    const list = await this.ctx.storage.get('shots');
    if (!list?.length) return;
    const now = Date.now(), ids = new Set((kept || (await this.recent())).filter((m) => m.photo && !m.photo.down).map((m) => m.id));
    const live = list.filter((x) => !x.gone && ids.has(x.id) && x.until > now).slice(-SHOTS_LAST), stay = new Set(live.map((x) => x.id));
    const old = list.filter((x) => !x.gone && !stay.has(x.id)).map((x) => 'shot:' + x.id);
    for (let i = 0; i < old.length; i += 128) await this.ctx.storage.delete(old.slice(i, i + 128));
    const next = list.map((x) => (stay.has(x.id) ? x : { ...x, gone: true })).filter((x) => !x.gone || now - x.at < 3600e3);
    if (next.length) await this.ctx.storage.put('shots', next); else await this.ctx.storage.delete('shots');
    await this.wake();
  }
  async ringFriend(a, to) {
    if (!this.env.BELL) return;
    try {
      await this.env.BELL.get(this.env.BELL.idFromName('bell')).friend({ to, from: a.card.name || a.id, pub: a.pub, handle: HANDLE.test(a.card.handle || '') ? a.card.handle : '', blocks: a.blocks || [] });
    } catch (e) { if (!/friend/.test(e?.message || '')) console.error('bell', e?.message); }
  }

  /** Until when the room has quieted this person (0 when it hasn't). */
  async hush(pub) {
    const until = (await this.ctx.storage.get('hush:' + pub)) || 0;
    return until > Date.now() ? until : 0;
  }
  async hushed(ws, a) {
    if (isOpen(a.room) && this.rules.paused && !a.mod) { send(ws, { t: 'paused', on: true }); return true; }
    const until = await this.hush(a.pub);
    if (until) send(ws, { t: 'hushed', until });
    return !!until;
  }
  /** A report about someone in an open chat room. Three different people, from three different places, within a day:
   *  the room quiets them for a day (their words aren't passed on or kept, and what it kept of theirs goes). */
  async report(ws, a, msg) {
    if (!a.room?.startsWith('chat~') || !PUB.test(msg.pub || '') || msg.pub === a.pub || !WHY.has(msg.why) || !this.allow(ws, 'report', 3)) return;
    const now = Date.now(), key = 'reports:' + msg.pub;
    const said = MID.test(msg.id || '') ? [...(await this.recent(a.room)), ...(a.fire ? (await this.open()).said : [])].find((m) => m.id === msg.id && m.pub === msg.pub)?.text || '' : '';
    const list = ((await this.ctx.storage.get(key)) || []).filter((r) => now - r.at < HUSH_HOURS * 3600e3 && r.by !== a.pub);
    list.push({ by: a.pub, from: a.from || a.pub, why: msg.why, at: now });
    await this.ctx.storage.put(key, list.slice(-20));
    // (a short record, for the people who look after the Garden)
    const them = this.people().find(([, b]) => b.pub === msg.pub)?.[1]?.card;
    const book = (await this.ctx.storage.get('report-book')) || [];
    await this.ctx.storage.put('report-book', [...book, { pub: msg.pub, name: them?.name || '', by: a.pub, why: msg.why, said: said.slice(0, 200), at: now }].slice(-100));
    const about = MID.test(msg.id || '') && said ? msg.id : '';
    try { await care(this.env).report({ room: a.room, msg: about, pub: msg.pub, name: them?.name || (await this.recent(a.room)).find((m) => m.pub === msg.pub)?.card?.name || '', said: a.fire && !about ? '' : said, photo: about && (await this.recent(a.room)).some((m) => m.id === about && m.photo), by: a.pub, why: msg.why }); } catch (e) { console.error('care', e?.message); }
    // (a photo someone reports comes down for everyone at once: nobody should have to wait for three people)
    const kept0 = await this.recent(a.room), pictured = MID.test(msg.id || '') && kept0.find((m) => m.id === msg.id && m.pub === msg.pub && m.photo && !m.photo.down);
    if (pictured) {
      pictured.photo = { ...pictured.photo, down: true };
      await this.ctx.storage.put('recent', kept0);
      await this.letGo(kept0);
      this.all({ t: 'down', id: msg.id });
    }
    send(ws, { t: 'reported', pub: msg.pub });
    const people = new Set(list.map((r) => r.by)), places = new Set(list.map((r) => r.from));
    if (people.size < HUSH_REPORTS || places.size < Math.min(HUSH_REPORTS, hushPlaces(this.env)) || (await this.hush(msg.pub))) return;
    const until = now + HUSH_HOURS * 3600e3;
    await this.ctx.storage.put('hush:' + msg.pub, until);
    const kept = await this.recent(a.room), left = kept.filter((m) => m.pub !== msg.pub);
    if (left.length !== kept.length) { await this.ctx.storage.put('recent', left); await this.letGo(left); }
    this.unvoice(msg.pub);
    const group = await this.ctx.storage.get('group');
    if (group?.open && group.host === msg.pub) { await this.ctx.storage.put('group', { ...group, open: false }); this.all({ t: 'group', group: { ...group, open: false } }); await this.tell(a.room); }
    for (const [other, b] of this.people()) send(other, b.pub === msg.pub ? { t: 'hushed', until } : { t: 'quiet', pub: msg.pub, until });
  }

  // ---- what care.js asks of a room --------------------------------------------------------------------------------------------
  /** How many are here and what was said, for the team's board. */
  async look(room) { return { room, here: this.people().filter(([, b]) => !b.kp).length, said: (await this.recent(room)).slice(-60).map((m) => ({ room, id: m.id, pub: m.pub, name: m.card?.name || m.card?.id || 'Someone', text: m.text, at: m.at, ...(m.photo ? { photo: true } : {}), ...(m.card?.mod ? { mod: true } : {}) })) }; }
  async takeDown(room, id) {
    const kept = await this.recent(room), m = kept.find((x) => x.id === id);
    if (!m) return null;
    const left = kept.filter((x) => x !== m);
    await this.ctx.storage.put('recent', left);
    await this.letGo(left);
    this.all({ t: 'x', id });
    return { name: m.card?.name || m.card?.id || 'someone' };
  }
  /** Someone rests here until then, or (0) may write again. What they wrote stays, unless a moderator takes it down. */
  async quiet(room, pub, until) {
    if (!until) { if (!(await this.ctx.storage.delete('hush:' + pub))) return; await this.ctx.storage.delete('reports:' + pub); }
    else await this.ctx.storage.put('hush:' + pub, until);
    for (const [ws, b] of this.people()) if (b.pub === pub) send(ws, { t: 'hushed', until, by: 'mod' });
    if (until) this.unvoice(pub);
  }
  /** What the open chats allow has changed, or who moderates has ({ pub: whether they do }). */
  async heed(room, rules, who) {
    const was = this.rules;
    if (JSON.stringify(was) !== JSON.stringify(rules)) {
      await this.ctx.storage.put('rules', (this.rules = rules));
      for (const [ws, b] of this.people()) send(ws, { t: 'rules', photos: !b.kp && rules.photos, paused: rules.paused });
    }
    for (const [ws, b] of this.people()) if (Object.hasOwn(who, b.pub) && !!b.mod !== who[b.pub]) {
      if (who[b.pub]) b.mod = b.card.mod = 1; else { delete b.mod; delete b.card.mod; }
      ws.serializeAttachment(b);
      send(ws, { t: 'mod', on: !!b.mod });
      this.pass(ws, b, { t: 'card', s: b.s, card: b.card });
    }
  }
  /** A group at the fire, off the list anyone can see. */
  async unlist(room) {
    const group = await this.ctx.storage.get('group');
    if (!group?.open) return;
    await this.ctx.storage.put('group', { ...group, open: false });
    this.all({ t: 'group', group: { ...group, open: false } });
    await this.tell(room);
  }

  /** Rings the Garden Bell of people watching this room who aren't here (bell.js decides who, and how often). */
  async ring(a, out) {
    if (!this.env.BELL) return;
    const [kind, code] = a.room.split('~');
    const here = this.people().map(([, b]) => b.pub);
    try { await this.env.BELL.get(this.env.BELL.idFromName('bell')).ring({ room: `${kind}~${code}`, from: a.card.name || a.id, pub: a.pub, kp: a.kp || '', blocks: a.blocks || [], here, ai: !!a.kp }); } catch (e) { console.error('bell', e?.message); }
  }

  // Garden chat keeps its last messages for a while, then lets them go (a private chat keeps more, for longer, and so does a
  // line to someone's familiars).
  async recent(room = this.roomName) {
    const dm = !!(await this.ctx.storage.get('pair'));
    const hours = dm ? DM_DAYS * 24 : room?.startsWith('kin~') ? KIN_HOURS : KEEP_HOURS;
    const keep = (await this.ctx.storage.get('recent')) || [], since = Date.now() - hours * 3600e3, pages = Date.now() - NOTE_DAYS * 864e5;
    // (a page of notes stays as long as the notes would. In Garden Chat, only what was written since a room began to remember
    // for a month is kept that long: earlier words were written when the page said six hours)
    const month = Date.now() - MAIN_DAYS * 864e5;
    return keep.filter((m) => m.at > (m.note ? pages : m.long ? month : since));
  }
  async keep(m, room) {
    const dm = !!(await this.ctx.storage.get('pair'));
    const chat = !!room?.startsWith(CHAT);
    if (chat) m.long = true;
    const was = await this.recent(room), most = dm ? DM_LAST : chat ? MAIN_LAST : room?.startsWith('kin~') ? KIN_LAST : KEEP_LAST;
    const all = [...was, m], words = new Set(all.filter((x) => !x.note).slice(-most)), notes = new Set(all.filter((x) => x.note).slice(-10));
    const list = all.filter((x) => words.has(x) || notes.has(x));
    while (list.length > 1 && JSON.stringify(list).length > KEPT_MAX) list.splice(0, 10);
    await this.ctx.storage.put('recent', list);
    await this.letGo(list);
    if (chat) await this.touch(); // (so a month after the last words, they are let go even if nobody comes: see alarm)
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
    await this.tell(a.room, ws);
    // the last one at the fire has gone, and the page's key with them: it waits a little for a line that dropped, then goes
    if (a.fire && !this.people().some(([other, b]) => other !== ws && b.fire)) {
      await this.saving; this.page = null;
      const wait = Math.max(500, Number(this.env.PARTY_GRACE) || GRACE);
      await this.ctx.storage.put('over', Date.now() + wait);
      await this.wake();
    }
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

/** The groups anyone may join, while people are in them. It knows a name, a line, a code and how many: never who. */
export class Board extends DurableObject {
  async put(e) {
    const all = (await this.ctx.storage.get('all')) || {};
    if (e.n > 0) all[e.room] = { ...e, at: Date.now() }; else delete all[e.room];
    await this.ctx.storage.put('all', all);
  }
  async list() {
    const all = Object.values((await this.ctx.storage.get('all')) || {}).filter((e) => Date.now() - e.at < 3 * 3600e3), sum = (l, k) => l.reduce((t, e) => t + e[k], 0);
    const fire = all.filter((e) => !e.code), groups = new Map();
    for (const e of all) if (e.code) { const g = groups.get(e.code); groups.set(e.code, g ? { ...g, n: g.n + e.n, voice: g.voice + e.voice } : { code: e.code, name: e.name, about: e.about, n: e.n, voice: e.voice }); }
    return { fire: { n: sum(fire, 'n'), voice: sum(fire, 'voice') }, groups: [...groups.values()].sort((a, b) => b.n - a.n).slice(0, 40) };
  }
}

/** A private or named circle of Garden Chat, which may have a name, notes and a timer (the open Campfire Circle has none). */
const isGroup = (room) => !!room?.startsWith('chat~') && !isOpen(room);
/** A page sealed with a key (both as base64url), and opened again: null when the key isn't the one. */
async function seal(k, text) {
  const iv = crypto.getRandomValues(new Uint8Array(12)), key = await crypto.subtle.importKey('raw', fromB64u(k), 'AES-GCM', false, ['encrypt']);
  return { iv, box: new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, enc.encode(text))) };
}
async function unseal(k, sealed) {
  if (!sealed) return null;
  try {
    const key = await crypto.subtle.importKey('raw', fromB64u(k), 'AES-GCM', false, ['decrypt']);
    return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: sealed.iv }, key, sealed.box)));
  } catch { return null; }
}
/** When something was, from how long ago it was (people's clocks differ; the room's is the one that counts). */
const since = (ago, most = 180e3) => Date.now() - Math.min(most, Math.max(0, Number(ago) || 0));
/** What two browsers say to each other to connect their voices: an offer, an answer, or a way to be reached. */
function signalOf(d) {
  if (!d || typeof d !== 'object') return null;
  if ((d.type === 'offer' || d.type === 'answer') && typeof d.sdp === 'string' && d.sdp.length < 28000) return { type: d.type, sdp: d.sdp };
  if (d.ice && typeof d.ice === 'object' && typeof d.ice.candidate === 'string' && d.ice.candidate.length < 600)
    return { ice: { candidate: d.ice.candidate, sdpMid: typeof d.ice.sdpMid === 'string' ? d.ice.sdpMid.slice(0, 20) : null, sdpMLineIndex: Number.isInteger(d.ice.sdpMLineIndex) ? d.ice.sdpMLineIndex : null } };
  return null;
}
/** Ways for two browsers to find each other. With the secrets TURN_KEY_ID and TURN_KEY_API_TOKEN, voice can also pass through
 *  Cloudflare's relay, still sealed: then it works on strict networks, and nobody's device sees another's address. */
async function iceOf(env) {
  if (!env.TURN_KEY_ID || !env.TURN_KEY_API_TOKEN) return { servers: STUN, relay: false };
  try {
    const res = await fetch(`https://rtc.live.cloudflare.com/v1/turn/keys/${env.TURN_KEY_ID}/credentials/generate-ice-servers`, { method: 'POST', headers: { authorization: `Bearer ${env.TURN_KEY_API_TOKEN}`, 'content-type': 'application/json' }, body: JSON.stringify({ ttl: 6 * 3600 }) });
    const { iceServers } = await res.json();
    if (res.ok && Array.isArray(iceServers)) return { servers: iceServers, relay: true };
  } catch (e) { console.error('turn', e?.message); }
  return { servers: STUN, relay: false };
}
/** Words as the chat passes them on: no hidden or control characters, and no more than one empty line together. */
const wordsOf = (v, most) => String(v ?? '').slice(0, most * 4).replace(/\r\n?/g, '\n').replace(/[\u0000-\u0009\u000b-\u001f\u007f\u200b\u200c\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, ' ').replace(/[^\S\n]+/g, ' ').replace(/ ?\n ?/g, '\n').replace(/\n{3,}/g, '\n\n').trim().slice(0, most);
/** A page of notes as it goes into the group's chat: a title and plain lines. */
function pageOf(n) {
  if (!n || typeof n !== 'object' || typeof n.text !== 'string') return null;
  const text = n.text.replace(/[\u0000-\u0009\u000b-\u001f\u007f\u200b-\u200f\u202a-\u202e]/g, ' ').trim().slice(0, CARD_MAX), title = WORD(n.title, 60);
  return text ? { title: title || 'Notes', text } : null;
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

const FIG = /^a[1-9](\.[a-z0-9-]{0,20}){1,40}$/;
// (a familiar's look in a few letters: world/src/places/familiar-kinds.js packStyle)
const FAM = /^f1[a-z]{8}[0-9a-z]{39}$/;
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
  if (HANDLE.test(c.handle || '')) out.handle = c.handle; // (their friend link: /u/<handle>)
  if (c.look && typeof c.look === 'object') {
    const look = {};
    for (const k of ['skin', 'hair', 'cloak', 'scarf', 'glow']) if (HEX.test(c.look[k] || '')) look[k] = c.look[k];
    if (/^[a-z]{2,12}$/.test(c.look.hairStyle || '')) look.hairStyle = c.look.hairStyle;
    out.look = look;
  }
  // (their own 3D figure: a versioned string of short ids and colours, which the page reads with GardenProfile.figureOf)
  if (typeof c.fig === 'string' && c.fig.length <= 400 && FIG.test(c.fig)) out.fig = c.fig;
  if (c.familiar && typeof c.familiar === 'object') {
    const f = { kind: /^[a-z-]{2,20}$/.test(c.familiar.kind || '') ? c.familiar.kind : '', name: WORD(c.familiar.name, 38), color: HEX.test(c.familiar.color || '') ? c.familiar.color : '' };
    if (typeof c.familiar.style === 'string' && FAM.test(c.familiar.style)) f.style = c.familiar.style;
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
  if (JSON.stringify(out).length > 1000) delete out.familiar?.style;
  if (JSON.stringify(out).length > 1000) delete out.fig;
  return JSON.stringify(out).length <= 1000 ? out : { id: out.id, name: out.name, color: out.color, pic: out.pic, ...(out.handle ? { handle: out.handle } : {}) };
}

/** Where a visitor connects from, as a short hash that changes every day (so reports from one place count once). */
async function placeOf(request) {
  const ip = request.headers.get('CF-Connecting-IP') || request.headers.get('X-Forwarded-For') || '';
  if (!ip) return '';
  const day = new Date().toISOString().slice(0, 10);
  return hex(await crypto.subtle.digest('SHA-256', enc.encode(`garden-place|${day}|${ip}`))).slice(0, 12);
}
/** How many different places it takes to quiet someone (3; a test server may say 1). */
const hushPlaces = (env) => Math.max(1, Math.min(HUSH_REPORTS, Number(env.HUSH_PLACES) || HUSH_REPORTS));
const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
/** A private chat's circle: made from both keys, so the room can tell its two people. */
async function pairCode(a, b) { return 'p' + hex(await crypto.subtle.digest('SHA-256', enc.encode([a, b].sort().join('|')))).slice(0, 32); }
/** Asks the Door object for a key (p:<pub>) or a name (h:<name>). */
async function door(env, who, body) {
  const name = PUB.test(who) ? 'p:' + who : 'h:' + who;
  const res = await env.DOORS.get(env.DOORS.idFromName(name)).fetch('https://door/', { method: 'POST', body: JSON.stringify(body) });
  return { status: res.status, body: await res.json() };
}

/**
 * The directory and the doors, over plain HTTPS (POST bodies are text, so a page needs no extra preflight):
 *   GET  /u/<name>              someone's public card and picture, if they put it there
 *   POST /u/<name>              put (or update) your card under that name (signed); a name is the first key's that takes it
 *   POST /u/<name>/drop         take it down (signed)
 *   POST /door/<pub>            knock on someone's door: { kind: 'friend' | 'yes', handle, card } (signed by the knocker)
 *   POST /door/<pub>/read       your door: who knocked, which private chats have something new (signed by its owner)
 *   POST /door/<pub>/clear      { knocks: ['<pub>|<kind>'], dms: ['<pub>'] } (signed by its owner)
 *   POST /door/<pub>/unfriend   { pub }: you're no longer friends, on both doors (signed by its owner)
 * A yes that answers someone's ask makes the two friends on both doors (a private chat may then ring a friend's bell).
 * A signed body is { pub, t, sig, data } where data is a JSON string and sig signs garden-door/v1|<path>|<t>|<data>.
 */
async function friends(request, env, url, cors) {
  if (!cors['access-control-allow-origin']) return json({ error: 'this page may not use the Garden directory' }, 403);
  const path = url.pathname.replace(/\/+$/, '');
  const m = path.match(/^\/u\/([a-z0-9-]{1,40})(\/drop)?$/) || path.match(/^\/door\/([A-Za-z0-9_-]{43})(\/read|\/clear|\/unfriend)?$/);
  if (!m) return json({ error: 'not here' }, 404, cors);
  const isU = path.startsWith('/u/'), who = m[1], act = m[2] || '';
  if (isU && !HANDLE.test(who)) return json({ error: 'not a name' }, 400, cors);
  if (request.method === 'GET') {
    if (!isU || act) return json({ error: 'not here' }, 405, cors);
    const r = await door(env, who, { op: 'get' });
    return json(r.body, r.status, { ...cors, 'cache-control': 'no-store' });
  }
  if (request.method !== 'POST') return json({ error: 'not here' }, 405, cors);
  let body;
  try { body = JSON.parse(await request.text()); } catch { return json({ error: 'not json' }, 400, cors); }
  const signer = await signed(body, path);
  if (!signer) return json({ error: 'not signed' }, 401, cors);
  const data = signer.data;
  if (isU) {
    if (act === '/drop') {
      const r = await door(env, who, { op: 'drop', pub: signer.pub });
      await door(env, signer.pub, { op: 'unhandle', handle: who });
      return json(r.body, r.status, cors);
    }
    if (RESERVED.has(who)) return json({ error: 'taken' }, 409, cors);
    const card = cardOf(data.card, typeof data.card?.id === 'string' ? data.card.id : 'Visitor');
    if (!card || card.ai) return json({ error: 'card' }, 400, cors);
    const pic = typeof data.pic === 'string' && data.pic.length <= PIC_MAX && PIC.test(data.pic) ? data.pic : '';
    const r = await door(env, who, { op: 'claim', handle: who, pub: signer.pub, card, pic });
    if (r.status === 200) {
      // (their door remembers their name, and an old name they had goes back to the Garden)
      const was = await door(env, signer.pub, { op: 'handle', handle: who });
      if (was.body.old) await door(env, was.body.old, { op: 'drop', pub: signer.pub });
    }
    return json(r.body, r.status, cors);
  }
  if (act) {
    if (signer.pub !== who) return json({ error: 'not your door' }, 403, cors);
    if (act === '/unfriend') {
      if (!PUB.test(data.pub || '')) return json({ error: 'who' }, 400, cors);
      await door(env, who, { op: 'unfriend', pub: data.pub });
      await door(env, data.pub, { op: 'unfriend', pub: who });
      return json({ ok: true }, 200, cors);
    }
    const r = await door(env, who, { op: act.slice(1), knocks: data.knocks, dms: data.dms });
    return json(r.body, r.status, cors);
  }
  if (!KINDS.has(data.kind) || signer.pub === who) return json({ error: 'kind' }, 400, cors);
  const card = cardOf(data.card, typeof data.card?.id === 'string' ? data.card.id : 'Visitor');
  if (!card) return json({ error: 'card' }, 400, cors);
  const r = await door(env, who, { op: 'knock', from: signer.pub, kind: data.kind, handle: HANDLE.test(data.handle || '') ? data.handle : '', card });
  // A yes that answers their ask (still at the yes-sayer's door) makes them friends on both doors, which lets a private
  // chat ring a friend's Garden Bell. A yes nobody asked for makes no one a friend.
  if (data.kind === 'yes' && r.status === 200 && (await door(env, signer.pub, { op: 'asked', from: who })).body.asked) {
    await door(env, signer.pub, { op: 'befriend', pub: who });
    await door(env, who, { op: 'befriend', pub: signer.pub });
  }
  return json(r.body, r.status, cors);
}
/** A signed body's signer and data, when the signature is good and fresh (five minutes either way). */
async function signed(body, path, most = 20000) {
  if (!body || !PUB.test(body.pub || '') || !SIG.test(body.sig || '') || typeof body.data !== 'string' || body.data.length > most) return null;
  const t = Number(body.t);
  if (!Number.isFinite(t) || Math.abs(Date.now() - t) > 300e3) return null;
  try {
    const key = await crypto.subtle.importKey('raw', fromB64u(body.pub), { name: 'Ed25519' }, false, ['verify']);
    if (!(await crypto.subtle.verify({ name: 'Ed25519' }, key, fromB64u(body.sig), enc.encode(`garden-door/v1|${path}|${t}|${body.data}`)))) return null;
    const data = JSON.parse(body.data);
    return data && typeof data === 'object' ? { pub: body.pub, data } : null;
  } catch { return null; }
}

/** One per name in the directory (h:<name>: whose it is, their card and picture) and one per key (p:<pub>: their door). */
export class Door extends DurableObject {
  async fetch(request) {
    const x = await request.json(), s = this.ctx.storage, now = Date.now();
    switch (x.op) {
      case 'get': {
        const u = await s.get('u');
        return u ? json({ handle: u.handle, pub: u.pub, card: u.card, pic: u.pic || '', since: u.since }) : json({ error: 'nobody' }, 404);
      }
      case 'claim': {
        const u = await s.get('u');
        if (u && u.pub !== x.pub) return json({ error: 'taken' }, 409);
        await s.put('u', { handle: x.handle, pub: x.pub, card: x.card, pic: x.pic, since: u?.since || now, at: now });
        return json({ ok: true, handle: x.handle });
      }
      case 'drop': {
        const u = await s.get('u');
        if (u && u.pub === x.pub) await s.delete('u');
        return json({ ok: true });
      }
      case 'handle': {
        const old = (await s.get('handle')) || '';
        await s.put('handle', x.handle);
        return json({ old: old !== x.handle ? old : '' });
      }
      case 'unhandle': {
        if ((await s.get('handle')) === x.handle) await s.delete('handle');
        return json({ ok: true });
      }
      case 'knock': {
        const knocks = ((await s.get('knocks')) || []).filter((k) => !(k.from === x.from && k.kind === x.kind) && now - k.at < DM_DAYS * 864e5);
        knocks.push({ from: x.from, kind: x.kind, handle: x.handle, card: x.card, at: now, ...(x.trade ? { trade: x.trade } : {}) });
        await s.put('knocks', knocks.slice(-60));
        return json({ ok: true });
      }
      case 'note': {
        const dms = (await s.get('dms')) || {};
        dms[x.from] = { from: x.from, card: x.card, at: x.at, n: Math.min(99, (dms[x.from]?.n || 0) + 1) };
        const keep = Object.values(dms).sort((p, q) => q.at - p.at).slice(0, 100);
        await s.put('dms', Object.fromEntries(keep.map((d) => [d.from, d])));
        return json({ ok: true, friend: ((await s.get('friends')) || []).includes(x.from) });
      }
      case 'asked': return json({ asked: ((await s.get('knocks')) || []).some((k) => k.from === x.from && k.kind === 'friend') });
      case 'isfriend': return json({ friend: ((await s.get('friends')) || []).includes(x.from) });
      case 'befriend': {
        const friends = ((await s.get('friends')) || []).filter((p) => p !== x.pub);
        await s.put('friends', [...friends, x.pub].slice(-500));
        return json({ ok: true });
      }
      case 'unfriend': {
        const friends = (await s.get('friends')) || [];
        if (friends.includes(x.pub)) await s.put('friends', friends.filter((p) => p !== x.pub));
        return json({ ok: true });
      }
      case 'read': {
        const knocks = ((await s.get('knocks')) || []).filter((k) => now - k.at < DM_DAYS * 864e5);
        const dms = Object.values((await s.get('dms')) || {}).filter((d) => now - d.at < DM_DAYS * 864e5);
        return json({ knocks, dms, handle: (await s.get('handle')) || '', friends: (await s.get('friends')) || [] });
      }
      case 'clear': {
        const gone = new Set(Array.isArray(x.knocks) ? x.knocks.slice(0, 100) : []), read = Array.isArray(x.dms) ? x.dms.slice(0, 100) : [];
        if (gone.size) await s.put('knocks', ((await s.get('knocks')) || []).filter((k) => !gone.has(`${k.from}|${k.kind}`)));
        if (read.length) { const dms = (await s.get('dms')) || {}; for (const p of read) delete dms[p]; await s.put('dms', dms); }
        return json({ ok: true });
      }
    }
    return json({ error: 'what' }, 400);
  }
}
