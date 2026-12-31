// Talking together, for any page with a line to a room (net.js): the party page (gather.js) and Walk together (attach.js).
//
// Each browser sends its own voice straight to every other one in the voice (WebRTC, sealed by the browsers). The room only
// introduces them and says who is in; it never carries or keeps a sound. Nothing starts until someone presses the button, and
// nobody is connected to anyone before that: a direct line lets each side's device see the other's internet address, which
// the page says beside the button (unless the room has a relay: server/README.md, "Voice").
//
//   const voice = createVoice({ send, onChange, onTalk, onTrouble, quietFor })
//   voice.handle(type, m)      give it every message from the room; it takes what is its own
//   voice.join({ mic })        come in, talking or only listening;  voice.leave()
//   voice.setMic(on), voice.setHand(up)
//   voice.of(s)                { on, mic, hand, talk, trouble } of someone here (your own s too)
//   voice.hush()               someone was muted or unmuted: look again at whom to play
export const VOICE_NOTE = 'Your voice goes straight to the others’ devices and is never recorded or kept. A direct line means their device can see your internet address, as in most calls.';
export const VOICE_NOTE_RELAY = 'Your voice is sealed, passes through a relay, and is never recorded or kept.';
export const canTalk = () => typeof RTCPeerConnection === 'function' && !!navigator.mediaDevices?.getUserMedia;

export function createVoice({ send, onChange = () => {}, onTalk = () => {}, onTrouble = () => {}, quietFor = () => false }) {
  const states = new Map(); // s -> { pub, v, talk }
  const peers = new Map(); // s -> { pc, sound, queue, waiting, tries }
  let you = null, relayed = false, wish = null, mine = null, track = null, ears = null, ice = null, iceWait = null, hand = false, talking = false, joining = false;

  const changed = () => onChange();
  const tell = (talk = talking) => send({ t: 'v', on: !!wish, mic: !!wish?.mic, hand, ...(talk ? { talk: true } : {}) });

  // ---- your microphone, and whether you're speaking just now ------------------------------------------------------------
  async function openMic() {
    if (track?.readyState === 'live') { track.enabled = true; return; }
    const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
    mine = stream; track = stream.getAudioTracks()[0];
    // (unplugged, or taken by the phone: say so instead of seeming to talk)
    const t = track;
    t.onended = () => { if (track === t) { track = null; if (wish) { wish.mic = false; talk(false); tell(); onTrouble('mic-gone'); changed(); } } };
    for (const p of peers.values()) p.sender?.replaceTrack(track).catch(() => {});
    listen(stream);
  }
  function listen(stream) {
    stopListening();
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx(), node = ctx.createAnalyser(), data = new Float32Array(512);
    node.fftSize = 512; ctx.createMediaStreamSource(stream).connect(node); ctx.resume?.().catch(() => {});
    let floor = 0.006, heard = 0;
    const timer = setInterval(() => {
      node.getFloatTimeDomainData(data);
      let sum = 0; for (const x of data) sum += x * x;
      const loud = Math.sqrt(sum / data.length), now = performance.now();
      // (the room's own hum sets how loud a voice has to be)
      floor += (Math.min(loud, 0.03) - floor) * (loud < floor ? 0.2 : 0.004);
      if (loud > Math.max(0.012, floor * 2.6)) heard = now;
      talk(!!wish?.mic && !!heard && now - heard < 700);
    }, 100);
    ears = { stop() { clearInterval(timer); ctx.close().catch(() => {}); } };
  }
  function stopListening() { ears?.stop(); ears = null; }
  function talk(on) {
    if (on === talking) return;
    talking = on;
    const me = states.get(you); if (me) me.talk = on;
    if (wish) tell();
    onTalk(you, on);
  }

  // ---- one line to each other person -----------------------------------------------------------------------------------------
  /** Who calls whom: of two people in the voice, the one whose place in the room sorts later. So both never call at once. */
  const calls = (s) => you > s;
  function link(s) {
    let p = peers.get(s);
    if (p) return p;
    const pc = new RTCPeerConnection({ iceServers: ice?.servers || [], iceTransportPolicy: ice?.relay ? 'relay' : 'all' });
    const sound = new Audio(); sound.autoplay = true; sound.playsInline = true;
    p = { pc, sound, sender: null, waiting: [], tries: 0, work: Promise.resolve(), trouble: false };
    peers.set(s, p);
    pc.onicecandidate = (e) => { if (e.candidate?.candidate) send({ t: 'rtc', to: s, d: { ice: { candidate: e.candidate.candidate, sdpMid: e.candidate.sdpMid, sdpMLineIndex: e.candidate.sdpMLineIndex } } }); };
    pc.ontrack = (e) => { sound.srcObject = new MediaStream([e.track]); sound.muted = quietFor(states.get(s)?.pub); play(sound); };
    pc.onconnectionstatechange = () => {
      if (peers.get(s) !== p) return;
      const st = pc.connectionState;
      if (st === 'connected') { p.tries = 0; if (p.trouble) { p.trouble = false; changed(); } }
      else if (st === 'failed') {
        if (calls(s) && p.tries++ < 2) return void offer(s, true);
        p.trouble = true; changed();
      }
    };
    return p;
  }
  /** Things done to one line happen in order, one at a time. */
  const inTurn = (p, f) => { p.work = p.work.then(f).catch((e) => console.warn('[voice]', e?.message || e)); return p.work; };
  // (quiet moments send almost nothing)
  const thrifty = (d) => ({ type: d.type, sdp: d.sdp.replace(/(a=fmtp:\d+ [^\r\n]*useinbandfec=1)(?![^\r\n]*usedtx)/g, '$1;usedtx=1;maxaveragebitrate=32000') });
  function offer(s, restart = false) {
    const p = link(s);
    return inTurn(p, async () => {
      if (p.pc.signalingState === 'closed') return;
      if (!p.sender) { const t = p.pc.addTransceiver('audio', { direction: 'sendrecv' }); p.sender = t.sender; await p.sender.replaceTrack(track); }
      await p.pc.setLocalDescription(await p.pc.createOffer({ iceRestart: restart }));
      send({ t: 'rtc', to: s, d: thrifty(p.pc.localDescription) });
    });
  }
  function heard(s, d) {
    if (!wish || !states.get(s)?.v?.on || !d) return;
    if (d.type === 'offer') {
      if (calls(s)) return;
      const p = link(s);
      return inTurn(p, async () => {
        await p.pc.setRemoteDescription(d);
        const t = p.pc.getTransceivers()[0];
        if (t && !p.sender) { t.direction = 'sendrecv'; p.sender = t.sender; await p.sender.replaceTrack(track); }
        for (const c of p.waiting.splice(0)) await p.pc.addIceCandidate(c).catch(() => {});
        await p.pc.setLocalDescription(await p.pc.createAnswer());
        send({ t: 'rtc', to: s, d: thrifty(p.pc.localDescription) });
      });
    }
    const p = peers.get(s) || (d.ice && !calls(s) ? link(s) : null);
    if (!p) return;
    if (d.type === 'answer') return inTurn(p, async () => {
      if (p.pc.signalingState !== 'have-local-offer') return;
      await p.pc.setRemoteDescription(d);
      for (const c of p.waiting.splice(0)) await p.pc.addIceCandidate(c).catch(() => {});
    });
    if (d.ice) return inTurn(p, async () => { if (p.pc.remoteDescription) await p.pc.addIceCandidate(d.ice).catch(() => {}); else p.waiting.push(d.ice); });
  }
  function unlink(s) { const p = peers.get(s); if (!p) return; peers.delete(s); p.pc.onconnectionstatechange = null; p.pc.close(); p.sound.srcObject = null; }
  const unlinkAll = () => { for (const s of [...peers.keys()]) unlink(s); };

  // a browser may hold sound back until the page is touched
  const held = new Set();
  function play(a) { a.play().then(() => held.delete(a), (e) => { if (e?.name === 'NotAllowedError') { held.add(a); onTrouble('tap'); } }); }
  const touched = () => { for (const a of [...held]) play(a); };
  addEventListener('pointerdown', touched); addEventListener('keydown', touched);

  /** You're in, and so are they: whoever's turn it is to call, calls. */
  function meet() {
    if (!wish || !states.get(you)?.v?.on) return;
    for (const [s, x] of states) if (s !== you && x.v?.on && !peers.has(s) && calls(s)) offer(s);
  }
  async function begin() {
    if (!wish || !you) return;
    ice = null;
    // (an older room doesn't answer: a while, and then without)
    await new Promise((res) => { iceWait = res; if (!send({ t: 'ice' })) res(); setTimeout(res, 4000); });
    iceWait = null;
    if (wish) tell();
  }

  return {
    handle(type, m) {
      switch (type) {
        case 'welcome':
          unlinkAll(); states.clear(); you = m.you; talking = false; relayed = !!m.relay;
          for (const x of m.peers) states.set(x.s, { pub: x.pub, v: x.v || {}, talk: false });
          states.set(you, { pub: '', v: {}, talk: false });
          if (wish) begin(); else if (hand) tell();
          return changed();
        case 'join': states.set(m.s, { pub: m.pub, v: {}, talk: false }); return;
        case 'leave': unlink(m.s); states.delete(m.s); return;
        case 'gone': unlinkAll(); states.clear(); you = null; return changed();
        case 'v': {
          const x = states.get(m.s);
          if (!x) return;
          const was = JSON.stringify(x.v), v = m.v && typeof m.v === 'object' ? m.v : {}, spoke = x.talk;
          x.v = v; if (m.s !== you) x.talk = !!m.talk && !!v.on;
          if (!v.on) { if (m.s === you) { unlinkAll(); if (wish && !joining) end(); } else unlink(m.s); }
          if (m.s === you && v.on) joining = false;
          meet();
          if (was !== JSON.stringify(v)) changed();
          if (x.talk !== spoke) onTalk(m.s, x.talk);
          return;
        }
        case 'ice': ice = { servers: Array.isArray(m.servers) ? m.servers : [], relay: !!m.relay }; iceWait?.(); return;
        case 'vfull': end(); onTrouble('full', m.max); return changed();
        case 'hushed': if (wish) { end(); changed(); } return;
        case 'rtc': heard(m.s, m.d); return;
      }
    },
    /** Comes in. Throws when a microphone was asked for and there is none (or it isn't allowed): then come in to listen. */
    async join({ mic = true } = {}) {
      if (mic) await openMic();
      if (wish) { wish.mic = mic; tell(); return changed(); }
      wish = { mic }; joining = true;
      changed();
      await begin();
    },
    leave() { if (!wish) return; end(); tell(false); changed(); },
    async setMic(on) {
      if (!wish) return;
      if (on) await openMic(); else if (track) track.enabled = false;
      if (!wish) return end(); // (left while the browser was asking)
      wish.mic = on; if (!on) talk(false); tell(); changed();
    },
    setHand(up) { hand = up; tell(); changed(); },
    of(s) { const x = states.get(s); return { on: !!x?.v?.on, mic: !!x?.v?.mic, hand: x?.v?.hand || 0, talk: !!x?.talk, trouble: !!peers.get(s)?.trouble }; },
    hush() { for (const [s, p] of peers) p.sound.muted = quietFor(states.get(s)?.pub); },
    /** Someone blocked: the line to them ends at once. */
    drop: unlink,
    get on() { return !!wish; }, get ready() { return !!wish && !!states.get(you)?.v?.on; }, get mic() { return !!wish?.mic; }, get hand() { return hand; }, get relay() { return relayed; },
    get lines() { return [...peers.values()].map((p) => p.pc.connectionState); },
    close() { end(); removeEventListener('pointerdown', touched); removeEventListener('keydown', touched); },
  };
  /** Out of the voice here: every line closed and the microphone let go (its light goes out). */
  function end() {
    wish = null; joining = false; unlinkAll(); stopListening(); talking = false;
    const me = states.get(you); if (me) me.talk = false;
    for (const t of mine?.getTracks() || []) { t.onended = null; t.stop(); }
    mine = track = null; held.clear();
  }
}
