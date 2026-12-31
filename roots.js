/* roots.html: fills in what changes (roots-data.js). Everything else on the page is plain HTML. */
(() => {
  "use strict";
  const R = window.GARDEN_ROOTS, $ = id => document.getElementById(id);
  if (!R) return;
  const make = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
  const https = u => typeof u === "string" && /^https:\/\//.test(u);
  const out = (a, href) => { a.href = href; if (https(href)) { a.target = "_blank"; a.rel = "noopener"; } return a; };

  // what's being done
  for (const [state, title] of [["done", "Here now"], ["doing", "Being worked on"], ["next", "Next"]]) {
    const items = R.work.filter(w => w.state === state);
    if (!items.length) continue;
    const box = make("div", "r-soft"), list = make("ul");
    for (const w of items) {
      const li = make("li"), at = w.href ? out(make("a"), w.href) : li;
      at.append(make("b", "", w.what), make("span", "", w.line));
      if (at !== li) li.append(at);
      list.append(li);
    }
    box.append(make("h3", "", title), list);
    $("work").append(box);
  }

  // things to take home
  for (const g of R.goods) {
    const li = make("li", "r-card r-soft"), img = make("img"), body = make("div", "body");
    img.src = g.img; img.alt = ""; img.loading = "lazy";
    body.append(make("span", "r-tag", g.state), make("h3", "", g.name), make("p", "", g.say));
    if (g.href && g.price != null) body.append(out(make("a", "button primary", "See it, $" + g.price), g.href));
    li.append(img, body);
    $("goods").append(li);
  }

  // the share, once it's settled
  if (R.share) {
    const parts = [];
    if (R.share.products) parts.push(R.share.products + "% of everything we sell");
    if (R.share.bookings) parts.push(R.share.bookings + "% of what the Garden earns from bookings");
    if (parts.length) { const line = "The Mission Fund receives " + parts.join(" and ") + "."; $("share-line").textContent = line; $("q-share").textContent = line; }
  }

  // the ledger, once there is something in it
  if (R.ledger.length) {
    const money = n => new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(n);
    const table = make("table"), head = make("tr"), body = make("tbody"), thead = make("thead");
    for (const h of ["Date", "What", "In", "Out", "Receipt"]) { const th = make("th", "", h); th.scope = "col"; head.append(th); }
    for (const e of R.ledger) {
      const tr = make("tr"), receipt = make("td");
      if (https(e.receipt)) receipt.append(out(make("a", "", "See it"), e.receipt));
      tr.append(make("td", "", e.date), make("td", "", e.what), make("td", "", e.way === "in" ? money(e.amount) : ""), make("td", "", e.way === "out" ? money(e.amount) : ""), receipt);
      body.append(tr);
    }
    thead.append(head); table.append(thead, body);
    $("ledger").querySelector("p").replaceWith(table);
    $("q-paid").textContent = R.ledger.some(e => e.way === "out") ? "Yes. Each payment is in the open ledger above, with its receipt." : "Not yet. Gifts have come in, and they’re listed in the open ledger above.";
  }

  // the giving jar, once there is a real, agreed place for gifts to go
  if (https(R.jar.link) && R.jar.who) {
    $("jar-lid").setAttribute("transform", "translate(34 -22) rotate(16 110 40)");
    const tax = R.jar.deductible ? "Gifts may be tax-deductible. Your receipt will say." : "Gifts aren’t tax-deductible.";
    const title = make("h2", "", "Leave a light, if you’d like"), acts = make("div", "r-acts");
    title.id = "jar-title";
    acts.append(out(make("a", "button primary", "Give to the Mission Fund"), R.jar.link));
    $("jar-copy").replaceChildren(make("p", "eyebrow", "The giving jar"), title, make("p", "", "Every gift goes to the Mission Fund and appears in the open ledger below."), make("p", "", R.jar.who + " holds the money. " + tax), acts);
    $("q-tax").textContent = tax;
    document.querySelector(".r-now").textContent = "Dani’s sessions are booked at Dani Downloads, outside the Garden.";
  }
})();
