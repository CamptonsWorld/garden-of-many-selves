# The island: the whole Garden in one piece

**What it is.** The painted map (`art/world-coastal-map.webp`) as a place: 264 m across and 208 m down, with every 3D place
standing where its pin is. People walk it, fly over it, tap the map to be flown anywhere, or take the tour. Page:
`world/index.html`. The small meadow that stood here before is `world/meadow.html`.

**Reference.** The painted map for the land; each place's own painting for the place.

**The landmark.** The great Tree of Self. It is 25 m high on its own hill and in view from almost everywhere; its door leads
into the Heart of the Tree.

**The hour.** One golden afternoon over the island, and each place keeps its own: walk toward the Moon Garden and night comes
down, toward the Sun Terrace and it is morning. The light changes with distance, never at a line (`moods.js`).

**What the island adds between the places.** Woods in the map's own colours, flowers and grass, stone paths traced from the
painting's paths, two streams with their falls, cliffs under the Sun Terrace, sandy bays, a sea arch, a bridge, the flowered
arch at the southern steps, the campfire with armchairs, the Fairy House, and the door to your den.

**What lives here.** Butterflies over the flowers, gulls to fly beside, fireflies after dark, and a whale. It leaps beside
whoever comes in over the water and again on the tour, and shows itself somewhere round the shore every three quarters of a
minute. Seven gold coins lie in new spots each day (`coins.js`, `docs/DEN-AND-COINS.md`).

**Round the great Tree** (`folk.js`, asked for 18 and 25 Dec 2026). It is dressed as a fairy clearing: flags between lantern poles down
both sides of the walk and round the back, two banners by the door, toadstools in rings. Fairies fly trails of light round the trunk
and over the walk; deer graze and look up when someone comes near, rabbits hop, squirrels dash, and an owl sits on a banner pole.
Everything finds its own clear ground, off the paths and out of the bushes, so planting may change without moving it by hand.

**Ways to be there.**
- Walk (stick, WASD, or a tap on the ground), jump, sit by the fire, look through your own eyes (V).
- Fly (G, or the Fly button): climb with Space, sink with C, hurry with Shift.
- The map (M, or the round corner map): tap a place and be flown there. The tour (T): 110 seconds over everything, with
  *Land here* at every place.
- From the ground beside a place, *Step into* opens the place itself. Every place has a path back out to the same spot.
- Together: friends show on both maps, each in their own colour. *Fly to* takes you to someone's side.
- With reduced motion there is no flight in and no whale, and you are simply put down where you asked to be. The tour flies only
  for someone who starts it.

**Rules to keep**
1. The numbers in `world/src/island/plan.js` are the painting's: per cent across and down, the same as the pins in
   `garden-data.js`. Move a place there and nowhere else.
2. A place on the island is its own page's code, photographed as shapes. Never model a place twice. After changing a place, run
   `tools/island/bake.mjs` for it and commit `world/island/`.
3. Paths lead to every door, and nothing taller than a flower stands on them.
4. No signs, numbers or arrows in the ground. Names show from the air and when you arrive.
5. Something always moves, and nothing chases you.

**How light it stays.** The page loads the whole island in a coarse weight (4.5 MB) and each place's full weight only within
56 m of it (0.3 to 2.1 MB). On the gentle setting the grass is thinner, shadows are drawn less often and full weights come
later. A phone draws 1 to 1.7 million triangles on the ground and half that from the air, in 100 to 190 draws.

**Check after a change:** every doorstep (`footing()` in `walk.js` stands her on the highest stone under her feet, or she can be
held in a joint), the arrival over the sea, one place on foot (round the back too), the same place from the air, the
way in and the way back out, a phone held upright, and reduced motion.

**A Night of Lanterns** (1 Jan 2027, `world/src/island/lanterns.js`): while one is open, or with `?rehearse`, the whole island keeps one night with a full moon
over the lawn (the `lanterns` mood), in place of each place's own hour. Everyone's lanterns rise from the lawn before the Tree and settle over it, low enough
to be seen from the path and best seen from the air; yours rises from your hands. Near your face a lantern is drawn smaller, so it never becomes a wall.
