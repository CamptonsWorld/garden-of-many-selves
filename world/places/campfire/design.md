# The Campfire (3D view of the Garden Party)

After `art/campfire.webp`. It has no page of its own: it is the picture behind `gather.html`, and how a fire
opens (31 Dec 2026); **Painted view** goes back to the painting. Scene: `world/src/places/campfire-scene.js`. People, eye and names: `world/src/together/fireside.js`.

- **Look toward:** the fire in its ring of stones. Everyone sits round it on a cushion of their own colour, with a gap
  left on the near side so the eye sees faces. You are the nearest on the left.
- **The night is the painting's own:** `night.webp` is the sky, mountains and far shore of `art/campfire.webp`, with the
  fire, chair and branches painted out. A shader moves its aurora, and the lake mirrors it. Past its edges it turns back
  on itself, leaning, so it doesn't look mirrored.
- **Depths:** the ring; what people left by the fire (plank chairs, plum seat, guitar, stump with a blanket, lanterns), which
  draws back as the ring grows (`company`); two old trees with wisteria; spruces; then the lake and the far shore.
  The things are in `world/src/places/campfire-props.js`.
- **Nobody sits behind the flames:** the ring always has an even number of places (`seatsRound`).
- **Colours:** night blue, aurora violet and teal, ember orange, moss and pine green, plum velvet. Held hour: a clear night, a thin moon.
- **Moves:** flames, sparks, the northern lights, mist, water. Still with `prefers-reduced-motion`.
- **People:** their Wardrobe figure, or Lumina's body in their colours, with their familiar. They turn to whoever is
  talking, who has a green ring of light. A raised hand is raised; gestures are played. The fire leaps for a cheer.
- **The eye is a still shot**: no sway, no turning, no dragging (31 Dec 2026). It steps back only when the ring grows. The woods
  keep out of its view (`open` in the scene). Tall screens get a longer, narrower ring.
- **Nobody walks here**, so it has no `roam`, isn't in `list.js` and isn't baked for the island.
