/* What programs.html shows that changes with time. Edit this file, not the page. The join form reads the ids and names too.
   Prices chosen by the team 2027-01-01. Rules: open stays false until the team opens a level; no promise of clients, income or healing;
   the paid guides themselves are never kept in this repository (docs/BUSINESS-PLAN.md section 4). */
window.GARDEN_PROGRAMS = [
  { id: "open-gate", name: "Open Gate", price: 0, open: false, form: "Free",
    line: "A place to be found",
    what: ["A listing that leads to your own website, or a page in the Garden", "The five sentences below, to start from", "The creators’ circles in Garden Chat"],
    when: "You do something real for other people, at any size.", stay: "A page is all you need.",
    img: "art/self-room-small.webp" },
  { id: "seed", name: "Seed", price: 44, open: false, form: "A guide, at your own pace",
    line: "Your gift in plain words",
    what: ["Seven steps: your sentence, your offer, your price, honest words, your page, your first ten people", "A workbook that does the sums", "About seven quiet hours"],
    when: "You’re starting, and you like working alone.", stay: "You’re still trying things out.",
    img: "art/atlas-room-small.webp" },
  { id: "root", name: "Root", price: 396, open: false, form: "A small class, six sessions",
    line: "One finished page, in good company",
    what: ["Six live sessions of 90 minutes, with 6 to 12 people", "Help finishing your page and a short video", "The Seed guide and the class workbook"],
    when: "You have an offer, even a rough one, and want company to finish.", stay: "Practice is teaching you more than a class would.",
    img: "art/campfire-room-small.webp" },
  { id: "bloom", name: "Bloom", price: 2400, open: false, form: "One to one, twelve weeks",
    line: "A practice that runs",
    what: ["Booking, payment, reminders and a client list, built with you", "Every account in your name, yours to keep", "One offer, launched with care", "The guides before it"],
    when: "You’ve held at least ten paid sessions and the messages are wearing you out.", stay: "The practice already feels steady.",
    img: "art/sun-room-small.webp" },
  { id: "grove", name: "Grove", price: 6000, from: true, per: "a quarter", open: false, form: "One quarter at a time",
    line: "Growing past your own two hands",
    what: ["One way to grow, chosen together: a group, a library, a team, a gathering or a partner", "A small real version, tried once", "All the guides"],
    when: "You’ve been full for three months and have some savings behind you.", stay: "You like the size you are.",
    img: "art/grove-path-small.webp" }
];
