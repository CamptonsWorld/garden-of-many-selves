// The Night of Lanterns, painted (lanterns.html). The sky itself, and who may let a lantern go, is ui/lantern-sky.js.
//   lanterns.html             the night that is on or comes next. Before it opens you can try a lantern only you see.
//   lanterns.html?rehearse    the rehearsal sky: always open, shared with whoever has the link, forgotten within the hour
import { dice, everyMine, keep, letGo, LIGHTS, mine, phase, REHEARSAL, theNight, watch, WHY } from './ui/lantern-sky.js';

const $ = (id) => document.getElementById(id), G = window.GardenProfile, calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const rehearse = new URLSearchParams(location.search).has('rehearse');
const say = (words = '') => { $('ln-say').textContent = words; };
const day = (t, more) => new Intl.DateTimeFormat(undefined, { weekday: 'long', month: 'long', day: 'numeric', ...more }).format(t);
const hour = (t) => new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' }).format(t);

// ---- the sky ------------------------------------------------------------------------------------------------------------
const MOST = 400, canvas = $('ln-sky'), pen = canvas.getContext('2d'), up = [];
let wide = 0, high = 0, painted = 0;
/** A paper lantern lit from below, once for each light. */
const pictures = LIGHTS.map(([hex]) => {
  const c = Object.assign(document.createElement('canvas'), { width: 192, height: 192 }), x = c.getContext('2d');
  let g = x.createRadialGradient(96, 104, 4, 96, 104, 92); g.addColorStop(0, hex + 'aa'); g.addColorStop(0.3, hex + '3c'); g.addColorStop(1, hex + '00'); x.fillStyle = g; x.fillRect(0, 0, 192, 192);
  x.beginPath(); x.moveTo(78, 126); x.bezierCurveTo(68, 104, 68, 78, 78, 70); x.quadraticCurveTo(96, 60, 114, 70); x.bezierCurveTo(124, 78, 124, 104, 114, 126); x.quadraticCurveTo(96, 131, 78, 126); x.closePath();
  g = x.createLinearGradient(0, 64, 0, 130); g.addColorStop(0, '#6a3322'); g.addColorStop(0.18, hex); g.addColorStop(0.62, hex); g.addColorStop(1, '#fff4cf'); x.fillStyle = g; x.fill();
  x.save(); x.clip(); g = x.createRadialGradient(96, 122, 2, 96, 118, 34); g.addColorStop(0, '#fffdf0'); g.addColorStop(1, '#fff3c800'); x.fillStyle = g; x.fillRect(60, 60, 72, 72); x.restore();
  x.strokeStyle = 'rgba(70,30,16,.5)'; x.lineWidth = 2; x.beginPath(); x.moveTo(78, 126); x.quadraticCurveTo(96, 131, 114, 126); x.stroke();
  return c;
});
/** One more light. `own`: yours, which starts from your hands. */
function add({ n, at, c, own = false }) {
  const r = dice(n + 1), near = r();
  up.push({ n, at, c, own, x: 0.04 + r() * 0.92, y: 0.07 + r() * 0.56 + (1 - near) * 0.14, size: own ? 62 : 17 + 33 * near * near, lasts: 50e3 + r() * 45e3, sway: r() * 6.28, slow: 0.00009 + r() * 0.00012 });
  if (up.length > MOST) up.splice(up.findIndex((l) => !l.own), 1);
  up.sort((a, b) => a.size - b.size);
}
function paint() {
  const now = Date.now(); pen.clearRect(0, 0, wide, high);
  const scale = Math.min(1, 0.72 + wide / 4000);
  for (const l of up) {
    const age = now - l.at; if (age < 0) continue;
    const t = calm ? 1 : Math.min(1, age / l.lasts), k = 1 - (1 - t) ** 2.2, from = l.own ? 0.5 : l.x + Math.sin(l.sway) * 0.03;
    const swing = calm ? 0 : Math.sin(now * l.slow + l.sway) * 0.012 + Math.sin(now * l.slow * 4.3 + l.sway) * 0.002;
    const x = (from + (l.x - from) * k + swing) * wide, y = ((l.own ? 0.86 : 0.95) + (l.y - (l.own ? 0.86 : 0.95)) * k) * high + (calm ? 0 : Math.sin(now * 0.0004 + l.sway) * 4);
    const size = l.size * (1.5 - 0.5 * k) * scale * 2.1, flick = calm ? 1 : 0.9 + 0.1 * Math.sin(now * 0.005 + l.sway * 9) * Math.sin(now * 0.0023 + l.sway);
    pen.globalAlpha = Math.min(1, age / 1600) * flick * (1 - 0.22 * k);
    pen.drawImage(pictures[l.c] ?? pictures[0], x - size / 2, y - size / 2, size, size);
  }
  painted = now;
}
function size() {
  const r = Math.min(2, devicePixelRatio || 1); wide = innerWidth; high = innerHeight;
  canvas.width = Math.round(wide * r); canvas.height = Math.round(high * r); pen.setTransform(r, 0, 0, r, 0, 0); paint();
}
addEventListener('resize', size); size();
(function turn() { if (up.length && Date.now() - painted > (calm ? 900 : 30)) paint(); requestAnimationFrame(turn); })();

// ---- the night ----------------------------------------------------------------------------------------------------------
let night = null, line = null, count = null, state = '', away = false, mark = 0;
const id = () => (rehearse ? REHEARSAL : night?.id), shared = () => rehearse || state === 'open', gone = () => !rehearse && state === 'open' && !!mine(id());
function countWords() {
  if (away) return 'The sky can’t be reached just now. We’ll keep trying.';
  if (count == null) return '';
  if (!count) return rehearse ? 'The sky is clear. Yours could be the first light.' : state === 'over' ? '' : 'The sky is clear. Yours could be the first light.';
  return `${count.toLocaleString()} ${count === 1 ? 'lantern' : 'lanterns'} ${rehearse ? 'in the last hour' : state === 'over' ? 'went up that night' : count === 1 ? 'is up' : 'are up'}`;
}
function away_(ms) {
  const m = Math.max(1, Math.round(ms / 60e3)), h = Math.round(m / 60), d = Math.round(h / 24);
  return m < 90 ? `in ${m} ${m === 1 ? 'minute' : 'minutes'}` : h < 48 ? `in ${h} hours` : `in ${d} days`;
}
function show() {
  const was = state, now = Date.now(); state = phase(night, now);
  if (was !== state && !rehearse) { if (state === 'open' || state === 'over') look(); if (was === 'open') $('ln-form').hidden = true; if (was && state === 'open') say('The sky is open.'); }
  $('ln-tag').hidden = !rehearse;
  $('ln-when').textContent = rehearse ? 'A sky to practice in with friends. Each lantern fades from it within the hour.'
    : state === 'none' ? 'The next night will be named here.'
      : state === 'over' ? `${day(night.gather)}. The next night will be named here.`
        : now < night.gather ? `We gather ${day(night.gather)}, ${hour(night.gather)} your time, ${away_(night.gather - now)}.`
          : `${now < night.gather + 2 * 3600e3 ? 'We’re gathered now. ' : ''}The sky is open until ${day(night.closes, { month: undefined, day: undefined })}, ${hour(night.closes)} your time.`;
  if (night && !rehearse) $('ln-span').textContent = state === 'over' ? 'The sky opens hours before we gather and stays open until the next day.' : `The sky opens ${day(night.opens)}, ${hour(night.opens)} your time, and closes ${day(night.closes)}, ${hour(night.closes)}.`;
  const busy = !$('ln-form').hidden, light = $('ln-light');
  $('ln-acts').hidden = busy; document.body.classList.toggle('ln-holding', busy); $('ln-count').textContent = countWords();
  light.hidden = !rehearse && (gone() || state === 'over' || state === 'none'); light.textContent = !rehearse && state === 'before' ? 'Try a lantern' : 'Light a lantern';
  $('ln-3d').hidden = !shared(); $('ln-3d').href = `world/index.html?out${rehearse ? '&rehearse' : ''}`;
  $('ln-cal').hidden = rehearse || !night || now >= night.gather; $('ln-try').hidden = rehearse || state === 'open';
}
function look() {
  line?.stop();
  line = watch(id(), {
    onSky: (sky) => {
      away = false; count = sky.count;
      for (const l of sky.fresh) {
        if (up.some((u) => u.n === l.n)) continue;
        // (what went up between two looks is played back a little late, each in its own moment)
        add({ ...l, at: sky.first ? l.at : Math.max(l.at + line.every, Date.now() - 2000), own: mine(id())?.n === l.n });
      }
      if (calm || !painted) paint(); show();
    },
    onTrouble: (on) => { away = on; show(); },
  });
}

// ---- yours ----------------------------------------------------------------------------------------------------------------
$('ln-lights').append(...LIGHTS.map(([hex, name], i) => {
  const box = Object.assign(document.createElement('input'), { type: 'radio', name: 'light', value: String(i), checked: !i }), glow = document.createElement('i'), l = document.createElement('label');
  glow.style.setProperty('--c', hex); l.append(box, glow, name); return l;
}));
$('ln-light').onclick = () => {
  say(); $('ln-form').hidden = false;
  $('ln-fine').textContent = !shared() ? 'This one is only for practice. Nobody else sees it, and nothing is kept.' : rehearse ? 'Everyone in the rehearsal sky sees its light, never your words. The words aren’t kept.' : 'Everyone sees its light, never your words. They stay in this browser, for you.';
  show(); $('ln-lights').querySelector(':checked').focus();
};
const close = () => { $('ln-form').hidden = true; show(); };
$('ln-no').onclick = () => { close(); $('ln-light').focus(); };
$('ln-words').onkeydown = (e) => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) $('ln-form').requestSubmit(); };
$('ln-form').onsubmit = (e) => {
  e.preventDefault();
  if (!shared() || G?.joined()) release();
  else if (G) G.openJoin({ title: 'Before it rises', sub: 'The Garden asks for a name, so each of us has one lantern. The sky never shows it.', submitText: 'Let it go', onDone: release });
  else say(WHY.away);
};
async function release() {
  const c = Number($('ln-lights').querySelector(':checked').value), words = $('ln-words').value.trim(), go = $('ln-go');
  let r = { n: -(++mark), at: Date.now() }, note = 'There it goes. On the night, everyone’s will rise together.';
  if (shared()) {
    go.disabled = true; r = await letGo(id(), c); go.disabled = false;
    if (r.error && r.error !== 'many') { say(WHY[r.error]); if (r.error !== 'away') close(); return; }
    note = r.error ? WHY.many : 'There it goes, up with everyone’s.';
    if (!rehearse) keep(id(), { n: r.n ?? 0, c, at: Date.now(), ...(words ? { words } : {}) });
    if (r.ok) { count = (count ?? 0) + 1; if (up.some((u) => u.n === r.n)) up.splice(up.findIndex((u) => u.n === r.n), 1); } else r = { n: -(++mark) };
  }
  add({ n: r.n, at: Date.now(), c, own: true }); paint();
  $('ln-words').value = ''; close(); list(); say(note);
  $('ln-say').scrollIntoView({ block: 'nearest' });
}
function list() {
  const mineAll = everyMine(); $('ln-yours').hidden = !mineAll.length;
  $('ln-list').replaceChildren(...mineAll.map(([key, l]) => {
    const li = document.createElement('li'), dot = document.createElement('i'), when = document.createElement('small');
    dot.style.setProperty('--c', (LIGHTS[l.c] ?? LIGHTS[0])[0]); when.textContent = day(l.at, { year: 'numeric' }); li.append(dot);
    if (l.words) {
      const q = document.createElement('q'), b = Object.assign(document.createElement('button'), { type: 'button', textContent: 'Forget these words' });
      q.textContent = l.words; b.onclick = () => { const { words, ...rest } = l; void words; keep(key, rest); list(); }; li.append(q, when, b);
    } else li.append(when);
    return li;
  }));
}

// ---- bringing someone -------------------------------------------------------------------------------------------------------
$('ln-share').onclick = async () => {
  const url = new URL(rehearse ? 'lanterns.html?rehearse' : 'lanterns.html', location.href).href, did = G ? await G.shareLink({ url, title: 'The Night of Lanterns', text: 'Come let a lantern go with me in the Garden.' }) : 'no';
  if (did === 'copied') say('The link is copied. Send it to someone you’d like beside you.'); else if (did === 'no') say(`Here is the link: ${url}`);
};
$('ln-cal').onclick = () => {
  const z = (t) => new Date(t).toISOString().replace(/[-:]|\.\d+/g, '');
  const text = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Garden of Many Selves//Lanterns//EN', 'BEGIN:VEVENT', `UID:lanterns-${night.id}@gardenofmanyselves.com`, `DTSTAMP:${z(Date.now())}`, `DTSTART:${z(night.gather)}`, `DTEND:${z(night.gather + 3600e3)}`, 'SUMMARY:The Night of Lanterns', 'URL:https://gardenofmanyselves.com/lanterns.html', 'DESCRIPTION:Light a lantern in the Garden and let it go. https://gardenofmanyselves.com/lanterns.html', 'END:VEVENT', 'END:VCALENDAR', ''].join('\r\n');
  const url = URL.createObjectURL(new Blob([text], { type: 'text/calendar' })); Object.assign(document.createElement('a'), { href: url, download: 'night-of-lanterns.ics' }).click(); setTimeout(() => URL.revokeObjectURL(url), 5000);
};

try { night = await theNight(); } catch { /* (the words below still stand) */ }
list(); show(); if (rehearse) look();
setInterval(show, 10e3);
