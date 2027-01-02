// The homes and the places to stand them: the den's (homes.js, land.js), or on a ship the hulls and what is outside its
// windows (../ship/hulls.js, ../ship/space.js). Each side only fetches its own. Everything else in the den's engine asks here.
import { SHIP } from './site.js';
import { FLOORS } from './homes.js';

export { FLOORS };
const M = SHIP ? await Promise.all([import('../ship/hulls.js'), import('../ship/space.js')]) : await Promise.all([import('./homes.js'), import('./land.js')]);
const [home, land] = M;
/** How much bigger each size is than the home was drawn. */
export const SIZES = SHIP ? [['cosy', 'Cosy', 0, 1], ['roomy', 'Roomy', 60, 1.25], ['grand', 'Grand', 120, 1.5]] : home.SIZES;
export const wideOf = (id) => (SIZES.find(([x]) => x === id) ?? SIZES[0])[3], highOf = (id) => 1 + (wideOf(id) - 1) * (SHIP ? 0.5 : 0.6);
export const HIGH = home.HIGH, HOMES = SHIP ? home.HULLS : home.HOMES, HOME = SHIP ? home.HULL : home.HOME, FIRST = SHIP ? 'dandelion' : 'root';
export const makeHome = SHIP ? home.makeHull : home.makeHome;
/** What only a ship has: [id, name, coins]. */
export const WINGS = home.WINGS ?? [], DRIVES = home.DRIVES ?? [], PROWS = home.PROWS ?? [], DECKS = home.DECKS ?? [], ROOMS = home.ROOMS ?? [], cleanHull = home.cleanHull ?? (() => ({}));
export const makeLand = SHIP ? land.makeSpace : land.makeLand;
export const LANDS = SHIP ? land.VIEWS : land.LANDS, HOURS = SHIP ? land.LIGHTS : land.HOURS, WEATHERS = SHIP ? land.DRIFTS : land.WEATHERS;
export const SEASONS = SHIP ? [['', '']] : land.SEASONS, PLOTS = SHIP ? [['', '', 0, 24]] : land.PLOTS;
