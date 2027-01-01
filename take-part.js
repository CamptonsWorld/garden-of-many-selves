/* take-part.html and projects.html: the cards, from ways-data.js and projects-data.js */
(() => {
  "use strict";
  const $ = id => document.getElementById(id), make = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
  const P = window.GARDEN_PROJECTS || [], LABEL = { here: "Here now", making: "Being made", hope: "Hoped for" };
  const card = p => {
    const li = make("li", "r-card r-soft"), img = make("img"), body = make("div", "body"), acts = make("div", "tp-acts");
    img.src = p.img; img.alt = ""; img.loading = "lazy";
    body.append(make("span", "r-tag", LABEL[p.state]), make("h3", "", p.name), make("p", "", p.line));
    if (p.need) { const n = make("p", "tp-need"); n.append(make("b", "", "You could help: "), p.need); body.append(n); }
    const add = (href, text, main) => { const a = make("a", "button" + (main ? " primary" : ""), text); a.href = href; acts.append(a); };
    if (p.way) add("join-in.html?way=" + p.way, "Join in", p.state !== "here");
    if (p.href) add(p.href, p.go || "See it");
    body.append(acts); li.append(img, body); return li;
  };

  if ($("tp-ways")) for (const w of window.GARDEN_WAYS) {
    const li = make("li", "tp-way r-soft"), pic = make("span", "r-ico"), box = make("details"), sum = make("summary"), go = make("a", "button primary", "Choose this");
    li.id = "way-" + w.id;
    pic.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + window.GARDEN_ICONS[w.icon] + '"/></svg>';
    sum.append("More about it"); go.href = "join-in.html?way=" + w.id; go.setAttribute("aria-label", "Choose this: " + w.name);
    const first = make("p"); first.append(make("b", "", "What happens first: "), w.first);
    box.append(sum, make("p", "", w.about), first);
    const words = make("div", "tp-words"); words.append(make("h3", "", w.name), make("p", "", w.line));
    li.append(pic, words, box, go); $("tp-ways").append(li);
  }
  if ($("tp-now")) $("tp-now").append(...P.filter(p => p.now).map(card));

  if ($("pj-list")) for (const [state, title, line] of [["here", "Here now", "You can use these today."], ["making", "Being made", "We’re working on these. Some pieces are finished and some are still sketches."], ["hope", "Hoped for", "We haven’t started these. The right person could change that."]]) {
    const items = P.filter(p => p.state === state); if (!items.length) continue;
    const band = make("section", "r-band"), head = make("div", "r-head"), ul = make("ul", "r-cards");
    band.id = state; head.append(make("h2", "", title), make("p", "", line)); ul.append(...items.map(card)); band.append(head, ul); $("pj-list").append(band);
  }
})();
