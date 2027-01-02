# The Crossing

**What it is.** The way from the Garden into the Cosmic Compass, in white on black. The Garden is drawn as a small planet, it shrinks to a point, and the point becomes a line, a sheet, space,
time, a tree of paths and a galaxy. Then Lull comes out of the dark, and its colours come in as you land. It plays by itself like a film (under three minutes) and every stop can be touched.
`world/crossing.html`, opened from the telescope in the Star Observatory and from the wheel of the visitor's ship.

Asked for by the team on 2 Jan 2027: a cinematic, interactive way in. The first version flew the visitor's ship through violet space; the team asked the same day for **no ship in it, and the simple
black and white of the original Dimension Viewer**. Keep it that way.

## The look

- Black (`#000`), white lines under two points thick, small white dots, a little still dust. No glow, no gradients, no colour. One picture at a time, and mostly still.
- Beside it a column of plain words: Roboto Mono for names and buttons, Inter for sentences, thin rules, and a ruler of ticks for where you are. Upright screens have the words below.
- **The one exception is Lull.** It arrives in black and white, and turns to its own colours in the last seconds.

## Rules

- **Words are our own and plain.** The idea of a journey through the dimensions comes from the Cosmic Compass's Dimension Viewer. None of its words, numbers, models or pictures are used here, and
  none may be added without written consent from the people who made it. What is said here is ordinary geometry and physics.
- **Every stop says what kind of thing it is**: Mathematics, Measured, An open idea, or An open question. Never let an open idea read like a measured one. Nothing here promises, heals or predicts.
- **No spoken words yet.** Lumina says nothing here. A line for Lumina needs the team's yes and a clip (`ui/voice/README.md`).
- **Nobody has to fly.** "Skip" is always there. "A calmer way" has no travelling camera, no streaks, no flash, a still picture instead of the film, and waits for you; it comes first for
  people whose device asks for less motion. Whoever has flown once gets a straight way to Lull on the first screen.
- **Nothing is counted or graded.** A stop goes on by itself if nobody touches it. What you choose at the tree of paths changes only the way you go.

## The stops (`world/src/crossing/words.js`)

| Stop | What you see | What your hand does |
|---|---|---|
| Garden | The real island from above, in dots like an old print, then the whole planet in lines | drag to look around it |
| 0 Point | The planet shrinks to one point | touch: rings and a chime |
| 1 Line, 2 Sheet, 3 Space | Each grows out of the one before | hold to grow it; then ripples, then turning it |
| 4 Time | Sun and eight planets, each with the thread it has drawn | drag to wind time. Order and pace are right, sizes and distances are not, and it says so |
| Paths | A tree of lines | choose one and travel along it |
| Whole | The same dots as a galaxy | hold to breathe in, let go to breathe out |
| Lull | The dots meet in a point, and Lull is there | step out onto Lull |

## How it is made

- `main.js` runs it: `wish()` says where the eye wants to be at each stop, `tick()` moves everything, the rest is hands and page.
- `lights.js`: the same crowd of dots (14,000; 7,000 on a phone) is moved on the graphics card from one shape to the next, and each shape has lines of an even thickness. `planet.js` draws the Garden.
  `picture.js` puts it on the screen with the film behind. Values are what the screen shows, 0 to 1. `sound.js` plays the score.
- **The score** was written for this page (`tools/crossing/score.py`). Six layers run together at 80 beats a minute and each stop lets more of them in; what you touch plays notes of the same scale.
- **The film** of the way in to Lull was filmed on Lull itself. An upright one is for phones. If it can't play, its still picture stands there instead.
- Saved: `garden-crossing-v1` (`{ flown: true }`). `?shot` stops the clock for pictures and tests (`window.__cross`). Tools: `tools/crossing/README.md`.

## Not tried yet

A real phone, Safari, Windows, a real graphics card. Nobody has listened to the score: its levels were set by measurement.
