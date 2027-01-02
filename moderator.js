// A moderator's last step: ties the Garden profile in this browser to their place on the team. The one-time code comes from the
// team's board (desk/), after the # so it is never sent to the host of these pages, and leaves the address bar at once.
import { base } from './ui/friends.js';
const G = window.GardenProfile, $ = (id) => document.getElementById(id), BOARD = window.GARDEN_DESK + '/#/garden';
const code = location.hash.match(/^#code=([\w-]{20,80})$/)?.[1] || '';
if (code) history.replaceState(null, '', location.pathname);
function say(title, lead, ...acts) {
  $('md-title').textContent = title; $('md-lead').textContent = lead;
  $('md-acts').replaceChildren(...acts.map(([text, go], i) => { const b = Object.assign(document.createElement(typeof go === 'string' ? 'a' : 'button'), { className: 'button' + (i ? '' : ' primary'), textContent: text }); if (typeof go === 'string') b.href = go; else { b.type = 'button'; b.onclick = go; } return b; }));
}
const nameOf = () => { const c = G.publicCard?.() || {}; return c.name || c.id || 'your profile'; };
function ask() {
  if (!code) return say('This link isn’t complete', 'Open the team’s board and choose “Tie my Garden profile” to get a new one.', ['Open the board', BOARD]);
  if (!G.profile()) return say('Look after the Garden', 'Join first with a name, or open your saved Garden file. That’s who people will see as a moderator.', ['Join the Garden', () => G.openJoin({ onDone: ask })]);
  say('Look after the Garden', `You’re here as ${nameOf()}. Tie this profile to your place on the team, and you can take messages down and ask someone to rest, right in Garden Chat and the forum. People will see “Moderator” beside your name there.`, ['Yes, this is me', tie], ['Change my name first', () => G.openJoin({ onDone: ask })]);
}
async function tie() {
  for (const b of $('md-acts').children) b.disabled = true;
  try {
    const path = '/care/join', t = Date.now(), data = JSON.stringify({ code, name: nameOf() }), { pub, sig } = await G.sign(`garden-door/v1|${path}|${t}|${data}`);
    const r = await fetch(base() + path, { method: 'POST', headers: { 'content-type': 'text/plain' }, body: JSON.stringify({ pub, t, sig, data }) });
    if (r.status === 403) return say('This link has been used', 'Each link works once and lasts a day. Open the team’s board to get a new one.', ['Open the board', BOARD]);
    if (r.status === 401) return say('Your device’s clock may be wrong', 'Check its date and time, then try again.', ['Try again', tie]);
    if (!r.ok) throw 0;
    say('You’re a moderator', 'In Garden Chat, open a message’s menu to take it down or ask its writer to rest. In the forum, use the menu on any post. Everything reported is on the board.', ['Open Garden Chat', 'chat.html'], ['Open the forum', 'forum.html'], ['Open the board', BOARD]);
    $('md-title').focus({ preventScroll: true });
  } catch { say('We couldn’t reach the Garden', 'Nothing has changed. Please try again in a moment.', ['Try again', tie]); }
}
ask();
