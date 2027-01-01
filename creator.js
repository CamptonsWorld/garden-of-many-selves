// Draws a creator page (<main data-creator="dani">) or the founders page (<main data-founders>) from creators-data.js.
(() => {
  const main = document.querySelector("main"), out = '<i class="i-out" aria-hidden="true"></i>';
  const ext = (href) => (/^https:/.test(href) ? ' target="_blank" rel="noopener"' : "");
  const insta = (c) => `<a class="button" href="https://www.instagram.com/${c.instagram}/" target="_blank" rel="noopener" aria-label="${c.short} on Instagram, @${c.instagram}"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="4" width="16" height="16" rx="4.6"/><circle cx="12" cy="12" r="3.7"/><path d="M16.6 7.4h.01"/></svg>@${c.instagram}</a>`;
  const site = (c) => (c.site ? `<a class="button" href="${c.site.href}" target="_blank" rel="noopener">${c.site.text}${out}</a>` : "");

  const offer = (o) => `<li class="c-card"><img src="${o.img}" alt="${o.alt}"${o.at ? ` style="object-position:${o.at}"` : ""} loading="lazy"><div class="c-body"><h3>${o.name}</h3><p>${o.line}</p>
    <dl>${o.facts.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join("")}</dl>
    <a class="button" href="${o.href}" target="_blank" rel="noopener">${o.cta}${out}</a></div></li>`;
  const work = (w) => `<li><a class="c-card c-work" href="${w.href}"${ext(w.href)}><img src="${w.img}" alt=""${w.at ? ` style="object-position:${w.at}"` : ""} loading="lazy"><span class="c-body"><b>${w.name}${ext(w.href) ? out : ""}</b><span>${w.line}</span></span></a></li>`;

  function person(c) {
    const pic = c.figure
      ? `<div class="c-pic"><div class="c-arch"><img src="${c.figure.behind}" alt=""></div><img class="c-figure" src="${c.figure.src}" alt="${c.figure.alt}"></div>`
      : `<div class="c-pic"><div class="c-arch"><img src="${c.photo.src}" alt="${c.photo.alt}"></div></div>`;
    return `<section class="c-hero" aria-labelledby="c-name">${pic}<div class="c-words"><p class="eyebrow">${c.role}</p><h1 id="c-name">${c.name}</h1><p class="c-line">${c.line}</p>
      ${c.about.map((p) => `<p>${p}</p>`).join("")}
      <div class="c-acts">${c.main ? `<a class="button primary" href="${c.main.href}">${c.main.text}</a>` : ""}${insta(c)}${site(c)}</div></div></section>`
      + (c.offers ? `<section class="c-band" id="offers" aria-labelledby="c-offers"><h2 id="c-offers">${c.offersTitle}</h2><p class="c-lead">${c.offersLine}</p><ul class="c-grid">${c.offers.map(offer).join("")}</ul>
      <p class="c-fine">Times and prices are from ${c.short}’s store on ${c.checked}. The store always has the current ones. ${c.fine}</p></section>` : "")
      + (c.works ? `<section class="c-band" aria-labelledby="c-works"><h2 id="c-works">${c.worksTitle}</h2><ul class="c-grid">${c.works.map(work).join("")}</ul></section>` : "");
  }

  const founders = () => `<section class="c-founders" aria-labelledby="c-name"><h1 id="c-name">The founders</h1><p class="c-line">Two people behind the Garden, and where to find them.</p>
    <ul>${FOUNDERS.map((id) => CREATORS[id]).map((c) => `<li class="c-card c-founder"><img src="${c.face}" alt=""><div><h2>${c.short}</h2><p>${c.role}</p>
      <div class="c-acts"><a class="button" href="${c.page}" aria-label="Visit ${c.short}’s page">Visit page</a>${insta(c)}${site(c)}</div></div></li>`).join("")}</ul></section>`;

  main.innerHTML = "founders" in main.dataset ? founders() : person(CREATORS[main.dataset.creator]);
  if (location.hash === "#offers") document.getElementById("offers")?.scrollIntoView();
})();
