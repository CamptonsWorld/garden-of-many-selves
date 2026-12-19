/* The Garden shop: what we plan to make. Read by shop.html and campaign.html.
   Prices are planned prices for the team to confirm (docs/SHOP-AND-CAMPAIGN.md). Nothing here is for sale yet:
   there is no checkout until the team chooses a payment provider. `note` is the honest small print for each piece.
   Pictures are paintings from the Garden standing in until each product has its own photograph. */
window.GARDEN_SHOP = {
  open: false,                  // true once checkout exists; until then every piece shows "coming soon"
  shelves: [
    { id: "deck", name: "The deck & the stories", line: "Made from the Garden’s own places and characters." },
    { id: "keep", name: "Keepsakes to hold", line: "Small things for a shelf, a pocket or a desk." },
    { id: "grow", name: "To grow & to give", line: "Things that go on living after you open them." }
  ],
  items: [
    { id: "tarot", shelf: "deck", name: "The Garden of Many Selves Tarot", price: 48, when: "Planned for 2027",
      img: "../../art/oracle-room-small.webp",
      say: "A full 78-card deck in the Garden’s painted style. The Major Arcana are the Garden’s places and characters; the four suits are Lanterns, Teacups, Feathers and Acorns. With a guidebook written with Dani.",
      note: "Card meanings are written by people, never generated. Traditional names sit under each Garden name." },
    { id: "box", shelf: "deck", name: "The Mystery Box", price: 68, when: "First box: a seasonal pre-order", img: "../../art/fairy-house.webp",
      say: "One box each season: something to read, something to hold, something to grow, something to do, and a note on what its share helped plant.",
      note: "Every box of a season is the same. We say what kinds of things are always inside; the surprise is which. Plastic-free packing." },
    { id: "ebook", shelf: "deck", name: "Tales from the Lantern Path", price: 14, when: "Ebook first, print later", img: "../../art/fireside-stories.webp",
      say: "An illustrated storybook journal: Lumina leads you through the twelve places, and in each one there’s a gentle practice and a page of your own to write.",
      note: "Working title. PDF and EPUB. A printed edition (planned around $32) follows if people want it." },
    { id: "recordings", shelf: "deck", name: "Guided recordings with Dani", price: null, when: "In development", img: "../../art/moon-room-small.webp",
      say: "Dani’s guided meditations and readings, with a short welcome from Lumina.",
      note: "Dani sets these prices herself when they’re ready." },

    { id: "puzzle", shelf: "keep", name: "The Painted Garden puzzle", price: 38, when: "Planned", img: "../../art/world-overview.webp",
      say: "The whole island Garden from above, as a 1,000-piece jigsaw. A slow evening, and the map in your hands.",
      note: "Printed to order, so nothing sits in a warehouse." },
    { id: "crystal", shelf: "keep", name: "Pocket stone & Garden card", price: 16, when: "Planned", img: "../../art/heart-crystal-cave.webp",
      say: "One tumbled stone from the Heart Cave shelf, in a cotton pouch, with a card naming the stone, where it was mined and a reflection to sit with.",
      note: "Chosen for beauty and sourced from suppliers who can tell us where the stones come from. Keepsakes for reflection; we make no healing claims." },
    { id: "crystal-set", shelf: "keep", name: "Heart Cave trio", price: 38, when: "Planned", img: "../../art/crypt-goddess-small.webp",
      say: "Three stones and three cards in a small wooden tray: one for morning, one for evening, one for the questions in between.",
      note: "The same sourcing promise as the pocket stone. No healing or medical claims." },
    { id: "journal", shelf: "keep", name: "The Atlas journal", price: 28, when: "Planned", img: "../../art/atlas-room-small.webp",
      say: "A cloth-bound notebook with a painted cover and a prompt from each place of the Garden tucked between blank pages.",
      note: "Prompts come from the site’s own journal pages." },
    { id: "prints", shelf: "keep", name: "Place prints", price: 28, when: "Planned", img: "../../art/sun-room-small.webp",
      say: "Prints of the Garden’s paintings: the Moon Garden, the Healing Waters, the Tree of Self and more.",
      note: "8×10 in. Larger sizes later. The paintings are human-led and AI-assisted, and we say so on every print." },
    { id: "pins", shelf: "keep", name: "Sparky pin & sticker sheet", price: 18, when: "Planned", img: "../../art/campfire-small.webp",
      say: "A small golden dragon enamel pin and a sheet of Garden stickers: lanterns, teacups, feathers and acorns.",
      note: "Pin about $14 on its own, stickers about $6." },

    { id: "seeds", shelf: "grow", name: "Herbarium seed set", price: 24, when: "Planned", img: "../../art/grove-room-small.webp",
      say: "Four seed packets of flowers from the Garden’s Herbarium, each with its own illustrated card to keep.",
      note: "Seeds chosen with growers for each region we ship to, so nothing invasive goes in the ground." },
    { id: "seed-cards", shelf: "grow", name: "Plantable letter cards", price: 18, when: "Planned", img: "../../art/self-room-small.webp",
      say: "Six painted cards on seed paper. Write to someone, and when they’re done reading, they plant it.",
      note: "Wildflower seed paper." },
    { id: "lantern", shelf: "grow", name: "Plant a lantern", price: null, when: "Opens with the Mission Fund", img: "../../art/moon-path-small.webp",
      say: "A gift of any size to the Mission Fund. Every bit goes to the fund, and your lantern glows in the Moon Garden if you’d like it to.",
      note: "Gifts to a business aren’t tax-deductible. If we partner with a nonprofit so they can be, we’ll say which one here." }
  ]
};
