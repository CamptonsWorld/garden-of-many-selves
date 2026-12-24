/** What the Tree says. A node has text and either `next`, `choices` or `end`. */
export const TALK = {
  hello: { text: 'Ah, Lumina. And you have brought a traveller with you.', next: 'hello2' },
  hello2: { text: 'I am the Tree of Self. Every path in this garden begins between my roots, and every one of them finds its way back here.', next: 'ask' },
  again: { text: 'Welcome back. The door is still open, and the light is still on.', next: 'ask' },
  ask: {
    text: 'What would you like to tend today?',
    choices: [
      { label: 'My garden plot', hint: 'plant or tend an intention', href: 'intentions.html#plots' },
      { label: 'Walk the Intention Garden', hint: 'view the English cottage garden', href: 'intention-walk.html' },
      { label: 'Open today’s Daily Tending', hint: 'a short prompt', href: 'tending.html' },
      { label: 'Go inside the Heart of the Tree', hint: 'a door to every place in the Garden', href: 'world/heart.html?walk' },
      { label: 'Fairy House (3D)', hint: 'a little house in 3D', href: 'world/fairy.html' },
      { label: 'Fairy House (painted)', hint: 'the clockmaker, the fairy and a tiny tea table', href: 'fairy-house.html?from=world' },
      { label: 'Where do the other paths lead?', go: 'paths' },
      { label: 'Just rest here a while', go: 'rest' },
    ],
  },
  paths: {
    text: 'Twelve places grow from here: the Reflection Pool and the Star Observatory, the Quiet Grove, the Moon Garden, the Oracle Nook, the Labyrinth and more. Open the map and choose one. I will keep the light on.',
    choices: [
      { label: 'Open the map', action: 'map' },
      { label: 'Ask something else', go: 'ask' },
    ],
  },
  rest: { text: 'Then rest. Nothing here needs you to hurry. Watch the fireflies come out as the light goes.', end: true },
};
