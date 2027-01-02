// The den's own way of writing a part of the page: as places/visit.js does it, except that on a ship the words written for
// a den say ship (site.js's T). What a visitor has written is handed in with own(), and is left exactly as it is.
import { h as plain, link } from '../places/visit.js';
import { SHIP, T } from './site.js';

const SAID = ['aria-label', 'placeholder', 'title', 'alt'];
const say = (k) => (typeof k === 'string' ? T(k) : Array.isArray(k) ? k.map(say) : k);
const isPart = (o) => o && typeof o === 'object' && !Array.isArray(o) && !(o instanceof Node);
export const h = !SHIP ? plain : (what, ...kids) => plain(what, ...kids.map((k, i) => { if (i || !isPart(k)) return say(k); const o = { ...k }; for (const n of SAID) if (typeof o[n] === 'string') o[n] = T(o[n]); return o; }));
export const own = (text) => document.createTextNode(text);
export { link };
