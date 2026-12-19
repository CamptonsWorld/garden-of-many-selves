// Your friend link on your page (profile.html): gardenofmanyselves.com/u/<name>, made from your name the first time you
// ask for it, and kept up to date when you change your profile. See ui/friends.js.
import * as F from './ui/friends.js';

const G = window.GardenProfile, row = document.getElementById('pf-link');
const node = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids.filter(Boolean)); return e; };
function paint() {
  const p = G?.profile();
  row.hidden = !p || !F.base();
  if (row.hidden) return;
  if (!p.handle) {
    row.replaceChildren(node('span', { textContent: 'Your friend link: ' }), node('button', { type: 'button', className: 'pf-link-btn', textContent: 'Make my friend link', onclick: make }));
    return;
  }
  const url = F.linkFor(p.handle);
  row.replaceChildren(node('span', { textContent: 'Your friend link: ' }), node('a', { href: F.pageFor(p.handle), textContent: url.replace(/^https?:\/\//, '') }),
    node('button', { type: 'button', className: 'pf-link-btn', textContent: 'Copy', onclick: async (e) => { try { await navigator.clipboard.writeText(url); e.target.textContent = 'Copied'; } catch { prompt('Your friend link:', url); } } }));
}
async function make(e) {
  e.target.disabled = true;
  try { await F.myHandle(); } catch (err) { e.target.textContent = err.message || 'Try again in a moment'; e.target.disabled = false; return; }
  paint();
}
// the friends kept in this browser, as faces: each one opens your private chat with them
const circle = document.getElementById('pf-circle');
function friends() {
  if (!circle || !G?.profile()) return;
  const list = F.all().filter((f) => f.state === 'friend');
  circle.replaceChildren(...(list.length
    ? list.slice(0, 14).map((f) => node('li', {}, node('a', { href: 'chat.html?friend=' + encodeURIComponent(f.pub) },
      G.avatar({ card: f.card || {}, pub: f.pub, photo: f.pic || '', size: 54 }), node('b', { textContent: f.card?.name || f.handle || 'A friend' }))))
    : [node('li', { className: 'none', textContent: F.base() ? 'Nobody yet. Share your friend link, and the people who add you gather here.' : 'Nobody yet. The people you add in Garden Chat gather here.' })]));
}
addEventListener('garden-friends', friends);
friends();
addEventListener('garden-profile', (e) => { if (e.detail?.what === 'profile' || e.detail?.what === 'opened') { if (G.profile()?.handle) F.publish(); paint(); friends(); } });
addEventListener('storage', (e) => { if (!e.key || e.key === 'garden-profile-v1') paint(); if (!e.key || e.key === 'garden-friends-v1') friends(); });
paint();
