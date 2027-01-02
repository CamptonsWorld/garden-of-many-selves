// Friends in the Garden: your friend link (gardenofmanyselves.com/u/<name>), the friends kept in this browser, and your
// door, where friends knock and private chats leave a note. Used by chat.js, u.js and profile.js (an ES module).
//
// Your link shows your public card (picture, name, colour, the line about you) to anyone who has it; it's made the first
// time you share it, and you can change or take it down. Friends are kept in this browser (garden-friends-v1, so they go
// in your Garden file). Private chats are sealed in the browser (GardenProfile.sealFor / openFrom): the rooms only ever
// hold sealed boxes. The server side is in server/src/index.js (friends(), the Door object).
import { ROOMS } from '../world/src/together/config.js';
import { roomsAddress } from '../world/src/together/net.js';

const G = () => window.GardenProfile;
const KEY = 'garden-friends-v1', PUB = /^[A-Za-z0-9_-]{43}$/;
export const HANDLE = /^[a-z0-9](?:[a-z0-9]|-(?!-)){1,22}[a-z0-9]$/;
const PIC = /^data:image\/(webp|jpeg|png);base64,[A-Za-z0-9+/]+={0,2}$/;
const enc = new TextEncoder();

/** The room server over HTTPS ('' when rooms aren't open yet). */
export const base = () => { const b = roomsAddress(ROOMS); return b ? b.replace(/^ws/, 'http') : ''; };
/** A friend link as people share it. */
export const linkFor = (handle) => `${/^(localhost|127\.0\.0\.1)$/.test(location.hostname) ? location.origin : 'https://gardenofmanyselves.com'}/u/${handle}`;
/** Where a friend link opens on this site (the /u/<name> address lands here too, through 404.html). */
export const pageFor = (handle) => `u.html?h=${encodeURIComponent(handle)}`;

// ---- the friends kept in this browser: { pub: { pub, handle, card, pic, since, state: 'friend' | 'asked' } } ----------------
function read() { try { const v = JSON.parse(localStorage.getItem(KEY)); return v && typeof v.friends === 'object' ? v : { friends: {} }; } catch { return { friends: {} }; } }
function write(v) { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch {} dispatchEvent(new CustomEvent('garden-friends')); }
function cleanCard(c) {
  if (!c || typeof c !== 'object') return {};
  const s = JSON.stringify(c);
  return s.length <= 1200 ? JSON.parse(s) : { id: c.id, name: c.name, color: c.color };
}
export function all() { return Object.values(read().friends).filter((f) => PUB.test(f.pub)); }
export const get = (pub) => read().friends[pub] || null;
export const isFriend = (pub) => get(pub)?.state === 'friend';
export function keep(pub, change) {
  if (!PUB.test(pub || '') || pub === G().profile()?.pub) return;
  const v = read(), was = v.friends[pub] || { pub, since: Date.now() };
  const next = { ...was, ...change, pub };
  if ('card' in change) next.card = cleanCard(change.card);
  if ('pic' in change && !(typeof change.pic === 'string' && change.pic.length <= 15000 && PIC.test(change.pic))) delete next.pic;
  if (next.handle && !HANDLE.test(next.handle)) delete next.handle;
  // (a friend stays a friend: asking again doesn't undo it)
  if (was.state === 'friend' && change.state === 'asked') next.state = 'friend';
  v.friends[pub] = next;
  write(v);
}
/** Removes a friend here, and tells both doors you're no longer friends (so their messages no longer ring your bell). */
export function forget(pub) {
  const v = read(); delete v.friends[pub]; write(v);
  const me = G().profile()?.pub;
  if (me && base()) post(`/door/${me}/unfriend`, { pub }).catch(() => {});
}

// ---- signed requests to the directory and the doors ---------------------------------------------------------------
export async function post(path, data = {}) {
  if (!base()) throw Object.assign(new Error('Friends open soon.'), { status: 0 });
  const t = Date.now(), body = JSON.stringify(data);
  const { pub, sig } = await G().sign(`garden-door/v1|${path}|${t}|${body}`);
  const res = await fetch(base() + path, { method: 'POST', headers: { 'content-type': 'text/plain' }, body: JSON.stringify({ pub, t, sig, data: body }) });
  const out = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(out.error || 'The Garden couldn’t answer just now.'), { status: res.status, why: out.error });
  return out;
}
/** Someone's public card at their link: { handle, pub, card, pic, since }, or null when nobody has it. */
export async function lookup(handle) {
  if (!HANDLE.test(handle || '') || !base()) return null;
  const res = await fetch(`${base()}/u/${handle}`);
  if (res.status === 404) return null;
  if (!res.ok) throw new Error('The Garden couldn’t answer just now.');
  return res.json();
}

// ---- your friend link ------------------------------------------------------------------------------------------------
export const slug = (s) => String(s || '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+/, '').slice(0, 24).replace(/-+$/, '');
const mine = () => ({ card: G().publicCard(), pic: G().photo() || '' });
/** Puts your card at gardenofmanyselves.com/u/<handle>. Throws { why: 'taken' } when someone else has that name. */
export async function claim(handle) {
  handle = slug(handle);
  if (!HANDLE.test(handle)) throw Object.assign(new Error('A link name is 3 to 24 letters, numbers or dashes.'), { why: 'name' });
  const p = G().profile();
  G().update({ handle }); // (so the card that goes up carries it)
  try { await post(`/u/${handle}`, mine()); }
  catch (e) { G().update({ handle: p.handle || '' }); throw e; }
  return handle;
}
/** Your link's name, making one from your name the first time (or your name and four letters of your Garden ID). */
export async function myHandle() {
  const p = G().profile();
  if (!p) throw new Error('Join the Garden first.');
  if (p.handle) return p.handle;
  const tail = String(p.id || '').slice(-4).toLowerCase();
  for (const h of [slug(p.name), `${slug(p.name)}-${tail}`, slug(p.id)].filter((x, i, a) => HANDLE.test(x) && a.indexOf(x) === i)) {
    try { return await claim(h); } catch (e) { if (e.why !== 'taken') throw e; }
  }
  throw Object.assign(new Error('Those names are taken. Choose another on your page.'), { why: 'taken' });
}
/** Keeps the card at your link the same as your profile (after you change it). */
let publishing = 0;
export function publish() {
  clearTimeout(publishing);
  publishing = setTimeout(() => { const p = G().profile(); if (p?.handle) post(`/u/${p.handle}`, mine()).catch(() => {}); }, 800);
}
/** Takes your link down. */
export async function unpublish() {
  const p = G().profile();
  if (!p?.handle) return;
  await post(`/u/${p.handle}/drop`, {});
  G().update({ handle: '' });
}

// ---- asking, saying yes, and your door -------------------------------------------------------------------------------
/** Asks someone (by key) to be friends. who: what you know of them { handle, card, pic }. */
export async function ask(pub, who = {}) {
  await post(`/door/${pub}`, { kind: 'friend', handle: G().profile()?.handle || '', card: G().publicCard() });
  keep(pub, { ...who, state: 'asked' });
}
/** Says yes to someone who asked. */
export async function accept(k) {
  const found = k.handle ? await lookup(k.handle).catch(() => null) : null;
  keep(k.from, { state: 'friend', handle: k.handle || '', card: found?.pub === k.from ? found.card : k.card, ...(found?.pub === k.from && found.pic ? { pic: found.pic } : {}) });
  await post(`/door/${k.from}`, { kind: 'yes', handle: G().profile()?.handle || '', card: G().publicCard() });
  await clear({ knocks: [`${k.from}|friend`] });
}
/** Not now: the request goes, and they aren't told. */
export const decline = (k) => clear({ knocks: [`${k.from}|${k.kind}`] });
export const clear = ({ knocks = [], dms = [] }) => post(`/door/${G().profile().pub}/clear`, { knocks, dms });
/**
 * Reads your door: { requests: [knocks from people asking to be friends], notes: { pub: { n, at, card } } }.
 * A yes from someone you asked makes them a friend here (and if you both asked, you're friends at once).
 */
export async function check() {
  const p = G().profile();
  if (!p || !base()) return { requests: [], notes: {}, trades: [] };
  const d = await post(`/door/${p.pub}/read`, {});
  const blocked = new Set(p.blocked), done = [];
  const requests = [], trades = [];
  for (const k of d.knocks || []) {
    if (!PUB.test(k.from || '') || blocked.has(k.from)) { done.push(`${k.from}|${k.kind}`); continue; }
    const f = get(k.from);
    if (k.kind === 'trade') { if (f && /^[a-z0-9]{16,24}$/.test(k.trade || '') && !window.GardenCoins?.trades()[k.trade]) trades.push(k); else done.push(`${k.from}|trade`); } // (a friend laid a table: trade.html)
    else if (k.kind === 'yes') { if (f) keep(k.from, { state: 'friend', card: k.card, ...(k.handle ? { handle: k.handle } : {}) }); done.push(`${k.from}|yes`); }
    else if (f?.state === 'friend') done.push(`${k.from}|friend`);
    else if (f?.state === 'asked') { await accept(k).catch(() => {}); }
    else requests.push(k);
  }
  if (done.length) clear({ knocks: done }).catch(() => {});
  const notes = {};
  for (const n of d.dms || []) if (PUB.test(n.from || '') && !blocked.has(n.from)) notes[n.from] = n;
  if (d.handle && !p.handle && HANDLE.test(d.handle)) G().update({ handle: d.handle }); // (a link made in another browser)
  return { requests, notes, trades };
}

/** A private chat's room: made from both keys (the server checks it the same way). */
export async function pairCode(a, b) {
  const h = new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode([a, b].sort().join('|'))));
  return 'p' + [...h].map((x) => x.toString(16).padStart(2, '0')).join('').slice(0, 32);
}
