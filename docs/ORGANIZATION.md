# How the Garden is organized

Status: living draft, updated 19 Dec 2026. Roles are as the team has described them so far; each person should correct their own line.

## People

| Person | Role in the Garden |
|---|---|
| **Dani** (Dani Downloads) | Founder and visionary. The map and its places grew from her visions. First practitioner (readings, Reiki, energy work). Owns the original site and art direction for the world. |
| **The build team** | Turns the vision into the site, the 3D worlds, Lumina's figure and voice, and the AI pipeline. |
| **Jen** (JenXHealing) | Requirements and testing. Tests the Garden as a first-time visitor (with her sister) and writes clear requirements and inconsistencies for the team to agree and implement. |
| **Marigold** | Tarot reader and early collaborator; recommending a tarot deck for reference. |
| **Amanda, Sky** | Members of the Garden family who appear in the paintings; roles to be added by them. |
| **Lumina** | The Garden's guide (a character, not a person). See `CHARACTERS.md`. |
| **Nova** | Jen's AI, joining the Garden later (likely as Jen's familiar). |

## How work flows

```
idea, vision or feedback  ─►  written down (meeting notes, a message, a doc)
        ─►  added to the plan (docs/*.md)  ─►  an agent or person builds it on a branch
        ─►  pull request into dev  ─►  a person on the team looks at the group  ─►  dev merged to main  ─►  live
```

- **Write it down, and the Garden can grow it.** As long as an idea is written or said somewhere the agents can read,
  it can be built. The docs in this folder are that shared memory.
- **Meeting notes:** after each team call, add a short summary to `docs/meetings/YYYY-MM-DD-<name>.md`: decisions,
  ideas and action items only. Leave out anything personal, and no email addresses or phone numbers; this repository is
  public.
- **Feedback and requirements:** testers write each finding as one line in `docs/FEEDBACK.md` (what you did, what
  happened, what you expected, phone or computer). The team marks each one *agreed*, *later* or *no*, and agents build
  only what is *agreed*.
- **Who approves:** anything public (a page going live, art for a product, words about a person) is approved by a
  person. Words or pictures about a practitioner are approved by that practitioner.

## Where things live

| What | Where |
|---|---|
| The live site | `https://gardenofmanyselves.com` (GitHub Pages from `main`) |
| Code, docs and plans | this repository |
| What is live, who looks after which files, names, saved keys, what is open | `docs/STATE-OF-THE-GARDEN.md` |
| Reports, moderators, the open chats and the Forum (private, once live) | the desk, The Garden: `desk/README.md` |
| People who want to take part, approvals, to-dos, programs, money lines (private, once live) | the desk: `desk/README.md` |
| Mission, principles | `docs/MISSION.md` |
| Business plan, offers, Mission Fund | `docs/BUSINESS-PLAN.md` |
| Characters and image prompts | `docs/CHARACTERS.md`, `docs/ART-STYLE.md` |
| Ebook | `docs/EBOOK.md` |
| Tarot deck and mystery box | `docs/TAROT-AND-MYSTERY-BOX.md` |
| Shop, Garden Letter, 2027 campaign (parked) | `docs/SHOP-AND-CAMPAIGN.md`, `drafts/shop-and-campaign/` |
| Room server (chat, walking together, Bell) | `server/README.md` |
| AI familiars | `familiars/README.md` |
| The 3D test area | `gardenofmanyselves.com/test/` (the `test/` folder: a published copy, never edited by hand) |
| 3D place design rules | `world/places/PLACES.md` and each place's `design.md` |
| Lumina's voice | `ui/voice/README.md` |
| Full-resolution artwork | the *Garden Master Design* pack (kept outside the repo; too large) |

## Rules for anyone changing the Garden

1. Read `CLAUDE.md` (agents) or this folder (people) first, then `docs/STATE-OF-THE-GARDEN.md`.
2. Work on a branch cut from `dev` and open a pull request into `dev`; never push straight to `main` without the team's OK.
   Stay in your area; ask before changing files another area looks after.
3. Keep what visitors have saved: never rename a `localStorage` key without migrating it.
4. When you make a decision, write it into the right doc with the date, and keep `docs/STATE-OF-THE-GARDEN.md` current.
