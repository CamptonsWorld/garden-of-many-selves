// The people who have a page of their own in the Garden. One entry here and one small page (copy dani.html) is a creator page;
// creator.js draws it. Use the person's own words and links, and show a page only once they have said yes to it.
// offers: bookable things, with the facts people ask first. works: things they make, each a link out.
// Prices are copied from the person's own store, so change `checked` whenever you look again.
var CREATORS = {
  dani: {
    page: "dani.html",
    name: "Dani Downloads",
    short: "Dani",
    role: "Readings and Reiki",
    line: "Intuitive tarot reader, Reiki Master and meditation teacher, with a background in psychology.",
    instagram: "pinoakrising",
    figure: { src: "art/dani-steward-full.webp", behind: "art/water-room-small.webp", alt: "Dani, illustrated in a cape of leaves and embroidered woodland clothes, with gold glasses and flowers in her hair, holding up a green leaf" },
    face: "art/dani-steward-face.webp",
    main: { text: "See her sessions", href: "#offers" },
    about: ["Dani is a storyteller and a lifelong intuitive. She draws on her studies in psychology and human development, her Reiki and meditation practice, and years of exploring Tarot and Oracle cards.",
      "She invites you to discover your own wisdom, rather than be told who you should become."],
    offersTitle: "Ways to work with Dani",
    offersLine: "Each one is booked and paid for in Dani’s own store.",
    checked: "1 January 2027",
    offers: [
      { name: "Exploration Connection", line: "A first hello. Talk through your questions, and how Dani’s sessions could help along your path.",
        facts: [["Length", "15 minutes"], ["Where", "Google Meet"], ["Price", "Shown when you book"]],
        img: "art/water-path-small.webp", alt: "", cta: "Book a first call",
        href: "https://planoly.store/danidownloads/meetings/Q29uc3VsdGF0aW9uOjYzMmUzMDkwM2E3NmUzYTQzM2E3MzdmMw==" },
      { name: "General Question Reading", line: "Send one question. Dani records a tarot and oracle reading for you and emails it to you.",
        facts: [["Length", "Up to 30 minutes"], ["Where", "A recording, within 7 days"], ["Price", "From $33"]],
        img: "art/photos/reading-small.webp", at: "60% 40%", alt: "Two hands beside an arc of cards on a round wooden table", cta: "Ask your question",
        href: "https://planoly.store/danidownloads/shoutouts/U2hvdXRvdXQ6NjIwNWMyNDJmZjU4ZWEwMDIzOTBjODQ4" },
      { name: "Distance Reiki Session", line: "A one-to-one Reiki session for what you need that day, wherever you are.",
        facts: [["Length", "60 minutes"], ["Where", "Zoom"], ["Price", "$120"]],
        img: "art/photos/reiki-small.webp", at: "44% 40%", alt: "One hand held just above someone lying under a soft blanket", cta: "Book Reiki",
        href: "https://planoly.store/danidownloads/meetings/Q29uc3VsdGF0aW9uOjYyMDVjMTdhNDhhYmZmMDAyMzQ2MzRmOQ==" }
    ],
    fine: "Sessions are for reflection and support. They don’t replace medical or mental health care. Hands in the photos: Anastasia Shuraeva and Anete Lusina, from Pexels."
  },
  campton: {
    page: "campton.html",
    name: "Campton",
    short: "Campton",
    role: "Mystic, teacher, artist",
    line: "Worlds, free apps and free books, made for people and the planet.",
    instagram: "camptons.world",
    site: { text: "campton.live", href: "https://campton.live/" },
    photo: { src: "art/founders/campton.webp", alt: "Campton sitting beside a work table in a green room, with bright paintings on the wall and plants on the window sill" },
    face: "art/founders/campton-face.webp",
    about: ["Founder of The Microstead Method and the author of two books. Campton spends time teaching, creating art and helping initiatives that protect our world.",
      "In the Garden, Campton helps build what Dani envisions."],
    worksTitle: "What Campton is building",
    works: [
      { name: "Garden of Many Selves", line: "A painted world for tending your inner selves. Vision and world by Dani.", img: "art/self-room-small.webp", href: "index.html" },
      { name: "The Microstead Method", line: "Sovereign, regenerative communities aligned with natural law.", img: "art/founders/microstead.webp", href: "https://microstead.org/" },
      { name: "World of Ideas", line: "Fix something in your town. Join a cleanup, a club or a small job.", img: "art/founders/world-of-ideas.webp", at: "0 50%", href: "https://worldofideas.earth" },
      { name: "TribeCode", line: "Build apps, games and websites with your friends and their AI agents.", img: "art/founders/tribecode.webp", href: "https://tribecode.org" },
      { name: "Lens", line: "An open-source desktop for Windows. Free, in beta.", img: "art/founders/lens.webp", href: "https://lensdesktop.com/" },
      { name: "Mote", line: "A tiny emoji picker for Windows that opens at your cursor.", img: "art/founders/mote.webp", href: "https://camptonsworld.github.io/mote/" },
      { name: "Dimension Viewer", line: "A 3D journey from the singularity to the source.", img: "art/founders/x-viewer.webp", href: "https://campton.live/dimension-viewer/index.html" },
      { name: "Campton’s library", line: "A quickstart guide for mastering human consciousness.", img: "art/founders/library.webp", href: "https://campton.live/library.html" }
    ]
  }
};
var FOUNDERS = ["dani", "campton"];
