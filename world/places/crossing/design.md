# The Crossing

**What it is.** The way from the Garden into the Cosmic Compass. You stand at the wheel of your own ship as your own figure, lift off from the Great Tree, see the whole Garden as one small
planet, and fly to Lull. On the way one point of light becomes a line, a sheet, space, time, a tree of paths and a galaxy. It plays by itself like a film (about three minutes) and every stop
can be touched like a toy. `world/crossing.html`, opened from the telescope in the Star Observatory.

Asked for by the team on 2 Jan 2027: a cinematic, in-flight, interactive way in, at the level of the intro film.

## Rules

- **Words are our own and plain.** The idea of a journey through the dimensions comes from the Cosmic Compass's Dimension Viewer. None of its words, numbers, models or pictures are used here, and
  none may be added without written consent from the people who made it. What is said here is ordinary geometry and physics.
- **Every stop says what kind of thing it is**: Mathematics, Measured, An open idea, or An open question. Never let an open idea read like a measured one. Nothing here promises, heals or predicts.
- **No spoken words yet.** Lumina says nothing here. A line for Lumina needs the team's yes and a clip (`ui/voice/README.md`).
- **Nobody has to fly.** "Skip the flight" is always there. "A calmer flight" has no travelling camera, no streaks, no flashes, still pictures instead of films, and waits for you; it comes first for
  people whose device asks for less motion. Whoever has flown once gets a straight way to Lull on the first screen.
- **Nothing is counted or graded.** A stop goes on by itself if nobody touches it. What you choose at the tree of paths changes only the way you fly.

## The stops (`world/src/crossing/words.js`)

| Stop | What you see | What your hand does |
|---|---|---|
| Lift | The wheel, then the real island falling away | leans the ship |
| Garden | The island becomes a planet (the picture on top is the real island from above) | drag to look around it |
| 0 Point | The planet shrinks to one light | touch: rings and a chime |
| 1 Line, 2 Sheet, 3 Space | Each grows out of the one before | hold to grow it; then ripples, then turning it |
| 4 Time | Sun and eight planets, each with the thread it has drawn | drag to wind time. Order and pace are right, sizes and distances are not, and it says so |
| Paths | A tree of lights | choose one and fly along it |
| Whole | The same lights as a galaxy | hold to breathe in, let go to breathe out |
| Lull | The lights meet in a point, and Lull is there | step out onto Lull |

## How it is made

- `main.js` runs the flight: `wish()` says where the eye and the ship want to be at each stop, `tick()` moves everything, the rest is hands and page.
- `lights.js`: the same crowd of lights (17,000; 8,000 on a phone) is moved on the graphics card from one shape to the next. `picture.js` draws it all with a wide range of light, a bloom and the
  films behind. `planet.js` is the Garden from above. `sound.js` plays the score.
- **The score** was written for this page (`tools/crossing/score.py`). Six layers run together at 80 beats a minute and each stop lets more of them in; what you touch plays notes of the same scale.
- **The films** were filmed from the real places: the lift-off on the island, the way in on Lull. An upright pair is for phones. If one can't play, its still picture stands there instead. If the island
  changes a lot, film it again and take `island.webp` again: the last picture of the lift and the planet must match, because one turns into the other without a cut.
- **The sky** is Lull's own (`sky.webp`), so the stars you fly through are the ones you stand under.
- **The ship** comes from `world/src/ship/` (`makeParkedShip`, `makeHelm`), with its own materials. Until it is there, the flight goes without it: the films fill the whole window.
- Saved: `garden-crossing-v1` (`{ flown: true }`). `?shot` stops the clock for pictures and tests (`window.__cross`). Tools: `tools/crossing/README.md`.

## Not tried yet

A real phone, Safari, Windows, a real graphics card. Nobody has listened to the score: its levels were set by measurement.
