# Your den and the gold coins

**23 Dec 2026 · first version.** Asked for by the team: a personal home garden everyone can decorate, full of what they have
made on the site, with coins earned by doing things there.

- **The den**: `world/den.html` (3D). **Its painted page**: `den.html` (your den's last picture, what lives there, your coins, five
  dens to look round). Both work without joining.
- Names: **Your den** (a visitor may name theirs), **gold coins**, **den link**. Never "points", "score" or "level".

## What a visitor can do

1. **Decorate.** 215 pieces in nine baskets (57 of them free), each in 32 colours, turned, sized, raised, stacked on tables and copied.
   Eight homes, six places to stand them, four seasons, six times of day (or the hour it really is) and seven kinds of weather. Up to
   240 things. Undo, redo, lift the roof off, start again.
2. **See what they have made.** Nine things grow by themselves, and only from something the visitor did: a flower bed (Herbarium), a
   pool of lights (moments), a dream tree (dreams at dawn), sun and moon stones (tended days), beds (intentions), a quest board,
   stars over a bowl (Observatory notes), a signpost (places found) and lanterns (friends). Tap one to read it again.
3. **Walk about** as Lumina or their own figure, inside the home too, with their familiar.
4. **Take a photo** (wide, square, or tall for a story) or hide the buttons and let the den turn slowly, to film it.
5. **Share a den link.** It holds only the decorations and the den's name. Nothing written or kept goes into it.

## Coins: the rules

- **Only for doing, never for how well.** Coins look at *whether* something was kept, never at what it says.
- **Never sold, never taken away, never run out.** No streaks, and nothing is lost by staying away. Letting an intention go is
  worth the same as its bloom.
- **No promises.** The site says nothing about discounts or money. The plan for store codes is in `SHOP-AND-CAMPAIGN.md`,
  "Coins and store discounts". When it opens: keep it small, because coins live in the visitor's browser and can be edited.

| Thing | Coins | Most |
|---|---|---|
| Come home to the den for the first time | 100 | once |
| Tend a dawn or a dusk | 10 | each once |
| Press a flower / leave a moment / write to the stars | 5 | 3 / 3 / 2 a day |
| Plant an intention; its bloom, or letting it go | 8; 12 | |
| Finish a quest of your own | 10 | |
| Find a new place | 10 | each place once |
| Your character; your familiar's name; your first friend | 15; 10; 15 | once |
| The lost coin in the den | 5 | one a day |
| A lost coin on the island (the 3D Garden) | 3 | seven a day |

The everyday ones stop at 60 coins a day. Someone who already keeps things here is thanked for them once, with up to 300.
Pieces cost 5 to 180, homes 50 to 150, places 60 to 120, the northern lights 40, falling stars 30. What is bought is owned for good, as
many copies as wanted. Locked things can be tried in place first.

## How it is built

| File | What |
|---|---|
| `world/src/den/catalog.js` | the shelves (`CATS`), the 32 colours, `piece(...)`; the order of pieces is lasting (links use it) |
| `world/src/den/{grow,outdoors,indoors,wonders}.js` | the pieces, each a few lines of code |
| `world/src/den/build.js`, `stage.js` | shaping and painting a piece; standing it in a scene, its lamps and small movements |
| `world/src/den/homes.js`, `land.js` | the homes; the places, seasons, hours and weather |
| `world/src/den/made.js`, `kept.js` | what the visitor has made, in 3D; and counted, for the painted page |
| `world/src/den/state.js` | what is saved, the den everyone starts with, den links |
| `world/src/den/den.js`, `panel.js`, `tones.js` | the place itself, what sits over it, its small sounds |
| `world/src/den/door.js` | `makeDenDoor()`: the den's front door, for the 3D Garden |
| `ui/garden-coins.js` | `GardenCoins`: the ledger, the thank-you, `give`, `buy`, `spend`, `ways` (on every painted page) |
| `den.{html,css,js}` | the painted page |
| `tools/den/` | `thumbs.mjs` draws the basket's pictures; `shows.mjs` sets out and photographs the five example dens |

**Adding a piece:** add a `piece('id', 'A name', 'shelf', price, { a, b, ... }, (b) => { ... })` at the **end of the last file imported
in `index.js`**, never in the middle: a den link stores a piece by its place in the list. To retire one, mark it `gone: true` and leave
it there. Options: `a`, `b` (colours), `two` (both can be changed), `small` (stands on tables), `top` (things stand on it at this
height), `solid` (how wide it is to walk round), `pass`, `flat`, `hang`, `tall`. Then run `node tools/den/thumbs.mjs` (site served on port 8099).

**Adding a way to earn:** call `GardenCoins.give('an-id-given-once', 5, 'why, in a few words')`, or teach `due()` to notice something kept.
**A hidden coin elsewhere:** `GardenCoins.find('place-name-2026-12-24')` gives 3, once for each id. The island's seven are in
`world/src/island/coins.js`: 36 hiding places, seven of them each day, the same for everyone, most to be reached by flying.

Saved in the browser: `garden-den-v1` (the den), `garden-den-picture-v1` (its last picture), `garden-den-met-v1` (has read the welcome),
`garden-coins-v1` (what was given and spent, with ids and days). All travel in the Garden file. When two Gardens are joined, the
fuller den stays, and a thing bought in both is paid for once.

Check a view without the loop: `world/den.html?step` puts the den in `window.__den` (`step(dt, n)`, `load(den)`, `develop(w, h)`).

## Not done yet

- Friends cannot walk in one den together, or leave something there. The link shows a den as it was when it was sent.
- Tried in Chromium at desktop and phone sizes only: not Safari, Windows or a real phone.
- Trees and flowers a visitor places do not change with the season; the ones around the den do.
- Ideas that build on it (your garden's song, a year in one minute, open-door dens) are in `FEATURE-IDEAS.md`.
