// Everyone's own copy of a party (gather.js): what was said, the notes, and a short summary, kept in this browser only until
// they delete it. It is saved as the party goes, so a line that drops or a closed page loses nothing that was heard.
//
//   openCopy({ code, key, title })   begin a copy, or carry on with the one from before the line dropped
//   copy.add(line), copy.drop(id, pub), copy.set({ notes, title }), copy.close()
//   copies(), dropCopy(id), summary(copy) -> { about, decisions, todos, points, how }, asText(copy, sum)
const KEY = 'garden-party-copies-v1', MOST = 12, AGAIN = 15 * 60e3;
const read = () => { try { const l = JSON.parse(localStorage.getItem(KEY)); return Array.isArray(l) ? l.filter((c) => c && c.id && Array.isArray(c.lines)) : []; } catch { return []; } };
/** Saves the copies, letting the oldest go when the browser has no more room. Says whether the newest was kept. */
function write(list) {
  for (let l = list.slice(0, MOST); l.length; l = l.slice(0, -1)) { try { localStorage.setItem(KEY, JSON.stringify(l)); return true; } catch {} }
  try { if (!list.length) localStorage.removeItem(KEY); } catch {}
  return !list.length;
}
export const copies = () => read().filter((c) => !empty(c));
export const dropCopy = (id) => write(read().filter((c) => c.id !== id));
export const empty = (c) => !c.lines.length && !c.notes?.length;
/** The key of a party left a moment ago, to come back in with. */
export const keyFor = (code) => read().find((c) => c.code === code && c.key && Date.now() - c.seen < AGAIN)?.key;

export function openCopy({ code, key, title }) {
  const now = Date.now(), was = read().find((c) => c.code === code && (c.key === key || !c.over) && now - c.seen < AGAIN);
  const data = was || { id: now.toString(36) + Math.random().toString(36).slice(2, 6), code, title, at: now, seen: now, lines: [], notes: [], who: {} };
  const gap = was ? now - was.seen : 0;
  data.key = key; delete data.over;
  let timer = 0, kept = true;
  const save = () => { clearTimeout(timer); timer = 0; if (!empty(data)) kept = write([data, ...read().filter((c) => c.id !== data.id)]); };
  const soon = () => { timer ||= setTimeout(save, 1500); };
  const here = () => { data.seen = Date.now(); };
  const hide = () => { if (data.on) here(); save(); };
  addEventListener('pagehide', hide);
  data.on = true;
  return {
    data, gap,
    get kept() { return kept; },
    here,
    /** line: { id, pub, by, text, at, how: 'said' | 'wrote' }. */
    add(line) {
      if (data.lines.some((l) => l.id === line.id)) return false;
      data.lines.push(line); data.lines.sort((a, b) => a.at - b.at); here(); soon(); return true;
    },
    drop(id, pub) { const n = data.lines.length; data.lines = data.lines.filter((l) => l.id !== id || l.pub !== pub); if (n !== data.lines.length) soon(); },
    set(x) { Object.assign(data, x); soon(); },
    met(pub, name) { if (data.who[pub] !== name) { data.who[pub] = name; soon(); } },
    /** over: it can't be gone back to. */
    close(over) { here(); data.on = false; if (over) { data.over = true; delete data.key; } removeEventListener('pagehide', hide); save(); return data; },
  };
}

// ---- the summary ------------------------------------------------------------------------------------------------------------------
// Made in this browser. Where the browser has its own summarizer ready, that writes the main points; everywhere else they are
// lines people really said, picked for how much of the talk they carry. Nothing is ever made up for them.
const SMALL = new Set("a about after again all also am an and any are aren't as at back be because been before being but by can can't come could did didn't do does doesn't doing don't down for from get go going gonna good got had has have haven't having he her here hers him his how i i'd i'll i'm i've if in into is isn't it it's its just know like look lot make maybe me mean more much my no not now of off oh ok okay on one only or other our out over people really right said same say see she should so some something sort still such take than thank thanks that that's the their them then there there's these they they're thing things think this those though to too um uh up us very want was wasn't way we we'll we're we've well were what what's when where which while who why will with would yeah yes yet you you're you've your".split(' '));
const KEEN = /\b(let[’']?s|we (should|could|need|will|agreed|decided)|i[’']?ll|i (will|can bring|promise)|decide|agree|idea|important|next (time|week|month|step)|tomorrow|tonight|on (mon|tues|wednes|thurs|fri|satur|sun)day)\b/i;
const wordsOf = (t) => (t.toLowerCase().replace(/’/g, "'").match(/[\p{L}\p{N}']+/gu) || []).filter((w) => w.length > 2 && !SMALL.has(w)).map((w) => w.replace(/'s$/, '').replace(/(ing|ed|es|s)$/, (e, _, i) => (i > 3 ? '' : e)));
export function points(lines, most) {
  const all = [];
  for (const l of lines) for (const s of l.text.split(/(?<=[.!?…])\s+/)) { const n = s.split(/\s+/).length, w = [...new Set(wordsOf(s))]; if (n >= 5 && w.length > 1) all.push({ by: l.by, at: l.at, text: s.length > 240 ? s.slice(0, 238).replace(/\s\S*$/, '') + '…' : s, w, n }); }
  const often = new Map(); for (const s of all) for (const w of s.w) often.set(w, (often.get(w) || 0) + 1);
  for (const s of all) s.score = (s.w.reduce((t, w) => t + Math.log(1 + often.get(w)), 0) / Math.sqrt(s.w.length + 3)) * (KEEN.test(s.text) ? 1.6 : 1) * (/\?$/.test(s.text) ? 0.8 : 1) * (/^(or|and|but|so|then|because)\b/i.test(s.text) ? 0.5 : 1);
  const out = [];
  for (const s of [...all].sort((a, b) => b.score - a.score)) { if (out.length >= most) break; if (!out.some((o) => o.w.filter((w) => s.w.includes(w)).length > 0.5 * Math.min(o.w.length, s.w.length))) out.push(s); }
  return out.sort((a, b) => a.at - b.at).map(({ by, text }) => ({ by, text }));
}
const span = (ms) => { const m = Math.max(1, Math.round(ms / 60e3)); return m < 60 ? `${m} minute${m === 1 ? '' : 's'}` : `${Math.floor(m / 60)} h ${m % 60} min`; };
export function summary(c) {
  const last = Math.max(c.at, c.seen || 0), names = Object.values(c.who || {}), minutes = (last - c.at) / 60e3;
  return {
    about: `${new Date(c.at).toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric' })}, ${new Date(c.at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })} · ${span(last - c.at)}${names.length ? ' · ' + names.join(', ') : ''}`,
    decisions: c.notes.filter((n) => n.kind === 'choice').map((n) => n.text),
    todos: c.notes.filter((n) => n.kind === 'todo').map((n) => ({ text: n.text, done: !!n.done })),
    notes: c.notes.filter((n) => n.kind === 'note').map((n) => ({ text: n.text, by: n.by })),
    points: points(c.lines, Math.min(9, 3 + Math.floor(minutes / 6))), how: 'words',
  };
}
/** The main points, written by the browser's own summarizer, when it has one ready (it runs on this device). Or null. */
export async function browserPoints(c) {
  try {
    if (!('Summarizer' in self) || (await self.Summarizer.availability({ type: 'key-points', format: 'plain-text', length: 'medium', expectedInputLanguages: ['en'], outputLanguage: 'en' })) !== 'available') return null;
    const talk = c.lines.map((l) => `${l.by}: ${l.text}`).join('\n');
    if (talk.length < 600) return null;
    const s = await self.Summarizer.create({ type: 'key-points', format: 'plain-text', length: 'medium', expectedInputLanguages: ['en'], outputLanguage: 'en', sharedContext: 'A talk between friends round a campfire. Each line starts with who said it.' });
    const out = [];
    for (let i = 0; i < talk.length && i < 60000; ) { const end = talk.length - i <= 7000 ? talk.length : talk.lastIndexOf('\n', i + 7000) > i ? talk.lastIndexOf('\n', i + 7000) : i + 7000; out.push(...(await s.summarize(talk.slice(i, end))).split('\n').map((x) => x.replace(/^[\s*•-]+/, '').trim()).filter(Boolean)); i = end; }
    s.destroy?.();
    return out.length ? out.map((text) => ({ text })) : null;
  } catch (e) { console.warn('[copy]', e?.message || e); return null; }
}
export const HOW = { words: 'The main points are lines people said, picked by how much they were talked about.', browser: 'The main points were written by the AI built into this browser, on this device. It can get things wrong.' };
export function asText(c, sum) {
  const part = (head, rows) => (rows.length ? [head, ...rows, ''] : []), when = (t) => new Date(t).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  return [c.title, sum.about, '', 'SUMMARY', '', ...part('Decisions', sum.decisions.map((t) => `• ${t}`)), ...part('To do', sum.todos.map((t) => `${t.done ? '☑' : '☐'} ${t.text}`)),
    ...part('Main points', sum.points.map((p) => `• ${p.by ? p.by + ': ' : ''}${p.text}`)), ...part('Notes', sum.notes.map((n) => `• ${n.text} (${n.by})`)), ...(sum.points.length ? [HOW[sum.how], ''] : []),
    'WHAT WAS SAID', '', ...(c.lines.length ? c.lines.map((l) => `${when(l.at)}  ${l.by}${l.how === 'wrote' ? ' (wrote)' : ''}: ${l.text}`) : ['Nothing was written down.']), '',
    'Written down by each speaker’s own browser, which can mishear. Words of anyone who said no aren’t here.', ''].join('\n');
}
