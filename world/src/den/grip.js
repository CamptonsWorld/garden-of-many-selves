// The handles on a chosen thing: a ring on the ground to turn it by, a corner to size it by, an arrow to raise it by, and a
// few words' worth of buttons over it. They are ordinary buttons laid over the picture, so they are as easy to find with a
// thumb as with a mouse, and each works with a tap as well as a drag.
import { h } from '../places/visit.js';
import { clamp, V } from './build.js';

const I = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
export function createGrip(D) {
  const knob = (name, label, d, tap, drag) => {
    const b = h(`button.den-knob.${name}`, { type: 'button', 'aria-label': label, title: label, html: I(d) }); let from = null;
    b.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); b.setPointerCapture(e.pointerId); from = { x: e.clientX, y: e.clientY, far: 0, s: drag.begin(e.clientX, e.clientY) }; document.body.classList.add('gripping'); });
    b.addEventListener('pointermove', (e) => { if (!from) return; from.far = Math.max(from.far, Math.hypot(e.clientX - from.x, e.clientY - from.y)); if (from.far > 4) drag.go(from.s, e.clientX, e.clientY, e); });
    const up = (e) => { if (!from) return; const f = from; from = null; document.body.classList.remove('gripping'); if (e.type === 'pointerup' && f.far <= 4) tap(); else D.act.settle(); };
    b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up); b.addEventListener('click', (e) => { if (e.detail === 0) tap(); });
    return b;
  };
  const centre = () => screen(V(D.chosen.q.x, D.chosen.q.y, D.chosen.q.z)), ang = (x, y) => { const c = centre(); return Math.atan2(y - c.y, x - c.x); };
  const flat = (x, y) => { const q = D.chosen.q, m = D.meet(x, y, q.y); return m ? Math.atan2(m.x - q.x, m.z - q.z) : null; };
  const turn = knob('turn', 'Turn it', '<path d="M19.5 12a7.5 7.5 0 1 1-2.6-5.7"/><path d="M17.4 2.6l-.2 4.1-4.1-.2"/>', () => D.act.turn(Math.PI / 4), {
    begin: (x, y) => ({ last: D.chosen.p.wall ? ang(x, y) : flat(x, y), sum: 0, done: 0 }),
    go: (s, x, y, e) => { const wall = D.chosen.p.wall, a = wall ? ang(x, y) : flat(x, y); if (a === null || s.last === null) { s.last = a; return; } s.sum += Math.atan2(Math.sin(a - s.last), Math.cos(a - s.last)); s.last = a; const step = D.lines && !e.altKey ? Math.PI / 12 : 0.001, want = Math.round(s.sum / step) * step; if (want !== s.done) { wall ? D.act.lean('v', s.done - want, true) : D.act.turn(want - s.done, true); s.done = want; } },
  });
  const size = knob('size', 'Make it bigger or smaller', '<path d="M5 19L19 5"/><path d="M12.5 5H19v6.5M5 12.5V19h6.5"/>', () => D.act.size(1.12), {
    begin: (x, y) => { const c = centre(); return { d: Math.max(14, Math.hypot(x - c.x, y - c.y)), s: D.chosen.q.s }; },
    go: (s, x, y) => { const c = centre(), want = s.s * Math.hypot(x - c.x, y - c.y) / s.d; D.act.size(want / D.chosen.q.s, true); },
  });
  const rise = knob('rise', 'Raise or lower it', '<path d="M12 3.5v17"/><path d="M7.5 8L12 3.5 16.5 8M7.5 16l4.5 4.5L16.5 16"/>', () => D.act.lift(0.1), {
    begin: (x, y) => ({ y, done: 0, k: D.view.dist * 0.75 / innerHeight }), go: (s, x, y) => { const want = Math.round((s.y - y) * s.k * 40) / 40; if (want !== s.done) { D.act.lift(want - s.done, true); s.done = want; } },
  });
  const tool = (label, d, run) => h('button', { type: 'button', 'aria-label': label, title: label, html: I(d), onclick: run, onpointerdown: (e) => e.stopPropagation() });
  const copyB = tool('Copy it', '<rect x="8" y="8" width="12" height="12" rx="2.5"/><path d="M16 8V6.5A2.5 2.5 0 0 0 13.5 4h-7A2.5 2.5 0 0 0 4 6.5v7A2.5 2.5 0 0 0 6.5 16H8"/>', () => D.act.copy());
  const paintB = tool('Change its look', '<path d="M12 3.5a8.5 8.5 0 1 0 0 17c1.6 0 2-1.2 1.4-2.3-.7-1.3.1-2.7 1.7-2.7h2.1a3.3 3.3 0 0 0 3.3-3.4C20.400 7.300 16.700 3.500 12 3.500z"/><path d="M7.700 11.500h.01M10 7.700h.01M14.300 7.700h.01"/>', () => D.panel.look());
  const awayB = tool('Put it away', '<path d="M4 9h16l-1.500 10h-13zM8 9l2-5M16 9l-2-5"/>', () => D.act.away());
  const doneB = tool('Done with it', '<path d="M5 12.500l4.500 4.500L19 7"/>', () => D.choose(null));
  const bar = h('div.den-bar', { role: 'group', 'aria-label': 'This thing' }, copyB, paintB, awayB, doneB), box = h('div.den-grip', { hidden: true }, bar, turn, size, rise);
  document.body.append(box);
  const p = V();
  function screen(v) { p.copy(v).project(D.camera); return { x: ((p.x + 1) / 2) * innerWidth, y: ((1 - p.y) / 2) * innerHeight, on: p.z < 1 }; }
  const put = (el, s, room) => { const x = clamp(s.x, room.l + 30, room.r - 30), y = clamp(s.y, room.t + 30, room.b - 30); el.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-50%)`; return { x, y }; };
  return {
    get busy() { return document.body.classList.contains('gripping'); },
    update() {
      const t = D.chosen, on = !!t && D.mode === 'decorate' && !D.holding && !D.drawing;
      if (box.hidden === on) box.hidden = !on;
      if (!on) return;
      const { q } = t, b = t.box, room = D.room(), yaw = D.view.yaw, w = Math.max(b.max.x - b.min.x, b.max.z - b.min.z), R = clamp(w * q.s * 0.56 + 0.22, 0.4, 3.2), high = q.y + b.max.y * q.s;
      const c = screen(V(q.x, q.y, q.z)), cx = { ...c }, side = (a) => { const s = screen(V(q.x + Math.sin(yaw + a) * R, q.y, q.z + Math.cos(yaw + a) * R)), d = Math.hypot(s.x - c.x, s.y - c.y) || 1, least = 58; if (d < least) { s.x = c.x + ((s.x - c.x) / d) * least; s.y = c.y + ((s.y - c.y) / d) * least; } return s; };
      const top = screen(V(q.x, Math.min(high, q.y + 4), q.z)), up = { x: top.x, y: Math.min(top.y - 40, c.y - 84) };
      if (t.home) { up.y = Math.max(up.y, room.t + 90); }
      const wall = t.p.wall; const S = wall ? [{ x: c.x + Math.max(52, 60), y: c.y + 34 }, { x: c.x - 60, y: c.y + 34 }] : [side(0.95), side(-0.95)];
      const at = put(bar, up, { ...room, l: room.l + 74, r: room.r - 122 });
      put(rise, { x: at.x + 122, y: at.y }, room); put(turn, S[0], room); put(size, S[1], room);
      copyB.hidden = !!(t.marks || t.home || t.trying); paintB.hidden = !!(t.marks || t.fam); awayB.hidden = !!t.home; rise.hidden = !!t.home; size.hidden = !!t.home;
    },
    screen,
  };
}
