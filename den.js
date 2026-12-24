// The painted den page: the visitor's own den as it last looked, what they have made that lives in it, their coins, and a
// few dens to look round. It only reads what the browser already holds; the den itself is world/den.html.
import { madeThings } from './world/src/den/kept.js';

const $ = (id) => document.getElementById(id), coins = window.GardenCoins;
const el = (tag, props = {}, ...kids) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(props)) { if (k === 'html') e.innerHTML = v; else if (v != null) e.setAttribute(k, v); } e.append(...kids.filter((k) => k != null)); return e; };
const get = (k) => { try { return localStorage.getItem(k); } catch { return null; } };

// ---- the picture: how their own den looked when they last left it -----------------------------------------------------------
let den = null; try { den = JSON.parse(get('garden-den-v1')); } catch { /* a den that can't be read is left alone */ }
const mine = get('garden-den-picture-v1') ?? '';
if (den && /^data:image\/(webp|jpeg|png);base64,[\w+/=]+$/.test(mine)) {
  document.querySelector('.dn-view source')?.remove();
  Object.assign($('dn-picture'), { src: mine, alt: 'Your den, as you left it' });
}
if (den) {
  const name = typeof den.name === 'string' ? den.name.trim() : '';
  if (name) $('dn-title').textContent = name;
  $('dn-lead').textContent = name ? 'Your den, as you left it.' : 'Here it is, as you left it.';
}
let gl = false; try { gl = !!document.createElement('canvas').getContext('webgl2'); } catch { /* none */ }
if (!gl) { const s = $('dn-soft'); s.hidden = false; s.textContent = 'This browser can’t open the den in 3D, so here it is as a picture. What you make still gathers below.'; }

// ---- what lives there: a small drawing of each -------------------------------------------------------------------------------
const art = (d) => `<svg viewBox="0 0 64 64" aria-hidden="true">${d}</svg>`, dot = (x, y, r, c) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`;
const petals = (x, y, r, c, m = '#ffe08a') => Array.from({ length: 6 }, (_, i) => dot((x + Math.cos(i * 1.047) * r).toFixed(1), (y + Math.sin(i * 1.047) * r).toFixed(1), (r * 0.62).toFixed(1), c)).join('') + dot(x, y, (r * 0.55).toFixed(1), m);
const star = (x, y, r, c) => `<path fill="${c}" d="M${Array.from({ length: 10 }, (_, i) => { const a = -Math.PI / 2 + i * Math.PI / 5, k = i % 2 ? r * 0.45 : r; return `${(x + Math.cos(a) * k).toFixed(1)} ${(y + Math.sin(a) * k).toFixed(1)}`; }).join('L')}z"/>`;
const ART = {
  flowers: art(`<ellipse cx="32" cy="53" rx="26" ry="7" fill="#5b4030"/><path d="M18 52V34M32 52V24M46 52V36" stroke="#7d9b4c" stroke-width="3" stroke-linecap="round"/>${petals(18, 30, 6, '#d9b3ee')}${petals(32, 20, 7, '#ffd2dc')}${petals(46, 32, 6, '#a9cdf2')}`),
  moments: art(`<ellipse cx="32" cy="40" rx="28" ry="15" fill="#4f7f8c"/><ellipse cx="32" cy="38" rx="25" ry="12" fill="#86bccb"/>${dot(20, 37, 4, '#ffeab0')}${dot(33, 43, 4.5, '#ffd6e2')}${dot(43, 35, 4, '#d7f0ff')}<path d="M9 47q-3-14 2-24M53 46q4-12 0-22" stroke="#7d9b4c" stroke-width="3" fill="none" stroke-linecap="round"/>`),
  dreams: art(`<path d="M29 58q3-14 0-24h7q-3 12 2 24z" fill="#a899bd"/>${dot(32, 22, 16, '#7a6bab')}${dot(18, 28, 10, '#8a7cbd')}${dot(47, 28, 10, '#6c5e9e')}${star(22, 26, 5, '#fff3c0')}${star(41, 20, 6, '#ffffff')}${star(46, 36, 4.5, '#fff3c0')}`),
  days: art(`<ellipse cx="20" cy="46" rx="14" ry="8" fill="#d8b98e"/>${dot(20, 45, 4, '#f0a24a')}<ellipse cx="45" cy="34" rx="14" ry="8" fill="#8f8cab"/><path d="M49 34a5 4 0 1 1-6-4 4 3.5 0 0 0 6 4z" fill="#eceaff"/><ellipse cx="22" cy="22" rx="11" ry="6" fill="#d8b98e"/>${dot(22, 21, 3, '#f0a24a')}`),
  plots: art(`<path d="M10 46h44l-5 12H15z" fill="#a2714a"/><ellipse cx="32" cy="46" rx="22" ry="5" fill="#5b4030"/><path d="M32 46V24" stroke="#7d9b4c" stroke-width="3.5" stroke-linecap="round"/><path d="M32 34q-14 1-15-12 14 0 15 12zM32 28q2-13 15-13 0 13-15 13z" fill="#93b85a"/>`),
  quests: art(`<path d="M12 58V14M52 58V14" stroke="#7a5638" stroke-width="4" stroke-linecap="round"/><path d="M8 14l24-8 24 8v5H8z" fill="#a2543f"/><rect x="13" y="20" width="38" height="25" rx="2" fill="#b98a5c"/><rect x="17" y="24" width="13" height="15" rx="1" fill="#fbf1d8"/><rect x="34" y="25" width="13" height="15" rx="1" fill="#dfeadd"/>${star(24, 34, 4, '#e8b84e')}`),
  stars: art(`<path d="M27 58h10l-2-18h-6z" fill="#b9b2c4"/><path d="M14 34h36q-3 9-18 9T14 34z" fill="#cfc8da"/><ellipse cx="32" cy="34" rx="18" ry="4" fill="#2f4078"/>${star(20, 18, 6, '#ffe9a6')}${star(36, 11, 7, '#dfe8ff')}${star(46, 23, 5, '#ffe9a6')}`),
  places: art(`<path d="M32 60V8" stroke="#7a5638" stroke-width="4.5" stroke-linecap="round"/>${dot(32, 7, 4, '#e8b84e')}<path d="M26 13h22l6 5-6 5H26zM38 27H16l-6 5 6 5h22zM27 41h18l6 4.5-6 4.5H27z" fill="#c39a6b"/>`),
  friends: art(`<path d="M8 58V14M56 58V14" stroke="#7a5638" stroke-width="4" stroke-linecap="round"/><path d="M8 17q24 14 48 0" stroke="#4a4038" stroke-width="2" fill="none"/>${dot(20, 28, 7, '#ffd48a')}${dot(33, 31, 7, '#ffb8a0')}${dot(46, 28, 7, '#ffe9b0')}`),
};
function draw() {
  $('dn-made').replaceChildren(...madeThings().map((m) => el('li', {}, el('a', { href: m.count ? 'world/den.html' : m.more[1].replace(/^\.\.\//, ''), class: m.count ? null : 'none' }, el('span', { html: ART[m.id] ?? '' }), el('span', {}, el('b', {}, m.name), el('span', {}, m.line), m.count ? null : el('u', {}, m.more[0]))))));
  if (!coins) { $('coins').hidden = true; return; }
  $('dn-sum').innerHTML = `${coins.COIN}<span>${coins.balance()}</span>`;
  $('dn-ways').replaceChildren(...coins.ways({ base: '' }).map((w) => { const words = el('span', {}, el('b', {}, w.name), el('small', {}, w.line)), n = el('i', { html: w.done ? 'Done today' : `${coins.COIN}${w.coins}` }); return el('li', {}, w.id === 'find' ? el('div', {}, words, n) : el('a', { href: w.href }, words, n)); }));
}
draw(); coins?.on(draw);
addEventListener('storage', draw); addEventListener('pageshow', (e) => { if (e.persisted) location.reload(); });

// ---- a few dens to look round --------------------------------------------------------------------------------------------------
fetch('world/places/den/shows.json').then((r) => r.json()).then((list) => {
  $('dn-visit').replaceChildren(...list.map((s) => el('li', {}, el('a', { href: `world/den.html#see=${s.see}` }, el('img', { src: `art/den/${s.id}.webp`, alt: '', loading: 'lazy', width: '1600', height: '1000' }), el('span', {}, el('b', {}, s.name), s.line)))));
}).catch(() => { $('dn-visit').closest('section').hidden = true; });
