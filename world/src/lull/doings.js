// What happens at each place of Lull (places.js). Each takes the card's body and L (what the page lends: see main.js) and gives back
// { tick(dt), press(on), end() }, all optional. Nothing is scored or kept; words stay on the page unless someone puts them in their journal.
import { button, h } from '../places/page.js';
import { calm, clamp } from '../places/kit.js';
import * as journal from './journal.js';

const say = (el, text) => { if (el.textContent !== text) el.textContent = text; };
const canvas = (W = 560, H = 300) => { const c = h('canvas.ll-draw', { width: W, height: H, 'aria-hidden': 'true' }); return [c, c.getContext('2d')]; };
const field = (label, hint, most = 160) => { const i = h('input', { type: 'text', maxlength: most, placeholder: hint, autocomplete: 'off', 'aria-label': label }); i.addEventListener('keydown', (e) => e.stopPropagation()); return i; };
/** Keeps a few words in the journal, if they ask. */
const keep = (title, words) => { const b = button('Keep this in my journal', () => { if (journal.note(title, words())) { b.textContent = 'It’s in your journal'; b.disabled = true; } else b.textContent = 'Your journal couldn’t be opened'; }, 'quiet'); return b; };

/** Hold to breathe in, let go to breathe out. Any pace is right. */
function lake(body, L) {
  const [c, g] = canvas(560, 250), word = h('p.ll-big', { 'aria-live': 'off' }, ''), hold = h('button.gbtn.ll-hold', { type: 'button' }, 'Hold to breathe in'), who = h('p.ll-fine', ''); let full = 0, held = false, auto = false, clock = 0, top = 0, out = false, theirs = 0, trail = [], since = 0;
  const auto_ = button('Breathe it for me', () => { auto = !auto; clock = 0; auto_.setAttribute('aria-pressed', String(auto)); }, 'quiet'), press = (on) => { held = on; if (on) { auto = false; auto_.setAttribute('aria-pressed', 'false'); } hold.classList.toggle('held', on); };
  hold.addEventListener('pointerdown', (e) => { e.preventDefault(); hold.setPointerCapture(e.pointerId); press(true); }); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) hold.addEventListener(n, () => press(false)); hold.addEventListener('contextmenu', (e) => e.preventDefault());
  body.append(c, hold, h('div.ll-row', auto_), who, h('p.ll-fine', 'If it feels uncomfortable, breathe the way you usually do, or stop.')); L.sit(true); setTimeout(() => hold.focus({ preventScroll: true }), 60);
  return {
    press, tick(dt) {
      clock += dt; const inward = auto ? clock % 10.5 < 4.4 : held; full = clamp(full + (inward ? (1.25 - full * 0.5) / 4.2 : -(0.55 + full * 0.9) / 5.6) * dt);
      if (full > top) { top = full; out = false; } else if (!out && top > 0.3 && full < top - 0.1) { out = true; L.ripple(5 + Math.random() * 5, 0.7); } if (out && full < 0.2) { top = full; out = false; }
      const f = L.friendBreath(); theirs += ((f?.full ?? 0) - theirs) * Math.min(1, dt * 8); L.breath = full; L.picture.tide = (full + theirs) * 0.14 - 0.06;
      say(who, f ? `${f.name} is breathing here too. Your breath is gold, theirs is blue.` : ''); say(hold, inward ? 'Breathing in' : full > 0.06 ? 'Breathing out' : 'Hold to breathe in');
      since += dt; if (since > 0.1) { since = 0; trail.push([full, f ? theirs : null]); if (trail.length > 140) trail.shift(); }
      g.clearRect(0, 0, 560, 250); g.lineWidth = 5; g.lineCap = g.lineJoin = 'round'; for (const [k, colour] of [[1, '#7fe9ff'], [0, '#ffd166']]) { g.strokeStyle = colour; g.beginPath(); let pen = false; trail.forEach((p, i) => { if (p[k] === null) { pen = false; return; } const x = 30 + (i + 140 - trail.length) * 3.3, y = 220 - p[k] * 180; pen ? g.lineTo(x, y) : g.moveTo(x, y); pen = true; }); g.stroke(); const v = k ? (f ? theirs : null) : full; if (v !== null) { g.fillStyle = colour; g.beginPath(); g.arc(500, 220 - v * 180, 13, 0, 7); g.fill(); } }
    },
    end() { L.breath = null; L.picture.tide = 0; L.sit(false); },
  };
}

function tree(body, L) {
  const word = h('p.ll-big', 'One ring. Then only listening.'), ring = button('Ring the bell', () => { L.sounds.bell(98, 26, 1.2); L.swing('1', 1); L.petals(); ring.hidden = true; gone.hidden = false; word.textContent = 'Listen.'; }, 'big'), gone = button('I can’t hear it any more', () => { gone.hidden = true; ring.hidden = false; ring.textContent = 'Ring it again'; word.textContent = 'Whatever you hear now was there all along.'; }, 'quiet'); gone.hidden = true;
  body.append(word, h('div.ll-row', ring, gone), L.sounds.on ? '' : h('p.ll-fine', 'Your sound is off. The button at the top turns it on.')); return {};
}

function fire(body, L) { body.append(h('p', L.circle() ? 'The friends in your circle can sit here with you. Talk, write notes together, and keep a copy for your group chat.' : 'Open a fire of your own and send its link to the people you want there. Talk, write notes together, and keep a copy for your group chat.'), h('div.ll-row', button('Sit by the fire', () => L.toFire(), 'big'), button('Invite someone to walk here', () => L.invite(), 'quiet'))); return {}; }

function house(body, L) {
  const PARTS = [['Your feet', 'What are they touching? Is one of them warmer?', 92], ['Your legs', 'Heavy or light? Is anything in them holding on that doesn’t need to?', 72], ['Your belly', 'It moves when you breathe. Let it, for a moment.', 52], ['Your chest', 'Is there anything here today? It doesn’t need a name.', 38], ['Your hands', 'What is the last thing they held?', 56], ['Your shoulders', 'Where are they? Let them be as low as they like.', 28], ['Your jaw and eyes', 'They work hard. They can stop for three breaths.', 13], ['All of you', 'The whole of it at once, sitting here on a small planet.', 50]]; let i = -1;
  const mark = h('i'), shape = h('div.ll-body', { 'aria-hidden': 'true', html: '<svg viewBox="0 0 60 100"><circle cx="30" cy="12" r="8.5"/><path d="M30 22c-9 0-14 4-15 12l-3 23c0 3 4 3 5 0l4-18v22l-2 33c0 4 7 4 8 0l3-28 3 28c1 4 8 4 8 0l-2-33V39l4 18c1 3 5 3 5 0l-3-23c-1-8-6-12-15-12z"/></svg>' }, mark), t = h('p.ll-big', 'Begin at the ground.'), u = h('p', 'Spend as long as you like with each part.'), b = button('Begin', () => next(), 'big');
  function next() { if (++i >= PARTS.length) { i = -1; t.textContent = 'Thank you for looking in.'; u.textContent = 'You can come by whenever you like. So can it.'; b.textContent = 'Once more'; mark.style.opacity = 0; L.sounds.chime(); return; } [t.textContent, u.textContent] = PARTS[i]; mark.style.opacity = 1; mark.style.top = `${PARTS[i][2]}%`; mark.classList.toggle('whole', i === 7); b.textContent = i === 7 ? 'Finish' : 'Go on'; L.sounds.stone(196 * [1, 9 / 8, 5 / 4, 3 / 2, 5 / 3, 2, 9 / 4, 5 / 2][i]); }
  body.append(h('div.ll-two', shape, h('div', { 'aria-live': 'polite' }, t, u)), h('div.ll-row', b)); return {};
}

function well(body, L) {
  const BACK = ['What would change if you knew?', 'Who else has asked this?', 'Is there a smaller question inside it?', 'What do you hope the answer is?', 'How long have you been carrying it?', 'What would you tell a friend who asked you this?'], i = field('Your question', 'What do you want to ask?'), t = h('p.ll-big', { 'aria-live': 'polite' }, ''), more = h('div.ll-row'); let asked = '';
  const ask = () => { if (!i.value.trim()) return i.focus(); asked = i.value.trim(); i.value = ''; t.textContent = 'Down it goes…'; more.replaceChildren(); L.sounds.plop(1.6); setTimeout(() => L.sounds.plop(2.4), 900); setTimeout(() => { t.textContent = `The well asks: ${BACK[Math.floor(Math.random() * BACK.length)]}`; more.replaceChildren(keep('A question for the well', () => asked)); }, calm ? 200 : 2200); };
  i.addEventListener('keydown', (e) => { if (e.key === 'Enter') ask(); }); body.append(i, h('div.ll-row', button('Let it drop', ask, 'big')), t, more, h('p.ll-fine', 'The well keeps nothing. Your question stays on this page.')); return {};
}

function swing(body, L) { let quiet = false; body.append(h('div.ll-row', button('Sit down', () => { quiet = true; L.sit(true); L.quiet(true); }, 'big'))); return { end() { if (quiet) { L.sit(false); L.quiet(false); } } }; }

function keeper(body, L) {
  const WHO = ['yourself', 'someone you love', 'someone you hardly know', 'someone you find difficult', 'everyone, everywhere'], WISH = ['May you be safe.', 'May you be well.', 'May you be at ease.', 'May you be loved.']; let who = '', n = 0; const t = h('p.ll-big', { 'aria-live': 'polite' }, 'Who is it for?'), b = button('I’ve wished it', () => step(), 'big'); b.hidden = true;
  const list = h('div.ll-list', WHO.map((w) => button(w[0].toUpperCase() + w.slice(1), () => { who = w; n = 0; list.hidden = true; b.hidden = false; t.textContent = WISH[0]; L.pose('namaste'); }, 'quiet')));
  function step() { L.seeds(3); L.sounds.stone([262, 294, 330, 392][n % 4]); if (++n < 4) { t.textContent = WISH[n]; return; } L.pose(null); b.hidden = true; list.hidden = false; t.textContent = `It’s on its way to ${who}.`; L.seeds(14); L.sounds.chime(); }
  body.append(t, list, h('div.ll-row', b)); return { end() { L.pose(null); } };
}

function walk(body, L) { const on = !!L.awe; body.append(h('p', on ? `You’re on your walk, ${Math.round(L.awe.far)} metres so far.` : 'Every so often a few words will come up. You can ignore them.'), h('div.ll-row', button(on ? 'End the walk' : 'Set off', () => { L.setAwe(!on); L.close(); }, 'big'))); return {}; }

function steps(body, L) {
  const i = field('The thought', 'A word or two, or leave it empty'), t = h('p.ll-big', { 'aria-live': 'polite' }, ''), go = () => { L.leaf(i.value.trim()); i.value = ''; t.textContent = 'It’s the water’s now.'; L.sounds.plop(0.8); }; i.addEventListener('keydown', (e) => { if (e.key === 'Enter') go(); });
  body.append(i, h('div.ll-row', button('Put it on a leaf', go, 'big')), t, h('p.ll-fine', 'The words float off with the leaf and aren’t kept.')); return {};
}

function seeds(body, L) {
  const b = h('button.gbtn.ll-hold', { type: 'button' }, 'Hold to blow'), t = h('p.ll-big', { 'aria-live': 'polite' }, 'Think of something you could put down. Then blow.'); let held = false, k = 0;
  const press = (on) => { held = on; b.classList.toggle('held', on); }; b.addEventListener('pointerdown', (e) => { e.preventDefault(); b.setPointerCapture(e.pointerId); press(true); }); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(n, () => press(false)); b.addEventListener('contextmenu', (e) => e.preventDefault()); body.append(t, b);
  return { press, tick(dt) { k = clamp(k + (held ? dt / 1.5 : -dt)); L.blow = k; b.style.setProperty('--k', k); if (k >= 1) { k = 0; press(false); t.textContent = L.blowClock() ? 'There it goes. You don’t have to know where.' : 'This one is bare for now. It fills again in a minute.'; } }, end() { L.blow = 0; } };
}

function orchard(body, L) {
  const i = field('Something you’re glad of', 'Somebody, or something they did'), t = h('p.ll-big', { 'aria-live': 'polite' }, ''), more = h('div.ll-row'), go = () => { const w = i.value.trim(); if (!w) return i.focus(); i.value = ''; L.lantern(); L.sounds.chime(); t.textContent = 'Look up.'; more.replaceChildren(keep('A thank-you', () => w)); }; i.addEventListener('keydown', (e) => { if (e.key === 'Enter') go(); });
  body.append(i, h('div.ll-row', button('Hang it in the tree', go, 'big')), t, more); return {};
}

function stones(body, L) {
  const N = [196, 220, 261.6, 293.7, 329.6, 392, 440, 523.3, 587.3], t = h('p.ll-big', { 'aria-live': 'polite' }, ''); let from = 0;
  const pads = h('div.ll-stones', { role: 'group', 'aria-label': 'The nine stones' }, N.map((f, k) => h('button', { type: 'button', 'aria-label': `Stone ${k + 1}`, onclick: () => { L.sounds.stone(f); L.stone(k + 1); } }, h('i'))));
  const b = button('A minute without a clock', () => { if (!from) { from = performance.now(); b.textContent = 'That was a minute'; t.textContent = 'Close your eyes if you like. Press when it feels like a minute.'; L.sounds.bell(196, 5, 0.7); return; } const s = Math.round((performance.now() - from) / 1000); from = 0; b.textContent = 'Once more'; t.textContent = `Your minute was ${s} seconds long by the clock.`; L.sounds.bell(261.6, 5, 0.7); }, 'quiet');
  body.append(pads, t, h('div.ll-row', b)); return { press() {} };
}

function night(body, L) {
  const IDEAS = [['A lit stage', 'Many things go on in a brain at once, in the dark. One of them is given the stage, and the whole house can use it. Being on that stage is being conscious.', 'Global workspace theory'], ['A woven whole', 'What matters is how much a thing is one thing: how far its parts shape each other. The more woven, the more there is someone there.', 'Integrated information theory'], ['A noticing of noticing', 'Seeing red isn’t enough. Something in you has to register that you’re seeing it.', 'Higher-order theories'], ['A careful guess', 'The brain is always guessing what is out there, and in here, and checking. Your world, and your self, are the best guess so far.', 'Predictive processing'], ['It was always there', 'Perhaps experience isn’t made by brains at all. Perhaps a little of it belongs to everything, and brains gather it.', 'Panpsychism, an old idea in philosophy']];
  const t = h('p.ll-big', 'Light a lantern.'), u = h('p', ''), v = h('p.ll-fine', ''), lit = new Set(), pads = h('div.ll-lanterns', { role: 'group', 'aria-label': 'Five lanterns' }, IDEAS.map((x, k) => h('button', { type: 'button', 'aria-label': x[0], onclick: (e) => { for (const b of pads.children) b.removeAttribute('aria-current'); e.currentTarget.setAttribute('aria-current', 'true'); e.currentTarget.classList.add('lit'); [t.textContent, u.textContent] = x; v.textContent = `${x[2]}, in our own plain words.`; if (!lit.has(k)) { lit.add(k); L.lantern(0.5); if (lit.size === 5) v.textContent += ' That’s all five. Nobody has settled which of them is right, or whether any is.'; } L.sounds.stone([220, 261.6, 329.6, 392, 440][k]); } }, h('i'))));
  body.append(pads, h('div', { 'aria-live': 'polite' }, t, u, v)); return {};
}

function pond(body, L) {
  const [c, g] = canvas(560, 330), t = h('p', { 'aria-live': 'polite' }, 'Look at the middle of it for a while. Press when it turns.'); let k = 0, tint = 0, n = 0;
  const b = h('button.gbtn.ll-wide', { type: 'button', onclick: () => { k ^= 1; n++; L.sounds.stone(k ? 330 : 247); t.textContent = n < 3 ? 'There. Nothing on the page moved.' : 'Try to hold one of them still. Then try to make it turn.'; } }, 'It turned'), help = button('Show me both', () => { shown = shown ? 0 : 1; help.setAttribute('aria-pressed', String(!!shown)); }, 'quiet'); let shown = 0, f = 0; help.setAttribute('aria-pressed', 'false'); body.append(c, t, b, h('div.ll-row', help));
  return { tick(dt) { f += dt; tint += ((shown ? (Math.sin(f * 1.1) > 0 ? 1 : -1) : 0) - tint) * Math.min(1, dt * 4); g.clearRect(0, 0, 560, 330); const a = 165, x = 165, y = 135, d = 75, face = (ox, oy) => [[ox, oy], [ox + a, oy], [ox + a, oy + a], [ox, oy + a]], A = face(x, y), B = face(x + d, y - d), draw = (P, fill) => { g.beginPath(); P.forEach((p, i) => (i ? g.lineTo(...p) : g.moveTo(...p))); g.closePath(); if (fill) { g.fillStyle = fill; g.fill(); } g.stroke(); }; g.lineWidth = 5; g.lineJoin = 'round'; g.strokeStyle = '#fff3d6'; draw(A, tint > 0.02 ? `rgba(255,209,102,${tint * 0.45})` : null); draw(B, tint < -0.02 ? `rgba(127,233,255,${-tint * 0.45})` : null); for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(...A[i]); g.lineTo(...B[i]); g.stroke(); } } };
}

function high(body, L) {
  const WITH = [['the grass', 0, 'You’re standing still. That is one true answer.'], ['the Earth’s axis', 0.465, 'How fast the ground turns at the equator. Nearer the poles it’s slower.'], ['the Sun', 30, 'The Earth, and you with it, going round.'], ['the middle of the galaxy', 220, 'The Sun, and everything that goes round it, on a loop that takes over 200 million years.']]; let k = 0, far = 0, f = 0;
  const [c, g] = canvas(560, 170), n = h('p.ll-big', ''), t = h('p', { 'aria-live': 'polite' }, WITH[0][2]), stars = Array.from({ length: 70 }, () => [Math.random(), Math.random(), 0.3 + Math.random()]), list = h('div.ll-list', WITH.map(([w], i) => button(`Next to ${w}`, () => { k = i; far = 0; for (const b of list.children) b.setAttribute('aria-pressed', String(b === list.children[i])); t.textContent = WITH[i][2]; }, 'quiet'))); list.children[0].setAttribute('aria-pressed', 'true'); body.append(c, n, t, list);
  return { tick(dt) { far += WITH[k][1] * dt; if (!calm) f += dt * [0, 0.05, 0.35, 1.5][k]; const s = far < 10 ? far.toFixed(1) : Math.round(far).toLocaleString('en-US'); say(n, k ? `${s} km since you pressed` : '0 km'); g.clearRect(0, 0, 560, 170); g.lineCap = 'round'; for (const [x, y, z] of stars) { const X = (((x - f * z) % 1) + 1) % 1, l = calm ? 2 : 2 + [0, 3, 22, 90][k] * z; g.strokeStyle = `rgba(255,243,214,${0.25 + 0.5 * z})`; g.lineWidth = 2 * z + 1; g.beginPath(); g.moveTo(X * 560, y * 166 + 2); g.lineTo(X * 560 + l, y * 166 + 2); g.stroke(); } } };
}
export const DOINGS = { lake, tree, fire, house, well, swing, keeper, walk, steps, seeds, orchard, stones, night, pond, high };
