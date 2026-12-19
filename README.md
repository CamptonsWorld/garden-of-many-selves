<p align="center"><img src="ui/emblem.svg" width="96" alt="The Threshold emblem"></p>

<h1 align="center">The Garden of Many Selves</h1>

<p align="center"><em>A living garden for tending your inner selves.</em><br>
<a href="https://gardenofmanyselves.com">gardenofmanyselves.com</a></p>

---

Step through the Threshold and Lumina, the Garden's guide, lights your way. Twelve painted places wait across the
island: the Tree of Self, the Quiet Grove, the Reflection Pool, the Moon Garden, the Star Observatory, Healing Waters,
the Sun Terrace, the Oracle Nook, the Wisdom Library, the Personal Atlas, the Shadow Crypt and the Labyrinth. In each
there is something gentle to try: reflect, set an intention (and release the ones that don't bloom), keep a moment, take
a quest if it calls to you.

**Nothing here is graded, and there's no wrong way to wander.** What you keep stays in your browser and is never sent.

Wander it as a painted 2D world, or walk it in 3D as Lumina.

## Human first, AI as a tool

The Garden grew from Dani's visions and is built by people, with AI as a tool. Real practitioners offer real
sessions, beginning with Dani's readings and energy work. Paintings, Lumina's voice and the 3D worlds are made with AI
assistance and chosen, shaped and approved by the team. Read the [mission and principles](docs/MISSION.md).

## What grows from the Garden

- **Sessions with real people:** Dani first, then many practitioners, each with a home in the Garden.
- **The Garden of Many Selves Tarot:** a 78-card deck of the Garden's places and characters.
- **The Mystery Box:** a seasonal box to read, hold, grow and do.
- **Tales from the Lantern Path:** an illustrated storybook journal.
- **Kickstart Creator:** a launch program for budding artists, healers and spiritual people, with video and design help.
- **The Mission Fund:** a share of everything that comes in removes our carbon footprint and funds ecological work.

The plan is in [docs/BUSINESS-PLAN.md](docs/BUSINESS-PLAN.md).

## Run it locally

It is a static site with no build step for the pages:

```
python -m http.server 8000      # then open http://localhost:8000/
```

Opening `index.html` straight from disk works for the painted site; the 3D places need it served. Details, file layout
and how to rebuild the bundles are in [docs/TECHNICAL.md](docs/TECHNICAL.md).

## The docs

| | |
|---|---|
| [State of the Garden](docs/STATE-OF-THE-GARDEN.md) | what is live, where it lives, who looks after it, and what is open |
| [Mission and principles](docs/MISSION.md) | why the Garden exists and the rules every change follows |
| [Business plan](docs/BUSINESS-PLAN.md) | practitioners, products, Kickstart Creator, Mission Fund, UCPS, phases |
| [Organization](docs/ORGANIZATION.md) | who does what and how work flows |
| [Characters](docs/CHARACTERS.md) | Lumina, the Garden family and the familiars, with image prompts |
| [Art style](docs/ART-STYLE.md) | the painted look and how to prompt image generators |
| [Ebook](docs/EBOOK.md) | the storybook journal: outline and prompts |
| [Tarot and Mystery Box](docs/TAROT-AND-MYSTERY-BOX.md) | the deck and the box: design and prompts |
| [Feedback](docs/FEEDBACK.md) | requirements and findings from testing |
| [Meeting notes](docs/meetings/) | decisions and ideas from team calls |
| [Technical guide](docs/TECHNICAL.md) | how the site and the 3D worlds are built |
| [3D place rules](world/places/PLACES.md) | how each 3D place is designed |
| [For AI agents](CLAUDE.md) | read first if you are an agent working on this repository |

## Credits

Vision and world by Dani (Dani Downloads). Built by Campton with the Garden family. Lumina's voice: Kokoro (Apache 2.0)
via Voicebox. 3D from Flint Engine and three.js; see [world/CREDITS.md](world/CREDITS.md) and
[world/LICENCE-NOTES.md](world/LICENCE-NOTES.md). Fonts under the SIL Open Font Licence in `vendor/fonts/`.
