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
10. **Small and quick.** Textures are painted in the page from a seed. The seat needs no walking: one tap to act.
11. **Two ways to be there.** You sit (the first button), or you walk it as Lumina (the second, loaded only when asked
    for). Everything in the place works either way. So build it solid all round: steps of 30 cm at most, ways through at
    least 80 cm wide, and no bare back to anything she can walk behind. `roam` in the place's file says where she starts
    and how far she may go; mark a mesh `userData.pass` if she should pass through it.

12. **It also stands on the island** (`world/index.html`, notes in `island/design.md`). Every place is seen there from the
    ground and from the air, so its back and its roofs count too. The path in is also the path out (`out.js`).

Check: from the path, from the seat, walking (round the back too), at phone size, beside the painting, and on the island.

After changing a place, bake it again and commit `world/island/`:
`cd tools/island && npm install && node bake.mjs <place>` (under a minute; without a name it makes everything, two minutes).
Then take its picture for the doorways: `node tools/shots/shoot.mjs vistas:<place> isle:isle-<place>`.

Shared code in `world/src/places/`: `props.js` (the workshop: walls, arches, trees, lamps, water, cloth, small things),
`living.js` (grass that bends and lies down underfoot, flowers with petals, falling petals, butterflies), `kit.js` (paint,
stones, finish), `visit.js` (the page round a place: seat, buttons, panels, walking), `walk.js` (walking as Lumina or
yourself), `out.js` (the path back to the island), `lumina.js` (her, standing in).

Writing a paint (a shader) of your own: hand colour and light from corner to corner as `centroid varying`, and never raise a
number that can fall below zero to a power (`pow(max(x, 0.0), n)`). Otherwise small leaves and petals leave black specks.
