/* The made-up creators on creator-samples.html, and what the demo (creator-demo.html) starts from. Edit this file, not the pages.
   Rules: samples are animals, never people, so nobody takes one for a real creator. No health claims, no reviews, no numbers of
   buyers. Every price is an example. A real creator gets a page of their own, with their OK. */
window.GARDEN_KINDS = { // what a package can be: the picture it starts with, and the words on its button
  thing: { name: "A thing to hold", img: "art/sheets/ch-quests.webp", go: "See it in the shop" },
  download: { name: "Something to download", img: "art/cohesion/atlas.webp", go: "Get it" },
  session: { name: "Time with you", img: "art/oracle-room-small.webp", go: "Choose a time" },
  class: { name: "A small class", img: "art/library-room-small.webp", go: "Save a place" }
};
window.GARDEN_PACKS = { // example packages to start from
  things: { name: "Small things", packs: [
    { kind: "thing", name: "One small thing", line: "A single piece, wrapped by hand.", price: "$12" },
    { kind: "thing", name: "A gift set", line: "Three pieces that belong together.", price: "$36", img: "art/atlas-room-small.webp" },
    { kind: "thing", name: "A season box", line: "A fuller box, a few times a year.", price: "$64", img: "art/cohesion/camp-detail.webp" }] },
  services: { name: "Small services", packs: [
    { kind: "session", name: "A short hello", line: "Twenty minutes, to see if it suits you.", price: "$20" },
    { kind: "session", name: "One full session", line: "An hour together, online or nearby.", price: "$70", img: "art/moon-room-small.webp" },
    { kind: "session", name: "Three together", line: "Three hours, spread out as you like.", price: "$180", img: "art/sun-room-small.webp" }] },
  both: { name: "A bit of both", packs: [
    { kind: "download", name: "One page to print", line: "Yours to keep and print again.", price: "$5" },
    { kind: "thing", name: "A little kit", line: "Everything you need, in an envelope.", price: "$24", img: "art/sheets/ch-plot.webp" },
    { kind: "class", name: "A place in a class", line: "A small group, one evening.", price: "$40" }] }
};
window.GARDEN_NEAR = { // places in the Garden someone's work can sit beside
  grove: ["the Quiet Grove", "art/grove-room-small.webp"], pool: ["the Reflection Pool", "art/pool-room-small.webp"], library: ["the Wisdom Library", "art/library-room-small.webp"],
  sun: ["the Sun Terrace", "art/sun-room-small.webp"], moon: ["the Moon Garden", "art/moon-room-small.webp"], oracle: ["the Oracle Nook", "art/oracle-room-small.webp"],
  campfire: ["the Campfire", "art/campfire-room-small.webp"], cove: ["the Cove", "art/cove-room-small.webp"], self: ["the Tree of Self", "art/self-room-small.webp"]
};
window.GARDEN_SAMPLES = [
  { id: "bramble", name: "Bramble’s Hearth", role: "A small shop", what: "sells small things", pic: "art/sheets/fam-hedgehog.webp", near: "campfire",
    line: "Warm, useful things for long evenings.",
    about: "I make a few things at a time, by lamplight, and I sell them until the shelf is empty. Then I make a few more.",
    links: { shop: "", insta: "" }, packs: [
      { kind: "thing", name: "One small thing", line: "Whatever is on the shelf this week.", price: "$12", img: "art/sheets/ch-quests.webp" },
      { kind: "thing", name: "A gift set", line: "Three pieces and a card, tied with string.", price: "$36", img: "art/atlas-room-small.webp" },
      { kind: "thing", name: "The winter box", line: "For a quiet week at home.", price: "$64", img: "art/cohesion/camp-detail.webp" }],
    hello: "Hello from the hearth. What do you make when it’s too cold to go out?", says: "The shelf is full again. I have a question about posting small boxes, if anyone knows." },
  { id: "owl", name: "Owl by Lantern", role: "A small service", what: "offers time", pic: "art/sheets/fam-owl.webp", near: "moon",
    line: "Company for people who think best at night.",
    about: "We sit, we look up, and we talk slowly about whatever is on your mind. It’s for reflection, and it isn’t medical care.",
    links: { book: "", letter: "" }, packs: [
      { kind: "session", name: "A short hello", line: "Twenty minutes, to see if we suit.", price: "$20", img: "art/cohesion/camp-view.webp" },
      { kind: "session", name: "One long evening", line: "An hour, by voice or video.", price: "$70", img: "art/moon-room-small.webp" },
      { kind: "session", name: "Three evenings", line: "A month of company, at your pace.", price: "$180", img: "art/sheets/ch-dream.webp" }],
    hello: "I keep late hours. How do you end a long day?", says: "I have one free evening this week, if someone would like to practice with me." },
  { id: "teacup", name: "The Teacup Studio", role: "Videos, kits and a class", what: "teaches and makes", pic: "art/sheets/fam-duckling.webp", near: "library",
    line: "Small drawing lessons, about one cup of tea long.",
    about: "I put up a short lesson every week, for free. If you’d like more, there’s a page to print, a kit to open, and a class to come to.",
    links: { video: "", shop: "" }, packs: [
      { kind: "download", name: "One page to print", line: "Draw it, then draw it again.", price: "$5", img: "art/cohesion/atlas.webp" },
      { kind: "thing", name: "A little paper kit", line: "Paper, a pencil and one good idea.", price: "$24", img: "art/sheets/ch-plot.webp" },
      { kind: "class", name: "A place in the class", line: "Six of us, one evening.", price: "$40", img: "art/library-room-small.webp" }],
    hello: "This week’s lesson is a teacup. Show us yours, wonky handles welcome.", says: "Would anyone like to try the new lesson before it goes up?" }
].map((s) => ({ ...s, sample: true }));
