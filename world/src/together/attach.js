// Walking together: the button, the panel and the people, for any 3D place. A place calls attachPlace (visit.js) or
// attachValley (the Tree of Self); a new world can call window.GardenTogether.attach({...}) with the same things:
//   id, name, scene, camera, lit (optional), ground(x, z), self() -> { p, r, a, v }, figure() -> her body or null,
//   walk(on) to make her walk (optional), stand(x, z, yaw) to put her somewhere (optional), actions (an element for the button),
//   flat (optional: a place without lamps, so Wardrobe figures get their light as paint),
//   world, wear (optional: a planet, where the ground turns under you; see people.js)
// Nothing is sent until someone presses Walk together or opens a friend's invitation (?circle=), and then only their public
// card and where they are.
import * as THREE from '../../vendor/three/three.module.js';
import { ROOMS, CIRCLES } from './config.js';
import { connect, roomsAddress } from './net.js';
import { createPeople } from './people.js';
import { createVoice, canTalk, VOICE_NOTE, VOICE_NOTE_RELAY } from './voice.js';
import { asked } from './welcome.js';
import { poser, poseStack, FLOWS, flowAt, SAFETY } from './poses.js';

const here = new URL('.', import.meta.url), site = new URL('../../../', import.meta.url);
const SETTINGS = 'garden-together-v1';
const GESTURES = [['wave', 'Wave', '👋'], ['bow', 'Bow', '🙇'], ['namaste', 'Namaste', '🙏'], ['heart', 'Heart', '♡'], ['joy', 'Cheer', '✦'], ['clap', 'Clap', '👏']];

function loadOnce(tag, attrs) {
  return new Promise((res) => {
    const sel = tag === 'link' ? `link[href="${attrs.href}"]` : `script[src="${attrs.src}"]`;
    if (document.querySelector(sel)) return res();
    const el = Object.assign(document.createElement(tag), attrs);
    el.onload = res; el.onerror = res;
    document.head.append(el);
  });
}
const h = (tag, props, ...kids) => {
  if (props instanceof Node || typeof props === 'string' || Array.isArray(props)) { kids.unshift(props); props = null; }
  const [name, ...cls] = tag.split('.');
  const el = document.createElement(name || 'div');
  if (cls.length) el.className = cls.join(' ');
  for (const [k, v] of Object.entries(props || {})) { if (v == null || v === false) continue; if (k.startsWith('on')) el[k] = v; else if (k === 'text') el.textContent = v; else el.setAttribute(k, v === true ? '' : v); }
  el.append(...kids.flat().filter((x) => x != null && x !== false));
  return el;
};
/** Puts kids in el in place of what was there (leaving out the empty ones). */
const fill = (el, ...kids) => el.replaceChildren(...kids.flat().filter((x) => x != null && x !== false));
const readSettings = () => { try { return JSON.parse(localStorage.getItem(SETTINGS)) || {}; } catch { return {}; } };
/** Saves, and says whether it held. If it didn't (no room left), the old wishes are let go: the next place then waits to be asked, and never follows a circle that was left. */
const writeSettings = (s) => {
  const text = JSON.stringify({ ...readSettings(), ...s });
  try { localStorage.setItem(SETTINGS, text); if (localStorage.getItem(SETTINGS) === text) return true; } catch {}
  try { localStorage.removeItem(SETTINGS); } catch {}
  return false;
};
/** The circle this page was opened for (?circle=, a friend's invitation), or ''. */
const invitation = () => { const c = new URLSearchParams(location.search).get('circle') || ''; return /^[a-z0-9-]{3,40}$/.test(c) ? c : ''; };
// (which circle this tab stepped out of, so a reload doesn't walk back in)
const LEFT = 'garden-walk-left';
const leftFrom = () => { try { return sessionStorage.getItem(LEFT); } catch { return null; } };
const setLeft = (c) => { try { if (c) sessionStorage.setItem(LEFT, c); else sessionStorage.removeItem(LEFT); } catch {} };
const circleWords = ['moss', 'fern', 'heron', 'lantern', 'willow', 'ember', 'lotus', 'thistle', 'otter', 'sparrow', 'aster', 'brook', 'clover', 'maple', 'pebble', 'wren'];
const newCircle = () => { const r = crypto.getRandomValues(new Uint32Array(3)); return `${circleWords[r[0] % 16]}-${circleWords[r[1] % 16]}-${100 + (r[2] % 900)}`; };

export async function attach(o) {
  await asked;
  await Promise.all([loadOnce('link', { rel: 'stylesheet', href: new URL('../../together.css', import.meta.url).href }), loadOnce('script', { src: new URL('ui/garden-profile.js', site).href }), loadOnce('script', { src: new URL('ui/garden-trade.js', site).href })]);
  const G = window.GardenProfile;
  const base = roomsAddress(ROOMS), circleSpot = o.circle || CIRCLES[o.id];
  const settings = readSettings();
  const invited = invitation();
  let circle = invited || (settings.now ?? settings.circle?.[o.id]) || '';
  if (!/^[a-z0-9-]{3,40}$/.test(circle)) circle = '';
  // (a private circle walks on with you: stepping into the next place never puts you in the open room by surprise)
  let kept = !circle || settings.now === circle || writeSettings({ now: circle });

  // ---- the button and the panel ----------------------------------------------------------------------------------------
  const layer = h('div.tg-layer', { 'aria-hidden': 'true' });
  const button = h('button.gbtn.quiet.tg-open', { type: 'button', 'aria-expanded': 'false', 'aria-controls': 'tg-panel' }, h('i.tg-dot'), h('span', { text: 'Together' }));
  const status = h('p.tg-status', { role: 'status' });
  const peopleList = h('ul.tg-people');
  const log = h('ol.tg-log', { 'aria-live': 'polite' });
  const chatIn = h('input', { type: 'text', maxlength: '200', placeholder: 'Say something kind…', 'aria-label': 'Message to everyone here', autocomplete: 'off' });
  const chatForm = h('form.tg-chat', { onsubmit: (e) => { e.preventDefault(); sayIt(); } }, chatIn, h('button.gbtn', { type: 'submit', text: 'Send' }));
  const gestureBar = h('div.tg-gestures', { role: 'group', 'aria-label': 'Gestures' }, GESTURES.map(([id, label, icon]) => h('button', { type: 'button', title: label, 'aria-label': label, onclick: () => doGesture(id) }, h('span', { 'aria-hidden': 'true', text: icon }), h('small', { text: label }))));
  const voiceBox = h('section.tg-circle');
  const flowBox = h('section.tg-flow', { hidden: true });
  const circleBox = h('section.tg-circle');
  const joinSwitch = h('input', { type: 'checkbox', role: 'switch' });
  const body = h('div.tg-body');
  const panel = h('aside.tg-panel', { id: 'tg-panel', hidden: true, 'aria-label': 'Walk together' },
    h('header', h('p.eyebrow', { text: o.name || 'The Garden' }), h('h2', { text: 'Walk together' }), h('button.tg-x', { type: 'button', 'aria-label': 'Close', onclick: () => showPanel(false) }, h('i.i-close', { 'aria-hidden': 'true' }))),
    status, body);
  const cue = h('div.tg-cue', { hidden: true, 'aria-live': 'polite' });
  document.body.append(layer, panel, cue);
  (o.actions || document.querySelector('.hud-actions') || document.body).prepend(button);
  function showPanel(on) { panel.hidden = !on; button.setAttribute('aria-expanded', String(on)); if (on) paint(); }
  button.onclick = () => showPanel(panel.hidden);
  // (typing in the panel is not walking; Escape closes it)
  for (const t of ['keydown', 'keyup']) panel.addEventListener(t, (e) => { e.stopPropagation(); if (t === 'keydown' && e.key === 'Escape') { showPanel(false); button.focus(); } });

  // ---- state --------------------------------------------------------------------------------------------------------------
  let line = null, people = null, flow = null, inCircle = false, myMat = -1, myPose = null, myGesture = null, clock = 0;
  const names = new Map(); // s -> { pub, card }
  const people$ = () => people;
  // talking out loud with whoever is here (voice.js): the name over whoever speaks lights up
  let voiceWord = '';
  const voice = createVoice({
    send: (m) => !!line?.send(m), quietFor: (pub) => { const p = G.profile(); return !!pub && (p?.muted.includes(pub) || p?.blocked.includes(pub)); },
    onChange: () => paintVoice(), onTalk: (s, on) => people?.people.get(s)?.tag?.el.classList.toggle('speaking', on),
    onTrouble: (why, n) => { voiceWord = why === 'full' ? `${n} people are talking already. You can still write.` : why === 'mic-gone' ? 'Your microphone stopped, so you’re muted.' : 'Tap anywhere to hear the others.'; paintVoice(); },
  });
  async function speak(mic) {
    voiceWord = '';
    try { if (voice.on) await voice.setMic(mic); else await voice.join({ mic }); }
    catch (e) { voiceWord = e?.name === 'NotAllowedError' ? 'Your browser said no to the microphone. You can listen meanwhile.' : 'No microphone was found. You can listen meanwhile.'; if (!voice.on) voice.join({ mic: false }).catch(() => {}); paintVoice(); }
  }
  function paintVoice() {
    if (!canTalk()) { voiceBox.hidden = true; return; }
    const inIt = [...names.keys()].filter((s) => voice.of(s).on).length;
    fill(voiceBox, h('p', h('b', { text: voice.on ? (voice.mic ? 'You’re talking with everyone here' : 'You’re listening, muted') : 'Talk out loud' }), inIt ? ` · ${inIt} ${inIt === 1 ? 'other' : 'others'} in the voice` : ''),
      h('div.tg-row', voice.on ? [h('button.gbtn', { type: 'button', text: voice.mic ? 'Mute' : 'Unmute', onclick: () => speak(!voice.mic) }), h('button.gbtn.quiet', { type: 'button', text: 'Step out of the voice', onclick: () => voice.leave() })] : [h('button.gbtn', { type: 'button', text: 'Talk', onclick: () => speak(true) }), h('button.gbtn.quiet', { type: 'button', text: 'Just listen', onclick: () => speak(false) })]),
      h('p.tg-fine', { text: voiceWord || (voice.relay ? VOICE_NOTE_RELAY : VOICE_NOTE) }));
  }

  function paint() {
    const p = G?.profile();
    fill(body);
    if (!G) { body.append(h('p', { text: 'Walking together couldn’t load here.' })); return; }
    if (!base) {
      body.append(h('p', { text: 'Walking the Garden with other people opens soon. Your profile is ready on your page now.' }), h('a.gbtn', { href: new URL('profile.html', site).href, text: 'Your place in the Garden' }));
      return;
    }
    if (!p) {
      body.append(h('p', { text: 'Tell us your name, and you can walk with whoever is here. No email, no password.' }),
        h('button.gbtn', { type: 'button', text: 'Walk together', onclick: () => G.openJoin({ onDone: () => { start(); showPanel(true); } }) }));
      return;
    }
    joinSwitch.checked = !!line;
    joinSwitch.onchange = () => { if (joinSwitch.checked) start(); else { setLeft(circle); stop(); } };
    body.append(
      h('label.tg-switch', joinSwitch, h('span.tg-slider', { 'aria-hidden': 'true' }), h('span', h('b', { text: 'Walk together' }), h('small', { text: line ? 'Others here can see you.' : 'You’re walking on your own.' }))),
      h('p.tg-fine', { text: 'Others see your picture, name and colour, your look and familiar, and what you chose on your page. Your writing is never sent.' }),
    );
    if (line) body.append(circleBox, voiceBox, flowBox, h('h3', { text: 'Here now' }), peopleList, gestureBar, h('h3', { text: 'Messages' }), log, chatForm);
    paintCircle(); paintVoice(); paintPeople(); paintFlow();
    body.append(h('p.tg-fine', h('button.tg-link', { type: 'button', text: 'Edit my profile', onclick: () => G.openJoin({ onDone: () => line?.refresh() }) }), ' · ', h('a', { href: new URL('profile.html', site).href, text: 'What others see, and who you’ve muted' })));
  }
  function paintStatus(text, state = '') { status.textContent = text; button.dataset.state = state; }
  function paintCircle() {
    const code = h('input', { type: 'text', value: circle, placeholder: 'circle code', maxlength: '40', 'aria-label': 'Private circle code', autocomplete: 'off' });
    const invite = circle ? `${location.origin}${location.pathname}?circle=${circle}` : '';
    fill(circleBox, 
      h('p', h('b', { text: circle ? `Private circle: ${circle}` : 'Open to everyone in this place' })),
      h('div.tg-row', code, h('button.gbtn.quiet', { type: 'button', text: 'Join', onclick: () => setCircle(code.value.trim().toLowerCase()) }), h('button.gbtn.quiet', { type: 'button', text: 'New circle', onclick: () => setCircle(newCircle()) }), circle ? h('button.gbtn.quiet', { type: 'button', text: 'Leave circle', onclick: () => setCircle('') }) : null),
      !kept ? h('p.tg-fine', { text: 'This browser couldn’t save your choice. In the next place you’ll be on your own until you join again.' }) : circle ? h('p.tg-fine', { text: 'Your circle goes with you from place to place.' }) : null,
      invite ? h('p.tg-fine', 'Share this link with friends: ', h('button.tg-link', { type: 'button', text: 'Share the invitation', onclick: async (e) => { const b = e.target, how = await G.shareLink({ url: invite, text: 'Come and walk in the Garden with me.' }); if (how === 'copied') b.textContent = 'Copied'; else if (how === 'no') b.textContent = invite; } })) : null);
  }
  function setCircle(c) {
    if (c && !/^[a-z0-9-]{3,40}$/.test(c)) { paintStatus('A circle code is three or more letters, numbers or dashes.'); return; }
    circle = c;
    // (the address keeps up, so a reload comes back to the same circle)
    const at = new URL(location.href);
    if (c) at.searchParams.set('circle', c); else at.searchParams.delete('circle');
    history.replaceState(history.state, '', at);
    kept = writeSettings({ now: c, circle: { ...(readSettings().circle || {}), [o.id]: c } });
    if (line) { stop(true); start(); }
    paint();
  }
  function paintPeople() {
    const mine = G.profile();
    const rows = [...names.entries()].filter(([, x]) => !mine.blocked.includes(x.pub));
    if (!rows.length) { fill(peopleList, h('li.none', { text: 'Nobody else is here just now. They’ll appear as they arrive.' })); return; }
    fill(peopleList, ...rows.map(([s, x]) => {
      const c = x.card, muted = mine.muted.includes(x.pub), label = c.name ? `${c.name} · ${c.id}` : c.id;
      const chips = Object.entries(c.atlas || {}).map(([k, v]) => h('span.tg-chip', { title: k, text: Array.isArray(v) ? v.join(', ') : v }));
      return h('li', { 'data-s': s },
        h('div.tg-who', G.avatar({ card: c, pub: x.pub, photo: line?.pics.get(x.pub) || '', size: 38 }),
          h('div', h('b', { text: c.name || c.id, style: /^#[0-9a-f]{6}$/i.test(c.color || '') ? `color:${c.color}` : null }), h('small', { text: [c.pronouns, c.familiar?.name ? `with ${c.familiar.name}` : ''].filter(Boolean).join(' · ') }), c.about ? h('small.tg-about', { text: c.about }) : null, chips.length ? h('div.tg-chips', chips) : null)),
        h('div.tg-person-do', window.GardenTrade && !c.ai ? h('button.gbtn.quiet', { type: 'button', text: 'Trade', onclick: () => window.GardenTrade.open({ pub: x.pub, name: c.name || c.id, tell: (id) => line?.send({ t: 'trade', to: s, id }) }) }) : null,
          h('button.gbtn.quiet', { type: 'button', text: muted ? 'Unmute' : 'Mute', onclick: () => { G.mute(x.pub, !muted, label); voice.hush(); paintPeople(); } }),
          h('button.gbtn.quiet', { type: 'button', text: 'Block', onclick: (e) => { if (e.target.dataset.sure !== '1') { e.target.dataset.sure = '1'; e.target.textContent = 'Block them?'; return; } G.block(x.pub, true, label); line?.send({ t: 'block', pub: x.pub }); voice.drop(s); gone(s); paintPeople(); } })));
    }));
  }
  function note(who, text, kind = '') {
    log.append(h('li' + (kind ? '.' + kind : ''), who ? h('b', { text: who }) : null, h('span', { text })));
    while (log.children.length > 40) log.firstChild.remove();
    log.scrollTop = log.scrollHeight;
  }
  function sayIt() {
    const text = chatIn.value.trim();
    if (!text || !line) return;
    if (line.send({ t: 'c', text })) { note('You', text, 'me'); chatIn.value = ''; }
  }
  function doGesture(id) { line?.send({ t: 'e', e: id }); myGesture = { name: id, t: 0, dur: { wave: 2.6, bow: 2.4, heart: 2.4, joy: 1.9, clap: 2.4, namaste: 3 }[id] || 2.4 }; }

  // ---- the shared practice --------------------------------------------------------------------------------------------
  function flowNow() { if (!flow) return null; const t = ((flow.paused || line.serverNow()) - flow.start) / 1000; return { t, at: flowAt(flow.flow, t) }; }
  function paintFlow() {
    flowBox.hidden = !circleSpot || !line;
    if (flowBox.hidden) return;
    const me = G.profile();
    if (!flow) {
      fill(flowBox, h('h3', { text: 'Practise together' }), h('p', { text: 'Start a practice and lead it. Everyone here sees the same pose at the same moment, and can join on a mat.' }),
        h('div.tg-flows', Object.entries(FLOWS).map(([id, f]) => h('button.gbtn.quiet', { type: 'button', text: f.name, onclick: () => line.send({ t: 'flow', do: 'start', flow: id }) }))),
        h('p.tg-fine', { text: SAFETY }));
      return;
    }
    const lead = flow.by === me.pub, n = flowNow(), f = FLOWS[flow.flow];
    fill(flowBox, h('h3', { text: f.name }), h('p', { text: lead ? 'You’re leading.' : `${flow.lead} is leading.` }),
      h('div.tg-row', h('button.gbtn' + (inCircle ? '.quiet' : ''), { type: 'button', text: inCircle ? 'Step out' : 'Join on a mat', onclick: () => (inCircle ? leaveCircle() : joinCircle()) }),
        lead ? h('button.gbtn.quiet', { type: 'button', text: flow.paused ? 'Carry on' : 'Pause', onclick: () => line.send({ t: 'flow', do: flow.paused ? 'resume' : 'pause' }) }) : null,
        lead ? h('button.gbtn.quiet', { type: 'button', text: 'End', onclick: () => line.send({ t: 'flow', do: 'stop' }) }) : null),
      n?.at?.done ? h('p', { text: 'Finished. Thank you for practising together.' }) : null, h('p.tg-fine', { text: SAFETY }));
  }
  function matAt(i, count) {
    const c = circleSpot, list = [];
    for (let k = 0; list.length < c.mats && k < c.mats * 3; k++) {
      const a = (k / (c.mats * 1.5)) * Math.PI * 2, x = c.centre[0] + Math.sin(a) * c.radius, z = c.centre[1] + Math.cos(a) * c.radius;
      if ((c.skip || []).some(([sx, sz]) => Math.hypot(sx - x, sz - z) < 0.9)) continue;
      list.push([x, z, Math.atan2(c.centre[0] - x, c.centre[1] - z)]);
    }
    // (people take mats spread round the circle, not side by side: the n-th takes every few-th mat, coming round to all)
    const n = list.length, gcd = (a, b) => (b ? gcd(b, a % b) : a);
    let step = Math.max(1, Math.round(n * 0.42));
    while (n > 1 && gcd(step, n) !== 1) step++;
    return list[(i * step) % n];
  }
  async function joinCircle() {
    if (!circleSpot || !line?.you) return;
    // (each person's mat follows from their place in the room, so everyone works out the same circle)
    const order = [line.you, ...names.keys()].sort();
    myMat = order.indexOf(line.you);
    const [x, z, yaw] = matAt(myMat);
    try { await o.walk?.(); } catch {}
    o.stand?.(x, z, yaw);
    inCircle = true;
    paintFlow();
  }
  function leaveCircle() { inCircle = false; myPose = null; cue.hidden = true; paintFlow(); }
  let matMarks = null;
  function showMats(on) {
    if (!circleSpot) return;
    if (on && !matMarks) {
      matMarks = new THREE.Group();
      const ring = new THREE.RingGeometry(0.34, 0.4, 40).rotateX(-Math.PI / 2), m = new THREE.MeshBasicMaterial({ color: '#ffd38a', transparent: true, opacity: 0.4, depthWrite: false, blending: THREE.AdditiveBlending });
      for (let i = 0; i < circleSpot.mats; i++) { const [x, z, yaw] = matAt(i); const r = new THREE.Mesh(ring, m); r.scale.set(1, 1, 1.9); r.rotation.y = yaw; r.position.set(x, o.ground(x, z) + 0.04, z); matMarks.add(r); }
      o.scene.add(matMarks);
    }
    if (matMarks) matMarks.visible = on;
  }

  // ---- the line ---------------------------------------------------------------------------------------------------------
  function gone(s) { names.delete(s); people?.remove(s); }
  function start() {
    if (line) return;
    setLeft('');
    people ??= createPeople({ scene: o.scene, camera: o.camera, lit: o.lit, flat: !!o.flat, sight: o.sight, flight: o.flight, world: o.world, wear: o.wear, layer, onPick: () => showPanel(true), photoOf: (pub) => line?.pics.get(pub) || '' });
    people.loadTemplate();
    line = connect({ base, place: o.id, circle, on: (type, m) => {
      voice.handle(type, m);
      switch (type) {
        case 'status': {
          const s = m.state;
          paintStatus(s === 'open' ? `You’re here together${circle ? ' in your circle' : ''}${m.copy > 1 ? ` (the place is busy, so this is copy ${m.copy})` : ''}.` : s === 'connecting' ? 'Finding the others…' : s === 'waiting' ? `Lost the others for a moment. Trying again in ${m.seconds} s.` : s === 'full' ? 'This place is full. Trying the next copy of it…' : s === 'moved' ? 'You opened the Garden together in another tab, so this one stepped out.' : s === 'nokey' || s === 'refused' ? 'The room didn’t accept your profile just now. Try reloading the page.' : '', s);
          if (s === 'moved' || s === 'refused' || s === 'nokey') stop(true);
          return;
        }
        case 'welcome': names.clear(); people.clear(); for (const x of m.peers) { names.set(x.s, x); people.add(x); } flow = m.flow; showMats(!!flow); paint(); return;
        case 'join': names.set(m.s, m); people.add(m); note('', `${m.card.name || m.card.id} arrived.`, 'sys'); paintPeople(); return;
        case 'leave': { const x = names.get(m.s); if (x) note('', `${x.card.name || x.card.id} went on their way.`, 'sys'); gone(m.s); paintPeople(); return; }
        case 'm': people.update(m.s, m); return;
        case 'e': people.gesture(m.s, m.e); return;
        case 'card': { const x = names.get(m.s); if (x) x.card = m.card; people.update(m.s, { card: m.card }); paintPeople(); return; }
        case 'pic': people.repaint(m.pub); paintPeople(); return;
        case 'c': {
          const x = names.get(m.s), me = G.profile();
          if (!x || me.quiet || me.muted.includes(x.pub)) return;
          note(x.card.name || x.card.id, m.text); people.say(m.s, m.text); return;
        }
        case 'trade': { // someone here laid a table for you (trade.html, server/src/trades.js)
          const x = names.get(m.s), me = G.profile();
          if (x && !me.muted.includes(x.pub) && !me.blocked.includes(x.pub)) window.GardenTrade?.invited({ id: m.id, name: x.card.name || x.card.id });
          return;
        }
        case 'flow': {
          const was = flow; flow = m.state; showMats(!!flow);
          if (!flow) leaveCircle();
          else if (!was && flow.by === G.profile()?.pub && !inCircle) joinCircle(); // (who starts a practice leads it from a mat)
          else if (!was) note('', `${flow.lead} is starting ${FLOWS[flow.flow]?.name || 'a practice'}. Join on a mat to follow along.`, 'sys');
          paintFlow(); return;
        }
        case 'slow': note('', 'Slow down a little: messages are paused for a few seconds.', 'sys'); return;
        case 'gone': names.clear(); people?.clear(); return;
      }
    } });
    kept = writeSettings({ on: true, now: circle });   // (both at once: joining on is never saved without its circle)
    button.classList.add('on');
    paint();
  }
  function stop(keepWish) {
    voice.leave(); line?.close(); line = null; names.clear(); people?.clear(); flow = null; showMats(false); leaveCircle();
    if (!keepWish) writeSettings({ on: false });
    button.classList.remove('on'); paintStatus(''); paint();
  }
  // a profile change (here, or on the profile page in another tab) goes out at once
  addEventListener('storage', (e) => { if (line?.open && (!e.key || /^garden-(profile|character)-v1$/.test(e.key))) line.refresh(); });
  addEventListener('garden-profile', (e) => { if (e.detail?.what === 'profile' && line?.open) line.refresh(); });

  // ---- each frame, before the picture is drawn ------------------------------------------------------------------------
  let last = performance.now(), selfPoser = null, selfPoses = null, selfBody = null;
  const prev = o.scene.onBeforeRender;
  o.scene.onBeforeRender = function (...args) {
    prev?.apply(this, args);
    const now = performance.now(), dt = Math.min(0.1, (now - last) / 1000);
    if (now - last < 4) return; // (once a frame)
    last = now; clock += dt;
    o.frame?.(dt);
    if (!line) return;
    // my own figure: the practice's pose and my gestures, laid over her clips
    const fig = o.figure?.();
    if (fig !== selfBody) { selfBody = fig; selfPoser = selfPoses = null; if (fig) { const bones = {}; fig.traverse((b) => { if (b.isBone) bones[b.name] = b; }); selfPoser = poser(fig, bones); selfPoses = poseStack(selfPoser); } }
    const n = flowNow();
    myPose = inCircle && n ? (n.at.waiting ? 'mountain' : n.at.pose) : null;
    if (inCircle && n) {
      cue.hidden = false;
      const nextText = n.at.waiting ? `Starting in ${Math.ceil(n.at.waiting)}` : n.at.done ? 'Finished' : `${FLOWS[flow.flow].name} · round ${n.at.round + 1} of ${n.at.rounds}`;
      if (cue.dataset.text !== n.at.cue + nextText) { cue.dataset.text = n.at.cue + nextText; fill(cue, h('small', { text: nextText }), h('p', { text: n.at.cue })); if (n.at.done) paintFlow(); }
      const me = o.self();
      if (me.a === 'walk' || me.a === 'run' || me.a === 'fly') leaveCircle(); // walking away steps out
    }
    if (selfPoser) {
      const drop = selfPoses.apply(myPose, dt, clock);
      if (drop) { fig.position.y -= drop; fig.updateMatrixWorld(true); }
      if (myGesture) { const g = myGesture; g.t += dt; const k = Math.min(1, g.t / 0.45, (g.dur - g.t) / 0.5); if (k > 0) selfPoser.apply(g.name, k, g.t); if (g.t >= g.dur) myGesture = null; }
    } else if (myGesture) { myGesture.t += dt; if (myGesture.t >= myGesture.dur) myGesture = null; }
    const me = o.self();
    if (me) line.move({ ...me, k: myPose || undefined, a: myPose ? 'yoga' : me.a });
    people.tick(dt, { see: !document.body.classList.contains('reading') });
  };

  // (an invitation walks you straight in; someone new says their name first, which welcome.js asks while the place loads)
  const come = invited && leftFrom() !== invited;
  if (base && G?.joined() && (readSettings().on || come)) start();
  else paintStatus('');
  if (base && G && come && !G.joined()) addEventListener('garden-profile', function joined() { if (!G.joined()) return; removeEventListener('garden-profile', joined); start(); });
  /** One tap to bring someone: a private circle if there is none yet, and its link, shared or copied ('shared', 'copied', 'no'). */
  async function invite({ text = 'Come and walk in the Garden with me.' } = {}) {
    if (!base || !G) return 'no';
    if (!G.joined()) return new Promise((done) => G.openJoin({ onDone: async () => { start(); done(await invite({ text })); } }));
    if (!circle) setCircle(newCircle());
    if (!line) start();
    return G.shareLink({ url: `${location.origin}${location.pathname}?circle=${circle}`, text });
  }
  const api = { start, stop, invite, /** Out of the voice, still here. */ hush: () => voice.leave(), get talking() { return voice.on; }, get line() { return line; }, get people() { return people$(); }, showPanel };
  window.GardenTogether = { ...window.GardenTogether, attach, current: api };
  return api;
}

/** For the small places (visit.js). */
export function attachPlace(place, def) {
  const ground = (x, z) => place.w?.ground?.(x, z) ?? 0;
  return attach({
    id: def.id, name: def.name, scene: place.scene, camera: place.camera, lit: place.lit, ground,
    self() {
      if (place.self) return place.self();
      const walk = place.walk, cam = place.camera;
      if (walk && place.state === 'walk') { const f = walk.walker.feet, v = walk.walker.speed; return { p: [f.x, f.y, f.z], r: walk.walker.yaw, a: walk.flying ? 'fly' : v > 2.4 ? 'run' : v > 0.25 ? 'walk' : 'idle', v: Math.min(v, 19) }; }
      // seated: where the eye is, sitting
      const yaw = Math.atan2(-cam.matrixWorld.elements[8], -cam.matrixWorld.elements[10]);
      return { p: [cam.position.x, ground(cam.position.x, cam.position.z), cam.position.z], r: yaw, a: place.state === 'path' || place.state === 'going' ? 'idle' : 'sit' };
    },
    figure: () => (place.state === 'walk' || place.state === 'panel') && place.walk?.body?.visible ? place.walk.body : null,
    async walk() { if (place.state !== 'walk') { await place.setOut(place.state === 'path' ? 'path' : 'seat'); } },
    stand: (x, z, yaw) => place.walk?.stand(x, z, yaw),
  });
}

/** For the Tree of Self (valley/main.js): you walk as her (third person) or as your own eyes (first). */
export async function attachValley(tg) {
  const { TREE } = await import('../valley/world.js');
  const U = tg.field.uniforms, three = () => !!tg.wanderer?.group?.visible;
  // (the others are lit by the valley's own sun as the day turns)
  const lit = { sun: U.uSunDir.value, sunColor: new THREE.Color(), sky: U.uSkyColor.value, lamp: new THREE.Vector3(0, -50, 0), lampColor: new THREE.Color(0, 0, 0) };
  const ground = (x, z) => tg.field.heightAt(x, z);
  return attach({
    id: 'self', name: 'The Tree of Self', scene: tg.scene, camera: tg.camera, lit, ground, flat: true, // (no lamps out here)
    circle: { centre: [TREE[0], TREE[1] + 17], radius: 3.4, mats: 12 },
    frame() { lit.sunColor.copy(U.uSunColor.value).multiplyScalar(0.5); },
    self() {
      if (three()) { const w = tg.walker, f = w.feet, v = w.speed ?? 0; return { p: [f.x, f.y, f.z], r: w.yaw, a: v > 2.4 ? 'run' : v > 0.25 ? 'walk' : 'idle', v }; }
      const pl = tg.player, v = Math.hypot(pl.vx || 0, pl.vz || 0);
      return { p: [pl.x, ground(pl.x, pl.z), pl.z], r: pl.yaw + Math.PI, a: v > 2.4 ? 'run' : v > 0.25 ? 'walk' : 'idle', v };
    },
    figure: () => (three() ? tg.wanderer.man.object : null),
    async walk() { if (!three()) tg.setThird(true); },
    stand: (x, z, yaw) => { tg.standAt(x, z, yaw); tg.follow.yaw = yaw; },
  });
}
window.GardenTogether = { ...window.GardenTogether, attach };
