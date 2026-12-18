(() => {
  "use strict";
  // The back route is restricted to known Garden destinations. Nothing is stored.
  if (new URLSearchParams(location.search).get("from") === "world") {
    const back = document.getElementById("house-back");
    back.href = "world/index.html";
    back.textContent = "Back to the 3D tree";
  }
  const openObject = id => {
    const object = document.getElementById(id);
    if (!object || object.tagName !== "DETAILS") return;
    object.open = true;
    object.querySelector("summary").focus({preventScroll:true});
  };
  document.querySelectorAll(".house-spot").forEach(link => {
    link.addEventListener("click", () => openObject(link.hash.slice(1)));
  });
  addEventListener("hashchange", () => openObject(location.hash.slice(1)));
  if (location.hash) openObject(location.hash.slice(1));
  const words = {
    moth: "The velvet moth arrives wearing a napkin as a cape. It requests a thimble of warm moonlight.",
    frog: "The puddle frog splashes into its seat and asks for a cloud with extra sprinkles.",
    mouse: "The pocket mouse brings a biscuit the size of its own ear. It asks if you’d like half."
  };
  const tea = document.querySelector(".house-tea");
  const guest = document.getElementById("house-guest");
  tea.hidden = false;
  guest.hidden = false;
  tea.addEventListener("click", event => {
    const choice = event.target.closest("button[data-guest]");
    if (!choice || !tea.contains(choice)) return;
    tea.querySelectorAll("button").forEach(button => button.setAttribute("aria-pressed", String(button === choice)));
    guest.textContent = words[choice.dataset.guest];
  });
})();
