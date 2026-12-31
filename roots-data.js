/* What roots.html shows that changes with time. Edit this file, not the page.
   Rules (docs/MISSION.md, docs/BUSINESS-PLAN.md section 5): only what is true today; plans are called plans; no share,
   price, partner or figure goes in until the team has settled it; "removes" only for verified removal. */
window.GARDEN_ROOTS = {
  /* The Mission Fund's share of what comes in. null until the team sets it; then e.g. { products: 10, bookings: 5 } (per cent). */
  share: null,

  /* The giving jar. link stays null until there is a real, agreed place for gifts to go: the page then opens the lid by itself.
     who: the name on the account, shown beside the button. deductible: true only with a nonprofit partner or fiscal sponsor. */
  jar: { link: null, who: "", deductible: false },

  /* Every gift that comes in and every payment that goes out, newest first:
     { date: "2027-03-01", way: "in" | "out", what: "Plain words", amount: 120, receipt: "https://..." } */
  ledger: [],

  /* What is being done. state: done | doing | next */
  work: [
    { state: "done", what: "The Garden is free to wander", line: "Every place, the 3D island and the free practices.", href: "map.html" },
    { state: "done", what: "Two true stories of plants and the people who grow them", line: "Marigold and lavender, in the Herbarium.", href: "explore.html#flowers" },
    { state: "done", what: "A page on land, water and AI", line: "What data centers ask of the places they’re built, and who to listen to.", href: "resources.html" },
    { state: "done", what: "Twelve Little Lanterns cards to print", line: "Free, for time away from the screen.", href: "little-lanterns-cards.pdf" },
    { state: "doing", what: "Settling how the Mission Fund works", line: "The share, who holds the money, and how we show receipts." },
    { state: "doing", what: "Planning the first things to take home", line: "Nothing goes on sale until it’s real and we’ve tried it ourselves." },
    { state: "next", what: "Measure our own footprint", line: "Hosting, devices, AI, printing and post, counted once a year." },
    { state: "next", what: "Choose a first planting or seed project", line: "With people who already care for that land." }
  ],

  /* Things to take home. price and href stay null until a thing can really be bought. */
  goods: [
    { name: "The Atlas Journal", say: "A journal to print, with a painting and gentle prompts from each place in the Garden.", img: "art/atlas-room-small.webp", state: "Planned", price: null, href: null },
    { name: "A letter from the Garden", say: "A printed winter letter and a small painted card, addressed by hand, for you or a friend.", img: "art/library-room-small.webp", state: "Planned", price: null, href: null },
    { name: "The season box", say: "Something to read, to hold, to light and to grow. The same for everyone, so there’s no guessing.", img: "art/campfire-room-small.webp", state: "Planned for 2027", price: null, href: null }
  ]
};
