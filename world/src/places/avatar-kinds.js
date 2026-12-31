// The choices for a person's own low-poly figure (world/src/places/avatar.js), and the ready-made characters to start
// from. Plain data, so the wardrobe (world/wardrobe.html) can list them without building anything.
// A figure is kept in the character (ui/character-model.js, garden-character-v1) as `avatar`, in this shape:
//   { build, chest, skin, ears, face, eyes, eyeColor, brows, mouth, marks, beard, hair, hairColor, tips, flowers,
//     glasses, outfit, main, second, trim, hat, held, back, scarf, glow, nose, lips, lipColor, earrings, pattern }
// Every field is optional: normalizeAvatar() fills in what is missing and replaces anything it doesn't know.

const list = (...xs) => xs.map(([id, name, line = '']) => ({ id, name, line }));

export const BUILDS = list(['slender', 'Slender'], ['balanced', 'Balanced'], ['sturdy', 'Sturdy'], ['soft', 'Soft and round']);
export const CHESTS = list(['even', 'Even'], ['full', 'Full']);
export const FACES = list(['oval', 'Oval'], ['round', 'Round'], ['heart', 'Heart'], ['square', 'Square']);
export const EARS = list(['round', 'Round'], ['pointed', 'Pointed'], ['long', 'Long and fae']);
export const EYES = list(['bright', 'Bright'], ['gentle', 'Gentle'], ['peaceful', 'Peaceful (closed)'], ['starry', 'Starry'], ['round', 'Little dots']);
export const BROWS = list(['soft', 'Soft'], ['straight', 'Straight'], ['arched', 'Arched'], ['bold', 'Bold'], ['none', 'None']);
export const MOUTHS = list(['smile', 'Smile'], ['grin', 'Grin'], ['calm', 'Calm'], ['wonder', 'Wonder'], ['smirk', 'Sideways smile']);
export const NOSES = list(['button', 'Button'], ['straight', 'Straight'], ['broad', 'Broad'], ['long', 'Long'], ['upturned', 'Turned up']);
export const LIPS = list(['soft', 'Soft'], ['full', 'Full'], ['thin', 'Fine']);
export const EARRINGS = list(['none', 'None'], ['studs', 'Studs'], ['hoops', 'Hoops'], ['drops', 'Glowing drops'], ['leaves', 'Gold leaves']);
export const MARKS = list(['none', 'None'], ['freckles', 'Freckles'], ['blush', 'Rosy cheeks'], ['star', 'A star'], ['moon', 'A moon'], ['leaves', 'Painted leaves'], ['dots', 'Three dots'], ['lines', 'Laughter lines']);
export const BEARDS = list(['none', 'None'], ['stubble', 'Stubble'], ['moustache', 'Moustache'], ['short', 'Short beard'], ['long', 'Long beard']);
export const HAIR = list(
  ['shaved', 'Shaved'], ['cropped', 'Cropped'], ['short', 'Short'], ['tousled', 'Tousled'], ['bob', 'Bob'], ['waves', 'Long waves'],
  ['long', 'Long and straight'], ['curls', 'Curls'], ['cloud', 'Cloud of curls'], ['braid', 'Braid'], ['twin-braids', 'Two braids'],
  ['bun', 'Bun'], ['space-buns', 'Two buns'], ['ponytail', 'Ponytail'], ['locs', 'Locs'],
  ['side-sweep', 'Swept aside'], ['undercut', 'Swept over, sides cut close'], ['half-up', 'Half up'], ['puffs', 'Two puffs'],
);
export const HATS = list(
  ['none', 'Nothing'], ['flower-crown', 'Flower crown'], ['leaf-wreath', 'Leaf wreath'], ['hood', 'Hood up'], ['pointed-hat', 'Wanderer’s hat'],
  ['sun-hat', 'Straw sun hat'], ['circlet', 'Circlet'], ['star-crown', 'Star crown'], ['antlers', 'Little antlers'], ['headscarf', 'Headscarf'],
);
export const HELD = list(['none', 'Nothing'], ['lantern', 'A lantern'], ['staff', 'A staff'], ['book', 'A book'], ['bouquet', 'A posy of flowers'], ['teacup', 'A cup of tea']);
export const BACKS = list(['none', 'Nothing'], ['cloak', 'A cloak'], ['wings', 'Fae wings'], ['satchel', 'A satchel']);

/** What is stitched along the edges: the outfit's own, another of the Garden's, or nothing. */
export const PATTERNS = list(['own', 'The outfit’s own'], ['none', 'Plain'], ['leaves', 'Leaves'], ['vines', 'Vines'], ['petals', 'Petals'], ['moons', 'Moons'], ['suns', 'Suns'], ['stars', 'Stars'], ['waves', 'Waves'], ['ripples', 'Ripples'], ['meander', 'Labyrinth'], ['keys', 'Keys'], ['lines', 'Lines'], ['dots', 'Dots']);

/** The outfits, one for each of the Garden's places. colors: [main, second, trim]. */
export const OUTFITS = [
  { id: 'wanderer', name: 'Grove wanderer', place: 'grove', line: 'A moss tunic, a short hooded cloak and good boots for the path.', colors: ['#4f6a35', '#e8dcc0', '#c9a24a'],
    top: 'second', sleeve: 'long', sleeveColor: 'second', neck: 'v', vest: 'open', belt: 'trim', legs: 'trousers', legColor: '#5a4630', feet: 'tall-boots', feetColor: '#4a3020',
    skirt: { len: 'thigh', flare: 0.05, color: 'main', open: true }, motif: 'leaves', back: 'cloak' },
  { id: 'herbalist', name: 'Herb keeper', place: 'tending', line: 'A lavender dress with sleeves rolled up, an apron with deep pockets.', colors: ['#8a7bb8', '#f2e8d4', '#6b8a4a'],
    top: 'main', sleeve: 'short', sleeveColor: 'main', neck: 'scoop', belt: 'second', legs: 'leggings', legColor: '#5a4a6e', feet: 'slippers', feetColor: '#6b8a4a',
    skirt: { len: 'calf', flare: 0.1, color: 'main' }, apron: true, motif: 'leaves' },
  { id: 'moon-seer', name: 'Moon seer', place: 'moon', line: 'A long indigo robe with wide sleeves, silver moons at the hem.', colors: ['#2f3566', '#4a5290', '#cfd6e8'],
    top: 'main', sleeve: 'wide', sleeveColor: 'main', neck: 'round', belt: 'trim', legs: 'trousers', legColor: '#232846', feet: 'slippers', feetColor: '#cfd6e8',
    skirt: { len: 'floor', flare: 0.16, color: 'main' }, mantle: true, motif: 'moons' },
  { id: 'sun-dancer', name: 'Sun dancer', place: 'sun', line: 'Bare shoulders, a flowing coral wrap and a gold sash that catches the light.', colors: ['#e0a03a', '#d0604a', '#f3d27a'],
    top: 'main', sleeve: 'none', sleeveColor: 'main', neck: 'scoop', belt: 'sash', legs: 'bare', feet: 'sandals', feetColor: '#8a5a2c',
    skirt: { len: 'calf', flare: 0.2, color: 'second', petals: true }, motif: 'suns' },
  { id: 'tide-keeper', name: 'Tide keeper', place: 'water', line: 'A sea-green coat with long tails, sand-coloured trousers and waves at every edge.', colors: ['#2e6a7a', '#e2d4b4', '#9fd4d8'],
    top: 'second', sleeve: 'long', sleeveColor: 'main', neck: 'high', vest: 'open', belt: false, legs: 'trousers', legColor: '#cbb990', feet: 'boots', feetColor: '#3a4a52',
    skirt: { len: 'calf', flare: 0.08, color: 'main', open: true }, motif: 'waves' },
  { id: 'star-scholar', name: 'Star scholar', place: 'intuition', line: 'A midnight robe sewn with gold stars, a high collar for cold nights at the telescope.', colors: ['#24304f', '#3a4a78', '#e8c35a'],
    top: 'main', sleeve: 'wide', sleeveColor: 'main', neck: 'high', belt: 'trim', legs: 'trousers', legColor: '#1c2440', feet: 'shoes', feetColor: '#3a2a20',
    skirt: { len: 'floor', flare: 0.12, color: 'main' }, mantle: true, motif: 'stars', hat: 'pointed-hat', held: 'book' },
  { id: 'lantern-keeper', name: 'Lantern keeper', place: 'crypt', line: 'A long plum coat and a hood, for walking the quiet halls with a light.', colors: ['#3a2e3e', '#5a4a5e', '#d9a85a'],
    top: 'second', sleeve: 'long', sleeveColor: 'main', neck: 'high', vest: 'open', belt: 'trim', legs: 'trousers', legColor: '#2a2228', feet: 'tall-boots', feetColor: '#241a1a',
    skirt: { len: 'calf', flare: 0.08, color: 'main', open: true }, motif: 'keys', hat: 'hood', held: 'lantern', back: 'cloak', cloak: 'second' },
  { id: 'librarian', name: 'Library reader', place: 'library', line: 'A burgundy waistcoat over a cream shirt, a scarf, and a book never far away.', colors: ['#7a2e3a', '#f0e6d2', '#c9a24a'],
    top: 'second', sleeve: 'long', sleeveColor: 'second', neck: 'round', vest: 'laced', belt: false, legs: 'trousers', legColor: '#4a3a30', feet: 'shoes', feetColor: '#3a2418',
    skirt: null, motif: 'dots', held: 'book' },
  { id: 'oracle', name: 'Oracle', place: 'oracle', line: 'Layered violet robes with gold at the edges, for reading the cards by candlelight.', colors: ['#6a4a8e', '#a07ac0', '#e8c35a'],
    top: 'main', sleeve: 'wide', sleeveColor: 'second', neck: 'v', belt: 'sash', legs: 'trousers', legColor: '#3e2a5a', feet: 'slippers', feetColor: '#e8c35a',
    skirt: { len: 'floor', flare: 0.14, color: 'main' }, mantle: true, motif: 'stars', hat: 'star-crown' },
  { id: 'cartographer', name: 'Map maker', place: 'atlas', line: 'An ochre field jacket with a hundred pockets, olive trousers, tall boots.', colors: ['#b08a3a', '#5e6a3a', '#ece2cf'],
    top: 'trim', sleeve: 'long', sleeveColor: 'main', neck: 'v', vest: 'open', belt: 'second', legs: 'trousers', legColor: '#5e6a3a', feet: 'tall-boots', feetColor: '#4a2e1a',
    skirt: { len: 'hip', flare: 0.04, color: 'main', open: true }, motif: 'lines', back: 'satchel' },
  { id: 'labyrinth', name: 'Labyrinth walker', place: 'labyrinth', line: 'A terracotta wrap tunic, soft leggings and sandals for the long way round.', colors: ['#b8643a', '#ead8b8', '#5a3a2a'],
    top: 'main', sleeve: 'short', sleeveColor: 'main', neck: 'wrap', belt: 'sash', legs: 'leggings', legColor: '#6a4a3a', feet: 'sandals', feetColor: '#5a3a2a',
    skirt: { len: 'knee', flare: 0.06, color: 'main' }, motif: 'meander', held: 'staff' },
  { id: 'pool-dreamer', name: 'Pool dreamer', place: 'pool', line: 'A soft robe the colour of still water, ripples stitched round the hem.', colors: ['#9fc4d8', '#e6f0f2', '#5a8aa8'],
    top: 'main', sleeve: 'short', sleeveColor: 'main', neck: 'scoop', belt: 'second', legs: 'bare', feet: 'bare', feetColor: '#9fc4d8',
    skirt: { len: 'calf', flare: 0.12, color: 'main' }, motif: 'ripples' },
  { id: 'gardener', name: 'Gardener', place: 'self', line: 'Sturdy dungarees, a rolled-up shirt and a straw hat against the sun.', colors: ['#5a7a9a', '#e8d8b8', '#c98a4b'],
    top: 'second', sleeve: 'short', sleeveColor: 'second', neck: 'round', vest: 'bib', belt: false, legs: 'trousers', legColor: '#5a7a9a', feet: 'boots', feetColor: '#4a6a3a',
    skirt: null, motif: 'vines', hat: 'sun-hat', back: 'satchel' },
  { id: 'petal', name: 'Petal fae', place: 'fairy', line: 'A skirt of petals, bare arms and wings that shimmer when you move.', colors: ['#e89ab8', '#b8e0a0', '#fff0a8'],
    top: 'second', sleeve: 'none', sleeveColor: 'second', neck: 'scoop', belt: 'trim', legs: 'leggings', legColor: '#7aa86a', feet: 'slippers', feetColor: '#e89ab8',
    skirt: { len: 'knee', flare: 0.18, color: 'main', petals: true }, motif: 'petals', hat: 'flower-crown', back: 'wings' },
];

export const SKINS = ['#f6dcc6', '#eec3a2', '#e0b088', '#c68a5e', '#a26a45', '#7c4c2f', '#5a3622', '#3e2418', '#c8d8e8', '#cdbde6', '#b4d0a8'];
export const HAIR_COLORS = ['#f1ead9', '#e5c27a', '#c98a4b', '#a35a2c', '#6b3c22', '#3b2518', '#16110e', '#8a8a92', '#9a8fb8', '#7a4f8f', '#4f7a6a', '#d0607a', '#4a7ab8'];
export const EYE_COLORS = ['#5a3a22', '#8a6a3a', '#4f7a4a', '#4a7aa8', '#7a8a96', '#7a5aa8', '#c8962a', '#2a1a12'];
export const CLOTH = ['#4f6a35', '#6b8a4a', '#2e6a7a', '#5a7a9a', '#2f3566', '#24304f', '#6a4a8e', '#8a7bb8', '#7a2e3a', '#b8643a', '#d0604a', '#e0a03a', '#b08a3a', '#e89ab8', '#9fc4d8', '#3a2e3e', '#5a4630', '#e8dcc0', '#f2e8d4', '#ece2cf', '#cfd6e8', '#c9a24a', '#e8c35a', '#1e1a1c'];
export const LIP_COLORS = ['#c0506a', '#a8324a', '#d8786a', '#8a3a52', '#e08aa0', '#7a4a86', '#6a2a30'];
/** Colours that go well together, for any outfit: [main, second, trim]. */
export const COLOUR_SETS = [
  { id: 'moss', name: 'Moss and cream', colors: ['#4f6a35', '#e8dcc0', '#c9a24a'] }, { id: 'dusk', name: 'Dusk', colors: ['#6a4a8e', '#e89ab8', '#f2e8d4'] }, { id: 'ember', name: 'Embers', colors: ['#7a2e3a', '#e0a03a', '#3a2e3e'] },
  { id: 'seaglass', name: 'Sea glass', colors: ['#2e6a7a', '#9fc4d8', '#f2e8d4'] }, { id: 'roses', name: 'Rose garden', colors: ['#e89ab8', '#f2e8d4', '#6b8a4a'] }, { id: 'midnight', name: 'Midnight', colors: ['#24304f', '#5a7a9a', '#e8c35a'] },
  { id: 'honey', name: 'Honey', colors: ['#e0a03a', '#f2e8d4', '#5a4630'] }, { id: 'frost', name: 'Frost', colors: ['#cfd6e8', '#9fc4d8', '#2f3566'] }, { id: 'clay', name: 'Clay and sage', colors: ['#b8643a', '#ece2cf', '#6b8a4a'] },
  { id: 'berry', name: 'Berries', colors: ['#7a2e3a', '#8a7bb8', '#cfd6e8'] }, { id: 'lavender', name: 'Lavender', colors: ['#8a7bb8', '#ece2cf', '#4f6a35'] }, { id: 'inkwell', name: 'Ink and gold', colors: ['#1e1a1c', '#5a4630', '#e8c35a'] },
];
export const GLOWS = ['#f4c96b', '#ffd9a0', '#c3a3e8', '#9fd0e8', '#b6e0a0', '#ffb3c8'];

export const DEFAULT_AVATAR = {
  build: 'balanced', chest: 'even', skin: '#eec3a2', ears: 'round', face: 'oval', eyes: 'bright', eyeColor: '#5a3a22', brows: 'soft', mouth: 'smile', marks: 'none', beard: 'none',
  hair: 'waves', hairColor: '#6b3c22', tips: '', flowers: false, glasses: false,
  outfit: 'wanderer', main: '#4f6a35', second: '#e8dcc0', trim: '#c9a24a', hat: 'none', held: 'none', back: 'cloak', scarf: '', glow: '#f4c96b',
  nose: 'button', lips: 'soft', lipColor: '', earrings: 'none', pattern: 'own',
};

/** Ready-made characters to choose and then change. Their names are of the outfit, not of anyone. */
export const PRESETS = [
  { id: 'grove', name: 'Grove wanderer', avatar: { outfit: 'wanderer', build: 'balanced', skin: '#c68a5e', hair: 'tousled', hairColor: '#3b2518', eyes: 'bright', eyeColor: '#4f7a4a', back: 'cloak', beard: 'stubble' } },
  { id: 'herbs', name: 'Herb keeper', avatar: { outfit: 'herbalist', build: 'soft', chest: 'full', skin: '#f6dcc6', hair: 'bun', hairColor: '#c98a4b', hat: 'flower-crown', held: 'bouquet', marks: 'freckles', mouth: 'grin' } },
  { id: 'moon', name: 'Moon seer', avatar: { outfit: 'moon-seer', build: 'slender', chest: 'full', skin: '#7c4c2f', hair: 'long', hairColor: '#f1ead9', hat: 'circlet', held: 'lantern', eyes: 'gentle', eyeColor: '#7a5aa8', marks: 'moon', glow: '#c3a3e8', lips: 'full', nose: 'straight' } },
  { id: 'sun', name: 'Sun dancer', avatar: { outfit: 'sun-dancer', build: 'balanced', chest: 'full', skin: '#a26a45', hair: 'cloud', hairColor: '#16110e', hat: 'flower-crown', eyes: 'bright', mouth: 'grin', marks: 'dots', nose: 'broad', lips: 'full', earrings: 'hoops' } },
  { id: 'tide', name: 'Tide keeper', avatar: { outfit: 'tide-keeper', build: 'sturdy', skin: '#5a3622', hair: 'locs', hairColor: '#16110e', scarf: '#9fd4d8', held: 'teacup', beard: 'short', eyeColor: '#2a1a12', nose: 'broad', lips: 'full' } },
  { id: 'stars', name: 'Star scholar', avatar: { outfit: 'star-scholar', build: 'slender', skin: '#eec3a2', hair: 'short', hairColor: '#8a8a92', hat: 'pointed-hat', held: 'book', glasses: true, beard: 'long', eyes: 'gentle', eyeColor: '#4a7aa8', nose: 'long' } },
  { id: 'lantern', name: 'Lantern keeper', avatar: { outfit: 'lantern-keeper', build: 'balanced', skin: '#e0b088', hair: 'ponytail', hairColor: '#16110e', hat: 'hood', held: 'lantern', back: 'cloak', eyes: 'gentle', eyeColor: '#c8962a' } },
  { id: 'library', name: 'Library reader', avatar: { outfit: 'librarian', build: 'soft', skin: '#c68a5e', hair: 'bob', hairColor: '#3b2518', glasses: true, held: 'book', scarf: '#c9a24a', mouth: 'calm', marks: 'blush', earrings: 'studs' } },
  { id: 'oracle', name: 'Oracle', avatar: { outfit: 'oracle', build: 'balanced', chest: 'full', skin: '#cdbde6', ears: 'pointed', hair: 'braid', hairColor: '#7a4f8f', tips: '#e8c35a', hat: 'star-crown', held: 'staff', eyes: 'starry', eyeColor: '#c8962a', marks: 'star', glow: '#c3a3e8', earrings: 'drops', nose: 'straight' } },
  { id: 'atlas', name: 'Map maker', avatar: { outfit: 'cartographer', build: 'sturdy', skin: '#a26a45', hair: 'cropped', hairColor: '#3b2518', back: 'satchel', beard: 'moustache', brows: 'bold', mouth: 'smirk', nose: 'straight' } },
  { id: 'labyrinth', name: 'Labyrinth walker', avatar: { outfit: 'labyrinth', build: 'slender', skin: '#e0b088', hair: 'twin-braids', hairColor: '#a35a2c', held: 'staff', hat: 'headscarf', eyes: 'bright', eyeColor: '#8a6a3a' } },
  { id: 'pool', name: 'Pool dreamer', avatar: { outfit: 'pool-dreamer', build: 'soft', chest: 'full', skin: '#c8d8e8', ears: 'long', hair: 'waves', hairColor: '#4a7ab8', tips: '#f1ead9', hat: 'leaf-wreath', eyes: 'peaceful', marks: 'leaves', glow: '#9fd0e8' } },
  { id: 'gardener', name: 'Gardener', avatar: { outfit: 'gardener', build: 'sturdy', skin: '#f6dcc6', hair: 'curls', hairColor: '#a35a2c', hat: 'sun-hat', back: 'satchel', marks: 'freckles', beard: 'short', mouth: 'grin' } },
  { id: 'fae', name: 'Petal fae', avatar: { outfit: 'petal', build: 'slender', skin: '#b4d0a8', ears: 'long', hair: 'space-buns', hairColor: '#d0607a', hat: 'flower-crown', back: 'wings', eyes: 'starry', eyeColor: '#4f7a4a', marks: 'blush', glow: '#ffb3c8', nose: 'upturned' } },
];
for (const p of PRESETS) { const o = OUTFITS.find((x) => x.id === p.avatar.outfit); p.avatar = { ...DEFAULT_AVATAR, back: 'none', hat: 'none', held: 'none', ...outfitDefaults(o), ...p.avatar }; }

/** What choosing an outfit brings with it: its colours, and the hat, held thing and back it comes with. */
export function outfitDefaults(o) {
  if (!o) return {};
  return { main: o.colors[0], second: o.colors[1], trim: o.colors[2], ...(o.hat ? { hat: o.hat } : {}), ...(o.held ? { held: o.held } : {}), ...(o.back ? { back: o.back } : {}) };
}

const ids = (xs) => xs.map((x) => x.id);
const CHOICES = {
  build: ids(BUILDS), chest: ids(CHESTS), face: ids(FACES), ears: ids(EARS), eyes: ids(EYES), brows: ids(BROWS), mouth: ids(MOUTHS), marks: ids(MARKS),
  beard: ids(BEARDS), hair: ids(HAIR), hat: ids(HATS), held: ids(HELD), back: ids(BACKS), outfit: ids(OUTFITS), nose: ids(NOSES), lips: ids(LIPS), earrings: ids(EARRINGS), pattern: ids(PATTERNS),
};
const COLOURS = ['skin', 'eyeColor', 'hairColor', 'main', 'second', 'trim', 'glow'], OPTIONAL_COLOURS = ['tips', 'scarf', 'lipColor'];
const hex = (v) => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v);

/** A whole, valid figure from whatever was kept (missing or unknown parts take the defaults). */
export function normalizeAvatar(a) {
  a = a && typeof a === 'object' ? a : {};
  const out = { ...DEFAULT_AVATAR };
  for (const [k, xs] of Object.entries(CHOICES)) if (xs.includes(a[k])) out[k] = a[k];
  for (const k of COLOURS) if (hex(a[k])) out[k] = a[k].toLowerCase();
  for (const k of OPTIONAL_COLOURS) out[k] = hex(a[k]) ? a[k].toLowerCase() : '';
  out.flowers = a.flowers === true; out.glasses = a.glasses === true;
  return out;
}

const HAIR_2D = { shaved: 'short', cropped: 'short', short: 'short', tousled: 'short', bob: 'short', waves: 'waves', long: 'straight', curls: 'curls', cloud: 'curls', braid: 'braid', 'twin-braids': 'braid', bun: 'bun', 'space-buns': 'bun', ponytail: 'bun', locs: 'braid', 'side-sweep': 'short', undercut: 'short', 'half-up': 'waves', puffs: 'bun' };
const HAIR_3D = { curls: 'curls', waves: 'waves', straight: 'long', short: 'short', braid: 'braid', bun: 'bun' };
/** A first figure for someone who has only the painted character's look (ui/character-model.js look). */
export function fromLook(look = {}) {
  return normalizeAvatar({ skin: look.skin, hairColor: look.hair, hair: HAIR_3D[look.hairStyle], main: look.cloak, scarf: look.scarf, glow: look.glow, glasses: look.glasses, flowers: look.flowers });
}
/** The painted character's look, kept in step with the figure (its portrait on the sheets is drawn from this). */
export function toLook(a) {
  return { skin: a.skin, hair: a.hairColor, hairStyle: HAIR_2D[a.hair] || 'short', cloak: a.main, scarf: a.scarf || a.second, glow: a.glow, glasses: a.glasses, flowers: a.flowers || a.hat === 'flower-crown' };
}
