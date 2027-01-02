# Technical guide · how the Garden is built

> Moved from the top-level README on 18 Dec 2026. Paths below are from the repository root.

Static site. Unzip it and double-click index.html, or serve the folder:

    python -m http.server 8000      # then http://localhost:8000/

Both work, including the 3D map and the star sky. When opened from disk the map loads its ground
painting from ui/world-tex.js (the same image as a data URL), because browsers block image files from
WebGL on file://. Add ?flat to map.html to force the painted 2D map.

## Soft layers and the first visit (23 Dec 2026)

**The paintings.** A scene is one of the Garden's own paintings parted into four layers, `art/layers/<scene>-0..3.webp`,
back to front. Each layer melts into the one behind it, with no outline, and at rest the four add up to the painting.
`GardenLayers.mount(host, scene, options)` in `ui/layers.js` lays them over the flat painting, which stays underneath, so
a missing file costs only depth. They lean with the pointer, drift a little by themselves, and come forward when someone
walks in. Anyone who asks for less motion or less data gets the flat painting. They are used for the arch and the Quiet
Grove (`index.html`), the opening, the desk behind the Atlas, the home page's galleries, and the entrance and room of all
13 places (`ui/journey.js`, where the layers, the painted doorway and the hotspots share one box, so everything lines up at
any size). `walk` steps forward into the picture and `pass` slides the scenery across, nearest quickest.
`GardenTrail.spot` in `ui/paths.js` says where the way in is on each place's painting.

**Parting one.** Rough outlines live in `tools/layers/scenes.json`, in % of the picture. Then:

    pip install opencv-contrib-python-headless numpy pillow
    python tools/layers/cut.py <scene>

The script moves each outline on to the painted edge, by up to 2% across and 4% down, so keep an outline at least that
far from small things such as a lantern, or they are cut in two. It invents nothing: what a nearer layer hides is filled
with the colours beside it. A scene with people in it takes a `"hair"` value: the outlines grow by that much and what lies
behind each head is cleaned, so no hair is seen twice when the layers part. When a painting in `art/` changes, part its scene
again. `"shade"` sets how dark the shade behind a layer is: 0 for things seen against the sky, where it would show as a dark rim.

`tools/layers/yours.py` puts together the pictures under "Make it yours" that no painting covers (the Wardrobe, walking
together, an AI familiar): the site's own figures and familiars, photographed on a clear ground from `tools/shots/`, in the
site's own 3D vistas. `art/yours/mirror.webp` is a photograph of `world/character.html`. The fox at the arch is
the Garden's own (`art/fox/guide.webp`), parted by `tools/layers/fox.py` so its tail, head and paw can move.

**The first visit.** The arch leads someone new to `index.html#story`, `#story-2` and `#story-3`, then `atlas.html`, then
`map.html`. Each page has its own address, so Back works. `garden-storybook-v1` (`{ read, atlas }`) remembers the visit:
after it the arch goes straight to the map, the Atlas shows "This is your Atlas" only once, and the map suggests the Atlas
to anyone who hasn't met it. Someone who already keeps things here skips all of it. The first line written in the Atlas is
kept in `atlas-reflection-pool-v1` like any other. Old addresses (`#grove`, `#welcome`) still work, and Lumina's welcome
plays at `index.html#meet-lumina`. These three pages carry `class="g"` on `<html>`, so the shared look is on from the
first frame; other pages wait for `ui/garden-ui.js` to add it.

## Buttons (23 Dec 2026)

`ui/buttons.css` sets every button in one place. Root pages link it and `world/garden.css` imports it for the 3D pages.

- **The words**: EB Garamond 600 in sentence case, with no letter-spacing and no shadow on the letters. Nothing scales or
  shifts a label on hover, because moving text is redrawn blurred and then snaps.
- **The shape**: one soft pill lit from above. No rings, no borders. Hover, press and rest differ only in light
  (`--btn-lit`, `--btn-down`, `--btn-rest`).
- **Three kinds**: gold for the one main thing in a view, green beside it, quiet over a painting. The shared classes are
  `.button`, `.button.gold` (or `.primary`), `.quest-button` and `.g-btn`. A page's own controls take the `--btn-*` values
  instead of writing their own.
- **Signs are drawn, not typed**: `<i class="i-back" aria-hidden="true"></i>` and `i-next`, `i-up`, `i-down`, `i-out`,
  `i-close`, `i-sun`, `i-moon`, `i-book`. Anything that folds open gets a drawn arrow by itself. Larger icons come from
  `ui/quest-icons.js`: `<span data-qk-ico="moon">` on pages with `ui/quest-kit.js`, and a name in a place's `objects` list
  in `ui/journey.js` for the spots on the map's paintings.
- **Explore's rooms** share a frame: `room-lead` for the first line and `room-acts` for the row of buttons, with one gold.
- **3D pages**: `quietFocus` (`world/src/places/visit.js`) moves the keyboard to a button without drawing a ring round it.
- **`herbarium.html`** allows no outside style sheet, so it carries its own copy of the button values and a small cut of the
  font. Change both together.

`ui/garden-ui.js` gives opaque boxes the framed panel with corner flourishes; put `g-noglass` on a box that should stay plain.
Check buttons at 100%, 125% and 150% zoom: thin lines and small capitals break up at the sizes in between.

## One look on every page (2 Jan 2027)

- **Letters.** Page titles, the wordmark and the small line above a title (the kicker) are Cinzel; page titles are weight 400. Everything else is EB Garamond. In `ui/garden-ui.css`,
  `--g-serif` is EB Garamond and `--g-sans` is the same letters drawn 12% larger for small print ("Garden Small"). Don't add another typeface. `world/crossing.html` is the one exception.
- **Story pages** don't load the shared top bar. They carry `<html class="story">` and load `ui/story.css` last. `st-ground` plus one of `st-pool`, `st-water`, `st-labyrinth`,
  `st-moonlit`, `st-self`, `st-grove` on the body puts a dark painting behind. The emblem in their small row of links (`ui/compass.js`) goes home.
- **A page with no painting of its own** takes `class="g-ground g-ground-library"` (or `-fire`, `-maze`, `-self`) on the body, from `ui/garden-ui.css`. Write a new one there, not as an
  inline `url()`: a picture address inside a custom property is read from the style sheet's folder.
- **Links in text** get their colour from `ui/garden-ui.css` unless a page sets one.
- **Lumina on phones** checks what is under her when scrolling stops and gets `.g-lean` if it is a button or a field (`ui/garden-ui.js`).
- **Gold** marks the one main action in a view. "Leave 3D" is `.gbtn quiet`.

## Your den and gold coins (23 Dec 2026)
`world/den.html` is a 3D page of its own, built on the places' shared kit (paint, walking, companion, finish). Everything in it is made
in code; its only pictures are the basket's, one sheet a shelf, fetched when the shelf opens (`world/places/den/pics/`). While nobody is decorating, what stands still is poured into a few
meshes, and six lamps at most (three on a phone) are lent to whatever glows nearest. `den.html` is its painted page and where a
browser without WebGL goes. `ui/garden-coins.js` is loaded by `ui/garden-ui.js` on every painted page; it notices what has been
kept, so no other script has to know about coins. The rest is in `docs/DEN-AND-COINS.md`.

## What the Garden gives back (31 Dec 2026)

`roots.html` is plain HTML with `roots.css`; `roots.js` fills in only what changes, from `roots-data.js`. An object in a painting links here with
`roots:<section>` (`objects` and `act()` in `ui/journey.js`). A signpost is
`<a class="g-sign" href="roots.html#bees"><i data-i="bee" aria-hidden="true"></i><span><b>Lead.</b> Line.</span></a>` (icons: leaf, seed, bee, home; end of
`ui/garden-ui.css`). Keep it to one on a page, at the end, never over anything.

## Take part (1 Jan 2027)

`take-part.html` and `projects.html` are plain HTML; `take-part.js` fills in the ways (`ways-data.js`) and projects (`projects-data.js`). `join-in.html?way=land`
starts with a way chosen, and `&program=seed` remembers which program someone asked about. A half-written form stays in the tab (`garden-take-part-draft`, sessionStorage).
It goes to the desk named in `desk-data.js`, and the browser keeps a private key to it, so someone can see it or take it back (`#sent`). The desk: `desk/README.md`.

## The open books (23 Dec 2026)

The scripts in `tools/book/` make every picture here: the paper, the covers and the hollow are drawn in code, and everything
else is cut from the Garden's own paintings. Run one again only when the painting it reads changes.

- **`GardenBook(el)`** (`ui/book.js`, `ui/book.css`): an open book with bookmarks, for the opening (`index.html#story`) and
  the Atlas. `turn(spread)` turns a real curling page, `open()` swings the cover open, and `wake()` lets a book already lying
  open in a painting come to life. Asked for while a page still turns, it hurries that one and then turns to the last thing
  asked for. Animations wait for a slow picture instead of skipping. The turning leaf is cut into strips on whole pixels, each
  lying a little over the last with the start of its own sheet on top, and carries plain paper under its painted paper, so
  no line runs down it and no words show through. Its copies have no ids: place labels by where they stand, not by id. `bind.py` draws the pages and cover, `ink.py` the small
  ink drawings, `tiles.py` the Atlas's tiles.
- **The Atlas** (`atlas-sheet.js`, `ui/atlas.css`): the first spread is the dashboard, each chapter is a spread with its own
  address (`#pool`, `#keep` ...). It only reads what is kept, apart from the line written on its first page.
- **`GardenWisp`** (`ui/wisp.js`): a guided tour of any page. It flies to each stop, scrolls there, dims everything else and
  says one line. Its words are the wisp's, not Lumina's, so they have no voice clips.
- **`GardenPopbook`** (`ui/popbook.js`, pieces in `ui/popup-pieces.js`): the map as a pop-up book in plain CSS 3D, no WebGL.
  `popup.py` cuts the places out of the map painting, `desk.py` clears the painted book off the writing desk
  (`art/atlas-room.webp`) so the pop-up book can lie there. The cover opens once in a visit
  (sessionStorage `garden-map-opened`). `map.html?3d` still opens the 3D map. A visit that starts inside a place
  (`map.html#arrive-pool`) shows that place's painting from the first moment (`w-inside`).
- **`GardenGallery(host, items)`** (`ui/gallery.js`): one thing at a time in a hollow cut into the page (`niche.py`), used
  twice on the home page. It moves on by itself every nine seconds, waits for the mouse, the keyboard, the pause button or
  when out of sight, stops once someone uses it by touch, and never starts for anyone who asks for less motion. Without
  scripts the "Make it yours" list is plain links.

**Photographs.** Real ones live in `art/photos/`, apart from the paintings, each credited in `world/CREDITS.md` and on the
page that shows it. `tools/photos/sessions.py` cuts the two beside the sessions (home page and `services.html`).
`tools/photos/roots.py` cuts the five in `roots.html`.

## What's new
- **Your place in the Garden, as a living page (19 Dec 2026, asked by the team)**: profile.html is now two columns
  (one on phones): your **card** (exactly what others see, with your familiar on the corner of your picture and
  "What others see" folded under it as tap-on, tap-off chips; only things you have chosen get a chip) beside
  **Today in your Garden** (`GardenToday.invitations`, up to three, a leaf on what is kept), **What you carry**
  (`GardenToday.inventory`), three lanes (You, Your days, Together) whose lines follow what you have (a dressed
  figure, a familiar's name, a bonded AI familiar), then **Your friends** (faces from ui/friends.js, each opening
  your private chat) and **Keep your Garden**. Quieted people and Forget me are folded at the foot. No new
  storage; the page only reads. Styles are at the end of profile.css (the older `.pf-plaque`/`.pf-tile` rules stay
  for u.html and first-steps.html).
  The same pass elsewhere: hearth.html and familiar.html carry their own links under the heading (`.g-also` in
  ui/garden-ui.css) instead of in the top bar, where phones never showed them; My Character drops its second
  Daily Tending button; Daily Tending no longer scrolls sideways (a hidden field kept a text box's width).
- **One top bar on every page (19 Dec 2026, asked by the team)**: wordmark · quick links (Map, Atlas, Daily Tending) ·
  sound · Menu · you (your picture, or the gold Join). Everything in the bar is 40px tall with 8px between. Sound is
  a round icon button (its words are in its tooltip; a small cross when off) and steps out of the bar under 360px,
  where it stays in the Menu and beside Lumina. Character left the quick links (your picture and the Menu lead
  there); the home bar's Enter is hidden (the door and the big way buttons do that job). A page's own row of
  buttons hides any that repeat the bar (map, atlas, tending, profile): the rule is in ui/compass.css. Every page
  that uses garden-ui.js now also loads ui/compass.css + ui/compass.js (the 404 page by absolute paths, which makes
  its links absolute). Bar styles: "the top bar" at the end of ui/garden-ui.css and the `#waylinks` rules in
  ui/compass.css. The Menu's **Take part** group (The Garden Shop, Grow the Garden 2027) lists a page only once it
  answers on the site (`soon()` in garden-ui.js); when both are live, move them into `groups()` and drop the check.
- **Your first steps, and a way in from everywhere (19 Dec 2026)**: first-steps.html (+first-steps.js/css) is the
  sign-up path, seven unhurried steps that each use what already exists: you (`GardenProfile.joinForm`), your figure
  (the Wardrobe, and `walker` in garden-character-v1), your familiar (`familiar` in the same), the Garden Bell and
  the Home Screen (`GardenApp.state/open`; the Bell's switches stay on hearth.html#bell), your friend
  link (ui/friends.js `myHandle`), an AI familiar (familiar.html) and Save my Garden file. Every step can be left
  for later; a step with something kept wears a small leaf and nothing is counted. It keeps only where you were
  (localStorage `garden-first-steps-v1`: `{ at }`) and takes `?back=` like profile.html.
  Since 31 Dec 2026 `joinForm` asks someone new only for a name (picture and colour are picked, and folded under a summary),
  and a *Join* link opens `openJoin` on the page you are on. A `?circle=` link walks someone who has joined straight in.
  ui/garden-ui.js puts **your picture** (to profile.html) or **Join** (to first-steps.html) in every top bar
  (`youChip`, read straight from garden-profile-v1), and on the small story scenes ui/compass.js adds the same as
  "You" / "Join". The menu is grouped Find your way, Wander the Garden, Your own pages, Together, Sessions & play;
  the home page has a "Make it yours" section and profile.html an "Around your Garden" set of tiles.
  **Names, so two things never share one**: *The Wardrobe* is your own 3D figure (world/wardrobe.html) and
  *Lumina's looks* is her gowns for each room (wardrobe.html); a *familiar* is the garden friend on the Character
  page and an *AI familiar* is someone's bonded AI agent; *The Campfire* is the tune-and-story scene
  (campfire.html) and *The Campfire Circle* is Garden Chat's open room; *Daily Tending* links from the home page,
  map and menu go to tending.html, which offers the one-question-at-a-time path.
- **The Wardrobe: your own low-poly figure (19 Dec 2026)**: world/wardrobe.html (+wardrobe.css,
  world/src/places/wardrobe.js), linked from the Character page and the Mirror Bower. Begin from 14 ready-made
  looks, one for each place, then change build, skin, ears, face, eyes, brows, nose, mouth, lips, marks, beard, glasses,
  19 hair styles and colours, 14 Garden outfits, their three colours (or a set of three) and what is stitched along the edges, hats,
  earrings, things to carry, cloak, wings, satchel, scarf and glow; the figure stands, walks, runs, jumps and waves while you choose.
  "Keep this look" saves it with the character (garden-character-v1: `avatar`, up to 8 `looks`, and
  `walker: 'self' | 'lumina'`) and keeps the painted look in step; "Use as my picture" makes a small portrait
  for the Garden profile (pic 'photo'). The figure is world/src/places/avatar.js `makeBody(model, skeleton)`,
  painted parts skinned to the starter man's 65-bone skeleton so every clip plays on it unchanged;
  the choices are world/src/places/avatar-kinds.js. Check sheet: tools/shots/avatars.html (shots set "people").
  The Mirror Bower's glass shows the kept figure alive (a small picture drawn each frame in `before`), in place
  of the painted cameo.
- **The figures, modelled smooth (31 Dec 2026)**: avatar.js now makes each part as smooth sheets with painted canvas skins.
  `avatar-form.js` holds the tools (a `Form` collects sheets, tubes and small shapes, `patches` the small painted squares worn things are cut from), `avatar-head.js` the
  face, ears, hair and beards, `avatar.js` the body, clothes and everything worn, `avatar-kinds.js` the lists. `makeBody(model, skeleton,
  { fine })`: 1 is the full figure (40 to 65 thousand triangles, hair the most of it), 0.5 about half (friends, people.js), 0.6 on phones
  (self.js) and in the Wardrobe's small pictures. A new field needs a line in `AVATAR_KEYS` (ui/character-model.js) and, for friends to see it,
  in `FIG2` (ui/src/garden-profile.js, then rebuild its bundle); its default must look like what people had before.
  **The head** is a bare round skull (`round`) with the face standing out from it (`feature`); hair, ears, glasses and hats are all placed from the
  skull, so change its shape in `headShape` and look at every hat and hair style after. The light falls on a face half as sharply as it is shaped (`soft`).
  **The Wardrobe's pictures** (`snapshot`, `tile`, `develop` in wardrobe.js) are taken of a second figure standing in a small scene of its own,
  one at a time, only those on the screen, once the figure has been still for a moment. **Checks**: tools/shots/avatars.html also takes
  `?hairs` (every hair style, or `?hairs=bun,locs`), `?face` (close up; judge a face from the front, turned and from the side, `&turn=0.7`), `?vary=mouth:smile,grin&on=sun` (one look with each), `?with={"held":"book"}`, `?fine=0.5` and `?check&every=11` (one point in eleven).
- **Clothes that move with the body (19 Dec 2026)**: a design pass on the Wardrobe figures (avatar.js), because
  skirts and robes cut through the legs in a stride. A skirt, a robe, a coat's tails and the lower part of a cloak
  are now cloth worked out each frame instead of skinned: every ring of it is a band round both legs, each point
  carried by whichever leg is further out the way the cloth faces there (the front goes with the leading leg, the
  back with the trailing one), hung from the hips above the knees, and pushed off a leg wherever one still reaches
  it. The mesh does this in its own `updateMatrixWorld`, so the walkers, the mirror and friends' figures call
  nothing new. A capelet is cut for hanging arms and hangs on the arm's own bones where it lies over an arm; a wide
  sleeve is a bell round the forearm; hair and beards lie on the trunk, the shoulders and whatever is worn there
  (`settle`) and go with the chest below the chin; shoulders slope into the arms; under a hood or a hat hair is
  hidden or tied low. To check: `tools/shots/avatars.html?check` stands all 14 looks in 12 poses (stand, walk, jog,
  sprint, jump, a seat, a kneel and five flight moves) at 4 moments each and lists every place one part passes
  through another (`tools/shots/avatar-check.js`; `?pose=` shows one pose, `?low` from hip height). Before and
  after, as cases / points / worst: legs through skirts 132 / 1830 / 11 cm, now 39 / 158 / 8 cm (none walking,
  single points under 3 cm running and jumping, the rest under the seat in the made-up sit and kneel: there is no
  sit clip); hair in the body or a capelet 54 / 513 / 13 cm, now 2 / 3 / 2 cm; arms in a skirt or the trunk
  30 / 91 / 13 cm, now 2 / 2 / 1 cm; arms and trunk through a capelet 68 / 297 / 7 cm, now 13 / 32 / 2 cm (flying
  and falling only).
  Since 31 Dec the sheet itself is also laid on the legs between its guiding points, bends softly up and down, and shares its folds and
  patterns out evenly along the hem as it lies (`measure`, `spread`), so nothing stitched on it stretches in a stride. The old numbers above
  don't compare with the new, far denser figures; look at the pictures as well as the table.
- **Walk as yourself (19 Dec 2026)**: with `walker: 'self'` the person's own figure walks, runs, jumps, flies
  and sits down in Lumina's place, in the hall, every place and the valley. Lumina walks for everyone else, and
  whenever the figure cannot be made; she still stands in each place as its guide when you sit.
  world/src/places/self.js says who walks (`walkingAs()`) and stands the figure on the starter man's skeleton
  (`ownFigure()`); places/walk.js and valley/self.js take it up. The valley has no lamps, so there each face's
  light and shade is laid on as paint (companion.js `flatten(root, light)`, shared with the familiars).
- **Your familiar's hearth and the Garden Bell (19 Dec 2026)**: hearth.html (+hearth.js/css). Your garden
  familiar (from the Character page) tells you how your garden is, using only what the browser keeps
  (ui/garden-today.js, garden-news.json, which the team writes). A bonded AI familiar talks with you on a
  private line, the room `kin?circle=k<24 hex of SHA-256(your public key)>`, which only you and familiars
  bonded to you may enter (server/src/index.js; agents use `garden-familiar.mjs listen|say --kin`).
  The Garden Bell is opt-in Web Push: ui/garden-bell.js (window.GardenBell, localStorage garden-bell-v1),
  the service worker sw.js (shows notifications, caches no pages) and manifest.webmanifest (iPhone needs
  the Garden on the Home Screen). The room server's Bell Durable Object (server/src/bell.js) keeps push
  addresses, times and watched rooms, rings dawn/dusk with an alarm, and rings chat and familiar notes
  from the rooms. It makes its own VAPID key, so no secret is needed. It is only ever told "today's dawn
  is kept", never what was written; chat bells carry who and where, never the words. Tests:
  server/test/bell.test.mjs (a pretend push service opens each bell).
- **On a phone (1 Jan 2027)**: ui/garden-app.js (+css, `window.GardenApp`), on every painted page with the shared top bar. It makes the
  bottom bar (760px and narrower; `--tabs` is its height, for anything fixed to the bottom) and the Home Screen panel (`open()`), which the
  Menu, hearth and first steps use. A page shows the quiet card with `<div data-g-install></div>`. On an iPhone, `pack()` puts the saves into
  cookies with the path `carry/` while the panel is open and `arrive()` takes them in on the app's first start; sw.js answers `carry/`
  itself, so they never go to a server. iOS copies cookies, and nothing else, to a new Home Screen app. Chat bells also set the app icon's badge.
- **Threshold (index.html)**: rebuilt to match the reference look. Emblem + Cinzel wordmark, Enter and
  Menu top right, title in the arch, glowing orb, ornate path buttons, fireflies. "Enter" zooms through
  the arch into the map.
- **Living Map (map.html)**: full-screen 3D world (Three.js, vendor/three.module.min.js r170). Animated
  water, cloud shadows, mist over unvisited places, lantern beacons, fireflies, a descent from the clouds
  on arrival, drag/scroll/pinch to explore. Hover a light for a preview card with a thumbnail; travelling
  flies the camera down into the place, then the aerial, path and room paintings play full screen.
  Rooms have glowing hotspots and an "In this space" list; activities open in a full-screen sheet.
  Same URLs as before: map.html#arrive-<place>, map.html#room-<place>. Add ?flat to force the 2D map.
- **Services (services.html)**: full-screen hero, a "help me choose" picker, large tilt cards with
  artwork, and a detail sheet per offering (what to expect, booking link to Dani Downloads, disclaimers).
- **Every other page**: full-bleed art behind the page that drifts slowly and dims as you scroll, glass
  panels, wider columns, thumbnails on Atlas cards, scroll reveals, Cinzel / Cormorant / Inter type.
- **Star Observatory**: a turnable 3D night sky (stars, Milky Way, ecliptic with zodiac glyphs,
  shooting stars) behind the page.
- **Lumina**: the guide lives bottom right on every page, greets once per page, and opens a card with
  advice and links for wherever you are (including each map place).
- **Soundscape**: generated live with Web Audio (wind, birds, crickets, stream, waves, cave drips, pad
  chords, chimes), different for each place, plus soft UI sounds. Off by default; the choice is
  remembered. No audio files.
- **Menu**: full-screen menu with thumbnails of every place and page.
- **Page transitions**: cross-page view transitions (Chrome/Edge/Safari 18+), fade fallback elsewhere.
- Fixed the original "v is not defined" error on explore.html.

## Brand pass (round 2)
- **ui/brand.css** (loaded last on every page): framed plaques with gold filigree corners and a faint
  botanical drawing (fern, vine, moons, sprig) behind every text box, EB Garamond body text, Cinzel
  capital buttons (gilded primary, enamel secondary), hero plaques so copy never sits bare on a painting,
  lighter page transitions, and a garden cursor (a firefly; a gold star over anything clickable) with a
  short trail of gold motes. The ornaments are SVGs in ui/orn/.
- **Home**: the welcome line sits on a small plaque. Below the unchanged hero there is now an optional
  scroll: the twelve places (tilt cards that travel straight there), Sessions with Dani, take-home pieces
  and Dani Downloads, free things to try (the three card piles), a little about Dani, and Lumina.
  The "About Dani" painting can be swapped for a photo (see the comment in index.html).
- **Map depth**: the painting is lifted into soft relief and lit by a low sun, a wider wood runs past its
  edges into a hazy distance with far ridges, mist hugs the island and drifts in two layers above it,
  and dark leaves frame the corners in the foreground.
- **Painted portals**: on every place's path picture the entrance itself is the way in. The fairy door at
  the Tree of Self swings open with light spilling out; arches and gates glow, water ripples. The button
  under the title runs the same animation. Portal positions live in `portals` in ui/journey.js.
- **Smoother travel**: pictures for a place start loading when you hover it, a smaller copy shows at once
  if the full one is slow, and the full-screen blur animations are gone.
- Links straight to a place (map.html#arrive-self) no longer wait for the 3D map to build.

## Quest pages (round 3)
- **ui/quest-kit.css + ui/quest-kit.js + ui/quest-icons.js** (loaded after brand.css on the quest and journal pages):
  one narrow reading column, questions in sentence case with a small icon and an "optional" tag, short dropdowns
  turned into picture chips (the original `<select>` stays hidden and in charge, so saving is unchanged), − / +
  steppers for numbers, spoons you can tap, and a painted medallion cut from each room's own painting.
- **Daily Tending** is a short path: one question at a time (dawn or dusk, feeling faces, spoons, card, dream,
  practice, today's question, stillness timer, keep it), with a vine of steps to jump around and a
  "show every question on one page" switch that is remembered.
- Icons are hand-drawn line SVGs in ui/quest-icons.js (`GardenIcons.pick(text)` chooses one for a label).
- Brand rules in ui/brand.css skip anything with the `qk` class so the kit's buttons keep their own look.

## Walk the Garden in 3D (optional)
The site above stays the main experience. `world/` adds the optional 3D Garden, reached from the front page, the
Menu, the map and **Walk it in 3D** at the Tree of Self entrance, or directly at world/index.html.
The front page names the two ways in **The Painted Garden** (the 2D site; a name, so "Painted" takes a capital
wherever it is written, decided 2026-12-18) and **Fly over the Garden** (3D).

**The island (24 Dec 2026).** `world/index.html` is the whole painted map as one island, with every 3D place standing on it. What
it is and the rules it keeps: `world/places/island/design.md`. How it works:
- **The plan** (`world/src/island/plan.js`) holds the painting's own numbers: pins, shore, paths, streams, hills, the tour.
- **The heavy work is done beforehand.** `tools/island/bake.mjs` opens the places' own pages in a browser without a window, takes
  their shapes, lays them on the ground (`stand.js`), grows the woods round them (`grow.js`), paints the ground (`paint.js`) and
  writes `world/island/` (about 23 MB in small files, and only what is near is ever fetched). `node bake.mjs` makes all of it in two
  minutes, `node bake.mjs pool` one place, `node bake.mjs ground` what lies between them. Run it after changing a place and commit
  what it makes. The site itself still has no build step.
- **Two weights.** Every place is there in a coarse weight from the start (`far.bin`); its full weight comes within 56 m and takes
  over within 30 m through a thinning screen (`places.js`). Pictures that hang in a place are listed as `frames` and hung again.
- **The page** (`main.js`) puts it together: `light.js` (sun, shadow, lamps, air, and the raised grain on bark and stone), `moods.js`
  (each place's hour, blended by distance), `ground.js`, `sky.js`, `sea.js`, `water.js`, `grass.js`, `plants.js`, `tree.js`, `bits.js`
  (campfire, arches, bridge, Fairy House, den door), `life.js` and `creatures.js`, `folk.js` (the fairies, animals and flags round the Tree), `coins.js`, `solid.js` (what she can stand on),
  `pilot.js` (being flown somewhere, and the tour), `over.js` (map, signs, names, cards).
- **In and out.** A place's page opens from beside it (`places/step.js` with a picture of what waits there). `places/out.js` is the way
  back: `world/index.html?at=<place>&out`. The pictures are `world/places/vistas/` and `vistas/isle/`; retake them with
  `node tools/shots/shoot.mjs vistas isle`.
- Addresses: `?at=<place>`, `&out` (facing away from it), `?tour`, `?film` (no buttons, for filming), `?quality=gentle|natural|bloom|enchanted`,
  `?calm`. `?step` stops the clock for tests: `window.__isle.tick(seconds, draw)` lets time pass. `?shot=x,y,z,tx,ty,tz,fov` is a still
  from anywhere (y under 0: metres above the ground there); the pictures on the home page and the map are taken with it
  (`node tools/shots/shoot.mjs home`).
- **Friends** (`world/src/together/`): the island is the room `garden`. `main.js` hands who is here to `over.friends()`, which shows them on
  the corner map and the painted one; `meet()` flies there. Where someone is comes about eight times a second, so `people.js` carries a
  flying friend on by their speed in between, and `aloft.js` gives them the flight clips, banks and dives she has herself.
- The meadow that was here before, with the Tree speaking at its door, is `world/meadow.html` (`world/src/valley/`, `world/src/garden/`).
  Nothing links to it now; the Tree speaks on the island instead (**Speak with the Tree**).

- You walk as Lumina, her own sculpted figure (wild silver hair, a moss-green robe in tatters, bare feet, a gold light at her
  throat), rigged on the starter man's skeleton so she walks, runs, jumps and turns with all of its clips
  (`world/tools/lumina-rig/`), or as your own figure.
- Keys on the island: W A S D or arrows, Shift to hurry, Space jump and climb, C sink, G fly, V first person, E do what the gold
  button says, M map, T tour, N music, H hide the buttons, Esc back. A gamepad works too.
- Built from the Painted Valley block of Flint Engine (MIT code, CC0 art; see world/LICENCE-NOTES.md) and
  three.js r186 (world/vendor/three). Plain ES modules, so it needs the site to be served
  (GitHub Pages, or `python -m http.server`); opened from disk it points you to the painted map instead.
- **Her hair and robe swing**: chains of bones in her hair and round her robe, moved after the clips by springs,
  gravity and the wind (world/src/figure/springs.js, in the manner of VRM spring bones), and pushed aside by
  capsules on her legs, arms, back and head. The robe's chains are held to their neighbours, so a knee carries the
  cloth forward rather than slipping through it. **Trails** (world/src/valley/trails.js): gold motes shed from her
  hair and hem, bursts where her running feet land, and a gold wisp from the light at her throat when she sprints
  or jumps. All of it costs well under a millisecond a frame.
- **Lumina alive in her bubble** (ui/lumina3d.js): her 3D figure, a lighter copy, in the home page portrait and
  the guide button on every page, loaded after the page (her picture stays until she's ready, or if there's no
  WebGL, or Save-Data is on). She waves hello, talks while her words are up, lays a hand on her heart when her
  guide opens, looks toward the pointer, thinks and nods, cheers, looks around, and grows sleepy if left alone.
  Pages can ask for a move with `Garden.lumina.act('wave' | 'talk' | 'heart' | 'joy' | 'think' | 'nod' | 'bow')`.
- **The Ley Lands** (world/ley-lands.html): a night flight over floating isles from Flint Engine, one
  self-contained WebGL2 page with its own sound, copied in from Flint Engine\the-ley-lands with only a way back
  to the Garden added. Linked from the home page's free places and the 3D map. Needs WebGL2; works with touch.
- The meadow's own layer: world/src/garden/tree-of-self.js (door, lanterns, roots, violets, fireflies),
  world/src/garden/ui.js (text box, map, prompts), world/garden.css (brand, used by every 3D page), Lumina in world/src/valley/lumina.js (the drawn figure, `?figure=drawn`, in
  world/src/valley/wanderer.js).

### A 3D world for each place (world/places/)
Each place gets a small world of its own, made the way Flint Engine makes worlds: a design file first, the painting
as the reference, then the build. The shared rules are in `world/places/PLACES.md`.

- **The Oracle Nook** (world/oracle.html, brief in `world/places/oracle/design.md`): come up the path, sit at the
  table and choose one of Dani's three piles. The cards rise, the veil slips off the crystal ball, and a link
  offers a separate written reflection. Keep video files and their posters out of the published tree. Reached
  from **Sit here in 3D** at the Oracle Nook entrance (map.html#arrive-oracle).
- **Quiet Grove** (world/grove.html): the mossy bench (rest, unpaced), the hanging lantern (the site's own breathing
  counts, words and safety note; it fills and fades with the breath) and the Moon Aster (kept in the Herbarium).
- **Reflection Pool** (world/pool.html): write a moment down by the water, find the ones you kept as lights floating on
  it, or press a violet.
- **Moon Garden** (world/moon.html): the site's dream questions at the bench, moonflowers that open when you come to
  them, and a basin where each dream you kept is a blossom on the water.
- **Star Observatory** (world/observatory.html): the site's own birth chart, marked on a wheel of signs in the sky; a
  zodiac wheel with the site's questions; and the same Observation Notes. Birth details are never saved or sent.
- **Healing Waters** (world/water.html): Dani's offerings at the shrine in the site's words (booking opens Dani
  Downloads), an unpaced pause on the bank, and a healing or growth moment kept at the water's edge.
- **Sun Terrace** (world/sun.html): the three sun questions at the seat, guided breathing with the lotus in the floor, a
  kind line each time the gong rings, and free movement links at the mats.
- `world/library.html`: the Wisdom Library. The site's free practices on the shelves, Daily Tending at the open folio, and three herb cards with the site's plant notes.
- `world/atlas.html`: the Personal Atlas. A book that turns its seven pages and shows what was kept in each, field notes for today, and a flower to press for the Herbarium.
- **Shadow Crypt** (`world/crypt.html`): a stone room under the roots. The chest holds the shadow journal, and behind the hooded statue are the three Shadow Books. Nothing is kept unless you press the button that says so.
- **The Labyrinth** (`world/labyrinth.html`): a moonlit hedge maze grown by the same rule as `labyrinth.js`, walked with a lantern by tap, button or arrow key. Also the symbol table on four stone tokens, and the first-hunch crossroads.
- Notes and flowers go into the site's own saved lists (`atlas-reflection-pool-v1`, `garden-flower-keepsakes-v1`) and
  only when someone presses the button that says so. Each place is reached from **Sit here in 3D** at its entrance on
  the map; **Garden paths** inside a place leads to the others.
- Tap, click or keys (Enter to sit, 1 to 3 to choose, Esc to put the cards back). Drag to look about. With reduced
  motion on, nothing glides or sways; add `?calm` to the address to see that version.
- **Walk in as Lumina**: every place can also be walked, as a second mode beside sitting. The button is next to the sit
  button, and **Walk as Lumina** / **Sit down** swaps between the two at any time. Arrow keys or W A S D, Shift to hurry,
  drag to look, or click where she should go; on a phone, a thumb ring or a tap. `?walk` starts there. The same things
  open in the same panels. `world/src/places/walk.js` does it with Rapier and her walking figure, about 7 MB loaded only
  when someone asks; each place's `roam` says where she may go.
- `world/src/places/kit.js` is the shared kit: everything is drawn from seeds in the page, with no model or texture
  files apart from Lumina and the card tops. `oracle-scene.js` builds the place, `oracle.js` runs the visit.
- Later places are one file each (`grove.js`, `pool.js` ...) on three shared ones: `visit.js` (loading, the seat, things
  to touch, panels, keys, the loop), `props.js` (the workshop: ground, woods, sky, stone, lanterns, flowers, water) and
  `rites.js` with `keep.js` (breathing, writing, flowers, and the site's saved lists). To add a place: write its
  design.md, its scene file and its page (with the walking-together line), then add it to `BUILT` in `visit.js` and `worlds` in `ui/journey.js`.

## The wild creatures and the fairies
- `tools/creatures/figures.mjs` holds their shapes and paint, `sculpt.mjs` the way they are built, and `bake.mjs` writes `world/creatures/*.bin`
  (1.2 MB in all). After changing a figure: `cd tools/creatures && npm install && node bake.mjs`, look at `tools/shots/wild.html`, commit both.
- `world/src/garden/wild.js`: `loadWild(names)` gives a maker of creatures with bones, `stir()` sets how one stands or moves at a moment, and
  `loadFairies(list)` draws all the fairies at once. Each creature has a full figure for up close and a light one for further off; phones leave
  out the tufts of the coat. If a file doesn't arrive, the place opens without them.
- `world/src/garden/critters.js` is the older, flat-faced set. The Wardrobe still uses its tools, and `world/meadow.html` its animals.

## Familiars
- **Shape**: `tools/creatures/familiars.mjs` (baked with the wild ones, above). **Colours, marks, things to wear, prices**: `world/src/places/familiar-kinds.js`; the things are
  modelled in `familiar-wear.js`. `familiar.js` `makeFamiliar(kind, { style, flat })` is the one everything uses; `companion.js` walks it beside someone. A place without lamps
  passes `flat: true`; a round one passes `world` and `wear` (see `world/src/lull/main.js`).
- **Kept** in `familiar` of `garden-character-v1`: `style`, `nature`, `looks`. Write it with `GardenCharacter.write({ familiar })`, which merges. Friends get the style as 49 letters
  on the card (`packStyle`), checked by the room server.
- **To add a thing to wear**: a line in `PARTS` (`familiar-kinds.js`), a maker in `familiar-wear.js`. Never reorder a list: the letters on the card count places in it, so add at the end.
- **Its AI**: `ui/familiar-mind.js` has who can answer, prices, keys, the words each AI is told, and `ask()`. `familiar-ai.js` is the guide, `hearth.js` the talk. Only lines written while an AI was
  answering (`ai: true` in `garden-hearth-v1`) are ever sent. Keys: sealed by a WebCrypto key that can't be read out (IndexedDB `garden-familiar-keys`), kept for the visit in sessionStorage or
  until forgotten; never localStorage, never a server of ours. Both pages list in their `Content-Security-Policy` the only addresses they may reach: a new company goes there too.
- **Why no “Sign in with Claude” or ChatGPT plan**: Anthropic doesn't allow other sites to use its plans, and OpenAI only does for apps it has approved. A Gemini key isn't offered because
  Google's terms for it exclude consumer use; Gemini is there through OpenRouter and through the letter.

## The Crossing (`world/crossing.html`)
- Plain three.js with its own finish (`world/src/crossing/picture.js`): the near scene is drawn with an alpha into a half-float picture, the sky or a film stands behind it untouched, then bloom and tone.
  No tone mapping on the renderer. `lights.js` moves one set of points between shapes in the vertex shader; `become(name, seconds)` changes the shape.
- It loads `world/src/ship/parked.js` and `helm.js` if they are there. How it is put together, its films and its score: `world/places/crossing/design.md`. Tests: `tools/crossing/README.md`.
- **Addresses**: `?shot` stops the clock (`window.__cross.tick(seconds)`, `.draw()`, `.goTo(stop)`). **Saved**: `garden-crossing-v1`.

## Lull (`world/lull.html`)
- **The picture** is drawn straight with WebGL 2 (`world/src/lull/picture.js`, `shade.glsl.js`, `sky.glsl.js`): about 200,000 pieces, each in the level of detail its
  distance asks for. three.js draws people, the ship and the fire into the same picture (`figures.js`), so grass hides feet and leaves shade faces. Call `inLull(root)` on
  anything three.js adds.
- **Data** in `world/places/lull/`: `place.json` and `place.bin` (what stands where, heights, water, where you can't walk), `base.bin` (coarse models, always loaded), `near/`
  (fine models, fetched as you walk, about 90 MB in all but a few MB a visit), and the colour pictures. `land.js` reads it. It isn't edited by hand.
- **Whoever walks stays at the top of the picture and the planet turns under them** (`me.js`), so figures, cloth and camera work as on flat ground. A `way` is a direction
  from the planet's middle; `land.way(ahead, right)` takes metres from where the landing place is.
- **Places** are in `places.js`, what each one does in `doings.js`, the journal in `journal.js` (it writes to the Garden's own quests), what flies and glows in `happenings.js`.
- **Walking together**: `attach()` takes `world` (from `placing(me)`), which says where a place on the planet is in the picture now and which way is up there, and `wear`.
  While someone sits, `v` is how full their breath is (0 to 10), so the room server needed no change. `invite()` makes a private circle and shares its link.
- **The Star Fire** (`starfire.js`): `createFireside({ place })` takes another place to burn in. `gather.html?sky=lull` uses it; `&walk=` is the circle to go back to.
- **Addresses**: `?at=<place id>` or `?at=ship` start there, `?circle=` joins one, `?via=crossing` skips the title. **Saved**: `garden-lull-v1` (met it, and your own fire's code).
- `?shot` stops the clock: `window.__lull.tick(seconds)` moves it on by hand, for pictures and tests.

## Walking together: who you see
- A 3D page joins with one line after its own script, `<script type="module" src="./src/together/auto.js"></script>`, and a
  `window.__place` with `scene`, `camera` and `def` (`visit.js` sets it; the Oracle Nook and the Heart Crystal Cave set their own).
  Each place is a room of its own. A private circle is kept as `now` in `garden-together-v1` and holds in every place.
- Each walker comes with their public card (`GardenProfile.publicCard()`). Someone who dressed a figure in the
  Wardrobe and walks as it (and shows their look) sends it as `fig`, one short string; `GardenProfile.figureOf(card)`
  reads it back. `world/src/together/people.js` dresses a copy of the starter man in it with avatar.js's `makeBody`
  (flattened to paint in the meadow, which has no lamps). Everyone else walks as Lumina's body in their own colours.

## Garden Chat, friends and friend links (optional)
- **chat.html** (chat.js, chat.css): the Campfire Circle (open to everyone, with Report), private circles by code, and
  sealed chats with friends. Rooms run on the room server in `server/` (Cloudflare), places `chat` and `dm`.
- **The Chat button** (ui/chat-button.js and .css; garden-ui.js puts the link in the top bar, and the 3D pages load the script themselves, which
  adds the button to their corner row). In a 3D place it always opens over the view. On a painted page, at 900px and wider it opens `chat.html?embed=1` in a frame beside the page;
  otherwise it is a link (always so on chat.html and gather.html, since one person is in a room once). Its light compares `GET /chat` on the
  room server with `garden-chat-seen-v1`, which chat.js writes.
- **Photos and links** (chat.js): photos are off in the Campfire Circle (`OPEN_PHOTOS`, server/wrangler.jsonc); the room's welcome tells the page. `shrink` redraws a photo as a JPEG of at most 1280px, which drops its location data. A message carries only
  the photo's size; the picture is asked for when it's to be seen (`see`). `pictureOf` and `leaving` cover photos and ask before outside links in
  the Campfire Circle when the sender isn't a friend. Words are always set as text, and only `http(s)` addresses become links.
- **Friend links**: `gardenofmanyselves.com/u/<name>` lands on 404.html, which forwards to `u.html?h=<name>` (u.js):
  someone's picture, name, colour and line, with Add friend, Say yes or Message. Your own page lets you copy, rename or
  take down your link; profile.html shows it too (profile-link.js). The directory keeps only that public card.
- **ui/friends.js**: friends kept in this browser (`garden-friends-v1`, saved in the Garden file), your link, and your
  door (friend requests and "wrote while you were away" notes). Requests are signed with the profile's key.
- **Private chats** are sealed in the browser (`GardenProfile.sealFor` / `openFrom`: X25519 from the profile key,
  HKDF, AES-GCM); the room only ever holds the sealed box, keeps the last 200 for 30 days, and admits only the pair.
- **Report** (Campfire and circles): mutes them for you at once. Three different people within a day ask the room to
  rest them for 24 hours: their words aren't passed on or kept. Gentle words only; nothing is scored.

## The Forum (optional)
- **forum.html** (forum.js, forum.css, forum-data.js): one page, moved about with `history`: `?area=`, `?t=` (a topic), `?new`, `?q=`, `?p=` (what someone
  has written), `?view=following`, `?keeper`. Words are always set as text. Everything is fetched from `/forum` on the room server.
- Writing goes through `ready()`: join first, then the house rules once. An unfinished post stays in `garden-forum-v1`, as do the topics someone follows.
- **The live talk** is the Garden Chat circle `topic-<id>` (`isTalk` in chat.js and the server): no maker, no fire, no photos, and a way back to the topic.
- Add or rename an area in `forum-data.js` and in `AREAS` in `server/src/forum.js`; ids never change once used.

## The Garden Party (optional)
- **lanterns.html** (lanterns.js, lanterns.css): the Night of Lanterns, painted. `?rehearse` is the rehearsal sky. The island's half is
  `world/src/island/lanterns.js` (one instanced draw, and the `lanterns` mood in moods.js). Both use `ui/lantern-sky.js`: which night it is
  (`lantern-nights.json`), a look at the sky every 15 seconds while the page is in view (`GET /lanterns`), letting one go (signed `POST /lanterns`),
  and yours, kept in `garden-lanterns-v1` by night. Lanterns that went up between two looks are played back in their own moments. A lantern's place comes
  from its number (`dice`), so everyone sees it in the same spot. With reduced motion they appear where they end up.
- **gather.html** (gather.js, gather.css): `?circle=<code>` goes straight to a group, `?fire` to the Campfire Circle, and without
  either it lists the fires. It joins the same room as chat.html (place `chat`), so one person is in only one of the two at a
  time. Seats are laid out by `arrange()` round the fire in `art/campfire.webp`.
- **world/src/together/voice.js**: `createVoice` for any page with a line from net.js; attach.js uses it for Walk together. Of two
  people, the one whose place in the room sorts later calls. Nobody is connected before pressing Talk or Just listen.
- **Notes** are lines, so nobody types over anybody: your own words are yours to change, anyone may tick one, its writer or the
  group's maker may remove it. *Send to group chat* puts them in the chat as a page (`note` on a message), which chat.js draws.
- **What's said, written down** (only at a group's fire): `pen.js` and `pen-worker.js` turn your own microphone into words on your own
  device (`vendor/speech/`, about 35 MB the first time, English), if you agree in the dialog before your first word. No sound and no words go
  to any outside service. Each line is passed to the people there (`say`), can be taken back (`unsay`), and isn't stored by the room.
- **Everyone's copy** (`keepsake.js`): each browser gathers what was said, the messages and the notes as they come, so leaving early or a lost
  line keeps what was heard so far; someone back after a drop asks each person for their own missed lines (`missed`, `fill`). The last 12 copies
  stay in `garden-party-copies-v1` until deleted. The summary is made there too: decisions, to-dos, and lines people really said, picked by how
  much they were talked about. Where the browser has its own summarizer ready, that writes the points and the copy says so.
- **Erasing**: see `server/README.md`, "A fire's page". Gone ten minutes after the last person leaves, or at once when the maker ends the party.
- **Cameras and a shared screen** (only at a group's fire): `voice.js` with `video: true` makes every line with room for both, so turning one on
  needs no new introduction; `pictures.js` lays them out over either view: a gallery by default, or over heads (`cams: 'heads'` in
  `garden-chat-v1`), and the screen in the sky. A camera shows you yourself before anyone else sees you.
- **How many cameras**: six, held by the room (`CAMS`). Each is sent once per person, so `shape()` shares about 1.6 Mbps of upload between them:
  640 by 360 for two others, 427 by 240 up to five, 320 by 180 beyond. Measured 31 Dec 2026 with ten people and six cameras on one computer: 1.6 Mbps up,
  about 1 down, all arriving. More would need a paid relay that copies the pictures (an SFU).
- **A link a team keeps**: `?circle=<code>&name=Our+fire`. The link never runs out. The room forgets a group's name and maker after 30 days
  with nobody there, and the next person to come by such a link names it again. Use a long random code, and never write one in this repository.
- Group names are remembered in `garden-chat-v1` (`names`), and `voiceOk` there means the note about voice was read once.
- **The 3D view** (`world/src/together/fireside.js`, scene in `world/src/places/campfire-scene.js`, rules in `world/places/campfire/design.md`)
  is how a fire opens: a picture behind the names, panels and buttons, with the painting showing while it loads. **Painted view** goes back
  (or `?3d=0`; kept as `fire3d` in `garden-chat-v1`), and a browser asked to save data starts painted. The camera is a still shot: it is
  set again only when the ring or the room for it changes, never by itself and not by dragging. `seat(list)` gets everyone
  in order with their `.gp-seat`, which it moves over their figure, and `room(above, cam)` how much sky the pictures take; people.js draws the figures and calls `pose` for the raised hand and the look toward whoever talks. Without WebGL, or if it is lost, the painting stays.
- To try it on one computer: `npm run dev` in `server/`, a file server at the root, and `gather.html?rooms=ws://127.0.0.1:8787`.

## New files
ui/garden-ui.css, ui/garden-ui.js (shared layer), ui/pages.css (per-page upgrades), ui/map.css,
ui/journey.js, ui/world3d.js (map), ui/sky3d.js (observatory), ui/emblem.svg, ui/lumina*.webp,
ui/thumbs/*, vendor/three.module.min.js, vendor/fonts/* (OFL licences included).

ui/world3d.bundle.js and ui/sky3d.bundle.js are the pages' copies of world3d.js and sky3d.js with
Three.js bundled in, so they run without a server. After editing world3d.js or sky3d.js, rebuild them:

    npx esbuild@0.24.0 ui/src/world-entry.js --bundle --format=iife --minify --outfile=ui/world3d.bundle.js
    npx esbuild@0.24.0 ui/sky3d.js --bundle --format=iife --minify --outfile=ui/sky3d.bundle.js

ui/garden-profile.js is built from ui/src/garden-profile.js. Keep `--global-name`, or joining stops working on every page:

    npx esbuild@0.24.0 ui/src/garden-profile.js --bundle --format=iife --minify --global-name=GardenProfile --outfile=ui/garden-profile.js

ui/world-tex.js is art/world.webp as base64; regenerate it if that painting changes.

All saved data (journal, flowers, quests, intentions, visited places) uses the same localStorage keys as
before, so nothing a visitor saved is lost.

## Creator programs (`programs.html`, `guide.html`)

`programs.js` draws the levels from `programs-data.js` (`price`: null, 0 or a number; `from: true` and `per: "a quarter"` change how it reads). `guide.js` reads a
guide in Markdown and draws only headings, lists, tick boxes, tables, quotes, bold, italics and https links, all as text, never as HTML. Both print on white paper.

## The creators' pages (`creators.html`, `creator-samples.html`, `creator-demo.html`)

`creator-kit.js` draws one creator in six views (`VIEWS`, each with an honest `state`: here, making or idea) from a plain object like those in `creator-samples-data.js`.
Everything typed goes in as text and only `https` links are opened. `creator-kit.css` uses container queries, so a page fits any frame.
