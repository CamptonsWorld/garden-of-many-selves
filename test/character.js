/* My Character: the character sheet and its dressing room. The character itself lives in ui/character-model.js
   (window.GardenCharacter, localStorage "garden-character-v1"); this page only shows it and edits it. */
(()=>{
"use strict";
const places=new Set(["pool","intuition","labyrinth","sun","grove","self","moon","library","water","oracle","crypt"]);
function earned({visits,flowers,personal,period}){
 const list=[];
 if(Array.isArray(visits)&&visits.some(x=>places.has(x)))list.push(["✦","First Footstep","Entered a Garden space.","self"]);
 const kept=Array.isArray(flowers)?flowers.filter(x=>x&&typeof x.id==="string"&&Number.isFinite(Date.parse(x.date))):[];
 if(kept.length)list.push(["✿","A Moment Kept","Pressed a flower in the Herbarium.","atlas"]);
 if(kept.some(x=>x.type==="rest"))list.push(["☾","Rest Matters","Kept a flower for slowing down.","grove"]);
 if(Array.isArray(personal)&&personal.some(x=>x?.kind==="Quest"&&x.status==="done"))list.push(["◇","A Quest of My Own","Marked a personal quest complete.","library"]);
 if(period?.day?.done?.length)list.push(["☀","Daily Invitation","Marked a quest for today.","sun"]);
 if(period?.week?.done?.length)list.push(["◈","Weekly Invitation","Marked a quest for this week.","moon"]);
 return list;
}
if(typeof module!=="undefined"&&module.exports)module.exports={earned};
if(typeof document==="undefined")return;
const G=window.GardenCharacter;if(!G)return;
const $=id=>document.getElementById(id);
const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n};
const read=(key,fallback)=>{try{const v=localStorage.getItem(key);return v===null?fallback:JSON.parse(v)}catch{return fallback}};
const PLACE_NAMES={self:"Tree of Self",grove:"Quiet Grove",pool:"Reflection Pool",moon:"Moon Garden",intuition:"Star Observatory",water:"Healing Waters",sun:"Sun Terrace",library:"Wisdom Library",oracle:"Oracle Nook",crypt:"Shadow Crypt",labyrinth:"The Labyrinth",atlas:"Personal Atlas"};

let model=G.read(),has=G.exists(),draft=null;

/* ------------------------------------------------------------------ the sheet */
function medal(node,fam,glyph){
 node.replaceChildren();node.classList.remove("none");
 if(fam){const img=el("img");img.src=G.familiarArt(fam.id);img.alt="";img.loading="lazy";node.append(img)}
 else{const g=el("span","glyph",glyph||"✦");g.setAttribute("aria-hidden","true");node.append(g)}
}
function renderSheet(){
 const m=model,fam=G.familiarOf(m),famName=G.familiarName(m);
 $("cameo").innerHTML=G.portraitSVG(m);
 document.documentElement.style.setProperty("--glow",m.look.glow+"66");
 const cf=$("cameo-familiar");
 if(fam){cf.classList.remove("none");$("cameo-familiar-img").src=G.familiarArt(fam.id);$("cameo-familiar-img").alt=famName?famName+", "+fam.name.toLowerCase():fam.name}else cf.classList.add("none");
 $("display-name").textContent=m.name||"A Garden wanderer";
 $("display-chapter").textContent=m.chapter||"This chapter is still being written";
 const tags=$("char-tags");tags.replaceChildren();
 const el0=G.ELEMENTS.find(e=>e.id===m.element);
 for(const [i,t] of [[G.signGlyph(m.sun),m.sun&&"Sun in "+m.sun],[el0?"◆":"",el0&&el0.name],[fam?"❦":"",famName&&(fam?famName:m.guide)],["✿",m.herb]]){if(!t)continue;const s=el("span");const ic=el("i",null,i||"✦");ic.setAttribute("aria-hidden","true");s.append(ic,document.createTextNode(t));tags.append(s)}
 // familiar
 if(fam||m.guide){medal($("fam-medal"),fam,"❦");$("fam-name").firstChild.textContent=famName||fam?.name||m.guide;$("fam-kind").textContent=fam?fam.name:"My own familiar";$("fam-line").textContent=fam?fam.line:"A companion of your own description."}
 else{medal($("fam-medal"),null,"?");$("fam-name").firstChild.textContent="No familiar yet";$("fam-kind").textContent="Choose one in the dressing room";$("fam-line").textContent="A companion for this chapter: a fox, an owl, a little gold dragon, a snail who takes its time."}
 // stars
 $("wheel").innerHTML=G.wheelSVG(m);
 const sl=$("stars-list");sl.replaceChildren();
 for(const [k,label] of [["sun","Sun"],["moon","Moon"],["rising","Rising"]]){const li=el("li"),g=el("span","gl",m[k]?G.signGlyph(m[k]):"·");g.setAttribute("aria-hidden","true");const d=el("div");d.append(el("b",null,label),document.createTextNode(m[k]||"Not chosen"));li.append(g,d);sl.append(li)}
 // satchel
 $("herb-art").innerHTML=m.herb?G.herbSVG(m.herb):G.herbSVG("English lavender");$("slot-herb-box").classList.toggle("empty",!m.herb);
 $("slot-herb").textContent=m.herb||"Not chosen";
 const bot=window.GardenBotany?.plants,note=m.herb&&bot&&Object.values(bot).find(p=>p.name===m.herb);
 $("herb-note").textContent=note?note.meaning:m.herb?"":"Pick a herb to carry with you.";
 $("tarot-art").innerHTML=m.tarot?G.tarotSVG(m.tarot):G.tarotSVG("The Star");$("slot-tarot-box").classList.toggle("empty",!m.tarot);
 $("slot-tarot").textContent=m.tarot||"Not chosen";
 // element and gifts
 const seals=$("gift-seals");seals.replaceChildren();
 if(el0){const s=el("div","seal el",el0.name);s.style.setProperty("--c",el0.color);s.title=el0.line;seals.append(s)}
 m.gifts.forEach((g,i)=>{const s=el("div","seal",g);s.style.setProperty("--r",(i%2?4:-5)+"deg");seals.append(s)});
 if(!seals.children.length)seals.append(el("p","muted","No gifts chosen yet. Curiosity, patience, courage: choose up to three in the dressing room."));
 $("character-edit-link").textContent=has?"Edit my character":"Make my character";
 $("clear-character").hidden=!has;
}
function renderBadges(){
 const q=window.GardenQuestModel;
 const state={visits:read("garden-visited-places-v1",[]),flowers:read("garden-flower-keepsakes-v1",[]),personal:read("garden-personal-quests-v1",[]),period:q?.normalize?.(read("garden-invitations-v1",{}),q.rotation(new Date()))};
 const badges=earned(state);$("no-badges").hidden=!!badges.length;
 const ul=$("badges");ul.replaceChildren();
 for(const [symbol,name,why,art] of badges){const li=el("li"),m=el("div","medal");const img=el("img");img.src="ui/thumbs/"+art+"-room.webp";img.alt="";img.loading="lazy";const g=el("span","glyph",symbol);g.style.background="radial-gradient(circle,rgba(16,35,27,.35),rgba(16,35,27,.75))";g.setAttribute("aria-hidden","true");m.append(img,g);li.append(m,el("b",null,name),el("small",null,why));ul.append(li)}
 const visits=new Set(read("garden-visited-places-v1",[]));const row=$("places");row.replaceChildren();
 for(const [id,name] of Object.entries(PLACE_NAMES)){if(id==="atlas")continue;const a=el("a"),m=el("div","medal"+(visits.has(id)?"":" dim"));const img=el("img");img.src="ui/thumbs/"+id+"-room.webp";img.alt="";img.loading="lazy";m.append(img);a.href="map.html#arrive-"+id;a.append(m,document.createTextNode(name));a.setAttribute("aria-label",name+(visits.has(id)?", visited":", not visited yet"));row.append(a)}
}

/* ------------------------------------------------------------------ the dressing room */
const form=$("character-form");
function radio(container,items,get,set,make){
 container.replaceChildren();
 const buttons=items.map(([value,label],i)=>{const b=make(value,label);b.type="button";b.setAttribute("role","radio");b.dataset.value=value;b.setAttribute("aria-label",b.getAttribute("aria-label")||label);
  b.addEventListener("click",()=>{set(value===get()&&container.dataset.optional?"":value);sync()});
  b.addEventListener("keydown",e=>{const k={ArrowRight:1,ArrowDown:1,ArrowLeft:-1,ArrowUp:-1}[e.key];if(!k)return;e.preventDefault();const n=buttons[(i+k+buttons.length)%buttons.length];n.focus();n.click()});
  container.append(b);return b});
 const sync=()=>{const v=get();let any=false;for(const b of buttons){const on=b.dataset.value===v;b.setAttribute("aria-checked",String(on));b.tabIndex=on?0:-1;any||=on}if(!any&&buttons[0])buttons[0].tabIndex=0;preview()};
 container._sync=sync;return sync;
}
const swatch=(value,label)=>{const b=el("button","swatch");b.style.setProperty("--c",value);b.setAttribute("aria-label",label);b.title=label;return b};
function buildDress(){
 for(const [f,list] of [["sun",G.SIGNS],["moon",G.SIGNS],["rising",G.SIGNS],["tarot",G.TAROT]])for(const t of list){const o=el("option",null,(f==="tarot"?"":G.signGlyph(t)+"  ")+t);o.value=t;$("field-"+f).append(o)}
 const L=()=>draft.look,syncs=[];
 syncs.push(radio($("pick-hairStyle"),G.HAIR_STYLES,()=>L().hairStyle,v=>L().hairStyle=v,(v,label)=>{const b=el("button","hair-pick");const mini=el("span","mini");mini.dataset.style=v;b.append(mini,document.createTextNode(label));return b}));
 const names={skin:["Porcelain","Peach","Honey","Caramel","Bronze","Chestnut","Umber"],hair:["Silver","Gold","Copper","Auburn","Chestnut","Dark brown","Black","Lavender","Plum","Sea green"],cloak:["Moss","Fern","Olive","Night blue","Plum","Bark","Deep forest"],scarf:["Plum","Rose","Violet","Clay","Teal","Gold","Cream"],glow:["Candle gold","Dawn","Lilac","Moonlight blue","Meadow","Rose"]};
 for(const k of ["hair","skin","cloak","scarf","glow"])syncs.push(radio($("pick-"+k),G.PALETTE[k].map((c,i)=>[c,names[k][i]||c]),()=>L()[k],v=>L()[k]=v,swatch));
 $("look-glasses").onchange=e=>{L().glasses=e.target.checked;preview()};
 $("look-flowers").onchange=e=>{L().flowers=e.target.checked;preview()};
 const famBox=$("pick-familiar");famBox.dataset.optional="1";
 syncs.push(radio(famBox,G.FAMILIARS.map(f=>[f.id,f.name]),()=>draft.familiar.kind,v=>draft.familiar.kind=v,(v,label)=>{const b=el("button","fam-pick"),m=el("div","medal"),img=el("img");img.src=G.familiarArt(v);img.alt="";img.loading="lazy";m.append(img);b.append(m,el("b",null,label));b.title=G.FAMILIARS.find(f=>f.id===v).line;return b}));
 const herbBox=$("pick-herb");herbBox.dataset.optional="1";
 syncs.push(radio(herbBox,G.HERBS.map(h=>[h,h]),()=>draft.herb,v=>draft.herb=v,(v,label)=>{const b=el("button","chip");const mini=el("span","mini");mini.innerHTML=G.herbSVG(v);mini.firstChild?.setAttribute("aria-hidden","true");b.append(mini,document.createTextNode(label));return b}));
 const elBox=$("pick-element");elBox.dataset.optional="1";
 syncs.push(radio(elBox,G.ELEMENTS.map(e=>[e.id,e.name]),()=>draft.element,v=>draft.element=v,(v,label)=>{const b=el("button","chip text",label);const e=G.ELEMENTS.find(x=>x.id===v);b.title=e.line;b.style.borderLeft="6px solid "+e.color;return b}));
 const gifts=$("pick-gifts");
 for(const g of G.GIFTS){const b=el("button","chip text",g);b.type="button";b.dataset.value=g;b.setAttribute("aria-pressed","false");b.onclick=()=>{const has=draft.gifts.includes(g);if(has)draft.gifts=draft.gifts.filter(x=>x!==g);else if(draft.gifts.length<3)draft.gifts.push(g);else{status("Three gifts at most. Set one down to choose another.");return}syncGifts()};gifts.append(b)}
 const syncGifts=()=>{for(const b of gifts.children)b.setAttribute("aria-pressed",String(draft.gifts.includes(b.dataset.value)));preview()};
 syncs.push(syncGifts);
 for(const f of ["name","chapter","guide","sun","moon","rising","tarot"])$("field-"+f).addEventListener("input",e=>{draft[f]=e.target.value;preview()});
 $("field-famname").addEventListener("input",e=>{draft.familiar.name=e.target.value;preview()});
 buildDress.sync=()=>{for(const s of syncs)s();for(const f of ["name","chapter","guide","sun","moon","rising","tarot"])$("field-"+f).value=draft[f]||"";$("field-famname").value=draft.familiar.name||"";$("look-glasses").checked=draft.look.glasses;$("look-flowers").checked=draft.look.flowers;preview()};
 // tabs
 const tabs=[...document.querySelectorAll(".dress-tabs [role=tab]")];
 const show=t=>{for(const x of tabs){const on=x===t;x.setAttribute("aria-selected",String(on));x.tabIndex=on?0:-1;$(x.getAttribute("aria-controls")).hidden=!on}};
 tabs.forEach((t,i)=>{t.onclick=()=>show(t);t.onkeydown=e=>{const k={ArrowRight:1,ArrowLeft:-1}[e.key];if(!k)return;e.preventDefault();const n=tabs[(i+k+tabs.length)%tabs.length];show(n);n.focus()}});
}
let pv=0;
function preview(){
 cancelAnimationFrame(pv);pv=requestAnimationFrame(()=>{
  const m=G.normalize(draft);$("dress-cameo").innerHTML=G.portraitSVG(m,{label:false});
  const fam=G.familiarOf(m),box=$("dress-familiar");box.classList.toggle("none",!fam);if(fam)$("dress-familiar-img").src=G.familiarArt(fam.id);
  for(const mini of document.querySelectorAll(".hair-pick .mini"))mini.innerHTML=G.portraitSVG({...m,look:{...m.look,hairStyle:mini.dataset.style}},{label:false,frame:false});
  $("tarot-preview").innerHTML=m.tarot?G.tarotSVG(m.tarot):"";
 });
}
function openDress(){
 draft=structuredClone(model);const d=$("edit-profile");d.hidden=false;buildDress.sync();
 d.scrollIntoView({behavior:matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth",block:"start"});
 setTimeout(()=>document.querySelector(".dress-tabs [aria-selected=true]")?.focus({preventScroll:true}),400);
}
function closeDress(){$("edit-profile").hidden=true;draft=null;if(location.hash==="#edit-profile")history.replaceState(null,"",location.pathname+location.search);$("character-edit-link").focus({preventScroll:true})}
const status=t=>{$("character-status").textContent=t;window.Garden?.toast?.(t)};
$("character-edit-link").addEventListener("click",e=>{e.preventDefault();openDress()});
$("cancel-edit").onclick=closeDress;
form.addEventListener("submit",e=>{
 e.preventDefault();
 const saved=G.write(draft);
 if(!saved){status("This browser couldn’t save your character. Your choices are still here.");return}
 model=saved;has=true;renderSheet();closeDress();status("Character saved in this browser.");
 window.Garden?.lumina?.act?.("joy");
});
$("clear-character").onclick=()=>{
 if(!confirm("Clear your character in this browser? Your journal, flowers, quests and badges stay."))return;
 if(!G.clear()){status("This browser couldn’t clear your character.");return}
 has=false;model=G.read();renderSheet();closeDress();status("Character cleared. Your other Garden saves were not changed.");
};
{const strip=$("my-journey");if(strip)document.querySelector(".char-intro").append(strip)}
buildDress();
if(location.hash==="#edit-profile")openDress();
const refresh=()=>{model=G.read();has=G.exists();renderSheet();renderBadges()};
addEventListener("pageshow",renderBadges);
addEventListener("storage",e=>{if(e.key===G.KEY||e.key===null)refresh();else renderBadges()});
document.addEventListener("visibilitychange",()=>{if(!document.hidden)renderBadges()});
renderSheet();renderBadges();
})();
