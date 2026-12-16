(()=>{
"use strict";
const data=window.GardenShadowBooks;
const $=id=>document.getElementById(id);
const spots=$("book-hotspots"),list=$("book-list"),tip=$("book-preview"),reading=$("book-reading"),back=$("chamber-back");
const positions={"book-boundaries":[21,60],"book-old-rules":[49,59],"book-hidden-self":[79,59]};
let selected=null, lastControl=null;
const elements=new Map();
function showTip(button,book){
 tip.replaceChildren();
 const name=document.createElement("strong"),description=document.createElement("span");
 name.textContent=book.title;description.textContent=book.preview;tip.append(name,description);tip.hidden=false;
 const r=button.getBoundingClientRect(),w=tip.offsetWidth,h=tip.offsetHeight;
 tip.style.left=Math.max(8,Math.min(innerWidth-w-8,r.left+(r.width-w)/2))+"px";
 tip.style.top=(r.top-h>8?r.top-h-8:Math.min(innerHeight-h-8,r.bottom+7))+"px";
}
function hideTip(){tip.hidden=true;}
function openBook(key,control){
 lastControl=control;
 if(location.hash==="#"+key)render(true);
 else location.hash=key;
}
for(const [key,book] of Object.entries(data)){
 const [x,y]=positions[key],spot=document.createElement("button"),item=document.createElement("button");
 spot.type=item.type="button";spot.className="object-spot book-glow";item.className="object-choice";
 spot.style.setProperty("--x",x);spot.style.setProperty("--y",y);spot.style.setProperty("--spot-w","13%");spot.style.setProperty("--spot-h","21%");
 spot.setAttribute("aria-label",book.title+": "+book.preview);spot.setAttribute("aria-controls","book-reading");item.setAttribute("aria-controls","book-reading");
 spot.addEventListener("pointerenter",event=>{if(event.pointerType!=="touch")showTip(spot,book);});
 spot.addEventListener("pointerleave",hideTip);spot.addEventListener("focus",()=>showTip(spot,book));spot.addEventListener("blur",hideTip);
 const body=document.createElement("span"),title=document.createElement("strong"),hint=document.createElement("small");
 title.textContent=book.title;hint.textContent=book.preview;body.append(title,hint);item.append(body);
 spot.onclick=()=>openBook(key,spot);item.onclick=()=>openBook(key,item);spots.append(spot);list.append(item);elements.set(key,[spot,item]);
}
function render(moveFocus=false){
 hideTip();
 const key=location.hash.slice(1),book=Object.hasOwn(data,key)?data[key]:null;selected=book?key:null;
 for(const [id,buttons] of elements)for(const b of buttons){b.setAttribute("aria-expanded",String(id===selected));b.classList.toggle("room-object-active",id===selected);}
 reading.hidden=!book;
 back.href=book?"#books-title":"map.html#room-crypt";
 if(!book)return;
 $("book-title").textContent=book.title;$("book-prompt").textContent=book.prompt;
 $("book-journal").href="explore.html?from=crypt-chamber#crypt/"+key;
 if(moveFocus){$("book-title").focus({preventScroll:true});reading.scrollIntoView({block:"start"});}
}
back.addEventListener("click",event=>{
 if(!selected)return;
 event.preventDefault();
 const prior=lastControl||elements.get(selected)?.[1];
 history.replaceState(null,"",location.pathname+location.search);
 render();if(prior){prior.focus({preventScroll:true});prior.scrollIntoView({block:"nearest"});}
});
document.addEventListener("keydown",e=>{if(e.key==="Escape")hideTip();});
window.addEventListener("resize",hideTip);window.addEventListener("scroll",hideTip,{passive:true});
window.addEventListener("hashchange",()=>render(true));render();
})();
