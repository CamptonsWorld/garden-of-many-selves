// The den's engine serves two places: the visitor's den (world/den.html) and their ship (world/ship.html). The page says
// which with <html data-site="ship">. Everything that places, paints, buys, saves and walks is the same for both; this file
// is the one switch for what differs, so that the den never has to know how a ship works.
export const SHIP = globalThis.document?.documentElement?.dataset.site === 'ship';
/** What things bought for this place are called in the ledger: den-home-root, ship-home-dandelion. A piece is den-<id> in both, and owned once. */
export const LEDGER = SHIP ? 'ship' : 'den';
/** Words written for the den, as the ship says them. */
export const T = (text) => (SHIP ? text.replace(/\b([Dd])en(s?)\b/g, (_, d, s) => `${d === 'D' ? 'Ship' : 'ship'}${s}`) : text);
/** One wording for the den and another for the ship. */
export const either = (den, ship) => (SHIP ? ship : den);
