/* The ways someone can take part: the words on take-part.html and join-in.html. Edit them here.
   id      never changes (the desk knows it too: desk/src/ways.js)
   ask     the one question the form asks about it; hint sits under it
   first   what happens first, in plain words. Only what is true today: no promises of money, land, dates or a place on the team */
window.GARDEN_WAYS = [
  { id: "creator", icon: "brush", img: "art/library-room-small.webp", name: "Make things", line: "Videos, writing, art, music or anything handmade.",
    about: "Share what you make, meet other makers, and ask for help if you’d like to turn it into your work.",
    first: "One of us looks at what you’ve made and writes back. You keep everything you make.",
    ask: "What do you make, and where can we see some of it?", hint: "A link is enough. If nothing is online yet, just describe it." },
  { id: "teacher", icon: "lotus", img: "art/sun-room-small.webp", name: "Teach or hold sessions", line: "Spiritual teachers, readers, healers and guides.",
    about: "Teach a practice, hold sessions, or lead a circle. Sessions here are for reflection and support, never medical care.",
    first: "We talk, and we get to know your practice before anything goes on the site.",
    ask: "What do you teach or offer, and how did you come to it?", hint: "Say whether you already hold sessions, and with whom." },
  { id: "friend", icon: "knot", img: "art/campfire-room-small.webp", name: "Be a network friend", line: "Share, introduce people, or just stay close.",
    about: "You don’t need to make or teach anything. Friends pass the word on and introduce people who’d get along.",
    first: "We say hello. You can also meet everyone in Garden Chat today.",
    ask: "What brings you here, or who should we meet?", hint: "Please don’t give us anyone else’s contact details." },
  { id: "land", icon: "leaf", img: "art/grove-room-small.webp", name: "Offer land or a place", line: "A field, a garden, a studio, a room.",
    about: "Somewhere for planting, seed sharing, gatherings or quiet work. We have no land project yet, so this is how the first one could begin.",
    first: "We ask about the place and who already cares for it. Nothing is agreed until it’s in writing.",
    ask: "What is the place like, and what could grow or happen there?", hint: "The nearest town is enough. Please leave out the address for now." },
  { id: "gather", icon: "fire", img: "art/cove-room-small.webp", name: "Host or help a gathering", line: "Circles, workshops, markets and meet-ups.",
    about: "In person or around the Garden’s own campfire online. Host one, or help somebody else’s go well.",
    first: "We look at the idea together and choose something small to try.",
    ask: "What kind of gathering do you have in mind, and about when?", hint: "An early idea is fine." },
  { id: "hands", icon: "hand", img: "art/water-room-small.webp", name: "Lend a hand", line: "Testing, writing, planting, code, law, money.",
    about: "Give a skill or a few hours. Testing the Garden on your own phone counts.",
    first: "We match you with one small thing. Helping is voluntary unless we’ve agreed on pay in writing.",
    ask: "What are you good at, and how much time feels right?", hint: "An hour a month is welcome." },
  { id: "partner", icon: "bridge", img: "art/self-room-small.webp", name: "Partner as a group", line: "Farms, shops, studios, schools and nonprofits.",
    about: "For groups who’d like to make, grow or teach something with us.",
    first: "We talk about what each side brings, then write it down before we start.",
    ask: "Who are you, and what would you like to do together?", hint: "A link to your group helps." },
  { id: "other", icon: "star", img: "art/moon-room-small.webp", name: "Something else", line: "An idea that isn’t on this page.",
    about: "Some of the best things start here.",
    first: "One of us reads it and writes back.",
    ask: "What’s your idea?", hint: "" }
];
window.GARDEN_ICONS = {
  brush: "M19.5 4.5c-4 1-8.5 5.500-10.500 8.500l2 2c3-2 7.500-6.500 8.500-10.500zM8.500 13.500c-2.500-.3-4 1.200-4 3.200 0 1.300-.7 2.300-1.500 2.800 3.500.8 7.500-.2 7.500-4z",
  lotus: "M12 6c2.500 2.500 3.500 5.500 0 11-3.500-5.500-2.500-8.500 0-11zM12 17c-5 .5-8-2-9-6.500 3-.3 5 .5 6.500 2M12 17c5 .5 8-2 9-6.500-3-.3-5 .5-6.500 2M5 19.500h14",
  knot: "M9 15l6-6M10.500 7l2-2a4.200 4.200 0 0 1 6 6l-2 2M13.500 17l-2 2a4.200 4.200 0 0 1-6-6l2-2",
  leaf: "M5 19C4 10 9 5 20 4c0 10-4 15.500-12 14M5 20c2-5 5-8 9-10",
  fire: "M12 3c1 4 5 5.500 5 10.500a5 5 0 0 1-10 0c0-2 1-3.500 2-4.500.3 1.500 1 2 1.700 2.200C10.500 8 10.700 5.500 12 3z",
  hand: "M7 12V6.500a1.500 1.500 0 0 1 3 0V11M10 10.500V4.500a1.500 1.500 0 0 1 3 0v6M13 10.500V5.500a1.500 1.500 0 0 1 3 0V12M16 11.500V8.500a1.500 1.500 0 0 1 3 0V14c0 4-2.500 6.500-6 6.500-3 0-4.500-1.500-6-4l-2.500-4c-.7-1.300 1-2.500 2-1.300L7 13",
  bridge: "M3 17h18M5 17V8M19 17V8M5 9c3 5 11 5 14 0M9 12v5M15 12v5M12 13v4",
  star: "M12 3.500l2.300 5.700 6.200.4-4.800 3.900 1.600 6-5.300-3.300-5.300 3.300 1.600-6-4.800-3.900 6.200-.4z"
};
