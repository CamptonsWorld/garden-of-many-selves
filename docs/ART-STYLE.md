# Art style and how to prompt image generators

Every new picture for the Garden (site, ebook, tarot, box, social) should look like it belongs with the paintings already
in `art/` and the *Garden Master Design* pack. Use this page with `CHARACTERS.md`.

The existing paintings were made with ChatGPT's image generator (their sizes, 1672×941, 1254×1254 and 1024×1536, are
its standard sizes). The prompts here are written in plain sentences for it, and work in other generators too
(Gemini / Nano Banana, FLUX Kontext, Midjourney) with the notes at the bottom.

## Human first
- A person decides what the picture is for and picks, edits and approves the result. Generated images are drafts.
- **Always attach reference images** (the character's portrait from the design pack, and a place painting) rather than
  relying on words alone. This is what keeps characters consistent.
- Real team members are drawn only as the Garden versions they have already approved, and only with their OK for each
  new use. Never make a real person look like they are endorsing something they have not.
- Never name a living artist or another game, film or brand in a prompt.

## The look in one paragraph (the STYLE block)

Paste this at the end of every prompt:

> Style: richly detailed painterly storybook fantasy illustration, warm and whimsical, soft painted brushwork with fine
> detail, glowing golden-hour or lantern light, gentle bloom and floating golden motes and fireflies. Palette of moss
> and leaf greens, plum and magenta, wisteria and violet purples, warm gold and amber, with touches of teal. Lush
> flowers everywhere (violets, wisteria, roses, forget-me-nots, moonflowers), mossy stone, twisting ancient trees, fairy
> doors and lanterns. Cozy, magical, kind, joyful; no darkness that feels frightening. No text, no watermark, no border.

## Shared costume (the Garden family)
Everyone in the Garden family wears the same "garden cloak": a **moss-green leaf-edged capelet or hooded cloak with
gold vine embroidery**, over a **soft plum or magenta wrap scarf**, fastened with a **gold brooch or gem clasp** that is
different for each person (see `CHARACTERS.md`). Lumina is the exception: she wears her own moss-green gown.

## Prompt recipe
1. **What it is and the shape:** "A wide 16:9 storybook painting" / "A square portrait" / "A tall 2:3 tarot card".
2. **Who:** paste each character's CHARACTER block from `CHARACTERS.md` (and attach their reference picture).
3. **Where:** name the place and paste its PLACE line (below), or attach its painting from `art/`.
4. **What is happening:** one clear moment, one feeling. Say where each person is and what they are doing.
5. **Light and time:** golden hour, twilight with lanterns, moonlight with fireflies.
6. **The STYLE block.**

## The twelve places (PLACE lines)

| Place | PLACE line |
|---|---|
| Tree of Self | a colossal ancient tree with a glowing arched fairy door as tall as a person in its roots, a tree-of-life carved on the door, lanterns in the branches, violets and moss at its feet |
| Quiet Grove | a hushed mossy grove with a carved wooden bench, a hanging lantern, ferns, and soft shafts of light |
| Reflection Pool | a still, round pool ringed by stones and flowers, with floating blossoms and lantern-light reflections |
| Moon Garden | a night garden of white moonflowers and silver leaves under a huge moon, a stone bench and a basin of water |
| Star Observatory | a small domed stone observatory on a hill with a brass telescope, star charts and a sky full of constellations |
| Healing Waters | a waterfall into a clear turquoise pool with a little shrine, crystals and singing bowls |
| Sun Terrace | a sunlit stone terrace with yoga mats, a gong, a lotus set into the floor and a view over hills |
| Oracle Nook | a cozy curtained nook with a round table, a crystal ball under a veil, candles and tarot cards |
| Wisdom Library | a tall round library inside a tree with spiral shelves, an open folio, and the Herbarium of pressed plants |
| Personal Atlas | a great leather-bound atlas on a desk, its pages showing painted maps of the Garden |
| Shadow Crypt | a gentle stone room under the roots with a carved chest and a hooded statue, lit warmly, more mysterious than scary |
| The Labyrinth | a moonlit hedge maze with a lantern path and stone tokens with carved symbols |
| (Campfire clearing) | a clearing between the Moon Garden and the Oracle Nook with a crackling campfire, log seats, an acoustic guitar and a lantern tree |

## Notes for other generators
- **Nano Banana / Gemini:** attach the portrait and say "keep this character's face, hair and outfit exactly".
- **FLUX Kontext:** use the portrait as the input image and describe only the change of scene.
- **Midjourney:** use the portrait as a character reference and the place painting as a style reference; keep the
  STYLE block short.
- **Video (Runway, Kling, Veo, Luma):** start from an approved still and describe one slow motion: wind in hair,
  lanterns flickering, petals falling.
