/* Today in the Garden: what a corner guide, a HUD or a page can show about today without building its own model.
   window.GardenToday = {
     status(date?)            → { date, phase: 'dawn'|'dusk', dawn: {kept, mood, spoons, card, practice, minutes}, dusk: {…} }
     invitations({ base })    → [{ id, kind, title, line, href, in3d, done }]  gentle, optional, never a streak or a score
     inventory({ base })      → [{ kind, name, line, img, svg, href }]          the familiar, herb, card and pressed flowers
     on(fn)                   → calls fn() whenever any of it may have changed; returns an off() function
   }
   `base` is the path back to the site's root from the page ('' for pages at the root, '../' for world/).
   It only reads what the site already keeps in this browser: Daily Tending (garden-daily-tending-v1), today's invitation
   (quest.js, garden-invitations-v1), the character (ui/character-model.js) and the Herbarium (garden-flower-keepsakes-v1).
   Load quest.js, ui/character-model.js and flower-catalog.js first for the richest answers; each is optional. */
(function () {
  "use strict";
  const DAILY = "garden-daily-tending-v1", INVITES = "garden-invitations-v1", FLOWERS = "garden-flower-keepsakes-v1";
  const read = (k, fallback) => { try { const v = JSON.parse(localStorage.getItem(k)); return v ?? fallback; } catch { return fallback; } };
  const dayKey = (d = new Date()) => [d.getFullYear(), String(d.getMonth() + 1).padStart(2, "0"), String(d.getDate()).padStart(2, "0")].join("-");
  const phaseNow = (d = new Date()) => (d.getHours() < 12 ? "dawn" : "dusk");
  const FIELDS = ["mood", "spoons", "card", "dream", "practice", "minutes", "notes"];

  function entry(date, phase) {
    const e = read(DAILY, {})?.entries?.[`${date}|${phase}`];
    const out = { kept: !!(e && e.savedAt) };
    for (const k of FIELDS) if (k !== "notes" && k !== "dream" && e?.[k]) out[k] = String(e[k]);
    return out;
  }
  function status(date = dayKey()) {
    return { date, phase: phaseNow(), dawn: entry(date, "dawn"), dusk: entry(date, "dusk") };
  }

  function invitations({ base = "" } = {}) {
    const s = status(), list = [], G = window.GardenCharacter, Q = window.GardenQuestModel;
    // Dawn or dusk, whichever this hour belongs to
    const p = s.phase, kept = s[p].kept;
    list.push({ id: `tend-${p}`, kind: "Daily Tending", title: p === "dawn" ? "Dawn tending" : "Dusk tending",
      line: kept ? "Kept today. Nothing more is asked." : p === "dawn" ? "What do you need to feel supported today? One word is a whole page." : "What can you set down before rest? One word is a whole page.",
      href: `${base}tending.html#${s.date}/${p}`, in3d: `${base}world/character.html#tending`, done: kept });
    // the site's own invitation for today, from the rotation in quest.js
    if (Q?.rotation) {
      const r = Q.rotation(new Date()), [id, kind, title, line, href] = r.daily, raw = read(INVITES, {}), done = raw?.day?.key === r.day && Array.isArray(raw.day.done) && raw.day.done.includes(id);
      list.push({ id: `invite-${id}`, kind, title, line, href: base + href, in3d: "", done });
    }
    if (!list.some((x) => x.id === "invite-rest")) list.push({ id: "rest", kind: "Rest", title: "A moment that asks nothing", line: "Sit on the bench in the Quiet Grove, or pause wherever you are.", href: `${base}map.html#room-grove`, in3d: `${base}world/grove.html`, done: false });
    if (G && !G.exists()) list.push({ id: "character", kind: "Your character", title: "Meet yourself in the mirror", line: "Choose a look, a familiar and a name, or none of them.", href: `${base}character.html#edit-profile`, in3d: `${base}world/character.html`, done: false });
    else if (G) { const m = G.read(); if (m.familiar.kind && !m.familiar.name) list.push({ id: "familiar-name", kind: "Your familiar", title: "Give your familiar a name", line: "Only if a name comes to you.", href: `${base}character.html#edit-profile`, in3d: `${base}world/character.html`, done: false }); }
    return list;
  }

  function inventory({ base = "" } = {}) {
    const out = [], G = window.GardenCharacter, F = window.GardenFlowers, s = status();
    if (G) {
      const m = G.read(), fam = G.FAMILIARS.find((f) => f.id === m.familiar.kind);
      if (fam) out.push({ kind: "familiar", name: G.familiarName(m), line: fam.line, img: base + G.familiarArt(fam.id), href: `${base}character.html` });
      if (m.herb) out.push({ kind: "herb", name: m.herb, line: "Carried in your satchel", svg: G.herbSVG(m.herb), href: `${base}character.html` });
      if (m.tarot) out.push({ kind: "card", name: m.tarot, line: "Your own card", svg: G.tarotSVG(m.tarot), href: `${base}character.html` });
    }
    const today = s.dusk.card || s.dawn.card;
    if (today) { const t = G?.TAROT?.find((x) => today.toLowerCase().startsWith(x.toLowerCase())); out.push({ kind: "card", name: today, line: "Today’s card", svg: t ? G.tarotSVG(t) : "", href: `${base}tending.html` }); }
    const flowers = read(FLOWERS, []);
    if (Array.isArray(flowers)) flowers.filter((f) => f && typeof f.flower === "string").sort((a, b) => String(b.date).localeCompare(String(a.date))).slice(0, 12)
      .forEach((f) => out.push({ kind: "flower", name: F?.byId?.[f.flower]?.name ?? "A pressed flower", line: f.title || f.type || "", svg: F?.svg?.(f.flower) ?? "", href: `${base}explore.html#flowers` }));
    return out;
  }

  function on(fn) {
    const run = () => fn();
    const keys = new Set([DAILY, INVITES, FLOWERS, "garden-character-v1"]);
    const storage = (e) => { if (!e.key || keys.has(e.key)) fn(); };
    addEventListener("storage", storage); addEventListener("garden-character", run); addEventListener("garden-tending", run); addEventListener("pageshow", run);
    return () => { removeEventListener("storage", storage); removeEventListener("garden-character", run); removeEventListener("garden-tending", run); removeEventListener("pageshow", run); };
  }

  window.GardenToday = { status, invitations, inventory, on, dayKey, phaseNow };
})();
