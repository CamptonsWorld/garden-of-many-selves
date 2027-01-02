# State of the Garden

**2 Jan 2027 · One look on every page (on `dev`, not live).** Asked for by the team: every page looked at again, on a computer and a phone, and made to match.
- **The thirteen story pages** (Campfire, Cove, creek, Cove Sunday, Fairy House, fox, Heart Cave, Intention Walk, Wayside Trials, Mira, Moonstone Walk, resources, practice) now share
  the Garden's letters, dark painted ground and buttons through one file, `ui/story.css`. A new story page needs `<html class="story">` and that file, loaded last.
- **Titles are Cinzel 400 everywhere**, small text is EB Garamond everywhere, and links in text are gold, never the browser's blue. Plain dark pages got a painting behind (`g-ground`).
- **On phones Lumina leans off the edge** when a button or a field comes to rest under her, and stands clear of the home page's title.
- **In the 3D places** "Leave 3D" and the sound button are quiet, so the gold button is the thing to do there. The Crossing keeps its own black and white on purpose.
- Rules and class names: `docs/TECHNICAL.md`, "One look on every page". Not yet tried: a real phone, Safari, Windows.

**2 Jan 2027 · A test site for the team (follows `dev`).** Asked for by the team: everything on `dev`, to try on their own phones and computers before a release.
- **https://garden-test.lensdesktop.workers.dev**, put up again by itself after every change to `dev`. Its rooms, desk and storage are its own; nothing there reaches the live Garden.
- Each page has a red *Test site* mark. It asks for a password once the secret `TEST_SITE_PASSWORD` is set. How it works: `tools/test-site/README.md`.
- A new live address or server must get a line in `tools/test-site/build.mjs`, which stops if one is left unchanged.

**2 Jan 2027 · Familiars, finished (on `dev`, not live).** Asked for by the team: familiars up to the standard of the characters, things to earn for them,
and an easy way to choose and switch the AI they talk through.
- **Nine new familiars**, resculpted smooth with fur, feathers and bones of their own (`world/creatures/fam-*.bin`, made by `tools/creatures`). The same one walks with its person
  in the 3D Garden, the den, the Mirror Bower, beside friends and on Lull.
- **`world/familiar-look.html`** dresses them: colours, marks, hats, things for the neck and back, and small magic. Some are free, the rest cost gold coins. No second shop and no money.
- **`familiar-ai.html`** is a guide for each way to talk: the app someone already has (a letter to paste), Claude or OpenAI with the person's own key, OpenRouter's sign-in, an AI on
  their own computer (Ollama), or an invited agent. **No AI is the start**, and the familiar is whole without one. At the hearth one press changes who answers; name, look and notes stay.
- **The Garden pays for none of it and never sees a key or a word.** A chosen AI company does see what is written at the hearth, so each asks for a yes first and `privacy.html` says it.
- **Not yet tried with real keys**: the answers were made up in the tests (Anthropic's address was seen to accept a browser). Try each once with a real account before this goes live.
  Prices and plan rules were read on 2 Jan 2027 and are in one place, `ui/familiar-mind.js`. Not yet tried: a real phone, Safari.
- Friends see how a familiar is dressed once the room server is deployed, which a merge to `main` does; until then they see its own colours.

**2 Jan 2027 · The Crossing, the flight to Lull (on `dev`, not live).** Asked for by the team: a cinematic, hands-on way into the Cosmic Compass.
- **`world/crossing.html`**, from the telescope in the 3D Star Observatory: your own figure at the wheel of your ship, up from the Great Tree, the Garden as a planet, then a point of light that
  grows into a line, a sheet, space, time, many paths and a galaxy, and down to Lull. About three minutes by itself; every stop can be touched. It ends at `lull.html?via=crossing`.
- A skip, a calmer flight without a moving camera, and a straight way to Lull for whoever has flown. Its words are newly written and each says whether it is mathematics, measured or open.
- The ship and its wheel come from `world/src/ship/`, and the wheel's "Set a course" opens the flight too. Nothing is spoken: a line for Lumina needs the team's yes.
- Not yet tried: a real phone, Safari, Windows. Nobody has listened to the score yet. Rules: `world/places/crossing/design.md`.

**2 Jan 2027 · Your ship (on `dev`, not live).** Asked for by the team: everyone can make their own spacecraft theirs, big enough to walk about in, as deeply as the den.
- `world/ship.html`: about 26 m long inside, eight hulls, three sizes, raised decks or one floor, rooms, wings, drives and figureheads, eight views outside, and everything
  on the den's shelves plus a shelf of its own (Aboard ship). It is the den's own engine with another building and sky. Details: `DEN-AND-COINS.md`, "Your ship".
- It stands painted as you have it on Lull's landing field; **Go aboard** brings you in, and the hatch and **Step out onto Lull** take you back. Also in the Menu, on your page and on `den.html`.
- The ships are drawn for the Garden. They are not the ships of the game Lull comes from.
- Not built: friends aboard together (ship links show a ship to anyone). Not yet tried: a real phone, Safari, Windows.

**2 Jan 2027 · Lull, a small world past the telescope (on `dev`, not live).** Asked for by the team, in place of the first planet: one round world, as simple to get
round as the island, that looks exactly like the team's own planet Lull, with things to do in every part of it and nothing to fight.
- **`world/lull.html`** (in the Menu, under Sessions & play): see it from space, land, and walk right round it as the same figure as on the island. Fifteen places,
  each with something to do, a question, a task for the journal and a gift for the den. The list is in `world/src/lull/places.js`.
- **Coins, quests and trading are the Garden's own.** One purse, one journal. Ten coins for finding a place, five hidden coins a day.
- **Invite** makes a private circle and its link in one tap, and a friend who opens it lands beside you.
- **The Star Fire** is the Garden Party in a place of its own (`gather.html?sky=lull`): same voices and notes, its own channel, direct voice only.
- **The landing field** is where someone's own ship stands (`world/src/ship/parked.js`, built separately; Lull works without it). "Go aboard" opens `ship.html`.
- The models, colours, sky and drawing code of Lull are the team's own, published here with the team's yes (2 Jan 2027). Nothing else of the game they come from may be added.
- Not yet tried: a real phone, Safari, two homes. A camera practice on Lull itself isn't built. Rules: `world/places/lull/design.md`.

**2 Jan 2027 · Trading with a friend (on `dev`, not live).** Asked for by the team. Den things and gold coins change hands on a table for two, and only when both say yes.
- `trade.html`, from the den, Garden Chat, a link, or "Trade" beside someone in a 3D place. How it works, its rules and its limits: `DEN-AND-COINS.md`, "Trading".
- It needs the room server's new `Table` (migration v8), which goes live with a merge to `main`.
- A new kind of den thing can be traded once `node tools/den/things.mjs` has been run. Not yet tried: a real phone, Safari, two homes.

**2 Jan 2027 · Business documents moved out (on `dev`).** Asked for by the team: business plans, product plans, roles, meeting notes and the parked shop and
campaign pages now live in the team's private documents. Nothing on the site changed. If your branch still edits one of those files, leave it deleted
here and give the change to the team. Older entries below may still name them.

**2 Jan 2027 · The creators' side (on `dev`, not live).** Asked for by the team: a polished place for creators, a demo of how their work would fit in,
pictures of what small businesses here could look like, and a chat of their own.
- **`creators.html`** (in the Menu, and from `take-part.html`, `programs.html` and `projects.html`): how people find you, four ways to start, what we ask of each other.
- **`creator-demo.html`**: someone types a name and a sentence and sees their page, their card, a place in the Garden, a Forum hello, the Cafe and where each link
  goes. It stays in their browser (`garden-creator-demo-v1`). *Use this in the form* only fills the form's own draft; nothing is sent.
- **`creator-samples.html`**: three made-up creators, drawn as animals so nobody takes them for real people, each marked Sample. All prices are examples; edit them in
  `creator-samples-data.js`. No real creator is shown until they say yes.
- **The Cosmic Cafe** is one more open room in Garden Chat (`chat.html?circle=cafe`), not a second system. Anyone who has joined may come. It has its own row in the
  chat list and its own welcome, no photos, the same reports and moderators as the Campfire Circle, and a link from the Forum’s For creators area.
- Each picture says whether it can be used now, is being made, or is an idea. The directory of creators and cards beside places aren't built. Not yet tried: a real phone, Safari.

**1 Jan 2027 · The Night of Lanterns (on `dev`, not live).** Asked for by the team, for the full moon of January 22.
- **One sky for everyone.** `lanterns.html` (painted) and the 3D island show the same lanterns and the same count. One lantern each a night, chosen from
  six lights. The sky never says whose is whose, and what someone writes on theirs stays in their browser.
- **When** is in `lantern-nights.json`: it opens 14:00 UTC on January 22, gathers at 02:00 UTC (7 pm Mountain Standard Time) and closes 24 hours after opening. The gathering time
  is a proposal. Changing it means deploying the room server too, which a merge to `main` does.
- **Before the night** the page counts down and lets you try a lantern only you see. **`lanterns.html?rehearse`** is a shared sky that is always open and forgets
  within the hour: use it to rehearse, or as a demo link. In 3D: `world/index.html?out&rehearse`.
- While a night is open the whole island is under a full moon, whatever hour each place keeps.
- To settle before it goes live: the gathering time, who looks after the night (and a second person), Cloudflare's paid plan, Lumina's words
  (none are on the page; a new line needs the team's yes and a clip). Not yet tried: a real phone, Safari, two homes, a real crowd.

**1 Jan 2027 · Your den, built out (on `dev`, not live).** Asked for by the team: far more things, deeper ways to make them your
own, and the easiest placing we can make. Everything is bought with gold coins only.
- 549 things (215 before), 20 homes, 10 places, bigger gardens, 20 ready-made corners, a building kit for a house of your own, own colours,
  materials, patterns, lamp light, words and pictures. Placing was rewritten for one thumb, mouse and keys. Old den links still open.
- How it works, how to add a piece and what is saved: `DEN-AND-COINS.md`. Not yet tried: a real phone, Safari, Windows.
- Not built: friends in one den together, or gifts left in a den. Both need the room server.

**1 Jan 2027 · Programs for creators (on `dev`, not live, noindex).** Asked for by the team: programs that help people launch a spiritual creator practice,
with guides that open at each level.
- `programs.html`: a free start and four programs (Seed, Root, Bloom, Grove), and a free page to fill in and print, *Five plain sentences*. What changes is in
  `programs-data.js`. The team chose the prices on 1 Jan 2027; each `open` stays false until a level may be sold. `creators.html` links to it.
- `guide.html`: where someone with a private code reads their guides. The guides are **never kept in this repository**. They come from the team's private desk
  (`window.GARDEN_DESK` in `desk-data.js`) as `POST /pass` and `POST /guide`. The code stays in the tab and never goes in an address.
- The buttons go to `join-in.html`, the join form. Not yet tried: a real phone, Safari.

**2 Jan 2027 · One board for the whole Garden (on `dev`, not live).** Asked for by the team: admins and moderators for the chats and the Forum, one place to
manage everything, and a link that gives someone access.
- **The desk has a page called The Garden**: reports from Garden Chat and the Forum together, open chats, topics, groups at the fire, who is resting, switches
  (pause the open chats, photos in them, the form) and a record of what was done. A new role, **Moderator**, sees only that.
- **Team > Give someone access** makes a one-time link for a Moderator, Helper, Can approve or Admin. Taking someone off ends everything at once.
- **`moderator.html`** ties a moderator's Garden profile to their place, so *Take down* and *Ask them to rest* are in the chats and the Forum. This replaces keeper codes.
- **The Cosmic Cafe's room** is on the server (`chat.html?circle=cafe`), looked after like the Campfire Circle.
- **Before it goes live**: what the desk needs below. The rooms (migration v7) go up first and the desk's workflow waits for them. Not tried on a real phone or Safari.

**1 Jan 2027 · Take part, and the Garden's desk (on `dev`, not live).** Asked for by the team: one short form for creators, teachers, friends,
land and gatherings, pages that explain what we're doing, and a private dashboard where AI sorts and a person approves.
- **The pages**: `take-part.html` (eight ways in), `join-in.html` (the form: three short steps), `projects.html` (here now, being made, hoped for)
  and `privacy.html` (the site's first). Words live in `ways-data.js` and `projects-data.js`. In the Menu, on the home page and under `roots.html`.
- **The desk** (`desk/`, its own Cloudflare Worker): Today, People, Approvals, To do, Programs, Money, Team, behind passkeys. AI sums up and
  drafts without seeing names or contact details. Nothing is sent, accepted or moved forward until someone who may approve says yes.
- **The paid programs** (`programs.html`, `guide.html`) are their own piece of work and use the desk for who has joined, codes and guides.
- **Before it goes live**: the team's yes; the `DESK_SETUP_CODE` secret; a first owner's passkey (the form stays closed until then); the legal name on
  `privacy.html` and a lawyer's look at it; who looks after which way in. Then add a line to `garden-news.json`.
- Not yet tried: a real phone, Safari, the real AI (tests use a stand-in). See `desk/README.md`.

**1 Jan 2027 · The Forum (on dev, not live: the team wants the live site kept as it is for now).** Asked for by the team: a place where people can post and talk among themselves.
- **`forum.html`**: topics and answers that stay, in seven areas (Say hello, Around the Garden, Practices and reflections, Things we make, For creators,
  Gatherings, Ideas for the Garden). Search, reactions, follow, share, change and take back. Garden Chat stays the main chat: **Talk about it live** opens a
  talk beside a topic in Garden Chat, and that talk leads back to the topic.
- **Anyone can read; joining with a name lets you write.** Before the first post each person agrees to the house rules and says they are 18 or over (nothing checks it).
- **No photos.** Links are welcome, and a link from someone you haven't added names the site before it opens.
- **Reports**: three from different people in different places hide a post and rest its writer for a day, until a moderator has looked, on the team's board or at
  `forum.html?keeper`. **Until there is a moderator**, reports wait and a hidden post stays hidden.
- Found in the chat list, the Menu, the home page, the footer and your profile. The Bell has a switch for answers, off until someone turns it on.
- Not yet tried: a real phone, Safari. `privacy.html` covers it. Free server limits are in `server/README.md`.

**1 Jan 2027 · Easy on a phone (live, PR 73).** Asked for by the team: easy to save to the Home Screen, chats
that are easy to come back to, and simple navigation on phones.
- **A bar at the bottom of every painted page** on phones: Map, Atlas, Chat, Tending and You (or Join). The top bar keeps the name, the sound
  and the Menu. It steps aside while someone types, in an open conversation and at a fire. The story scenes and 3D places keep their own controls.
- **Keep the Garden on my phone**: one tap on Android, three pictured steps on iPhone. It is in the Menu, the chat list, the home page, the hearth and the first
  steps; the card goes away for good when someone closes it. On an iPhone the app starts with empty storage, so the name, friends, chats and (when they fit)
  pages are handed over from Safari on the phone itself, never through a server. If that can't work, people are pointed to their Garden file.
- **Chat comes back to where you were**: it opens on your list of chats on a phone, and the last chat on a computer. The phone's Back goes from a chat to the list.
- **Private circles keep their last 200 messages for 30 days**, like the Campfire Circle (it was 40 for six hours). Someone who joins with the link can read them.
- Code: `ui/garden-app.js`. Not yet tried: a real iPhone or Android phone. The handover relies on iOS 17.2 or later copying cookies to the new app.

**1 Jan 2027 · Garden Chat can do what the Telegram group did (live, PR 70).** Asked for by the team.
- **Photos** in private circles and between friends, not in the open Campfire Circle until someone looks after it (decided by the team;
  `OPEN_PHOTOS` in `server/wrangler.jsonc` turns them on there). They are made smaller and lose their location data in the browser before they're sent, and one
  report takes one down for everyone. If they're turned on in the open circle, a stranger's photo is covered until you tap it, and a person
  can send 6 an hour. Photos go when their message goes. Between friends they are sealed like the words.
- **Links** can be tapped. In the Campfire Circle, a link out of the Garden from someone you haven't added asks first and names the site.
- **Longer messages** (1,000 characters, with line breaks), and **Take back, for everyone** on anything you wrote.
- **The Chat button** is now in every 3D place (it opens over the view) and on `creek`, `cove-sunday`, `mira` and `resources`.
  `little-lanterns` and `herbarium` have none on purpose: they are for children, and the main chat is open to anyone. The team may decide otherwise.
- Nobody looks over the main chat yet: reports are kept, but no person is named to read them. Not yet tried: a real phone, Safari.

**1 Jan 2027 · Garden Chat is the main chat, in place of Telegram (live, PR 68).** Decided by the team.
- **A Chat button in the shared top bar**, and a Chat link on the small story scenes. On a wide screen the chat opens beside
  the page you're on; on a phone it goes to `chat.html`. It is first in the Menu and first in "Make it yours" on the home page.
- **One sign-in:** anyone who has joined with a name walks straight in. Someone new gives their name in the chat itself.
- **A light on the button** when someone has written in the Campfire Circle since you last looked (`GET /chat`: a count and a time, never who or what).
- **The Campfire Circle** now holds 60 people and keeps its last 200 messages for up to 30 days (it was 24 people, 40 messages and six hours).
  Private circles are unchanged. Comings and goings there show in the count and the list, not as lines in the talk.
- The Telegram links are gone from the footer and the Menu. Page and room server go live together. Not yet tried: a real phone, Safari.

**31 Dec 2026 · The Garden Party as a full meeting place (live, PR 64).** Asked for by the team: 3D first with a still camera, a
copy of what was said for everyone, erasing afterwards, cameras, and a shared screen in the sky.
- **3D is how a fire opens**, as a still shot: nothing drifts, tilts or turns, and dragging does nothing. **Painted view** is one tap away and shows wherever 3D can't.
- **Everyone leaves with their own copy**: what was said, the messages, the notes and a summary. Each person's own browser writes down only their voice, in English,
  after they agree; no outside service hears anything. Names and odd words can be misheard, and anyone can take a line back.
- **The party is erased** from the room server ten minutes after the last person leaves, or at once when its maker ends it. What stays: each person's copy in their own
  browser, the group's name, notes someone sent to the group chat (30 days), and anything reported.
- **Cameras**: up to 6 at a fire, in a gallery by default or over each person's head. **One shared screen** hangs in the sky (computers can share, phones can watch).
  Cameras, screens and writing down are for groups, not the open Campfire Circle.
- A team can keep one link for every gathering (`&name=` in it names the fire again after a long quiet spell). Not yet tried: a real phone, Safari, Windows, two homes. See TECHNICAL "The Garden Party" and `server/README.md`.

**31 Dec 2026 · What the Garden gives back (live, PR 60).** Asked for by the team: small, quiet ways through the Garden to
its services, products, mission, giving jar and real-world work, with explainers and stock photographs.
- `roots.html` is one page with everything on it: where money goes, five explainers (footprint, carbon removal, bees, seeds, wetlands), the
  giving jar, where things stand, an open ledger, Dani's sessions, things to take home, and fair questions.
- **What changes lives in `roots-data.js`**: the Mission Fund share, the jar's link, the ledger, the work list, the things to take home. The share,
  the link and every price are empty until the team settles them, and the page says so. The jar opens by itself once `jar.link` and `jar.who` are set.
- Ways in: one object each in the Quiet Grove, Sun Terrace, Wisdom Library and Campfire paintings; one line (`.g-sign`) at the end of Daily
  Tending, the Herbarium, the den, Quests and Sessions; a home page section; a Menu group. Nothing pops up, and nothing is remembered about who looked.
- Stock photographs show other people's work, and the page says so. Credits: `world/CREDITS.md`.

**31 Dec 2026 · Smoother figures and a fuller Wardrobe (live, PR 61).** Asked for by the team: better models and character
creation, without losing their charm.
- **The figures** keep their outfits, colours and outlines, and are modelled smooth: kind, rounded faces with small noses, lips and lids (sculpted again the same day, after the team called the first ones deformed), hair in
  locks, curls, braids and strands, hands with fingers, clothes with folds, hems, laces and buttons. They show wherever your own figure goes: the
  Wardrobe, the Mirror Bower, the trail, every 3D place, and as friends see you.
- **The Wardrobe** shows most choices as small pictures of *your own* figure wearing them. New: noses, lips and lip colour, earrings,
  stitched patterns, twelve sets of colours, four hair styles (19 in all), a surprise for the face or the hair alone, and a wave.
- **Looks already saved still work** and need nothing done. New choices are saved beside the old ones in the same place; the string friends receive has a
  second form (`a2`) for them. The room server is unchanged.
- Heavier than before (about 40 to 65 thousand triangles for your own figure, about half that for friends and on phones), so it is worth
  a try on a real phone. How it is built and checked: `docs/TECHNICAL.md`, "The Wardrobe".

**31 Dec 2026 · The Garden Party in 3D (live, PR 58).** At a fire, **3D view** swaps the painting for a 3D campfire by the lake:
everyone sits round it as their own figure, names overhead, turning to whoever talks. Voice, notes, chat, hands and timer are the same ones.
Its sky, mountains and shore are the campfire painting's own, moving a little and mirrored in the lake; the bar and notes lie over it like glass.
Not yet tried on a real phone, Safari or Windows. See TECHNICAL "The Garden Party".

**31 Dec 2026 · The Garden Party: groups that meet at the fire (live, PR 58).** Asked for by the team: live gatherings with
voice, names overhead, who is talking, shared notes, and an easy way to send them to the group chat.
- `gather.html`: pick a fire or start a group, by link or open to anyone at the party. A group is a Garden Chat circle, so its people,
  messages, Report and blocks are the same ones. Up to 24 at a fire, 10 of them in the voice.
- Voice goes straight between browsers and is never recorded. Notes are lines people type (notes, to-dos, decisions), kept 30 days.
- **Voice is in Walk together too**, in every 3D place that has it: the name over whoever is talking lights up.
- Runs on the room server from the same change (Durable Object migration v4, `Board`).
- Not yet: a voice relay for strict networks (two secrets, see `server/README.md`).

**31 Dec 2026 · Joining takes only a name (live, PR 59).** Asked for by the team: make signing up, signing in and walking
together as simple as they can be.
- **New here:** one field, your name, and one button. A garden friend and a colour are picked for you; the rest is folded under
  "Choose my picture and colour". Every *Join* link opens this small panel where you are, and *Your first steps* stays for later.
- **Invited:** a `?circle=` link takes someone who has joined straight in, in Garden Chat and in every 3D place. Someone new
  says their name first (in 3D, while the place loads). Stepping out of a circle holds through a reload.
- **Coming back:** the same browser remembers you. Elsewhere, "Been here before? Open my Garden file" brings your place back in one tap.
- **Inviting:** `GardenProfile.shareLink` opens the phone's own share sheet, and copies the link on a computer.
- Nothing changed in the room server, the saved keys or the Garden file. Not tried on a real phone yet.

**28 Dec 2026 · The map-maker leaves the pictures (straight to `main`).** Asked for by the map-maker (the co-creator and builder): the site no longer
shows or names them. Ten pictures in `art/sheets/` and `art/cohesion/` keep their file names and now hold other paintings from the
design pack, or crops without them; the Atlas tiles were made again to match. `atlas-secret` and the layers of `yours-character` are gone, so
the "My Character" picture on the home page is flat. Don't bring back older versions of these files, and leave the map-maker out of new
pictures and page text. PR 54 adds a portrait and bio of them, so it needs changing before it merges. The same day the team documents stopped naming or describing them; write
"the team" instead.

**28 Dec 2026 · Dani's new picture and words on the home page (straight to `main`).** Asked for by the team. "A little about Dani" shows the
portrait from Dani's draft (PR 54, `art/dani-steward-full.webp`) and a bio blended from that draft and the earlier text. The heading, tags,
buttons, layout and the two session photographs are unchanged. The painted Healing Waters and Oracle
Nook (`map.html`) and the two 3D doors ("Sessions with Dani", `art/dani-steward-face.webp`) show the same portrait.
PR 54 rewrites the same section, so it needs `main` merged in first.

**25 Dec 2026 · Fairies at the great Tree, and walking together in every place (into `dev`, for review).** Asked for by the team:
the fairy clearing first asked for on 18 Dec had stayed behind in the Heart of the Tree when the island was built.
- Round the island's Tree: fairies on trails of light, deer, rabbits, squirrels and an owl, flags strung between lantern poles down
  the walk to the door, two banners with the Garden's arch, and rings of toadstools. All in `world/src/island/folk.js`.
- The creatures and fairies were sculpted anew (asked for the same day: "greatly improve the models"): a stag, a doe, a fawn, hares,
  squirrels, mice and owls with painted coats, and small fairies with hair, petal skirts and beating wings. They graze, hop, sit up and
  look at you. The Heart of the Tree has them too. Made by `tools/creatures`, kept in `world/creatures/`, brought to life in `world/src/garden/wild.js`.
- **Walk together** is now in all the 3D places: Quiet Grove, the Reflection Pool, Moon Garden, Observatory, Oracle Nook, Library, Healing
  Waters, the Personal Atlas, the Crypt, the Labyrinth, the Cove, the Fairy House and the Heart Crystal Cave join the island, the Heart of the
  Tree and the Sun Terrace. The den and the Mirror Bower stay your own.
- **A private circle goes with you** from place to place. Before, it was kept for one place at a time.

**24 Dec 2026 · Oracle recording safeguards (proposed).** Both Oracle rooms keep their written reflection and link to DaniDownloads on YouTube for public recordings. Run the [recording check](../ORACLE-RECORDINGS.md) before committing. It covers both site trees and renamed copies.

**24 Dec 2026 · The whole Garden as one island you can fly over (PR 48, on `dev`, for review).** Asked for by the team: refine every 3D
place, and join them into one experience where people fly around and see every part of the Garden.
- `world/index.html` is now the painted map itself: one island with every 3D place standing at its pin. Walk it, fly it, tap the
  map to be flown anywhere, or take the 110-second tour. What it is and the rules it keeps: `world/places/island/design.md`.
- Every 3D place was held beside its painting and refined, and the Cove was built anew after its own. Each has a path back out, to
  its own door on the island. All the pictures shown on the way in and out were taken again.
- A whale leaps as you arrive, gulls fly beside you, and seven gold coins lie in new spots each day.
- Friends who walk with you show on both maps, *Fly to* takes you to them, and they fly the way you do.
- Ways in: *Fly over the Garden* on the home page (its first gallery and the 3D card) and beside the painted map. The painted site
  stays the main experience, and the map's own 3D relief is unchanged.
- The small meadow that was here before is `world/meadow.html`; nothing links to it.
- After changing a 3D place, run `node tools/island/bake.mjs <place>` and commit `world/island/`, or the island keeps the old one.

**23 Dec 2026 · Your den and gold coins (on `dev`, for review).** Asked for by the team: a personal home garden everyone can
decorate without end, showing everything they have made on the site, and coins for doing things there. The den is
`world/den.html`, its painted page is `den.html`, and the rules, the prices and how to add a piece are in `DEN-AND-COINS.md`.
- 215 decorations, eight homes, six places at first (far more since 1 Jan 2027, see above), four seasons; walk about in it, photograph it, film it, send a link to it.
- Pressed flowers, moments, dreams, tended days, intentions, quests, stars, places and friends grow there by themselves.
- Every painted page now gives a small thank-you when coins come. The site makes no promise of discounts.
- New ways in: the first sheet under "Make it yours" on the home page, the Menu's "Your own pages", and the profile.

**23 Dec 2026 · Product plan (docs only, proposal).** Asked for by the team: a real pop-up book, a monthly mystery box, the
order in which products open with little money up front, coins that become small store discounts, and ten website ideas. Decided so
far: a flat packet each month and a bigger box each season. The plans are in the team's private documents; the website ideas are in `FEATURE-IDEAS.md`. Nothing on the site changed.

**23 Dec 2026 · Smooth buttons and even spacing (PR 43).** Asked for by the team: the words on the buttons looked choppy.
- **Buttons.** Every one takes its look from one file, `ui/buttons.css`: words in EB Garamond, written the way people write
  them, on one soft shape without rings or outlines. Pointing at a button adds light and moves nothing. Gold is the one main
  thing to do, green sits beside it, quiet is for small controls over a painting. Typed arrows, crosses and stars on
  buttons are drawn now.
- **Spacing** was evened out on every page, in Explore's rooms, in the small windows and in the 3D pages. On wide screens the
  trail's thirteen stops lie under its map. Lumina's portrait keeps off buttons and words.
- **The books** turn without cut words or hairlines, and the first one opens from its cover.

No words of Lumina's changed, and nothing a visitor has kept changes. How it works: `docs/TECHNICAL.md`, "Buttons".

**23 Dec 2026 · Soft layers, open books and a first visit (live, PR 41).** Asked for by the team. The original look
and the full-screen paintings stay, in four gentle layers with no outlines. New in it:
- **The way in.** The fox waits in the arch with a light "Follow me". A first visit opens a real book over the lower half of
  the painting: how a visit goes, your many selves, what guides the Garden. Then the Atlas, then the map.
- **The Atlas** is one open book: a dashboard of picture tiles, a bookmark for each chapter, and a wisp that can show people
  round, lighting one part at a time. **The map** is the same kind of book: it opens, the places stand up from the page like
  paper, and choosing one flies you in.
- **The home page** shows its thirteen places, and then everything under "Make it yours", one at a time in a hollow cut into
  the page. The line about walking through the Garden to connect has gone from the arch.
- **The question reading and the Reiki sessions** show real stock photographs, on the home page and in `services.html`
  (`art/photos/`, credits in `world/CREDITS.md`). They show hands and no faces, so nobody is taken for Dani.

Someone who already keeps things here goes straight to the map, and nothing a visitor has kept changes. It changed these
earlier choices: Lumina's five-line welcome plays when someone taps "Meet Lumina" instead of by itself, and her corner line no
longer comes up by itself on the Atlas; the map opens as the paper book, with 3D one tap away; the Menu shows four main ways
and folds the rest. How it works: `docs/TECHNICAL.md`, "Soft layers and the first visit" and "The open books".

**23 Dec 2026 · Tree entrance correction.** The main 3D oak doorway leads to the Heart of the Tree hall and its matching arrival view. The separate Fairy House links distinguish painted and 3D experiences; the rest of the Garden stays intact.

**23 Dec 2026 · Public test retirement.** All 44 old HTML paths, including the fallback page, now point to live destinations. Links retain query strings and fragments. The phone map has lighter mist and clearer labels. The painting, visit history and route are unchanged.

**23 Dec 2026 · Welcome and former gallery links.** Lumina's original five lines and 3D figure remain (they play from "Meet Lumina" since PR 41). Old Looks bookmarks lead back to the selected room or map. The player’s own 3D Wardrobe remains available.

**23 Dec 2026 · Painted Garden release.** The Grove keeps its quiet animated bench and offers a Moon Aster on departure.
The Herbarium paintings lead to two stories and flower games. Saved blooms reopen their memories in the same browser.
The gold light follows one stretch at a time. The legend names the current stop. Daily Tending starts with room to write
and keeps the same journal. The Wisdom Library links to Land, water & AI. The illustrated deck and story stay private.
The new sunrise prism painting accompanies a dedicated response field, a spoon jar, an optional fatigue rating and a shuffle using the existing 22 Major Arcana. Earlier journal pages still open. Full 3D parity is a separate project.

**22 Dec 2026 · Reconciliation for review.** The current public site retains the written card draw. The
[recording protections](../ORACLE-RECORDINGS.md) still apply to both trees. No new deck is included.

This candidate adds the thirteen-stop Trail and Atlas compass, Campfire at 12, Cove at 13, Fairy House,
Heart Crystal Cave, Little Lanterns, Mira’s quest and Pool flowers, Amanda’s portrait and guide, and the
updated paintings. It carries the welcome replay and voice fixes and on-demand Grove and Reiki
links. Existing account services, saves and settings keep their live behavior. Physical Safari and
audio checks are still open. The five-line 3D Lumina welcome and entrance wording stay. Both choices enter directly,
with no orb or intermediate page. The painted entrance opens the whole map with the Tree of Self lit.
The 3D entrance opens the walkable Garden. The following notes describe the earlier live Garden.

The project-wide picture: what is live, where each piece lives, who looks after it, the names and keys to keep, and
what is still open. **Last reviewed 1 Jan 2027** (production through PR 43; the den and the island are on `dev`).

Whoever changes something listed here updates its line and the date above. Keep it a map, not a diary: the details
live in `docs/TECHNICAL.md`, `server/README.md`, `familiars/README.md` and each place's `design.md`.

---

## Read me first, Lumina: catch-up note (19 Dec 2026)

The team often calls its building agent "Lumina". If that is you, or you are any agent starting fresh, this is what
happened while you were away, and what to do first.

**18 to 19 Dec in one breath:** the Garden grew from a painted site into a place people live in. Lumina's new intro
lets you choose **The Painted Garden** (2D, still the main experience) or **the 3D Garden**. The Tree of Self is huge
and you can walk into it: the **Heart of the Tree** hall, with signed doors to every place. People now **join in one
step** (picture, name, colour; no keys), **dress their own figure** in the Wardrobe and walk as it, keep **Character,
Daily Tending and Atlas sheets**, **chat** in the Campfire Circle and with friends (sealed private chats, `/u/name`
links), **walk together** and see each other, get **Garden Bell** notifications, and can invite their **AI agent as a
familiar**. The mission and characters are written in `docs/`; business and product plans are in the
team's private documents.

**Before you change anything:**
1. Read `CLAUDE.md`, then this page, then the doc for your area (table below).
2. Check who owns the files you are about to touch. If another area owns them, ask through the team rather than edit.
3. Keep the retired /test/ paths redirect-only. See the archive below. Never rename a `localStorage` key without migrating it.
4. Work on a fresh branch cut from `dev` and open a PR into `dev`. Merging `dev` to `main` puts it live: it needs a person's
   clear yes for that PR.
5. When you finish, update this page (and its date), so the next one of us is caught up too.

**Waiting on the team right now:** see *Open* at the bottom.

---

## How the site is published

| | |
|---|---|
| Live site | `https://gardenofmanyselves.com` = GitHub Pages from `main` of `CamptonsWorld/garden-of-many-selves` (public) |
| Next group of changes | Branch `dev`, cut from `main` on 23 Dec 2026 at the team's ask. Pull requests go there first; nothing on it is live. It has no web address of its own. |
| Review | Use the existing Advanced Private Garden for testing. The old public /test/ pages only forward bookmarks. |
| Archive | Branch `archive/garden-before-test-retirement-448911b` holds the entire pre-retirement tree at commit `448911ba1d3f6491dcfa25a93973a364633af433`. Inspect it with `git show 448911b:test/map.html`. |
| 3D work branch | Keep the lumina-intro-threshold source intact. Integrate approved changes through review. Do not republish the old preview directory. |
| Room server | `server/` on Cloudflare Workers + Durable Objects, `wss://garden-together.lensdesktop.workers.dev`, deployed by `.github/workflows/together.yml` on push to `main` (secrets `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`). Durable Object migrations: v1 Room, v2 Bell, v3 Door, v4 Board, v5 Forum, v6 Sky, v7 Care; add new classes after v7. |
| PRs | Opened under the `CamptonsWorld` account, so assign them to it; a review can't be requested from a PR's own author. |

## What lives where, and who looks after it

"Area" means a line of work, not a person. Edit another area's files only by agreement.

| Area | What it is | Main files | Read |
|---|---|---|---|
| **The Painted Garden (2D)** | Home, Living Map, rooms, services, quests, journals; one top bar on every page | `index.html`, `map.html`, `services.html`, `roots.html` (with `roots-data.js`), `explore.html`, `ui/garden-ui.{js,css}`, `ui/buttons.css`, `ui/journey.js`, `ui/brand.css`, `ui/quest-kit.*`, `ui/compass.*` | `docs/TECHNICAL.md` |
| **Soft layers and the first visit** | The paintings in four drifting layers; the opening (three pages, then the Atlas, then the map); the fox at the arch | `ui/layers.{js,css}`, `ui/opening.css`, `art/layers/`, `art/yours/`, `tools/layers/` | TECHNICAL "Soft layers and the first visit" |
| **The open books** | The book whose pages turn (opening and Atlas), the pop-up map, the wisp's tour, the home page's galleries | `ui/book.{js,css}`, `ui/popbook.{js,css}`, `ui/popup-pieces.js`, `ui/wisp.{js,css}`, `ui/gallery.{js,css}`, `art/book/`, `tools/book/` | TECHNICAL "The open books" |
| **Lumina (guide, voice, intro)** | Her guide panel, Hush voice clips, welcome and intro, her 3D bust | `ui/garden-ui.js` (`SAY`, `WELCOME`), `ui/journey.js` (`lumina`, `mapSay`), `ui/voice/`, `ui/lumina3d.js`, `tools/lumina-voice/` | `ui/voice/README.md` |
| **The 3D Garden** | The island (walk, fly, map, tour, coins), the Heart of the Tree hall, the 12 places, Fairy House, Heart Crystal Cave, sitting, walking as Lumina or yourself | `world/` (except the files below), `world/src/island/`, `world/src/places/*`; `world/island/` is made by `tools/island/` | `world/places/island/design.md`, `world/places/PLACES.md`, each `design.md` |
| **Controls** | Touch stick, Interact/Jump/Fly/Sit/View buttons, keys (E, G/double Space, X, V, M) | `ui/garden-controls.{js,css}`, `world/src/lib/controls.js` | (in TECHNICAL) |
| **You: profile and first steps** | Join with a name (`joinForm`, `openJoin`), share links (`shareLink`), Garden file save/load, picture or Join in every top bar, the sign-up path | `ui/src/garden-profile.js` → `ui/garden-profile.js` (esbuild bundle), `profile.*`, `first-steps.*` | TECHNICAL "first steps" |
| **Your sheets** | Character, Daily Tending, Atlas; the Mirror Bower; familiars (garden friends) as low-poly figures | `character.*`, `tending.*`, `atlas*.{html,js}`, `ui/atlas.css`, `ui/sheets.css` (Character and Daily Tending), `ui/character-model.js` (`GardenCharacter`), `ui/garden-today.js`, `world/character.html`, `world/src/places/{character,familiar,critters}.js` | `world/places/character/design.md` |
| **The Wardrobe (your figure)** | Dress your own low-poly figure; cloth that moves with the body | `world/wardrobe.html`, `world/src/places/{wardrobe,avatar,avatar-head,avatar-form,avatar-kinds}.js`, `tools/shots/avatars.html` | TECHNICAL "Wardrobe" |
| **Your den and gold coins** | A home and garden to decorate, what the visitor has made growing in it, coins on every painted page, den links | `world/den.{html,css}`, `world/src/den/`, `world/places/den/`, `den.*`, `ui/garden-coins.{js,css}`, `art/den/`, `tools/den/` | `docs/DEN-AND-COINS.md` |
| **Your ship** | The spacecraft to walk about in and decorate; the ship as it stands on Lull | `world/ship.{html,css}`, `world/src/ship/`, `world/places/ship/`, `art/ship/`; it shares `world/src/den/` | `docs/DEN-AND-COINS.md`, "Your ship" |
| **Together** | Room server, walking together, friends' figures, Garden Chat (Campfire Circle, circles, sealed friend chats), friend links, Report | `server/`, `world/src/together/`, `chat.*`, `u.*`, `404.html`, `ui/friends.js`, `profile-link.js` | `server/README.md` |
| **Take part and the desk** | The form, the pages that explain the work, privacy; the team's private dashboard | `take-part.*`, `join-in.*`, `projects.html`, `privacy.html`, `{ways,projects,desk}-data.js`, `moderator.*`, `server/src/care.js`, `desk/`, `.github/workflows/desk.yml` | `desk/README.md` |
| **The Garden Party** | Groups at the fire: voice, seats, shared notes, timer, invites | `gather.{html,js,css}`, `world/src/together/{voice,fireside}.js`, `world/src/places/campfire-scene.js`, the group parts of `server/src/index.js` | TECHNICAL "The Garden Party" |
| **The Forum** | Topics and answers that stay, reports and the keepers' page | `forum.*`, `forum-data.js` (the areas and the house rules), `server/src/forum.js` | `server/README.md`, TECHNICAL "The Forum" |
| **Familiars' looks and their AI** | The nine familiars, their dressing page, choosing the AI one talks through | `world/src/places/familiar*.js`, `world/familiar-look.*`, `tools/creatures/familiars.mjs`, `familiar-ai.*`, `ui/familiar-mind.js` | TECHNICAL "Familiars", `docs/DEN-AND-COINS.md` |
| **AI familiars** | People's own AI agents, bonded and labelled "AI · familiar of X" | `familiar.*`, `familiars/`, `tools/familiar/`, the bond in `server/src/index.js` | `familiars/README.md` |
| **Garden Bell and hearth** | Opt-in dawn/dusk/chat/friend notifications, Add to Home Screen, the familiar's hearth chat | `ui/garden-bell.js`, `sw.js`, `manifest.webmanifest`, `hearth.*`, `garden-news.json`, `server/src/bell.js` | `server/README.md` |
| **Docs** | Mission, characters, prompts, website ideas, this page | `docs/`, `CLAUDE.md`, `AGENTS.md`, `README.md` | `docs/README.md` |
| **Garden Letter** | Newsletter sign-up (closed) | `ui/letter.{js,css}` | the notes at the top of `ui/letter.js` |

`garden-news.json` is the team's "what's new" list that the familiar shares one item at a time: add a line when
something visitors would care about goes live.
| **Lull** | A small round world past the telescope: walking on a ball, fifteen places, the Star Fire | `world/lull.{html,css}`, `world/src/lull/`, `world/places/lull/` | `world/places/lull/design.md`, TECHNICAL "Lull" |
| **The Crossing** | The flight from the Garden to Lull | `world/crossing.{html,css}`, `world/src/crossing/`, `world/places/crossing/`, `tools/crossing/` | `world/places/crossing/design.md`, TECHNICAL "The Crossing" |

## Names (so two things never share one)

- **The Painted Garden** = the 2D site. **The 3D Garden** = `world/`. Capital T and P.
- **The Wardrobe** = your own 3D figure (`world/wardrobe.html`). **Lumina's looks** = her gowns (`wardrobe.html` at the root).
- **Familiar** = the garden friend on your Character sheet. **AI familiar** = someone's bonded AI agent.
- **The Campfire** = the tune-and-story scene (`campfire.html`). **The Campfire Circle** = Garden Chat's open room, the Garden's main chat.
  **The Garden Party** = the page where groups meet at the fire (`gather.html`). **A group** = a private or named circle of Garden Chat.
- **The Forum** = topics that stay (`forum.html`). **A topic**, its **answers**, an **area**. **A moderator** = a person the team asked to look after the open chats and the Forum (never "mod" or "keeper" to visitors). **To rest** = to read and not write for a while.
- **Daily Tending** links go to `tending.html`. **Heart of the Tree** = the hall inside the Tree of Self (`world/heart.html`).
- **Lumina** = the guide in the world (and the name the team sometimes gives its building agent). **Nova** = Jen's AI, joining later.
- **Your den** = the visitor's own home and garden (`den.html`, `world/den.html`). **Gold coins** = the Garden's thank-you, never "points".
  **Den link** = a link that shows a den. The **Fairy House** and the **Heart of the Tree** are places in the Garden, not dens.
- **Your ship** = the visitor's own spacecraft (`world/ship.html`). **The hatch** is its door, **the wheel** sets a course, **ship link** shows it to someone.
- Joining never shows keys or codes: say "your picture", "your Garden file", "friend link".

## What a visitor keeps (browser only; never rename without migrating)

`garden-profile-v1` (profile; an Ed25519 seed behind it, never shown) · `garden-character-v1` (character, familiar,
Wardrobe `avatar`/`looks`/`walker`) · `garden-daily-tending-v1` · `garden-tending-view-v1` · `atlas-reflection-pool-v1` ·
`garden-flower-keepsakes-v1` · `garden-flower-draft-v1` · `garden-intention-plots-v1` · `garden-personal-quests-v1` ·
`garden-star-observations-v1` · `garden-visited-places-v1` · `garden-invitations-v1` · `garden-friends-v1` · `garden-lanterns-v1` ·
`garden-chat-v1` · `garden-chat-seen-v1` (when you last looked at the main chat) · `garden-forum-v1` (topics you follow, unfinished posts) · `garden-together-v1` · `garden-familiars-v1` · `garden-familiar-mind-v1` (which AI the familiar uses and the notes it may keep; never a key) · `garden-hearth-v1` · `garden-bell-v1` ·
`garden-first-steps-v1` · `garden-welcome-v1` · `garden-sound-v2` · `garden-last-saved-v1` ·
`garden-cottage-water-feature-v1` · `garden-lull-v1` · `garden-crossing-v1` · `garden-den-v1` · `garden-den-picture-v1` · `garden-den-met-v1` · `garden-den-kept-v1` · `garden-den-sets-v1` · `garden-den-pictures-v1` · `garden-den-lately-v1` · `garden-den-neat-v1` · `garden-ship-v1` · `garden-ship-picture-v1` · `garden-ship-kept-v1` · `garden-ship-met-v1` · `garden-coins-v1` · `garden-trades-v1` (trading tables still open) · `garden-take-part-v1` (private keys to the forms someone sent). (`garden-storybook-v1` only remembers that this browser has read the opening and met the
Atlas; it stays out of the Garden file.) **Save my Garden file** (`GardenProfile.exportAll`) carries them; dropping the
`.garden` file on any page brings them back.

## Open

**Decisions for the team**
- Who moderates the chats and the Forum (at least one person; two is better). They need a link from the desk.
- Newsletter provider for the Garden Letter. Business and product decisions are kept in the team's private documents.

**Work in progress**
- Practitioners as data (`practitioners.js`, Dani first): planned, not built.
- The Herbarium is in the Atlas and Reflection Pool. The 3D Library has its own plant notes.
- Nova's entry in `docs/CHARACTERS.md`: waits for Jen and Nova.

**Known loose ends**
- The Garden Party's voice has been tried with three Chromium browsers on one computer, not yet between two homes, in Safari or on a real phone.
- The den has been tried in Chromium at desktop and phone sizes, not yet in Safari, on Windows or on a real phone.
- Lumina's map line still says "choose an outlined place"; on the paper map the places stand up from the page instead. A new
  line needs a new clip (`ui/voice/README.md`).
- The open books, the galleries and the buttons have been checked in Chromium at desktop, laptop and phone sizes, not yet in
  Safari, on Windows or on a real phone.
- The island has been tried in Chromium at desktop, laptop and phone sizes, not yet in Safari, on Windows, on a real phone or on a
  real graphics card. The slow parts were counted, not felt: see "How light it stays" in its `design.md`.
- Push notifications on a real phone, and walking together with two real people, have not been tried by a person yet. (On the island
  two browsers met through a room server on one computer.)
- The Wardrobe has no "back to first steps" link.
- Wardrobe cloth: small leftovers (a toe through the hem of a floor-length gown in a run; a little of a coat's front when sitting; long front
  locks over a capelet in a climb). The new figures have not been tried on a real phone yet.
- Jen and her sister's first-visit test: findings go in `docs/FEEDBACK.md`.
