# Your den and the gold coins

**2 Jan 2027 · trading with a friend (on `dev`, not live).** Asked for by the team: "trade items". See "Trading" below.

**1 Jan 2027 · the big build-out (on `dev`, not live).** Asked for by the team: far more to choose from, far more ways
to make it your own, and placing that anyone can do with one thumb. "Things people can buy" was read as bought with gold coins.

**23 Dec 2026 · first version.** Asked for by the team: a personal home garden everyone can decorate, full of what they have
made on the site, with coins earned by doing things there.

- **The den**: `world/den.html` (3D). **Its painted page**: `den.html` (your den's last picture, what lives there, your coins, nine
  dens to look round). Both work without joining.
- Names: **Your den** (a visitor may name theirs), **gold coins**, **den link**. Never "points", "score" or "level".

## What a visitor can do

1. **Decorate.** 549 things on fourteen shelves (93 of them free), 20 homes in three sizes, 10 places, gardens in three sizes, four
   seasons, times of day, weather and quiet sounds. Up to 500 things in a den.
   - **Build a house of your own** from the Building shelf: walls in six makes, windows, doors that open to whoever walks up, floors
     and upper floors, stairs, roofs, domes, chimneys. Pieces meet edge to edge by themselves.
   - **Make each thing your own:** any colour (or one of the sets that sit well together), a third colour for patterns, what it is made of,
     a pattern, the colour of its light, which way it leans, words on a sign, a picture of yours in a frame (kept in the browser only).
   - **Corners:** 20 handfuls already set out together, and your own to keep (24).
   - **Dens on the shelf:** up to eight kept, one for every mood.
2. **Put things down**, by finger, mouse or keys:
   - Drag from the basket to where it should go, or tap it and tap the ground. Things light on whatever is under them: a table, a
     shelf, a wall, an upper floor. What stands on a table goes with it.
   - Three round handles on the chosen thing turn, size and raise it. Two fingers twist and size it. On a computer: the wheel, R, arrows, Alt for
     no lining up, Ctrl+Z, Ctrl+D, Delete.
   - Fences, paths and walls are drawn in a line; flowers are strewn with a sweep.
   - **Several** chooses many to move, turn, colour or keep together. **Line up** joins and straightens. **Above** looks straight down.
     **Roof** lifts the roof off. Undo and redo go all the way back.
   - Anything not owned can be tried in place first.
3. **See what they have made.** Nine things grow by themselves, and only from something the visitor did: a flower bed (Herbarium), a
   pool of lights (moments), a dream tree (dreams at dawn), sun and moon stones (tended days), beds (intentions), a quest board,
   stars over a bowl (Observatory notes), a signpost (places found) and lanterns (friends). Tap one to read it again.
4. **Walk about** as Lumina or their own figure, inside the home too, with their familiar.
5. **Take a photo** (wide, square, or tall for a story) or hide the buttons and let the den turn slowly, to film it.
6. **Share a den link.** It holds the decorations, the den's name and any words on its signs; never pictures of yours. Nothing written or kept goes into it.

## Coins: the rules

- **Only for doing, never for how well.** Coins look at *whether* something was kept, never at what it says.
- **Never sold, never taken away, never run out.** (A friend may be given some, in a trade both said yes to.) No streaks, and nothing is lost by staying away. Letting an intention go is
  worth the same as its bloom.
- **No promises.** The site says nothing about discounts or money. The plan for store codes is in the team's
  private documents. When it opens: keep it small, because coins live in the visitor's browser and can be edited.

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
| Find a place on Lull (`world/lull.html`) | 10 | each place once |
| A lost coin on Lull | 3 | five a day |

Familiars have things too: hats, scarves, packs, wings, marks and small magic, on `world/familiar-look.html`. They are owned as `fam-<part>-<piece>` with the same
coins (`ITEMS` in `world/src/places/familiar-kinds.js`), anything can be tried on first, and they aren't traded.

Finishing a place's task on Lull also puts one thing in the den, free (`gift` in `world/src/lull/places.js`).

The everyday ones stop at 60 coins a day. Someone who already keeps things here is thanked for them once, with up to 300.
Pieces cost 5 to 400, homes 40 to 200 (roomy 60, grand 120 more), places 60 to 160, bigger gardens 80 and 160, skies and weather 10 to 40. What is bought is owned for good, as
many copies as wanted. Locked things can be tried in place first.

## Trading

`trade.html`: two people each lay den things and coins on a table, or nothing at all (a gift). Nothing changes hands until both say yes.

- **The ways in:** a friend in the list; a link for anyone (`trade.html?t=...`, the first to open it has the other seat); "Trade" in a friend's menu in
  Garden Chat; "Trade" beside a person in any 3D place where people walk together; the den's "Mine" tab and purse. Over a page or place it opens as a panel
  (`GardenTrade.open`).
- **The rules:** up to 12 things and 500 coins from each. Any change takes back both yeses, and a yes waits a moment after a change. A last look shows
  both halves in words. A made trade can't be taken back. They need not be there at the same time: a table waits seven days.
- **What can be traded:** anything brought home with coins (`world/places/den/things.json`). Not the free things, homes, places, skies or gardens. Giving away your last one
  takes it out of your den, also from the dens on the shelf. A second one is a spare to give again. Something given away can be bought again.
- **Never lost, never in two hands.** The table is one object on the room server (`server/src/trades.js`): the second yes makes the trade in one write, and both
  browsers write the same answer into their own ledger, once. What a yes would give is set aside first, and can't be spent. If the line or the page goes, the next page
  with coins on it asks what came of it.
- **What it can't promise.** What someone owns is kept in their own browser, and the server takes their word for it. Opening an old Garden file, or using one Garden in two browsers,
  can bring back something given away. That is fine for play coins and is a reason never to let coins or things be worth money.

## Your ship

**2 Jan 2027 (on `dev`, not live).** Asked for by the team: a spacecraft everyone can customize, big enough to walk about in, to the den's level.

- **One engine, two homes.** `world/ship.html` has `data-site="ship"`; `world/src/den/site.js` is the switch and `den/place.js` picks the den's homes and land or the ship's
  hulls and sky. Placing, painting, walking, buying, photos and links are the same code, so a change to them reaches both: **check both pages.** The den's words become the ship's in `den/words.js`.
- **What differs:** the basket's Home and Garden parts are **Ship** (hull, size, decks, rooms, wings, drive, figurehead, colours, floors) and **View** (eight views, light, drifts, sound).
  The **wheel** sets a course and the **hatch** leads out. Seen from outside, the near walls are let down; **From outside** puts the roof on.
- **The files:** `world/src/ship/hulls.js` (the eight hulls, from `{ A, B, bow, stern, top ... }`), `skin.js` (walls with window holes), `aboard.js` (what is solid, which walls show), `bridge.js`
  (Ship, View, wheel, hatch), `space.js` (views), `parked.js` and `helm.js` (the ship outside, for Lull and the crossing), `den/aboard.js` (its furniture, which the den has too).
- **Coins:** furniture is owned once for both. Hulls, sizes, wings and views are bought as `ship-<kind>-<id>`, and are never traded.
- **Saved** in `garden-ship-v1` (with `-picture-`, `-kept-` and `-met-`), and carried in the Garden file. A ship link carries a version of its own; old den links still open.
- **To add a hull or a view:** add it at the end of its list (links count on the order), then `node tools/den/thumbs.mjs ships`.

## How it is built

| File | What |
|---|---|
| `world/src/den/catalog.js` | the shelves (`CATS`), the colours and palettes, `piece(...)`; the order of pieces is lasting (links use it) |
| `world/src/den/{grow,outdoors,indoors,wonders}.js` | the first 215 pieces, each a few lines of code |
| `world/src/den/{building,walls,rooms,gardens,marvels}.js` | the next 334: the building kit; things for walls; rooms; gardens and water; lights, creatures and wonders |
| `world/src/den/ways.js`, `sets.js` | how older pieces join, run in a line or strew; the ready-made corners |
| `world/src/den/hold.js`, `hands.js`, `grip.js` | where a held thing goes (surfaces, joining, lining up); mouse, touch and keys; the round handles |
| `world/src/den/look.js`, `sheets.js`, `pour.js`, `sounds.js` | the panel for one thing; the basket's pictures; drawing many things quickly; quiet sounds |
| `world/src/den/build.js`, `stage.js` | shaping and painting a piece; standing it in a scene, its lamps and small movements |
| `world/src/den/homes.js`, `land.js` | the homes; the places, seasons, hours and weather |
| `world/src/den/made.js`, `kept.js` | what the visitor has made, in 3D; and counted, for the painted page |
| `world/src/den/state.js` | what is saved, the den everyone starts with, den links |
| `world/src/den/den.js`, `panel.js`, `tones.js` | the place itself, what sits over it, its small sounds |
| `world/src/den/door.js` | `makeDenDoor()`: the den's front door, for the 3D Garden |
| `ui/garden-coins.js` | `GardenCoins`: the ledger, the thank-you, `give`, `buy`, `spend`, `ways` (on every painted page) |
| `den.{html,css,js}` | the painted page |
| `trade.{html,css,js}`, `ui/trading.js`, `ui/garden-trade.js` | the table's page; what keeps the table and the ledger in step; the panel over other pages |
| `tools/den/` | `thumbs.mjs` draws the basket's pictures; `things.mjs` writes the names and prices the trading table reads; `shows.mjs` sets out and photographs the nine example dens |

**Adding a piece:** add a `piece('id', 'A name', 'shelf', price, { a, b, ... }, (b) => { ... })` at the **end of `marvels.js`** (the last file
of pieces; `ways.js` adds none), never in the middle: a den link stores a piece by its place in the list. To retire one, mark it `gone: true` and leave
it there. Options: `a`, `b` (colours), `two` (both can be changed), `small` (stands on tables), `top` (things stand on it at this
height), `solid` (how wide it is to walk round), `pass`, `flat`, `hang`, `tall`. `ends`
(where it joins), `run` (drawn in a line), `strew`, `looks`, `wall`, `kit`, `deck` (can be stood on), `rise` (stairs), `door`, `says`, `frames`.
Then run `node tools/den/things.mjs` and `node tools/den/thumbs.mjs <shelf>` (site served on port 8099).

**Adding a way to earn:** call `GardenCoins.give('an-id-given-once', 5, 'why, in a few words')`, or teach `due()` to notice something kept.
**A hidden coin elsewhere:** `GardenCoins.find('place-name-2026-12-24')` gives 3, once for each id. The island's seven are in
`world/src/island/coins.js`: 36 hiding places, seven of them each day, the same for everyone, most to be reached by flying.

Saved in the browser: `garden-den-v1` (the den), `garden-den-picture-v1` (its last picture), `garden-den-met-v1` (has read the welcome), `garden-den-kept-v1` (dens on the shelf),
`garden-den-sets-v1` (corners of their own), `garden-den-pictures-v1` (pictures for frames), `garden-den-lately-v1` (things used lately),
`garden-den-neat-v1` (lining up on or off),
`garden-coins-v1` (what was given and spent, with ids and days; `trades` made and what is set `aside`),
`garden-trades-v1` (the tables that are still open). All travel in the Garden file. When two Gardens are joined, the
fuller den stays, and a thing bought in both is paid for once.

Check a view without the loop: `world/den.html?step` puts the den in `window.__den` (`step(dt, n)`, `load(den)`, `develop(w, h)`).

## Not done yet

- Trading was tried with two browsers on one computer: not yet between two homes, on a real phone or in Safari.
- Friends cannot walk in one den together, or leave something there. The link shows a den as it was when it was sent.
- Tried in Chromium at desktop and phone sizes only: not Safari, Windows or a real phone.
- Trees and flowers a visitor places do not change with the season; the ones around the den do.
- Ideas that build on it (your garden's song, a year in one minute, open-door dens) are in `FEATURE-IDEAS.md`.
