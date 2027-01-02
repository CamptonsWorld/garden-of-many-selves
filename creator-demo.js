/* creator-demo.html: a creator types a little and sees themselves around the Garden. Kept in this browser only
   (garden-creator-demo-v1). Nothing is sent: "Use this in the form" only puts the words in join-in.html's own draft. */
(() => {
  "use strict";
  const K = window.CreatorKit, h = K.h, $ = (id) => document.getElementById(id), KEY = "garden-creator-demo-v1", DRAFT = "garden-take-part-draft";
  const PACKS = window.GARDEN_PACKS, KINDS = window.GARDEN_KINDS, SAMPLES = window.GARDEN_SAMPLES, NEAR = window.GARDEN_NEAR, copy = (x) => JSON.parse(JSON.stringify(x));
  const blank = () => ({ name: "", role: "", line: "", about: "", pic: "", near: "grove", links: {}, packs: copy(PACKS.both.packs) });
  const text = (v, n) => (typeof v === "string" ? v.slice(0, n) : "");
  function clean(x) { // (what was saved may be old, or from someone's Garden file: take only what this page writes)
    const d = blank(); if (!x || typeof x !== "object") return d;
    d.name = text(x.name, 40); d.role = text(x.role, 40); d.line = text(x.line, 90); d.about = text(x.about, 280); if (x.near in NEAR) d.near = x.near;
    if (/^(data:image\/(webp|jpeg|png);base64,[A-Za-z0-9+/=]+|art\/[a-z0-9/-]+\.webp)$/.test(x.pic || "")) d.pic = x.pic;
    for (const k of Object.keys(K.LINKS)) if (x.links && k in x.links) d.links[k] = text(x.links[k], 300);
    if (Array.isArray(x.packs)) d.packs = x.packs.slice(0, 3).map((p) => ({ kind: p?.kind in KINDS ? p.kind : "thing", name: text(p?.name, 40), line: text(p?.line, 90), price: text(p?.price, 16), ...(/^art\/[a-z0-9/-]+\.webp$/.test(p?.img || "") ? { img: p.img } : {}), ...(p?.real ? { real: true } : {}) }));
    return d;
  }
  let d; try { d = clean(JSON.parse(localStorage.getItem(KEY))); } catch { d = blank(); }
  const from = SAMPLES.find((s) => s.id === new URLSearchParams(location.search).get("from"));
  const mine = () => !!(d.name || d.line || d.about);
  if (from && !mine()) d = clean(from);

  const stage = K.stage($("cd-stage"), d);
  let t; function keep() { stage.set(d); clearTimeout(t); t = setTimeout(save, 250); }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(d)); } catch { $("cd-picsay").textContent = "This browser is full, so your demo won’t be here when you come back."; } }
  addEventListener("pagehide", () => { clearTimeout(t); if (mine() || Object.keys(d.links).length) save(); });

  // ---- the boxes
  for (const k of ["name", "role", "line", "about"]) $("f-" + k).oninput = (e) => { d[k] = e.target.value; keep(); };
  for (const [id, [name]] of Object.entries(NEAR)) $("f-near").append(h("option", name.replace(/^the /, ""), { value: id }));
  $("f-near").onchange = (e) => { d.near = e.target.value; keep(); stage.show("place"); };
  const chip = (words, on) => h("button.button", words, { type: "button", onclick: on });
  let sure = 0;
  $("cd-samples").append(...SAMPLES.map((s) => chip(s.role, (e) => {
    if (mine() && !SAMPLES.some((x) => x.name === d.name && x.about === d.about) && sure !== s.id) { sure = s.id; e.target.textContent = "Replace my words?"; setTimeout(() => { sure = 0; e.target.textContent = s.role; }, 4000); return; }
    sure = 0; e.target.textContent = s.role; d = clean(s); fill(); keep(); stage.show("page");
  })));
  $("cd-packs").append(...Object.values(PACKS).map((p) => chip(p.name, () => { d.packs = copy(p.packs); rows(); keep(); stage.show("page"); })));
  function linkRows() {
    $("cd-links").replaceChildren(...Object.entries(K.LINKS).map(([k, l]) => {
      const box = h("input", { type: "checkbox" }), url = h("input", { type: "text", inputmode: "url", maxlength: "300", placeholder: "yourname.com", "aria-label": l.name + " link", autocapitalize: "off", spellcheck: "false" }), bad = h("small", { role: "status" });
      box.checked = k in d.links; url.hidden = !box.checked; url.value = d.links[k] || "";
      const check = () => { const v = url.value.trim(); bad.textContent = v && !K.safe(v) ? (/^http:/i.test(v) ? "Use the address that begins with https." : "That doesn’t look like a web address yet.") : ""; };
      box.onchange = () => { box.checked ? (d.links[k] = url.value) : delete d.links[k]; url.hidden = !box.checked; if (!box.checked) bad.textContent = ""; else { check(); } keep(); stage.show("links"); };
      url.oninput = () => { d.links[k] = url.value; keep(); }; url.onblur = check;
      return h("div.cd-link", h("label.cd-tick", box, h("span", l.name)), url, bad);
    }));
  }
  function rows() {
    $("cd-rows").replaceChildren(...d.packs.map((p, i) => {
      const box = (k, label, max) => { const n = h("input", { maxlength: String(max), "aria-label": `Package ${i + 1}: ${label}`, placeholder: label }); n.value = p[k]; n.oninput = () => { p[k] = n.value; if (k === "price") p.real = true; keep(); }; return n; };
      const kind = h("select", { "aria-label": `Package ${i + 1}: what it is` }, Object.entries(KINDS).map(([id, k]) => h("option", k.name, { value: id }))); kind.value = p.kind; kind.onchange = () => { p.kind = kind.value; delete p.img; keep(); };
      return h("div.cd-pack", box("name", "Name", 40), box("price", "Price", 16), box("line", "One line about it", 90), kind);
    }));
  }
  function fill() { for (const k of ["name", "role", "line", "about"]) $("f-" + k).value = d[k]; $("f-near").value = d.near; $("cd-pic").src = d.pic || "art/marigold.webp"; linkRows(); rows(); }

  // ---- their picture, made small and kept here
  $("cd-pick").onclick = () => $("cd-file").click();
  $("cd-file").onchange = async (e) => {
    const f = e.target.files[0]; e.target.value = ""; if (!f) return;
    try {
      const b = await createImageBitmap(f), k = Math.min(1, 800 / Math.max(b.width, b.height)), c = document.createElement("canvas"); c.width = Math.round(b.width * k); c.height = Math.round(b.height * k);
      c.getContext("2d").drawImage(b, 0, 0, c.width, c.height); let u = c.toDataURL("image/webp", .82); if (!u.startsWith("data:image/webp")) u = c.toDataURL("image/jpeg", .85);
      d.pic = u; $("cd-pic").src = u; $("cd-picsay").textContent = "It isn’t uploaded anywhere."; keep(); stage.show("page");
    } catch { $("cd-picsay").textContent = "That picture wouldn’t open. Try a JPG or PNG."; }
  };

  // ---- the two sides on a phone, the whole page, the form, and starting again
  const sides = document.querySelectorAll("[data-side]:is(button)");
  for (const b of sides) b.onclick = () => { $("cd").dataset.side = b.dataset.side; for (const x of sides) x.setAttribute("aria-pressed", x === b); scrollTo({ top: 0 }); };
  $("cd-full").onclick = () => { $("cd-bigpage").replaceChildren(K.page(d, { say: (w) => { $("cd-close").focus(); $("cd-say").textContent = w; } })); $("cd-big").showModal(); $("cd-big").scrollTop = 0; };
  $("cd-close").onclick = () => $("cd-big").close();
  const words = () => [[d.name, d.role].filter(Boolean).join(": "), d.line, d.about, ...Object.keys(d.links).map((k) => K.LINKS[k].name + (K.safe(d.links[k]) ? ": " + K.safe(d.links[k]) : ""))].filter(Boolean).join("\n").slice(0, 800);
  $("cd-send").onclick = () => {
    if (!mine()) { $("cd-say").textContent = "Write a name or a sentence first."; return; }
    save(); let f = {}; try { f = JSON.parse(sessionStorage.getItem(DRAFT)) || {}; } catch {}
    const had = f.answers?.creator || "", all = had.includes(words()) ? had : [had, words()].filter(Boolean).join("\n\n");
    if (all.length > 800) { $("cd-say").textContent = "The form already has your words in it, and there isn’t room for these too."; return; }
    try { sessionStorage.setItem(DRAFT, JSON.stringify({ ...f, answers: { ...f.answers, creator: all } })); } catch {}
    location.href = "join-in.html?way=creator";
  };
  let clear = 0;
  $("cd-clear").onclick = (e) => { if (!clear) { clear = setTimeout(() => { clear = 0; e.target.textContent = "Clear it and begin again"; }, 4000); e.target.textContent = "Tap again to clear everything"; return; } clearTimeout(clear); clear = 0; e.target.textContent = "Clear it and begin again"; d = blank(); fill(); keep(); try { clearTimeout(t); localStorage.removeItem(KEY); } catch {} };
  fill();
})();
