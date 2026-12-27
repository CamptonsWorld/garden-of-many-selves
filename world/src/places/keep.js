// What people keep, in the site's own places in this browser and the site's own shapes, so a note kept in 3D is the
// same note on the painted pages. (rooms.js holds the Reflection Pool and Daily Tending, flowers.js the Herbarium,
// intention-model.js the Intention Plot.) Nothing is ever kept without the person pressing a button that says so.
const POOL = 'atlas-reflection-pool-v1', DAILY = 'garden-daily-tending-v1', FLOWERS = 'garden-flower-keepsakes-v1', PLOTS = 'garden-intention-plots-v1';
const LEGACY = { rest: 'moon-aster', tending: 'golden-primrose', reflection: 'wild-violet', insight: 'lantern-lily' };

function read(key, fallback) {
  try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; }
}
/** Adds a row to a saved list. A list that can't be read is left alone, never written over. */
function addTo(key, put) {
  try {
    const rows = JSON.parse(localStorage.getItem(key) || '[]');
    if (!Array.isArray(rows)) return false;
    put(rows);
    localStorage.setItem(key, JSON.stringify(rows));
    return true;
  } catch { return false; }
}
export const today = (d = new Date()) => [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-');

export const moments = () => { const m = read(POOL, []); return Array.isArray(m) ? m.filter((x) => x && x.title && x.date).sort((a, b) => String(b.date).localeCompare(String(a.date))) : []; };
/** Keeps a moment in the Reflection Pool. `title` is one of the pool's own kinds. */
export const keepMoment = (title, note = '') => addTo(POOL, (rows) => rows.push({ type: 'moment', id: String(Date.now()) + Math.random(), date: today(), title, note }));

export const flowers = () => {
  const rows = read(FLOWERS, []);
  return Array.isArray(rows) ? rows.filter((a) => a && typeof a.id === 'string' && Number.isFinite(Date.parse(a.date)) && (a.flower || LEGACY[a.type])).map((a) => ({ ...a, flower: a.flower || LEGACY[a.type] })) : [];
};
const uuid = () => crypto.randomUUID?.() ?? String(Date.now()) + Math.random().toString(16).slice(2);
export const keepFlower = (flower, kind, title = '', note = '') => addTo(FLOWERS, (rows) => rows.unshift({ id: uuid(), flower, type: kind, title: title.slice(0, 90), note: note.slice(0, 480), date: new Date().toISOString() }));
export const flowerName = (id) => globalThis.GardenFlowers?.byId?.[id]?.name ?? 'A flower';
export const flowerArt = (id) => globalThis.GardenBotany?.art?.(id) || globalThis.GardenFlowers?.svg?.(id) || '';

/** Draws one of the site's flower or plant drawings onto a painted page (a canvas texture), `size` pixels wide. */
export async function drawFlower(texture, art, x, y, size) {
  if (!art) return false;
  const svg = new DOMParser().parseFromString(art, 'text/html').querySelector('svg');
  if (!svg) return false;
  const [, , bw, bh] = (svg.getAttribute('viewBox') || '0 0 96 96').split(/[\s,]+/).map(Number), tall = (size * bh) / bw;
  svg.setAttribute('xmlns', 'http://www.w3.org/2000/svg'); svg.setAttribute('width', size); svg.setAttribute('height', tall);
  const img = new Image();
  img.src = `data:image/svg+xml,${encodeURIComponent(new XMLSerializer().serializeToString(svg))}`;
  try { await img.decode(); } catch { return false; }
  texture.image.getContext('2d').drawImage(img, x, y, size, tall);
  texture.needsUpdate = true;
  return true;
}

export const rituals = () => {
  const d = read(DAILY, {});
  return Object.entries(d?.entries ?? {}).map(([k, v]) => ({ date: k.split('|')[0], ritual: k.split('|')[1], ...v })).sort((a, b) => b.date.localeCompare(a.date));
};
/** Today's ritual as it was saved, or an empty one. */
export const ritual = (phase) => read(DAILY, {})?.entries?.[`${today()}|${phase}`] ?? {};
/** Saves today's ritual the way Daily Tending does. Anything in the entry that isn't in `fields` stays as it was. */
export function keepRitual(phase, fields) {
  try {
    const raw = localStorage.getItem(DAILY), state = raw ? JSON.parse(raw) : { entries: {}, preference: 'both' }, key = `${today()}|${phase}`;
    if (!state || typeof state !== 'object' || Array.isArray(state)) return false;
    if (!state.entries || typeof state.entries !== 'object') state.entries = {};
    state.entries[key] = { ...state.entries[key], ...fields, savedAt: new Date().toISOString() };
    localStorage.setItem(DAILY, JSON.stringify(state));
    try { dispatchEvent(new CustomEvent('garden-tending', { detail: { phase } })); } catch { /* fine */ }
    return true;
  } catch { return false; }
}
export const plots = () => {
  const s = read(PLOTS, {});
  return { beds: Array.isArray(s?.beds) ? s.beds.filter(Boolean) : [], basket: Array.isArray(s?.basket) ? s.basket : [] };
};
/** Personal quests and notes, as My Quests and Notes saved them (only read here). */
export const quests = () => { const l = read('garden-personal-quests-v1', []); return Array.isArray(l) ? l.filter((q) => q && typeof q.title === 'string' && q.title.trim()).sort((a, b) => String(b.updated || b.created).localeCompare(String(a.updated || a.created))) : []; };
/** The character page, as My Character saved it (only read here). */
export const character = () => { const c = read('garden-character-v1', {}); return c && typeof c === 'object' && !Array.isArray(c) ? c : {}; };
/** Marks a place as visited, the way the Living Map does, and lets the painted map know this is where you are. */
export function visited(id) {
  try {
    const l = JSON.parse(localStorage.getItem('garden-visited-places-v1') || '[]');
    if (id !== 'atlas' && id !== 'character' && Array.isArray(l) && !l.includes(id)) localStorage.setItem('garden-visited-places-v1', JSON.stringify([...l, id]));
    if (window.GardenTrail?.loop.includes(id)) sessionStorage.setItem('garden-map-here', id);
  } catch { /* a private window: nothing to remember */ }
}
