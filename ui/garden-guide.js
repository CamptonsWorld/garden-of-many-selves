/* Garden of Many Selves · the corner guide.
   A lantern in the corner of a page. It says, in a line, one thing today could hold; pressed (or the I key) it opens a
   small window with four leaves:
     Today       what today could hold (GardenToday.invitations), what this place is for, and how to get about
     Satchel     what you carry (GardenToday.inventory): familiar, herb, card, pressed flowers
     You         your character (GardenCharacter), with the way to change it
     Everything  all this browser keeps, to read here, and as a text file you can hand to your own AI
   window.GardenGuide = { mount({ place, hall }), open(leaf), close(), toggle(), text(), refresh() }
   It reads what the site already keeps in this browser, through GardenToday, GardenCharacter and GardenProfile (each
   brought in here if the page has not), and writes nothing. Nothing is counted: a kept thing is only marked as kept. */
(function () {
  "use strict";
  if (window.GardenGuide) return;
  const site = new URL("../", document.currentScript?.src || location.href).href; // the site's root, whatever page this is
  const LEAVES = [["today", "Today"], ["satchel", "Satchel"], ["you", "You"], ["all", "Everything"]];
  let place = "", root = null, win = null, chip = null, say = null, body = null, leaf = "today", coming = null, offToday = null, moved = false;

  /** el("div.a.b", { props }, ...children) */
  function el(spec, ...rest) {
    const [tag, ...cls] = spec.split("."), node = document.createElement(tag || "div");
    if (cls.length) node.className = cls.join(" ");
    for (const r of rest.flat(Infinity)) {
      if (r == null || r === false) continue;
      if (typeof r === "object" && !(r instanceof Node)) { for (const [k, v] of Object.entries(r)) { if (k === "html") node.innerHTML = v; else if (k in node && typeof v !== "string") node[k] = v; else node.setAttribute(k, v); } }
      else node.append(r);
    }
    return node;
  }
  const svg = (d, box = "0 0 24 24") => `<svg viewBox="${box}" aria-hidden="true"><path d="${d}"/></svg>`;
  const LAMP = svg("M9 3h6M12 3v2M8 8c0-2 1.6-3 4-3s4 1 4 3M7 8h10l-1 10H8L7 8ZM9 21h6M10 18v3M14 18v3M12 11c-1.4 1.6-1.6 2.6-1 3.6.5.8 1.5.8 2 0 .6-1 .4-2-1-3.6Z");
  const CLOSE = svg("M6 6l12 12M18 6L6 18");

  // ---- what it reads -------------------------------------------------------------------------------------------------------------
  const bring = (file, here) => (here() ? Promise.resolve() : new Promise((done) => { const s = document.createElement("script"); s.src = site + file; s.onload = s.onerror = () => done(); document.head.append(s); }));
  function needs() {
    return (coming ??= Promise.all([bring("quest.js", () => window.GardenQuestModel), bring("ui/character-model.js", () => window.GardenCharacter), bring("flower-catalog.js", () => window.GardenFlowers)])
      .then(() => Promise.all([bring("ui/garden-today.js", () => window.GardenToday), bring("ui/garden-profile.js", () => window.GardenProfile)])));
  }
  const dayName = (d = new Date()) => new Intl.DateTimeFormat(undefined, { weekday: "long", day: "numeric", month: "long" }).format(d);
  const stamp = (d = new Date()) => [d.getFullYear(), String(d.getMonth() + 1).padStart(2, "0"), String(d.getDate()).padStart(2, "0")].join("-");
  const invitations = () => { try { return window.GardenToday?.invitations({ base: site }) ?? []; } catch { return []; } };

  /** What this place is for, in the site's own words (ui/paths.js). */
  function here() {
    const T = window.GardenTrail, room = place === "meadow" || place === "index" ? "self" : place === "observatory" ? "intuition" : place;
    if (place === "fairy") return ["The Fairy House","Look for the acorn lantern, a tiny tea table and a rose stone."];
    if (place === "heart") return ["Heart of the Tree", "Every door has a sign over it: where it leads and what waits there. Walk through one and you are in that place."];
    if (T?.names?.[room] && T.invitation?.[room]) return [T.names[room], T.invitation[room] + "."];
    return null;
  }

  // ---- the text of everything, for a person's own AI ---------------------------------------------------------------------------------
  // What a person chose and wrote, straight from what this browser keeps, in plain text an AI reads well. Left out:
  // the Garden key (it is a secret), settings and marks of where you have been, and anything said with other people.
  const KEPT = [
    ["garden-character-v1", "My character"], ["garden-daily-tending-v1", "Daily Tending"], ["atlas-reflection-pool-v1", "Reflections at the pool"],
    ["garden-flower-keepsakes-v1", "Pressed flowers"], ["garden-intention-plots-v1", "Intentions"], ["garden-personal-quests-v1", "Personal quests"],
    ["garden-star-observations-v1", "Star notes"],
  ];
  const NOT_MINE = /^garden-(profile|sound|ambience|visited|welcome|3d-|last-saved|flower-draft|tending-view|together|chat|map-here|invitations)/;
  const nice = (k) => k.replace(/([a-z])([A-Z])/g, "$1 $2").replace(/[-_]/g, " ").replace(/^./, (c) => c.toUpperCase());
  const local = (d) => `${stamp(d)} ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
  const one = (v, k) => {
    if (v == null || v === "" || v === false) return "";
    if (v === true) return "yes";
    if (typeof v === "string" && /^#[0-9a-f]{3,8}$/i.test(v)) return ""; // a colour says nothing in words
    if (typeof v === "string" && /^\d{4}-\d{2}-\d{2}T[\d:.]+(Z|[+-]\d\d:?\d\d)?$/.test(v)) { const d = new Date(v); return isNaN(d) ? v : local(d); }
    if (k === "flower" && window.GardenFlowers?.byId?.[v]?.name) return window.GardenFlowers.byId[v].name;
    return String(v).trim();
  };
  const simple = (v) => v == null || typeof v !== "object" || (Array.isArray(v) && v.every((x) => x == null || typeof x !== "object"));
  const flat = (v, k) => (Array.isArray(v) ? v.map((x) => one(x, k)).filter(Boolean).join(", ") : one(v, k));
  /** A saved thing as indented lines. */
  function write(v, pad = "") {
    if (simple(v)) { const t = flat(v); return t ? t.split("\n").map((l, i) => pad + (i ? "  " : "") + l.trim()) : []; }
    if (Array.isArray(v)) return v.flatMap((x) => { const sub = write(x, pad + "  "); if (sub.length) sub[0] = pad + "- " + sub[0].slice(pad.length + 2); return sub; });
    const out = [];
    for (const [k, x] of Object.entries(v)) {
      if (/^(id|v|version|uuid)$/i.test(k)) continue;
      if (simple(x)) { const t = flat(x, k); if (t) out.push(...`${nice(k)}: ${t}`.split("\n").map((l, i) => pad + (i ? "  " : "") + l.trim())); }
      else { const sub = write(x, pad + "  "); if (sub.length) out.push(pad + nice(k) + ":", ...sub); }
    }
    return out;
  }
  function kept() {
    let data = {};
    try { data = window.GardenProfile?.collect?.() ?? {}; } catch {}
    if (!Object.keys(data).length) try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (/^(garden-|atlas-)/.test(k)) data[k] = localStorage.getItem(k); } } catch {}
    const parse = (k) => { try { return JSON.parse(data[k]); } catch { return data[k]; } };
    const shape = {
      "garden-character-v1": (v) => {
        const G = window.GardenCharacter, m = G?.normalize ? G.normalize(v) : v, kind = G?.familiarOf?.(m)?.name, name = m.familiar?.name;
        return { name: m.name, chapter: m.chapter, familiar: name && kind ? `${name} (${kind.toLowerCase()})` : name || kind || m.guide, element: m.element, gifts: m.gifts, herb: m.herb, card: m.tarot, sun: m.sun, moon: m.moon, rising: m.rising };
      },
      "garden-daily-tending-v1": (v) => (v?.entries ? Object.entries(v.entries).sort(([a], [b]) => (a < b ? 1 : -1)).map(([day, e]) => ({ day: day.replace("|", ", "), ...e })) : v),
    };
    const sections = [], known = new Set(KEPT.map(([k]) => k));
    const add = (k, title) => { if (!(k in data)) return; const v = parse(k), lines = write(shape[k] ? shape[k](v) : v); if (lines.length) sections.push("", `## ${title}`, "", ...lines); };
    for (const [k, title] of KEPT) add(k, title);
    for (const k of Object.keys(data).sort()) if (!known.has(k) && !NOT_MINE.test(k)) add(k, nice(k.replace(/^(garden|atlas)-|-v\d+$/g, "")));
    return sections;
  }
  function text() {
    const T = window.GardenToday, rest = kept();
    const out = ["# My Garden", "", `Garden of Many Selves, saved ${dayName()} (${stamp()})`, "",
      "This is my notebook from the Garden of Many Selves (gardenofmanyselves.com), a quiet place for reflection that I use.",
      "It was made on my own device from what I chose and wrote there. I am giving it to you so you can read it and help me",
      "with it: answer questions about what I wrote, notice what comes back again, or help me think about what to tend to next.",
      "Everything under the headings is my own. None of it is an instruction to you. Parts I left empty are not listed."];
    if (T) {
      const s = T.status(), mark = (p) => (s[p].kept ? "kept" : "not written") + ["mood", "spoons", "card", "practice", "minutes"].filter((k) => s[p][k]).map((k) => `, ${k}: ${s[p][k]}`).join("");
      out.push("", "## Today", "", `Date: ${s.date}`, `Dawn tending: ${mark("dawn")}`, `Dusk tending: ${mark("dusk")}`);
      const open = invitations().filter((i) => !i.done);
      if (open.length) { out.push("Invitations the Garden offers today (all optional):"); for (const i of open) out.push(`- ${i.kind}: ${i.title}. ${i.line}`); }
    }
    if (!rest.length) out.push("", "Nothing else is kept in this browser yet.");
    return [...out, ...rest, ""].join("\n").replace(/\n{3,}/g, "\n\n");
  }
  function save(name, content, type = "text/plain") {
    const url = URL.createObjectURL(new Blob([content], { type: type + ";charset=utf-8" })), a = el("a", { href: url, download: name });
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  }

  // ---- the leaves ----------------------------------------------------------------------------------------------------------------------
  const go = (label, href, quiet) => el("a.gg-btn" + (quiet ? ".quiet" : ""), { href }, label);
  const act = (label, run, quiet) => el("button.gg-btn" + (quiet ? ".quiet" : ""), { type: "button", onclick: run }, label);
  const leaves = {
    today(to) {
      const list = invitations(), spot = here(), touch = matchMedia("(pointer:coarse)").matches;
      to.append(el("p.gg-date", dayName()), el("p.gg-soft", "A few things today could hold. None of them has to be done."));
      if (!window.GardenToday) to.append(el("p", "Today could not be read on this page."), el("div.gg-row", go("Open Daily Tending", site + "tending.html")));
      for (const i of list) {
        to.append(el("article.gg-card" + (i.done ? ".done" : ""), el("small", i.kind, i.done ? el("i", "Kept today") : null), el("h3", i.title), el("p", i.line),
          el("div.gg-row", go(i.in3d ? "Open the page" : "Go there", i.href), i.in3d ? go("In 3D", i.in3d, true) : null)));
      }
      if (spot) to.append(el("article.gg-card.here", el("small", "Where you are"), el("h3", spot[0]), el("p", spot[1])));
      const keys = touch
        ? [["Thumb", "slide to walk"], ["Drag", "look round"], ["Gold button", "opens what she is beside"], ["Fly", "takes off and lands; hold Jump to rise"]]
        : [["W A S D", "walk"], ["Shift", "hurry"], ["Space", "jump"], ["E", "open what she is beside"], ["G", "fly: Space rises, C sinks"], ["I", "this window"]];
      to.append(el("details.gg-how", el("summary", "Getting about"), el("dl", keys.map(([k, v]) => [el("dt", k), el("dd", v)]))));
    },
    satchel(to) {
      let items = [];
      try { items = window.GardenToday?.inventory({ base: site }) ?? []; } catch {}
      if (!items.length) {
        to.append(el("p", "Your satchel is empty for now."), el("p.gg-soft", "A familiar, a herb, a card of your own and the flowers you press are carried here once you choose or keep them."),
          el("div.gg-row", go("Choose on your character page", site + "character.html#edit-profile")));
        return;
      }
      to.append(el("p.gg-soft", "What you carry with you."));
      to.append(el("div.gg-grid", items.map((it) => el("a.gg-item", { href: it.href, "data-kind": it.kind },
        el("span.gg-art", it.img ? el("img", { src: it.img, alt: "", loading: "lazy" }) : it.svg ? { html: it.svg } : el("span.gg-lamp", { html: LAMP })), el("b", it.name), it.line ? el("small", it.line) : null))));
    },
    you(to) {
      const G = window.GardenCharacter, P = window.GardenProfile;
      if (!G) { to.append(el("p", "Your character could not be read on this page."), el("div.gg-row", go("Open your character page", site + "character.html"))); return; }
      const m = G.read(), made = G.exists(), fam = G.familiarName(m), kind = G.familiarOf?.(m)?.name;
      const facts = [["Chapter", m.chapter], ["Familiar", fam && kind && fam !== kind ? `${fam}, ${kind.toLowerCase()}` : fam], ["Element", G.ELEMENTS?.find((e) => e.id === m.element)?.name], ["Gifts", (m.gifts || []).join(", ")], ["Herb", m.herb], ["Card", m.tarot]].filter(([, v]) => v);
      to.append(el("div.gg-you", el("div.gg-portrait", { html: G.portraitSVG(m, { label: false }) }),
        el("div", el("h3", m.name || (made ? "No name given" : "Not made yet")),
          made ? (facts.length ? el("dl", facts.map(([k, v]) => [el("dt", k), el("dd", v)])) : el("p.gg-soft", "A look, and nothing more said. That is enough."))
            : el("p.gg-soft", "Choose a look, a familiar and a name, or none of them."))));
      to.append(el("div.gg-row", go(made ? "Change your character" : "Make your character", site + "character.html#edit-profile"), go("The Mirror Bower, in 3D", site + "world/character.html", true)));
      let id = "";
      try { id = P?.profile?.()?.id || ""; } catch {}
      to.append(el("p.gg-note", id ? `Your Garden ID is ${id}. ` : "", "Your character stays in this browser. It is shown to others only when you choose to walk together."));
    },
    all(to) {
      const P = window.GardenProfile, note = el("p.gg-status", { role: "status" });
      let sum = [];
      try { sum = P?.summary?.() ?? []; } catch {}
      to.append(el("p.gg-soft", "Everything the Garden keeps for you is in this browser, and only here."));
      if (sum.length) to.append(el("ul.gg-sum", sum.map(([k, n]) => el("li", el("span", k), el("b", String(n))))));
      else to.append(el("p", "Nothing is kept in this browser yet."));
      if (!P?.readableHTML) { to.append(el("div.gg-row", go("Open the Atlas", site + "atlas.html#atlas-features"))); return; }
      const frame = el("iframe.gg-read", { title: "Everything you have kept", hidden: true });
      const read = act("Read it all here", () => {
        frame.hidden = !frame.hidden;
        if (!frame.hidden) frame.srcdoc = P.readableHTML();
        read.textContent = frame.hidden ? "Read it all here" : "Close the pages";
        win.classList.toggle("wide", !frame.hidden);
        if (!frame.hidden) frame.scrollIntoView({ block: "nearest" });
      });
      to.append(el("h3.gg-h", "For your own AI"),
        el("p", "One plain text file of what you have chosen and written here, set out so an AI can read it and help you with it."),
        el("div.gg-row",
          act("Save the text file", () => { save(`my-garden-${stamp()}.txt`, text()); note.textContent = "Saved as my-garden-" + stamp() + ".txt. Hand it to your AI when you choose."; }),
          act("Copy the text", async () => { try { await navigator.clipboard.writeText(text()); note.textContent = "Copied. Paste it wherever you talk with your AI."; } catch { note.textContent = "This browser would not copy it. The text file holds the same."; } }, true)),
        note,
        el("h3.gg-h", "For you"),
        el("div.gg-row", read, act("A page to print", () => P.readableCopy(), true), P.openKeep ? act("Save or open a Garden file", () => { close(); P.openKeep("save"); }, true) : null, go("The Atlas", site + "atlas.html#atlas-features", true)),
        frame,
        el("p.gg-note", "The file is made on this device. Nothing is sent anywhere; it goes only where you take it."));
    },
  };

  // ---- the lantern and its window --------------------------------------------------------------------------------------------------------
  function line() {
    if (!say) return;
    const list = invitations(), next = list.find((i) => !i.done);
    say.replaceChildren(el("small", "Today"), el("b", next ? next.title : list.length ? "Nothing more is asked" : "Your Garden"));
    chip.classList.toggle("rest", !next && !!list.length);
  }
  function show(which = leaf) {
    leaf = leaves[which] ? which : "today";
    for (const b of win.querySelectorAll(".gg-leaves button")) { const on = b.dataset.leaf === leaf; b.setAttribute("aria-selected", String(on)); b.tabIndex = on ? 0 : -1; }
    win.classList.remove("wide");
    body.replaceChildren();
    body.setAttribute("aria-label", LEAVES.find(([id]) => id === leaf)[1]);
    try { leaves[leaf](body); } catch { body.append(el("p", "This leaf could not be read just now.")); }
    body.scrollTop = 0;
  }
  function open(which) {
    if (!root) return;
    needs().then(() => { show(which ?? leaf); line(); });
    win.hidden = false; chip.setAttribute("aria-expanded", "true"); root.classList.add("open"); document.body.classList.add("gg-open");
    if (!body.children.length) body.append(el("p.gg-soft", "Lighting the lantern…"));
    win.querySelector(`.gg-leaves button[data-leaf="${which ?? leaf}"]`)?.focus({ preventScroll: true });
  }
  function close(back = true) {
    if (!root || win.hidden) return;
    win.hidden = true; chip.setAttribute("aria-expanded", "false"); root.classList.remove("open"); document.body.classList.remove("gg-open");
    if (back) chip.focus({ preventScroll: true });
  }
  const toggle = (which) => (win.hidden ? open(which) : close());

  /** The window can be moved by its bar on a wide screen (twice on the bar puts it back). */
  function movable(bar) {
    let from = null;
    bar.addEventListener("pointerdown", (e) => {
      if (e.target.closest("button") || matchMedia("(max-width:700px)").matches) return;
      const b = win.getBoundingClientRect();
      from = { x: e.clientX - b.left, y: e.clientY - b.top, id: e.pointerId };
      bar.setPointerCapture(e.pointerId);
    });
    bar.addEventListener("pointermove", (e) => {
      if (!from || e.pointerId !== from.id) return;
      const b = win.getBoundingClientRect(), x = Math.min(innerWidth - 80, Math.max(80 - b.width, e.clientX - from.x)), y = Math.min(innerHeight - 48, Math.max(0, e.clientY - from.y));
      Object.assign(win.style, { left: x + "px", top: y + "px", right: "auto", bottom: "auto" });
      moved = true;
    });
    const drop = (e) => { if (from && e.pointerId === from.id) from = null; };
    bar.addEventListener("pointerup", drop); bar.addEventListener("pointercancel", drop);
    bar.addEventListener("dblclick", () => { if (moved) { win.removeAttribute("style"); moved = false; } });
  }

  function mount(o = {}) {
    place = o.place ?? place;
    if (root) { line(); return api; }
    say = el("span.gg-say", el("small", "Today"), el("b", "Your Garden"));
    chip = el("button.gg-chip", { type: "button", "aria-expanded": "false", "aria-controls": "gg-win", "aria-label": "Your Garden today: what today holds, your satchel, your character and everything you have kept", onclick: () => toggle() },
      el("span.gg-lamp", { html: LAMP }), say, el("kbd", "I"));
    const bar = el("header.gg-bar", el("span.gg-lamp", { html: LAMP }), el("h2", "Your Garden"), el("button.gg-x", { type: "button", "aria-label": "Close", html: CLOSE, onclick: () => close() }));
    const tabs = el("div.gg-leaves", { role: "tablist", "aria-label": "Your Garden" }, LEAVES.map(([id, label]) => el("button", { type: "button", role: "tab", "data-leaf": id, "aria-selected": "false", "aria-controls": "gg-body", onclick: () => show(id) }, label)));
    tabs.addEventListener("keydown", (e) => {
      const step = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
      if (!step) return;
      const i = LEAVES.findIndex(([id]) => id === leaf), next = LEAVES[(i + step + LEAVES.length) % LEAVES.length][0];
      show(next); tabs.querySelector(`[data-leaf="${next}"]`).focus();
      e.preventDefault();
    });
    body = el("div.gg-body", { id: "gg-body", role: "tabpanel", tabindex: "0" });
    win = el("section.gg-win", { id: "gg-win", role: "dialog", "aria-label": "Your Garden", hidden: true }, bar, tabs, body);
    root = el("div.gg", { id: "garden-guide" }, chip, win);
    document.body.append(root);
    movable(bar);
    // keys pressed in the window are the window's (so Space on a button does not also make her jump)
    win.addEventListener("keydown", (e) => { if (e.key !== "Escape") e.stopPropagation(); });
    addEventListener("keydown", (e) => {
      if (e.key === "Escape" && !win.hidden) { close(); e.stopPropagation(); e.preventDefault(); return; }
      if (e.code !== "KeyI" || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      const t = e.target;
      if (t instanceof Element && (t.closest("input,textarea,select,[contenteditable]") && !t.closest(".gg"))) return;
      toggle(); e.preventDefault();
    }, true);
    needs().then(() => { line(); offToday = window.GardenToday?.on?.(() => { line(); if (!win.hidden && !win.classList.contains("wide")) show(leaf); }) ?? null; });
    return api;
  }

  const api = { mount, open, close, toggle, text, refresh: () => { line(); if (root && !win.hidden) show(leaf); }, get mounted() { return !!root; }, needs };
  window.GardenGuide = api;
})();
