// The visitor's own ship, read lightly: for the places that only show it (Lull, the crossing), without the den's whole
// catalogue coming along. state.js keeps and checks the rest.
import { PATTERNS } from '../den/build.js';
import { cleanHull, HULL } from './hulls.js';

export const SHIP_KEY = 'garden-ship-v1';
export const WIDTHS = { cosy: 1, roomy: 1.25, grand: 1.5 };
const colour = (v) => (/^#[0-9a-f]{6}$/i.test(v ?? '') ? v : '');
/** { id, wing, drive, prow, deck, rooms, size, a to f, floor, paper, ink }: the one they have made, or the first ship. */
export function ownShip() {
  let h = {}; try { h = JSON.parse(localStorage.getItem(SHIP_KEY))?.home ?? {}; } catch { /* the first ship, then */ }
  const k = cleanHull(h), word = (v, d = '') => (/^[a-z]{2,12}$/.test(v ?? '') ? v : d);
  return { ...k, size: Object.hasOwn(WIDTHS, h.size) ? h.size : 'cosy', floor: word(h.floor, HULL[k.id].floor), paper: PATTERNS.some(([p]) => p === h.paper) ? h.paper : '', ...Object.fromEntries(['a', 'b', 'c', 'd', 'e', 'f', 'ink'].map((n) => [n, colour(h[n])])) };
}
