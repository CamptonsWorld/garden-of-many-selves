// What the Crossing says, stop by stop. Plain words, and honest ones: `kind` says whether a stop is mathematics, something
// measured, an idea nobody has settled, or a question. `touch` is the invitation, `then` what it says once you have answered it.
// Nothing here is spoken by Lumina. A spoken line needs the team's yes and a clip (ui/voice/README.md).
export const TITLE = {
  name: 'The Crossing', lead: 'From the Garden to Lull, by way of everything in between.',
  long: 'About three minutes, with music.', calm: 'The calmer way has no moving camera and waits for you.',
};
export const STOPS = [
  { id: 'garden', name: 'The Garden', kind: 'You are here', say: 'One small round world. The whole Garden is on that island.', touch: 'Drag to look around it', seconds: 15 },
  { id: 'point', name: 'A point', kind: 'Mathematics', count: '0', say: 'No length, no width, no height. A point has no size at all. It only says: here.', touch: 'Touch the point', then: 'Here.', seconds: 14 },
  { id: 'line', name: 'A line', kind: 'Mathematics', count: '1', say: 'Let the point move, and it leaves a line. Now there is one way to go, and one way back.', touch: 'Press and hold to draw it out', then: 'One dimension.', seconds: 15 },
  { id: 'sheet', name: 'A sheet', kind: 'Mathematics', count: '2', say: 'Slide the line sideways and it sweeps out a sheet. Now you can go around things.', touch: 'Press and hold to spread it', then: 'Two dimensions. Move across it to make ripples.', seconds: 17 },
  { id: 'space', name: 'Space', kind: 'Mathematics', count: '3', say: 'Lift the sheet, and there is room: along, across and up. This is the space you live in.', touch: 'Press and hold to lift it', then: 'Three dimensions. Drag to turn it.', seconds: 18 },
  { id: 'time', name: 'Time', kind: 'Measured', count: '4', say: 'In physics, time is a fourth dimension, joined to the other three. Seen that way, a planet is also the long thread it has drawn.', touch: 'Drag to wind time forward or back', note: 'Sizes and distances are not to scale.', seconds: 20 },
  { id: 'paths', name: 'Many paths', kind: 'An open idea', say: 'From any moment, more than one next moment can be pictured. Some physicists take the branches seriously. Nobody has seen them.', touch: 'Choose a path to follow', seconds: 20 },
  { id: 'whole', name: 'One picture', kind: 'An open question', say: 'From far enough away, every thread belongs to one picture. Is it all one thing? People have asked for a very long time, and nobody has settled it.', touch: 'Hold as you breathe in, let go as you breathe out', then: 'Any pace is right.', seconds: 22 },
  { id: 'lull', name: 'Lull', kind: 'The Cosmic Compass', say: 'A small world with a lake, a great tree and room to wonder.', seconds: 13.5 },
];
export const BOUGHS = ['Left', 'Middle', 'Right'];
