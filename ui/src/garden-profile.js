// The Garden's simple account: a Garden ID and a Garden key made in the browser, the profile others may see, and
// "Take your Garden with you" (save everything kept in this browser to a file, and open it again anywhere).
// Built into ui/garden-profile.js (a plain script, window.GardenProfile) with:
//   npx esbuild@0.24.0 ui/src/garden-profile.js --bundle --format=iife --minify --outfile=ui/garden-profile.js
//
// Nothing here talks to a server. The key never leaves the browser; walking together (world/src/together/) sends only
// the public card below, signed with the key so that nobody else can use the same Garden ID.
import { getPublicKeyAsync, signAsync } from '../../vendor/noble-ed25519.js';
import { WORDS, PLANTS, CREATURES } from './garden-words.js';

const KEY = 'garden-profile-v1', CHARACTER = 'garden-character-v1';
const FILE_FORMAT = 'garden-of-many-selves', FILE_VERSION = 1;
const KEY_SALT = 'garden-of-many-selves/garden-key/v1', KEY_ROUNDS = 150000, FILE_ROUNDS = 250000;
const OURS = /^(garden-|atlas-)/; // every save the Garden makes is named garden-... or atlas-...
const enc = new TextEncoder(), dec = new TextDecoder();
const WORDSET = new Set(WORDS);
export const SHOWABLE = [
  ['name', 'Your character’s name'], ['pronouns', 'Pronouns'], ['look', 'Your look'], ['familiar', 'Your familiar'],
  ['sun', 'Sun sign'], ['moon', 'Moon sign'], ['rising', 'Rising sign'], ['element', 'Element'], ['herb', 'Favourite herb'],
  ['tarot', 'Favourite card'], ['chapter', 'The chapter you’re in'], ['gifts', 'Gifts'],
];
const SHOW_DEFAULT = { name: true, pronouns: true, look: true, familiar: true };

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
function pick(n) { // a fair whole number below n
  const most = Math.floor(0x100000000 / n) * n, r = new Uint32Array(1);
  do crypto.getRandomValues(r); while (r[0] >= most);
  return r[0] % n;
}

// ---- the key --------------------------------------------------------------------------------------------------------------
/** Nine new words, in a fresh order each time. */
export function newWords() { return Array.from({ length: 9 }, () => WORDS[pick(WORDS.length)]); }
/** Splits what someone typed into words, and says which ones the Garden doesn't know. */
export function checkWords(text) {
  const words = String(text || '').toLowerCase().replace(/[^a-z\s]/g, ' ').split(/\s+/).filter(Boolean);
  const unknown = words.filter((w) => !WORDSET.has(w));
  return { words, unknown, ok: words.length === 9 && !unknown.length };
}
/** Words the Garden knows that begin with these letters (for typing a key in). */
export const suggest = (start, n = 6) => (start ? WORDS.filter((w) => w.startsWith(start.toLowerCase())).slice(0, n) : []);

let seedCache = null; // { words, seed }
async function seedFor(words) {
  const line = words.join(' ');
  if (seedCache?.line === line) return seedCache.seed;
  const base = await crypto.subtle.importKey('raw', enc.encode(line), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode(KEY_SALT), iterations: KEY_ROUNDS }, base, 256);
  seedCache = { line, seed: new Uint8Array(bits) };
  return seedCache.seed;
}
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
function clean(p) {
  if (!p || typeof p !== 'object' || typeof p.pub !== 'string' || typeof p.words !== 'string') return null;
  const show = {};
  for (const [k] of SHOWABLE) show[k] = typeof p.show?.[k] === 'boolean' ? p.show[k] : !!SHOW_DEFAULT[k];
  const list = (v) => (Array.isArray(v) ? v.filter((x) => typeof x === 'string' && x.length < 80).slice(0, 500) : []);
  return {
    v: 1, words: p.words, pub: p.pub, id: txt(p.id, 40), created: txt(p.created, 40) || new Date().toISOString(),
    pronouns: txt(p.pronouns, 24), show, muted: list(p.muted), blocked: list(p.blocked), quiet: !!p.quiet,
    keyKept: !!p.keyKept, known: known(p.known, [...list(p.muted), ...list(p.blocked)]),
  };
}
/** This browser's profile, or null before someone joins. */
export const profile = () => clean(read(KEY));
export const joined = () => !!profile();
function save(p) {
  try { localStorage.setItem(KEY, JSON.stringify(clean(p))); } catch { throw Object.assign(new Error('This browser couldn’t save your Garden key.'), { code: 'storage' }); }
  tell('profile');
  return profile();
}
/** Joins with these words (new or typed in). Returns the profile. Anything already kept in this browser stays. */
export async function join(words) {
  const check = checkWords(Array.isArray(words) ? words.join(' ') : words);
  if (!check.ok) throw Object.assign(new Error(check.unknown.length ? `The Garden doesn’t know “${check.unknown[0]}”.` : 'A Garden key has nine words.'), { code: 'words', unknown: check.unknown });
  const seed = await seedFor(check.words), pub = b64u(await getPublicKeyAsync(seed));
  const was = profile();
  const keep = was && was.pub === pub ? was : { show: SHOW_DEFAULT };
  return save({ ...keep, words: check.words.join(' '), pub, id: await gardenIdFor(pub), created: was?.pub === pub ? was.created : new Date().toISOString() });
}
/** Changes profile settings (pronouns, show, muted, blocked, quiet, keyKept). */
export function update(change) {
  const p = profile();
  if (!p) throw Object.assign(new Error('Join the Garden first.'), { code: 'none' });
  const next = { ...p, ...change, show: { ...p.show, ...(change.show || {}) }, known: { ...p.known, ...(change.known || {}) } };
  return save(next);
}
/** Forgets the key in this browser (everything else kept here stays). */
export function leave() { try { localStorage.removeItem(KEY); } catch {} seedCache = null; tell('profile'); }
/** Signs a message with this browser's key: { pub, sig } (base64url). */
export async function sign(message) {
  const p = profile();
  if (!p) throw Object.assign(new Error('Join the Garden first.'), { code: 'none' });
  const seed = await seedFor(p.words.split(' '));
  return { pub: p.pub, sig: b64u(await signAsync(typeof message === 'string' ? enc.encode(message) : message, seed)) };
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
const HEX = /^#[0-9a-f]{6}$/i;
/** What walking together shows of you: only what you ticked. Short, plain values only. */
export function publicCard() {
  const p = profile();
  if (!p) return null;
  const c = character(), s = p.show, out = { id: p.id };
  if (s.name && txt(c.name, 38)) out.name = txt(c.name, 38);
  if (s.pronouns && p.pronouns) out.pronouns = p.pronouns;
  if (s.look && c.look && typeof c.look === 'object') {
    const look = {};
    for (const k of ['skin', 'hair', 'cloak', 'scarf', 'glow']) if (HEX.test(c.look[k] || '')) look[k] = c.look[k];
    if (/^[a-z]{2,12}$/.test(c.look.hairStyle || '')) look.hairStyle = c.look.hairStyle;
    out.look = look;
  }
  if (s.familiar) {
    const f = c.familiar && typeof c.familiar === 'object' ? c.familiar : {};
    const fam = { kind: /^[a-z-]{2,20}$/.test(f.kind || '') ? f.kind : '', name: txt(f.name, 38) || txt(c.guide, 38), color: HEX.test(f.color || '') ? f.color : '' };
    if (fam.kind || fam.name) out.familiar = fam;
  }
  const atlas = {};
  for (const k of ['sun', 'moon', 'rising', 'element', 'herb', 'tarot', 'chapter']) if (s[k] && txt(c[k], 65)) atlas[k] = txt(c[k], 65);
  if (s.gifts && Array.isArray(c.gifts)) atlas.gifts = c.gifts.filter((g) => typeof g === 'string').slice(0, 3).map((g) => txt(g, 24));
  if (Object.keys(atlas).length) out.atlas = atlas;
  return out;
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
  if (data[KEY]) out.push(['Garden key', 1]);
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
/** Puts a saved Garden into this browser. mode 'add' (default) or 'replace'. Returns { keys, added, joined, kept, id }. */
export async function importData({ data, id }, { mode = 'add' } = {}) {
  const here = collect(), report = { keys: Object.keys(data).length, added: [], joined: [], kept: [], id };
  const put = (k, v) => localStorage.setItem(k, v);
  try {
    if (mode === 'replace') {
      for (const k of Object.keys(here)) if (!(k in data) && k !== KEY && k !== 'garden-sound-v2') localStorage.removeItem(k);
      for (const [k, v] of Object.entries(data)) { put(k, v); report.added.push(k); }
    } else {
      for (const [k, v] of Object.entries(data)) {
        if (!(k in here)) { put(k, v); report.added.push(k); continue; }
        if (k === KEY) { report.kept.push(k); continue; } // this browser's key stays; open the file in "replace" to use the file's
        let a, b;
        try { a = JSON.parse(here[k]); b = JSON.parse(v); } catch { report.kept.push(k); continue; }
        const j = JSON.stringify(joinValues(a, b));
        if (j !== here[k]) { put(k, j); report.joined.push(k); } else report.kept.push(k);
      }
    }
  } catch { throw Object.assign(new Error('This browser ran out of room while opening your Garden. Some of it may be missing.'), { code: 'storage' }); }
  seedCache = null;
  tell('opened');
  try { dispatchEvent(new StorageEvent('storage', { key: null })); } catch {}
  return report;
}
/** Opens a .garden file (a File or Blob). */
export async function importFile(file, { mode = 'add', password } = {}) {
  const text = await file.text();
  return importData(await openText(text, { password }), { mode });
}

// ---- a readable copy ----------------------------------------------------------------------------------------------------------
const LABELS = {
  'garden-daily-tending-v1': 'Daily Tending', 'atlas-reflection-pool-v1': 'Reflections at the pool', 'garden-flower-keepsakes-v1': 'Pressed flowers',
  'garden-intention-plots-v1': 'Intentions', 'garden-personal-quests-v1': 'Personal quests', 'garden-star-observations-v1': 'Star notes',
  'garden-character-v1': 'My character', 'garden-invitations-v1': 'Invitations',
};
const SKIP = new Set([KEY, 'garden-sound-v2', 'garden-visited-places-v1', 'garden-welcome-v1', 'garden-3d-met-tree', 'garden-ambience', 'garden-last-saved-v1', 'garden-flower-draft-v1', 'garden-tending-view-v1']);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const nice = (k) => k.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/[-_]/g, ' ').replace(/^./, (c) => c.toUpperCase());
const isDate = (v) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}(T[\d:.]+Z?)?$/.test(v);
function showValue(v, depth = 0) {
  if (v === null || v === undefined || v === '' || (Array.isArray(v) && !v.length)) return '';
  if (typeof v === 'boolean') return v ? 'Yes' : '';
  if (typeof v === 'number') return esc(v);
  if (isDate(v)) { const d = new Date(v); return esc(isNaN(d) ? v : d.toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' })); }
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
<h1>My Garden</h1><p>Garden of Many Selves${p ? ' · ' + esc(p.id) : ''} · ${esc(when)}</p>${parts.join('') || '<p>Nothing is kept in this browser yet.</p>'}</body></html>`;
}
/** Opens the readable copy in a new tab (or downloads it if the tab is blocked). */
export function readableCopy() {
  const html = readableHTML(), url = URL.createObjectURL(new Blob([html], { type: 'text/html' }));
  const w = window.open(url, '_blank');
  if (!w) download(`my-garden-${today()}.html`, html, 'text/html');
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

// ---- the Save / Open panel, for any page ----------------------------------------------------------------------------------
const CSS = `
.gk-back{position:fixed;inset:0;z-index:9000;display:grid;place-items:center;padding:18px;background:rgba(4,10,8,.72);backdrop-filter:blur(6px);animation:gk-in .35s ease both}
.gk{position:relative;width:min(560px,100%);max-height:calc(100svh - 36px);overflow:auto;color:#f3ecdc;background:linear-gradient(170deg,#163126f2,#0b1a14f7);border:1px solid rgba(233,201,131,.5);border-radius:20px;padding:30px clamp(20px,5vw,38px) 26px;box-shadow:0 0 0 5px rgba(11,26,20,.9),0 0 0 6px rgba(233,201,131,.35),0 30px 80px #000c;font:18px/1.5 "EB Garamond",Georgia,serif}
.gk h2{font:600 24px/1.2 Cinzel,"Trajan Pro",Georgia,serif;letter-spacing:.06em;color:#fbe7b4;margin:0 0 6px;text-align:center}
.gk .gk-sub{text-align:center;color:#d9d2c0;margin:0 0 20px;font-style:italic}
.gk-tabs{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:0 0 18px}
.gk button,.gk .gk-file{font:600 13px/1 Cinzel,Georgia,serif;letter-spacing:.1em;text-transform:uppercase;color:#f3ecdc;background:rgba(255,255,255,.04);border:1px solid rgba(233,201,131,.45);border-radius:999px;padding:13px 18px;cursor:pointer;transition:background .2s,border-color .2s,transform .2s}
.gk button:hover,.gk .gk-file:hover{background:rgba(233,201,131,.12);border-color:#e9c983}
.gk button:focus-visible,.gk input:focus-visible,.gk .gk-file:focus-within{outline:2px solid #fbe7b4;outline-offset:3px}
.gk button[aria-pressed=true]{background:linear-gradient(180deg,#f3d58f,#c99a48);color:#1c1408;border-color:#fbe7b4}
.gk .gk-go{display:block;width:100%;margin-top:14px;background:linear-gradient(180deg,#f3d58f,#c99a48);color:#1c1408;border-color:#fbe7b4}
.gk .gk-go:disabled{opacity:.5;cursor:default}
.gk .gk-x{position:absolute;top:12px;right:12px;padding:8px 12px;font-size:11px}
.gk label{display:flex;gap:10px;align-items:center;margin:10px 0;cursor:pointer}
.gk input[type=password]{width:100%;box-sizing:border-box;font:18px "EB Garamond",Georgia,serif;color:#f3ecdc;background:rgba(0,0,0,.28);border:1px solid rgba(233,201,131,.38);border-radius:12px;padding:11px 14px;margin:6px 0}
.gk input[type=checkbox],.gk input[type=radio]{accent-color:#e9c983;width:18px;height:18px}
.gk ul{list-style:none;padding:0;margin:8px 0 6px;display:grid;grid-template-columns:1fr auto;gap:4px 14px;color:#d9d2c0}
.gk ul li{display:contents}.gk ul b{color:#fbe7b4;font-weight:600;text-align:right}
.gk .gk-note{font-size:15px;color:#c9c1ad;margin:10px 0 0}
.gk .gk-status{min-height:1.4em;margin:14px 0 0;text-align:center;color:#fbe7b4}
.gk .gk-file{display:block;text-align:center;position:relative;overflow:hidden}
.gk .gk-file input{position:absolute;inset:0;opacity:0;cursor:pointer}
.gk .gk-or{display:flex;justify-content:center;margin-top:16px}
.gk .gk-or button{background:none;border-color:transparent;text-decoration:underline;text-underline-offset:4px;text-transform:none;letter-spacing:.02em;font:italic 17px "EB Garamond",Georgia,serif}
@keyframes gk-in{from{opacity:0}}@media (prefers-reduced-motion:reduce){.gk-back{animation:none}}`;
let panel = null;
/** Opens the ready-made Save / Open panel. which: 'save' (default) or 'open'. */
export function openKeep(which = 'save') {
  if (panel) panel.remove();
  if (!document.getElementById('gk-style')) document.head.append(Object.assign(document.createElement('style'), { id: 'gk-style', textContent: CSS }));
  const last = document.activeElement;
  const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids.filter((k) => k != null)); return e; };
  const back = el('div', { className: 'gk-back' }), box = el('div', { className: 'gk', role: 'dialog' });
  box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-labelledby', 'gk-title');
  const status = el('p', { className: 'gk-status', role: 'status' });
  const close = () => { back.remove(); panel = null; removeEventListener('keydown', onKey); last?.focus?.({ preventScroll: true }); };
  const onKey = (e) => { if (e.key === 'Escape') close(); };
  addEventListener('keydown', onKey);
  back.onclick = (e) => { if (e.target === back) close(); };
  const saveTab = el('button', { type: 'button', textContent: 'Save my Garden' }), openTab = el('button', { type: 'button', textContent: 'Open a saved Garden' });
  const body = el('div');
  box.append(el('button', { type: 'button', className: 'gk-x', textContent: 'Close', onclick: close }),
    el('h2', { id: 'gk-title', textContent: 'Take your Garden with you' }),
    el('p', { className: 'gk-sub', textContent: 'Everything stays in your hands. Nothing is sent anywhere.' }),
    el('div', { className: 'gk-tabs' }, saveTab, openTab), body, status);
  function showSave() {
    saveTab.setAttribute('aria-pressed', 'true'); openTab.setAttribute('aria-pressed', 'false'); status.textContent = '';
    const list = el('ul');
    const rows = summary();
    for (const [label, n] of rows) list.append(el('li', {}, el('span', { textContent: label }), el('b', { textContent: n })));
    const lock = el('input', { type: 'checkbox' }), pw = el('input', { type: 'password', placeholder: 'A password for this file', autocomplete: 'new-password', hidden: true });
    const pw2 = el('input', { type: 'password', placeholder: 'The same password again', autocomplete: 'new-password', hidden: true });
    lock.onchange = () => { pw.hidden = pw2.hidden = !lock.checked; if (lock.checked) pw.focus(); };
    const go = el('button', { type: 'button', className: 'gk-go', textContent: 'Save my Garden to a file' });
    go.onclick = async () => {
      if (lock.checked && (!pw.value || pw.value !== pw2.value)) { status.textContent = pw.value ? 'The two passwords don’t match.' : 'Type a password, or untick the lock.'; return; }
      go.disabled = true; status.textContent = 'Gathering your Garden…';
      try { await exportAll({ password: lock.checked ? pw.value : '' }); status.textContent = lock.checked ? 'Saved and locked. Keep the password somewhere safe: nobody can open the file without it.' : 'Saved. Keep the file somewhere safe.'; }
      catch (e) { status.textContent = e.message || 'The file couldn’t be made.'; }
      go.disabled = false;
    };
    body.replaceChildren(rows.length ? list : el('p', { className: 'gk-note', textContent: 'Nothing is kept in this browser yet, but you can still save an empty Garden.' }),
      el('label', {}, lock, el('span', { textContent: 'Lock the file with a password' })), pw, pw2, go,
      el('p', { className: 'gk-note', textContent: 'The file holds your writing, so keep it as you would a diary. Open it in this panel on any computer or phone.' }),
      el('div', { className: 'gk-or' }, el('button', { type: 'button', textContent: 'Or read everything as a page you can print', onclick: readableCopy })));
  }
  function showOpen() {
    openTab.setAttribute('aria-pressed', 'true'); saveTab.setAttribute('aria-pressed', 'false'); status.textContent = '';
    let chosen = null, text = '';
    const file = el('input', { type: 'file', accept: '.garden,.json,application/json' }), name = el('span', { textContent: 'Choose a .garden file' });
    const pw = el('input', { type: 'password', placeholder: 'This file’s password', autocomplete: 'current-password', hidden: true });
    const add = el('input', { type: 'radio', name: 'gk-mode', checked: true }), rep = el('input', { type: 'radio', name: 'gk-mode' });
    const go = el('button', { type: 'button', className: 'gk-go', textContent: 'Open this Garden', disabled: true });
    file.onchange = async () => {
      chosen = file.files[0]; if (!chosen) return;
      name.textContent = chosen.name; text = await chosen.text(); go.disabled = false; status.textContent = '';
      try { await openText(text); pw.hidden = true; } catch (e) { pw.hidden = e.code !== 'locked'; status.textContent = e.code === 'locked' ? 'This file is locked. Type its password.' : e.message; go.disabled = e.code !== 'locked'; if (!pw.hidden) pw.focus(); }
    };
    go.onclick = async () => {
      go.disabled = true; status.textContent = 'Opening…';
      try {
        const got = await openText(text, { password: pw.value });
        if (rep.checked && !confirmReplace()) { go.disabled = false; status.textContent = ''; return; }
        const r = await importData(got, { mode: rep.checked ? 'replace' : 'add' });
        status.textContent = rep.checked ? `Done. This browser now holds the Garden from the file (${r.keys} saves).` : `Done. ${r.added.length} new saves added and ${r.joined.length} joined with what was here.`;
        setTimeout(() => { if (panel === back) location.reload(); }, 1600);
      } catch (e) { status.textContent = e.message; go.disabled = false; }
    };
    const confirmReplace = () => { const ok = rep.dataset.sure === '1'; if (!ok) { rep.dataset.sure = '1'; status.textContent = 'Replacing removes what this browser holds now. Press Open again to go ahead.'; } return ok; };
    body.replaceChildren(el('label', { className: 'gk-file' }, file, name), pw,
      el('label', {}, add, el('span', { textContent: 'Add it to what’s already here' })),
      el('label', {}, rep, el('span', { textContent: 'Replace what’s here with the file' })), go,
      el('p', { className: 'gk-note', textContent: 'Your file is read here in the browser. It isn’t uploaded.' }));
  }
  saveTab.onclick = showSave; openTab.onclick = showOpen;
  back.append(box); document.body.append(back); panel = back;
  (which === 'open' ? showOpen : showSave)();
  (which === 'open' ? openTab : saveTab).focus({ preventScroll: true });
  return close;
}

export const version = 1;
export { KEY, WORDS };
