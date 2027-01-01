// What the den's first pieces can do beside the newer ones: meet end to end, be drawn in a row or scattered with a finger,
// and belong to a look. (Kept apart so that the pieces themselves, and their order, never change.)
import { BY_ID, extend, PIECES } from './catalog.js';

// ---- where they meet, and how long one of them is when drawn in a row
const along = (id, x) => extend(id, { ends: [[-x / 2, 0], [x / 2, 0]], run: ['x', x] }), down = (id, z) => extend(id, { ends: [[0, -z / 2], [0, z / 2]], run: ['z', z] });
for (const [id, l] of Object.entries({ hedge: 2.3, 'flower-hedge': 2.3, 'low-wall': 2.05, 'picket-fence': 1.75, 'woven-fence': 1.7, bunting: 2.6, 'string-lights': 2.8 })) along(id, l);
for (const [id, l] of Object.entries({ 'stepping-path': 2.5, 'brick-path': 2.05, bridge: 2.2, stream: 2.1 })) down(id, l);
extend('deck', { ends: [[-0.9, 0], [0.9, 0], [0, -0.87], [0, 0.87]], run: ['x', 1.8] });
extend('garden-gate', { ends: [[-0.75, 0], [0.75, 0]] });
extend('stepping-stone', { run: ['z', 0.55] }); extend('log-bench', { run: ['x', 1.6] });

// ---- scattered like seeds: flowers and grasses close together, bushes and trees further apart
for (const p of PIECES) if (p.cat === 'grow' && p.pass && !p.small && !p.strew && !p.ends) p.strew = 0.75;
for (const id of ['petal-carpet', 'rock-trio', 'moss-mound', 'mushrooms', 'pumpkins']) extend(id, { strew: 0.95 });
for (const id of ['round-bush', 'blossom-bush']) extend(id, { strew: 1.3 });
for (const p of PIECES) if (p.cat === 'trees' && p.tall && !/arch|arbour|topiary/.test(p.id)) p.strew ??= 2.7;

// ---- shelves that did not exist when these were made
for (const id of ['dresser', 'tea-set', 'fruit-bowl', 'cake', 'bread-board', 'cauldron']) extend(id, { cat: 'kitchen' });
for (const id of ['harp', 'guitar', 'gramophone', 'spinning-wheel', 'painting-easel', 'open-book', 'book-stack', 'writing-desk', 'singing-bowls', 'telescope', 'orrery']) extend(id, { cat: 'craft' });
extend('window-box', { cat: 'build' });

// ---- looks
const LOOK = {
  moon: 'moonflowers asters star-lilies moon-chair star-rug moon-lamp star-lamp moon-moths orrery telescope crystal-ball portal dream-willow portal mosaic canopy-bed',
  fairy: 'foxgloves bluebells mushrooms glow-mushrooms toadstool toadstool-stool ferns ivy-arch leaf-nest leaf-rug mushroom-lamp floating-orbs firefly-jar fireflies butterflies frog fairy-door floating-isle swing-seat hanging-egg mossy-log stump mossy-table moss-mound lantern-tree',
  harvest: 'sunflowers marigolds pumpkins veg-bed cabbages strawberries apple-tree maple golden-ginkgo flower-wheelbarrow long-table bread-board fruit-bowl bee-skep windmill weathervane water-barrel wood-stove campfire log-bench woven-fence',
  sea: 'lighthouse sailing-boat hammock pond duck-pond stream waterfall reeds deck bridge rope-swing tyre-swing',
  tea: 'roses peonies hydrangea tulips pot-lemon tea-table tea-set cake garden-set picnic teacup-planter vase topiary-tiers topiary-heart topiary-ball wisteria-arbour bamboo-spout pot-bonsai koi-pool paper-lanterns folding-screen',
  scholar: 'bookcase book-stack open-book writing-desk wing-chair grand-clock candelabra great-book hourglass orrery telescope sundial stone-owl long-rug',
  ruin: 'stone-arch standing-stone cairn low-wall boulder rock-trio stone-bench birdbath tiered-fountain fountain wishing-well stone-owl stone-fox stone-rabbit torch sundial',
  winter: 'snow-pine pine fireplace wood-stove snow-globe candles cosy-bed braided-rug armchair',
  crystal: 'crystals geode crystal-ball moon-lamp singing-bowls portal dragon-egg',
  sky: 'balloon floating-isle rainbow pinwheels wind-chimes star-lamp weathervane songbirds bird-house portal',
  play: 'swing-seat tyre-swing carousel pinwheels bunting toy-chest treasure-chest music-box garden-gnome balloon rainbow cushions pouf snow-globe',
  desert: 'pot-cactus pot-succulents fire-bowl campfire torch gravel cushions pouf low-table round-rug cairn',
};
for (const [look, ids] of Object.entries(LOOK)) for (const id of ids.split(' ')) { const p = BY_ID[id]; if (p && !p.looks.includes(look)) p.looks = [...p.looks, look]; }
