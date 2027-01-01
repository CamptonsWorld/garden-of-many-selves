// Breath Tide, and Two Tides when someone sits with you. Hold to breathe in, let go to breathe out: the lake rides on it.
// Nothing is counted for the person, rated or kept. Each breath let go lifts a little more of the bridge, at any pace,
// alone or together, and the bridge never sinks again while you are here.
import { clamp } from '../places/kit.js';
import { BEAT, BEATS } from './ground.js';

const IN = 1 / 4.2, OUT = 1 / 5.4;    // how fast the lake fills and empties while someone holds or lets go: slow, but never a test
/** One person's breath as the lake hears it: full 0 to 1, and a call each time one is let go. */
function breath(onLetGo) { let top = 0, falling = false; return (full) => { if (full > top + 0.02) { top = full; falling = false; } else if (!falling && top > 0.3 && full < top - 0.12) { falling = true; onLetGo(); } if (falling && full < 0.25) { top = full; falling = false; } }; }

export function createTide({ water, bridge, sounds }) {
  const { U } = water, each = Math.max(1, Math.ceil(bridge.rows / 7));
  let full = 0, held = false, auto = false, clock = 0, since = 0, theirs = 0, near = 0, drawn = [];
  const grow = () => { if (!bridge.whole) { bridge.want += each; if (bridge.whole) setTimeout(() => sounds.bell(440, 0.6), 900); else sounds.bell(587.3, 0.14); } };
  const mine = breath(grow), friend = breath(grow);
  return {
    get full() { return full; }, get theirs() { return theirs; }, get near() { return near; }, get auto() { return auto; }, set auto(v) { auto = v; clock = 0; },
    hold(on) { held = on; if (on) auto = false; },
    get held() { return auto ? clock % 10 < 4.2 : held; },
    /** seated: am I at the water?  other: a friend's breath there, or null */
    update(dt, seated, other) {
      clock += dt;
      const inward = seated && this.held;
      full = clamp(full + (inward ? IN * (1.25 - full * 0.5) : -OUT * (0.55 + full * 0.9)) * dt);
      if (!seated) { held = false; auto = false; }
      theirs += ((other ?? 0) - theirs) * Math.min(1, dt * 8);
      if (seated) mine(full); if (other !== null) friend(theirs);
      // (how alike the two are, over the last few breaths: it only tints the water)
      near += ((seated && other !== null ? clamp(1.15 - Math.abs(full - theirs) * 2.2) : 0) - near) * Math.min(1, dt * 0.35);
      since += dt;
      const a = U.uMine.value, b = U.uTheirs.value;
      while (since >= BEAT) { since -= BEAT; for (let i = BEATS - 1; i > 0; i--) { a[i] = a[i - 1]; b[i] = b[i - 1]; } drawn.push([full, other === null ? null : theirs]); if (drawn.length > 90) drawn.shift(); }
      a[0] = full; b[0] = theirs; U.uBeat.value = since / BEAT; U.uBlend.value = near;
      U.uTide.value += ((seated ? (full + theirs) * 0.1 : 0) - U.uTide.value) * Math.min(1, dt * 1.5);
    },
    /** The last twenty seconds as two lines on a small canvas. */
    draw(g, w, h) {
      g.clearRect(0, 0, w, h); g.lineWidth = 3; g.lineCap = g.lineJoin = 'round';
      for (const [k, colour] of [[1, '#7fe9ff'], [0, '#ffc961']]) { g.strokeStyle = colour; g.beginPath(); let on = false; drawn.forEach((d, i) => { if (d[k] === null) { on = false; return; } const x = ((i + 90 - drawn.length + (1 - since / BEAT)) / 90) * (w - 10) + 2, y = h - 6 - d[k] * (h - 14); on ? g.lineTo(x, y) : g.moveTo(x, y); on = true; }); g.stroke(); }
    },
    clear() { drawn = []; },
  };
}
