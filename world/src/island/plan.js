// The island's plan: art/world-coastal-map.webp, traced. Every number pair here is a place on that painting, per cent
// across and per cent down, so the flat map, the 3D island and the pins in garden-data.js always agree. Nothing here
// draws: tools/island makes the ground from it (run it again after a change here), and the files beside it draw that.
//
// The world: metres, y up, north (the top of the painting) is -z. One per cent across is 2.64 m, one down is 2.08 m.
export const WIDE = 264, DEEP = 208;
/** A place on the painting, as metres in the world. */
export const at = (px, py) => [(px / 100 - 0.5) * WIDE, (py / 100 - 0.5) * DEEP];
/** And back: metres in the world, as a place on the painting. */
export const onMap = (x, z) => [(x / WIDE + 0.5) * 100, (z / DEEP + 0.5) * 100];

/** Where each place's middle stands (garden-data.js has the same pins), how high its ground is, and how far its own
 *  ground reaches before the island's takes over: [east-west, north-south, middle's shift north-south], metres. `turn`
 *  sets a place round on the map; `page` is the file in world/src/places that builds it, null for the two made here. */
export const PLACES = {
  self: { pin: [40.56, 38.87], y: 7.6, core: [13, 12, 0], page: null },
  grove: { pin: [16.28, 42.77], y: 5.4, core: [7.5, 9, 3] },
  pool: { pin: [24.67, 20.02], y: 6.2, core: [8.5, 9.5, 2] },
  intuition: { pin: [50.72, 12.89], y: 13.4, core: [7.5, 10, 4], page: 'observatory' },
  sun: { pin: [81.05, 15.14], y: 21.5, core: [6.4, 10, 4.5] },
  moon: { pin: [82.36, 43.36], y: 7.2, core: [8, 10, 1] },
  labyrinth: { pin: [63.15, 44.14], y: 7.6, core: [10.5, 16, -3] },
  oracle: { pin: [84.96, 62.6], y: 7.2, core: [6.5, 7.5, 1.5] },
  water: { pin: [63.02, 67.19], y: 6.2, core: [8.5, 10, 0.5] },
  crypt: { pin: [40.82, 65.23], y: 6.2, core: [8, 13, -1] },
  library: { pin: [20.05, 63.77], y: 5.6, core: [7.5, 13, 0] },
  atlas: { pin: [51.1, 53.1], y: 7.0, core: [9.5, 14, -4] },
  campfire: { pin: [91, 48], y: 7.4, core: [6.5, 6.5, 0], page: null },
  cove: { pin: [81, 78], y: 0.21, core: [7, 8, -2], turn: Math.PI },
};

// The shore, clockwise from the north-west: [across, down, how steeply the land climbs from the water]. About 0.15 is
// sand, 1 is rocks, 4 is the cliff under the Sun Terrace.
export const COAST = [
  [16.5, 5.5, 1.1], [18.5, 3.2, 1.1], [21.5, 2.6, 1.1], [24.5, 2.8, 1.4], [28, 1.6, 1.4], [32, 1.4, 1.4], [35.5, 3.2, 1.2], [38, 2.2, 1.1], [41, 1.6, 1.1], [43.5, 3.6, 1.2],
  [46, 1.8, 1.8], [50, 1, 2.2], [54, 1.2, 2.2], [58, 2.2, 1.7], [60.5, 4.2, 1.2], [62.5, 6.8, 1], [65, 8.6, 0.9], [67.2, 9, 0.9], [69, 7.4, 1.2], [71, 5.2, 1.7],
  [74, 3.6, 2.2], [77, 2, 3], [80.5, 1.4, 3.6], [84, 2.6, 3.6], [87.5, 4, 3.6], [91, 5.6, 3.6], [94, 7.2, 3.3], [96, 10, 3.3], [96.4, 13.5, 3.6], [95.6, 17.5, 4],
  [94.6, 21.5, 4.4], [93, 25.5, 4.4], [91, 29, 4.4], [88.6, 32, 4.2], [86.8, 34.6, 2.8], [85.9, 37.6, 1.7], [85.8, 40.4, 1.4], [87.4, 42.2, 1.3], [90, 42.4, 1.4], [93, 43, 1.5],
  [95.4, 45.4, 1.7], [96.6, 48.6, 1.7], [96, 51.6, 1.7], [94, 53.8, 1.6], [92.2, 56.2, 1.4], [92, 59, 1.4], [93.4, 62, 1.6], [94.6, 65.6, 1.8], [94.4, 69, 1.9], [93.6, 72.4, 1.8],
  [91.6, 75.4, 1.5], [89.2, 77.4, 1.2], [87.2, 78.9, 1], [86, 80.4, 0.9], [84.8, 81.2, 0.45], [83, 80.9, 0.2], [81, 80.7, 0.14], [79, 81.5, 0.13], [77.4, 83.5, 0.12], [75.6, 86.4, 0.13], [73.6, 88.6, 0.35],
  [72.2, 90.6, 0.9], [70.6, 92.4, 1.1], [68.6, 94.2, 1.2], [66.4, 94, 1.1], [64.6, 92.6, 0.5], [62.8, 93, 0.2], [60.6, 94.6, 0.17], [58.4, 95.2, 0.2], [56, 96.2, 0.6], [53.8, 97.4, 0.9],
  [51.6, 97.6, 0.55], [48, 97.2, 0.45], [45.4, 97.4, 0.8], [42.6, 97, 1.1], [40, 96.4, 1], [37.6, 95.4, 0.7], [35, 94.6, 0.17], [32, 94.2, 0.16], [29.6, 95.2, 0.5], [27.4, 95, 1],
  [25, 93.2, 1.1], [22.6, 91.6, 0.9], [19.6, 91.6, 0.9], [16.8, 92, 1.1], [13.8, 90.2, 1.2], [11.2, 87.4, 1.2], [8.6, 85.2, 1.1], [8.2, 83.2, 0.7], [9.6, 81.6, 0.2], [9.4, 79.4, 0.14],
  [7.6, 77.6, 0.16], [6.2, 76, 0.5], [4.8, 74.4, 1], [5.6, 72.4, 0.9], [4.4, 70.2, 1.1], [4.6, 67.4, 1.1], [6, 65, 1], [5.4, 62.8, 0.9], [6.6, 60.6, 0.35], [8.2, 58.6, 0.14],
  [7.8, 56.4, 0.13], [6.4, 54.6, 0.2], [5.4, 52.6, 0.6], [5.8, 50.2, 0.9], [4.6, 47.6, 1.1], [5.6, 44.8, 1], [4.8, 42, 1], [5.2, 39, 1], [4.6, 36.2, 1], [5.8, 33, 1],
  [5.4, 30.4, 1], [6.8, 27.6, 1], [7.8, 24.8, 1], [8.6, 22, 0.6], [9.6, 20, 0.18], [10.4, 17.8, 0.13], [9.8, 15.6, 0.15], [9, 13.8, 0.5], [10.6, 11.6, 1], [13.4, 9.8, 1.1], [14.6, 7.6, 1.1],
];

// Rocks standing in the sea: [across, down, size in metres]
export const SKERRIES = [
  [4, 13.4, 2], [5.6, 16, 2.4], [3.8, 20, 2.2], [6.6, 20.2, 1.8], [15, 3.4, 2.6], [36.4, 1, 1.8], [40.4, -0.6, 3.6], [62.4, 3.4, 4.4], [65.2, 6, 2], [98, 11.4, 2], [98.6, 14.4, 1.6], [97.6, 19, 2.6], [97, 23.6, 1.8],
  [94.6, 29.6, 2.8], [96.6, 30.6, 2], [92.8, 33.6, 2.6], [91.6, 37.8, 2.8], [94, 39, 1.6], [98.4, 46, 1.4], [97.4, 62.4, 2.6], [96, 64, 1.6], [96.8, 71, 1.8], [77.8, 89.8, 1.6], [80, 92, 1.5], [78, 94, 1.2],
  [67, 97.4, 1.6], [26.6, 97.6, 2], [13, 92.6, 1.8], [2.8, 55.6, 2.4], [2.6, 62.6, 2.2], [2.4, 71.4, 1.8], [4, 76.6, 2.4], [2.2, 45, 1.6], [2.6, 34, 2],
];

// The footpaths, traced over the painting's own bends and forks. `stairs` are laid with steps.
export const PATHS = {
  landing: [[48, 99], [48, 92.5], [47.8, 87], [49.5, 84.8], [53, 84.4], [56, 82.6], [57.4, 79.4]],
  south: [[57.4, 79.4], [60, 79.2], [65, 80.5], [70, 81], [74, 79.2], [77, 76], [79.6, 73], [80.6, 71]],
  spring: [[57.4, 79.4], [59.4, 77.6], [61.6, 75.6], [62.9, 73]],
  ring: [[57.4, 79.4], [54, 76.6], [51.6, 73], [51.2, 69], [52, 65], [50.6, 62], [48.6, 60.6]],
  heart: [[48.6, 60.6], [45.6, 59], [43.6, 56.2], [42.4, 53.2]],
  desk: [[48.6, 60.6], [50.2, 60], [51.2, 58.4], [51.3, 56.6]],
  hedge: [[50.6, 62], [53, 59.8], [55.6, 57], [58.6, 55.4], [61.4, 54.2], [62.9, 52.4]],
  east: [[61.4, 54.2], [64.4, 56.8], [67.4, 60], [71, 61.2], [74.4, 61]],
  nook: [[74.4, 61], [73.8, 64.6], [74.6, 68], [77, 70.4], [80.6, 71]],
  bower: [[80.6, 71], [83.4, 70.2], [85, 68.4]],
  bank: [[74.4, 61], [78, 58.4], [80.4, 55.2], [81.2, 52.2]],
  fire: [[81.2, 52.2], [83.4, 51.8], [86.4, 51.6], [89, 52], [90.9, 50.6], [91, 49.4]],
  moon: [[83.4, 51.8], [82.9, 50.4], [82.6, 48.6]],
  climb: [[81.2, 52.2], [77, 49.6], [73.2, 46.4], [70.8, 43], [70.8, 39.8], [72.8, 36.4], [75.6, 33.8], [77, 30.8], [76.7, 27.6]],
  terrace: [[76.7, 27.6], [78.2, 26.4], [80.2, 25.2], [81.4, 23.3]],
  north: [[76.7, 27.6], [73.6, 28], [69.6, 29.6], [66, 30.6], [63.2, 32], [61, 35], [57.6, 38], [53.8, 39.8]],
  stars: [[53.8, 39.8], [52.4, 37.6], [50, 35.4], [48.4, 33], [48.4, 30.4], [49.6, 28], [50.6, 25.6], [50.7, 20.6]],
  between: [[53.8, 39.8], [50.8, 41.4], [48.2, 44.6], [46.6, 48.6], [45.2, 51.6], [42.4, 53.2]],
  roots: [[42.4, 53.2], [41.6, 50.6], [40.9, 47.6], [40.6, 44.6], [40.56, 41.7]],
  west: [[42.4, 53.2], [39, 53.8], [35, 54.6], [31, 54.6], [28, 53], [25.8, 50.6], [24.4, 49]],
  bench: [[24.4, 49], [21, 50.2], [18, 50.4], [16.6, 48.8]],
  willow: [[24.4, 49], [25.6, 44.6], [27.2, 41], [27.4, 37.8], [25.8, 35], [24.6, 32], [24.9, 26.2]],
  sand: [[21, 50.2], [17.5, 52.8], [13.6, 55], [11.6, 57.6], [9.8, 58.8]],
  books: [[43.6, 56.2], [41.2, 57], [37.6, 57.6], [34.2, 59.6], [31.8, 63], [30.2, 67], [28.6, 70.4], [26, 73], [22.8, 74.4], [20.4, 73.2], [20.1, 71]],
  cellar: [[22.8, 74.4], [25.2, 77.6], [28.6, 79], [32, 79], [35.2, 77.6], [38.4, 76.2], [40.6, 74.6], [40.8, 72.4]],
  shore: [[80.6, 71], [81.3, 72.2], [81.1, 73.8], [81, 75.4]],
  tide: [[74, 79.2], [75.4, 81], [76.6, 82.8]],
};
export const STAIRS = ['climb', 'terrace', 'landing'];

/** Where each place's path comes in: the spot to land on, or to step out at, facing its pin. */
export const WAY_IN = Object.fromEntries(Object.entries({
  self: 'roots', grove: 'bench', pool: 'willow', intuition: 'stars', sun: 'terrace', moon: 'moon', labyrinth: 'hedge', oracle: 'bower', water: 'spring', crypt: 'cellar', library: 'books', atlas: 'desk', campfire: 'fire', cove: 'shore',
}).map(([id, path]) => [id, at(...PATHS[path].at(-1))]).concat([['den', at(35.5, 53.7)], ['fairy', at(31.2, 54.2)]]));

// The flying tour, once round the island in the Trail's order: [across, down, metres over the ground or the sea, the place it
// passes there, 'low' where it goes between the trees and not over them].
export const TOUR = [
  [47.95, 97, 5], [47.95, 91.5, 2.6, 'low'], [47.95, 86.5, 3, 'low'], [51.5, 79, 9], [51, 70, 15], [46.5, 60, 13], [42.6, 53.5, 8, 'self', 'low'], [36.4, 50, 7, 'low'], [31.2, 53.2, 9], [23.5, 53.5, 9],
  [16.6, 51.5, 8, 'grove'], [11.4, 43, 9], [14.4, 33, 11], [20.6, 26.6, 9], [25.2, 26.4, 7.5, 'pool'], [30.4, 20, 9], [36, 15.5, 13], [44, 19.4, 11], [50.6, 22, 9, 'intuition'], [57, 17.4, 12], [62.4, 8, 12], [70, 6, 12],
  [76, 11.5, 11], [80, 22.6, 8, 'sun'], [86.4, 24.6, 10], [92.4, 30.6, 13], [95.6, 38, 8], [91.6, 43.6, 6], [85.6, 48.8, 8, 'moon'], [84.4, 54, 9], [89.4, 54.4, 6.5, 'campfire'], [95.4, 50.6, 8], [93.4, 43.2, 10], [84, 39.4, 15],
  [74.4, 40.4, 15], [66, 50.6, 12, 'labyrinth'], [58.6, 52, 11], [54.6, 58.4, 9, 'atlas'], [58, 62.6, 11], [68, 62.4, 12], [77.4, 66.6, 9], [84.8, 69.6, 7, 'oracle'], [92.4, 69, 8], [95.4, 76, 5], [92.4, 83.4, 3.4, 'low'], [87.2, 85.4, 2.6, 'low'],
  [81.6, 83.6, 4.4, 'cove', 'low'], [76.4, 88.4, 5], [71.6, 90.8, 4, 'low'], [71, 84, 3.4, 'low'], [69.6, 78, 3.6, 'low'], [66.4, 73.6, 6.5, 'water'], [59.4, 74.6, 10], [51.6, 77.2, 11], [43.2, 76.4, 8.5, 'crypt'], [35, 75.6, 10], [27, 77.6, 9],
  [20.2, 74.8, 8, 'library'], [12.4, 70.6, 10], [12, 61.4, 11], [21.6, 57.4, 14], [32.6, 58.6, 20], [44.6, 56, 26], [51, 44, 27], [45, 33, 27], [34.6, 32.4, 24], [30.6, 42, 17], [36.4, 52, 10], [40.7, 53.4, 7],
];

// The two streams, each ending in a fall to the sea: from the Healing Waters south, under the little bridge, and off the
// Sun Terrace's cliff into the bay beside the Moon Garden. [across, down, height of the water]
export const CREEK = [[66.2, 71.8, 5.6], [67.2, 74, 5.3], [68.8, 76.6, 4.8], [70.1, 79, 4.4], [70.9, 82, 4.0], [71.2, 85, 3.6], [71.3, 87.4, 3.3], [71.5, 90.6, 3.1]];
export const SPRING = [[84.4, 21.4, 19.2], [85.4, 24, 18.6], [86.6, 26.6, 18.1], [87.8, 29, 17.7], [89.4, 31.4, 17.4]];
/** Halfway down that cliff the spring falls into a basin, and from there to the sea: metres [x, z, height, how wide]. */
export const LEDGE = [102.6, -40.4, 8.9, 2.5];

// High and low ground between the places: [across, down, height, how strongly it pulls]
export const HILLS = [
  [10, 30, 6, 1], [9, 45, 4.4, 0.8], [33, 8, 9.5, 1.2], [40, 14, 11, 1], [20, 9, 8, 1], [57, 8, 12.5, 1], [66, 17, 11.5, 1.2], [72, 14, 15, 1.4], [74, 21, 16, 1.2], [60, 26, 9.5, 1], [34, 28, 7.6, 1], [44, 26, 9.4, 1],
  [30, 45, 6, 1], [66, 33, 8.8, 1], [76, 38, 9.4, 0.8], [30, 86, 5.6, 1], [15, 82, 5.4, 1], [40, 86, 5.4, 1], [62, 87, 5.2, 1], [48, 76, 5.2, 1], [30, 69, 5.4, 1], [70, 69, 6, 1], [73, 53, 6.6, 1], [88, 8, 20, 1.6], [90, 17, 20.5, 1.8], [87, 24, 19, 1.6],
  [76, 8, 17.5, 1.2], [10, 68, 5.6, 1], [48, 90, 3.4, 1.2], [93, 48.5, 7.4, 1], [90, 66, 7, 1], [87, 74, 5, 1], [33, 38, 6.8, 0.8],
];

// What the island has of its own between the places, and how much room to leave round each, metres.
export const OWN = {
  arch: { pin: [47.95, 88.6], clear: 5 },
  den: { pin: [35.6, 51.1], clear: 3.2 },
  fairy: { pin: [31.3, 50.9], clear: 2.6 },
};
/** Where any of them stands, in metres. */
export const pinOf = (id) => at(...(PLACES[id] ?? OWN[id]).pin);
/** The lamps of the pieces made in the page: metres in the world; colour as light; how strong and how far. The ground
 *  is painted with their light too (tools/island). `cord`: hangs on one this long. */
const from = (id, y, list) => { const [x, z] = at(...(PLACES[id] ?? OWN[id]).pin); return list.map(({ at: [a, b, c], ...o }) => ({ of: id, ...o, at: [x + a, y + b, z + c] })); }, FLAME = [1, 0.5, 0.17];
export const LIGHTS = [
  ...from('self', PLACES.self.y, [
    { at: [0, 2.5, 2.5], color: [1, 0.6, 0.26], power: 11, reach: 8 }, { at: [0, 1.9, 4.5], color: [1, 0.6, 0.26], power: 4, reach: 9 },
    { at: [-6.1, 3.3, 5.2], color: FLAME, power: 6, reach: 8, cord: 7.4 }, { at: [5.4, 4.3, 6.4], color: FLAME, power: 6, reach: 8, cord: 6.6 }, { at: [8.8, 3.1, 0.6], color: FLAME, power: 6, reach: 8, cord: 8 },
    { at: [-9.2, 4.6, -1.2], color: FLAME, power: 6, reach: 8, cord: 6.6 }, { at: [3.4, 5.6, 9.4], color: FLAME, power: 6, reach: 8, cord: 5.6 }, { at: [-3.2, 6.2, 8.4], color: FLAME, power: 6, reach: 8, cord: 5.2 }, { at: [-5.4, 3.4, -7.4], color: FLAME, power: 6, reach: 8, cord: 8 }, { at: [6.2, 3.8, -6.6], color: FLAME, power: 6, reach: 8, cord: 8 },
  ]),
  ...from('campfire', PLACES.campfire.y, [{ at: [0, 0.75, 0], color: [1, 0.42, 0.12], power: 8.5, reach: 9.5 }]),
  ...from('arch', 3.4, [{ at: [-2.75, 2.5, 0.75], color: FLAME, power: 3.2, reach: 7 }, { at: [2.75, 2.5, 0.75], color: FLAME, power: 3.2, reach: 7 }]),
];
