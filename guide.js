/* guide.html: the reader for locked guides. The guides are never in this repository. They come from the team's private desk
   (desk/, window.GARDEN_DESK) when a code is right: POST /pass { code } and POST /guide { code, id }.
   The code is kept for this tab only, and never goes in an address. */
(() => {
  "use strict";
  const KEY = "garden-guide-code", $ = id => document.getElementById(id);
  const desk = typeof window.GARDEN_DESK === "string" ? window.GARDEN_DESK.replace(/\/$/, "") : "";
  const make = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
  const say = t => { $("say").textContent = t; };
  const keep = { get: () => { try { return sessionStorage.getItem(KEY) || ""; } catch { return ""; } }, set: v => { try { v ? sessionStorage.setItem(KEY, v) : sessionStorage.removeItem(KEY); } catch {} } };
  let code = "", turn = 0;

  async function ask(path, data) {
    const r = await fetch(desk + path, { method: "POST", headers: { "Content-Type": "text/plain" }, body: JSON.stringify(data), credentials: "omit" });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) throw Object.assign(new Error("desk"), { why: d.error || "off" });
    return d;
  }
  const words = { no: "That code didn’t open anything. Check it for a missing letter, or write to us and we’ll look.", slow: "That’s a lot of tries. Wait a few minutes and try again.", off: "The guides can’t be reached just now. Your code is fine to try again later." };

  // ---- Markdown, only the parts the guides use. Everything goes in as text, never as HTML.
  function inline(into, text) {
    const re = /\*\*(.+?)\*\*|\*(.+?)\*|\[([^\]]+)\]\((https:\/\/[^)\s]+)\)/g;
    let at = 0, m;
    while ((m = re.exec(text))) {
      if (m.index > at) into.append(text.slice(at, m.index));
      if (m[1] != null) inline(into.appendChild(make("strong")), m[1]);
      else if (m[2] != null) inline(into.appendChild(make("em")), m[2]);
      else { const a = make("a", "", m[3]); a.href = m[4]; a.target = "_blank"; a.rel = "noopener noreferrer"; into.append(a); }
      at = re.lastIndex;
    }
    if (at < text.length) into.append(text.slice(at));
    return into;
  }
  const cells = l => l.trim().replace(/^\||\|$/g, "").split("|").map(c => c.trim());
  function draw(md, into) {
    const L = md.replace(/\r/g, "").split("\n"), heads = [];
    for (let i = 0; i < L.length;) {
      const l = L[i]; let m;
      if (!l.trim()) { i++; continue; }
      if ((m = /^(#{1,3}) (.+)/.exec(l))) {
        const h = inline(make("h" + m[1].length), m[2]);
        if (m[1].length === 2) { h.id = "part-" + (heads.length + 1); heads.push(h); }
        into.append(h); i++;
      } else if (/^\|/.test(l)) {
        const t = make("table"), box = make("div", "b-wrap"), head = make("thead"), body = make("tbody"), tr = make("tr");
        for (const c of cells(l)) { const th = inline(make("th"), c); th.scope = "col"; tr.append(th); }
        head.append(tr); i++;
        if (/^\|[\s:|-]+\|?$/.test(L[i] || "")) i++;
        for (; i < L.length && /^\|/.test(L[i]); i++) { const r = make("tr"); for (const c of cells(L[i])) r.append(inline(make("td"), c)); body.append(r); }
        t.append(head, body); box.append(t); into.append(box);
      } else if (/^> ?/.test(l)) {
        const q = make("blockquote"), part = [];
        for (; i < L.length && /^>/.test(L[i]); i++) part.push(L[i].replace(/^> ?/, ""));
        for (const p of part) if (p.trim()) q.append(inline(make("p"), p));
        into.append(q);
      } else if (/^- \[ \] /.test(l)) {
        const u = make("ul", "b-check");
        for (; i < L.length && /^- \[ \] /.test(L[i]); i++) { const li = make("li"), lab = make("label"), box = make("input"); box.type = "checkbox"; lab.append(box, inline(make("span"), L[i].slice(6))); li.append(lab); u.append(li); }
        into.append(u);
      } else if (/^- /.test(l)) {
        const u = make("ul");
        for (; i < L.length && /^- (?!\[ \])/.test(L[i]); i++) u.append(inline(make("li"), L[i].slice(2)));
        into.append(u);
      } else if (/^\d+\. /.test(l)) {
        const o = make("ol");
        for (; i < L.length && /^\d+\. /.test(L[i]); i++) o.append(inline(make("li"), L[i].replace(/^\d+\. /, "")));
        into.append(o);
      } else {
        const p = [l]; i++;
        while (i < L.length && L[i].trim() && !/^(#{1,3} |\||>|- |\d+\. )/.test(L[i])) p.push(L[i++]);
        into.append(inline(make("p"), p.join(" ")));
      }
    }
    return heads;
  }

  async function open(id) {
    const mine = ++turn;
    for (const b of $("tabs").children) b.setAttribute("aria-pressed", String(b.dataset.id === id));
    $("paper").replaceChildren(make("p", "", "Opening…")); $("toc").replaceChildren();
    try {
      const g = await ask("/guide", { code, id });
      if (mine !== turn) return;
      $("paper").replaceChildren();
      for (const h of draw(String(g.md || ""), $("paper"))) { const a = make("a", "", h.textContent), li = make("li"); a.href = "#" + h.id; li.append(a); $("toc").append(li); }
      document.title = (g.title || "Your guides") + " · Garden of Many Selves";
      scrollTo(0, 0); $("paper").focus({ preventScroll: true });
    } catch (e) { if (mine !== turn) return; if (e.why === "no") shut(words.no); else $("paper").replaceChildren(make("p", "", words[e.why] || words.off)); }
  }
  function shut(t) { turn++; code = ""; keep.set(""); $("code").value = ""; $("paper").replaceChildren(); $("read").hidden = true; $("gate").hidden = false; say(t || ""); $("code").focus(); }
  async function enter(c) {
    if (!desk) return say("Guides aren’t open yet.");
    say("One moment…");
    try {
      const p = await ask("/pass", { code: c });
      if (!p.guides || !p.guides.length) return say("Your code is right, and your guides aren’t ready yet. We’ll write when they are.");
      code = c; keep.set(c); say("");
      $("tabs").replaceChildren();
      for (const g of p.guides) { const b = make("button", "button", g.title); b.type = "button"; b.dataset.id = g.id; b.addEventListener("click", () => open(g.id)); $("tabs").append(b); }
      $("gate").hidden = true; $("read").hidden = false;
      open(p.guides[p.guides.length - 1].id);
    } catch (e) { if (e.why === "no") keep.set(""); say(words[e.why] || words.off); }
  }
  $("gate-form").addEventListener("submit", e => { e.preventDefault(); const c = $("code").value.trim(); if (c) enter(c); });
  $("close").addEventListener("click", () => shut("Your guides are closed on this device."));
  $("print").addEventListener("click", () => print());
  if (keep.get()) enter(keep.get());
})();
