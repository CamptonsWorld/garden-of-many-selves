/* Opens the trading table (trade.html) over whatever page or 3D place somebody is in. A plain script; adds window.GardenTrade:

     open()                          their friends and the trades that are waiting
     open({ id })                    one table
     open({ pub, name, tell })       lays a table for one person. tell(id) is called once it is laid, so a place where both
                                     are can pass the invitation on (world/src/together/attach.js does)
     invited({ id, name })           a small word that somebody laid a table for them, to open or leave

   The table itself is trade.js; who sits at it and both yeses are server/src/trades.js. */
(function () {
  "use strict";
  if (window.GardenTrade) return;
  const BASE = new URL("..", document.currentScript.src).href;
  let box = null, from = null, tell = null, word = null, hide = 0;
  function css() {
    if (document.getElementById("gtrade-css")) return;
    const l = document.createElement("link"); l.id = "gtrade-css"; l.rel = "stylesheet"; l.href = BASE + "ui/garden-trade.css"; document.head.append(l);
  }
  const el = (tag, props, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
  function open(o = {}) {
    css(); close(); leave(); tell = o.tell || null;
    const q = new URLSearchParams({ embed: "1" });
    if (o.id) q.set("t", o.id); else if (o.pub) { q.set("with", o.pub); if (o.name) q.set("name", o.name); }
    from = document.activeElement; document.exitPointerLock?.();
    const x = el("button", { type: "button", className: "gtrade-x", onclick: close }); x.setAttribute("aria-label", "Close the trade"); x.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
    box = el("aside", { className: "gtrade" }, x, el("iframe", { src: `${BASE}trade.html?${q}`, title: "Trade" })); box.setAttribute("aria-label", "Trade");
    for (const t of ["keydown", "keyup", "pointerdown", "wheel"]) box.addEventListener(t, (e) => { e.stopPropagation(); if (t === "keydown" && e.key === "Escape") close(); });
    box.lastChild.onload = (e) => e.target.contentWindow?.focus();
    document.body.append(box);
  }
  function close() { if (!box) return; box.remove(); box = null; tell = null; from?.focus?.({ preventScroll: true }); }
  function leave() { clearTimeout(hide); word?.remove(); word = null; }
  function invited({ id, name }) {
    if (!/^[a-z0-9]{16,24}$/.test(id || "") || box) return;
    css(); leave();
    const who = el("b", { textContent: String(name || "Someone").slice(0, 40) });
    word = el("div", { className: "gtrade-word" }, el("p", {}, who, " would like to trade with you."), el("button", { type: "button", className: "gbtn", textContent: "Have a look", onclick: () => open({ id }) }), el("button", { type: "button", className: "gbtn quiet", textContent: "Not now", onclick: leave }));
    word.setAttribute("role", "status"); document.body.append(word); hide = setTimeout(leave, 60000);
  }
  addEventListener("message", (e) => {
    if (e.origin !== location.origin || !box || e.source !== box.lastChild.contentWindow || !e.data || typeof e.data !== "object") return;
    if (e.data.trade === "close") close();
    if (e.data.trade === "laid" && tell) { tell(e.data.id); tell = null; }
  });
  window.GardenTrade = { open, close, invited };
})();
