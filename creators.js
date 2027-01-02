/* creators.html and creator-samples.html: the sample creators, and how many are in the Cosmic Cafe. */
(() => {
  "use strict";
  const K = window.CreatorKit, S = window.GARDEN_SAMPLES, box = document.getElementById("cr-samples"), stage = document.getElementById("cr-stage");
  const cards = S.map((s) => K.card(s, { href: (stage ? "#" : "creator-samples.html#") + s.id }));
  box.append(...cards);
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
