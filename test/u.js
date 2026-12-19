// Someone's page in the Garden (u.html?h=<name>, and gardenofmanyselves.com/u/<name> through 404.html): their picture,
// name, colour and the line about them, with Add friend, Say yes or Message. On your own page: copy your link, change its
// name or take it down. Everything from the directory is set as text. Friends and private chats: ui/friends.js.
import * as F from './ui/friends.js';

const G = window.GardenProfile, $ = (id) => document.getElementById(id);
const node = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids.flat().filter((k) => k != null && k !== false)); return e; };
const button = (text, onclick, primary) => node('button', { type: 'button', className: 'button' + (primary ? ' primary' : ''), textContent: text, onclick });
const link = (text, href, primary) => node('a', { className: 'button' + (primary ? ' primary' : ''), textContent: text, href });
const say = (t) => { $('uf-status').textContent = t || ''; };
const nameOf = (card) => card?.name || card?.id || 'Someone';
const short = (handle) => F.linkFor(handle).replace(/^https?:\/\//, '');

const asked = F.slug(new URLSearchParams(location.search).get('h') || '');
let who = null; // what the directory has at this name: { handle, pub, card, pic, since }
let asking = null; // (their request at your door, when they asked first)

// (the address people share: /u/<name>, on the real site)
if (F.HANDLE.test(asked) && !/^(localhost|127\.0\.0\.1)$/.test(location.hostname)) history.replaceState(null, '', `/u/${asked}${location.hash}`);

function plaque({ card = {}, pub = '', photo = '', eyebrow, title, about = '', where = '' }) {
  $('uf-face').replaceChildren(G.avatar({ card, pub, photo, size: 150 }));
  $('uf-eyebrow').textContent = eyebrow;
  $('uf-name').textContent = title;
  $('uf-name').style.color = /^#[0-9a-f]{6}$/i.test(card.color || '') ? card.color : '';
  $('uf-about').textContent = about; $('uf-about').hidden = !about;
  $('uf-where').replaceChildren(...[].concat(where));
  document.title = `${title} · Garden of Many Selves`;
}
const actions = (...kids) => $('uf-actions').replaceChildren(...kids.flat().filter(Boolean));
function more(...kids) { const box = $('uf-more'); box.replaceChildren(...kids.flat().filter(Boolean)); box.hidden = !box.childElementCount; }

async function load() {
  if (!G) { plaque({ eyebrow: 'Garden of Many Selves', title: 'This page couldn’t load' }); say('Try reloading the page.'); return; }
  if (!F.base()) { plaque({ eyebrow: 'Garden of Many Selves', title: 'Friend links open soon' }); actions(link('Back to map', 'map.html', true)); return; }
  if (!F.HANDLE.test(asked)) { missing(); return; }
  try { who = await F.lookup(asked); }
  catch { plaque({ eyebrow: 'Garden of Many Selves', title: 'The Garden couldn’t answer just now' }); actions(button('Try again', load, true)); return; }
  if (!who) { missing(); return; }
  const me = G.profile();
  if (me && me.pub !== who.pub && !F.get(who.pub)) asking = (await F.check().catch(() => ({ requests: [] }))).requests.find((k) => k.from === who.pub) || null;
  paint();
}

// ---- nobody has this name (yet) ------------------------------------------------------------------------------------------
function missing() {
  $('uf-card').classList.add('missing');
  plaque({ eyebrow: 'A friend link', title: 'Nobody has this link yet', about: 'Check the spelling, or ask your friend to send their link again.', where: F.HANDLE.test(asked) ? node('span', { className: 'uf-link', textContent: short(asked) }) : '' });
  const me = G.profile();
  actions(link('Garden Chat', 'chat.html', true), link('Back to map', 'map.html'),
    me && !me.handle && F.HANDLE.test(asked) ? button('Make this my link', () => claimAs(asked)) : null);
  more();
}

// ---- someone's page ------------------------------------------------------------------------------------------------------
function paint() {
  $('uf-card').classList.remove('missing');
  const me = G.profile(), card = who.card || {}, mine = me && me.pub === who.pub;
  const where = [node('span', { className: 'uf-link', textContent: short(who.handle) }), card.pronouns ? node('span', { className: 'uf-pr', textContent: card.pronouns }) : null].filter(Boolean);
  if (mine) return paintMine(where);
  plaque({ card, pub: who.pub, photo: who.pic, eyebrow: 'A friend in the Garden', title: nameOf(card), about: card.about || '', where });
  more(); say('');
  if (!me) {
    actions(button(`Join the Garden to add ${nameOf(card)}`, () => {
      more(node('h2', { textContent: 'Join the Garden' }),
        node('p', { textContent: 'A picture, a name and a colour, and you’re in. No email and no password.' }),
        G.joinForm({ submitText: `Join and add ${nameOf(card)}`, onDone: () => { more(); add(); } }));
      $('uf-more').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }, true), link('What is the Garden?', 'index.html'));
    return;
  }
  if (me.blocked.includes(who.pub)) { actions(link('Your page', 'profile.html')); say(`You’ve blocked ${nameOf(card)}. You can unblock them on your page.`); return; }
  const f = F.get(who.pub);
  if (f?.state === 'friend') { actions(link(`Message ${nameOf(card)}`, `chat.html?friend=${who.handle}`, true)); say('You’re friends.'); return; }
  if (f?.state === 'asked') { actions(link('Garden Chat', 'chat.html')); say(`You asked to be friends. When ${nameOf(card)} says yes, you’ll find each other in Garden Chat.`); return; }
  actions(button(asking ? `Say yes to ${nameOf(card)}` : `Add ${nameOf(card)} as a friend`, add, true), link('Garden Chat', 'chat.html'));
  if (asking) say(`${nameOf(card)} asked to be your friend.`);
}
async function add() {
  say('');
  try {
    if (!asking) asking = (await F.check()).requests.find((k) => k.from === who.pub) || null;
    if (asking) await F.accept(asking);
    else await F.ask(who.pub, { handle: who.handle, card: who.card, ...(who.pic ? { pic: who.pic } : {}) });
    asking = null;
    paint();
    if (F.isFriend(who.pub)) say(`You and ${nameOf(who.card)} are friends now.`);
  } catch (e) { say(e.message || 'That didn’t go through. Try again in a moment.'); }
}

// ---- your own page ---------------------------------------------------------------------------------------------------------
function paintMine(where) {
  const p = G.profile(), card = G.publicCard();
  plaque({ card, pub: p.pub, photo: G.photo(), eyebrow: 'Your friend link', title: nameOf(card), about: card.about || '', where });
  actions(button('Copy my link', copy, true), link('Garden Chat', 'chat.html'), link('Edit my profile', 'profile.html'));
  const input = node('input', { type: 'text', value: who.handle, maxLength: 24, autocomplete: 'off', spellcheck: false, ariaLabel: 'Your link name' });
  const drop = button('Take my link down', async () => {
    if (drop.dataset.sure !== '1') { drop.dataset.sure = '1'; drop.textContent = 'Take it down? Tap again'; return; }
    try { await F.unpublish(); location.replace('profile.html'); } catch (e) { say(e.message); }
  });
  more(node('h2', { textContent: 'Your link' }),
    node('p', { textContent: 'Anyone with this link sees your picture, name, colour and the line about you, and can ask to be your friend. Nothing else of yours leaves this browser.' }),
    node('form', { className: 'uf-name-form', onsubmit: (e) => { e.preventDefault(); claimAs(input.value); } },
      node('label', {}, node('span', { textContent: short('') }), input),
      node('button', { type: 'submit', className: 'button', textContent: 'Change the name' })),
    node('div', { className: 'pf-row' }, drop));
}
async function copy() {
  const url = F.linkFor(who.handle);
  try { await navigator.clipboard.writeText(url); say('Copied. Send it to a friend.'); } catch { prompt('Your friend link:', url); }
}
async function claimAs(name) {
  say('');
  try {
    const handle = await F.claim(name);
    location.replace(`${F.pageFor(handle)}`);
  } catch (e) { say(e.why === 'taken' ? 'Someone already has that name. Try another.' : e.message || 'That didn’t go through.'); }
}

addEventListener('garden-friends', () => { if (who) paint(); });
addEventListener('garden-profile', (e) => { if (e.detail?.what === 'profile' && who) paint(); });
load();
