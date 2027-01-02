// Lull's tasks in the Garden's own journal (personal-quests.js keeps it, quests.html shows it): one notebook, in this browser only.
import { PLACES } from './places.js';
const KEY = 'garden-personal-quests-v1', idOf = (id) => `pq-lull-${id}-0000000000`.slice(0, 40);
const read = () => { const raw = localStorage.getItem(KEY); if (raw === null) return []; const v = JSON.parse(raw); if (!Array.isArray(v)) throw new Error('journal'); return v; };
const write = (v) => localStorage.setItem(KEY, JSON.stringify(v));
/** 'none', 'open' or 'done' for a place's task, or 'shut' when the notebook can't be read (then nothing is touched). */
export function state(id) { try { return read().find((r) => r?.id === idOf(id))?.status ?? 'none'; } catch { return 'shut'; } }
export function add(id) {
  const p = PLACES.find((x) => x.id === id), now = new Date().toISOString();
  try { const v = read(); if (v.some((r) => r?.id === idOf(id))) return 'there'; if (v.length >= 150) return 'full'; v.unshift({ id: idOf(id), title: p.task[0], kind: 'Quest', theme: p.task[1], note: `${p.task[2]}\n\nFrom ${p.name}, on Lull.`, status: 'open', source: null, created: now, updated: now, completed: '' }); write(v); return 'added'; } catch { return 'shut'; }
}
/** Finishes it, with a line of the person's own if they wrote one. */
export function finish(id, words = '') {
  const now = new Date().toISOString();
  try { const v = read(), r = v.find((x) => x?.id === idOf(id)); if (!r || r.status === 'done') return false; if (words) r.note = `${r.note}\n\n${words}`.slice(0, 2500); r.status = 'done'; r.updated = r.completed = now; write(v); window.GardenCoins?.sweep(); return true; } catch { return false; }
}
/** A few words kept as a note of their own. */
export function note(title, words) {
  const now = new Date().toISOString();
  try { const v = read(); if (v.length >= 150) return false; v.unshift({ id: `pq-${crypto.randomUUID()}`, title: title.slice(0, 100), kind: 'Note', theme: 'Reflection', note: words.slice(0, 2500), status: 'open', source: null, created: now, updated: now, completed: '' }); write(v); return true; } catch { return false; }
}
