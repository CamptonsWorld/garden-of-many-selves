// Out of a place and back onto the island: every place stands on it (world/index.html), and its way in is also its way
// out. She walks back to where she came in, and steps through a picture of what waits there.
import { stepThrough } from './step.js';

const NAMES = { character: 'self' }, spot = (id) => NAMES[id] ?? id;   // (a page may have another name than its spot on the island)
/** Where a place's path comes out on the island. */
export const outside = (id) => (id === 'heart' ? './index.html?out&via=heart' : `./index.html?at=${spot(id)}&out&via=${spot(id)}`);
/** Steps out, through the same picture the island's page opens with (arrive.js). */
export const stepOut = (id) => stepThrough(outside(id), [...(id === 'heart' ? [] : [`./places/vistas/isle/${spot(id)}.webp`]), './places/vistas/garden.webp']);
/** The way out as something to walk up to. It keeps quiet until she has gone in a little (`later`, in metres). */
export const wayOut = (id, { from: [x, z], face: [a, b] = [0, 0] }, y = 0) => ({ id: 'out', label: 'The path out', hint: 'Back to the island', at: [x, y + 1.2, z], foot: [x, z], size: [0.6, 1.6, 0.3], near: 1.5, later: Math.min(3.2, Math.hypot(x - a, z - b) * 0.55), aura: 1.3, color: '#ffe0a8', href: outside(id), enter: () => stepOut(id) });
