# The shop, the Garden Letter and the 2027 campaign

Status: **draft, parked for later development (the team, 19 Dec 2026)**. The pages live in
`drafts/shop-and-campaign/` (marked noindex) so they stay off the live site's menu; to launch, move them back to the
repository root and drop the `../../` prefixes. The Menu's Take part group then lists them by itself.

Original draft: **19 Dec 2026** (the team asked for a newsletter sign-up, a shop page and a $500,000 campaign for 2027).
Everything here is a *(proposal)* until the team confirms it. Read `MISSION.md` and `BUSINESS-PLAN.md` first.
Cost and margin working is kept with the team, not in this public repository.

## Pages and pieces

| What | Where | State |
|---|---|---|
| The Garden Letter (newsletter sign-up) | `ui/letter.js` + `ui/letter.css`; put `<form class="g-letter" data-letter="news\|shop\|campaign">` on any page | Shown, **closed**: the field is disabled and nothing is sent or kept until a provider is set in `LETTER` at the top of `ui/letter.js` |
| The Garden Shop | `drafts/shop-and-campaign/`: `shop.html`, `shop.css`, `shop-data.js` (all products and planned prices) | Coming soon, no checkout. `GARDEN_SHOP.open` and each item's `buy` link turn checkout on later |
| Grow the Garden, 2027 | `drafts/shop-and-campaign/campaign.html` (blooms, budget, rewards and seasons are arrays in its script) | Plan only; nothing can be pledged |

Product pictures are the Garden's paintings standing in until real product photos exist.

## Where the newsletter could live *(decision needed)*

1. **Buttondown** (recommended to start): free for the first 100 subscribers, then paid by list size; sends its own
   confirm email (double opt-in), one-click unsubscribe, tags for topics, no tracking pixels needed. Set
   `LETTER = { provider: "buttondown", action: "https://buttondown.com/api/emails/embed-subscribe/<username>" }`.
2. **Our own list on the Cloudflare Worker** (`provider: "worker"`): keeps addresses in our own D1/KV store, but we would
   still need an email sending service for the confirm email and the letters, plus unsubscribe handling. More work,
   more responsibility for the data.
3. Larger tools (Kit, beehiiv, Mailchimp) work too, but add tracking and upsell we don't need yet.

Whatever is chosen: double opt-in, one-click unsubscribe, a postal address in the footer of each letter (US CAN-SPAM),
no buying or sharing lists, and the address never stored in the visitor's browser.

## Shop *(proposal)*

Shelves: **the deck & the stories** (tarot deck $48, mystery box $68 a season, ebook $14, Dani's recordings priced by
Dani), **keepsakes** (Painted Garden 1,000-piece puzzle $38, pocket stone with card $16, Heart Cave trio $38, Atlas
journal $28, place prints $28, Sparky pin and stickers $18), **to grow & to give** (Herbarium seed set $24, plantable
letter cards $18, "Plant a lantern" gifts to the Mission Fund).

Rules for the shop copy:
- Crystals are keepsakes for reflection: say the stone's name and where it was mined; **no healing or medical claims**.
- Seeds: only varieties that are safe to plant where they ship (no invasive species).
- Say "human-led, AI-assisted" on prints and anything with the paintings.
- Mystery box: the honest rules in `TAROT-AND-MYSTERY-BOX.md` apply (same box for everyone, contents types stated).
- Checkout must allow honest pre-orders and easy refunds. Dani's existing store is `planoly.store/danidownloads`;
  the team chooses whether the shop uses it, another store, or a checkout on this site *(decision 6 in the business plan)*.

## What opens when *(proposal, 23 Dec 2026)*

Low overhead: only samples are paid for up front. Each launch waits for proof from the one before, and if it misses its
number everyone is refunded and nothing is made.

| When | What | Opens once |
|---|---|---|
| Jan to Feb 2027 | Samples: one tarot deck, the first pop-up scene, packets posted to friends | now |
| Feb to Mar 2027 | Founding list for the monthly packet, 60 places | samples arrive flat and unbent |
| Mar 2027 to Feb 2028 | Monthly packet, twelve scenes | the founding places are paid |
| May to Jun 2027 | First season box | enough pre-orders |
| Sep to Nov 2027 | Tarot deck, first run of 200 | pre-orders cover the whole run |
| Nov to Dec 2027 | Handmade pop-up book, 25 copies | eight scenes are finished |
| Feb to Oct 2028 | Hardcover pop-up book, with its own campaign | twelve scenes are finished and enough people are waiting |

**New for the shelves:** your own den printed as a pop-up; the first scene as a free print-at-home file for joining the
Garden Letter; a paper den kit; familiar paper dolls; a 2028 wall calendar; a December lantern countdown.

## Coins and store discounts *(proposal, 23 Dec 2026)*

Coins earned in the Garden can open a 5% and then a 10% store code, one per person each season.
- Coins live in the visitor's browser and profiles are free, so anyone could give themselves coins. The discount is kept
  small and every price is set as though everyone uses it.
- Step 1: the den shows the season's shared code. Step 2: the room server asks the shop for a code that works once. Step 3:
  a code printed in each packet gives coins and a den object.
- Coins are never sold, never shown with a dollar value, never taken away, and never expire.
- Codes don't work on practitioners' sessions, Mission Fund gifts or a crowdfunding campaign, and can't be combined. They are for
  adults; the page asks a child to show a grown-up.
- Until the shop opens, the site says only that coins may open small gifts later.

## Where proceeds go *(shares to be set)*

Shown on `shop.html#roots`: the Mission Fund (our footprint first, including AI use; eco-conscious AI; ecological
work), the Kickstart Creator fund, the people who make the work, keeping the Garden free, and later small grants.
The page promises that exact shares are published before the shop opens. Starting point for that discussion:
10% of product revenue to the Mission Fund (as in `BUSINESS-PLAN.md`), with 5% to the Kickstart Creator fund.

## Grow the Garden: the 2027 campaign *(proposal)*

**Suggested change (23 Dec 2026, for the team to decide):** replace the $500,000 year with the hardcover pop-up book's own
smaller goal in February 2028, once twelve scenes and real members stand behind it.

**Goal:** $500,000 across the year, from several streams, not one crowdfunding page:
- a crowdfunding campaign for the deck and box (Kickstarter or Indiegogo: both all-or-nothing, about 5% platform fee
  plus 3 to 5% payment processing);
- gifts to the Mission Fund (tax-deductible only through a nonprofit partner or fiscal sponsor, decision 2);
- shop sales and the Phenomicon booth;
- grants and patrons.

Set the crowdfunding goal itself at what the deck truly needs to be made (the first bloom), so the campaign can
succeed, and treat the rest as stretch blooms. A new deck from a new brand usually raises far less than $500,000 on its
own, so the year's total depends on the list we build before launch.

**Blooms:** $50k first light (Major Arcana, proof deck, first carbon removal) · $150k the full deck and ebook · $250k
first Kickstart Creator season · $350k four seasons of boxes · $425k Phenomicon booth · $500k full bloom (second
creator season, restoration partner, accessibility).

**Budget at $500k:** deck and box $150k · the Garden itself $80k · Kickstart Creator fund $90k · Mission Fund $75k ·
Phenomicon $45k · fees and reserve $60k.

**Rewards:** $5 lantern · $15 storybook · $48 deck · $75 box · $120 deck and box · $250 Keeper · $600 Patron of a
place · $2,500 Creator sponsor. Reward costs must be checked against real printing and shipping quotes before launch.

**Seasons:** winter (letter opens, Major Arcana, proof deck) · spring (campaign runs about 30 days, gifts open) ·
summer (make the deck, guidebook, first box; first creators) · autumn (ship, Phenomicon, first Mission Fund report).

## Before anything goes live

1. Choose the newsletter provider and turn the Letter on.
2. Set the Mission Fund and creator fund shares; update `shop.html#roots`.
3. Choose the payment/shop tool; get printing and shipping quotes; confirm prices.
4. Choose a nonprofit partner or fiscal sponsor if gifts should be tax-deductible.
5. Choose the crowdfunding platform and date; the team approves every reward and every line on `campaign.html`. Kickstarter
   requires a project to say which parts are AI-made.
