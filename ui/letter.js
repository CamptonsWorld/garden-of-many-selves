/* The Garden Letter: a newsletter sign-up you can drop on any page.

   <form class="g-letter" data-letter="shop"></form>   (data-letter: news, shop or campaign; ticked first)

   Nothing is collected until the team chooses where the list lives. While LETTER.provider is null the form is shown
   for looks only: the field and button are disabled and nothing is sent or kept. To open it, set provider to one of:
     "buttondown": LETTER.action = "https://buttondown.com/api/emails/embed-subscribe/<username>"
                   (Buttondown sends the confirm email itself; each ticked topic becomes a tag)
     "worker":     LETTER.action = "<room server>/letter" (a small list on our own Cloudflare Worker; it still needs
                   a sending service for the confirm email, see docs/SHOP-AND-CAMPAIGN.md)
   The address never touches localStorage. */
(() => {
  "use strict";
  const LETTER = { provider: null, action: "" };

  const TOPICS = [
    ["news", "Garden news", "New places and practices, about once a season."],
    ["shop", "The shop", "When the deck, the box and keepsakes open."],
    ["campaign", "The 2027 campaign", "Launch day and what it’s growing."]
  ];
  const open = () => !!(LETTER.provider && LETTER.action);
  let n = 0;

  function build(form) {
    if (form.dataset.ready) return;
    form.dataset.ready = "1";
    const id = "gl" + (++n);
    const first = form.dataset.letter || "news";
    const title = form.dataset.title || "The Garden Letter";
    const line = form.dataset.line || "A short letter from the Garden when something real is ready. No noise, no sales countdowns.";
    form.noValidate = true;
    form.setAttribute("aria-labelledby", id + "-t");
    form.innerHTML =
      '<div class="gl-head"><svg class="gl-seal" viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="21"/><path d="M14 17h20v14H14z M14 17l10 8 10-8"/><path d="M24 33v6M20 41q4-4 8 0"/></svg>' +
      '<div><p class="eyebrow">' + (open() ? "Stay in touch" : "Opening soon") + '</p><h2 id="' + id + '-t">' + title + '</h2></div></div>' +
      '<p class="gl-line">' + line + '</p>' +
      '<fieldset class="gl-topics"><legend>What would you like to hear about?</legend>' +
      TOPICS.map(([k, name, say]) => '<label><input type="checkbox" name="topic" value="' + k + '"' + (k === first ? " checked" : "") + '><span><b>' + name + '</b><small>' + say + '</small></span></label>').join("") +
      '</fieldset>' +
      '<div class="gl-row"><label class="gl-field"><span class="gl-sr" id="' + id + '-l">Your email</span><input type="email" name="email" autocomplete="email" inputmode="email" placeholder="you@example.com" aria-labelledby="' + id + '-l" required></label>' +
      '<button class="button primary" type="submit">Send me the letter</button></div>' +
      '<label class="gl-hp" aria-hidden="true">Leave this empty<input type="text" name="website" tabindex="-1" autocomplete="off"></label>' +
      '<p class="gl-fine">' + (open()
        ? "We’ll email once to check it’s you. Leave any time with one click. Your address is only used for the letter, and never sold or shared."
        : "The list isn’t open yet, so nothing you type here is sent or kept. Check back soon.") + '</p>' +
      '<p class="gl-done" role="status" aria-live="polite"></p>';
    if (!open()) {
      form.classList.add("gl-closed");
      form.querySelectorAll("input,button").forEach(el => { el.disabled = true; });
    }
    form.addEventListener("submit", e => send(e, form));
  }

  async function send(e, form) {
    e.preventDefault();
    const done = form.querySelector(".gl-done");
    if (!open()) return;
    const email = form.email.value.trim();
    const topics = [...form.querySelectorAll('[name="topic"]:checked')].map(x => x.value);
    if (form.website.value) return;                       // a bot filled the hidden field
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { done.textContent = "That address doesn’t look quite right. Try once more?"; form.email.focus(); return; }
    if (!topics.length) { done.textContent = "Pick at least one thing to hear about."; return; }
    const btn = form.querySelector("button[type=submit]");
    btn.disabled = true; done.textContent = "Sending…";
    try {
      let res;
      if (LETTER.provider === "buttondown") {
        const body = new FormData();
        body.append("email", email);
        topics.forEach(t => body.append("tag", t));
        res = await fetch(LETTER.action, { method: "POST", body, mode: "no-cors" });
      } else {
        res = await fetch(LETTER.action, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email, topics }) });
        if (!res.ok) throw new Error(res.status);
      }
      form.classList.add("gl-sent");
      done.textContent = "Thank you. Look for a short email to check it’s you; the letter starts once you say yes.";
      form.email.value = "";
    } catch (_) {
      done.textContent = "The letter didn’t go through. Nothing was kept. Try again in a little while?";
    } finally { btn.disabled = false; }
  }

  const run = () => document.querySelectorAll("form.g-letter").forEach(build);
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", run); else run();
  window.GardenLetter = { build, isOpen: open };
})();
