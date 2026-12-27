// What the visitor has made on the site, counted: read from this browser each time and never sent anywhere. The den
// (made.js) grows it in 3D, and the painted den page (den.js, at the root) lists it. No 3D in here.
import { flowers, moments, plots, quests, rituals } from '../places/keep.js';

const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
export const starNotes = () => { const l = read('garden-star-observations-v1', []); return Array.isArray(l) ? l.filter((x) => x && typeof x.text === 'string') : []; };
export const beenTo = () => { const l = read('garden-visited-places-v1', []), names = new Map((window.gardenPlaces ?? []).map((p) => [p[0], p])); return Array.isArray(l) ? [...new Set(l)].filter((id) => names.has(id)).map((id) => ({ id, name: names.get(id)[1] })) : []; };
export const friends = () => Object.values(read('garden-friends-v1', {})?.friends ?? {}).filter((f) => f?.state === 'friend');
export const dreams = () => rituals().filter((r) => typeof r.dream === 'string' && r.dream.trim());
export const days = () => rituals().filter((r) => r.savedAt);
export const planted = () => { const p = plots(); return [...p.beds, ...p.basket.map((x) => ({ ...x, kept: true }))].filter((x) => x && x.type && x.name); };

const KINDS = {
  flowers: { name: 'Your flower bed', get: flowers, line: (n) => (n === 1 ? 'One flower you pressed' : `${n} flowers you pressed`), none: 'Press a flower and it takes root here.', more: ['Press a flower', '../explore.html#flowers'], at: [-4.3, 4.1, 0.35] },
  moments: { name: 'Your pool of moments', get: moments, line: (n) => (n === 1 ? 'One moment, a light on the water' : `${n} moments, each a light on the water`), none: 'Leave a moment in the pool and it floats here as a light.', more: ['Leave a moment', '../explore.html#pool'], at: [4.9, 4.6, 0] },
  dreams: { name: 'Your dream tree', get: dreams, line: (n) => (n === 1 ? 'One dream, hung in its branches' : `${n} dreams, hung in its branches`), none: 'Write down a dream at dawn and it hangs in this tree.', more: ['Write a dream', '../tending.html'], at: [-7.5, 3.4, 0.4] },
  days: { name: 'Your sun and moon stones', get: days, line: (n) => (n === 1 ? 'One day you tended' : `${n} dawns and dusks you tended`), none: 'Tend a dawn or a dusk and a stone is laid for it.', more: ['Tend today', '../tending.html'], at: [-1.9, 6.6, 0] },
  plots: { name: 'Your intentions, growing', get: planted, line: (n) => (n === 1 ? 'One intention in the soil' : `${n} intentions in the soil`), none: 'Plant an intention and it grows here as you tend it.', more: ['Plant an intention', '../intentions.html#plots'], at: [6.7, 2.1, -0.9] },
  quests: { name: 'Your quest board', get: quests, line: (n) => (n === 1 ? 'One quest or note' : `${n} quests and notes`), none: 'Write a quest of your own and it is pinned up here.', more: ['Write a quest', '../quests.html'], at: [-6.2, 0.9, 0.62] },
  stars: { name: 'Your own stars', get: starNotes, line: (n) => (n === 1 ? 'One note to the stars' : `${n} notes to the stars`), none: 'Write a note at the Observatory and a star comes out here.', more: ['Write to the stars', '../observatory.html'], at: [3.6, -0.9, 0] },
  places: { name: 'Your signpost', get: beenTo, line: (n) => (n === 1 ? 'One place you have found' : `${n} places you have found`), none: 'Each place you find in the Garden adds a board to this post.', more: ['See the map', '../map.html'], at: [-5.9, 6.8, 0.5] },
  friends: { name: 'Lanterns for your friends', get: friends, line: (n) => (n === 1 ? 'One lantern, for a friend' : `${n} lanterns, one for each friend`), none: 'A lantern is hung here for each garden friend.', more: ['Garden Chat', '../chat.html'], at: [7.4, -1.4, -1.0] },
};
export const madeThings = () => Object.entries(KINDS).map(([id, k]) => { const count = k.get().length; return { id, name: k.name, count, line: count ? k.line(count) : k.none, more: k.more, at: k.at }; });
export const madeName = (id) => KINDS[id]?.name ?? '';
/** A small word that changes whenever any of it does. */
export const madeStamp = () => Object.values(KINDS).map((k) => k.get().length).join() + JSON.stringify(plots().beds.map((x) => [x?.type, x?.stage]));
