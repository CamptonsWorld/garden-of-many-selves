/* creators.html and creator-samples.html: the sample creators, and how many are in the Cosmic Cafe. */
(() => {
  "use strict";
  const K = window.CreatorKit, S = window.GARDEN_SAMPLES, box = document.getElementById("cr-samples"), stage = document.getElementById("cr-stage");
  const cards = S.map((s) => K.card(s, { href: (stage ? "#" : "creator-samples.html#") + s.id }));
  box.append(...cards);
  const now = document.getElementById("cr-now");
  if (now) (async () => { // (how many are in the Cafe, never who. If the room can't be reached, the page just doesn't say)
    try {
      const at = (p) => new URL("world/src/together/" + p, location.href).href, [{ ROOMS }, { roomsAddress }] = await Promise.all([import(at("config.js")), import(at("net.js"))]);
      const r = await fetch(roomsAddress(ROOMS).replace(/^ws/, "http") + "/chat?circle=cafe", { signal: AbortSignal.timeout(8000) }), n = (await r.json()).here;
      if (r.ok && n > 0) { now.textContent = n === 1 ? "One person is there now." : n + " people are there now."; now.hidden = false; }
    } catch {}
  })();
  if (!stage) return;
  let view;
  function open(move) {
    const s = S.find((x) => "#" + x.id === location.hash) || S[0];
    cards.forEach((c, i) => { c.classList.toggle("me", S[i] === s); c.setAttribute("aria-current", S[i] === s); });
    view ? view.set(s) : (view = K.stage(stage, s, { theirs: true }));
    view.show("page"); document.getElementById("cr-from").href = "creator-demo.html?from=" + s.id;
    if (move) { stage.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion:reduce)").matches ? "auto" : "smooth", block: "start" }); stage.focus({ preventScroll: true }); }
  }
  cards.forEach((c) => c.addEventListener("click", (e) => { e.preventDefault(); history.replaceState(null, "", c.getAttribute("href")); open(true); }));
  addEventListener("hashchange", () => open(true)); open(!!S.find((x) => "#" + x.id === location.hash));
})();
