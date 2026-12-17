# Garden places: design rules

Read this, then the place's own `design.md`, before building a place. The place's file wins over this one.
Cut down from Flint Engine's World Design Bible, Painted Themes, World Design and Image to Scene documents to what
a small place (a clearing or a room, 10 to 40 m) needs.

1. **The painting is the reference.** `art/<place>-room.webp` sets the layout, light and palette; `-path` sets the way in.
2. **One thing to walk toward**, in view from the first frame, with the path leading to it and nothing in between.
3. **Three depths:** near (within 2 m of the eye), the place itself, then woods, sky or hills lost in haze. Never an
   empty edge and never a wall.
4. **Four colour families and one held hour.** At most one accent besides.
5. **In the ground, not on it.** Stones sunk 10 to 20%, moss on their tops, a soft skirt at the foot. Trunks flare.
   Posts stand below the ground line. Odd counts, one big, the rest smaller.
6. **No plain shapes as finished things.** Trees are bent trunks with limbs and layered leaf cards lit by puffed
   normals; plants are painted cards and curved fronds; made things are turned, bent, stitched or worn.
7. **Every object has a job** in the activity or in the story of who sits here.
8. **Something always moves:** leaves, motes, flame, water. `prefers-reduced-motion` gets a still place and no glides.
9. **The activity is the site's own.** Same recordings, prompts and saved notes; no new meanings or claims are invented.
   Every action is also a real button, so keyboard and screen readers can do all of it.
10. **Small and quick.** Textures are painted in the page from a seed. Phones: one tap to act, no walking keys.

Check: from the path, from the seat, at phone size, and beside the painting.

Shared code: `world/src/places/kit.js` (paint, plants, stones, finish), `world/src/places/lumina.js` (her, standing in).
