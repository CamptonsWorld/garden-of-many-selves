(() => {
  "use strict";
  // The back route is restricted to known Garden destinations. Nothing is stored.
  if (new URLSearchParams(location.search).get("from") === "world") {
    const back = document.getElementById("house-back");
    back.href = "world/index.html";
    back.textContent = "Back to the 3D tree";
  }
  const openObject = id => {
    if (id === 'fairy-3d') {
      openObject('tea-table');
      document.querySelector('[data-guest="fairy"]').click();
      document.getElementById('tea-table').scrollIntoView({block:'start'});
      return;
    }
    const object = document.getElementById(id);
    if (!object || object.tagName !== "DETAILS") return;
    object.open = true;
    object.querySelector("summary").focus({preventScroll:true});
  };
  document.querySelectorAll(".house-spot").forEach(link => {
    link.addEventListener("click", () => openObject(link.hash.slice(1)));
  });
  addEventListener("hashchange", () => openObject(location.hash.slice(1)));
  const words = {
    fairy: "Fairy Lumina brings a sugar star. She’ll keep it shining until you make a wish.",
    moth: "The velvet moth arrives wearing a napkin as a cape. It requests a thimble of warm moonlight.",
    frog: "The puddle frog splashes into its seat and asks for a cloud with extra sprinkles.",
    mouse: "The pocket mouse brings a biscuit the size of its own ear. It asks if you’d like half."
  };
  const tea = document.querySelector(".house-tea");
  const guest = document.getElementById("house-guest");
  const fairy = document.getElementById("fairy-3d");
  function closeViewer() {
    fairy.querySelector('[data-model-toggle][aria-expanded="true"]')?.click();
  }
  const table = document.getElementById("tea-table");
  table.addEventListener("toggle", () => { if (!table.open) closeViewer(); });
  window.addEventListener("pagehide", closeViewer);
  tea.hidden = false;
  guest.hidden = false;
  tea.addEventListener("click", event => {
    const choice = event.target.closest("button[data-guest]");
    if (!choice || !tea.contains(choice)) return;
    tea.querySelectorAll("button").forEach(button => button.setAttribute("aria-pressed", String(button === choice)));
    guest.textContent = words[choice.dataset.guest];
    fairy.hidden = choice.dataset.guest !== "fairy";
    if (fairy.hidden) closeViewer();
  });
  if (location.hash) openObject(location.hash.slice(1));
})();

// Preserve the tiny playroom. Each saved painting has its own points of interest.
(() => {
 const views={
  door:['art/cohesion/self.webp','From inside the oak, a squirrel peers through the little door.',[[13,39],[27,74],[91,59]]],
  clock:['art/fairy-clock.webp','A winged visitor watches the clockmaker mend a little brass clock.',[[82,19],[63,67],[28,69]]],
  table:['art/fairy-house.webp','The acorn lantern, tiny tea table and rose stone are waiting for you.',[[28,55],[50,69],[73,53]]]
 };
 const box=document.querySelector('.house-art'), image=box.querySelector('img');
 const buttons=[...document.querySelectorAll('[data-picture]')];
 function choose(key){
  const [src,text,points]=views[key];
  image.src=src;image.alt=text;
  box.classList.toggle('table', key==='table');
  document.querySelector('#painting-caption').textContent=text;
  buttons.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.picture===key)));
  box.querySelectorAll('.house-spot').forEach((a,i)=>{
   a.style.setProperty('--x',points[i][0]+'%');
   a.style.setProperty('--y',points[i][1]+'%');
  });
 }
 buttons.forEach(b=>b.onclick=()=>choose(b.dataset.picture));
 choose('door');
})();
