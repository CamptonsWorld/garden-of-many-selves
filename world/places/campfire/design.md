# The Campfire (3D view of the Garden Party)

After `art/campfire.webp`. It has no page of its own: it is the picture behind `gather.html` when someone presses
**3D view**. Scene: `world/src/places/campfire-scene.js`. People, eye and names: `world/src/together/fireside.js`.

- **Look toward:** the fire in its ring of stones. Everyone sits round it on a cushion of their own colour, with a gap
  left on the near side so the eye sees faces. You are the nearest on the left.
- **Depths:** the ring; an old tree to each side, the lantern, ferns and violets; then the lake, the far shore with its
  small lights, and the hills.
- **Colours:** night blue, aurora violet and teal, ember orange, pine green. Held hour: a clear night, a thin moon.
- **Moves:** flames, sparks, the northern lights, mist, water. Still with `prefers-reduced-motion`.
- **People:** their Wardrobe figure, or Lumina's body in their colours, with their familiar. They turn to whoever is
  talking, who has a green ring of light. A raised hand is raised; gestures are played. The fire leaps for a cheer.
- **The eye** stays in a wedge in front (`WEDGE`), and the woods keep out of it (`open` in the scene). Tall screens get a
  longer, narrower ring.
- **Nobody walks here**, so it has no `roam`, isn't in `list.js` and isn't baked for the island.
