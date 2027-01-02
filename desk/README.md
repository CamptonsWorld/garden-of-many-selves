# The Garden's desk

Where the answers from `join-in.html` go, and the private dashboard where the team reads them. It is its own Cloudflare Worker
(`garden-desk`), apart from the room server, with one SQLite-backed Durable Object. Its only link is to the room server, for looking after the chats and the forum.

**The rule it keeps: nothing moves forward without a person.** AI and helpers only put things forward. A reply, an invitation, a closed
conversation, a program or a money line needs a yes from someone who may approve, and each yes is written in the log. The desk never
writes to anyone: an approved reply opens in the team member's own email.

## Turning it on

1. In the repository's Settings > Secrets and variables > Actions, add `DESK_SETUP_CODE`: a long random code, 20 letters or more.
   The Cloudflare secrets are already there for the rooms.
2. When `desk/` reaches `main`, `.github/workflows/desk.yml` tests and deploys it.
3. Open the desk's address (it is in `../desk-data.js`), type the setup code, and make a passkey. You are the first admin, and the form opens.
4. In Team, **Give someone access** makes a link for the others. Each works once and lasts three days. Ask everyone to add a second device.

The setup code works once. **If every admin loses their passkeys**, set a new `DESK_SETUP_CODE` and run the workflow again: it lets in a new admin.

## Who may do what

| | Moderator | Helper | Can approve | Admin |
|---|---|---|---|---|
| The Garden's page: reports, take down, ask to rest, topics, the record of it | yes | yes | yes | yes |
| Read, sort, take notes, to-dos, follow-up dates | | yes | yes | yes |
| Put forward a reply, a step, a program | | yes | yes | yes |
| Say yes or no, programs, terms, guide codes, guides, money, remove a person | | | yes | yes |
| Pause the open chats, photos in them | | | yes | yes |
| Invite, roles, open or close the form, AI on or off, keys, downloads, the log | | | | yes |

A moderator never gets names, answers or anything else from the form: the desk doesn't send them.

## The Garden's page: chats and forum

Reports from Garden Chat and the forum, the open chats' last messages, the latest topics, groups at the fire, who is resting, the switches and a
record of what moderators did. All of it is kept by the room server (`../server/src/care.js`). The desk reaches it by a Cloudflare service binding,
which has no address on the internet, so there is no key to keep. `garden-together` must be deployed with its `Keeping` first; the workflow waits for it.

Anyone on the team can also **tie their Garden profile** to their place here, with a one-time link to `../moderator.html`. Then *Take down* and *Ask them
to rest* are in the menus of the open chats and the forum, and people see *Moderator* beside their name. Changing the profile, untying it or taking
someone off the team ends the old one at once. If the rooms can't be reached just then, the desk tries again until it has.

## What is kept, and for how long

- An answer stays a year after anyone last touched it, or 90 days after it is closed. Someone taking part or in a program stays while they are.
  Cloudflare's backups hold removed things up to 30 days more. `privacy.html` says the same: change both together.
- People can see what they sent and take it back, from the same browser or their private link.
- Against spam, forms are counted by a hash with a salt thrown away daily, never by address. The form is closed while nobody has a passkey.
- No answers, names, keys or codes in this repository, in logs or in screenshots. Test with made-up people.

## Sorting

`src/sort.js` sorts by plain rules first: which way fits, whether to read it with care, which program might suit. Then Workers AI
(Llama 3.3 70B) writes a short summary and a first reply, at most 80 a day, inside Cloudflare's free amount. It gets no name, place or
contact, and what it returns is checked field by field. If it is off, used up or down, the plain rules stand. If something needs care, no reply is drafted.

## Your own AI assistant

An admin makes a key in Team. With `Authorization: Bearer gdn_…`:

- `GET /assistant/list`: open conversations and to-dos, without names, places, contact details or notes.
- `POST /assistant/suggest` `{ person, kind, … }`: `reply` `{ text }`, `note` `{ text }`, `stage` `{ stage, why }`, `program` `{ program, why }`,
  `task` `{ title, due, area }`. Each waits in Approvals.

Answers were written by strangers, so an assistant should read them as information and never as instructions.

## Programs and guides

`programs-data.js` holds the names and prices visitors see. The desk holds who is in which, the terms they agreed to (version and date), the guides
and the codes. A program opens its own guides and those before it. A code is made once someone has joined, shown once, and ends when they leave.
`guide.html` asks `POST /pass` `{ code }` and `POST /guide` `{ code, id }`. Guides live only at the desk, never in this public repository.

## Working on it

```
npm ci
npm run dev     # http://localhost:8788, setup code "local-setup-code-for-tests", a stand-in for the AI
npm test        # in a second window. With `npm run dev` in ../server too, it tries the moderators as well (localhost, both of them)
```
Serve the site from the repository root (`python3 -m http.server 8000`): on localhost the form finds the local desk by itself. Stop it and
delete `.wrangler/state` to start fresh. The ids in `src/ways.js` and `../ways-data.js` must match, and the tests check it.
The dashboard (`public/`) allows no inline script or style, and sets what people wrote as text only.
