// What people do in the places: breathe with a light, write something down, keep a flower. The counts, the words and the
// safety note are the site's own (rooms.js, explore.html, index.html); notes go to the site's own pages through keep.js.
import { h, button, link, row, choices } from './visit.js';
import { flowerArt, flowerName, keepFlower, keepMoment, keepRitual, ritual, today } from './keep.js';
import { calm, ease } from './kit.js';

const MODES = {
  gentle: { label: 'Gentle even', ph: [['Breathe in', 3], ['Breathe out', 3]], desc: 'Try a short, even count. Match it only while it feels comfortable.' },
  long: { label: 'More time to breathe out', ph: [['Breathe in', 3], ['Breathe out', 4]], desc: 'If you prefer an extra beat on the way out, try this. Let the breath leave naturally.' },
  even: { label: 'Slower even', ph: [['Breathe in', 5], ['Breathe out', 5]], desc: 'Try a longer, even count only if it already feels easy. You can switch to shorter counts or unpaced rest.' },
  natural: { label: 'Unpaced rest', ph: [['Rest naturally', 60]], desc: 'No pacing. Let your breath be as it is, or notice the feel of the seat or floor beneath you.' },
};
export const SAFETY = 'Keep breathing easy and unforced, with no holds. Stop if you feel dizzy, uncomfortable, or short of breath. Practice seated or resting, never while driving or in water.';

/**
 * The site's breathing practice, with something in the scene to follow. `follow(k)` is called with 0 (empty) to 1 (full)
 * while it runs, and with null when it stops. Returns what to do when the panel closes.
 */
export function breathing(body, { follow = () => {}, what = 'the light' }) {
  // (with reduced motion the words and the count guide, as on the site)
  if (calm) follow = () => {};
  let mode = 'gentle', short = false, minutes = 1, run = null, spoken = '';
  const word = h('strong', 'Ready'), count = h('span'), clock = h('p.clock', '0:00'), explain = h('p.soft'), status = h('p.reader-status', { role: 'status' });
  const stage = h('div.breath', word, count);
  const phases = () => MODES[mode].ph.map(([l, t]) => [l, short ? Math.max(2, Math.round(t * 0.65)) : t]);
  const describe = () => { const p = phases(); explain.textContent = MODES[mode].desc + (mode === 'natural' ? '' : ` In ${p[0][1]} seconds, out ${p[1][1]} seconds. No holds.`); paceBox.disabled = mode === 'natural'; };
  const paceBox = h('input', { type: 'checkbox', onchange: () => { short = paceBox.checked; stop(); describe(); } });
  const save = button('Remember this practice', () => { const ok = keepMoment('Breathwork', ''); save.hidden = true; status.textContent = ok ? 'Kept in your Reflection Pool, in this browser.' : 'This browser couldn’t save it.'; }, 'quiet');
  save.hidden = true;
  const go = button('Start', () => (run ? stop() : start()));
  const setup = h('div', choices('What would support you?', Object.entries(MODES).map(([k, m]) => [k, m.label]), (k) => { mode = k; stop(); describe(); }, mode),
    choices('Practice length', [[1, '1 minute'], [3, '3 minutes'], [5, '5 minutes']], (m) => { minutes = m; stop(); }, minutes), h('label.tick', paceBox, ' Shorter counts'));
  body.append(setup, explain, stage, clock, row(go, save), status, h('p.reader-note', SAFETY));
  describe();
  function show(label) { if (label !== spoken) { spoken = label; word.textContent = label; } }
  function stop(message = 'Ready') {
    if (run) cancelAnimationFrame(run.frame);
    run = null;
    follow(null);
    setup.hidden = false;
    explain.hidden = false;
    go.textContent = 'Start';
    show(message);
    count.textContent = '';
  }
  function start() {
    save.hidden = true;
    status.textContent = '';
    setup.hidden = true;
    explain.hidden = true;
    go.textContent = 'Stop';
    run = { t0: performance.now(), frame: 0 };
    step();
  }
  function step() {
    if (!run) return;
    const t = (performance.now() - run.t0) / 1000, all = minutes * 60;
    clock.textContent = `${Math.floor(Math.min(t, all) / 60)}:${String(Math.floor(Math.min(t, all) % 60)).padStart(2, '0')}`;
    if (t >= all) { stop('Practice complete'); save.hidden = false; return; }
    if (mode === 'natural') { show('Breathe naturally'); follow(0.5); } else {
      const p = phases(), total = p[0][1] + p[1][1];
      let at = t % total, i = 0;
      if (at >= p[0][1]) { at -= p[0][1]; i = 1; }
      const k = ease(at / p[i][1]);
      show(p[i][0]);
      count.textContent = Math.ceil(p[i][1] - at);
      follow(i ? 1 - k : k);
    }
    run.frame = requestAnimationFrame(step);
  }
  status.dataset.follow = what;
  return () => stop();
}

/**
 * A place to write, kept only when the person asks. `kind` is one of the Reflection Pool's own kinds; `prompts` ([label,
 * question]) puts a question above the page, and the question is kept with the note so it can be read back.
 */
export function writing(body, { kind, label = 'Your note', prompts, placeholder = 'What do I want to remember?', kept, saveLabel = 'Keep this in my Reflection Pool', note = 'Kept in this browser only, and only when you press the button. Browser storage is not encrypted.' }) {
  let question = '';
  const ask = h('p.ask', { 'aria-live': 'polite' }), area = h('textarea', { rows: 5, maxlength: 4000, placeholder }), status = h('p.reader-status', { role: 'status' });
  if (prompts) body.append(choices('Choose a question', prompts.map(([l], i) => [i, l]), (i) => { question = prompts[i][1]; ask.textContent = question; area.focus({ preventScroll: true }); }), ask);
  const save = button(saveLabel, () => {
    const text = area.value.trim();
    if (!text) { status.textContent = 'Write a few words first, or leave the page blank. Nothing is needed.'; area.focus({ preventScroll: true }); return; }
    const ok = keepMoment(typeof kind === 'function' ? kind() : kind, question ? `${question}\n\n${text}` : text);
    status.textContent = ok ? 'Kept in your Reflection Pool, in this browser.' : 'This browser couldn’t save it. Your words are still here to copy.';
    if (ok) { area.value = ''; kept?.(text); }
  });
  body.append(h('label.field', label, area), row(save), status, h('p.reader-note', note));
  return { area, status, dirty: () => !!area.value.trim() };
}

/** Keeping one of the site's flowers in the Herbarium, with an optional memory. */
export function keepsake(body, { flower, kind, say: words = [], kept, note = '' }) {
  const f = globalThis.GardenFlowers?.byId?.[flower], status = h('p.reader-status', { role: 'status' });
  const title = h('input', { type: 'text', maxlength: 90, autocomplete: 'off' }), memory = h('textarea', { rows: 2, maxlength: 480 });
  memory.value = note;
  const save = button(`Keep my ${flowerName(flower)}`, () => {
    const ok = keepFlower(flower, kind, title.value.trim(), memory.value.trim());
    status.textContent = ok ? `Your ${flowerName(flower)} is in this browser’s Herbarium.` : 'This browser couldn’t save the flower.';
    if (ok) { save.disabled = true; save.textContent = `${flowerName(flower)} kept`; kept?.(); }
  });
  body.append(h('div.flower', { html: flowerArt(flower) }), h('p.ask', f?.meaning ?? ''), ...words.map((w) => h('p', w)),
    h('details', h('summary', 'Add a memory (optional)'), h('label.field', 'Name this moment', title), h('label.field', 'Memory note', memory)),
    row(save, link('Open my Herbarium', '../explore.html?from=grove&view=saved#flowers')), status);
}
const MOODS = ['Peaceful', 'Joyful', 'Hopeful', 'Neutral', 'Tired', 'Anxious', 'Sad', 'Overwhelmed', 'Frustrated', 'Mixed / unsure'];
const PRACTICES = ['Meditation', 'Breathwork', 'Yoga', 'Qigong', 'Affirmations', 'Quiet reflection', 'Rest', 'Other'];
/**
 * Today's Daily Tending, with the site's own questions, saved as the site's own entry for today: it can be opened again
 * on the painted page, and one written there opens here. `kept(phase)` runs after a save, `turned(phase)` on a change.
 */
export function tending(body, { kept, turned } = {}) {
  let phase = new Date().getHours() < 12 ? 'dawn' : 'dusk', dirty = false;
  const pick = (list) => h('select', h('option', { value: '' }, 'Choose or skip'), ...list.map((x) => h('option', x)));
  const f = { mood: pick(MOODS), spoons: h('input', { type: 'number', min: 0, max: 999, step: 1, placeholder: 'Your own scale' }), notes: h('textarea', { rows: 4, maxlength: 4000 }), card: h('input', { type: 'text', maxlength: 200, autocomplete: 'off', placeholder: 'Tarot or oracle card' }), dream: h('textarea', { rows: 2, maxlength: 4000, placeholder: 'A dream, feeling, image or fragment…' }), practice: pick(PRACTICES), minutes: h('input', { type: 'number', min: 0, max: 1440, step: 1, placeholder: 'Minutes' }) };
  const ask = h('p.ask', { 'aria-live': 'polite' }), spoon = h('span'), note = h('span'), hint = h('small'), status = h('p.reader-status', { role: 'status' });
  const show = () => {
    const e = ritual(phase), dusk = phase === 'dusk', morning = ritual('dawn');
    for (const [k, el] of Object.entries(f)) el.value = e[k] ?? '';
    ask.textContent = dusk ? 'What did today teach you? What can you set down before rest?' : 'What do you need to feel supported today?';
    spoon.textContent = dusk ? 'Remaining spoons / energy (optional)' : 'Available spoons / energy (optional)';
    note.textContent = dusk ? 'Reflection, gratitude or release (optional)' : 'Intention / journal reflection (optional)';
    f.notes.placeholder = dusk ? 'What did I notice, appreciate or learn today?' : 'What would you like to nurture today?';
    hint.textContent = dusk && morning.card ? `Morning card: ${morning.card}` : 'Record a card from your own deck or reading.';
    status.textContent = e.savedAt ? 'Saved ritual loaded.' : '';
    dirty = false;
  };
  const tabs = h('div.choices', { role: 'group', 'aria-label': 'Ritual time' });
  for (const [k, l] of [['dawn', [h('i.i-sun', { 'aria-hidden': 'true' }), 'Dawn · Morning']], ['dusk', [h('i.i-moon', { 'aria-hidden': 'true' }), 'Dusk · Evening']]]) {
    const b = button(l, () => {
      if (k === phase) return;
      if (dirty) { status.textContent = 'Save this ritual first, or clear what you wrote, before you change.'; return; }
      phase = k;
      for (const x of tabs.children) x.setAttribute('aria-pressed', String(x === b));
      show();
      turned?.(phase);
    }, 'quiet');
    b.setAttribute('aria-pressed', String(k === phase));
    tabs.append(b);
  }
  const form = h('form', { autocomplete: 'off', oninput: () => { dirty = Object.entries(f).some(([k, el]) => el.value !== String(ritual(phase)[k] ?? '')); status.textContent = dirty ? 'Unsaved changes.' : ''; }, onsubmit: (e) => {
    e.preventDefault();
    if (!form.reportValidity()) return;
    const fields = Object.fromEntries(Object.entries(f).map(([k, el]) => [k, el.value]));
    if (!Object.values(fields).some((v) => v.trim())) { status.textContent = 'Every page is optional. Add anything you like, then save.'; return; }
    const ok = keepRitual(phase, fields);
    status.textContent = ok ? 'Saved on this device. Your ritual is yours.' : 'This browser couldn’t save it. Your words are still here to copy.';
    if (ok) { dirty = false; kept?.(phase); }
  } },
  h('label.field', note, f.notes), h('div.pair', h('label.field', 'How are you feeling? (optional)', f.mood), h('label.field', spoon, f.spoons)),
  h('details', h('summary', 'Card, dream and practice (optional)'), h('label.field', 'Your card of the day', f.card, hint), h('label.field', 'Dream recall or symbols', f.dream), h('div.pair', h('label.field', 'Practice today', f.practice), h('label.field', 'Minutes practiced', f.minutes))),
  row(h('button.gbtn', { type: 'submit' }, 'Save this ritual on this device')), status);
  body.append(tabs, ask, form, row(link('Open the full journal', `../explore.html?from=atlas#daily/${today()}/${phase}`)), h('p.reader-note', 'Saving stores your entry in this browser on this device, not in an encrypted account. No streaks, scores or sharing. You can leave any question blank.'));
  show();
  return { get phase() { return phase; } };
}
/** A date the way the site writes it. */
export const nice = (d) => { const t = /^\d{4}-\d\d-\d\d$/.test(d) ? new Date(`${d}T12:00`) : new Date(d); return Number.isFinite(+t) ? new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(t) : String(d); };
