// The Garden's simple profile: a picture, a name, a colour and a line about you, kept in this browser, and
// "Take your Garden with you" (save everything kept in this browser to one file, and drop it on any page to load it back).
// Built into ui/garden-profile.js (a plain script, window.GardenProfile) with:
//   npx esbuild@0.24.0 ui/src/garden-profile.js --bundle --format=iife --minify --global-name=GardenProfile --outfile=ui/garden-profile.js
//
// Nothing here talks to a server. Behind the profile is a key the browser makes at random and keeps (nobody has to see or
// type it); walking together and Garden Chat (world/src/together/) send only the public card below, signed with that key
// so nobody else can use the same Garden ID. Profiles made before Dec 2026 hold nine garden words instead, and still work.
import { getPublicKeyAsync, signAsync } from '../../vendor/noble-ed25519.js';
import { KINDS, packStyle } from '../../world/src/places/familiar-kinds.js';
import { WORDS, PLANTS, CREATURES } from './garden-words.js';

const KEY = 'garden-profile-v1', CHARACTER = 'garden-character-v1';
const FILE_FORMAT = 'garden-of-many-selves', FILE_VERSION = 1;
const KEY_SALT = 'garden-of-many-selves/garden-key/v1', KEY_ROUNDS = 150000, FILE_ROUNDS = 250000;
const OURS = /^(garden-|atlas-)/; // every save the Garden makes is named garden-... or atlas-...
const enc = new TextEncoder(), dec = new TextDecoder();
const WORDSET = new Set(WORDS);
// (where the site is, for pictures: this file is ui/garden-profile.js)
const SITE = (() => { try { return new URL('..', document.currentScript?.src || new URL('ui/', location.href)).href; } catch { return ''; } })();
export const SHOWABLE = [
  ['pronouns', 'Pronouns'], ['look', 'Your look'], ['familiar', 'Your familiar'],
  ['sun', 'Sun sign'], ['moon', 'Moon sign'], ['rising', 'Rising sign'], ['element', 'Element'], ['herb', 'Favourite herb'],
  ['tarot', 'Favourite card'], ['chapter', 'The chapter you’re in'], ['gifts', 'Gifts'],
];
const SHOW_DEFAULT = { name: true, pronouns: true, look: true, familiar: true };
/** Garden friends anyone can wear as their picture (art/sheets/fam-*.webp). */
export const PICS = [['fox', 'Fox'], ['owl', 'Owl'], ['fawn', 'Fawn'], ['cat', 'Black cat'], ['hedgehog', 'Hedgehog'], ['dragon', 'Little gold dragon'], ['duckling', 'Teacup duckling'], ['butterfly', 'Star butterfly'], ['snail', 'Snail']];
/** The colours offered first (any other can be picked too). */
export const COLOURS = [['#e9c983', 'Gold'], ['#f0a35e', 'Ember'], ['#e8a0b4', 'Rose'], ['#c98bd6', 'Orchid'], ['#9d8cf0', 'Iris'], ['#7fb2e5', 'Sky'], ['#5fbfae', 'Teal'], ['#9cc79a', 'Moss'], ['#d6cfa8', 'Wheat'], ['#e5e1f2', 'Moonlight']];
const PIC_IDS = new Set(PICS.map(([id]) => id));
const HEX = /^#[0-9a-f]{6}$/i, SEED = /^[A-Za-z0-9_-]{43}$/;
/** A friend link's name: gardenofmanyselves.com/u/<handle> (3 to 24 lowercase letters, digits and single dashes). */
export const HANDLE = /^[a-z0-9](?:[a-z0-9]|-(?!-)){1,22}[a-z0-9]$/;
const PHOTO = /^data:image\/(webp|jpeg|png);base64,[A-Za-z0-9+/]+={0,2}$/;
/** The longest picture a room will carry (a 128 px square comes to about 6,000). */
export const PHOTO_MAX = 15000;

// ---- small things ---------------------------------------------------------------------------------------------------------
const b64 = (bytes) => { let s = ''; for (const b of bytes) s += String.fromCharCode(b); return btoa(s); };
const unb64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
export const b64u = (bytes) => b64(bytes).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
export const unb64u = (s) => unb64(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4));
const txt = (v, n) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, n) : '');
const read = (k, d = null) => { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch { return d; } };
const today = () => new Date().toISOString().slice(0, 10);
const tell = (what) => { try { dispatchEvent(new CustomEvent('garden-profile', { detail: { what } })); } catch {} };
const sha256 = async (bytes) => new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
const oops = (message, code) => Object.assign(new Error(message), { code });
function pick(n) { // a fair whole number below n
  const most = Math.floor(0x100000000 / n) * n, r = new Uint32Array(1);
  do crypto.getRandomValues(r); while (r[0] >= most);
  return r[0] % n;
}
/** A short name for a picture, so a room can tell when it changed. */
function picName(data) {
  let a = 0x811c9dc5, b = 0x01000193;
  for (let i = 0; i < data.length; i++) { const c = data.charCodeAt(i); a = Math.imul(a ^ c, 0x01000193) >>> 0; b = Math.imul(b ^ c, 0x5bd1e995) >>> 0; }
  return 'p-' + a.toString(36) + b.toString(36).slice(0, 4);
}

// ---- the key behind the profile ---------------------------------------------------------------------------------------------
/** Nine garden words (the old way of joining, kept for profiles made with it). */
export function newWords() { return Array.from({ length: 9 }, () => WORDS[pick(WORDS.length)]); }
export function checkWords(text) {
  const words = String(text || '').toLowerCase().replace(/[^a-z\s]/g, ' ').split(/\s+/).filter(Boolean);
  const unknown = words.filter((w) => !WORDSET.has(w));
  return { words, unknown, ok: words.length === 9 && !unknown.length };
}
export const suggest = (start, n = 6) => (start ? WORDS.filter((w) => w.startsWith(start.toLowerCase())).slice(0, n) : []);

let seedCache = null; // { line, seed }
async function seedFor(words) {
  const line = words.join(' ');
  if (seedCache?.line === line) return seedCache.seed;
  const base = await crypto.subtle.importKey('raw', enc.encode(line), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode(KEY_SALT), iterations: KEY_ROUNDS }, base, 256);
  seedCache = { line, seed: new Uint8Array(bits) };
  return seedCache.seed;
}
const seedOf = async (p) => (p.seed ? unb64u(p.seed) : seedFor(p.words.split(' ')));
/** The public Garden ID for a public key: Plant-Creature-XXXX. */
export async function gardenIdFor(pub) {
  const h = await sha256(typeof pub === 'string' ? unb64u(pub) : pub);
  const abc = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
  let tail = '', bits = (h[2] << 16) | (h[3] << 8) | h[4];
  for (let i = 0; i < 4; i++) { tail += abc[bits & 31]; bits >>= 5; }
  return `${PLANTS[h[0] & 63]}-${CREATURES[h[1] & 63]}-${tail}`;
}

// ---- the profile ----------------------------------------------------------------------------------------------------------
// (names for the people someone muted or blocked, so the list can say who they are)
function known(map, keep) {
  const out = {};
  for (const k of keep) if (map && typeof map[k] === 'string') out[k] = txt(map[k], 80);
  return out;
}
const cleanPic = (v) => (v === 'photo' || v === 'look' || (typeof v === 'string' && v.startsWith('fam-') && PIC_IDS.has(v.slice(4))) ? v : '');
const cleanPhoto = (v) => (typeof v === 'string' && v.length <= PHOTO_MAX && PHOTO.test(v) ? v : '');
function clean(p) {
  if (!p || typeof p !== 'object' || typeof p.pub !== 'string') return null;
  const seed = SEED.test(p.seed || '') ? p.seed : '', words = typeof p.words === 'string' ? p.words : '';
  if (!seed && !words) return null;
  const show = {};
  for (const k of ['name', ...SHOWABLE.map(([x]) => x)]) show[k] = typeof p.show?.[k] === 'boolean' ? p.show[k] : !!SHOW_DEFAULT[k];
  const list = (v) => (Array.isArray(v) ? v.filter((x) => typeof x === 'string' && x.length < 80).slice(0, 500) : []);
  const photo = cleanPhoto(p.photo);
  let pic = cleanPic(p.pic);
  if (pic === 'photo' && !photo) pic = '';
  const out = {
    v: 2, seed, words, pub: p.pub, id: txt(p.id, 40), created: txt(p.created, 40) || new Date().toISOString(),
    name: txt(p.name, 38), about: txt(p.about, 140), color: HEX.test(p.color || '') ? p.color.toLowerCase() : '', pic, photo,
    pronouns: txt(p.pronouns, 24), show, muted: list(p.muted), blocked: list(p.blocked), quiet: !!p.quiet,
    known: known(p.known, [...list(p.muted), ...list(p.blocked)]),
    keyKept: true, // (pages from before the simple profile asked for this)
    handle: HANDLE.test(p.handle || '') ? p.handle : '',
  };
  if (!out.handle) delete out.handle;
  if (!words) delete out.words;
  if (!seed) delete out.seed;
  return out;
}
/** This browser's profile, or null before someone joins. */
export const profile = () => clean(read(KEY));
export const joined = () => !!profile();
function save(p) {
  try { localStorage.setItem(KEY, JSON.stringify(clean(p))); } catch { throw oops('This browser couldn’t save your profile. It may be out of room, or in a private window.', 'storage'); }
  tell('profile');
  return profile();
}
const fields = (f = {}) => {
  const out = {};
  for (const k of ['name', 'about', 'color', 'pic', 'photo', 'pronouns']) if (k in f) out[k] = f[k];
  return out;
};
/**
 * Joins the Garden in one step: { name, about, color, pic ('photo' or 'fam-fox' …), photo (from makePhoto) }.
 * The browser makes the key behind it at random and keeps it. Already joined: the profile is changed instead.
 */
export async function create(f = {}) {
  if (!txt(f.name, 38)) throw oops('Choose a name to be known by.', 'name');
  if (profile()) return update(fields(f));
  const seed = crypto.getRandomValues(new Uint8Array(32)), pub = b64u(await getPublicKeyAsync(seed));
  return save({ show: SHOW_DEFAULT, ...fields(f), seed: b64u(seed), pub, id: await gardenIdFor(pub), created: new Date().toISOString() });
}
/** Joins with nine garden words (profiles from before the simple profile). Anything already kept in this browser stays. */
export async function join(words) {
  const check = checkWords(Array.isArray(words) ? words.join(' ') : words);
  if (!check.ok) throw oops(check.unknown.length ? `The Garden doesn’t know “${check.unknown[0]}”.` : 'A Garden key has nine words.', 'words');
  const seed = await seedFor(check.words), pub = b64u(await getPublicKeyAsync(seed));
  const was = profile();
  const keep = was && was.pub === pub ? was : { show: SHOW_DEFAULT };
  return save({ ...keep, seed: '', words: check.words.join(' '), pub, id: await gardenIdFor(pub), created: was?.pub === pub ? was.created : new Date().toISOString() });
}
/** Changes the profile: name, about, color, pic, photo, pronouns, show, muted, blocked, quiet, handle. */
export function update(change) {
  const p = profile();
  if (!p) throw oops('Join the Garden first.', 'none');
  if ('name' in change && !txt(change.name, 38)) throw oops('Choose a name to be known by.', 'name');
  const next = { ...p, ...change, show: { ...p.show, ...(change.show || {}) }, known: { ...p.known, ...(change.known || {}) } };
  return save(next);
}
/** Forgets the profile in this browser (everything else kept here stays). */
export function leave() { try { localStorage.removeItem(KEY); } catch {} seedCache = null; tell('profile'); }
/** Signs a message with this browser's key: { pub, sig } (base64url). */
export async function sign(message) {
  const p = profile();
  if (!p) throw oops('Join the Garden first.', 'none');
  return { pub: p.pub, sig: b64u(await signAsync(typeof message === 'string' ? enc.encode(message) : message, await seedOf(p))) };
}

// ---- private chats, sealed so only the two people in them can read them ----------------------------------------------
// The key that signs also seals: its X25519 twin (RFC 7748, from the same secret as RFC 8032 makes it), a shared secret
// with the other person's key, HKDF-SHA-256 and AES-GCM. The room in between only ever holds the sealed boxes.
const P25519 = 2n ** 255n - 19n, AAD = enc.encode('garden-dm/v1');
const md = (a) => { const r = a % P25519; return r < 0n ? r + P25519 : r; };
const pw = (b, e) => { let r = 1n; b = md(b); while (e > 0n) { if (e & 1n) r = md(r * b); b = md(b * b); e >>= 1n; } return r; };
const fromLE = (b) => { let n = 0n; for (let i = b.length - 1; i >= 0; i--) n = (n << 8n) | BigInt(b[i]); return n; };
const toLE = (n) => { const o = new Uint8Array(32); for (let i = 0; i < 32; i++) { o[i] = Number(n & 255n); n >>= 8n; } return o; };
/** X25519 (RFC 7748): a 32-byte secret times a 32-byte u-coordinate. */
export function x25519(secret, u) {
  const k = Uint8Array.from(secret); k[0] &= 248; k[31] &= 127; k[31] |= 64;
  const n = fromLE(k), x1 = fromLE(u) & ((1n << 255n) - 1n);
  let x2 = 1n, z2 = 0n, x3 = x1, z3 = 1n, swap = 0n;
  for (let t = 254n; t >= 0n; t--) {
    const bit = (n >> t) & 1n;
    swap ^= bit;
    if (swap) { [x2, x3] = [x3, x2]; [z2, z3] = [z3, z2]; }
    swap = bit;
    const A = md(x2 + z2), AA = md(A * A), B = md(x2 - z2), BB = md(B * B), E = md(AA - BB), C = md(x3 + z3), D = md(x3 - z3), DA = md(D * A), CB = md(C * B);
    x3 = md((DA + CB) ** 2n); z3 = md(x1 * md((DA - CB) ** 2n)); x2 = md(AA * BB); z2 = md(E * md(AA + 121665n * E));
  }
  if (swap) { [x2, x3] = [x3, x2]; [z2, z3] = [z3, z2]; }
  return toLE(md(x2 * pw(z2, P25519 - 2n)));
}
/** An Ed25519 public key's X25519 twin: u = (1 + y) / (1 − y). */
export function edToX(pub) {
  const y = fromLE(typeof pub === 'string' ? unb64u(pub) : pub) & ((1n << 255n) - 1n);
  return toLE(md((1n + y) * pw(1n - y, P25519 - 2n)));
}
const pairKeys = new Map();
function pairKey(theirPub) {
  const p = profile();
  if (!p) return Promise.reject(oops('Join the Garden first.', 'none'));
  const k = `${p.pub}|${theirPub}`;
  if (!pairKeys.has(k)) pairKeys.set(k, (async () => {
    const h = new Uint8Array(await crypto.subtle.digest('SHA-512', await seedOf(p)));
    const shared = x25519(h.slice(0, 32), edToX(theirPub));
    if (shared.every((b) => b === 0)) throw oops('That key can’t be written to.', 'key');
    const ikm = await crypto.subtle.importKey('raw', shared, 'HKDF', false, ['deriveKey']);
    return crypto.subtle.deriveKey({ name: 'HKDF', hash: 'SHA-256', salt: AAD, info: enc.encode([p.pub, theirPub].sort().join('|')) }, ikm, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  })().catch((e) => { pairKeys.delete(k); throw e; }));
  return pairKeys.get(k);
}
/** Seals words for one other person (by public key): only their browser and yours can open it. */
export async function sealFor(theirPub, text) {
  const key = await pairKey(theirPub), iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: AAD }, key, enc.encode(text)));
  const out = new Uint8Array(12 + ct.length);
  out.set(iv); out.set(ct, 12);
  return b64u(out);
}
/** Opens words sealed between you and them; null when it isn't for you or was changed on the way. */
export async function openFrom(theirPub, box) {
  try {
    const b = unb64u(box), key = await pairKey(theirPub);
    return dec.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.slice(0, 12), additionalData: AAD }, key, b.slice(12)));
  } catch { return null; }
}

/** Mutes (hides their messages) or unmutes someone, by public key. label: how to name them in the list. */
export function mute(pub, on = true, label = '') { const p = profile(); if (!p) return; update({ muted: on ? [...new Set([...p.muted, pub])] : p.muted.filter((x) => x !== pub), known: label ? { ...p.known, [pub]: label } : p.known }); }
/** Blocks (neither sees the other) or unblocks someone, by public key. */
export function block(pub, on = true, label = '') { const p = profile(); if (!p) return; update({ blocked: on ? [...new Set([...p.blocked, pub])] : p.blocked.filter((x) => x !== pub), known: label ? { ...p.known, [pub]: label } : p.known }); }

/** The character sheet (the Atlas thread's GardenCharacter when it is on the page, otherwise its saved copy). */
export function character() {
  try { if (window.GardenCharacter?.read) return window.GardenCharacter.read() || {}; } catch {}
  return read(CHARACTER, {}) || {};
}
/** Your own picture, when it is a photo (what a room carries beside your card), or ''. */
export function photo() { const p = profile(); return p?.pic === 'photo' ? p.photo : ''; }
// ---- your own 3D figure, as a card carries it --------------------------------------------------------------------------
// The Wardrobe's figure (garden-character-v1 `avatar`, world/src/places/avatar-kinds.js) is a few dozen short fields. As an object it
// would crowd a room's small card, so a card carries it as one string: 'a1' and then each field in this order, after a dot
// (ids as they are, colours without their #, yes/no as 1 or nothing). A new field goes at the end, under a new version:
// 'a2' (2026-12-31) adds FIG2. A figure that uses none of those is still sent as 'a1', which every page can read.
const FIG = ['build', 'chest', 'face', 'ears', 'eyes', 'brows', 'mouth', 'marks', 'beard', 'hair', 'hat', 'held', 'back', 'outfit',
  'skin', 'eyeColor', 'hairColor', 'main', 'second', 'trim', 'glow', 'tips', 'scarf', 'flowers', 'glasses'];
const FIG2 = ['nose', 'lips', 'lipColor', 'earrings', 'pattern'], FIG2_PLAIN = { nose: 'button', lips: 'soft', lipColor: '', earrings: 'none', pattern: 'own' };
const FIG_HEX = new Set(['skin', 'eyeColor', 'hairColor', 'main', 'second', 'trim', 'glow', 'tips', 'scarf', 'lipColor']), FIG_MAY_BE_NONE = new Set(['tips', 'scarf', 'lipColor']), FIG_FLAGS = new Set(['flowers', 'glasses']);
const FIG_ID = /^[a-z0-9-]{1,20}$/, FIG_A = /^(?:a1(?:\.[a-z0-9-]{0,20}){25}|a2(?:\.[a-z0-9-]{0,20}){30})$/;
/** A figure as a card's `fig` string ('' when there is none). */
export function figOf(a) {
  if (!a || typeof a !== 'object') return '';
  const more = FIG2.some((k) => (a[k] ?? FIG2_PLAIN[k]) !== FIG2_PLAIN[k]);
  return [more ? 'a2' : 'a1', ...(more ? [...FIG, ...FIG2] : FIG).map((k) => {
    const v = a[k];
    if (FIG_FLAGS.has(k)) return v === true ? '1' : '';
    if (FIG_HEX.has(k)) return HEX.test(v || '') ? v.slice(1).toLowerCase() : '';
    return FIG_ID.test(v || '') ? v : '';
  })].join('.');
}
/** Someone's figure from their card, as plain fields for normalizeAvatar() and makeBody() (or null: walk as Lumina). */
export function figureOf(card) {
  const f = card?.fig;
  if (typeof f !== 'string' || !FIG_A.test(f)) return null;
  const parts = f.split('.').slice(1), out = {};
  (f.startsWith('a2') ? [...FIG, ...FIG2] : FIG).forEach((k, i) => {
    const v = parts[i];
    if (FIG_FLAGS.has(k)) out[k] = v === '1';
    else if (FIG_HEX.has(k)) { if (/^[0-9a-f]{6}$/.test(v)) out[k] = '#' + v; else if (FIG_MAY_BE_NONE.has(k)) out[k] = ''; }
    else if (v) out[k] = v;
  });
  return out;
}

/** A familiar's look in a few letters, for those you walk with; '' for one that wears what its kind is born with. */
const famOf = (kind, style) => (KINDS[kind] && style && typeof style === 'object' ? packStyle(kind, style) : '');

/** What walking together and the chat show of you: your profile, and of the character sheet only what you ticked. */
export function publicCard() {
  const p = profile();
  if (!p) return null;
  const c = character(), s = p.show, out = { id: p.id };
  const name = p.name || (s.name ? txt(c.name, 38) : '');
  if (name) out.name = name;
  if (p.color) out.color = p.color;
  if (p.about) out.about = p.about;
  if (p.pic === 'photo' && p.photo) out.pic = picName(p.photo);
  else if (p.pic) out.pic = p.pic;
  if (s.pronouns && p.pronouns) out.pronouns = p.pronouns;
  if (p.handle) out.handle = p.handle;
  if ((s.look || p.pic === 'look') && c.look && typeof c.look === 'object') {
    const look = {};
    for (const k of ['skin', 'hair', 'cloak', 'scarf', 'glow']) if (HEX.test(c.look[k] || '')) look[k] = c.look[k];
    if (/^[a-z]{2,12}$/.test(c.look.hairStyle || '')) look.hairStyle = c.look.hairStyle;
    out.look = look;
  }
  // (your own Wardrobe figure, when you walk as yourself; it goes with your look)
  if (s.look && c.walker === 'self' && c.avatar && typeof c.avatar === 'object') out.fig = figOf(c.avatar);
  if (s.familiar) {
    const f = c.familiar && typeof c.familiar === 'object' ? c.familiar : {};
    const fam = { kind: /^[a-z-]{2,20}$/.test(f.kind || '') ? f.kind : '', name: txt(f.name, 38) || txt(c.guide, 38), color: HEX.test(f.color || '') ? f.color : '' };
    const look = famOf(fam.kind, f.style);
    if (look) fam.style = look;
    if (fam.kind || fam.name) out.familiar = fam;
  }
  const atlas = {};
  for (const k of ['sun', 'moon', 'rising', 'element', 'herb', 'tarot', 'chapter']) if (s[k] && txt(c[k], 65)) atlas[k] = txt(c[k], 65);
  if (s.gifts && Array.isArray(c.gifts)) atlas.gifts = c.gifts.filter((g) => typeof g === 'string').slice(0, 3).map((g) => txt(g, 24));
  if (Object.keys(atlas).length) out.atlas = atlas;
  return out;
}

// ---- pictures -------------------------------------------------------------------------------------------------------------
/** A photo chosen from this device, made small: a square data URL a room can carry (at most PHOTO_MAX long). */
export async function makePhoto(file) {
  if (!file || !/^image\//.test(file.type || 'image/')) throw oops('That isn’t a picture. Try a photo (JPEG, PNG or WebP).', 'photo');
  if (file.size > 40e6) throw oops('That picture is too big to open here.', 'photo');
  let img = null, url = '';
  try { img = await createImageBitmap(file); } catch {
    url = URL.createObjectURL(file); img = new Image(); img.src = url;
    try { await img.decode(); } catch { URL.revokeObjectURL(url); throw oops('This browser couldn’t open that picture. Try a JPEG or PNG.', 'photo'); }
  }
  const w = img.width || img.naturalWidth, h = img.height || img.naturalHeight, side = Math.min(w, h);
  const sx = (w - side) / 2, sy = (h - side) * 0.38; // (a little above the middle, where faces usually are)
  try {
    for (const [size, q] of [[128, 0.84], [112, 0.78], [96, 0.72], [80, 0.66], [64, 0.6]]) {
      const c = Object.assign(document.createElement('canvas'), { width: size, height: size }), x = c.getContext('2d');
      x.fillStyle = '#10241c'; x.fillRect(0, 0, size, size);
      x.imageSmoothingQuality = 'high';
      x.drawImage(img, sx, sy, side, side, 0, 0, size, size);
      let out = c.toDataURL('image/webp', q);
      if (!out.startsWith('data:image/webp')) out = c.toDataURL('image/jpeg', q);
      if (out.length <= PHOTO_MAX && PHOTO.test(out)) return out;
    }
  } finally { if (url) URL.revokeObjectURL(url); img.close?.(); }
  throw oops('That picture couldn’t be made small enough. Try another.', 'photo');
}
/** The picture of a garden friend, for a pic like 'fam-owl'. */
export const picURL = (pic) => (typeof pic === 'string' && pic.startsWith('fam-') && PIC_IDS.has(pic.slice(4)) ? `${SITE}art/sheets/${pic}.webp` : '');
const light = (hex) => { const n = parseInt(hex.slice(1), 16); return (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) > 150; };
const seals = new Map();
/**
 * Someone's face, as a round element: their photo (given here, from the room), the garden friend they chose, their
 * character's portrait (when they chose it), the first letter of their name on their colour, or the seal their key makes.
 * card: their public card; pub: their public key; size in px; className: added to 'gk-av'.
 */
export function avatar({ card = {}, pub = '', photo = '', size = 44, className = '' } = {}) {
  css();
  const el = document.createElement('span'), inner = document.createElement('span');
  el.className = 'gk-av' + (className ? ' ' + className : '');
  el.style.setProperty('--s', size + 'px');
  const ring = HEX.test(card?.color || '') ? card.color : HEX.test(card?.look?.cloak || '') ? card.look.cloak : '#e9c983';
  el.style.setProperty('--ring', ring);
  el.setAttribute('aria-hidden', 'true');
  inner.className = 'face';
  el.append(inner);
  const img = (src) => { const i = new Image(); i.alt = ''; i.decoding = 'async'; i.draggable = false; i.src = src; inner.append(i); el.classList.add('pic'); };
  if (cleanPhoto(photo)) img(photo);
  else if (picURL(card?.pic)) img(picURL(card.pic));
  else if (card?.pic === 'look' && card.look && window.GardenCharacter?.portraitSVG) {
    try { inner.innerHTML = window.GardenCharacter.portraitSVG({ name: card.name || '', look: card.look, familiar: card.familiar || {} }, { label: false, frame: false }); el.classList.add('portrait'); } catch { inner.replaceChildren(); }
  }
  if (!inner.firstChild && card?.name) {
    const first = Array.from(card.name.trim())[0] || '·';
    inner.textContent = first.toLocaleUpperCase();
    inner.style.background = `radial-gradient(circle at 35% 30%, color-mix(in srgb, ${ring} 70%, #fff), ${ring} 55%, color-mix(in srgb, ${ring} 60%, #0b1a14))`;
    inner.style.color = light(ring) ? '#1c1408' : '#fff8ea';
    el.classList.add('initial');
  } else if (!inner.firstChild && pub) {
    const key = pub + ':' + size;
    if (!seals.has(key)) seals.set(key, seal(pub, size).catch(() => ''));
    seals.get(key).then((svg) => { if (!inner.firstChild) inner.innerHTML = svg; });
    el.classList.add('seal');
  }
  return el;
}

// ---- the seal: a rosette drawn from the public key, the same everywhere ---------------------------------------------------
export async function seal(pub, size = 96) {
  const h = await sha256(typeof pub === 'string' ? unb64u(pub) : pub);
  const petals = 5 + (h[5] % 4), ring2 = 6 + (h[6] % 7), turn = (h[7] / 255) * 360, deep = 0.45 + (h[8] / 255) * 0.35;
  const hue = Math.round((h[9] / 255) * 360), gold = '#e9c983', glow = `hsl(${hue} 55% 78%)`;
  const P = (r, a) => [50 + r * Math.sin(a), 50 - r * Math.cos(a)].map((x) => x.toFixed(2)).join(' ');
  let petalsPath = '';
  for (let i = 0; i < petals; i++) {
    const a = (i / petals) * Math.PI * 2, w = Math.PI / petals * deep;
    petalsPath += `M${P(8, a)}Q${P(30, a - w)} ${P(36, a)}Q${P(30, a + w)} ${P(8, a)}Z`;
  }
  let dots = '';
  for (let i = 0; i < ring2; i++) { const a = (i / ring2) * Math.PI * 2 + Math.PI / ring2, [x, y] = P(41, a).split(' '); dots += `<circle cx="${x}" cy="${y}" r="${(1.3 + (h[10 + i] % 3) * 0.45).toFixed(2)}"/>`; }
  let inner = '';
  for (let i = 0; i < petals; i++) { const a = (i / petals) * Math.PI * 2 + Math.PI / petals; inner += `M${P(6, a)}L${P(17 + (h[20 + i] % 6), a)}`; }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="${size}" height="${size}" role="img" aria-label="Garden seal">` +
    `<defs><radialGradient id="sg${h[11]}" cx="50%" cy="45%" r="60%"><stop offset="0" stop-color="#1f3b2f"/><stop offset="1" stop-color="#0b1a14"/></radialGradient></defs>` +
    `<circle cx="50" cy="50" r="48" fill="url(#sg${h[11]})" stroke="${gold}" stroke-width="1.6"/>` +
    `<circle cx="50" cy="50" r="44.5" fill="none" stroke="${gold}" stroke-opacity=".45" stroke-width=".6" stroke-dasharray="1.2 2.4"/>` +
    `<g transform="rotate(${turn.toFixed(1)} 50 50)"><path d="${petalsPath}" fill="${glow}" fill-opacity=".16" stroke="${gold}" stroke-width="1.1" stroke-linejoin="round"/>` +
    `<path d="${inner}" stroke="${glow}" stroke-width=".9" stroke-linecap="round"/><g fill="${gold}">${dots}</g></g>` +
    `<circle cx="50" cy="50" r="5.2" fill="${gold}"/><circle cx="50" cy="50" r="2.2" fill="#0b1a14"/></svg>`;
}

// ---- take your Garden with you ----------------------------------------------------------------------------------------------
/** Every save the Garden keeps in this browser: { key: raw string }. */
export function collect() {
  const data = {};
  try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (OURS.test(k)) data[k] = localStorage.getItem(k); } } catch {}
  return data;
}
/** What a set of saves holds, in words: [[label, count]] */
export function summary(data = collect()) {
  const n = (k, f) => { try { const v = JSON.parse(data[k]); return f(v) || 0; } catch { return 0; } };
  const arr = (v) => (Array.isArray(v) ? v.length : 0), entries = (v) => (v && typeof v.entries === 'object' ? Object.keys(v.entries).length : 0);
  const out = [
    ['Daily Tending pages', n('garden-daily-tending-v1', entries)],
    ['Reflections and pool moments', n('atlas-reflection-pool-v1', arr)],
    ['Pressed flowers', n('garden-flower-keepsakes-v1', arr)],
    ['Intentions', n('garden-intention-plots-v1', (v) => arr(v) || arr(v?.plots) || (v && typeof v === 'object' ? Object.keys(v).length : 0))],
    ['Personal quests', n('garden-personal-quests-v1', (v) => arr(v) || arr(v?.quests))],
    ['Star notes', n('garden-star-observations-v1', arr)],
    ['Places visited', n('garden-visited-places-v1', arr)],
  ].filter(([, c]) => c > 0);
  if (data['garden-character-v1']) out.push(['Character page', 1]);
  if (data[KEY]) out.push(['Your profile', 1]);
  const known = new Set(['garden-daily-tending-v1', 'atlas-reflection-pool-v1', 'garden-flower-keepsakes-v1', 'garden-intention-plots-v1', 'garden-personal-quests-v1', 'garden-star-observations-v1', 'garden-visited-places-v1', 'garden-character-v1', KEY]);
  const other = Object.keys(data).filter((k) => !known.has(k)).length;
  if (other) out.push(['Other saves and settings', other]);
  return out;
}
async function fileKey(password, salt, rounds) {
  const base = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: rounds }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
/** The file's text. With a password, everything inside is locked (AES-GCM); only the format is readable. */
export async function exportText({ password } = {}) {
  const data = collect(), p = profile();
  const body = { format: FILE_FORMAT, version: FILE_VERSION, saved: new Date().toISOString(), id: p?.id || '', data };
  if (!password) return JSON.stringify(body, null, 1);
  const salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await fileKey(password, salt, FILE_ROUNDS);
  const sealed = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, enc.encode(JSON.stringify(body))));
  return JSON.stringify({ format: FILE_FORMAT, version: FILE_VERSION, locked: { kdf: 'PBKDF2-SHA256', rounds: FILE_ROUNDS, salt: b64(salt), iv: b64(iv), data: b64(sealed) } });
}
function download(name, text, type = 'application/json') {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = Object.assign(document.createElement('a'), { href: url, download: name });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}
/** Downloads one .garden file holding everything kept in this browser. */
export async function exportAll({ password } = {}) {
  const text = await exportText({ password });
  download(`my-garden-${today()}${password ? '-locked' : ''}.garden`, text);
  try { localStorage.setItem('garden-last-saved-v1', JSON.stringify(new Date().toISOString())); } catch {}
  tell('saved');
  return { size: text.length, locked: !!password };
}
/** Reads a .garden file's text: { saved, id, data }. Throws with code 'locked' or 'format'. */
export async function openText(text, { password } = {}) {
  let body;
  try { body = JSON.parse(text); } catch { throw Object.assign(new Error('This isn’t a saved Garden file.'), { code: 'format' }); }
  if (body?.format !== FILE_FORMAT) throw Object.assign(new Error('This isn’t a saved Garden file.'), { code: 'format' });
  if (body.locked) {
    if (!password) throw Object.assign(new Error('This Garden is locked with a password.'), { code: 'locked' });
    try {
      const L = body.locked, key = await fileKey(password, unb64(L.salt), Number(L.rounds) || FILE_ROUNDS);
      body = JSON.parse(dec.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(L.iv) }, key, unb64(L.data))));
    } catch { throw Object.assign(new Error('That password doesn’t open this Garden.'), { code: 'locked', wrong: true }); }
  }
  if (!body || typeof body.data !== 'object' || Array.isArray(body.data)) throw Object.assign(new Error('This Garden file is empty or damaged.'), { code: 'format' });
  const data = {};
  for (const [k, v] of Object.entries(body.data)) if (OURS.test(k) && typeof v === 'string' && v.length < 5e6) data[k] = v;
  return { saved: body.saved || '', id: typeof body.id === 'string' ? body.id : '', data };
}

// "Add to what's here": lists are joined (things with the same id once), pages and settings already here are kept.
function joinValues(here, there) {
  if (Array.isArray(here) && Array.isArray(there)) {
    const seen = new Set(here.map((x) => (x && typeof x === 'object' && 'id' in x ? 'id:' + x.id : 'v:' + JSON.stringify(x))));
    const out = [...here];
    for (const x of there) { const k = x && typeof x === 'object' && 'id' in x ? 'id:' + x.id : 'v:' + JSON.stringify(x); if (!seen.has(k)) { seen.add(k); out.push(x); } }
    return out;
  }
  if (here && there && typeof here === 'object' && typeof there === 'object' && !Array.isArray(here) && !Array.isArray(there)) {
    const out = { ...here };
    for (const [k, v] of Object.entries(there)) out[k] = k in here ? joinValues(here[k], v) : v;
    return out;
  }
  return here;
}
// A den or a ship is one picture, so two of them are never mixed together: the one with more in it stays, and the other makes way.
const DEN = 'garden-den-v1', DEN_PICTURE = 'garden-den-picture-v1', SHIP = 'garden-ship-v1', SHIP_PICTURE = 'garden-ship-picture-v1';
const WHOLE = { [DEN]: DEN, [DEN_PICTURE]: DEN, [SHIP]: SHIP, [SHIP_PICTURE]: SHIP };
const placed = (raw) => { try { return JSON.parse(raw).items.length; } catch { return -1; } };
/**
 * Puts a saved Garden into this browser. mode 'add' (default) or 'replace'. who: whose profile to be afterwards, 'file'
 * (default: opening your file is how you come back) or 'here'. Returns { keys, added, joined, kept, id, name }.
 */
export async function importData({ data, id }, { mode = 'add', who = 'file' } = {}) {
  const here = collect(), report = { keys: Object.keys(data).length, added: [], joined: [], kept: [], id };
  const put = (k, v) => localStorage.setItem(k, v);
  try {
    if (mode === 'replace') {
      for (const k of Object.keys(here)) if (!(k in data) && k !== KEY && k !== 'garden-sound-v2') localStorage.removeItem(k);
      for (const [k, v] of Object.entries(data)) { put(k, v); report.added.push(k); }
    } else {
      for (const [k, v] of Object.entries(data)) {
        if (WHOLE[k]) { // (the picture goes with its den)
          if (placed(data[WHOLE[k]]) > placed(here[WHOLE[k]])) { put(k, v); report.added.push(k); } else report.kept.push(k);
          continue;
        }
        if (!(k in here)) { put(k, v); report.added.push(k); continue; }
        if (k === KEY) { // the file's profile, unless asked to stay who you are here
          if (who === 'file' && v !== here[k]) { put(k, v); report.added.push(k); } else report.kept.push(k);
          continue;
        }
        let a, b;
        try { a = JSON.parse(here[k]); b = JSON.parse(v); } catch { report.kept.push(k); continue; }
        const j = JSON.stringify(joinValues(a, b));
        if (j !== here[k]) { put(k, j); report.joined.push(k); } else report.kept.push(k);
      }
    }
  } catch { throw Object.assign(new Error('This browser ran out of room while opening your Garden. Some of it may be missing.'), { code: 'storage' }); }
  seedCache = null;
  report.name = profile()?.name || '';
  tell('opened');
  try { dispatchEvent(new StorageEvent('storage', { key: null })); } catch {}
  return report;
}
/** Opens a .garden file (a File or Blob). */
export async function importFile(file, { mode = 'add', who = 'file', password } = {}) {
  const text = await file.text();
  return importData(await openText(text, { password }), { mode, who });
}
/** Whose Garden a file holds, from its saves: { name, id, pic, photo, color } (empty when it has no profile). */
export function whoseFile({ data }) {
  let p = null; try { p = clean(JSON.parse(data?.[KEY] || 'null')); } catch {}
  return p ? { name: p.name, id: p.id, pic: p.pic, photo: p.photo, color: p.color, pub: p.pub } : {};
}

// ---- a readable copy ----------------------------------------------------------------------------------------------------------
const LABELS = {
  'garden-daily-tending-v1': 'Daily Tending', 'atlas-reflection-pool-v1': 'Reflections at the pool', 'garden-flower-keepsakes-v1': 'Pressed flowers',
  'garden-intention-plots-v1': 'Intentions', 'garden-personal-quests-v1': 'Personal quests', 'garden-star-observations-v1': 'Star notes',
  'garden-character-v1': 'My character', 'garden-invitations-v1': 'Invitations',
};
const SKIP = new Set([KEY, 'garden-sound-v2', 'garden-visited-places-v1', 'garden-welcome-v1', 'garden-3d-met-tree', 'garden-ambience', 'garden-last-saved-v1', 'garden-flower-draft-v1', 'garden-tending-view-v1', 'garden-storybook-v1', DEN, DEN_PICTURE, 'garden-den-met-v1', SHIP, SHIP_PICTURE, 'garden-ship-met-v1', 'garden-ship-kept-v1', 'garden-den-kept-v1', 'garden-den-sets-v1', 'garden-den-pictures-v1', 'garden-den-lately-v1', 'garden-den-neat-v1', 'garden-coins-v1', 'garden-trades-v1', 'garden-familiar-mind-v1']);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const nice = (k) => k.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/[-_]/g, ' ').replace(/^./, (c) => c.toUpperCase());
const isDate = (v) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}(T[\d:.]+Z?)?$/.test(v);
function showValue(v, depth = 0) {
  if (v === null || v === undefined || v === '' || (Array.isArray(v) && !v.length)) return '';
  if (typeof v === 'boolean') return v ? 'Yes' : '';
  if (typeof v === 'number') return esc(v);
  if (isDate(v)) {
    // (a bare day like 2026-12-18 is that day where you are, not midnight in London: built from its parts)
    const day = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v), d = day ? new Date(+day[1], day[2] - 1, +day[3]) : new Date(v);
    return esc(isNaN(d) ? v : d.toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' }));
  }
  if (typeof v === 'string') return esc(v).replace(/\n/g, '<br>');
  if (Array.isArray(v)) {
    if (v.every((x) => typeof x !== 'object')) return v.map((x) => showValue(x)).filter(Boolean).join(', ');
    return v.map((x) => `<article>${showValue(x, depth + 1)}</article>`).join('');
  }
  if (depth > 5) return '';
  const rows = Object.entries(v).filter(([k]) => !/^(id|v|version|uuid)$/i.test(k)).map(([k, x]) => [k, showValue(x, depth + 1)]).filter(([, x]) => x);
  return rows.map(([k, x]) => (x.startsWith('<article') ? `<h4>${esc(nice(k))}</h4>${x}` : `<p><b>${esc(nice(k))}</b> ${x}</p>`)).join('');
}
export function readableHTML(data = collect()) {
  const p = profile(), when = new Date().toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' });
  const parts = Object.entries(data).filter(([k]) => !SKIP.has(k)).map(([k, raw]) => {
    let v; try { v = JSON.parse(raw); } catch { v = raw; }
    if (k === 'garden-daily-tending-v1' && v?.entries) v = Object.entries(v.entries).sort(([a], [b]) => (a < b ? 1 : -1)).map(([day, e]) => ({ day: day.replace('|', ' · '), ...e }));
    const body = showValue(v);
    return body ? `<section><h2>${esc(LABELS[k] || nice(k.replace(/^(garden|atlas)-|-v\d+$/g, '')))}</h2>${body}</section>` : '';
  }).filter(Boolean);
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>My Garden · ${esc(when)}</title>
<style>body{font:18px/1.6 "EB Garamond",Georgia,serif;color:#23302a;background:#fbf6ea;max-width:46em;margin:0 auto;padding:48px 28px 80px}
h1{font:600 30px/1.2 Cinzel,"Trajan Pro",Georgia,serif;letter-spacing:.06em;color:#26402f;margin:0 0 4px}h1+p{color:#6e6250;margin:0 0 36px}
h2{font:600 19px/1.3 Cinzel,Georgia,serif;letter-spacing:.08em;color:#7a5a1e;border-bottom:1px solid #d9c59a;padding-bottom:6px;margin:44px 0 14px}
h4{font:600 15px Cinzel,Georgia,serif;letter-spacing:.05em;color:#5b6b52;margin:14px 0 6px}article{border-left:2px solid #e2d2ad;padding:2px 0 2px 16px;margin:0 0 18px;break-inside:avoid}
p{margin:4px 0}b{font-weight:600;color:#4b5a44;margin-right:.4em}@media print{body{background:#fff;padding:0}}</style></head><body>
<h1>My Garden</h1><p>Garden of Many Selves${p ? ' · ' + esc(p.name || p.id) : ''} · ${esc(when)}</p>${parts.join('') || '<p>Nothing is kept in this browser yet.</p>'}</body></html>`;
}
/** Opens the readable copy in a new tab (or downloads it if the tab is blocked). */
export function readableCopy() {
  const html = readableHTML(), url = URL.createObjectURL(new Blob([html], { type: 'text/html' }));
  const w = window.open(url, '_blank');
  if (!w) download(`my-garden-${today()}.html`, html, 'text/html');
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

// ---- the panels, for any page: join, your profile, save and open (buttons take the --btn-* values of ui/buttons.css) ------------------------------------------------------------
const CSS = `
.gk-back{position:fixed;inset:0;z-index:9000;display:grid;place-items:center;padding:18px;background:rgba(4,10,8,.72);backdrop-filter:blur(6px);animation:gk-in .35s ease both}
.gk{position:relative;width:min(560px,100%);max-height:calc(100svh - 36px);overflow:auto;box-sizing:border-box;color:#f3ecdc;background:linear-gradient(170deg,#163126f2,#0b1a14f7);border:0;border-radius:24px;padding:30px clamp(20px,5vw,38px) 26px;box-shadow:inset 0 1px 0 rgba(255,240,205,.14),0 30px 80px #000c;font:18px/1.5 "EB Garamond",Georgia,serif;animation:gk-rise .45s cubic-bezier(.2,.75,.2,1) both}
.gk h2{font:500 31px/1.15 "EB Garamond",Georgia,serif;letter-spacing:0;color:#fbe7b4;margin:0 0 6px;padding:0 34px;text-align:center;text-wrap:balance}
.gk .gk-sub{text-align:center;color:#d9d2c0;margin:0 0 20px;font-style:italic;text-wrap:balance}
.gk-tabs{display:grid;grid-template-columns:1fr 1fr;gap:4px;margin:0 0 18px;padding:4px;border-radius:999px;background:rgba(3,10,8,.4)}
.gk button,.gk .gk-file,.gk-join .gk-go{box-sizing:border-box;min-height:46px;padding:.5em 1.3em;border:0;border-radius:999px;font:var(--btn-font);letter-spacing:0;text-transform:none;text-shadow:none;color:var(--btn-green-ink);background:var(--btn-green);box-shadow:var(--btn-rest);cursor:pointer;transition:box-shadow .3s ease}
.gk button:hover,.gk .gk-file:hover,.gk-join .gk-go:not(:disabled):hover{box-shadow:var(--btn-lit)}
.gk button:active,.gk .gk-file:active,.gk-join .gk-go:not(:disabled):active{box-shadow:var(--btn-down)}
.gk button:focus-visible,.gk input:focus-visible,.gk .gk-file:focus-within,.gk-join .gk-go:focus-visible{outline:2px solid #fbe7b4;outline-offset:3px}
.gk button[aria-pressed=true]{background:var(--btn-gold);color:var(--btn-gold-ink)}
.gk .gk-tabs button{padding:.4em .7em;color:#e8dfca;background:none;box-shadow:none}.gk .gk-tabs button:hover{color:#fbe7b4}
.gk .gk-tabs button[aria-pressed=true]{color:var(--btn-green-ink);background:var(--btn-green);box-shadow:var(--btn-soft)}
.gk .gk-go,.gk-join .gk-go{display:block;width:100%;min-height:52px;margin-top:14px;font:var(--btn-large);background:var(--btn-gold);color:var(--btn-gold-ink)}
.gk .gk-go:disabled,.gk-join .gk-go:disabled{opacity:.5;cursor:default}
.gk .gk-x{position:absolute;z-index:1;top:14px;right:14px;display:grid;place-items:center;width:42px;height:42px;min-height:0;padding:0;color:var(--btn-quiet-ink);background:var(--btn-quiet);box-shadow:var(--btn-soft)}
.gk label{display:flex;gap:10px;align-items:center;margin:10px 0;cursor:pointer}
.gk input[type=password]{width:100%;box-sizing:border-box;font:18px "EB Garamond",Georgia,serif;color:#f3ecdc;background:rgba(0,0,0,.28);border:1px solid rgba(233,201,131,.38);border-radius:12px;padding:11px 14px;margin:6px 0}
.gk input[type=checkbox],.gk input[type=radio]{accent-color:#e9c983;width:18px;height:18px}
.gk ul{list-style:none;padding:0;margin:8px 0 6px;display:grid;grid-template-columns:1fr auto;gap:4px 14px;color:#d9d2c0}
.gk ul li{display:contents}.gk ul b{color:#fbe7b4;font-weight:600;text-align:right}
.gk .gk-note{font-size:15px;color:#c9c1ad;margin:10px 0 0}
.gk .gk-status,.gk-join .gk-status{min-height:1.4em;margin:14px 0 0;text-align:center;color:#fbe7b4}
.gk .gk-or{display:flex;justify-content:center;margin-top:16px}
.gk .gk-or button,.gk-join .gk-been{min-height:0;padding:4px 8px;border:0;background:none;box-shadow:none;text-decoration:underline;text-underline-offset:4px;font:italic 18px/1.35 "EB Garamond",Georgia,serif;color:#e8dfca;cursor:pointer}
.gk .gk-or button:hover,.gk-join .gk-been:hover{color:#fbe7b4;box-shadow:none}
.gk .gk-drop{position:relative;display:grid;justify-items:center;gap:4px;margin:0;padding:28px 18px 24px;border-radius:18px;background:rgba(255,241,207,.07);text-align:center;cursor:pointer;transition:background .2s,transform .2s}
.gk .gk-drop:hover,.gk .gk-drop.over{background:rgba(255,226,160,.16)}
.gk .gk-drop.over{transform:scale(1.015)}
.gk .gk-drop input{position:absolute;inset:0;opacity:0;cursor:pointer;width:100%;height:100%}
.gk .gk-drop svg{width:34px;height:34px;color:#e9c983}
.gk .gk-drop b{font:600 19px/1.3 "EB Garamond",Georgia,serif;color:#fbe7b4}
.gk .gk-drop small{font-style:italic;color:#c9c1ad;font-size:16px}
.gk .gk-whose{display:flex;gap:14px;align-items:center;justify-content:center;margin:16px 0 4px;text-align:left}
.gk .gk-whose b{display:block;font:600 21px/1.2 "EB Garamond",Georgia,serif;color:#fbe7b4}
.gk .gk-whose small{display:block;color:#c9c1ad;font-size:15px}
@keyframes gk-in{from{opacity:0}}@keyframes gk-rise{from{opacity:0;transform:translateY(14px) scale(.98)}}
@media (prefers-reduced-motion:reduce){.gk-back,.gk{animation:none}}

:where(.gk-av){position:relative;flex:none;display:inline-grid;place-items:center;width:var(--s,44px);height:var(--s,44px);box-sizing:border-box;padding:max(2px,calc(var(--s,44px)*.04));border-radius:50%;background:var(--ring,#e9c983);box-shadow:0 0 0 1px rgba(0,0,0,.4),0 0 calc(var(--s,44px)*.3) color-mix(in srgb,var(--ring,#e9c983) 40%,transparent)}
:where(.gk-av)>.face{width:100%;height:100%;border-radius:50%;overflow:hidden;display:grid;place-items:center;background:#10241c;font:600 calc(var(--s,44px)*.44)/1 Cinzel,"Trajan Pro",Georgia,serif;user-select:none}
:where(.gk-av)>.face>img{width:100%;height:100%;object-fit:cover;display:block}
:where(.gk-av.seal)>.face>svg{width:100%;height:100%}
:where(.gk-av.portrait)>.face>svg{width:155%;height:auto;margin-top:42%}

.gk-join{display:grid;gap:20px;text-align:left;color:#f3ecdc;font:18px/1.5 "EB Garamond",Georgia,serif}
.gk-join .gk-pic{display:grid;justify-items:center;gap:12px}
.gk-join .gk-pic-main{position:relative;display:grid;place-items:center;margin:4px 0 8px;border-radius:50%;cursor:pointer;transition:transform .35s cubic-bezier(.2,.75,.2,1)}
.gk-join .gk-pic-main:hover{transform:translateY(-2px) scale(1.02)}
.gk-join .gk-pic-main.over{transform:scale(1.05)}.gk-join .gk-pic-main.over .gk-av{outline:2px dashed #fbe7b4;outline-offset:6px}
.gk-join .gk-pic-main:focus-within .gk-av{outline:2px solid #fbe7b4;outline-offset:5px}
.gk-join .gk-pic-main input{position:absolute;inset:0;opacity:0;cursor:pointer;width:100%;height:100%;margin:0}
.gk-join .gk-pic-main .gk-av>.face{transition:filter .3s}
.gk-join .gk-pic-main.busy .gk-av>.face{filter:blur(3px) brightness(.7)}
.gk-join .gk-pic-tag{position:absolute;bottom:-9px;left:50%;transform:translateX(-50%);white-space:nowrap;font:var(--btn-small);padding:8px 14px;border-radius:999px;background:var(--btn-gold);color:var(--btn-gold-ink);box-shadow:0 6px 16px #000a;pointer-events:none}
.gk-join .gk-pic-or{margin:4px 0 0;font-style:italic;font-size:16px;color:#c9c1ad;text-align:center}
.gk-join .gk-pic-row{display:flex;flex-wrap:wrap;justify-content:center;gap:8px;max-width:420px}
.gk-join .gk-pic-row button{display:grid;place-items:center;width:44px;height:44px;min-height:0;padding:0;margin:0;border-radius:50%;border:2px solid transparent;background:#10241c;box-shadow:none;cursor:pointer;overflow:hidden;font:600 19px/1 "EB Garamond",Georgia,serif;color:#1c1408;transition:transform .2s,border-color .2s,box-shadow .2s}
.gk-join .gk-pic-row button:hover{border-color:rgba(233,201,131,.55);background:#10241c;box-shadow:none}
.gk-join .gk-pic-row button[aria-pressed=true]{border-color:#fbe7b4;box-shadow:0 0 0 3px rgba(251,231,180,.25);transform:scale(1.08);background:#10241c}
.gk-join .gk-pic-row button:focus-visible{outline:2px solid #fbe7b4;outline-offset:2px}
.gk-join .gk-pic-row img{width:100%;height:100%;object-fit:cover;display:block}
.gk-join .gk-pic-row button.gk-initial{background:var(--c,#e9c983)}
.gk-join .gk-pic-row .gk-look svg{width:155%;height:auto;margin-top:42%}
.gk-join .gk-field{display:grid;gap:7px;margin:0;cursor:auto}
.gk-join .gk-field>span,.gk-join .gk-colours>legend{display:flex;justify-content:space-between;align-items:baseline;gap:10px;font:600 18px/1.2 "EB Garamond",Georgia,serif;color:#f0dca8;padding:0}
.gk-join .gk-field>span small{font:italic 16px "EB Garamond",Georgia,serif;color:#b9ad90}
.gk-join .gk-field input,.gk-join .gk-field textarea{display:block;width:100%;box-sizing:border-box;margin:0;font:19px/1.4 "EB Garamond",Georgia,serif;color:#fff6e3;background:rgba(0,0,0,.28);border:1px solid rgba(233,201,131,.38);border-radius:14px;padding:12px 15px;transition:border-color .2s,box-shadow .2s,background .2s}
.gk-join .gk-field input::placeholder,.gk-join .gk-field textarea::placeholder{color:#8f8774;font-style:italic}
.gk-join .gk-field input:focus,.gk-join .gk-field textarea:focus{outline:none;border-color:#fbe7b4;background:rgba(0,0,0,.36);box-shadow:0 0 0 3px rgba(233,201,131,.18)}
.gk-join .gk-field textarea{resize:none;min-height:70px}
.gk-join .gk-colours{display:block;border:0;padding:0;margin:0;min-width:0}
.gk-join .gk-colours>legend{margin:0 0 10px}
.gk-join .gk-swatches{display:flex;flex-wrap:wrap;gap:9px}
.gk-join .gk-swatches label{position:relative;display:block;width:34px;height:34px;margin:0;cursor:pointer}
.gk-join .gk-swatches label input{position:absolute;inset:0;width:100%;height:100%;margin:0;opacity:0;cursor:pointer}
.gk-join .gk-swatches label span{display:block;width:100%;height:100%;border-radius:50%;background:var(--c);box-shadow:inset 0 0 0 1px rgba(0,0,0,.3),inset 0 -6px 10px rgba(0,0,0,.18);transition:transform .2s,box-shadow .2s}
.gk-join .gk-swatches label:hover span{transform:scale(1.08)}
.gk-join .gk-swatches label input:checked+span{box-shadow:0 0 0 3px #0b1a14,0 0 0 5px #fbe7b4;transform:scale(1.04)}
.gk-join .gk-swatches label input:focus-visible+span{outline:2px solid #fbe7b4;outline-offset:6px}
.gk-join .gk-swatches .gk-custom span{background:conic-gradient(from 30deg,#e8a0b4,#e9c983,#9cc79a,#5fbfae,#7fb2e5,#9d8cf0,#e8a0b4)}
.gk-join .gk-swatches .gk-custom.on span{background:var(--c);box-shadow:0 0 0 3px #0b1a14,0 0 0 5px #fbe7b4}
.gk-join .gk-howto{display:grid;grid-template-columns:auto 1fr;gap:12px;align-items:start;margin:0;padding:13px 16px;border-radius:16px;background:rgba(233,201,131,.09);font-size:17px;line-height:1.45;color:#e2d8c2}
.gk-join .gk-howto i{font-style:normal;color:#e9c983;font-size:19px;line-height:1.2}
.gk-join .gk-howto b{color:#fbe7b4;font-weight:600}
.gk-join .gk-go{margin:0}
.gk-join .gk-status{margin:-8px 0 0}.gk-join .gk-status:empty{display:none}
.gk-join .gk-been{justify-self:center;margin:-6px 0 0}

.gk-join.new{gap:16px}
.gk-join.new .gk-field input{min-height:54px;text-align:center;font-size:21px}
.gk-join.new .gk-field>span{justify-content:center}
.gk-join .gk-moreme{text-align:center}
.gk-join .gk-moreme>summary{display:inline-block;padding:8px 12px;cursor:pointer;list-style:none;font:600 18px/1.3 "EB Garamond",Georgia,serif;color:#f0dca8;border-radius:12px}
.gk-join .gk-moreme>summary::-webkit-details-marker{display:none}
.gk-join .gk-moreme>summary:hover{color:#fff3cf}.gk-join .gk-moreme>summary:focus-visible{outline:2px solid #fbe7b4;outline-offset:2px}
.gk-join .gk-moreme>div{display:grid;gap:20px;justify-items:center;padding:14px 0 6px}
.gk-join .gk-moreme .gk-field,.gk-join .gk-moreme .gk-colours{width:100%;text-align:left}
.gk-join.new .gk-moreme .gk-field>span{justify-content:space-between}
.gk-join .gk-note-new{margin:0;text-align:center;font-size:17px;color:#d9d2c0}
.gk-hello{position:fixed;z-index:9200;left:50%;bottom:max(26px,env(safe-area-inset-bottom));transform:translateX(-50%);display:flex;align-items:center;gap:12px;box-sizing:border-box;width:max-content;max-width:calc(100vw - 32px);padding:9px 22px 9px 10px;border-radius:999px;background:#12291ff5;color:#fbe7b4;font:600 19px/1.3 "EB Garamond",Georgia,serif;box-shadow:0 16px 44px #000a;pointer-events:none;overflow-wrap:anywhere;animation:gk-in .3s ease both}

.gk-veil{position:fixed;inset:0;z-index:9100;display:grid;place-items:center;padding:20px;pointer-events:none;background:rgba(4,10,8,.62);backdrop-filter:blur(4px);animation:gk-in .2s ease both}
.gk-veil div{padding:34px 46px;border:2px dashed #e9c983;border-radius:26px;background:#0b1a14ee;color:#fbe7b4;text-align:center;font:600 25px/1.3 "EB Garamond",Georgia,serif;box-shadow:0 30px 80px #000c}
.gk-veil small{display:block;margin-top:8px;font:italic 19px "EB Garamond",Georgia,serif;color:#d9d2c0}
`;
function css() {
  if (document.getElementById('gk-style')) return;
  document.head.append(Object.assign(document.createElement('style'), { id: 'gk-style', textContent: CSS }));
}
const mk = (tag, props = {}, ...kids) => {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) { if (k.startsWith('aria') || k === 'role' || k.startsWith('data-')) { if (v != null) e.setAttribute(k.replace(/^aria([A-Z])/, (_, c) => 'aria-' + c.toLowerCase()), v); } else e[k] = v; }
  e.append(...kids.filter((k) => k != null && k !== false));
  return e;
};
/** A panel over the page: { back, box, close }. Keys typed in it stay in it (a 3D place doesn't walk). */
function modal(labelId, onClose) {
  css();
  const last = document.activeElement;
  const back = mk('div', { className: 'gk-back' }), box = mk('div', { className: 'gk', role: 'dialog', ariaModal: 'true', ariaLabelledby: labelId });
  const close = () => { back.remove(); last?.focus?.({ preventScroll: true }); onClose?.(); };
  for (const t of ['keydown', 'keyup', 'keypress']) back.addEventListener(t, (e) => { if (t === 'keydown' && e.key === 'Escape') close(); e.stopPropagation(); });
  back.addEventListener('pointerdown', (e) => { if (e.target === back) close(); });
  back.append(box); document.body.append(back);
  return { back, box, close };
}
let uid = 0;

/**
 * The profile form. For someone new it is one field and one button: their name. A garden friend and a colour are already
 * chosen for them, and "Choose my picture and colour" unfolds the rest for whoever wants it. With a profile it is the whole
 * form, to change it. onDone(profile) when saved. Returns the form; form.focusName() to begin.
 */
export function joinForm({ onDone, edit = !!profile(), submitText } = {}) {
  css();
  const p = profile(), n = ++uid;
  // (someone new may have named their character already; otherwise they begin with a garden friend and a colour by chance)
  const st = { name: p?.name || (p ? '' : txt(character().name, 38)), about: p?.about || '', color: p?.color || COLOURS[pick(COLOURS.length)][0], pic: p ? p.pic : 'fam-' + PICS[pick(PICS.length)][0], photo: p?.photo || '' };
  const form = mk('form', { className: 'gk-join', noValidate: true, autocomplete: 'off' });
  const status = mk('p', { className: 'gk-status', role: 'status' });

  // the picture
  const face = mk('span', { className: 'gk-pic-face' });
  const file = mk('input', { type: 'file', accept: 'image/*', ariaLabel: 'Choose a photo of you' });
  const tag = mk('span', { className: 'gk-pic-tag', ariaHidden: 'true' });
  const main = mk('label', { className: 'gk-pic-main', title: 'Choose a photo, or drop one here' }, face, file, tag);
  const friends = PICS.map(([id, label]) => {
    const b = mk('button', { type: 'button', title: label, ariaLabel: `Wear the ${label}` }, mk('img', { src: picURL('fam-' + id), alt: '', loading: 'lazy', draggable: false }));
    b.onclick = () => { st.pic = 'fam-' + id; paint(); };
    return [`fam-${id}`, b];
  });
  const initial = mk('button', { type: 'button', className: 'gk-initial', title: 'Just my initial', ariaLabel: 'Just my initial' });
  initial.onclick = () => { st.pic = ''; paint(); };
  // (someone who has drawn their character on the character page can wear its portrait)
  const C = window.GardenCharacter, mine = read(CHARACTER, null);
  let look = null;
  if (C?.portraitSVG && mine?.look) {
    try { look = mk('button', { type: 'button', className: 'gk-look', title: 'My character', ariaLabel: 'My character’s portrait', innerHTML: C.portraitSVG(C.normalize ? C.normalize(mine) : mine, { label: false, frame: false }) }); look.onclick = () => { st.pic = 'look'; paint(); }; friends.push(['look', look]); } catch { look = null; }
  }
  const row = mk('div', { className: 'gk-pic-row', role: 'group', ariaLabel: 'Or choose a garden friend' }, ...friends.map(([, b]) => b), initial);
  async function takePhoto(f) {
    if (!f) return;
    main.classList.add('busy'); status.textContent = '';
    try { st.photo = await makePhoto(f); st.pic = 'photo'; paint(); }
    catch (e) { status.textContent = e.message; }
    main.classList.remove('busy');
  }
  file.onchange = () => { takePhoto(file.files[0]); file.value = ''; };
  const isImage = (e) => [...(e.dataTransfer?.items || [])].some((i) => i.kind === 'file' && /^image\//.test(i.type));
  main.addEventListener('dragover', (e) => { if (!isImage(e)) return; e.preventDefault(); main.classList.add('over'); });
  main.addEventListener('dragleave', () => main.classList.remove('over'));
  main.addEventListener('drop', (e) => { main.classList.remove('over'); const f = [...(e.dataTransfer?.files || [])].find((x) => /^image\//.test(x.type)); if (!f) return; e.preventDefault(); takePhoto(f); });

  // the words
  const name = mk('input', { type: 'text', maxLength: 38, autocomplete: 'nickname', placeholder: 'What should we call you?', value: st.name, required: true, spellcheck: false, enterKeyHint: 'go' });
  const about = mk('textarea', { maxLength: 140, rows: 2, placeholder: 'What brings you to the Garden, or what you love…', value: st.about });
  const left = mk('small', {});
  const count = () => { const k = 140 - about.value.length; left.textContent = k < 40 ? `${k} left` : 'optional'; };
  name.oninput = () => { st.name = name.value; paint(); };
  about.oninput = count;

  // the colour
  const swatches = COLOURS.map(([hex, label]) => {
    const r = mk('input', { type: 'radio', name: `gk-colour-${n}`, value: hex, ariaLabel: label });
    r.onchange = () => { if (r.checked) { st.color = hex; paint(); } };
    return mk('label', { title: label, style: `--c:${hex}` }, r, mk('span', {}));
  });
  const picker = mk('input', { type: 'color', value: st.color, ariaLabel: 'Another colour' });
  const custom = mk('label', { className: 'gk-custom', title: 'Another colour' }, picker, mk('span', {}));
  picker.oninput = () => { st.color = picker.value.toLowerCase(); paint(); };
  const colours = mk('fieldset', { className: 'gk-colours' }, mk('legend', { textContent: 'Your colour' }), mk('div', { className: 'gk-swatches' }, ...swatches, custom));

  function paint() {
    face.replaceChildren(avatar({ card: { name: st.name.trim() || '✦', color: st.color, pic: st.pic === 'photo' ? '' : st.pic, look: st.pic === 'look' ? mine?.look : undefined }, photo: st.pic === 'photo' ? st.photo : '', size: 132 }));
    tag.textContent = st.pic === 'photo' ? 'Change photo' : 'Add a photo';
    for (const [id, b] of friends) b.setAttribute('aria-pressed', String(st.pic === id));
    initial.setAttribute('aria-pressed', String(!st.pic));
    initial.style.setProperty('--c', st.color);
    initial.textContent = (Array.from(st.name.trim())[0] || 'A').toLocaleUpperCase();
    let known = false;
    for (const l of swatches) { const r = l.firstChild; r.checked = r.value === st.color; known ||= r.checked; }
    custom.classList.toggle('on', !known); custom.style.setProperty('--c', st.color);
    if (!known && picker.value !== st.color) picker.value = st.color;
  }

  const go = mk('button', { type: 'submit', className: 'gk-go', textContent: submitText || (p ? 'Save my profile' : 'Step into the Garden') });
  const nameField = mk('label', { className: 'gk-field' }, mk('span', {}, 'Your name'), name), aboutField = mk('label', { className: 'gk-field' }, mk('span', {}, 'A little about you', left), about);
  if (p) form.append(mk('div', { className: 'gk-pic' }, main, mk('p', { className: 'gk-pic-or', textContent: 'or choose a garden friend' }), row), nameField, colours, aboutField, go, status);
  else {
    form.classList.add('new');
    // (your file is chosen right here: with nothing to weigh up, one tap brings your place back)
    const mineFile = mk('input', { type: 'file', accept: '.garden,.json,application/json', hidden: true, ariaLabel: 'Choose my Garden file' });
    mineFile.onchange = () => { if (mineFile.files[0]) openKeep('open', { file: mineFile.files[0] }); };
    form.append(mk('div', { className: 'gk-pic' }, main), nameField, go, status,
      mk('details', { className: 'gk-moreme' }, mk('summary', { textContent: 'Choose my picture and colour' }), mk('div', {}, row, colours, aboutField)),
      mk('p', { className: 'gk-note-new', textContent: 'No email and no password. This browser remembers you.' }),
      mk('button', { type: 'button', className: 'gk-been', textContent: 'Been here before? Open my Garden file', onclick: () => mineFile.click() }), mineFile);
  }
  form.onsubmit = async (e) => {
    e.preventDefault();
    if (!name.value.trim()) { status.textContent = 'Choose a name to be known by.'; name.focus(); return; }
    go.disabled = true; status.textContent = p ? '' : 'Making your place…';
    try {
      const f = { name: name.value, about: about.value, color: st.color, pic: st.pic, photo: st.pic === 'photo' ? st.photo : '' };
      const done = profile() ? update(f) : await create(f);
      status.textContent = p ? 'Saved.' : '';
      onDone?.(done);
    } catch (err) { status.textContent = err.message || 'That didn’t work. Try again.'; }
    go.disabled = false;
  };
  form.focusName = () => name.focus({ preventScroll: true });
  count(); paint();
  return form;
}

/** The profile form as a panel over the page. onDone(profile) once saved. title, sub, submitText: other words for it. */
export function openJoin({ onDone, edit, title, sub, submitText } = {}) {
  document.querySelector('.gk-back')?.remove();
  const had = !!profile();
  const { box, close } = modal('gk-join-title');
  const form = joinForm({ edit, submitText, onDone: (p) => { close(); if (!had) hello(p); onDone?.(p); } });
  box.append(mk('button', { type: 'button', className: 'gk-x', ariaLabel: 'Close', innerHTML: '<i class="i-close" aria-hidden="true"></i>', onclick: close }),
    mk('h2', { id: 'gk-join-title', textContent: title || (had ? 'Your profile' : 'Join the Garden') }),
    mk('p', { className: 'gk-sub', textContent: sub || (had ? 'How others see you by the fire and on the paths.' : 'Tell us your name, and you’re in.') }), form);
  form.focusName();
  return close;
}

/** A short welcome that goes by itself. */
function hello(p) {
  const el = mk('div', { className: 'gk-hello', role: 'status' }, avatar({ card: publicCard(), pub: p.pub, photo: photo(), size: 40 }), mk('span', { textContent: `Welcome, ${p.name}. You’re in.` }));
  document.body.append(el);
  setTimeout(() => el.remove(), 4200);
}
/**
 * Hands a link to a friend: the phone's own share sheet where there is one, otherwise it is copied.
 * Resolves to 'shared', 'copied', 'closed' (they put the sheet away) or 'no' (show them the link instead).
 */
export async function shareLink({ url, title = 'The Garden of Many Selves', text = '' }) {
  if (navigator.share && matchMedia('(pointer: coarse)').matches) {
    try { await navigator.share({ title, ...(text ? { text } : {}), url }); return 'shared'; }
    catch (e) { if (e?.name === 'AbortError') return 'closed'; }
  }
  try { await navigator.clipboard.writeText(url); return 'copied'; } catch { return 'no'; }
}

// an arrow into a tray: a file goes in here
const tray = () => mk('span', { innerHTML: '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3.5v10M8.2 10l3.8 3.8 3.8-3.8M4.5 14.5v3.2c0 1.3 1 2.3 2.3 2.3h10.4c1.3 0 2.3-1 2.3-2.3v-3.2"/></svg>' }).firstChild;

/** Opens the ready-made Save / Open panel. which: 'save' (default) or 'open'; file: a .garden file to open at once. */
export function openKeep(which = 'save', { file: given = null } = {}) {
  document.querySelector('.gk-back')?.remove();
  const { box, back, close } = modal('gk-title');
  const status = mk('p', { className: 'gk-status', role: 'status' });
  const saveTab = mk('button', { type: 'button', textContent: 'Save my Garden' }), openTab = mk('button', { type: 'button', textContent: 'Load a saved Garden' });
  const body = mk('div');
  box.append(mk('button', { type: 'button', className: 'gk-x', ariaLabel: 'Close', innerHTML: '<i class="i-close" aria-hidden="true"></i>', onclick: close }),
    mk('h2', { id: 'gk-title', textContent: 'Take your Garden with you' }),
    mk('p', { className: 'gk-sub', textContent: 'Everything stays in your hands. Nothing is sent anywhere.' }),
    mk('div', { className: 'gk-tabs' }, saveTab, openTab), body, status);
  function showSave() {
    saveTab.setAttribute('aria-pressed', 'true'); openTab.setAttribute('aria-pressed', 'false'); status.textContent = '';
    const list = mk('ul');
    const rows = summary();
    for (const [label, k] of rows) list.append(mk('li', {}, mk('span', { textContent: label }), mk('b', { textContent: k })));
    const lock = mk('input', { type: 'checkbox' }), pw = mk('input', { type: 'password', placeholder: 'A password for this file', autocomplete: 'new-password', hidden: true });
    const pw2 = mk('input', { type: 'password', placeholder: 'The same password again', autocomplete: 'new-password', hidden: true });
    lock.onchange = () => { pw.hidden = pw2.hidden = !lock.checked; if (lock.checked) pw.focus(); };
    const go = mk('button', { type: 'button', className: 'gk-go', textContent: 'Save my Garden file' });
    go.onclick = async () => {
      if (lock.checked && (!pw.value || pw.value !== pw2.value)) { status.textContent = pw.value ? 'The two passwords don’t match.' : 'Type a password, or untick the lock.'; return; }
      go.disabled = true; status.textContent = 'Gathering your Garden…';
      try { await exportAll({ password: lock.checked ? pw.value : '' }); status.textContent = lock.checked ? 'Saved and locked. Keep the password somewhere safe: nobody can open the file without it.' : 'Saved. Keep the file somewhere safe.'; }
      catch (e) { status.textContent = e.message || 'The file couldn’t be made.'; }
      go.disabled = false;
    };
    body.replaceChildren(rows.length ? list : mk('p', { className: 'gk-note', textContent: 'Nothing is kept in this browser yet, but you can still save an empty Garden.' }), go,
      mk('label', {}, lock, mk('span', { textContent: 'Lock the file with a password' })), pw, pw2,
      mk('p', { className: 'gk-note', textContent: 'One small file holds your profile and everything you wrote, so keep it as you would a diary. To load it back, here or on another device, drag it onto any Garden page.' }),
      mk('div', { className: 'gk-or' }, mk('button', { type: 'button', textContent: 'Or read everything as a page you can print', onclick: readableCopy })));
  }
  function showOpen(f) {
    openTab.setAttribute('aria-pressed', 'true'); saveTab.setAttribute('aria-pressed', 'false'); status.textContent = '';
    let text = '';
    const file = mk('input', { type: 'file', accept: '.garden,.json,application/json', ariaLabel: 'Choose a saved Garden file' });
    const label = mk('b', { textContent: 'Drop your Garden file here' }), hint = mk('small', { textContent: 'or tap to choose it' });
    const drop = mk('label', { className: 'gk-drop' }, file, tray(), label, hint);
    const whose = mk('div', { className: 'gk-whose', hidden: true });
    const pw = mk('input', { type: 'password', placeholder: 'This file’s password', autocomplete: 'current-password', hidden: true });
    const rep = mk('input', { type: 'checkbox' });
    const go = mk('button', { type: 'button', className: 'gk-go', textContent: 'Load my Garden', disabled: true });
    const take = async (chosen) => {
      if (!chosen) return;
      label.textContent = chosen.name; hint.textContent = 'Choose another'; whose.hidden = true; status.textContent = '';
      text = await chosen.text(); go.disabled = false;
      try {
        showWhose(await openText(text)); pw.hidden = true;
        // (someone coming back to a browser that doesn't know them: choosing the file is the whole of it)
        if (chosen === given && !profile() && !whose.hidden) go.click();
      }
      catch (e) { pw.hidden = e.code !== 'locked'; status.textContent = e.code === 'locked' ? 'This file is locked. Type its password.' : e.message; go.disabled = e.code !== 'locked'; if (!pw.hidden) pw.focus(); }
    };
    const showWhose = (got) => {
      const w = whoseFile(got), saved = got.saved ? new Date(got.saved) : null;
      if (!w.id) { whose.hidden = true; return; }
      whose.replaceChildren(avatar({ card: { name: w.name || '✦', color: w.color, pic: w.pic === 'photo' ? '' : w.pic }, photo: w.pic === 'photo' ? w.photo : '', pub: w.pub, size: 54 }),
        mk('span', {}, mk('b', { textContent: w.name || w.id }), mk('small', { textContent: saved && !isNaN(saved) ? 'Saved ' + saved.toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' }) : w.id })));
      whose.hidden = false;
    };
    file.onchange = () => take(file.files[0]);
    drop.addEventListener('dragover', (e) => { e.preventDefault(); drop.classList.add('over'); });
    drop.addEventListener('dragleave', () => drop.classList.remove('over'));
    drop.addEventListener('drop', (e) => { e.preventDefault(); drop.classList.remove('over'); take(e.dataTransfer?.files?.[0]); });
    go.onclick = async () => {
      go.disabled = true; status.textContent = 'Opening…';
      try {
        const got = await openText(text, { password: pw.value });
        showWhose(got);
        if (rep.checked && rep.dataset.sure !== '1') { rep.dataset.sure = '1'; go.disabled = false; status.textContent = 'Replacing removes what this browser holds now. Press Load again to go ahead.'; return; }
        const r = await importData(got, { mode: rep.checked ? 'replace' : 'add', who: 'file' });
        status.textContent = (r.name ? `Welcome back, ${r.name}. ` : 'Done. ') + 'Your Garden is here.';
        setTimeout(() => { if (back.isConnected) location.reload(); }, 1500);
      } catch (e) { status.textContent = e.message; go.disabled = false; }
    };
    body.replaceChildren(drop, whose, pw, go,
      mk('label', {}, rep, mk('span', { textContent: 'Replace what’s in this browser instead of adding to it' })),
      mk('p', { className: 'gk-note', textContent: 'Your file is read here in the browser. It isn’t uploaded. Opening it makes you the person it was saved by.' }));
    if (f) take(f);
  }
  saveTab.onclick = () => showSave(); openTab.onclick = () => showOpen();
  if (which === 'open') showOpen(given); else showSave();
  (which === 'open' ? openTab : saveTab).focus({ preventScroll: true });
  return close;
}

/** A saved Garden file dropped anywhere on the page opens it. (Installed once, on every page with this file.) */
export function listenForDrops() {
  if (window.__gardenDrops) return;
  window.__gardenDrops = true;
  let veil = null, depth = 0;
  // (while dragging, only the kind of file is known: a .garden file has none, or says it is JSON)
  const maybe = (e) => [...(e.dataTransfer?.items || [])].some((i) => i.kind === 'file' && /^(|application\/(json|octet-stream))$/.test(i.type));
  const hide = () => { depth = 0; veil?.remove(); veil = null; };
  addEventListener('dragenter', (e) => {
    if (!maybe(e) || document.querySelector('.gk-back')) return;
    depth++;
    if (!veil) { css(); veil = mk('div', { className: 'gk-veil' }, mk('div', {}, 'Drop your Garden file', mk('small', { textContent: 'to load everything you saved' }))); document.body.append(veil); }
  });
  addEventListener('dragleave', (e) => { if (veil && --depth <= 0) hide(); });
  addEventListener('dragover', (e) => { if (maybe(e) && !e.defaultPrevented) { e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; } });
  addEventListener('drop', (e) => {
    hide();
    if (e.defaultPrevented) return;
    const f = [...(e.dataTransfer?.files || [])].find((x) => /\.(garden|json)$/i.test(x.name));
    if (!f) return;
    e.preventDefault();
    openKeep('open', { file: f });
  });
}
if (typeof window !== 'undefined' && typeof document !== 'undefined') listenForDrops();

export const version = 2;
export { KEY, WORDS };
