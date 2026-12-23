/* The Personal Atlas as a book: seven chapters, each showing what was kept there last, and Keep my Atlas.
   Reads the site's own saved lists (the same ones world/src/places/keep.js reads); writes nothing itself apart
   from an Atlas opened from a file. Saving and opening go through the account panel (ui/garden-profile.js,
   window.GardenProfile) when it is there, and a plain JSON file of every garden-* and atlas-* key when it isn't. */
(()=>{
"use strict";
const $=id=>document.getElementById(id),G=window.GardenCharacter;
const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n};
const read=(k,f)=>{try{const v=JSON.parse(localStorage.getItem(k));return v??f}catch{return f}};
const nice=d=>{const t=Date.parse(String(d).length===10?d+"T12:00:00":d);return Number.isFinite(t)?new Date(t).toLocaleDateString(undefined,{month:"short",day:"numeric",year:new Date(t).getFullYear()===new Date().getFullYear()?undefined:"numeric"}):""};
const LEGACY={rest:"moon-aster",tending:"golden-primrose",reflection:"wild-violet",insight:"lantern-lily"};

const CHAPTERS=[
 {id:"character",name:"My Character",small:"Portrait, familiar, stars",art:"art/sheets/character-family-small.webp",words:"Choose a familiar, bring a favorite card or herb, and see the moments you’ve marked.",go:["Open My Character","character.html"],in3d:"world/character.html",
  kept(){if(!G||!G.exists())return[];const m=G.read(),fam=G.familiarOf(m);return [
   {when:"Portrait",title:m.name||"A Garden wanderer",note:m.chapter,svg:G.portraitSVG(m,{label:false})},
   (fam||m.guide)&&{when:"Familiar",title:G.familiarName(m)||fam?.name,note:fam?fam.name+". "+fam.line:"",img:fam&&G.familiarArt(fam.id)},
   (m.sun||m.moon||m.rising)&&{when:"Stars",title:[["Sun",m.sun],["Moon",m.moon],["Rising",m.rising]].filter(([,v])=>v).map(([a,b])=>a+" in "+b).join(" · "),svg:G.wheelSVG(m)},
   m.herb&&{when:"Herb",title:m.herb,svg:G.herbSVG(m.herb)},m.tarot&&{when:"Card",title:m.tarot,svg:G.tarotSVG(m.tarot)}].filter(Boolean)},
  none:"Your character page is open whenever you like."},
 {id:"daily",name:"Daily Tending",small:"Dawn and dusk pages",art:"art/sheets/tending-prism-small.webp",words:"Start or end the day with a prompt, a check-in, or a few words in your journal.",go:["Open Daily Tending","tending.html"],in3d:"world/character.html#tending",
  kept(){const e=read("garden-daily-tending-v1",{})?.entries||{};return Object.entries(e).map(([k,v])=>{const [d,p]=k.split("|");return{date:d,when:nice(d)+" · "+(p==="dawn"?"Dawn":"Dusk"),title:[v?.mood,v?.spoons!==undefined&&v?.spoons!==""&&v.spoons+" spoons",v?.fatigue!==undefined&&v.fatigue!==""&&"Fatigue "+v.fatigue+"/10",v?.practice].filter(Boolean).join(" · ")||"A page kept",note:[v?.support,v?.notes].filter(Boolean).join("\n"),href:"tending.html#"+d+"/"+p}}).sort((a,b)=>b.date.localeCompare(a.date))},
  none:"No page kept yet. A single word is a whole page."},
 {id:"pool",name:"Reflection Pool",small:"Moments you kept",art:"art/sheets/ch-pool.webp",words:"Revisit a moment you chose to keep or make space for a new reflection.",go:["Open the Reflection Pool","explore.html?from=atlas#pool"],in3d:"world/pool.html",
  kept(){const m=read("atlas-reflection-pool-v1",[]);return Array.isArray(m)?m.filter(x=>x&&x.title&&x.date).sort((a,b)=>String(b.date).localeCompare(String(a.date))).map(x=>({when:nice(x.date),title:x.title,note:x.note})):[]},
  none:"No moment kept yet."},
 {id:"quests",name:"My Quests and Notes",small:"No deadlines, no streaks",art:"art/sheets/ch-quests.webp",words:"Keep a thought for later or set a quest of your own, without a deadline or a streak.",go:["Open My Quests and Notes","quests.html?from=atlas#my-quests"],
  kept(){const l=read("garden-personal-quests-v1",[]);return Array.isArray(l)?l.filter(q=>q&&typeof q.title==="string"&&q.title.trim()).sort((a,b)=>String(b.updated||b.created).localeCompare(String(a.updated||a.created))).map(q=>({when:q.kind==="Quest"?(q.status==="done"?"Quest, done":"Quest"):"Note",title:q.title,note:q.note})):[]},
  none:"No quest or note yet."},
 {id:"flowers",name:"The Herbarium",small:"Pressed flowers",art:"art/sheets/ch-herbarium.webp",words:"Press a flower for a milestone, a small moment, or a day spent resting.",go:["Open the Herbarium","explore.html?from=atlas#flowers"],in3d:"world/atlas.html",
  kept(){const l=read("garden-flower-keepsakes-v1",[]);return Array.isArray(l)?l.filter(a=>a&&typeof a.id==="string"&&Number.isFinite(Date.parse(a.date))).map(a=>{const f=a.flower||LEGACY[a.type],c=window.GardenFlowers?.byId?.[f];return{date:a.date,when:nice(a.date),title:a.title||c?.name||"A flower",href:"explore.html?from=atlas#flowers/"+encodeURIComponent(a.id),note:a.note||c?.meaning,svg:window.GardenBotany?.art?.(f)||window.GardenFlowers?.svg?.(f)||""}}).sort((a,b)=>String(b.date).localeCompare(String(a.date))):[]},
  none:"No flower pressed yet. One is waiting for a memory."},
 {id:"plot",name:"Intention Plot",small:"What you're growing",art:"art/sheets/ch-plot.webp",words:"Plant an intention, tend it at your pace, and harvest or release it when you’re ready.",go:["Visit the Intention Plot","intentions.html?from=atlas"],
  kept(){const s=read("garden-intention-plots-v1",{});return [...(Array.isArray(s?.beds)?s.beds.filter(Boolean).map(b=>({when:"Growing",title:String(b.name||b.intention||"An intention")})):[]),...(Array.isArray(s?.basket)?s.basket.filter(Boolean).map(b=>({when:"In the basket",title:String(b.name||b.intention||"A harvest")})):[])]},
  none:"Nothing planted yet. Bare soil is resting, not empty."},
 {id:"grove",name:"Quiet Grove",small:"Rest needs no record",art:"art/sheets/ch-grove.webp",words:"Take an unhurried pause with an optional breathing practice or a moment of rest.",go:["Visit Quiet Grove","index.html?from=atlas#grove"],in3d:"world/grove.html",
  kept:()=>[],none:"Nothing is kept here. Rest doesn’t need a record."}
];

/* ------------------------------------------------------------------ the book */
let current=CHAPTERS.find(c=>"#"+c.id===location.hash)?.id||"character";
function toc(){
 const ol=$("toc");ol.setAttribute("aria-label","Chapters");ol.replaceChildren();
 CHAPTERS.forEach((c,i)=>{
  const li=el("li"),b=el("button"),m=el("span","medal"),img=el("img");img.src=c.art;img.alt="";img.loading="lazy";m.append(img);
  const t=el("span");t.append(el("b",null,c.name),el("small",null,c.small));
  b.type="button";b.id="tab-"+c.id;b.setAttribute("role","tab");b.setAttribute("aria-controls","page");b.append(m,t);
  b.onclick=()=>{current=c.id;sync();page(true)};
  b.onkeydown=e=>{const k={ArrowDown:1,ArrowRight:1,ArrowUp:-1,ArrowLeft:-1}[e.key];if(!k)return;e.preventDefault();const n=CHAPTERS[(i+k+CHAPTERS.length)%CHAPTERS.length];current=n.id;sync();page(true);$("tab-"+n.id).focus()};
  li.setAttribute("role","presentation");li.append(b);ol.append(li);
 });
 sync();
}
function sync(){for(const c of CHAPTERS){const b=$("tab-"+c.id),on=c.id===current;b.setAttribute("aria-selected",String(on));b.tabIndex=on?0:-1}$("page").setAttribute("aria-labelledby","tab-"+current)}
function page(mark){
 const c=CHAPTERS.find(x=>x.id===current),p=$("page");p.replaceChildren();
 const art=el(c.id==="flowers"?"a":"div","page-art"),img=el("img");
 if(c.id==="flowers"){art.href=c.go[1];art.setAttribute("aria-label",c.go[0]);art.style.display="block"}img.src=c.art;img.alt="";art.append(img);
 const h=el("h3","chapter",c.name);
 p.append(art,h,el("p",null,c.words));
 let rows=[];try{rows=c.kept()}catch{rows=[]}
 if(rows.length){
  const ul=el("ul","kept");
  for(const r of rows.slice(0,c.id==="character"?6:5)){
   const li=el("li");
   if(r.svg||r.img){const a=el(c.id==="flowers"&&r.href?"a":"div","art");if(c.id==="flowers"&&r.href){a.href=r.href;a.setAttribute("aria-label","Open "+r.title);a.tabIndex=-1}if(r.svg)a.innerHTML=r.svg;else{const i=el("img");i.src=r.img;i.alt="";i.style.cssText="width:100%;height:100%;border-radius:50%;object-fit:cover;box-shadow:0 0 0 2px #b58c3c";a.append(i)}a.firstElementChild?.setAttribute("aria-hidden","true");li.append(a)}
   else li.append(el("span","when",r.when));
   const d=el("div");if(r.svg||r.img)d.append(el("span","when",r.when));
   const t=el("b",null,r.title||"");if(r.href){const a=el("a");a.href=r.href;a.append(t);d.append(a)}else d.append(t);
   if(r.note)d.append(el("p",null,String(r.note).slice(0,220)+(String(r.note).length>220?"…":"")));
   li.append(d);ul.append(li);
  }
  p.append(ul);
  if(rows.length>5&&c.id!=="character")p.append(el("p","muted","And more, kept on the page itself."));
 }else p.append(el("p","page-empty",c.none));
 const row=el("div","sh-row"),go=el("a","sh-btn gold",c.go[0]);go.href=c.go[1];row.append(go);
 if(c.in3d){const a=el("a","sh-btn","See it in 3D");a.href=c.in3d;row.append(a)}
 p.append(row);
 if(mark)try{history.replaceState(null,"","#"+c.id)}catch{}
}

/* ------------------------------------------------------------------ keep my Atlas */
const say=t=>{$("keep-status").textContent=t;window.Garden?.toast?.(t)};
const profile=()=>window.GardenProfile;
function loadProfile(){
 if(profile())return ready();
 const s=document.createElement("script");s.src="ui/garden-profile.js";s.defer=true;s.onload=ready;s.onerror=()=>{};document.head.append(s);
}
function ready(){
 const P=profile();if(!P)return;
 $("keep-read").hidden=typeof P.readableCopy!=="function";
 try{const sum=P.summary?.();if(Array.isArray(sum)&&sum.length){const p=el("p","muted","Kept in this browser now: "+sum.filter(([,n])=>n).map(([l,n])=>n+" "+l).join(", ")+".");$("keep-status").before(p)}}catch{}
}
const OWN=k=>/^(garden|atlas)-/.test(k)&&!/^garden-(sound|ambience|3d-music|welcome|lumina-|daily-path-mode|3d-met)/.test(k);
function fallbackSave(){
 const keys={};for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(OWN(k))keys[k]=localStorage.getItem(k)}
 if(!Object.keys(keys).length){say("Nothing is kept in this browser yet.");return}
 const data={format:"garden-of-many-selves",version:1,exportedAt:new Date().toISOString(),keys};
 const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:"application/json"})),a=el("a");
 a.href=url;a.download="my-garden-atlas-"+new Date().toISOString().slice(0,10)+".json";document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),2000);
 say("Your Atlas is downloading. Keep the file somewhere private.");
}
async function fallbackOpen(file){
 let data;try{data=JSON.parse(await file.text())}catch{say("That file isn’t a saved Atlas.");return}
 const keys=data&&typeof data.keys==="object"?data.keys:null;
 if(!keys||!Object.keys(keys).every(OWN)){say("That file isn’t a saved Atlas, or it was locked with a password.");return}
 const replace=confirm("Replace what this browser keeps with the file?\n\nOK replaces. Cancel adds only what isn’t here yet.");
 let added=0;
 for(const [k,v] of Object.entries(keys)){if(typeof v!=="string")continue;if(!replace&&localStorage.getItem(k)!==null)continue;try{localStorage.setItem(k,v);added++}catch{say("This browser ran out of room partway.");break}}
 say(added?"Opened. "+added+" part"+(added===1?"":"s")+" of your Atlas brought in.":"Nothing new in that file.");toc();page();
}
$("keep-save").onclick=()=>{const P=profile();if(P?.openKeep)P.openKeep("save");else if(P?.exportAll)P.exportAll({}).catch(()=>say("The file couldn’t be made."));else fallbackSave()};
$("keep-open").onclick=()=>{const P=profile();if(P?.openKeep)P.openKeep("open");else $("keep-file").click()};
$("keep-read").onclick=()=>profile()?.readableCopy?.();
$("keep-file").onchange=e=>{const f=e.target.files?.[0];if(f)fallbackOpen(f);e.target.value=""};
addEventListener("garden-profile",e=>{if(e.detail?.what==="opened"){toc();page();say("Your Atlas was opened from the file.")}});
addEventListener("storage",()=>page());
addEventListener("pageshow",()=>page());

/* a first visit: what the Atlas is, a first page, then the map */
const story=window.GardenLayers?.story;
window.GardenLayers?.mount($("hero-art"),"atlas-secret",{pos:"50% 0%",at:"50% 40%",flat:document.querySelector(".atlas-hero img.paint"),scrolls:true});
if(story&&!story.known){
 document.body.classList.add("first-read");$("atlas-title").textContent="This is your Atlas";
 $("first-line").onsubmit=e=>{
  e.preventDefault();const box=$("first-words"),note=box.value.trim(),status=$("first-status");
  if(!note){status.textContent="Nothing written, and that’s fine. The page will wait.";return}
  const d=new Date(),date=[d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-"),list=read("atlas-reflection-pool-v1",[]);
  // the same shape the Reflection Pool keeps, so it can be read and deleted there
  try{localStorage.setItem("atlas-reflection-pool-v1",JSON.stringify([...(Array.isArray(list)?list:[]),{type:"moment",id:String(Date.now())+Math.random(),date,title:"My first page",note}]))}
  catch{status.textContent="This browser couldn’t keep it. Your words are still here to copy.";return}
  box.readOnly=true;e.target.querySelector("button").hidden=true;status.textContent="Kept. It’s in your Reflection Pool chapter, just below.";
  current="pool";sync();page();
 };
 $("to-map").onclick=()=>story.set("atlas");
}else story?.set("atlas");

/* the compass's journey strip sits under the hero's buttons */
{const strip=$("my-journey");if(strip)document.querySelector(".atlas-hero .hero-in").append(strip)}
const start=location.hash;
toc();page();loadProfile();
if(start==="#keep")setTimeout(()=>$("keep").scrollIntoView(),300);
})();
