/* join-in.html: the form. What is typed waits in this tab until it's sent (sessionStorage), then goes to the desk (desk/).
   This browser keeps the private key to what was sent (garden-take-part-v1), so someone can see it again or take it back. */
(() => {
  "use strict";
  const $ = id => document.getElementById(id), DESK = window.GARDEN_DESK, WAYS = window.GARDEN_WAYS, KEY = "garden-take-part-v1", DRAFT = "garden-take-part-draft", MAX = 3;
  const make = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
  const read = (s, k) => { try { return JSON.parse(s.getItem(k)); } catch { return null; } }, write = (s, k, v) => { try { v == null ? s.removeItem(k) : s.setItem(k, JSON.stringify(v)); } catch {} };
  const ask = async (path, body) => {
    const r = await fetch(DESK + path, { ...(body ? { method: "POST", body: JSON.stringify(body) } : {}), signal: AbortSignal.timeout(15000) });
    const j = await r.json().catch(() => ({})); if (!r.ok) throw Object.assign(new Error(j.error || "down"), { why: j.error || "down" }); return j;
  };
  const began = Date.now(), q = new URLSearchParams(location.search), cards = ["ji", "ji-closed", "ji-done", "ji-mine", "ji-gone"];
  let step = 1, mine = null;
  const d = { ways: [], answers: {}, now: "", help: false, name: "", contact: "", place: "", program: "", ...read(sessionStorage, DRAFT) };
  const sent = () => { const v = read(localStorage, KEY); return Array.isArray(v) ? v.filter(x => x && typeof x.id === "string" && typeof x.key === "string") : []; };

  function show(id) {
    for (const c of cards) $(c).hidden = c !== id;
    $("ji-before").hidden = id !== "ji" || !sent().length;
    scrollTo(0, 0);
    if (id !== "ji") $(id).querySelector("h1").focus({ preventScroll: true });
  }

  // ---- step 1
  const way = q.get("way"); if (WAYS.some(w => w.id === way) && !d.ways.includes(way)) d.ways = [way, ...d.ways].slice(0, MAX);
  if (/^[a-z0-9-]{2,30}$/.test(q.get("program") || "")) d.program = q.get("program");
  for (const w of WAYS) {
    const b = make("button", "ji-way"), words = make("span"); b.type = "button"; b.dataset.way = w.id;
    b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + window.GARDEN_ICONS[w.icon] + '"/></svg>';
    words.append(make("b", "", w.name), make("small", "", w.line)); b.append(words);
    b.onclick = () => {
      if (d.ways.includes(w.id)) d.ways = d.ways.filter(x => x !== w.id);
      else if (d.ways.length < MAX) d.ways.push(w.id);
      else return oops("Three is the most for now. Tap one to let it go.");
      oops(""); paintWays(); keep();
    };
    $("ji-ways").append(b);
  }
  const paintWays = () => { for (const b of $("ji-ways").children) b.setAttribute("aria-pressed", d.ways.includes(b.dataset.way)); };

  // ---- step 2
  function paintAsks() {
    $("ji-asks").replaceChildren(...d.ways.map(id => {
      const w = WAYS.find(x => x.id === id), box = make("div", "ji-field"), l = make("label", "", w.ask), t = make("textarea");
      l.htmlFor = t.id = "ask-" + id; t.rows = 3; t.maxLength = 800; t.value = d.answers[id] || "";
      t.oninput = () => { d.answers[id] = t.value; oops(""); keep(); };
      box.append(l); if (w.hint) { const s = make("small", "ji-hint", w.hint); s.id = "hint-" + id; t.setAttribute("aria-describedby", s.id); box.append(s); }
      box.append(t); return box;
    }));
    $("ji-creative").hidden = !d.ways.some(w => w === "creator" || w === "teacher");
    for (const r of document.getElementsByName("now")) { r.checked = r.value === d.now; r.onchange = () => { d.now = r.value; keep(); }; }
    $("ji-help").checked = d.help; $("ji-help").onchange = e => { d.help = e.target.checked; keep(); };
    $("ji-place-box").hidden = !d.ways.some(w => ["land", "gather", "hands", "partner"].includes(w));
  }
  for (const k of ["name", "contact", "place"]) { const i = $("ji-" + k); i.value = d[k]; i.oninput = () => { d[k] = i.value; oops(""); keep(); }; }
  if (d.program) { // (they came from a program's page: say its name, if that page's list is here)
    const say = () => { const p = (window.GARDEN_PROGRAMS || []).find(x => x.id === d.program); if (!p) return; $("ji-asked").textContent = "You asked about " + p.name + ". We’ll tell you about it when we write back."; $("ji-asked").hidden = false; };
    const s = document.createElement("script"); s.src = "programs-data.js"; s.onload = say; document.head.append(s);
  }
  const keep = () => write(sessionStorage, DRAFT, d);

  // ---- moving along
  function oops(text, at) { $("ji-oops").textContent = text; for (const x of document.querySelectorAll("#ji [aria-invalid]")) x.removeAttribute("aria-invalid"); if (at) { at.setAttribute("aria-invalid", "true"); at.focus(); } }
  function go(n, focus = true) {
    step = n; if (n === 2) paintAsks();
    for (const s of document.querySelectorAll("#ji [data-step]")) s.hidden = Number(s.dataset.step) !== n;
    $("ji-count").textContent = "Step " + n + " of 3"; $("ji").style.setProperty("--step", n); $("ji").dataset.at = n;
    $("ji-back").hidden = n === 1; $("ji-next").textContent = n === 3 ? "Send it" : "Next"; oops("");
    if (focus) { scrollTo({ top: 0, behavior: "instant" }); $("s" + n).focus({ preventScroll: true }); }
  }
  $("ji-back").onclick = () => go(step - 1);
  const WHY = { slow: "We’ve had a lot of forms from this connection today. Please try again tomorrow.", closed: "The form has just closed. What you wrote is still here, so please try again later.", down: "We couldn’t reach the Garden. What you wrote is still here, so please try again in a moment." };
  $("ji").onsubmit = async e => {
    e.preventDefault();
    if (step === 1) return d.ways.length ? go(2) : oops("Choose at least one.");
    if (step === 2) { const empty = d.ways.find(w => !(d.answers[w] || "").trim()); return empty ? oops("Write a few words here, or go back and let this one go.", $("ask-" + empty)) : go(3); }
    if (!d.name.trim()) return oops("What should we call you?", $("ji-name"));
    if (d.contact.trim().length < 3) return oops("How can we write back to you?", $("ji-contact"));
    if (!$("ji-ok").checked) return oops("Please tick the box so we may read this and write back.", $("ji-ok"));
    const b = $("ji-next"); b.disabled = true; b.textContent = "Sending…"; oops("");
    try {
      await new Promise(r => setTimeout(r, began + 3000 - Date.now())); // (the desk takes anything faster for a machine, so a quick person waits a moment)
      const answers = Object.fromEntries(d.ways.map(w => [w, d.answers[w]]));
      const r = await ask("/answer", { ways: d.ways, answers, now: d.now, help: d.help, program: d.program, name: d.name, contact: d.contact, place: $("ji-place-box").hidden ? "" : d.place, ok: true, website: $("ji-website").value, took: Date.now() - began });
      write(localStorage, KEY, [...sent(), { id: r.id, key: r.key, at: Date.now() }].slice(-10)); write(sessionStorage, DRAFT, null);
      $("ji-who").textContent = d.name.trim().split(/\s+/)[0]; mine = r; show("ji-done");
    } catch (err) { oops(WHY[err.why] || WHY.down); }
    b.disabled = false; b.textContent = "Send it";
  };

  // ---- what they sent
  const STATE = { arrived: "It has arrived. Nobody has read it yet.", read: "Someone on the team has read it.", answered: "We’ve written back to you. If you can’t find it, look in your spam folder." };
  async function open(x) {
    try {
      const r = await ask("/mine", { id: x.id, key: x.key }); mine = { id: x.id, key: x.key };
      $("mine-state").textContent = "Sent " + new Date(r.at).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" }) + ". " + STATE[r.state];
      const list = [["You’d like to", r.ways.map(w => WAYS.find(k => k.id === w)?.name).filter(Boolean).join(", ")], ...Object.entries(r.answers).map(([w, a]) => [WAYS.find(k => k.id === w)?.ask, a]), ["Your name", r.name], ["How we reach you", r.contact], ["Your nearest town", r.place]];
      $("mine-list").replaceChildren(...list.filter(l => l[1]).flatMap(([k, v]) => [make("dt", "", k), make("dd", "", v)]));
      $("mine-sure").hidden = true; $("mine-oops").textContent = ""; show("ji-mine");
    } catch (err) {
      if (err.why === "no") { write(localStorage, KEY, sent().filter(s => s.id !== x.id)); $("gone-line").textContent = "We don’t have that answer any more. It was taken back, or its time was up."; return show("ji-gone"); }
      $("ji-oops").textContent = WHY[err.why === "slow" ? "slow" : "down"];
    }
  }
  const latest = () => sent().at(-1);
  $("ji-see").onclick = () => open(mine); $("before-see").onclick = () => open(latest());
  $("mine-link").onclick = async () => {
    const url = location.origin + location.pathname + "#sent=" + mine.id + "." + mine.key;
    try { await navigator.clipboard.writeText(url); $("mine-oops").textContent = "Copied. Anyone with this link can read and remove your answer, so keep it to yourself."; } catch { $("mine-oops").textContent = url; }
  };
  $("mine-remove").onclick = () => { $("mine-sure").hidden = false; $("mine-no").focus(); };
  $("mine-no").onclick = () => { $("mine-sure").hidden = true; $("mine-remove").focus(); };
  $("mine-yes").onclick = async () => {
    try { await ask("/mine/remove", mine); write(localStorage, KEY, sent().filter(s => s.id !== mine.id)); show("ji-gone"); } catch { $("mine-oops").textContent = WHY.down; }
  };

  // ---- arriving
  (async () => {
    paintWays(); go(1, false);
    const m = location.hash.match(/^#sent(?:=([a-z0-9]{10,16})\.([A-Za-z0-9_-]{20,50}))?$/);
    if (m) { history.replaceState(null, "", location.pathname + location.search); const x = m[1] ? { id: m[1], key: m[2] } : latest(); if (x) return open(x); }
    try { show((await ask("/open")).open ? "ji" : "ji-closed"); } catch { show("ji-closed"); }
  })();
})();
