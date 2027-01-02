/* Gold coins: a small thank-you for the things people do in the Garden, to spend on their den (den.html, world/den.html).
   A plain script, brought onto every page by ui/garden-ui.js. It adds window.GardenCoins:

     balance()                how many coins there are to spend
     find(id)                 a coin hidden in a 3D place: gives 3 the first time, 0 ever after. found(id) asks only.
     give(id, n, why)         gives n coins once for this id (0 if it was given before)
     owns(id) / buy(id, n, name)   what has been brought home; buy is false when there are not enough
     spend(id, n, name)       for something that can be done again (a wish in the well)
     ways({ base })           the ways to earn, each with whether it is done today: for a page to show
     log(n)                   the last things coins came from and went to
     sweep()                  looks at what has been kept, and gives what is due (it runs by itself)
     things()                 { id: how many } of everything brought home (one, or more when a friend gave another)
     free(id), purse()        how many of a thing, and how many coins, are not set aside for a trade
     setAside, letGo, settle, asides, gaveAway       for ui/trading.js only: see "trades" below
     on(fn)                   fn() whenever anything changes; returns an off()

   How it works: nobody else's code has to know about coins. The things people keep already live in this browser
   (Daily Tending, the Herbarium, the pool ...), and sweep() gives coins for each one it has not seen. It looks only at
   whether something was kept, never at what it says. The ledger, `garden-coins-v1`, is a list of what was given and for
   what, and the balance is worked out from it.

   The rules, for anyone adding to this: coins are never sold, never taken away and never run out; there are no streaks
   and nothing is lost by staying away. Letting an intention go is worth the same as its bloom. The words on the page
   promise nothing beyond the den. See docs/DEN-AND-COINS.md. */
(function () {
  "use strict";
  if (window.GardenCoins) return;
  const KEY = "garden-coins-v1", DAY_MOST = 60, FIRST_MOST = 300, WELCOME = 100;
  const HERE = (() => { try { return new URL("..", document.currentScript.src).href; } catch { return ""; } })();
  const parse = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
  const dayKey = (d = new Date()) => [d.getFullYear(), String(d.getMonth() + 1).padStart(2, "0"), String(d.getDate()).padStart(2, "0")].join("-");
  const dayOf = (v) => { if (typeof v !== "string" && typeof v !== "number") return ""; if (/^\d{4}-\d\d-\d\d$/.test(v)) return v; const d = new Date(v); return isNaN(d) ? "" : dayKey(d); };
  const list = (k) => { const v = parse(k, []); return Array.isArray(v) ? v.filter((x) => x && typeof x === "object") : []; };
  const whole = (n) => (Number.isFinite(n) ? Math.max(0, Math.min(1000, Math.round(n))) : 0);
  const TABLE = /^[a-z0-9]{16,24}$/, ID = /^[a-z~][\w|.:~-]{0,90}$/i;

  /* Trades (trade.html, server/src/trades.js). The ledger has two more lists, each by the table's id:
       aside   { g: [things], c: coins, at }              set aside from the moment someone says yes, until the table says what came of it
       trades  { d: day, g: [given], t: [taken], c: coins won or lost, w: with whom }
     Setting aside, letting go and writing down are each one write, and writing the same trade down twice changes nothing. So
     whatever happens to the line or the page, a thing is never lost and never in two hands. */

  // ---- the ledger ----------------------------------------------------------------------------------------------------------
  function read() {
    const v = parse(KEY, null), out = { v: 1, given: {}, spent: [], started: false, trades: {}, aside: {} };
    if (!v || typeof v !== "object") return out;
    out.started = !!v.started;
    for (const [id, g] of Object.entries(v.given && typeof v.given === "object" ? v.given : {})) if (ID.test(id) && Array.isArray(g)) out.given[id] = [whole(+g[0]), String(g[1] ?? "").slice(0, 10)];
    const ids = (a) => (Array.isArray(a) ? [...new Set(a.filter((x) => typeof x === "string" && ID.test(x)))].slice(0, 24) : []), each = (o, f) => { for (const [k, x] of Object.entries(o && typeof o === "object" ? o : {})) if (TABLE.test(k) && x && typeof x === "object") f(k, x); };
    each(v.trades, (k, x) => { out.trades[k] = { d: String(x.d ?? "").slice(0, 10), g: ids(x.g), t: ids(x.t), c: Math.max(-1000, Math.min(1000, Math.round(+x.c) || 0)), w: String(x.w ?? "").slice(0, 40) }; });
    each(v.aside, (k, x) => { if (!out.trades[k]) out.aside[k] = { g: ids(x.g), c: whole(+x.c), at: +x.at || 0 }; });
    // (two Gardens joined can both have bought the same thing: it is paid for once)
    const had = new Set();
    if (Array.isArray(v.spent)) for (const s of v.spent) if (Array.isArray(s) && ID.test(s[0] ?? "") && (/^wish/.test(s[0]) || !had.has(s[0])) && had.add(s[0])) out.spent.push([s[0], whole(+s[1]), String(s[2] ?? "").slice(0, 10), String(s[3] ?? "").slice(0, 60)]);
    return out;
  }
  function write(v) { try { localStorage.setItem(KEY, JSON.stringify(v)); return true; } catch { return false; } }
  const all = (v) => Object.values(v.given).reduce((a, [n]) => a + n, 0) - v.spent.reduce((a, [, n]) => a + n, 0) + Object.values(v.trades).reduce((a, t) => a + t.c, 0);
  const sum = (v) => Math.max(0, all(v) - Object.values(v.aside).reduce((a, x) => a + x.c, 0));
  /* How many of a thing: brought home (again, after giving it away: `id~2`), and what friends gave and took. */
  const base = (id) => id.replace(/~\d+$/, "");
  function count(v) {
    const n = {}, add = (id, k) => { n[id] = (n[id] || 0) + k; };
    for (const [id] of v.spent) if (!/^wish/.test(id)) add(base(id), 1);
    for (const t of Object.values(v.trades)) { for (const id of t.g) add(id, -1); for (const id of t.t) add(id, 1); }
    return n;
  }
  const fns = new Set();
  const tell = () => { for (const f of fns) try { f(); } catch (e) { console.error(e); } try { dispatchEvent(new CustomEvent("garden-coins")); } catch { /* fine */ } };

  // ---- what is worth a thank-you ----------------------------------------------------------------------------------------------
  /* Every thing kept, as { id, n, day, why, once }. `once`: a first time, outside the day's most. */
  function due() {
    const out = [], add = (id, n, day, why, once = false) => out.push({ id, n, day, why, once });
    // (so many of a kind in one day; more are welcome, and simply have no coins)
    const few = (rows, most, each) => { const seen = {}; for (const r of rows) { const d = r.day || "then"; seen[d] = (seen[d] || 0) + 1; if (seen[d] <= most) each(r); } };
    const tending = parse("garden-daily-tending-v1", {});
    for (const [k, e] of Object.entries(tending?.entries ?? {})) if (e?.savedAt && /^\d{4}-\d\d-\d\d\|(dawn|dusk)$/.test(k)) add(`tend-${k.replace("|", "-")}`, 10, k.slice(0, 10), k.endsWith("dawn") ? "your dawn page" : "your dusk page");
    few(list("garden-flower-keepsakes-v1").filter((f) => typeof f.id === "string").map((f) => ({ id: f.id, day: dayOf(f.date) })), 3, (f) => add(`flower-${f.id}`, 5, f.day, "a flower you pressed"));
    few(list("atlas-reflection-pool-v1").filter((m) => m.id && m.title).map((m) => ({ id: m.id, day: dayOf(m.date) })), 3, (m) => add(`moment-${m.id}`, 5, m.day, "a moment you kept in the pool"));
    few(list("garden-star-observations-v1").filter((m) => m.id).map((m) => ({ id: m.id, day: dayOf(m.date) })), 2, (m) => add(`star-${m.id}`, 5, m.day, "a note to the stars"));
    for (const q of list("garden-personal-quests-v1")) if (q.id) { if (q.status === "done") add(`quest-${q.id}`, 10, dayOf(q.completed), "a quest you finished"); }
    const seen = parse("garden-visited-places-v1", []);
    if (Array.isArray(seen)) for (const p of new Set(seen)) if (typeof p === "string") add(`visit-${p}`, 10, "", "a place you found", true);
    const c = parse("garden-character-v1", null);
    if (c && typeof c === "object" && (c.name || c.look || c.familiar?.kind)) add("character", 15, "", "meeting yourself in the mirror", true);
    if (c?.familiar?.name) add("familiar-named", 10, "", "naming your familiar", true);
    if (list("garden-friends-v1").length || Object.keys(parse("garden-friends-v1", {})?.friends ?? {}).length) add("first-friend", 15, "", "your first garden friend", true);
    return out.filter((x) => ID.test(x.id));
  }
  /* Intentions leave no trace when they are let go, so the beds are remembered from one look to the next. */
  function beds(v) {
    const s = parse("garden-intention-plots-v1", null), out = [];
    if (!s || typeof s !== "object") return out;
    const now = (Array.isArray(s.beds) ? s.beds : []).slice(0, 3).map((b) => (b && b.type ? `${b.type}` : "")), was = Array.isArray(v.beds) ? v.beds : null, today = dayKey();
    if (was) now.forEach((b, i) => {
      const n = (kind) => { let k = 0; while (v.given[`${kind}-${today}-${k}`]) k++; return k; };
      if (b && !was[i]) { const k = n("seed"); if (k < 2) { out.push({ id: `seed-${today}-${k}`, n: 8, day: today, why: "an intention you planted" }); v.given[`seed-${today}-${k}`] = [0, today]; } }
      if (!b && was[i]) { const k = n("round"); if (k < 2) { out.push({ id: `round-${today}-${k}`, n: 12, day: today, why: "an intention that came full circle" }); v.given[`round-${today}-${k}`] = [0, today]; } }
    });
    v.beds = now;
    return out;
  }

  let last = "";
  const WATCH = ["garden-daily-tending-v1", "garden-flower-keepsakes-v1", "atlas-reflection-pool-v1", "garden-star-observations-v1", "garden-personal-quests-v1", "garden-visited-places-v1", "garden-character-v1", "garden-friends-v1", "garden-intention-plots-v1"];
  function sweep() {
    let mark = "";
    try { mark = WATCH.map((k) => { const s = localStorage.getItem(k) || ""; let h = s.length; for (let i = 0; i < s.length; i += 1 + (s.length >> 11)) h = (h * 31 + s.charCodeAt(i)) | 0; return h; }).join() + dayKey(); } catch { return 0; }
    if (mark === last) return 0;
    last = mark;
    const v = read(), raw = parse(KEY, null), today = dayKey(), first = !v.started;
    v.beds = raw?.beds;
    const before = JSON.stringify(v), fresh = [...beds(v), ...due().filter((x) => !v.given[x.id])], got = [];
    let room = first ? FIRST_MOST : DAY_MOST - Object.entries(v.given).reduce((a, [id, [n, d]]) => a + (d === today && /^(tend|flower|moment|star|quest|seed|round)-/.test(id) ? n : 0), 0);
    for (const x of fresh) {
      if (!first && x.once) { v.given[x.id] = [x.n, today]; got.push(x); continue; }
      if (room <= 0) { if (first) v.given[x.id] = [0, today]; else if (/^(seed|round)-/.test(x.id)) v.given[x.id] = [0, today]; continue; }   // (the rest waits for another day)
      const n = Math.min(room, x.n);
      v.given[x.id] = [n, today]; room -= n; got.push({ ...x, n });
    }
    v.started = true;
    if (JSON.stringify(v) === before && !first) return 0;
    if (!write(v)) return 0;
    const n = got.reduce((a, x) => a + x.n, 0);
    if (n) { toast(n, first && got.length > 1 ? "for everything you have kept here so far" : got.length === 1 ? `for ${got[0].why}` : `for ${got[0].why}, and more`); tell(); }
    return n;
  }

  function give(id, n, why) {
    if (!ID.test(id)) return 0;
    sweep();
    const v = keepBeds(read());
    if (v.given[id]) return 0;
    v.given[id] = [whole(n), dayKey()];
    if (!write(v)) return 0;
    if (why !== false) toast(whole(n), why ? `for ${why}` : "");
    tell();
    return whole(n);
  }
  const keepBeds = (v) => { const raw = parse(KEY, null); if (Array.isArray(raw?.beds)) v.beds = raw.beds; return v; };
  function take(id, n, name) {
    const v = keepBeds(read()), price = whole(n);
    if (sum(v) < price) return false;
    v.spent.push([id, price, dayKey(), String(name ?? "").slice(0, 60)]);
    if (v.spent.length > 600) { const w = v.spent.filter(([i]) => i.startsWith("wish")); if (w.length > 1) { const all = w.reduce((a, [, k]) => a + k, 0); v.spent = [["wish-before", all, "", "Wishes"], ...v.spent.filter(([i]) => !i.startsWith("wish"))]; } }
    if (!write(v)) return false;
    tell();
    return true;
  }
  let held = { raw: null, n: {} };   // (asked for every thing on a shelf at once, so the last count is remembered)
  const now = () => { let raw = null; try { raw = localStorage.getItem(KEY); } catch { /* none */ } if (raw !== held.raw) held = { raw, n: count(read()) }; return held.n; };
  const owns = (id) => now()[id] > 0;
  function buy(id, n, name) {
    if (owns(id)) return true;
    const had = new Set(read().spent.map(([i]) => i)); let k = 1, as = id; while (had.has(as)) as = `${id}~${++k}`;
    return take(as, n, name);
  }
  const free = (id, but = "") => (now()[id] || 0) - Object.entries(read().aside).reduce((a, [k, x]) => a + (k !== but && x.g.includes(id) ? 1 : 0), 0);
  function purse(but = "") { const v = read(); delete v.aside[but]; return sum(v); }
  /** Sets aside what a yes would give, when it is all there to give. */
  function setAside(table, things, coins) {
    const v = keepBeds(read());
    if (!TABLE.test(table) || v.trades[table] || purse(table) < coins || things.some((id) => free(id, table) < 1)) return false;
    v.aside[table] = { g: things, c: whole(coins), at: Date.now() };
    if (!write(v)) return false;
    tell(); return true;
  }
  function letGo(table) { const v = keepBeds(read()); if (!v.aside[table]) return; delete v.aside[table]; write(v); tell(); }
  /** Writes a made trade down, once. True when it is written (now, or before). */
  function settle(table, { gave, took, coins, who }) {
    const v = keepBeds(read());
    if (v.trades[table]) return true;
    if (!TABLE.test(table)) return false;
    delete v.aside[table]; v.trades[table] = { d: dayKey(), g: gave, t: took, c: coins, w: String(who || "a friend").slice(0, 40) };
    if (!write(v)) return false;
    tell(); return true;
  }

  // ---- the small word that says thank you -------------------------------------------------------------------------------------
  const COIN = '<img class="gcoin" alt="" src="data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 viewBox=%270 0 32 32%27%3E%3Cdefs%3E%3CradialGradient id=%27g%27 cx=%27.36%27 cy=%27.3%27 r=%27.85%27%3E%3Cstop offset=%270%27 stop-color=%27%23fff3c4%27/%3E%3Cstop offset=%27.42%27 stop-color=%27%23f0c55a%27/%3E%3Cstop offset=%271%27 stop-color=%27%23a8701c%27/%3E%3C/radialGradient%3E%3C/defs%3E%3Ccircle cx=%2716%27 cy=%2716%27 r=%2714%27 fill=%27url(%23g)%27/%3E%3Cpath d=%27M16 7.4c1.5 2.7 1.5 4.6 0 6.6-1.5-2-1.5-3.9 0-6.6M16 24.6c-1.5-2.7-1.5-4.6 0-6.6 1.5 2 1.5 3.9 0 6.6M7.4 16c2.7-1.5 4.6-1.5 6.6 0-2 1.5-3.9 1.5-6.6 0M24.6 16c-2.7 1.5-4.6 1.5-6.6 0 2-1.5 3.9-1.5 6.6 0%27 fill=%27%238a5a14%27 opacity=%27.62%27/%3E%3C/svg%3E">';
  let box = null, hide = 0, sum2 = 0;
  function toast(n, why) {
    if (!n || document.hidden || !document.body) return;
    if (!document.getElementById("gcoin-css")) { const l = document.createElement("link"); l.id = "gcoin-css"; l.rel = "stylesheet"; l.href = HERE + "ui/garden-coins.css"; document.head.append(l); }
    if (!box) { box = document.createElement("div"); box.className = "gcoin-toast"; box.setAttribute("role", "status"); }
    if (box.parentNode !== document.body) document.body.append(box);
    sum2 = box.classList.contains("on") ? sum2 + n : n;
    box.innerHTML = COIN;
    const p = document.createElement("p"), b = document.createElement("b");
    b.textContent = sum2 === 1 ? "A gold coin" : `${sum2} gold coins`;
    p.append(b, why ? ` ${why}` : "");
    box.append(p);
    requestAnimationFrame(() => box.classList.add("on"));
    clearTimeout(hide);
    hide = setTimeout(() => box.classList.remove("on"), 4200);
  }

  function ways({ base = "" } = {}) {
    const v = read(), today = dayKey(), has = (re) => Object.entries(v.given).some(([id, [, d]]) => d === today && re.test(id));
    return [
      { id: "tend", name: "Tend your day", line: "A word at dawn, a word at dusk", coins: 10, href: `${base}tending.html`, done: has(/^tend-/) },
      { id: "flower", name: "Press a flower", line: "Keep a moment as a flower", coins: 5, href: `${base}explore.html#flowers`, done: has(/^flower-/) },
      { id: "moment", name: "Leave a moment in the pool", line: "One line is plenty", coins: 5, href: `${base}explore.html#pool`, done: has(/^moment-/) },
      { id: "seed", name: "Plant an intention", line: "And again when it blooms, or when you let it go", coins: 8, href: `${base}intentions.html#plots`, done: has(/^(seed|round)-/) },
      { id: "visit", name: "Find a new place", line: "The first time you step into each one", coins: 10, href: `${base}map.html`, done: has(/^visit-/) },
      { id: "star", name: "Write to the stars", line: "A note at the Observatory", coins: 5, href: `${base}observatory.html`, done: has(/^star-/) },
      { id: "quest", name: "Finish a quest of your own", line: "Any size, in your own words", coins: 10, href: `${base}quests.html`, done: has(/^quest-/) },
      { id: "find", name: "Look for the lost coins", line: "Seven over the 3D Garden each day, and one in your den", coins: 3, href: `${base}world/index.html`, done: Object.entries(v.given).filter(([id, [, d]]) => d === today && /^world-/.test(id)).length >= 7 },
    ];
  }
  const NAMES = [[/^welcome/, "A welcome to your den"], [/^tend-.*dawn$/, "A dawn page"], [/^tend-/, "A dusk page"], [/^flower-/, "A pressed flower"], [/^moment-/, "A moment in the pool"], [/^star-/, "A note to the stars"], [/^quest-/, "A quest finished"], [/^visit-/, "A new place"], [/^character/, "Meeting yourself in the mirror"], [/^familiar/, "Naming your familiar"], [/^first-friend/, "A garden friend"], [/^seed-/, "An intention planted"], [/^round-/, "An intention, full circle"], [/^den-/, "A coin in your den"], [/^world-/, "A coin in the 3D Garden"]];
  function log(n = 12) {
    const v = read();
    return [...Object.entries(v.given).filter(([, [k]]) => k).map(([id, [k, d]]) => ({ day: d, n: k, name: (NAMES.find(([re]) => re.test(id)) || [0, "A gift"])[1] })), ...v.spent.map(([id, k, d, name]) => ({ day: d, n: -k, name: name || id })), ...Object.values(v.trades).filter((t) => t.c).map((t) => ({ day: t.d, n: t.c, name: `A trade with ${t.w}` }))]
      .map((x, i) => [x, i]).sort(([a, i], [b, j]) => b.day.localeCompare(a.day) || j - i).slice(0, n).map(([x]) => x);
  }

  window.GardenCoins = {
    KEY, COIN, sweep, give, owns, ways, log,
    balance: () => sum(read()),
    find: (id) => give(id, 3, "a coin you found"),
    found: (id) => !!read().given[id],
    /** The welcome gift, the first time a den is opened. */
    welcome: () => give("welcome", WELCOME, "coming home"),
    buy,
    things: () => Object.fromEntries(Object.entries(now()).filter(([, n]) => n > 0)),
    free, purse, setAside, letGo, settle,
    asides: () => read().aside,
    trades: () => read().trades,
    gaveAway: (id) => id in now() && now()[id] <= 0,
    spend: (id, n, name) => take(id, n, name),
    on(fn) { fns.add(fn); return () => fns.delete(fn); },
  };
  // ---- looking now and then ----------------------------------------------------------------------------------------------------
  const soon = () => setTimeout(sweep, 350);
  for (const e of ["garden-tending", "garden-character", "garden-friends", "garden-profile"]) addEventListener(e, soon);
  addEventListener("storage", (e) => { if (e.key === KEY) tell(); else if (!e.key || WATCH.includes(e.key)) soon(); });
  document.addEventListener("visibilitychange", () => { if (!document.hidden) soon(); });
  // (a trade that was waiting for an answer when its page closed: ask what came of it, from whichever page comes next)
  const ask = () => { if (!document.hidden && window.parent === window && HERE && Object.keys(read().aside).length) import(HERE + "ui/trading.js").then((m) => m.catchUp()).catch(() => { /* the next page asks again */ }); };
  document.addEventListener("visibilitychange", ask);
  const start = () => { setTimeout(ask, 2500); setTimeout(sweep, 1400); setInterval(() => { if (!document.hidden) sweep(); }, 4000); };
  if (document.readyState === "loading") addEventListener("DOMContentLoaded", start); else start();
})();
