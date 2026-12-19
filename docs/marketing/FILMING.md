# Filming the Garden: low-poly scenes for short vertical video

Status: **draft, 19 Dec 2026**, parked for later (nothing here is on the live site's menu). It goes with
[`../MARKETING.md`](../MARKETING.md), which says what the films are for and what they may claim.

The idea: instead of a camera crew, **the scenes are built in code and filmed in code**. The Wardrobe's low-poly
figures, the familiars and Lumina stand on a small stage built with the same kit as the 3D places; the real pages of
the site are filmed the same way; captions and original music are added; out comes a 1080 by 1920 film. A person
chooses what the film says, and a person watches and approves it before it is posted. Human-led, AI-assisted.

## What is here

| Piece | Where | What it does |
|---|---|---|
| **The stage** | `drafts/marketing/stage/stage.html` (+ `stage.js`, `scenes.js`) | The lantern clearing: a fire, three log seats, a lantern tree and a lantern path, at dusk. Plays a scene. |
| **The scenes** | `drafts/marketing/stage/scenes.js` | Plain data: who is in the scene, what they do and when, where the camera is. Five to begin with. |
| **The recorder** | `tools/film/film.mjs` | Opens pages in a headless browser at phone shape, steps time one frame at a time, adds captions, joins shots, adds music. |
| **Films** | `drafts/marketing/films/*.film.mjs` | A film is a list of shots: a page, how long, what to press, the captions. |
| **Music** | `drafts/marketing/music/` | "Lantern Walk" (30 s and 15 s), and `make-cue.py`, which makes it from nothing but sine waves and noise. |
| **Samples** | `drafts/marketing/samples/` | The finished sample film and its cover. |

## Quick start

    # 1. serve the site (any static server works), then watch a scene play, live, in a browser
    python3 -m http.server 8080
    #    http://localhost:8080/drafts/marketing/stage/stage.html?scene=fireside&names

    # 2. film it (Node 22+, ffmpeg, and Playwright's Chromium: npm i -g playwright && npx playwright install chromium)
    node tools/film/film.mjs drafts/marketing/films/walk-the-garden.film.mjs            # the whole film
    node tools/film/film.mjs drafts/marketing/films/walk-the-garden.film.mjs --stills   # one picture per shot, fast
    node tools/film/film.mjs drafts/marketing/films/walk-the-garden.film.mjs --only heart,grove
    node tools/film/film.mjs drafts/marketing/films/walk-the-garden.film.mjs --join     # put filmed shots together again

    # 3. the music (needs numpy)
    python3 drafts/marketing/music/make-cue.py

Films land in `tools/film/out/` (not kept in the repository). The recorder never waits on the computer's speed: every
frame is drawn in full before the next, so a slow machine makes the same film, only later. The 30 second sample took
about 25 minutes of drawing in a cloud container with no graphics card (less by the clock, with shots filmed side by
side using `--only` and then `--join`). A computer with a graphics card should be much quicker; that is not measured yet.

The quick way, for a rough cut: open the stage on a phone or a tall browser window and screen-record it.

## The stage

Metres. The fire is at `[0, 0]`. The path comes in from `+z`, which is where the camera usually stands; `-x` is
screen left. The low sun is behind and to the left, so it rims whoever stands by the fire; the fire lights faces.

    lantern tree (foot at -3.6, -2.2), arching over the back, three lanterns hanging
                         log-back  [0.15, -1.85]
        log-left [-1.75, -0.35]      FIRE [0, 0]      log-right [1.8, -0.2]
                               open ground, radius about 3
                               path, with lanterns on crooks at z = 5.9, 8.7, 11.6
                               [0.2, 3.3] ... [0.9, 7.6] ... [0.8, 14]      (camera side)

### The cast

- **People:** any of the Wardrobe's fourteen ready-made looks, by id: `grove` Grove wanderer · `herbs` Herb keeper ·
  `moon` Moon seer · `sun` Sun dancer · `tide` Tide keeper · `stars` Star scholar · `lantern` Lantern keeper ·
  `library` Library reader · `oracle` Oracle · `atlas` Map maker · `labyrinth` Labyrinth walker · `pool` Pool dreamer ·
  `gardener` Gardener · `fae` Petal fae. Or `avatar: {...}`, exactly as the Wardrobe keeps a figure, for a new one.
- **Familiars:** `fox`, `owl`, `fawn`, `cat`, `hedgehog`, `dragon`, `duckling`, `butterfly`, `snail`, `wisp`. They stand
  where they are put, or keep beside someone (`with`), trotting after them. `calls: [seconds]` is a happy hop.
- **Lumina:** `lumina: true`. She can `welcome` (a hand to her heart), `offer` (an open hand) and `talk`.

Rules that come from `MISSION.md`, `CHARACTERS.md` and `ART-STYLE.md`:
- The ready-made looks are nobody in particular. **A real person on the team is never played by a look without their
  OK** for that use, and never to say something they have not said.
- **Lumina says only her approved lines.** A caption beside her is the narrator's, unless it is one of her lines.
- **Nova is not played.** The little gold dragon familiar is a dragon; call it Sparky only once the team says it is.

### What people can do (`acts`)

| Act | What happens |
|---|---|
| `{ t, do: 'walk' \| 'jog' \| 'run', to: [x, z] }` | Goes there at the clip's own speed (feet keep to the ground), turning as they go, and stops in an idle. |
| `{ t, do: 'idle' }` · `{ t, do: 'look' }` | Stands breathing · looks about. |
| `{ t, do: 'sit' }` · `{ t, do: 'stand' }` | Sits (a made pose: put them on a log seat, `at: 'log-left'`) · gets up. |
| `{ t, do: 'wave', for: 2 }` | Raises the right hand and waves. Works sitting or standing. |
| `{ t, do: 'face', to: [x, z] \| 'someone' }` | Turns to face a point or a person. |
| `{ t, do: 'jump' }` | A small hop. |

`t` is seconds into the scene. Acts at `t: 0` are how the scene begins.

### Camera moves

The camera is either a list of `keys` (eased from one to the next) or an `orbit`. `at` is where it stands, `to` what
it looks at; either can be `{ actor: 'id', off: [x, y, z] }` to travel with someone. `fov` is the picture's angle from
top to bottom: 36 to 42 is a portrait, 46 to 52 a scene.

| Move | Use it for | How |
|---|---|---|
| **Walk-back** (the hook shot) | Someone coming toward us | `at: { actor, off: [-0.5, 0.75, -3.1] }` to `off: [-0.9, 1.0, -3.9]`, looking at `{ actor, off: [0, 1.25, 0] }` |
| **Push-in** | A face, a line of Lumina's | two keys on the same line, 1 m nearer, `fov` 40 to 36 |
| **Orbit** | A group round the fire | `orbit: { round: [0, 0.95, 0], far: 6.6, high: 1.75, from: 22, to: -16, fov: 50 }` (degrees round the fire) |
| **Parade** | A row of looks | two keys sliding along `x` at the same height, `ease: 'linear'` |
| **Crane up** | An ending | from behind and low to higher and looking down the path, `fov` 48 to 52 |
| **Follow** | Walking a real place | no stage camera at all: the place's own eye behind the walker (see below) |

Slow is right. A move should cover one or two metres in five seconds.

### The five scenes there now

| Scene id | Seconds | What happens | Good for |
|---|---|---|---|
| `lantern-walk` | 6 | The Moon seer comes up the path with a lantern, a fox at her heel; walk-back | The hook; "follow the lanterns" |
| `fireside` | 8 | Two sit by the fire, the Oracle stands, the Gardener arrives with a duckling and is waved in; orbit | Friends, community, the Campfire Circle |
| `wardrobe-parade` | 6 | Five looks in a row, two wave, an owl among them; parade | "Dress your own figure" |
| `lumina-welcome` | 6 | Lumina puts a hand to her heart, then speaks; push-in | Any of her approved lines |
| `walk-in-together` | 7 | Two walk in to the fire with a cat, the Map maker waves from a log; crane up | Endings, "bring a friend" |

To add one, copy a scene in `scenes.js`, change who, where and when, and open it with `?scene=your-id&names`.

### Lumina hosts: the old-console style (19 Dec 2026)

Campton shared a reference film: a low-poly host explains something in numbered steps, in big square pixels, with
the spoken words popping on screen and a sign that fills in. This is the Garden's own take on that way of filming
(style D in `docs/MARKETING.md`), not a copy of that film: our host is Lumina, our world is the lantern clearing.

| Piece | How |
|---|---|
| **Big pixels** | Give the page a low `?dpr=` so the 3D is drawn 270 pixels wide (`dpr=0.75` at the phone view, `dpr=0.375` at `view: [720, 1280]`) and set `pixel: true` on the shot. The captions stay sharp. A pixel shot films many times faster than a full one. |
| **The wobble** | `&retro` on the stage snaps every corner to a coarse grid, as old consoles did. Stage only. |
| **A host who speaks** | `{ lumina: true, says: [[from, to, 'word'], ...] }` moves her lips, and she looks at the lens. Her poses are `welcome`, `offer` and `talk`; give her a new one on each sentence. |
| **Cuts inside a scene** | Two camera keys a hair apart (`t: 2.945` then `t: 2.95`) make a cut, so one scene can hold several angles. |
| **Spoken words** | Captions of `kind: 'word'`: one to three words, large, centred low, `*stars*` for gold. `at: 'high'` moves them to the top when the bottom is busy. |
| **Numbered steps and titles** | `kind: 'step'` with `n: '1/6'` (typed out with `type: seconds`) and `kind: 'title'`, both top left. |
| **The sign** | `sign: { at, face, title, lines: [[seconds, 'text'], ...] }` in a scene: a wooden board that gains a line at each time. |
| **Her voice** | `voice: [{ file, at }]` in the film lays voice clips over the music, and `musicGain` turns the music down under them. |
| **People** | `cheer` (both arms up) joins `wave`, `sit`, `jump` and the rest. |

**Whose voice.** Lumina's clips in `ui/voice/` are the lines she already says on the site, in her chosen voice
(see `ui/voice/README.md`). A film can use them as they are. A line she does not say on the site yet is a new line:
it needs the team's yes, and a clip made the same way, before it is filmed.

**Where the words fall.** The word times in a film file are found by lining the text up against the clip, on any
computer, with nothing sent anywhere: `pip install pocketsphinx`, then `Decoder(samprate=16000)`,
`set_align_text('the words')`, feed it the clip as 16 kHz mono, and read each word's start and end from `seg()`.
It is right to about a tenth of a second on most words, so group the words two or three to a caption, and have a
person watch with the sound on.

The six scenes: `host-hello`, `three-ways`, `no-wrong-way`, `yours-to-tend`, `walk-with-you`, `the-sign`.
The film: `drafts/marketing/films/lumina-welcome.film.mjs` (37.5 s, nine shots; the Living Map, the Heart of the
Tree and the Quiet Grove are the real site). Its music is `lantern-walk-37.ogg`, the same cue with a second look round.

A scene being filmed now waits at its first moment until the film's clock takes over, so a scene's seconds are the
film's seconds.

## Filming the real site

The recorder films any page. These are the ones that film well, and how to move them:

| Page | How to drive it in a shot |
|---|---|
| A 3D place (`world/grove.html`, `pool`, `moon`, `observatory`, `water`, `sun`, `library`, `atlas`, `crypt`, `labyrinth`, `heart`) | `window.__place.sit()` glides from the doorway to the seat; `__place.goTo({ at, to, wide, tall, shift }, seconds)` is any camera glide; `__place.open('spot-id')` opens what can be touched. Add `?walk` to the address to come in on foot, then `__place.walk.go(point)` sends the walker somewhere. |
| ...as your own figure | Give the shot `storage: { 'garden-character-v1': { avatar: {...}, walker: 'self', familiar: { kind: 'fox' } } }`: exactly what the Wardrobe keeps in the browser. Without it, Lumina walks. |
| The Wardrobe (`world/wardrobe.html`) | At phone size; press the ready-made cards and the pose buttons with `at: [[seconds, () => ...click()]]`. |
| The painted pages (`map.html`, `explore.html`, a place's entrance `map.html#arrive-grove`) | At phone size; scroll with `frame: (t) => window.scrollTo(0, ...)`. |
| The meadow and the Tree of Self (`world/index.html?step`) | It has its own stepped clock: `step: false`, then `frame: (t, dt) => __tg.tick(dt)`; hold `__tg.keys.add('KeyW')` to walk, or take the camera with `__tg.view = { x, y, z, yaw, pitch, fov }`. It needs a real graphics card: without one it takes many minutes to load, so it is not in the first sample. |

Hide the page's own buttons for a clean picture with the shot's `hide` (a list of CSS selectors). Show them when the
film is about how the site is used: the Wardrobe and the painted map are filmed with everything showing. The walk
buttons in a 3D place are `#gc`.

## Captions, sound and the file

- Captions are part of the shot: `{ from, to, text, kind, at }`. `kind`: `hook` (Cinzel capitals), `line` (a sentence),
  `small`, or `end` (the end card: `'Title|one line|address'`). `at`: `top`, `middle` or `low`. They are kept inside
  the part of the frame the apps leave clear. Put `\n` in the text where a line should break.
- Write the film so it reads with the sound off. Then the music is a gift, not a crutch.
- **Music:** "Lantern Walk" is original and synthesised, 96 beats a minute, so a bar is 2.5 seconds: make every shot
  2.5, 5 or 7.5 seconds long and the cuts fall on the beat. The 15 second cut is for shorter films. A person should
  listen on a phone speaker before it is used; change the notes in `make-cue.py` freely.
- No narration yet. If Lumina narrates, it is with her approved voice clips (`ui/voice/README.md`), and the post says
  the voice is generated.
- The file: H.264, 1080 by 1920, 30 frames a second, AAC sound, under 10 MB for 30 seconds. Upload the file itself to
  each app (never a download from another app, which carries its watermark).

## The sample: "Walk the Garden" (30 s)

`drafts/marketing/films/walk-the-garden.film.mjs` · music: Lantern Walk, twelve bars.

| Time | Picture | Words on screen | Filmed from |
|---|---|---|---|
| 0 to 5 | The Moon seer walks up the lantern path toward us, fox at her heel | **A journal you can walk around in.** then **No scores. No wrong way to wander.** | the stage, `lantern-walk` |
| 5 to 10 | Heart of the Tree: gliding in under the pennants toward the doorways | This is the Garden of Many Selves. then Twelve doorways. Each one a place to tend a part of you. | `world/heart.html` |
| 10 to 15 | Walking into the Quiet Grove as a Wardrobe figure, toward the bench | Rest on the bench. Breathe with the lantern. then What you keep stays on your device. | `world/grove.html?walk` |
| 15 to 17.5 | The painted map on a phone, scrolling to the list of places | Painted places. Human-led, AI-assisted. | `map.html` |
| 17.5 to 22.5 | The Wardrobe on a phone: four looks tried on, then a walk | **Dress your own figure.** then **Then walk the Garden as yourself.** | `world/wardrobe.html` |
| 22.5 to 27.5 | By the fire: a friend arrives and is waved in | Bring a friend. Or a familiar. then Free to wander. No email, no password. | the stage, `fireside` |
| 27.5 to 30 | Two walk in together; the camera lifts into the lantern tree | End card: The Garden of Many Selves · Free to wander. Nothing graded. · gardenofmanyselves.com | the stage, `walk-in-together` |

The end cuts cleanly back to the lantern path, so the film loops.

**Hooks to test** (the first 2.5 seconds; change one thing at a time and keep the one more people watch through):
1. A journal you can walk around in. *(in the sample)*
2. Nothing here is graded. *(Lumina's own words, from the welcome)*
3. A garden for the parts of you that don't get a turn.
4. No scores. No streak to lose. Just a place to wander.
5. We built a world where the only quest is noticing.

Lines 3 to 5 are new words: a person on the team agrees them before use. (Check line 4 against the site first: the
Garden must have no streak that can be lost anywhere before we say so.)

**The post's caption** *(draft)*: A painted garden for tending your inner selves. Twelve places, a walkable 3D world,
and nothing graded. Free to wander: gardenofmanyselves.com · Human-led, AI-assisted. Original music.

## Eight more, ready to script

| # | Title | Seconds | Scene or page | The one line |
|---|---|---|---|---|
| 1 | The lantern breath | 15 | `world/grove.html`, the hanging lantern | Breathe in as the lantern fills. Out as it settles. |
| 2 | Which one are you today? | 20 | `wardrobe-parade` | Fourteen looks, one for each place. Which would you dress for? |
| 3 | A familiar for the road | 15 | `lantern-walk`, three familiars in turn | Fox, owl or little gold dragon? |
| 4 | Twelve doors | 30 | `world/heart.html`, a slow turn | Every doorway is a place. None of them is a test. |
| 5 | What you write stays yours | 20 | `world/pool.html`, writing by the water | It stays in your browser. Nothing is sent. |
| 6 | Lumina's welcome | 15 | `lumina-welcome` | "Nothing here is graded, and there's no wrong way to wander." (her line, her voice clip) |
| 7 | How a place is made | 30 | a vision, the painting, the 3D room, side by side | A person saw it first. Then we built it together. |
| 8 | Come and sit | 15 | `fireside` | There's a seat by the fire. |

Each is one promise and one door. Scripts are written as three tracks: **picture · words on screen · sound**.

## Before anything is posted

- [ ] A person on the team watched it with the sound off, then on.
- [ ] Every caption is in the "we say" column of `MARKETING.md`, or was checked against the site.
- [ ] No real person is shown, named or voiced without their yes. No look stands in for one.
- [ ] Lumina says only her lines. Nova is not in it.
- [ ] No health, healing or prediction claims. No numbers we have not counted.
- [ ] Music is ours. The app's AI label is on where paintings or a generated voice appear.
- [ ] The link goes to the place the film showed.
