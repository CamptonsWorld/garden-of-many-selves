/* Draws a creator the way the Garden would show them: their page, their card among others, beside a place, in the Forum, in the
   Cosmic Cafe, and where each of their links goes. Used by creators.html, creator-samples.html and creator-demo.html.
   People type into the demo, so every word goes in as text (never as HTML) and only https links are ever opened. */
(() => {
  "use strict";
  const KINDS = window.GARDEN_KINDS, NEAR = window.GARDEN_NEAR, SAMPLES = window.GARDEN_SAMPLES;
  const h = (sel, ...kids) => { // h("p.cls", "words", node, {attr})
    const [tag, ...cls] = sel.split("."), n = document.createElement(tag || "div"); if (cls.length) n.className = cls.join(" ");
    for (const k of kids.flat(3)) {
      if (k == null || k === false || k === "") continue;
      if (typeof k === "string" || k.nodeType) n.append(k);
      else for (const [a, v] of Object.entries(k)) if (v != null && v !== false) a.startsWith("on") ? n.addEventListener(a.slice(2), v) : n.setAttribute(a, v);
    }
    return n;
  };
  const img = (src, alt = "", cls = "") => h("img" + cls, { src, alt, loading: "lazy", draggable: "false" });
  const LINKS = { // what someone may already have, what its button says, and where visitors would find it
    site: { name: "Website", go: "Visit the website", meet: "A button at the top of your page, and on your card in the directory" },
    shop: { name: "Online shop", go: "Visit the shop", meet: "The button under each thing you sell. People pay you, in your shop" },
    book: { name: "Booking page", go: "Choose a time", meet: "The button under each session. Your own calendar stays in charge" },
    video: { name: "Videos or podcast", go: "Watch and listen", meet: "A button on your page, and a good first topic for the Forum" },
    insta: { name: "Instagram or other social page", go: "Follow along", meet: "A button on your page, for people who’d like to keep up" },
    letter: { name: "Newsletter", go: "Get the letter", meet: "A button on your page. Your list stays yours" }
  };
  const safe = (v) => { let s = String(v || "").trim(); if (!s) return ""; if (!/^[a-z][a-z0-9+.-]*:/i.test(s)) s = "https://" + s; try { const u = new URL(s); return u.protocol === "https:" && u.hostname.includes(".") && !u.username ? u.href : ""; } catch { return ""; } };
  const has = (d) => Object.keys(LINKS).filter((k) => k in (d.links || {}));
  const nearOf = (d) => NEAR[d.near] || NEAR.grove;
  const packImg = (p) => p.img || KINDS[p.kind]?.img || KINDS.thing.img;
  const note = (d) => h("span.ck-tag", d.sample ? "Sample" : "Your demo");

  /** A button that leads to their own place. With no real address (a sample, or an empty box), it only says where it would go. */
  function go(text, url, gold, say) {
    const u = safe(url), cls = ".button" + (gold ? ".primary" : "");
    return u ? h("a" + cls, text, { href: u, target: "_blank", rel: "noopener nofollow" }) : h("button" + cls, text, { type: "button", onclick: () => say?.("On a real page, this button opens your own " + (gold ? "shop or booking page" : "site") + ".") });
  }

  function page(d, o = {}) {
    const H = o.top === false ? ["h2", "h3", "h4"] : ["h1", "h2", "h3"], links = has(d), packs = (d.packs || []).filter((p) => p.name);
    const sells = (p) => d.links?.[p.kind === "session" || p.kind === "class" ? "book" : "shop"] || d.links?.shop || d.links?.book || d.links?.site;
    return h("article.ck-page",
      h("div.ck-sky", { style: `background-image:url("${nearOf(d)[1]}")` }),
      h("section.ck-hero", h("div.ck-arch", img(d.pic || "art/marigold.webp", "")),
        h("div.ck-words", note(d), h("p.ck-role", d.role), h(H[0], d.name || "Your name here"), h("p.ck-line", d.line), h("p", d.about),
          h("div.ck-acts", packs.length ? h("button.button.primary", "See what’s here", { type: "button", onclick: (e) => e.target.closest(".ck-page").querySelector(".ck-offers").scrollIntoView({ behavior: "smooth", block: "start" }) }) : null,
            links.filter((k) => k !== "shop" && k !== "book").map((k) => go(LINKS[k].go, d.links[k], false, o.say))))),
      packs.length ? h("section.ck-offers", h(H[1], "What you can take home or book"),
        h("ul.ck-packs", packs.map((p) => h("li.ck-pack", img(packImg(p)), h("div", h("b", p.name), h("p", p.line), h("p.ck-price", p.price || "Ask", h("small", d.sample || !p.real ? " example price" : "")), go(KINDS[p.kind]?.go || "See more", sells(p), true, o.say)))))) : null,
      h("p.ck-fine", "You’d buy or book on " + (d.name ? d.name + (/s$/.test(d.name) ? "’" : "’s") : "the creator’s") + " own site. The Garden doesn’t take the money."));
  }
  const card = (d, o = {}) => h((o.href ? "a" : "div") + ".ck-card" + (o.me ? ".me" : ""), o.href ? { href: o.href } : null, h("span.ck-cardpic", { style: `background-image:url("${nearOf(d)[1]}")` }, img(d.pic || "art/marigold.webp")),
    h("span.ck-cardwords", h("small", d.role || "What you do"), h("b", d.name || "Your name here"), h("span", d.line), note(d)));
  const others = (d, n = 2) => SAMPLES.filter((s) => s.id !== d.id && s.name !== d.name).slice(0, n);
  const among = (d) => h("div.ck-among", h("h3", "Creators in the Garden"), h("div.ck-cards", card(d, { me: true }), others(d, 3).map((s) => card(s))));
  const place = (d) => h("div.ck-place", { style: `background-image:url("${nearOf(d)[1].replace("-small", "")}")` }, h("p.ck-where", nearOf(d)[0].replace(/^./, (c) => c.toUpperCase())),
    h("div.ck-near", img(d.pic || "art/marigold.webp"), h("span", h("small", "Someone who works near here"), h("b", d.name || "Your name here"), h("span", d.line)), note(d)));
  const topic = (d, mine) => h("div.ck-topic" + (mine ? ".me" : ""), img(d.pic || "art/marigold.webp"), h("div", h("b", mine ? `Hello, I’m ${d.name || "new here"}` : d.hello), mine ? h("p", [d.line, d.about].filter(Boolean).join(" ")) : null,
    mine ? has(d).filter((k) => safe(d.links[k])).slice(0, 1).map((k) => h("span.ck-url", safe(d.links[k]).replace(/^https:\/\/(www\.)?|\/$/g, ""))) : null, h("small", (mine ? "You" : d.name) + " in For creators"), note(d)));
  const forum = (d) => h("div.ck-forum", h("h3", "For creators"), h("p.ck-sub", "Show your website, find people to make things with, and trade what you know."), topic(d, true), others(d).map((s) => topic(s)));
  const line = (d, words, mine) => h("li" + (mine ? ".mine" : ""), mine ? null : img(d.pic), h("div", mine ? null : h("b", d.name), h("p", words)));
  const cafe = (d) => h("div.ck-cafe", h("header", img("art/cove-circle-small.webp"), h("span", h("b", "The Cosmic Cafe"), h("small", "Creators talking shop"))),
    h("ol", others(d).slice(0, 1).map((s) => line(s, s.says)), line(d, d.says || `Hello, I’m ${d.name || "new"}. ${d.line || ""}`, true), others(d).slice(1, 2).map((s) => line(s, "Welcome in. Pull up a chair and tell us what you’re working on."))), h("p.ck-type", "Message the Cosmic Cafe"));
  const links = (d) => h("div.ck-links", h("h3", "Everything you have, joined up"), has(d).length ? h("ul", has(d).map((k) => h("li", h("b", LINKS[k].name), h("i.ck-dots", { "aria-hidden": "true" }), h("span", LINKS[k].meet)))) : h("p", "Tick something you already have, and see where people would find it."),
    h("ul", h("li.soft", h("b", "Your words and pictures"), h("i.ck-dots", { "aria-hidden": "true" }), h("span", "Your page, your card, and a hello in the Forum")), h("li.soft", h("b", "You"), h("i.ck-dots", { "aria-hidden": "true" }), h("span", "The Cosmic Cafe, under your own name and picture"))));

  const VIEWS = [ // here: people can use it today. making: being made. idea: not started
    { id: "page", name: "Your page", their: "Their page", see: "A page of their own, with their pictures and links.", state: "making", say: "Your own page in the Garden, with your pictures and your links.", draw: (d, o) => page(d, { ...o, top: false }) },
    { id: "among", name: "With the others", their: "With the others", see: "Where you’d first see them, looking around.", state: "making", say: "Where someone looking around would first see you.", draw: among },
    { id: "place", name: "Near a place", their: "Near a place", see: "You could meet them beside a painting that suits their work.", state: "idea", say: "Visitors to this painting could find you beside it.", draw: place },
    { id: "forum", name: "In the Forum", their: "In the Forum", see: "They start a topic, and anyone who has joined can answer.", state: "here", say: "Say hello under For creators. Your topic stays, and your link opens.", draw: forum },
    { id: "cafe", name: "In the Cafe", their: "In the Cafe", see: "Creators talk shop in the Cosmic Cafe, inside Garden Chat.", state: "here", say: "The Cosmic Cafe is the creators’ room inside Garden Chat.", draw: cafe },
    { id: "links", name: "All your links", their: "Their links", see: "What they already have, and where you’d meet it.", state: "making", say: "What you already have, and where people would meet it.", draw: links }
  ];
  const STATES = { here: "You can use this now", making: "We’re making this", idea: "An idea for later" };

  /** Tabs over one picture. set(d) draws it again with new words. */
  function stage(el, d, o = {}) {
    let now = o.view || "page";
    const tabs = h("div.ck-tabs", { role: "tablist", "aria-label": o.theirs ? "Where you’d meet them" : "Where you’d be seen" }, VIEWS.map((v) => h("button", o.theirs ? v.their : v.name, { type: "button", role: "tab", id: "ck-t-" + v.id, "aria-controls": "ck-view", onclick: () => show(v.id) })));
    const say = h("p.ck-say"), view = h("div.ck-view", { id: "ck-view", role: "tabpanel", tabindex: "0" }), hint = h("p.ck-toast", { role: "status", hidden: "" });
    let t; const tell = (w) => { hint.textContent = w; hint.hidden = false; clearTimeout(t); t = setTimeout(() => (hint.hidden = true), 3600); };
    tabs.addEventListener("keydown", (e) => { const i = VIEWS.findIndex((v) => v.id === now), n = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: VIEWS.length - 1 }[e.key]; if (n == null) return; e.preventDefault(); show(VIEWS[(n + VIEWS.length) % VIEWS.length].id); tabs.querySelector("[aria-selected=true]").focus(); });
    function draw() {
      const v = VIEWS.find((x) => x.id === now), top = view.scrollTop; view.replaceChildren(v.draw(d, { say: tell })); view.scrollTop = top; view.setAttribute("aria-labelledby", "ck-t-" + now);
      say.replaceChildren(h("b.ck-state", STATES[v.state], { "data-state": v.state }), " " + (o.theirs ? v.see : v.say));
      for (const b of tabs.children) { const on = b.id === "ck-t-" + now; b.setAttribute("aria-selected", on); b.tabIndex = on ? 0 : -1; }
    }
    function show(id) { now = id; draw(); view.scrollTop = 0; const b = tabs.querySelector("[aria-selected=true]"); tabs.scrollTo({ left: b.offsetLeft - 20, behavior: "smooth" }); }
    el.replaceChildren(tabs, say, h("div.ck-frame", view, hint)); draw();
    return { set(next) { d = next; draw(); }, show };
  }
  window.CreatorKit = { h, img, page, card, stage, safe, LINKS, VIEWS, packImg };
})();
