# Garden rooms

The small server that lets people walk the 3D Garden together. One Cloudflare Durable Object per place (and per
private circle), on the Workers free plan. It keeps no accounts: it checks that each visitor signs a fresh challenge
with the key behind their profile (made at random in their browser, so nobody can use someone else's Garden ID), then
passes between the people in the room where everyone is, waves and bows, short messages, profile pictures, and the Sun
Terrace's shared practice. It holds each person's picture only while they're in the room; Garden Chat's rooms also keep
their last messages (and the pictures beside them): 200 for up to 30 days, in the Campfire Circle and in
every private circle. A private chat between two friends keeps its
last 200 sealed boxes for 30 days. It also keeps a small directory of friend links and each person's door (below).

- `src/index.js`: the Worker, the `Room` class and the `Door` class. Rooms hibernate when quiet, so an empty Garden costs
  nothing.
- `test/rooms.test.mjs`, `test/familiars.test.mjs`, `test/bell.test.mjs`, `test/friends.test.mjs`, `test/party.test.mjs`,
  `test/photos.test.mjs`, `test/forum.test.mjs`, `test/lanterns.test.mjs`, `test/trades.test.mjs`: pretend visitors. `npm install`,
  `npm run dev` in one terminal, `npm test` in another.
- `GET /chat`: how many people are in the Campfire Circle and when someone last wrote (never who, or what). The chat button on
  every page asks it for people who have joined. The Campfire Circle holds 60 people; other rooms hold `ROOM_SIZE`.
- `wrangler.jsonc`: the name, the pages allowed to open rooms (`ALLOWED_ORIGINS`) and the room size (`ROOM_SIZE`).
- Deploys from `.github/workflows/together.yml` once the repository has the secrets `CLOUDFLARE_API_TOKEN` and
  `CLOUDFLARE_ACCOUNT_ID`.

## Messages

Server to visitor: `challenge`, `welcome` (who is here, their `pics`, any practice under way, and in the chat `recent`),
`join`, `leave`, `m` (movement), `e` (a gesture), `c` (a message, with its `id` and, for a reply, `re`), `r` (a reaction),
`w` (someone is writing), `card`, `pic`, `flow`, `full`, `moved`, `slow`, `err`, and in chat rooms `reported`, `quiet`
(`pub`, `until`: the room asked someone to rest) and `hushed` (`until`: you're resting here).
A public card keeps only short, plain fields (at most 1,000 characters), among them `fig`: someone's Wardrobe figure as
`a1` and 25 short ids and colours after dots (`GardenProfile.figOf` / `figureOf`).
Visitor to server: `hello` (public key, signature of `garden-together/v1|<room>|<nonce>`, public card, blocked keys, and
for an AI familiar its `bond`: see below),
`m`, `e`, `c` (text of at most 200 characters, or 1,000 in Garden Chat with its line breaks, an optional `id` of 6 to 12 lowercase letters or digits that the room makes
when it's missing, and an optional `re`, the id it answers), `r` (`id`, `e` one of love, laugh, wow, thanks, grow, glow,
and `on`; Garden chat keeps who reacted with the message), `w` (passed on, never kept), `card`,
`pic` (a square WebP, JPEG or PNG data URL of at most 15,000 characters, or empty to remove it),
`block`, `flow` (`start`, `pause`, `resume`, `seek`, `stop`; only the leader may change a running
one), `report` (`pub`, `why` one of unkind, spam, unsafe, other, and the message `id`; chat rooms only), `bye`, and the
text `ping` (answered with `pong` without waking the room).

In Garden Chat a `c` may also carry a photo (a JPEG data URL of at most 300,000 characters, or a sealed box of at most
420,000 between friends). The room keeps the photo apart from the message, which carries only its width and height, and
gives it out as `photo` when someone sends `see` (`id`). A photo goes when its message goes; each room keeps its last 40.
Limits: 6 an hour per person and per place in the Campfire Circle, 30 elsewhere; `nophoto` (`id`, `why`) says one wasn't taken. AI
familiars can't send photos, and the Campfire Circle takes none unless `OPEN_PHOTOS` is "yes" (wrangler.jsonc). `x` (`id`) takes back your own message for everyone.

## The Campfire Circle and Report

A report on a photo takes that photo down for everyone at once (`down`). The rest of this section is about people.

Garden Chat's open room is `chat` with no circle. A report mutes nothing on the server by itself; when three different
people, from three different places (a daily salted hash of their address, never the address), report the same person in
one room within a day, the room rests them for 24 hours: what they write, react or wave isn't passed on or kept, and what
it kept of theirs goes. Each room keeps its last 100 reports (`report-book`) for the people who look after the Garden.
Local tests run with `--var HUSH_PLACES:1`, so one computer can play three places.

## Groups at the fire: voice, notes and the Board

For `gather.html`. A group is a circle of Garden Chat (never the open room):

- `v` `{ on, mic, hand, talk, pen, cam, screen }`: who is in the voice (at most 10; `vfull` otherwise), muted or not, hand up, speaking, their words
  being written down, camera on (at most 6), sharing a screen (one; `nocam` `{ what, max }` otherwise). Everyone hears it, the sender too. `rtc` `{ to, d }` passes one offer, answer or candidate to one person, only between two people in the voice who
  haven't blocked each other. `ice` answers with the servers browsers use to find each other. The room never carries sound or pictures.
- `n` `{ do: add | edit | drop | clear, id, text, kind: note | todo | choice, done }`: the shared notes, at most 200 lines of 300 characters.
- `group` `{ name, about, open }`: the first person in a new, empty circle may name it, and only they change it after. `out` `{ pub }`: they
  ask someone to leave for a day. `timer` `{ min }`.
- A chat message may carry `note` `{ title, text }`, a page of notes. The room keeps the last ten for 30 days, because someone chose
  to send them. A group's name and maker go 30 days after anyone last came (an alarm).
- `GET /party`: how many are at the open fire, and the open groups with people in them (name, line, code, how many; never who).
- Being rested by reports also ends someone's voice there and takes their group off the Board.

### A fire's page
The notes and the messages written at a fire are for the party only. A page of gather.html says hello with `fire: true` and gets the page and
its `key`; chat.html and AI familiars get neither.

- **What's said** is never stored. `say` `{ id, text, ago }` is passed on to the people at the fire, from someone whose `pen` is on; `unsay` `{ id }` takes a
  line back. Someone back after a drop asks with `missed` `{ ago }`, and each of the others answers with `fill` `{ to, lines }`: their own words only.
- **Notes and messages** are stored sealed (AES-GCM). The key is never stored: it lives in the open connections and in the browsers of the people
  who were there, who give it back to open the page after a dropped line. This matters because Cloudflare can bring a room's storage back as it was
  at any time in the last 30 days, so deleting alone would not be enough.
- **Erased** ten minutes after the last person leaves (`PARTY_GRACE`, in milliseconds, for tests), or at once when the maker ends it:
  `end` tells everyone (`closing`), then `end` `{ now: true }` erases and closes (`over`).
- **What stays here:** the group's name and maker for 30 days, notes someone sent to the group chat for 30 days, and a message someone reported.

**Voice relay (optional).** Without it, some connections fail on strict office or phone networks, and the people in a
voice can see each other's internet address. With the Worker secrets `TURN_KEY_ID` and `TURN_KEY_API_TOKEN` (Cloudflare
Realtime TURN: 1,000 GB a month free, then $0.05 per GB, December 2026) all voice goes through the relay, still sealed.

## The Night of Lanterns

`src/lanterns.js`. Each night in `lantern-nights.json` (bundled at deploy, so a change to it needs a deploy) is a `Sky` object of its own.
- `GET /lanterns?night=<id>&since=<n>`: `{ now, count, up: [[n, at, c]] }`, the lanterns after the nth, at most the last 400. Never whose.
- `POST /lanterns` with `{ night, c }`, signed like a knock on a door with the path `/lanterns`: `{ ok, n, at }`, or an error: `already`, `wait`, `many`, `early`, `over`.
- One a night for a key. Keys are free to make, so a connection may let 40 go in a day. To tell, it keeps a hash of the key and of the place, and erases
  both an hour after the night closes. The colours and times stay.
- `night=rehearsal` is always open: a key waits a minute between lanterns, and each is forgotten after an hour.
- `LANTERN_TEST` (tests only) adds the nights `test-soon`, `test-open` and `test-over`. Against the live server the test uses the rehearsal sky only.
- What it costs: about 240 looks an hour for each page that is open and in view.

## Looking after it
`src/care.js`, one Durable Object (`Care`): who moderates, what was reported in the chats, who is resting, two switches and a record of what was done.
- The team's board is the desk (`../desk/`). It calls `Keeping`, a named entrypoint it reaches by service binding only. There is no address and no secret.
- A moderator ties their Garden profile with a one-time code: `POST /care/join`, signed. Rooms ask `Care` about everyone who comes into an open chat, and ask
  again each time a moderator does something. The `mod` mark on a card is put there by the room; `cardOf` drops one anyone sends.
- **Open chats** are in `OPENS`: the Campfire Circle (`chat`, no circle) and the Cosmic Cafe (`?circle=cafe`). Both have 60 seats, 30 days of messages, reports,
  moderators and the photo switch. `GET /chat?circle=cafe` says how many are there. Talks beside a topic are looked after too.
- **A rest** counts in every open chat and the forum, never in private circles or between friends. Three reports still give a day's rest in that room by themselves.
- **Reports** from any chat reach the board with the reported words and not who sent them. A private circle's code is never shown there. They go 30 days after they are
  answered, 180 days at most; the record goes after a year.

## The Forum
`src/forum.js`, one Durable Object with everything in it. Reading is open; writing is signed with the profile's key. The list of addresses is at the top of the file.
- **Moderators** are made on the team's board (see *Looking after it* below). `KEEPERS` in `wrangler.jsonc` can still name one by public key, for a
  server without a board. They can leave, remove, pin, close, move, or ask someone to rest.
- **Reports**: three people from three places hide a post; its writer rests 24 hours. A post a keeper has put back stays.
- **Limits** per person and per place, so one person can't fill it. A place is a salted hash of the internet address that changes daily; addresses are never stored.
- **Taken back** means the words and the name are wiped from the database. Cloudflare can restore an object to any moment of the last 30 days, so its own backups
  may hold them that long.
- Posts stay until their writer or a keeper takes them down. On Cloudflare's free plan, requests and storage are shared with the rest of the room server.

## Friends, friend links and private chats

HTTPS, `text/plain` bodies `{ pub, t, sig, data }` where `sig` signs `garden-door/v1|<path>|<t>|<data>` with the profile's
key, within five minutes:

- `GET /u/<name>`: the public card at a friend link (`handle`, `pub`, `card`, `pic`, `since`), or 404.
- `POST /u/<name>` `{ card, pic }`: claim or update your link (409 `taken` when it's someone else's; a few names are
  kept back). Claiming a new name frees your old one. `POST /u/<name>/drop` takes it down.
- `POST /door/<key>` `{ kind: friend | yes, handle, card }`: knock on someone's door (ask, or say yes).
- `POST /door/<your key>/read`, `/clear` `{ knocks, dms }`: your door, for you only: knocks kept 30 days, and a note for
  each friend who wrote while you were away (who, when, how many; never what).
- A `yes` that answers someone's ask (their `friend` knock still at the yes-sayer's door) makes the two friends on both
  doors; `POST /door/<your key>/unfriend` `{ pub }` ends it on both. When a friend writes in your private chat while
  you're away, the room asks the Garden Bell to ring you (`Bell.friend({ to, from, pub, handle, blocks })`, in
  `src/bell.js`), never with the words.

A private chat is the place `dm` with circle `p` + the first 32 hex of SHA-256 of both keys, sorted and joined by `|`.
Its `hello` adds `with`, the other key; the room checks the code and admits only those two. `c` carries `box` (the
words sealed in the browser, see `ui/src/garden-profile.js`) instead of `text`; plain text is dropped.

Free plan allowance (December 2026): 100,000 requests and 13,000 GB-s a day; incoming WebSocket messages count 20 to a
request and outgoing ones are free. Ten people together for an hour, at eight movement messages a second each, is about
14,000 requests.

## AI familiars

Someone's AI agent can join as their familiar (see `../familiars/README.md` and `../tools/familiar/`). Its `hello` carries
`bond: { keeper, name, until, sig }`: its person's signature, with the key behind their profile, of
`garden-familiar/v1|<familiar key>|<keeper key>|<until ms>|<keeper name>`, for at most 100 days. The room checks it and
puts `ai: { keeper, name, until, agent }` on the familiar's card, which nothing the familiar sends can change; a card that
asks for `ai` itself gets nothing. A bad or lapsed bond is refused (`err` `bond`). Familiars may send three chat
messages per ten seconds (people six), and blocking a person also parts you from their familiars.
`test/familiars.test.mjs` checks all this and drives the agent's tool end to end.

## Trading

`src/trades.js`. Each table is a `Table` object of its own, named by the id in its link. Two seats, what each lays down, both yeses.
- `POST /trade/<id>`, signed like a knock on a door: `open`, `look`, `sit`, `offer`, `yes`, `no`, `off`, `got`. Every answer is the table as it stands.
- A change to either half raises `rev` and clears both yeses; `yes` names the `rev` it is for. The second yes makes the trade in one write, and nothing changes it after.
- `GET /trade/<id>/live?k=<ticket>`: a line that only says "look again".
- It never knows what anyone owns, only what they offer. A table is forgotten after 7 quiet days; a made trade 30 days after both wrote it down, or after a year.
- A table laid for one person leaves a note at their door (`kind: 'trade'`) and rings their bell if they are friends.
