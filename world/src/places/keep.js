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

export const rituals = () => {
  const d = read(DAILY, {});
  return Object.entries(d?.entries ?? {}).map(([k, v]) => ({ date: k.split('|')[0], ritual: k.split('|')[1], ...v })).sort((a, b) => b.date.localeCompare(a.date));
};
export const plots = () => {
  const s = read(PLOTS, {});
  return { beds: Array.isArray(s?.beds) ? s.beds.filter(Boolean) : [], basket: Array.isArray(s?.basket) ? s.basket : [] };
};
/** Marks a place as visited, the way the Living Map does. */
export function visited(id) {
  try {
    const l = JSON.parse(localStorage.getItem('garden-visited-places-v1') || '[]');
    if (id !== 'atlas' && Array.isArray(l) && !l.includes(id)) localStorage.setItem('garden-visited-places-v1', JSON.stringify([...l, id]));
  } catch { /* a private window: nothing to remember */ }
}
