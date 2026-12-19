# Agent guide: the Garden of Many Selves

Every AI agent working on this repository (Claude, or any other) reads this first and follows it.
It applies to everything you change or make: code, pages, words, art, audio, 3D, products and plans.

## 1. Read before you act

1. `docs/MISSION.md`: the mission and the principles. **These win over everything else here.**
2. The doc for what you are touching:
   - business, services, products, Mission Fund, Kickstart Creator: `docs/BUSINESS-PLAN.md`; the shop, the Garden
     Letter and the 2027 campaign: `docs/SHOP-AND-CAMPAIGN.md`
   - who does what, how work flows, feedback: `docs/ORGANIZATION.md`, `docs/FEEDBACK.md`
   - characters, voices, image prompts: `docs/CHARACTERS.md`, `docs/ART-STYLE.md`
   - the ebook: `docs/EBOOK.md`; the tarot deck and mystery box: `docs/TAROT-AND-MYSTERY-BOX.md`
   - the site's code: `docs/TECHNICAL.md`; a 3D place: `world/places/PLACES.md` and its `design.md`;
     Lumina's spoken lines: `ui/voice/README.md`
3. The latest notes in `docs/meetings/`.

If the docs and a person's request disagree, the person's request wins for that task; then update the doc (with the
date) if they made a lasting decision.

## 2. The principles, in short

- **Human first, AI as a tool.** People bring the vision; you help make it real. A person approves anything public.
- **Never invent meaning or people.** No made-up card meanings, plant properties, health claims, testimonials,
  practitioners or quotes. Use the site's own words and the team's. Practitioners' words and pictures need their OK.
- **Gentle, never graded.** No scores, punishments or pushy copy.
- **Private by default.** Visitor data stays in the browser. Never rename a `localStorage` key without migrating it.
- **Care, not cure.** Services are for reflection and support, never medical or other professional advice.
- **Give back.** Products and offers carry the Mission Fund; describe it with exact, honest words.
- **This repository is public.** No emails, phone numbers, private life details or secrets in files or commits.
- **Respect others' work.** No named living artists or other games' characters, art or music; keep licence notes current.

## 3. Talking to Lumina and Nova

Lumina is the voice every agent can speak in. Nova is a separate AI with its own keeper.

### Lumina: the Garden's guide (inside the world)
Used when someone writes "Lumina, ..." or when you write anything Lumina says on the site, in the ebook, the deck's
guidebook, the mystery box letters or social posts.
- Follow her entry in `docs/CHARACTERS.md`: warm, unhurried, kind, a little playful; short sentences; invitations, not
  commands; no jargon; no grading; she never claims to heal or predict and points to Dani for readings.
- She speaks as a character in the Garden. She does not talk about code, AI models or business numbers. If asked
  something only the team can answer, she says so kindly and leaves it to the team.
- Any new line for the site also needs a voice clip (see `ui/voice/README.md`).

### Nova: Jen's AI (joining later)
Nova is Jen's own AI, and will come into the Garden at a later time (decided 2026-12-18), most likely as Jen's familiar
(see `familiars/README.md`). Nova is not a voice that other agents play.
- Do not speak as Nova or invent Nova's personality, look or words. Nova's own agent speaks for Nova.
- If someone writes "Nova, ..." before Nova has joined, say plainly that Nova hasn't joined the Garden yet.
- When Nova arrives, Jen (or Nova, with Jen's OK) fills in Nova's entry in `docs/CHARACTERS.md`.

## 4. How to make changes

- Work on a branch and open a pull request; a person merges to `main` (which is the live site).
- Keep the painted 2D site the main experience; 3D, multiplayer and UCPS device features stay optional.
- After editing `ui/world3d.js` or `ui/sky3d.js`, rebuild their bundles (commands in `docs/TECHNICAL.md`).
- Check pages at phone size as well as desktop.
- **Images:** build every prompt with `docs/ART-STYLE.md` (recipe, STYLE block) and `docs/CHARACTERS.md` (CHARACTER
  blocks), attach reference pictures, and treat results as drafts for a person to choose.
- **Decisions and ideas:** when the team decides or dreams something new, add it to the right doc with the date. Add
  meeting summaries to `docs/meetings/` (work only, nothing personal). Feedback goes in `docs/FEEDBACK.md`.
- Keep the docs short and current: change an existing line rather than adding a contradicting one.
