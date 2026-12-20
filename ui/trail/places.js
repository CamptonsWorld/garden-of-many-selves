// Stops follow the coastline clockwise. Only side paths with real entrances are listed.
const rooms = {
  self: [
    ['Fairy House', 'Open the fairy door in the roots.'],
    ['Intention Garden', 'Take the garden steps beside the tree.'],
    ['Heart of the Tree', 'Enter the tree in the 3D meadow.', 'world/index.html'],
  ],
  pool: [['The Borrowed Key', 'Look for fox tracks at the water’s edge.']],
  moon: [['The Campfire', 'Follow the lantern by the bench.']],
  labyrinth: [
    ['Moonstone Walk', 'Start on the lantern path.'],
    ['Wayside Trials', 'Look in the lantern alcove.'],
  ],
  water: [['Heart Crystal Cave', 'Look for a faint glint in the rocks behind the spring.']],
  crypt: [['The Hidden Library', 'Touch the carved flower on the hooded statue.']],
};
const order = [
  'self',
  'grove',
  'pool',
  'intuition',
  'sun',
  'moon',
  'labyrinth',
  'oracle',
  'water',
  'crypt',
  'atlas',
  'library',
  'cove',
];
const labels = [
  'Tree',
  'Grove',
  'Pool',
  'Stars',
  'Sun',
  'Moon',
  'Maze',
  'Oracle',
  'Waters',
  'Crypt',
  'Atlas',
  'Library',
  'Cove',
];
const model = { self: 'index', intuition: 'observatory' };
export const stops = order.map((id, i) => {
  const p = window.gardenPlaces.find((row) => row[0] === id);
  const [x, y] = id === 'cove' ? [8, 58] : id === 'atlas' ? [30, 81] : p.slice(8, 10);
  const name = p?.[1] || 'Cove Community';
  const url = id === 'cove' ? '#cove' : 'map.html#room-' + id;
  const stages =
    id === 'cove'
      ? ['art/world-coast-overview.webp', 'art/trail/cove.webp', 'art/world-coastal-map.webp']
      : [
          'art/' + id + '-aerial-small.webp',
          'art/' + id + '-path.webp',
          'art/' + id + '-room.webp',
          'art/trail/' + id + '.webp',
        ];
  return {
    id,
    x,
    y,
    name,
    short: labels[i],
    url,
    stages,
    inside: rooms[id] || [],
    world: id === 'cove' ? null : 'world/' + (model[id] || id) + '.html',
    text: p?.[3] || 'Follow the shore to a quiet gathering place at the water’s edge.',
  };
});
