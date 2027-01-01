// The Night of Lanterns: what the painted page (lanterns.html) and the 3D Garden (world/src/island/lanterns.js) share.
// When the nights are (lantern-nights.json), the one sky on the room server (server/src/lanterns.js), letting a lantern go,
// and what this browser remembers of yours. Only a lantern's colour is ever sent; what you write on it stays here.
import { ROOMS } from '../world/src/together/config.js';
import { roomsAddress } from '../world/src/together/net.js';

export const REHEARSAL = 'rehearsal';
/** The six lights, in the order the server counts them. */
export const LIGHTS = [['#ffc56b', 'Gold'], ['#ff8f4d', 'Ember'], ['#ff9db6', 'Rose'], ['#b7a2ff', 'Iris'], ['#8fc4ff', 'Sky'], ['#a9dba0', 'Moss']];
const KEY = 'garden-lanterns-v1', EVERY = 15e3, SLOW = 60e3;
const http = () => roomsAddress(ROOMS).replace(/^ws/, 'http');
const wait = (s) => (AbortSignal.timeout ? AbortSignal.timeout(s * 1000) : undefined);

/** The night that is on or comes next, or the last one there was: { id, opens, gather, closes } in milliseconds. */
export async function theNight(now = Date.now()) {
  const res = await fetch(new URL('../lantern-nights.json', import.meta.url), { cache: 'no-cache' });
  const all = (await res.json()).nights.map((n) => ({ id: n.id, opens: Date.parse(n.opens), gather: Date.parse(n.gather), closes: Date.parse(n.closes) }));
  return all.find((n) => n.closes > now) ?? all.at(-1) ?? null;
}
export const phase = (night, now = Date.now()) => (!night ? 'none' : now < night.opens ? 'before' : now < night.closes ? 'open' : 'over');

/**
 * Keeps looking at a night's sky while the page is in view.
 * onSky({ count, fresh: [{ n, at, c }], first }): what is new since the last look, oldest first, `at` on this device's clock.
 * onTrouble(true | false): whether the sky can be reached.
 */
export function watch(id, { onSky, onTrouble = () => {} }) {
  let since = 0, timer = 0, misses = 0, stopped = false, asking = false, first = true;
  async function look() {
    clearTimeout(timer);
    if (stopped || asking || document.hidden) return;
    asking = true;
    try {
      const res = await fetch(`${http()}/lanterns?night=${id}&since=${since}`, { signal: wait(12) });
      if (!res.ok) throw new Error(String(res.status));
      const sky = await res.json(), off = Date.now() - sky.now;
      if (stopped) return;
      const fresh = sky.up.map(([n, at, c]) => ({ n, at: at + off, c }));
      if (fresh.length) since = fresh.at(-1).n;
      if (misses) onTrouble(false);
      misses = 0; onSky({ count: sky.count, fresh, first }); first = false;
    } catch { if (!stopped && ++misses === 2) onTrouble(true); } finally { asking = false; if (!stopped) timer = setTimeout(look, misses ? Math.min(SLOW, EVERY * 2 ** (misses - 1)) : EVERY * (0.85 + Math.random() * 0.3)); }
  }
  const seen = () => { if (!document.hidden) look(); };
  document.addEventListener('visibilitychange', seen);
  look();
  return { look, every: EVERY, stop() { stopped = true; clearTimeout(timer); document.removeEventListener('visibilitychange', seen); } };
}

/** Lets a lantern go: { ok, n, at }, or { error: 'already' | 'wait' | 'many' | 'early' | 'over' | 'away' }. Needs a Garden name. */
export async function letGo(id, c) {
  try {
    const t = Date.now(), body = JSON.stringify({ night: id, c }), { pub, sig } = await window.GardenProfile.sign(`garden-door/v1|/lanterns|${t}|${body}`);
    const res = await fetch(`${http()}/lanterns`, { method: 'POST', headers: { 'content-type': 'text/plain' }, body: JSON.stringify({ pub, t, sig, data: body }), signal: wait(15) });
    const said = await res.json();
    return said.ok || ['already', 'wait', 'many', 'early', 'over'].includes(said.error) ? said : { error: 'away' };
  } catch { return { error: 'away' }; }
}

/** Yours, by night: { n, c, at, words }. It goes along in your saved Garden file, like everything else you keep. */
const all = () => { try { const v = JSON.parse(localStorage.getItem(KEY)); return v && typeof v === 'object' && !Array.isArray(v) ? v : {}; } catch { return {}; } };
export const mine = (id) => all()[id] ?? null;
export const everyMine = () => Object.entries(all()).sort(([a], [b]) => (a < b ? 1 : -1));
export function keep(id, lantern) { if (id === REHEARSAL) return; const v = all(); if (lantern) v[id] = lantern; else delete v[id]; try { localStorage.setItem(KEY, JSON.stringify(v)); } catch {} }

/** The same small numbers for the same lantern in everyone's sky. */
export function dice(n) { let a = (n * 2654435761) >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), a | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
/** What to say when a lantern stays down. */
export const WHY = {
  already: 'You’ve let a lantern go tonight already. It’s one each, and yours is up there.',
  wait: 'Your last one is still on its way up. You can light another in a minute.',
  many: 'So many lanterns went up from your connection that the shared sky is resting it. Yours rises here, just for you.',
  early: 'The sky isn’t open yet. Your lantern will keep.', over: 'This night has closed. Your lantern will keep for the next one.',
  away: 'The sky can’t be reached just now. Your lantern is still in your hands, so try again in a moment.',
};
