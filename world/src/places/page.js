// The small pieces every 3D page is made of: an element, a button, a row, the way the camera is carried from one view to
// the next, and the hint and thumb ring for walking. The places use them through visit.js; the island (island/) by itself.
import { clamp, ease, lerp } from './kit.js';

export const phone = matchMedia('(pointer: coarse)').matches || Math.min(innerWidth, innerHeight) < 600;

/** Makes an element: h('p.note', { id: 'x', onclick }, 'text', child) */
export function h(tag, props, ...kids) {
  const [name, ...classes] = tag.split('.');
  const el = document.createElement(name || 'div');
  if (classes.length) el.className = classes.join(' ');
  if (props && (typeof props !== 'object' || props.nodeType || Array.isArray(props))) { kids.unshift(props); props = null; }
  for (const [k, v] of Object.entries(props ?? {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k.startsWith('on')) el[k] = v;
    else if (k === 'html') el.innerHTML = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  el.append(...kids.flat().filter((x) => x !== null && x !== undefined && x !== false));
  return el;
}
/** Puts the focus on something without a ring round it; the ring comes back with the first key somebody presses. */
export function quietFocus(el) {
  el.classList.add('arrived');
  el.focus({ preventScroll: true });
  addEventListener('keydown', () => el.classList.remove('arrived'), { once: true });
}
export const button = (label, onclick, kind = '') => h(`button.gbtn${kind ? `.${kind}` : ''}`, { type: 'button', onclick }, label);
export const link = (label, href, kind = 'quiet') => h(`a.gbtn.${kind}`, { href, ...(/^https?:/.test(href) ? { target: '_blank', rel: 'noopener' } : {}) }, label);
export const row = (...kids) => h('div.reader-row', ...kids);
/** Buttons where one is chosen at a time. */
export function choices(label, items, onpick, chosen) {
  const g = h('div.choices', { role: 'group', 'aria-label': label });
  for (const [value, text] of items) {
    const b = button(text, () => { for (const x of g.children) x.setAttribute('aria-pressed', String(x === b)); onpick(value); }, 'quiet');
    b.setAttribute('aria-pressed', String(value === chosen));
    g.append(b);
  }
  return g;
}

/** Eases the camera over from where it is now to wherever it is put each frame. Call it after placing; true when it is there. */
export function carryOver(camera, seconds = 1.3) {
  const at = camera.position.clone(), turn = camera.quaternion.clone(), fov = camera.fov;
  let t = 0;
  return (dt) => {
    const k = ease(clamp((t += dt / seconds)));
    camera.position.lerpVectors(at, camera.position, k);
    camera.quaternion.slerpQuaternions(turn, camera.quaternion, k);
    camera.fov = lerp(fov, camera.fov, k);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    return k >= 1;
  };
}
/** The hint and the thumb's ring for walking; the wheel brings the eye nearer. (The keys are the page's own.) */
export function walkControls({ canvas, phone, walk, on }) {
  const how = h('p.how', phone ? 'Slide your thumb to walk, drag to look round, or tap where you want to go. The buttons open things, jump, fly and sit.' : 'W A S D or arrow keys to walk, Shift to hurry, drag to look round, or click where you want to go. E opens what you are beside. G to fly: Space rises, C sinks.');
  const knob = h('i'), ring = h('div.stick', { 'aria-hidden': 'true' }, knob);
  let hold = null;
  const slide = (e) => {
    const b = ring.getBoundingClientRect(), half = b.width / 2;
    let x = (e.clientX - b.left - half) / (half * 0.72), y = (e.clientY - b.top - half) / (half * 0.72);
    const l = Math.hypot(x, y);
    if (l > 1) { x /= l; y /= l; }
    walk().stick.x = x;
    walk().stick.y = -y;
    knob.style.transform = `translate(${x * half * 0.6}px,${y * half * 0.6}px)`;
  };
  const rest = () => { hold = null; if (walk()) walk().stick.x = walk().stick.y = 0; knob.style.transform = ''; };
  ring.addEventListener('pointerdown', (e) => { if (!walk()) return; hold = e.pointerId; ring.setPointerCapture(hold); slide(e); });
  ring.addEventListener('pointermove', (e) => { if (hold === e.pointerId) slide(e); });
  for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) ring.addEventListener(n, rest);
  addEventListener('blur', () => walk()?.still());
  addEventListener('keyup', (e) => walk()?.key(e.code, false));
  canvas.addEventListener('wheel', (e) => { if (on()) { e.preventDefault(); walk().zoom(Math.sign(e.deltaY)); } }, { passive: false });
  return { how, ring, rest };
}
