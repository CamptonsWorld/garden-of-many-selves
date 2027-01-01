// The ways someone can take part, the steps a person goes through, and the programs. The form (../../ways-data.js) has the words
// visitors read; the ids here and there are the same, and test/desk.test.mjs checks that they stay so.
export const WAYS = {
  creator: 'Creator', teacher: 'Teacher or healer', friend: 'Network friend', land: 'Land or a place',
  gather: 'Gatherings', hands: 'A helping hand', partner: 'Partner group', other: 'Something else',
};
export const NOW = { starting: 'Just starting', making: 'Has made a few things', running: 'Already running' };
export const STAGES = { new: 'New', reading: 'Reading', talking: 'Talking', invited: 'Invited', in: 'Taking part', later: 'Later', closed: 'Closed' };
// Each paid program opens its own guides and those of the programs before it.
export const PROGRAMS = { 'open-gate': 'Open Gate', seed: 'Seed', root: 'Root', bloom: 'Bloom', grove: 'Grove' };
export const ORDER = Object.keys(PROGRAMS);
export const STATES = ['suggested', 'offered', 'paid', 'joined', 'finished', 'left'];
export const AREAS = { people: 'People', programs: 'Programs', money: 'Money', legal: 'Legal', projects: 'Projects', site: 'The site' };
export const BOOKS = { garden: 'The Garden', truedate: 'The True Date', compass: 'Cosmic Compass', company: 'The company' };
