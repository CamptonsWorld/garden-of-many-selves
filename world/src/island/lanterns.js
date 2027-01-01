// The Night of Lanterns over the island: everyone's lanterns rise round the great Tree, from the one sky that every copy of
// the island and the painted page share (ui/lantern-sky.js). While it lasts the whole island keeps the night (moods.js,
// `lanterns`). Shows while a night is open (lantern-nights.json), or at any time with ?rehearse in the rehearsal sky.
import * as THREE from '../../vendor/three/three.module.js';
import { calm } from '../places/kit.js';
import { h } from '../places/page.js';
import { dice, keep, letGo, LIGHTS, mine, phase, REHEARSAL, theNight, watch, WHY } from '../../../ui/lantern-sky.js';
import { paint, U } from './light.js';
import { pinOf, PLACES } from './plan.js';
import { ADD, FACE, QUAD, swarm } from './swarm.js';

const rehearse = new URLSearchParams(location.search).has('rehearse');
// (the glow is light and only adds; the paper itself hides the sky behind it)
const OVER = { ...ADD, blendDst: THREE.OneMinusSrcAlphaFactor };
const TINT = LIGHTS.map(([hex]) => { const c = new THREE.Color(hex); return `vec3(${c.r.toFixed(3)}, ${c.g.toFixed(3)}, ${c.b.toFixed(3)})`; });

/** The lights themselves, in one draw: `add` puts one more up, and the oldest goes when there are too many. */
function lights(many) {
  const root = swarm(['from', 'to', 'how'], Array.from({ length: many }, () => [[0, -99, 0, 0], [0, -99, 0, 1], [0, 0, 0, 0]]), QUAD, paint({ ...OVER, vertex: `attribute vec4 from, to, how; varying vec2 vQ; varying vec3 vC; varying float vK;
    void main() { ${FACE} float age = ${calm ? '9999.0' : 'uTime - from.w'}, k = 1.0 - pow(1.0 - clamp(age / to.w, 0.0, 1.0), 2.2); int c = int(how.y + 0.5);
      vC = ${TINT.slice(0, -1).map((t, i) => `c == ${i} ? ${t} : `).join('')}${TINT.at(-1)};
      vec3 p = mix(from.xyz, to.xyz, k) + vec3(sin(uTime * 0.21 + how.x), 0.45 * sin(uTime * 0.33 + how.x * 3.0), cos(uTime * 0.17 + how.x * 2.0)) * (0.25 + 1.3 * k);
      vK = smoothstep(0.0, 1.6, age) * (0.9 + 0.1 * sin(uTime * 5.0 + how.x * 9.0) * sin(uTime * 2.3 + how.x)) * exp(-distance(p, cameraPosition) * 0.0035); vQ = position.xy * 2.0;
      float near = min(1.0, distance(p, cameraPosition) / 16.0); // (one that drifts past your face stays a lantern, not a wall)
      gl_Position = projectionMatrix * viewMatrix * vec4(p + (right * position.x + up * position.y) * how.z * 4.0 * near, 1.0); }`,
  fragment: `varying vec2 vQ; varying vec3 vC; varying float vK;
    void main() { float r = length(vQ); if (r > 1.0) discard; vec2 q = vQ * 4.0; float w = 0.62 + 0.13 * sin(clamp(q.y + 0.9, 0.0, 1.8) * 1.75);
      vec2 d = abs(q) - vec2(w, 0.8) + 0.24; float e = length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - 0.24, body = smoothstep(0.07, -0.05, e), low = smoothstep(0.9, -0.9, q.y), rib = 1.0 - 0.3 * smoothstep(0.05, 0.0, abs(abs(q.x) - 0.24 * w / 0.62)) - 0.45 * smoothstep(0.1, 0.0, abs(q.y + 0.74));
      vec3 c = vC * (pow(1.0 - r, 3.0) * 0.42) + body * rib * (mix(vC * 0.38, vC * 1.15, low) + vec3(1.0, 0.8, 0.45) * 1.1 * exp(-dot(q - vec2(0.0, -0.62), q - vec2(0.0, -0.62)) * 2.6));
      gl_FragColor = vec4(c * vK, body * min(vK * 1.2, 1.0)); }` }));
  const { from, to, how } = root.geometry.attributes; let next = 0; root.geometry.instanceCount = 0;
  return { root, add(a, b, { c, size, lasts, age, seed }) {
    const i = next++ % many; from.setXYZW(i, a.x, a.y, a.z, U.uTime.value - age); to.setXYZW(i, b.x, b.y, b.z, lasts); how.setXYZW(i, seed, c, size, 0);
    from.needsUpdate = to.needsUpdate = how.needsUpdate = true; root.geometry.instanceCount = Math.min(many, next);
  }, clear() { next = 0; root.geometry.instanceCount = 0; } };
}

/** `where`: who walks ({ feet, yaw }), or null while nobody does. */
export function hangLanterns({ scene, land, light, phone = false, film = false, where }) {
  const sky = lights(phone ? 220 : 400), [tx, tz] = pinOf('self'), ty = PLACES.self.y, seen = new Set(); let night = null, line = null, state = '', count = null, away = false, open = false, hands = 0;
  scene.add(sky.root); sky.root.visible = false;
  const id = () => (rehearse ? REHEARSAL : night?.id);
  function rise({ n, at, c }, own = false) {
    if (seen.has(n)) return; seen.add(n);
    const r = dice(n + 1), turn = r() * Math.PI * 2, far = 14 + 62 * Math.sqrt(r()), x = tx + Math.cos(turn) * far, z = tz + 26 + Math.sin(turn) * far, a = turn + (r() - 0.5) * 0.9, out = 9 + r() * 16, who = own ? where() : null;
    // (they gather over the lawn before the Tree's door, low enough to be seen from the path)
    const from = who ? { x: who.feet.x + Math.sin(who.yaw) * 1.1, y: who.feet.y + 1.5, z: who.feet.z + Math.cos(who.yaw) * 1.1 } : { x: tx + Math.cos(a) * out, z: tz + 16 + Math.sin(a) * out };
    from.y ??= Math.max(0.4, land.heightAt(from.x, from.z)) + 1.2;
    const to = { x, y: ty + 6 + 30 * r() ** 1.6, z }, size = 1.3 + r() * 1.1;
    sky.add(from, to, { c, size: who ? 0.8 : size, lasts: 55 + r() * 45, age: (Date.now() - at) / 1000, seed: r() * 6.28 });
  }

  // ---- what you hold: how many are up, and yours to light -------------------------------------------------------------------
  const many = h('p.lantern-many', { role: 'status' }), word = h('p.lantern-word', { role: 'status' }), row = h('div.lantern-row'), box = h('section', { id: 'lanterns', hidden: true, 'aria-label': 'The Night of Lanterns' }, many, word, row);
  if (!film) document.body.append(box);
  for (const t of ['keydown', 'keyup']) box.addEventListener(t, (e) => { e.stopPropagation(); if (t === 'keydown' && e.key === 'Escape') choose(false); });
  const button = (label, run, kind = '.quiet') => h(`button.gbtn${kind}`, { type: 'button', onclick: run }, label);
  const tell = (words = '') => { word.textContent = words; };
  function choose(on) { open = on; show(); (on ? row.querySelector('button') : document.activeElement)?.[on ? 'focus' : 'blur'](); }
  function show() {
    const up = rehearse || state === 'open';
    box.classList.toggle('open', open); box.hidden = !up; sky.root.visible = up; light.night = up;
    many.textContent = away ? 'The shared sky can’t be reached just now.' : count ? `${count.toLocaleString()} ${count === 1 ? 'lantern' : 'lanterns'} ${rehearse ? 'in the last hour' : count === 1 ? 'is up' : 'are up'}` : count === 0 ? 'The sky is clear.' : '';
    const did = !rehearse && !!mine(id());
    row.replaceChildren(...(open ? [...LIGHTS.map(([hex, name], c) => h('button.lantern-light', { type: 'button', style: `--c:${hex}`, title: name, 'aria-label': `Let go a lantern, ${name.toLowerCase()}`, onclick: () => go(c) })), button('Not now', () => choose(false))]
      : [did ? null : button('Light a lantern', () => { tell('Hold someone or something in mind, then choose its light to let it go.'); choose(true); }, ''), h('a.gbtn.quiet', { href: new URL(`../../../lanterns.html${rehearse ? '?rehearse' : ''}`, import.meta.url).href }, 'The night’s page')].filter(Boolean)));
  }
  function go(c) {
    const G = window.GardenProfile; if (!G) return tell(WHY.away);
    if (!G.joined()) return void G.openJoin({ title: 'Before it rises', sub: 'The Garden asks for a name, so each of us has one lantern. The sky never shows it.', submitText: 'Let it go', onDone: () => go(c) });
    choose(false);
    letGo(id(), c).then((r) => {
      if (r.error && r.error !== 'many') return tell(WHY[r.error]);
      if (!rehearse) keep(id(), { n: r.n ?? 0, c, at: Date.now() });
      if (r.ok) count = (count ?? 0) + 1;
      rise({ n: r.n ?? -(++hands), at: Date.now(), c }, true); tell(r.error ? WHY.many : 'There it goes, up with everyone’s. Fly up, and you’ll be among them.'); show(); setTimeout(() => tell(), 9000);
    });
  }
  function look() {
    line?.stop();
    line = watch(id(), { onSky(s) { away = false; count = s.count; for (const l of s.fresh) rise(s.first ? l : { ...l, at: Math.max(l.at + line.every, Date.now() - 2000) }); if (!open) show(); }, onTrouble(on) { away = on; if (!open) show(); } });
  }
  function check() {
    const now = phase(night); if (now === state) return;
    state = now;
    if (!rehearse) { if (state === 'open') look(); else { line?.stop(); open = false; } show(); }
  }
  if (rehearse) { look(); show(); } else theNight().then((n) => { night = n; check(); setInterval(check, 10e3); }).catch(() => {});
  return { root: sky.root, rise, get count() { return count; } };
}
