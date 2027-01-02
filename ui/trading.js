// Trading, the part without a face: asks the table (server/src/trades.js) and keeps the ledger (ui/garden-coins.js) in step
// with its answers. Used by trade.js, and by ui/garden-coins.js to finish a trade whose page was closed too soon.
//
// The order is what makes it safe. Before a yes goes out, what it would give is set aside here. It is let go only when the
// table answers that there is no yes of ours on it, and written down only when the table answers that the trade was made.
// When no answer comes, everything stays set aside and the next page asks again.
import { base, post } from './friends.js';

const C = () => window.GardenCoins, G = () => window.GardenProfile, SITE = new URL('..', import.meta.url), OPEN = 'garden-trades-v1';
export const TABLE = /^[a-z0-9]{16,24}$/;
export const newId = () => [...crypto.getRandomValues(new Uint8Array(20))].map((b) => 'abcdefghjkmnpqrstuvwxyz23456789'[b % 31]).join('');
const load = (src) => new Promise((ok, no) => { const s = document.createElement('script'); s.src = new URL(src, SITE).href; s.onload = ok; s.onerror = no; document.head.append(s); });
const ready = async () => { if (!G()) await load('ui/garden-profile.js'); };
/** One thing at a time for a table, across every tab this browser has open. */
const alone = (id, run) => (navigator.locks ? navigator.locks.request(`garden-trade-${id}`, run) : run());

// ---- the tables this browser knows of: { id: { pub, name, at } } ---------------------------------------------------------
export function tables() { try { const v = JSON.parse(localStorage.getItem(OPEN)); return Object.fromEntries(Object.entries(v && typeof v === 'object' ? v : {}).filter(([k, x]) => TABLE.test(k) && x && typeof x === 'object')); } catch { return {}; } }
function know(id, x) { const v = tables(); if (x) v[id] = { ...v[id], ...x }; else delete v[id]; try { localStorage.setItem(OPEN, JSON.stringify(v)); } catch { /* the link still opens it */ } }

/** Asks a table for something. Throws { status, why, table } when it says no, and { status: 0 } when nothing came back. */
async function say(id, op, more = {}) {
  await ready();
  const stop = new Promise((_, no) => setTimeout(() => no(Object.assign(new Error('The line is quiet.'), { status: 0 })), 15000));
  try { return await Promise.race([post(`/trade/${id}`, { op, ...more }), stop]); }
  catch (e) { if (e.status === undefined || e.status >= 500) e.status = 0; throw e; }
}
/** Brings the ledger in step with what a table says. Answers 'done' the moment a trade is written down. */
async function step(t) {
  if (!t?.you) return '';
  const id = t.id, mine = t.you.offer, name = t.them?.card?.name || t.them?.card?.id || '';
  if (t.phase === 'done') {
    const fresh = !C().trades()[id];
    if (!C().settle(id, { gave: mine.things, took: t.them.offer.things, coins: t.them.offer.coins - mine.coins, who: name })) throw Object.assign(new Error('This browser has no room to write the trade down. Make a little room and open this page again: the trade is safe until then.'), { status: 1 });
    know(id, null);
    if (!t.you.got) say(id, 'got').catch(() => { /* the next look says it again */ });
    return fresh ? 'done' : 'before';
  }
  if (t.phase === 'off') { C().letGo(id); know(id, null); return 'off'; }
  know(id, { pub: t.them?.pub || t.with || '', ...(name ? { name } : {}), at: t.made });
  if (!t.you.yes) C().letGo(id);
  else if (!C().asides()[id] && !C().setAside(id, mine.things, mine.coins)) { await say(id, 'no'); t.you.yes = false; } // (a yes from another browser, for something this one hasn't got)
  return 'open';
}
const asked = (id, op, more) => alone(id, async () => {
  try { const t = await say(id, op, more); t.now0 = Date.now(); t.step = await step(t); return t; }
  catch (e) {
    if (e.status === 404) { C().letGo(id); know(id, null); }
    throw e;
  }
});
const card = () => G().publicCard();
export const lay = async (id, pub = '', name = '') => { await ready(); const t = await asked(id, 'open', { card: card(), with: pub }); if (pub) know(id, { pub, name }); return t; };
export const look = (id) => asked(id, 'look');
export const sit = async (id) => { await ready(); return asked(id, 'sit', { card: card() }); };
export const offer = (id, o) => asked(id, 'offer', o);
export const off = (id) => asked(id, 'off');
export const unsay = (id) => asked(id, 'no');
/** Yes to the table as it was shown. */
export const yes = (t) => alone(t.id, async () => {
  await ready();
  if (!C().setAside(t.id, t.you.offer.things, t.you.offer.coins)) throw Object.assign(new Error('Something you offered isn’t yours to give any more.'), { status: 400, why: 'mine' });
  for (let go = 0; ; go++) {
    try { const n = await say(t.id, 'yes', { rev: t.rev, card: card() }); n.step = await step(n); return n; }
    catch (e) {
      if (e.why === 'wait' && go < 3) { await new Promise((r) => setTimeout(r, 800)); continue; }
      if (e.status >= 400) { const n = await say(t.id, 'look').catch((x) => (x.status === 404 ? { gone: true } : null)); if (n?.gone) { C().letGo(t.id); know(t.id, null); } else if (n) await step(n); }   // (it said no, or the trade is already made)
      throw e;
    }
  }
});
/** Opens the line that says when to look again. Answers a way to close it. */
export function watch(t, again) {
  let ws = null, shut = false, timer = 0, ping = 0, tries = 0;
  const open = () => {
    if (shut || document.hidden) return;
    try { ws = new WebSocket(`${base().replace(/^http/, 'ws')}/trade/${t.id}/live?k=${t.k}`); } catch { return; }
    ws.onopen = () => { tries = 0; clearInterval(ping); ping = setInterval(() => ws?.readyState === 1 && ws.send('ping'), 25000); };
    ws.onmessage = (e) => { if (e.data !== 'pong') again(); };
    ws.onclose = () => { clearInterval(ping); if (!shut) { clearTimeout(timer); timer = setTimeout(() => { open(); again(); }, Math.min(20000, 1500 * 2 ** tries++)); } };
  };
  const seen = () => { if (document.hidden) { ws?.close(); } else if (!ws || ws.readyState > 1) { clearTimeout(timer); open(); again(); } };
  document.addEventListener('visibilitychange', seen); open();
  return () => { shut = true; clearTimeout(timer); clearInterval(ping); ws?.close(); document.removeEventListener('visibilitychange', seen); };
}
/** Finishes whatever was waiting for an answer when its page was closed. */
export async function catchUp() {
  for (const [id, x] of Object.entries(C()?.asides() ?? {})) {
    await look(id).catch((e) => { if (e.status === 403 && Date.now() - x.at > 30 * 864e5) C().letGo(id); });
  }
}
