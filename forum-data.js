// The Garden Forum's areas and house rules: the words on forum.html. An id never changes once people have written there, and a new
// one is also added to AREAS in server/src/forum.js. img: a small painting in ui/thumbs or art.
export const AREAS = [
  { id: 'hello', name: 'Say hello', line: 'New here, or back after a while? Tell us a little about you.', img: 'ui/thumbs/campfire-room.webp', title: 'Hello from…', body: 'Who you are, what brought you here, and something you enjoy.' },
  { id: 'garden', name: 'Around the Garden', line: 'Places you’ve found, questions, and help finding your way.', img: 'ui/thumbs/self-room.webp', title: 'What is it about?', body: 'What you found, or what you’re looking for.' },
  { id: 'practice', name: 'Practices and reflections', line: 'Tending, dreams, cards and quiet time, in your own words.', img: 'ui/thumbs/grove-room.webp', title: 'What is it about?', body: 'What you tried, noticed or wonder about.' },
  { id: 'making', name: 'Things we make', line: 'Your art, music, writing and gardens.', img: 'ui/thumbs/library-room.webp', title: 'What did you make?', body: 'Tell us about it. You can add a link.' },
  { id: 'creators', name: 'For creators', line: 'Show your website, find people to make things with, and trade what you know.', img: 'ui/thumbs/atlas-room.webp', title: 'What do you make, or what do you need?', body: 'What you do, a link to your website if you have one, and who you’d like to meet.' },
  { id: 'gather', name: 'Gatherings', line: 'Plan a fire, a walk or a call, and say how it went.', img: 'art/cove-room-small.webp', title: 'What, and when?', body: 'What it is, the day and the time zone, and how to come along.' },
  { id: 'ideas', name: 'Ideas for the Garden', line: 'Something you’d like to see here, or something that isn’t working.', img: 'ui/thumbs/moon-room.webp', title: 'Your idea, in a few words', body: 'What you’d like, and why it would help.' },
];
export const RULES = [
  ['Be kind.', 'Talk to people as if they were sitting beside you.'],
  ['Everyone can read this.', 'Leave out your address, phone number and anything else you’d keep private. The same goes for other people’s.'],
  ['Share what is yours.', 'Your own words and work, or a link to where you found it. Say so if AI helped make it.'],
  ['No cures, no predictions.', 'Practices here are for reflection. For health, money or legal worries, please see someone trained to help.'],
  ['One introduction is plenty.', 'You’re welcome to show your work and your website. Repeated adverts come down.'],
];
