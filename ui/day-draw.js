/* Use the deck already available in this Garden. Only the ordinary name field is journaled. */
(()=>{
 "use strict";
 const field=document.querySelector("#tend-form #card,#dailyForm #dailyCard");
 const button=document.getElementById("shuffle-day");
 if(!field||!button)return;
 const cards=(window.GardenCharacter?.TAROT||[]).map(name=>({name}));
 function shuffle(){
  const pile=cards.slice();
  for(let i=pile.length-1;i>0;i--){
   const j=Math.floor(Math.random()*(i+1));
   [pile[i],pile[j]]=[pile[j],pile[i]];
  }
  return pile;
 }
 function drawArt(face,card){face.innerHTML=window.GardenCharacter.tarotSVG(card.name)}
 if(!cards.length)return;
 const match=()=>cards.find(c=>{
  const v=field.value.trim().toLowerCase(),name=c.name.toLowerCase();
  return v===name||v.startsWith(name+",")||v.startsWith(name+" ");
 });
 button.hidden=false;
 const message=document.getElementById("draw-reading");
 const face=document.getElementById("card-face");
 const render=()=>{
  const card=match(),v=field.value.trim();
  message.textContent=card?[card.name,card.prompt].filter(Boolean).join(" · "):"";
  if(!face)return;
  face.style.padding=card?"0":"";
  face.style.background=card?"none":"";
  if(!card){face.textContent=v?v.slice(0,40):"YOUR CARD";return}
  drawArt(face,card);
  if(/revers/i.test(v))face.firstChild.style.transform="rotate(180deg)";
 };
 const list=document.getElementById("tarot-names");
 if(list)for(const c of cards){const o=document.createElement("option");o.value=c.name;list.append(o)}
 field.addEventListener("input",render);
 field.addEventListener("garden-show-card",render);
 button.onclick=()=>{
  const current=field.value.trim();
  if(current&&!confirm("Replace the card in this entry? Your last save stays the same until you save again."))return;
  const card=shuffle().find(c=>c.name!==match()?.name);
  if(!card)return;
  field.value=card.name;
  field.dispatchEvent(new Event("input",{bubbles:true}));
 };
 render();
})();
