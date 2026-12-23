// Stops follow the coastline clockwise. Only side paths with real entrances are listed.
const rooms = {
  self: [
    ['My garden plot', 'Plant a seed or tend one of your three beds.', 'intentions.html#plots'],
    ['Daily Tending', 'Open your dawn or dusk journal.', 'tending.html'],
    ['Fairy House (painted)', 'Open the painted fairy door.', 'fairy-house.html'],
    ['Fairy House (3D)', 'Visit the little tea table.', 'world/fairy.html'],
    ['Intention Garden', 'Take the garden steps beside the tree.', 'intention-walk.html'],
    ['Heart of the Tree', 'Find the great hall of doors.', 'world/heart.html'],
  ],
  grove: [['Rest on the bench', 'Settle into the Quiet Grove.', 'index.html#grove']],
  pool: [
    ['The Borrowed Key', 'Follow the fox tracks at the water’s edge.', 'fox-guide.html'],
    ['Meet the Pool guardian', 'Follow the white otter beneath the willow.', 'mira.html'],
  ],
  intuition: [
    ['Ask Amanda', 'Meet your guide at the telescope.', 'observatory.html#ask-amanda'],
    ['Observation Notes', 'Read or keep a note about the night sky.', 'observatory.html#observation-notes'],
  ],
  sun: [['On the terrace', 'Stand in a patch of sunlight.', 'room-practice.html?practice=show-up']],
  library: [['Browse the shelves', 'Choose a free practice from the library.', 'explore.html#library']],
  moon: [
    ['Moonlit bench', 'Open a dream journal prompt.', 'explore.html#moon'],
    ['The Campfire', 'Follow the lantern by the bench.', 'campfire.html?from=trail-moon'],
  ],
  oracle: [
    ['Draw one card', 'Sit with Dani at the reading table.', 'explore.html?from=oracle#reading'],
    ['The Campfire', 'Join the firelit path along the shore.', 'campfire.html?from=trail-oracle'],
  ],
  campfire: [['By the fire','Pick a constellation.', 'campfire.html?from=trail-campfire']],
  cove: [
    ['Weekly circle', 'Take a seat at the lantern table.', 'cove.html#circle'],
    ['Tea beneath the wisteria', 'Follow the lantern path to the tea table.', 'cove-tea.html'],
    ['Sunday at the Cove', 'Walk through five views and begin a session.', 'cove-sunday.html'],
    ['A quiet seat', 'Listen to the water.', 'cove.html#quiet'],
    ['Healing Waters', 'Follow the creek upstream.', 'map.html#room-water'],
  ],
  labyrinth: [
    ['Moonstone Walk', 'Start on the lantern path.', 'moonstone-walk.html'],
    ['Wayside Trials', 'Look in the lantern alcove.', 'labyrinth-trials.html'],
  ],
  water: [
    ['Heart Crystal Cave', 'Look for the faint glint between the creek stones.', 'heart-cave.html?from=trail'],
    ['Heart Crystal Cave in 3D', 'Follow Fairy Lumina across the stepping stones.', 'world/cave.html?via=trail'],
    ['The Cove Community', 'Follow the creek to the sea.', 'map.html#arrive-cove'],
  ],
  crypt: [['The Hidden Library', 'Touch the carved flower on the hooded statue.', 'crypt-chamber.html']],
};
const { loop, short } = window.GardenTrail;
const model = { self: 'index', intuition: 'observatory' };
export const stops = loop.map((id) => {
  const p = window.gardenPlaces.find((row) => row[0] === id);
  return {
    id, x: p[8], y: p[9], name: p[1], short: short[id],
    url: id === 'cove' ? 'cove.html' : 'map.html#room-' + id,
    stages: [
      'art/' + id + '-aerial-small.webp',
      'art/' + id + '-path.webp',
      'art/' + id + '-room.webp',
      'art/trail/' + id + '.webp',
    ],
    inside: rooms[id] || [],
    world: id === 'campfire' ? 'campfire.html?from=trail-campfire' : id === 'cove' ? 'world/cove.html?walk&via=trail' : 'world/' + (model[id] || id) + '.html',
    text: p[3],
  };
});
