(()=>{
"use strict";
const sections={pool:"pool",intuition:"labyrinth",sun:"sun",meditation:"grove",self:"self",daily:"self",moon:"moon",library:"library",booking:"water",reading:"oracle",crypt:"crypt",atlas:"atlas",flowers:"atlas",free:"library",support:"library"};
const places={pool:"Reflection Pool",intuition:"Star Observatory",sun:"Sun Terrace",grove:"Quiet Grove",self:"Tree of Self",moon:"Moon Garden",library:"Wisdom Library",water:"Healing Waters",oracle:"Oracle Nook",crypt:"The Shadow Crypt",atlas:"Personal Atlas",labyrinth:"The Labyrinth"};
const figure=document.getElementById("destination-art"),img=figure.querySelector("img"),back=document.getElementById("return-room"),params=new URLSearchParams(location.search);
const parentSection=params.get("room"),from=params.get("from"),embedded=params.get("embed")==="1"&&window.parent!==window;
document.body.classList.toggle("embedded-practice",embedded);
function update(){
 const section=location.hash.slice(1).split("/")[0]||"self",id=sections[section]||"self";
 const book=location.hash.match(/^#crypt\/(book-(?:boundaries|old-rules|hidden-self))$/);
 const panel=document.getElementById(sections[section]?section:"self");
 if(panel&&figure.parentElement!==panel)panel.prepend(figure);
 // At the starting point of an in-room activity, the same art is already above it.
 figure.hidden=embedded&&section===parentSection;
 if(!figure.hidden){
   img.sizes="(max-width: 620px) 92vw, 950px";
   const asset=book?"crypt-chamber":id==="crypt"?"crypt-statue":id+"-room";
   img.srcset="art/"+asset+"-small.webp 720w, art/"+asset+".webp "+(book?1440:gardenArtWidths[id].room)+"w";
   img.src="art/"+asset+".webp";
   img.alt=book?"The Hidden Chamber’s three reflection books":places[id]+" illustrated interior";
 }else{img.removeAttribute("srcset");img.removeAttribute("src");}
 const returnId=Object.hasOwn(places,from)?from:id;
 back.hidden=embedded||from==="map";
 back.href=book?"crypt-chamber.html#"+book[1]:from==="atlas"?"atlas.html#atlas-features":"map.html#room-"+returnId;
 if(from==="campfire"){
   const via=params.get("via");
   back.href="campfire.html"+(via?"?from="+encodeURIComponent(via):"");
   back.textContent="Back to the fire";back.title="Return to the Campfire";return;
 }
 back.textContent="Back";back.title=book?"Back to the Hidden Chamber":from==="atlas"?"Back to the Personal Atlas":"Back to "+places[returnId];
}
window.addEventListener("hashchange",update);update();
if(location.hash==="#meditation"&&params.get("view")==="breathing")document.querySelector('[data-mode="breathing"]')?.click();
})();
