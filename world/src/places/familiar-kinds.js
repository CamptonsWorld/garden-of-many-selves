// What a familiar can look like: each kind's own colours, the marks, the clothes, the little lights and the tricks, with what each
// costs in gold coins (ui/garden-coins.js; 0 is free for everyone). No drawing here: familiar.js and familiar-wear.js do that, and
// the dressing page (familiar-look.html), the den's shop and trades all read this one list.
// A thing brought home is kept by GardenCoins as `fam-<part>-<id>` (fam-hat-acorn). Ids are lasting: people own them.

/** Each kind's colours: coat, pale, deep, accent, eyes; its marks when nothing is chosen; and sets of colours that suit it, each with a name. */
export const KINDS = {
  fox: { own: ['#dc7c33', '#fbf0dc', '#45281a', '#e79c84', '#8a4f1c'], sets: [['Ember', '#dc7c33', '#fbf0dc', '#45281a', '#e79c84', '#8a4f1c'], ['Snow', '#f1ece6', '#ffffff', '#8d8a98', '#e5a8a8', '#4b87b8'], ['Silver', '#6f7280', '#dfe0e6', '#24242e', '#b98f98', '#c99a35'], ['Plum', '#6d4a80', '#ecd9f0', '#2c1c3c', '#e3a0c4', '#e0b84a'], ['Moss', '#7d8f4c', '#f2edc8', '#38401f', '#d99a7a', '#b0701f']] },
  owl: { own: ['#9a7650', '#f6e8cc', '#5b3f28', '#e2a23c', '#e8a021'], sets: [['Barnwood', '#9a7650', '#f6e8cc', '#5b3f28', '#e2a23c', '#e8a021'], ['Snowy', '#ece7df', '#ffffff', '#9a93a0', '#d8b04a', '#f0c02a'], ['Dusk', '#5d5a86', '#dcd6f0', '#2d2a4e', '#e8b04c', '#f3d06a'], ['Russet', '#b0603a', '#f8e2c6', '#5e2a18', '#e0a040', '#7a3c12'], ['Fern', '#6f8a5a', '#eef0d0', '#344a2c', '#e0a848', '#d98a1c']] },
  fawn: { own: ['#c48a54', '#fbefd8', '#4a2f20', '#e7a892', '#4f2e18'], mark: 'spots', markColor: '#fff4dc', sets: [['Bracken', '#c48a54', '#fbefd8', '#4a2f20', '#e7a892', '#4f2e18'], ['Cream', '#ecd8b4', '#fffaf0', '#8a6a4a', '#efb4a0', '#6a4424'], ['Cocoa', '#7c5138', '#f0dcc0', '#2e1c14', '#d89884', '#5a3016'], ['Bluebell', '#8d96c8', '#f0f0fb', '#3e4274', '#e6a8c0', '#4a3a8a'], ['Rose', '#d99a90', '#fff0ea', '#6e3c3c', '#f0b0a8', '#7a3a3a']] },
  cat: { own: ['#35303e', '#8d8499', '#1f1b26', '#d98fa0', '#b9cf3e'], sets: [['Midnight', '#35303e', '#8d8499', '#1f1b26', '#d98fa0', '#b9cf3e'], ['Ginger', '#dd9246', '#fdeed4', '#a75c22', '#e8a090', '#7fa63c'], ['Smoke', '#8b93a3', '#eef0f4', '#4d5462', '#dca0a8', '#e0a62e'], ['Cream', '#efdfc4', '#fffaf0', '#b08c66', '#eaa6a0', '#4f9ac4'], ['Lilac', '#a892c0', '#f3eafa', '#5c4678', '#eaa4c0', '#5fc0a8']] },
  hedgehog: { own: ['#d9b88c', '#fbeed6', '#6b4b34', '#eba18f', '#3a2214'], sets: [['Hazel', '#d9b88c', '#fbeed6', '#6b4b34', '#eba18f', '#3a2214'], ['Honey', '#e8c48a', '#fff4da', '#a8742c', '#f0a88c', '#5a3410'], ['Ash', '#c6bcc0', '#f6f2f2', '#4a4652', '#e2a2a8', '#2f2a3a'], ['Heather', '#d8bccc', '#fbf0f6', '#74507e', '#f0a0b8', '#4a2a5a'], ['Ivy', '#d8cca0', '#f8f4da', '#48643c', '#e8a48c', '#3c3014']] },
  dragon: { own: ['#e2a63c', '#fff0bd', '#a8561f', '#f0873c', '#c2461c'], glow: '#ffc65c', sets: [['Gold', '#e2a63c', '#fff0bd', '#a8561f', '#f0873c', '#c2461c'], ['Jade', '#4f9e7c', '#def2cf', '#1e5646', '#b9d65a', '#e0b02c'], ['Amethyst', '#8a63b8', '#ecdcf8', '#472a72', '#e08ac8', '#f0c04a'], ['Sea', '#4a8fb8', '#dcf2f4', '#1f4a76', '#6fd0c0', '#f0b84a'], ['Rose', '#d8788a', '#ffe6e0', '#8c3450', '#f6a878', '#6a2848'], ['Night', '#3c3f6a', '#c6c8ea', '#1a1a3a', '#7f8cf0', '#f6d878']] },
  duckling: { own: ['#f8d552', '#fff6c8', '#dba52f', '#f2953a', '#3c2412'], sets: [['Sunny', '#f8d552', '#fff6c8', '#dba52f', '#f2953a', '#3c2412'], ['Mallard', '#8a6c4c', '#f6e6b8', '#4c3826', '#d89a44', '#2c1a10'], ['Cloud', '#f0eee8', '#ffffff', '#c6c2c0', '#f2a24a', '#35506a'], ['Mint', '#a6dcbc', '#f0fbf0', '#62a88a', '#f2a860', '#2c4a3a'], ['Blush', '#f6b8b4', '#fff0ec', '#d8848a', '#f09a5a', '#5a2a34']] },
  butterfly: { own: ['#5f78d8', '#ffeeb4', '#262850', '#9fb4ff', '#c98a1e'], glow: '#ffe6a0', sets: [['Starlight', '#5f78d8', '#ffeeb4', '#262850', '#9fb4ff', '#c98a1e'], ['Monarch', '#f08a2c', '#fff2cc', '#2e1c14', '#ffc24c', '#6a3a10'], ['Lilac', '#a67bd6', '#fbeaff', '#3c2460', '#e8a8e8', '#6a48b0'], ['Meadow', '#6cb478', '#f8fac8', '#1e4434', '#c8e070', '#8a5a10'], ['Rose', '#e8749a', '#fff0e4', '#58203c', '#ffb0a0', '#7a2a4a'], ['Moon', '#cfe4e8', '#ffffff', '#54708c', '#a8dcd0', '#3a6a9a']] },
  snail: { own: ['#dcc09a', '#fbefd6', '#a8622f', '#5e2f1a', '#5a3a20'], mark: 'none', sets: [['Chestnut', '#dcc09a', '#fbefd6', '#a8622f', '#5e2f1a', '#5a3a20'], ['Rose', '#e8cfc0', '#fff4ea', '#d07a86', '#8a3a54', '#6a3040'], ['Lagoon', '#cfd8c0', '#f8fbe8', '#4a98a0', '#1f5a70', '#2a5a5a'], ['Violet', '#d8cce0', '#faf4ff', '#8a68b8', '#4a2f7c', '#4a2f6a'], ['Honeycomb', '#e4cc94', '#fff6d6', '#e0a83c', '#9a5a1c', '#5a3410']] },
};
export const FAMILIAR_KINDS = Object.keys(KINDS);

/** The parts a person can change. Each choice: [id, name, coins, two?] (two: it has a second colour of its own, otherwise one). */
export const PARTS = {
  mark: { name: 'Markings', none: 'Plain', list: [['spots', 'Spots', 0], ['stripes', 'Stripes', 0], ['patches', 'Patches', 0], ['freckles', 'Freckles', 0], ['dapples', 'Moon dapples', 25], ['swirls', 'Fern swirls', 40], ['stars', 'Little stars', 40], ['blossoms', 'Blossoms', 45], ['moons', 'Crescents', 50], ['night', 'A night sky', 90]] },
  hat: { name: 'On its head', none: 'Nothing', list: [['leaf', 'A new leaf', 0], ['bow', 'A bow', 0], ['daisies', 'Daisy crown', 0], ['acorn', 'Acorn cap', 15], ['bobble', 'Bobble hat', 20], ['bluebells', 'Bluebell crown', 30], ['mushroom', 'Mushroom cap', 30], ['straw', 'Straw hat', 35], ['teacup', 'A teacup', 35], ['twigs', 'Twig antlers', 40], ['wizard', 'Stargazer’s hat', 50], ['star', 'Star circlet', 70], ['moon', 'Crescent crown', 90]] },
  neck: { name: 'Round its neck', none: 'Nothing', list: [['kerchief', 'Kerchief', 0], ['ribbon', 'Ribbon and bow', 0], ['bell', 'Collar and bell', 0], ['scarf', 'Knitted scarf', 15], ['beads', 'Wooden beads', 20], ['leaves', 'Collar of leaves', 25], ['garland', 'Flower garland', 35], ['moonstone', 'Moonstone', 45], ['lantern', 'A tiny lantern', 60], ['sun', 'Sun medallion', 75]] },
  back: { name: 'On its back', none: 'Nothing', list: [['blanket', 'Patchwork blanket', 15], ['satchel', 'Leaf satchel', 20], ['books', 'A few good books', 30], ['cape', 'Travelling cape', 35], ['moss', 'Moss and mushrooms', 45], ['leafwings', 'Leaf wings', 50], ['lamp', 'Lantern on a stick', 60], ['wings', 'Fairy wings', 80], ['cloak', 'Cloak of stars', 120]] },
  aura: { name: 'Around it', none: 'Nothing', list: [['bubbles', 'Bubbles', 30], ['petals', 'Drifting petals', 40], ['snow', 'Soft snow', 40], ['fireflies', 'Fireflies', 50], ['stars', 'A few stars', 70]] },
  trick: { name: 'Its trick', none: '', list: [['hop', 'A happy hop', 0], ['spin', 'A spin', 0], ['bow', 'A bow', 0], ['roll', 'A roll', 20], ['dance', 'A dance', 30], ['flip', 'A somersault', 40], ['sparkle', 'A shower of stars', 60]] },
  shine: { name: 'Glowing marks', none: '', list: [['soft', 'Marks that glow in the dark', 60]] },
};
/** The colours each worn thing starts with: [main, second]. */
export const WORN = {
  hat: { leaf: ['#7fae4c', '#a9d46a'], bow: ['#c8508c', '#f0a8c8'], daisies: ['#fdf8ea', '#f2c043'], acorn: ['#8a5c34', '#5c3a1e'], bobble: ['#a83c4c', '#f6ead4'], bluebells: ['#7a78d8', '#5f8a42'], mushroom: ['#c8402f', '#fff4e0'], straw: ['#e2c078', '#4f7a6a'], teacup: ['#f6efe2', '#7a9ac8'], twigs: ['#7c5a3c', '#f0a8c0'], wizard: ['#4a3a80', '#f0cc60'], star: ['#f0c95a', '#fff0b0'], moon: ['#e8ecf6', '#a8c0f0'] },
  neck: { kerchief: ['#b8433c', '#fbe8c8'], ribbon: ['#2fa08a', '#7fe0c8'], bell: ['#7a3f2a', '#f0c95a'], scarf: ['#6e2a4c', '#e0a84a'], beads: ['#b0703c', '#e8c88a'], leaves: ['#6f9a48', '#a8c860'], garland: ['#f0a0b8', '#fff0c0'], moonstone: ['#c8a860', '#cfe2ff'], lantern: ['#6a4a30', '#ffd27a'], sun: ['#c8902c', '#ffe08a'] },
  back: { blanket: ['#8a4a7a', '#e8b85a'], satchel: ['#8a5a34', '#7fae4c'], books: ['#3f6a8a', '#a8433c'], cape: ['#4f6a35', '#e8c77a'], moss: ['#6f9a42', '#d8604a'], leafwings: ['#8cbc54', '#d8ec98'], lamp: ['#7c5a3c', '#ffd27a'], wings: ['#c8b8f4', '#fff4d8'], cloak: ['#2c2c5c', '#ffe6a0'] },
  aura: { bubbles: ['#cfeaff'], petals: ['#f6b8cc'], snow: ['#ffffff'], fireflies: ['#f6e07a'], stars: ['#ffe9a8'] },
};
export const SIZES = [['small', 'Small', 0.8], ['usual', 'Just right', 1], ['big', 'Big', 1.25]];
/** How it is with you. Spoken of on the hearth, and told to an AI that speaks for it. */
export const NATURES = [['gentle', 'Gentle', 'soft-spoken and patient; notices small kindnesses'], ['playful', 'Playful', 'bouncy and curious; loves a small game or a silly rhyme'], ['wise', 'Thoughtful', 'unhurried; asks one good question and leaves room for the answer'], ['brave', 'Brave', 'warm and encouraging; helps with taking one small step'], ['quiet', 'Quiet', 'says little, and means it; very short replies']];

/** The name a thing is owned under in GardenCoins. */
export const itemId = (part, id) => `fam-${part}-${id}`;
/** Everything that costs coins, for a shop or a trade to show: { id, part, piece, name, price }. */
export const ITEMS = Object.entries(PARTS).flatMap(([part, { list }]) => list.filter((x) => x[2] > 0).map(([piece, name, price]) => ({ id: itemId(part, piece), part, piece, name, price })));

const hex = (v) => (typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v) ? v.toLowerCase() : '');
/** A saved familiar's look with every choice filled in. Anything unknown becomes the kind's own. style may be missing (a familiar chosen before there were looks). */
export function fullStyle(kind, style) {
  const K = KINDS[kind] ?? KINDS.fox, s = style && typeof style === 'object' ? style : {}, out = {};
  ['coat', 'pale', 'deep', 'accent', 'eyes'].forEach((k, i) => (out[k] = hex(s[k]) || K.own[i]));
  for (const [part, { list }] of Object.entries(PARTS)) out[part] = list.some(([id]) => id === s[part]) ? s[part] : s[part] === 'none' ? '' : part === 'mark' ? (K.mark && K.mark !== 'none' ? K.mark : '') : part === 'trick' ? 'hop' : '';
  out.markColor = hex(s.markColor) || (K.mark === out.mark && K.markColor) || out.pale;
  for (const part of ['hat', 'neck', 'back', 'aura']) { const own = WORN[part][out[part]] ?? ['#ffffff']; out[part + 'Color'] = hex(s[part + 'Color']) || own[0]; out[part + 'Second'] = hex(s[part + 'Second']) || own[1] || own[0]; }
  out.size = SIZES.some(([id]) => id === s.size) ? s.size : 'usual';
  return out;
}
/** What in this look has not been brought home yet: the ITEMS it wears that owns(id) says no to. */
export const unowned = (kind, style, owns) => { const s = fullStyle(kind, style); return ITEMS.filter((x) => s[x.part] === x.piece && !owns(x.id)); };

// ---- a look in a few letters, for a friend's card ----------------------------------------------------------------------------------------
const WEARS = ['mark', 'hat', 'neck', 'back', 'aura', 'trick', 'shine'], HUES = ['coat', 'pale', 'deep', 'accent', 'eyes', 'markColor', 'hatColor', 'hatSecond', 'neckColor', 'neckSecond', 'backColor', 'backSecond', 'auraColor'];
/** 'f1' + a letter for each choice + four letters for each colour: about 65 letters. */
export function packStyle(kind, style) {
  const s = fullStyle(kind, style), A = 'abcdefghijklmnopqrstuvwxyz';
  const c = (h) => { const n = parseInt(h.slice(1), 16), v = ((n >> 20) << 8) | (((n >> 12) & 15) << 4) | ((n >> 4) & 15); return v.toString(36).padStart(3, '0'); };
  return 'f1' + WEARS.map((p) => A[1 + PARTS[p].list.findIndex(([id]) => id === s[p])]).join('') + A[SIZES.findIndex(([id]) => id === s.size)] + HUES.map((k) => c(s[k])).join('');
}
export function unpackStyle(text) {
  if (typeof text !== 'string' || !/^f1[a-z]{8}[0-9a-z]{39}$/.test(text)) return null;
  const out = {};
  WEARS.forEach((p, i) => (out[p] = PARTS[p].list[text.charCodeAt(2 + i) - 98]?.[0] ?? 'none'));
  out.size = SIZES[text.charCodeAt(9) - 97]?.[0] ?? 'usual';
  HUES.forEach((k, i) => { const v = parseInt(text.slice(10 + i * 3, 13 + i * 3), 36) & 4095; out[k] = '#' + [v >> 8, (v >> 4) & 15, v & 15].map((x) => x.toString(16).repeat(2)).join(''); });
  return out;
}
