/* programs.html: the levels, from programs-data.js. Nothing is saved or sent. */
(() => {
  "use strict";
  const list = window.GARDEN_PROGRAMS, $ = id => document.getElementById(id);
  const make = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
  const money = n => "$" + n.toLocaleString("en-US");
  const note = (label, text) => { const p = make("p"); p.append(make("b", "", label), text); return p; };
  for (const g of list || []) {
    const li = make("li", "p-level"), img = make("img"), main = make("div"), side = make("div", "p-side"), what = make("ul");
    li.id = g.id; img.src = g.img; img.alt = ""; img.loading = "lazy";
    for (const w of g.what) what.append(make("li", "", w));
    main.append(make("p", "p-form", g.price === 0 ? g.line : g.form), make("h3", "", g.name));
    if (g.price !== 0) main.append(make("p", "p-line", g.line)); else main.append(make("p", "p-line", "Free, for as long as you like"));
    main.append(what);
    side.append(make("p", "p-price", g.price === 0 ? "Free" : g.price == null ? "Price being settled" : (g.from ? "From " : "") + money(g.price) + (g.per ? " " + g.per : "")),
      note("A good time for it", g.when), note("Stay where you are if", g.stay));
    const go = make("a", "button" + (g.open ? " primary" : ""), g.open ? (g.price === 0 ? "Ask for a page" : "Ask for a place") : "Tell me when it opens");
    go.href = "join-in.html?way=creator&program=" + encodeURIComponent(g.id);
    go.setAttribute("aria-label", go.textContent + ": " + g.name);
    side.append(go); li.append(img, main, side); $("levels").append(li);
  }
  const say = {
    seed: "Seed would suit you. The five sentences are free and a good first step.",
    root: "Root was made for this. If you’d rather work alone, Seed covers the same ground.",
    bloom: "Bloom may help, if the trouble is messages and payments. If it’s the words, start with Root.",
    grove: "Grove may help you grow. It’s also fine to raise your price, close your list and stay as you are."
  };
  const ways = [...document.querySelectorAll(".p-where .button")];
  for (const b of ways) b.addEventListener("click", () => {
    for (const o of ways) o.setAttribute("aria-pressed", String(o === b));
    document.querySelectorAll(".p-level.here").forEach(n => n.classList.remove("here"));
    const at = $(b.dataset.to);
    $("p-answer").textContent = say[b.dataset.to];
    if (!at) return;
    at.classList.add("here");
    at.scrollIntoView({ block: "center", behavior: matchMedia("(prefers-reduced-motion:reduce)").matches ? "auto" : "smooth" });
  });
  $("p-print").addEventListener("click", () => print());
})();
