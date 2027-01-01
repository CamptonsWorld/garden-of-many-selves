# Business plan

Status: **living draft, 18 Dec 2026 (phases updated 19 Dec, products 23 Dec).** Numbers marked *(proposal)* are starting points for the team to confirm, not
decisions. Update this file when a decision is made, and add the date.

Read `MISSION.md` first. Everything here serves it.

## 1. The shape of it

```
                       ┌──────────────── Mission Fund ────────────────┐
                       │  carbon removal · ecological restoration     │
                       └──────────────────────▲───────────────────────┘
                                              │ a fixed share of everything
 Practitioner services ─┐                     │
 (Dani first, then many)│                     │
 Products ──────────────┼──►  THE GARDEN  ────┤
 (tarot deck, mystery   │   (the experience   │
  box, ebook, recordings)│    at the centre)   │
 Kickstart Creator ─────┤                     │
 Creative services ─────┘                     │
 (video, pages, art)                          │
                        UCPS / Cosmic Compass: headband · Phenomicon 2027 booth
```

The Garden is free to wander. It earns trust, then gently points to real people and real things you can take home.

## 2. Practitioner services: many people, beginning with Dani

**Now: Dani.** Readings (including Dani's recorded three-pile readings in the Oracle Nook), Reiki and energy work,
sessions at Healing Waters, booked through Dani Downloads (`https://planoly.store/danidownloads`). Dani's own photos,
videos and recordings appear in the Garden as themselves.

**Next: many practitioners.** Each practitioner gets:
- a **place or corner in the Garden** that fits their gift (a stall in the Herbarium, a seat in the Oracle Nook, a mat on
  the Sun Terrace), with their own portrait in the Garden's painted style;
- a **profile page** in the same template as "About Dani": who they are in their own words, what they offer, honest
  disclaimers, and their own booking link;
- a place in the **"help me choose" picker** on `services.html`.

**How it is built (for agents):** practitioners should become data, not hand-written pages. Plan: a
`practitioners.js` list (id, name, pronouns, portrait, place, offerings with title / length / price / booking URL /
disclaimer, bio, approved: true/false) that `services.html`, the home page and the 3D places read. Dani is the first
entry. Nothing shows until `approved` is true and the practitioner has signed off on their own words and picture.

**Terms** *(proposal)*: practitioners set their own prices and keep the client relationship. The Garden takes a small
listing commission (10 to 20%) on bookings it sends, of which a fixed part goes to the Mission Fund. Every
practitioner agrees to the care-not-cure wording and a short code of conduct.

## 3. Products

Full design and image prompts for the deck and box are in `TAROT-AND-MYSTERY-BOX.md`; the ebook is in `EBOOK.md`.
The shop page (parked in `drafts/shop-and-campaign/`), planned prices, the Garden Letter sign-up, the $500,000 2027 campaign
*(proposal, 19 Dec 2026)*, the order in which things open and how coins become store discounts *(proposal, 23 Dec 2026)* are
in `SHOP-AND-CAMPAIGN.md`.

| Product | What it is | First version |
|---|---|---|
| **Garden of Many Selves Tarot** | A full 78-card deck in the Garden's painted style. Major Arcana are the Garden's characters and places; the four suits are four elements of the garden. Guidebook written with Dani. | Print-on-demand proof deck, then a small run. A digital version inside the Oracle Nook. |
| **The Mystery Box** | A flat monthly packet (a pop-up scene, two tarot cards, a tale, a practice) and a bigger box each season *(decided 23 Dec)*. | 60 founding members for the packet; the first season box as a pre-order for summer solstice 2027. |
| **The pop-up book** | The twelve places as a real pop-up book, built scene by scene from the monthly packets, then a hardcover (`POP-UP-BOOK.md`) *(proposal, 23 Dec)*. | One Tree of Self scene, folded and tested by hand. |
| **The ebook** | *Lanterns of the Garden*, an illustrated storybook with the Garden's characters, one chapter per place, each with a reflection and a practice. | PDF / EPUB, sold directly; later a printed edition. |
| **Recordings** | Dani's guided meditations and readings, with Lumina's introductions. | Already "in development" on the home page. |
| **Garden prints and keepsakes** | Prints of the place paintings and character portraits, stickers, a pressed-flower Herbarium card set. | Print on demand. |

## 4. Kickstart Creator program

**What it is:** a gentle launch program for budding artists, healers and spiritual people who have a real gift but no
platform yet. The Garden gives them a place to start.

**What a creator gets**
1. **A home in the Garden:** a portrait in the Garden's style, a profile, and a place on the map or in a room.
2. **Video services:** help planning, filming and editing short videos of their practice (an intro, a sample practice, a
   reading), edited into the Garden's look, with captions.
3. **Design services:** a simple booking page, a brand mark and colours that sit well beside the Garden's.
4. **Human-first AI coaching:** how to use AI tools for the boring parts (captions, editing, scheduling, first drafts of
   art) while keeping their own voice, face and gift at the centre.
5. **A launch moment:** featured by Lumina for a season, in the newsletter, and at the Phenomicon booth.
6. **Community:** a circle with the other creators in their season (cohort).

**How it works** *(proposal)*
- Seasonal cohorts of 3 to 6 creators, chosen by application (their story, their gift, a short sample).
- Free to join for the first season, funded by the Garden. Creators pay nothing up front.
- When they start earning through the Garden, the Garden's commission applies (see section 2), and part of it goes to
  the Mission Fund. Creators can graduate to paid creative services (video, design) at a fair rate.
- A small number of places each season are held for people who could not otherwise take part.

**The levels** *(proposal, 1 Jan 2027, asked for by the team)*: a free start (**Open Gate**: a listing or a page), then four paid programs.
**Seed** is a guide to work through alone, **Root** a small class of six sessions, **Bloom** twelve weeks one to one with the back end set up,
and **Grove** one quarter at a time for someone ready to grow. The first class stays free. Prices, terms, costs and the guides themselves are kept
with the team, not in this public repository. `programs.html` shows the levels from `programs-data.js`, with no price until the team settles one.
Rules: no promise of clients or income; listings stay free and a program never moves one up; every level says when to stay where you are;
people and payments are approved by a person, never by an automation.

**Creative services for others:** once the process works for Kickstart Creators, the same video and design services can
be offered to other practitioners as a paid service.

## 5. The Mission Fund

**Purpose:** remove the Garden's carbon footprint, and then go further, funding ecological work.

**What flows in** *(proposal, for the team to set)*
- 10% of all product revenue (deck, box, ebook, prints, recordings);
- a fixed part of every booking commission;
- 100% of donations given to the fund ("Plant a lantern" on the site);
- any surplus at the end of the year, by team decision.

**What it pays for, in order**
1. **Our own footprint first:** measure the footprint of hosting, devices, AI use, printing and shipping each year, and
   pay for **durable carbon removal** (removal, not just avoided-emissions offsets) to cover it, using verified,
   registry-listed projects.
2. **Ecological restoration:** native planting, pollinator gardens, seed libraries, wetland and forest restoration,
   chosen with local partners where possible.
3. **Grants:** small grants to community gardens and ecological artists, which can be connected to Kickstart Creators.

**On the site (31 Dec 2026):** `roots.html` explains this plan and says that no share is set and no gifts are taken yet. Once the team
settles a share, a place for gifts or a first payment, put it in `roots-data.js`; the page follows.

**Being honest about it**
- Publish a short **Mission Fund report** each season on the site: money in, money out, where it went, receipts.
- Use exact words: "removes" only for verified removal, "supports" for funding; never "carbon neutral" without the
  numbers to show it.
- Donations to a business are not tax-deductible. If the team wants tax-deductible giving, partner with a nonprofit or
  a fiscal sponsor, and say which on the donate page. *(Decision needed.)*

## 6. UCPS, the headband and Phenomicon 2027

The Garden is one spoke of UCPS / the Cosmic Compass. Plans named so far:
- a **meditation headband** that can lead into the Garden (for example, a calm state opening a place);
- an **experiential booth at Phenomicon (end of 2027)** built by the group: the Garden on screens and in 3D, live
  mini-readings, the tarot deck and mystery box for sale, Kickstart Creators featured, and the Mission Fund shown.

Agents: keep UCPS features optional, so the Garden always works with no device at all.

## 7. Phases

| Phase | When *(proposal)* | What |
|---|---|---|
| **Now** | Dec 2026 to Jan 2027 | This plan agreed. Intro fixed *(done 19 Dec)*. Accounts, chat, friends and walking together *(done 19 Dec, ahead of plan)*. Shop and 2027 campaign pages built and parked *(19 Dec)*. Marketing plan *(in progress)*. Jen and her sister test and write requirements. Practitioner data model with Dani as entry one. Mission Fund page drafted. |
| **Seed** | Q1 2027 | Tarot Major Arcana art (22) and card back. Ebook chapters 1 to 4. Mission Fund live with donations. First Kickstart Creator call. |
| **Grow** | Q2 to Q3 2027 | Full 78-card deck proof and guidebook. First mystery box pre-order. Ebook released. First creator cohort live in the Garden. |
| **Bloom** | Q4 2027 | Phenomicon booth. Headband link. First yearly Mission Fund report. Second cohort. |

## 8. Open decisions for the team

1. The commission rate and the Mission Fund share (sections 2 and 5).
2. Nonprofit partner or fiscal sponsor for tax-deductible gifts.
3. Business entity and who signs for it; how revenue is split between the founders.
4. Tarot guidebook author(s), and whether the deck uses traditional card names.
5. Who reviews creator applications.
6. Which payment and shop tools to use (must allow honest pre-orders and easy refunds).
7. Which newsletter provider holds the Garden Letter list, and the 2027 campaign's platform and date (see
   `SHOP-AND-CAMPAIGN.md`).
8. Whether the hardcover pop-up book's own campaign (Feb 2028) replaces the $500,000 year *(recommended, 23 Dec)*.
9. Who enlarges and hand-finishes the paintings for print.
