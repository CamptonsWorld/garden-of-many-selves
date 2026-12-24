/* The Personal Atlas as one open book (ui/book.js): today's spread is the dashboard, then seven chapters, each showing what
   was kept there last, then Keep my Atlas. Every bookmark and every tile turns to its page.
   Reads the site's own saved lists (the same ones world/src/places/keep.js reads); writes nothing itself apart
   from a line written on the first page and an Atlas opened from a file. Saving and opening go through the account panel (ui/garden-profile.js,
   window.GardenProfile) when it is there, and a plain JSON file of every garden-* and atlas-* key when it isn't. */
(()=>{
"use strict";
const $=id=>document.getElementById(id),G=window.GardenCharacter;
const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n};
const read=(k,f)=>{try{const v=JSON.parse(localStorage.getItem(k));return v??f}catch{return f}};
const nice=d=>{const t=Date.parse(String(d).length===10?d+"T12:00:00":d);return Number.isFinite(t)?new Date(t).toLocaleDateString(undefined,{month:"short",day:"numeric",year:new Date(t).getFullYear()===new Date().getFullYear()?undefined:"numeric"}):""};
const LEGACY={rest:"moon-aster",tending:"golden-primrose",reflection:"wild-violet",insight:"lantern-lily"};

const CHAPTERS=[
 {id:"character",name:"My Character",tab:"Character",icon:"person",small:"You and your familiar",art:"art/sheets/character-family-small.webp",words:"Choose a familiar, bring a favorite card or herb, and see the moments you’ve marked.",go:["Open My Character","character.html"],in3d:"world/character.html",
  kept(){if(!G||!G.exists())return[];const m=G.read(),fam=G.familiarOf(m);return [
   {when:"Portrait",title:m.name||"A Garden wanderer",note:m.chapter,svg:G.portraitSVG(m,{label:false})},
   (fam||m.guide)&&{when:"Familiar",title:G.familiarName(m)||fam?.name,note:fam?fam.name+". "+fam.line:"",img:fam&&G.familiarArt(fam.id)},
   (m.sun||m.moon||m.rising)&&{when:"Stars",title:[["Sun",m.sun],["Moon",m.moon],["Rising",m.rising]].filter(([,v])=>v).map(([a,b])=>a+" in "+b).join(" · "),svg:G.wheelSVG(m)},
   m.herb&&{when:"Herb",title:m.herb,svg:G.herbSVG(m.herb)},m.tarot&&{when:"Card",title:m.tarot,svg:G.tarotSVG(m.tarot)}].filter(Boolean)},
  none:"Your character page is open whenever you like."},
 {id:"daily",name:"Daily Tending",tab:"Tending",icon:"dawn",small:"For dawn and dusk",art:"art/sheets/tending-prism-small.webp",words:"Start or end the day with a prompt, a check-in, or a few words in your journal.",go:["Open Daily Tending","tending.html"],in3d:"world/character.html#tending",
  kept(){const e=read("garden-daily-tending-v1",{})?.entries||{};return Object.entries(e).map(([k,v])=>{const [d,p]=k.split("|");return{date:d,when:nice(d)+" · "+(p==="dawn"?"Dawn":"Dusk"),title:[v?.mood,v?.spoons!==undefined&&v?.spoons!==""&&v.spoons+" spoons",v?.fatigue!==undefined&&v.fatigue!==""&&"Fatigue "+v.fatigue+"/10",v?.practice].filter(Boolean).join(" · ")||"A page kept",note:[v?.support,v?.notes].filter(Boolean).join("\n"),href:"tending.html#"+d+"/"+p}}).sort((a,b)=>b.date.localeCompare(a.date))},
  none:"No page kept yet. A single word is a whole page."},
 {id:"pool",name:"Reflection Pool",tab:"Pool",icon:"drop",small:"Moments you kept",art:"art/sheets/ch-pool.webp",words:"Revisit a moment you chose to keep or make space for a new reflection.",go:["Open the Reflection Pool","explore.html?from=atlas#pool"],in3d:"world/pool.html",
  kept(){const m=read("atlas-reflection-pool-v1",[]);return Array.isArray(m)?m.filter(x=>x&&x.title&&x.date).sort((a,b)=>String(b.date).localeCompare(String(a.date))).map(x=>({date:x.date,when:nice(x.date),title:x.title,note:x.note})):[]},
  none:"No moment kept yet."},
 {id:"quests",name:"My Quests and Notes",short:"Quests and Notes",tab:"Quests",icon:"feather",small:"Without a deadline",art:"art/sheets/ch-quests.webp",words:"Keep a thought for later or set a quest of your own, without a deadline or a streak.",go:["Open My Quests and Notes","quests.html?from=atlas#my-quests"],
  kept(){const l=read("garden-personal-quests-v1",[]);return Array.isArray(l)?l.filter(q=>q&&typeof q.title==="string"&&q.title.trim()).sort((a,b)=>String(b.updated||b.created).localeCompare(String(a.updated||a.created))).map(q=>({when:q.kind==="Quest"?(q.status==="done"?"Quest, done":"Quest"):"Note",title:q.title,note:q.note})):[]},
  none:"No quest or note yet."},
 {id:"flowers",name:"The Herbarium",tab:"Herbarium",icon:"flower",small:"Pressed flowers",art:"art/sheets/ch-herbarium.webp",words:"Press a flower for a milestone, a small moment, or a day spent resting.",go:["Open the Herbarium","explore.html?from=atlas#flowers"],in3d:"world/atlas.html",
  kept(){const l=read("garden-flower-keepsakes-v1",[]);return Array.isArray(l)?l.filter(a=>a&&typeof a.id==="string"&&Number.isFinite(Date.parse(a.date))).map(a=>{const f=a.flower||LEGACY[a.type],c=window.GardenFlowers?.byId?.[f];return{date:a.date,when:nice(a.date),title:a.title||c?.name||"A flower",href:"explore.html?from=atlas#flowers/"+encodeURIComponent(a.id),note:a.note||c?.meaning,svg:window.GardenBotany?.art?.(f)||window.GardenFlowers?.svg?.(f)||""}}).sort((a,b)=>String(b.date).localeCompare(String(a.date))):[]},
  none:"No flower pressed yet. One is waiting for a memory."},
 {id:"plot",name:"Intention Plot",tab:"Plot",icon:"sprout",small:"What you’re growing",art:"art/sheets/ch-plot.webp",words:"Plant an intention, tend it at your pace, and harvest or release it when you’re ready.",go:["Visit the Intention Plot","intentions.html?from=atlas"],
  kept(){const s=read("garden-intention-plots-v1",{});return [...(Array.isArray(s?.beds)?s.beds.filter(Boolean).map(b=>({when:"Growing",title:String(b.name||b.intention||"An intention")})):[]),...(Array.isArray(s?.basket)?s.basket.filter(Boolean).map(b=>({when:"In the basket",title:String(b.name||b.intention||"A harvest")})):[])]},
  none:"Nothing planted yet. Bare soil is resting, not empty."},
 {id:"grove",name:"Quiet Grove",tab:"Grove",icon:"bench",small:"Rest needs no record",art:"art/sheets/ch-grove.webp",words:"Take an unhurried pause with an optional breathing practice or a moment of rest.",go:["Visit Quiet Grove","index.html?from=atlas#grove"],in3d:"world/grove.html",
  kept:()=>[],none:"Nothing is kept here. Rest doesn’t need a record."}
];

/* ------------------------------------------------------------------ the book */
const ICON={
 today:'<path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z"/><path d="M18.5 15.5l.6 1.4 1.4.6-1.4.6-.6 1.4-.6-1.4-1.4-.6 1.4-.6z"/>',
 person:'<circle cx="12" cy="8" r="3.6"/><path d="M4.5 20.5c.9-4.2 4-6.4 7.5-6.4s6.6 2.2 7.5 6.4"/>',
 dawn:'<path d="M3 18h18M6 18a6 6 0 0 1 12 0M12 5v3M4.6 9.6l2 2M19.4 9.6l-2 2"/>',
 drop:'<path d="M12 3s6.2 7 6.2 11.3a6.2 6.2 0 0 1-12.4 0C5.8 10 12 3 12 3z"/><path d="M9.3 14.5a2.8 2.8 0 0 0 2.7 2.7"/>',
 feather:'<path d="M20 4C12 4 6.5 9.5 6.5 17.5L4 20M6.5 17.5C13 17.5 18.5 12 20 4M9.5 14.5h5.5M12.5 11.5h4"/>',
 flower:'<circle cx="12" cy="7" r="2.6"/><circle cx="16.8" cy="10.5" r="2.6"/><circle cx="15" cy="16" r="2.6"/><circle cx="9" cy="16" r="2.6"/><circle cx="7.2" cy="10.5" r="2.6"/><circle cx="12" cy="12" r="1.6" fill="currentColor"/>',
 sprout:'<path d="M12 21v-9M12 12c0-3.5-2.8-6-7-6 0 3.6 2.8 6 7 6zM12 14c0-3.2 2.5-5.6 6.5-5.6 0 3.3-2.6 5.6-6.5 5.6z"/><path d="M7 21h10"/>',
 bench:'<path d="M3 12h18M4.5 12V8.5h15V12M6 12v6.5M18 12v6.5M3.5 15h17"/>',
 map:'<path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2z"/><path d="M9 4v14M15 6v14"/>',
 keep:'<circle cx="8" cy="9" r="4.5"/><path d="M11.3 12.2L20 21M16.5 17.5l2.5-2.5M14.5 15.5l2-2"/>',
 sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M5.3 18.7l1.6-1.6M17.1 6.9l1.6-1.6"/>',
 moon:'<path d="M19.5 14.6A8 8 0 1 1 9.4 4.5a6.4 6.4 0 0 0 10.1 10.1z"/>'};
const icon=n=>'<svg viewBox="0 0 24 24" aria-hidden="true">'+ICON[n]+'</svg>';
const ink=n=>{const [w,h]={sprig:[307,157],aster:[365,394],pool:[448,299],oak:[525,339],terrace:[560,314],spray:[160,246],hills:[234,93]}[n],i=el("img","ink");i.src="art/book/ink-"+n+".webp";i.width=w;i.height=h;i.alt="";return i};
const DRAWN={character:"oak",daily:"terrace",pool:"pool",quests:"hills",flowers:"aster",plot:"sprig",grove:"spray"};
const TABS=[{id:"today",tab:"Today",icon:"today"},...CHAPTERS,{id:"keep",tab:"Keep",icon:"keep"}];
const book=GardenBook($("atlas-features")),spreadOf=id=>id==="keep"?$("keep"):$("spread-"+id);
const kept=c=>{try{return c.kept()}catch{return[]}},many=(n,one,more)=>n+" "+(n===1?one:more);
let current="today";
const story=window.GardenLayers?.story,fresh=!!story&&!story.known;let toured=false;

// the bookmarks along the top
function toc(){
 $("toc").replaceChildren(...TABS.map((c,i)=>{
  const b=el("button","bk-mark");b.type="button";b.id="tab-"+c.id;b.setAttribute("role","tab");b.setAttribute("aria-controls",c.id==="keep"?"keep":"spread-"+c.id);b.innerHTML=icon(c.icon);b.append(el("span",null,c.tab));b.title=c.name||c.tab;
  b.onclick=()=>open(c.id);
  b.onkeydown=e=>{const k={ArrowRight:1,ArrowDown:1,ArrowLeft:-1,ArrowUp:-1,Home:-i,End:TABS.length-1-i}[e.key];if(k===undefined)return;e.preventDefault();const n=TABS[(i+k+TABS.length)%TABS.length];open(n.id,true).then(()=>$("tab-"+n.id).focus())};
  return b}));
 for(const c of [...CHAPTERS].reverse())if(!$("spread-"+c.id)){const s=el("article","bk-spread");s.id="spread-"+c.id;s.dataset.id=c.id;s.hidden=true;s.setAttribute("role","tabpanel");s.setAttribute("aria-labelledby","tab-"+c.id);$("spread-today").after(s)}
 labels();
}
function labels(){
 const i=TABS.findIndex(t=>t.id===current),next=TABS[i+1],today=current==="today";
 for(const t of TABS){const b=$("tab-"+t.id),on=t.id===current;b.setAttribute("aria-selected",String(on));b.tabIndex=on?0:-1}
 $("at-tour").hidden=!today||fresh&&!toured;$("at-home").hidden=today;$("to-map").hidden=!(today||!next);$("at-next").hidden=today||!next;
 if(next)$("at-next").firstElementChild.replaceChildren("Next",el("i",null,": "+(next.id==="keep"?"Keep my Atlas":next.name||next.tab)));
}
function open(id,byKey){
 const to=spreadOf(id);if(!to)return Promise.resolve();
 window.Garden?.sound.ui("open");
 const done=book.turn(to,()=>{current=id;labels()});
 try{history.replaceState(null,"",id==="today"?location.pathname+location.search:"#"+id)}catch{}
 return done.then(()=>{if(current!==id)return;if(!byKey)to.querySelector("h1,h2")?.focus({preventScroll:true});const top=$("atlas-features").getBoundingClientRect().top;if(top<0||book.single()&&top<60)scrollBy({top:top-108,behavior:"smooth"})});
}

// a chapter: what it is on the left, what was kept there on the right
function chapter(c){
 const s=$("spread-"+c.id),l=el("div","bk-page"),r=el("div","bk-page"),rows=kept(c);
 const fig=el("div","at-art"),img=el("img","wash");img.src=c.art;img.alt="";img.loading="lazy";fig.append(img);
 const h=el("h2",null,c.name);h.tabIndex=-1;
 const acts=el("div","at-acts"),go=el("a","bk-btn go",c.go[0]);go.href=c.go[1];acts.append(go);
 if(c.in3d){const a=el("a","bk-btn","See it in 3D");a.href=c.in3d;acts.append(a)}
 l.append(fig,h,el("p",null,c.words),acts);
 if(rows.length){
  const press=c.id==="flowers",ul=el("ul","at-kept"+(press?" press":"")),most=press?6:c.id==="character"?5:4;
  for(const x of rows.slice(0,most)){
   const li=el("li");
   if(x.svg||x.img){const a=el("div","art");if(x.svg)a.innerHTML=x.svg;else{const i=el("img","wash round");i.src=x.img;i.alt="";a.append(i)}a.firstElementChild?.setAttribute("aria-hidden","true");li.append(a)}
   const t=el("b");if(x.href){const a=el("a",null,x.title||"");a.href=x.href;t.append(a)}else t.textContent=x.title||"";
   li.append(el("small",null,x.when),t);if(x.note)li.append(el("p",null,String(x.note)));ul.append(li);
  }
  r.append(el("h2","at-h","Kept here"),ul);
  if(rows.length<=(press?3:2)){const n=ink(DRAWN[c.id]);n.classList.add("at-foot");r.append(n)}
  if(rows.length>most)r.append(el("p","at-more","And "+(rows.length-most)+" more, kept on the page itself."));
 }else{const n=el("div","at-none");n.append(ink(DRAWN[c.id]),el("p",null,c.none));r.append(n)}
 s.replaceChildren(l,r);
}

// the dashboard: each tile says what a part of the Atlas is, or how it stands now
function stand(id){
 const c=CHAPTERS.find(x=>x.id===id),n=c?kept(c):[];
 if(id==="character"&&n.length)return{text:G.read().name||"A Garden wanderer",svg:n[0].svg};
 if(id==="daily"){const s=window.GardenToday?.status();if(s&&(s.dawn.kept||s.dusk.kept))return{text:s.dawn.kept&&s.dusk.kept?"Dawn and dusk kept":s.dawn.kept?"Dawn kept today":"Dusk kept today",lights:[s.dawn.kept,s.dusk.kept]};return n.length?{text:many(n.length,"page kept","pages kept")}:null}
 if(id==="pool"&&n.length)return{text:many(n.length,"moment kept","moments kept")};
 if(id==="quests"&&n.length){const o=n.filter(x=>x.when==="Quest").length;return{text:o?many(o,"open quest","open quests"):many(n.length,"page kept","pages kept")}}
 if(id==="flowers"&&n.length)return{text:many(n.length,"flower pressed","flowers pressed")};
 if(id==="plot"&&n.length){const g=n.filter(x=>x.when==="Growing").length;return g?{text:g+" of 3 beds planted",lights:[0,1,2].map(i=>i<g)}:{text:many(n.length,"harvest in the basket","harvests in the basket")}}
 if(id==="map"){const v=read("garden-visited-places-v1",[]),all=(window.gardenPlaces||[]).map(p=>p[0]).filter(p=>p!=="atlas"),was=all.filter(p=>Array.isArray(v)&&v.includes(p));if(was.length)return{text:was.length+" of "+all.length+" places visited",lights:all.map(p=>was.includes(p))}}
 return null;
}
const TILES=["character","daily","pool","quests","flowers","plot",{id:"map",name:"The Garden map",icon:"map",small:"Thirteen places"},"grove",{id:"keep",name:"Keep my Atlas",icon:"keep",small:"Save a copy"}];
function tiles(){
 $("at-tiles").replaceChildren(...TILES.map((t,i)=>{
  const c=typeof t==="string"?CHAPTERS.find(x=>x.id===t):t,now=stand(c.id),b=el(c.id==="map"?"a":"button","at-tile"+(now?" has":""));b.dataset.go=c.id;
  if(c.id==="map")b.href="map.html";else{b.type="button";b.onclick=()=>open(c.id)}
  // nine close looks share one picture, art/book/tiles.webp
  const pic=el("span","at-pic"),look=el("span","wash");look.style.backgroundPosition=i%3*50+"% "+Math.floor(i/3)*50+"%";pic.append(look);
  if(now?.svg){const own=el("span","at-own");own.innerHTML=now.svg;own.firstElementChild?.setAttribute("aria-hidden","true");pic.append(own)}
  const seal=el("span","bk-seal");seal.innerHTML=icon(c.icon);pic.append(seal);
  b.append(pic,el("b",null,c.short||c.name),el("small",null,now?.text||c.small));
  if(now?.lights){const l=el("span","at-lights");l.setAttribute("aria-hidden","true");l.append(...now.lights.map(on=>el("i",on?"on":"")));b.append(l)}
  return b}));
}
const ASK={dawn:"What do you need to feel supported today?",dusk:"What can you set down before rest?"};
// the newest thing kept, in their own words
function latest(){
 const all=["pool","daily","flowers"].flatMap(id=>{const c=CHAPTERS.find(x=>x.id===id),x=kept(c)[0];return x?[{c,x}]:[]}).sort((a,b)=>String(b.x.date).slice(0,10).localeCompare(String(a.x.date).slice(0,10)))[0],b=$("at-last");
 b.hidden=!all;$("at-old").hidden=!!all;if(!all)return;
 b.replaceChildren(el("small",null,"Last kept, "+all.x.when.replace(" · ",", ").toLowerCase().replace(/^./,m=>m.toUpperCase())+", in "+(all.c.id==="pool"?"the ":"")+all.c.name.replace(/^The /,"the ")),el("b",null,all.x.title));
 if(all.x.note)b.append(el("span",null,String(all.x.note).split("\n")[0]));
 b.onclick=()=>open(all.c.id);
}
function today(){
 const d=new Date(),phase=window.GardenToday?.phaseNow(d)||(d.getHours()<12?"dawn":"dusk");
 $("at-when").innerHTML=icon(phase==="dawn"?"sun":"moon");$("at-when").append(d.toLocaleDateString(undefined,{weekday:"long",month:"long",day:"numeric"}));
 if(!document.body.classList.contains("first-read"))$("first-ask").textContent=ASK[phase];
 if(!fresh){const who=G?.exists()&&G.read().name;$("atlas-title").textContent=who?who+"’s Atlas":"Personal Atlas"}
 if(!fresh)latest();
}
function fill(){if(book.busy)return;today();tiles();CHAPTERS.forEach(chapter)}

/* the wisp's way round (ui/wisp.js) */
const TOUR=[
 {at:"#atlas-features",pad:4,say:"This is your Atlas. Whatever you choose to keep in the Garden is written in this book."},
 {at:"#first-line",say:"Write here whenever you like. One line is enough, and it’s kept in your Reflection Pool."},
 {at:"#at-tiles",say:"Everything you keep has its own page. Each picture shows how it stands now, and opens it."},
 {at:"#toc",pad:8,say:"The bookmarks turn to the same pages, from anywhere in the book."},
 {before:()=>open("flowers",true),during:"#atlas-features",at:"#page",pad:-6,say:"Every chapter says what it’s for, takes you there, and shows what you’ve kept."},
 {before:()=>open("keep",true),during:"#atlas-features",at:"#keep-acts",say:"Your Atlas lives only in this browser. Save a copy here to keep it safe, or to carry it with you."},
 {before:()=>open("today",true),during:"#atlas-features",at:"#to-map",pad:12,say:"When you’re ready, choose a place on the map. Your Atlas comes along.",next:"That’s it"}
];
function tour(from){
 if(!window.GardenWisp||GardenWisp.running)return;
 const start=book.busy||current!=="today"?open("today",true):Promise.resolve();
 start.then(()=>GardenWisp.tour(TOUR,{from,label:"A tour of your Atlas",end(){toured=true;$("at-ask").hidden=true;labels();$("at-tour").focus({preventScroll:true})}}));
}
$("at-ask").onclick=()=>tour("#at-ask .wisp-dot");$("at-tour").onclick=()=>tour("#at-tour .wisp-dot");
$("at-home").onclick=()=>open("today");
$("at-next").onclick=()=>{const n=TABS[TABS.findIndex(t=>t.id===current)+1];if(n)open(n.id)};
// a line written on today's page: the same shape the Reflection Pool keeps, so it can be read and deleted there
$("first-line").onsubmit=e=>{
 e.preventDefault();const box=$("first-words"),note=box.value.trim(),status=$("first-status"),form=e.target;
 if(!note){status.textContent="Nothing written, and that’s fine. The page will wait.";return}
 const d=new Date(),date=[d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-"),list=read("atlas-reflection-pool-v1",[]),first=document.body.classList.contains("first-read");
 try{localStorage.setItem("atlas-reflection-pool-v1",JSON.stringify([...(Array.isArray(list)?list:[]),{type:"moment",id:String(Date.now())+Math.random(),date,title:first?"My first page":$("first-ask").textContent,note}]))}
 catch{status.textContent="This browser couldn’t keep it. Your words are still here to copy.";return}
 box.value="";form.classList.add("kept");setTimeout(()=>form.classList.remove("kept"),2600);
 status.textContent="Kept, in your Reflection Pool chapter.";fill();
 const tile=document.querySelector('.at-tile[data-go="pool"]');tile.classList.add("glow");setTimeout(()=>tile.classList.remove("glow"),2600);
};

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
 try{const sum=P.summary?.();if(Array.isArray(sum)&&sum.length){const p=el("p","at-tally","Kept in this browser now: "+sum.filter(([,n])=>n).map(([l,n])=>n+" "+l).join(", ")+".");$("keep-status").before(p)}}catch{}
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
 say(added?"Opened. "+added+" part"+(added===1?"":"s")+" of your Atlas brought in.":"Nothing new in that file.");fill();
}
$("keep-save").onclick=()=>{const P=profile();if(P?.openKeep)P.openKeep("save");else if(P?.exportAll)P.exportAll({}).catch(()=>say("The file couldn’t be made."));else fallbackSave()};
$("keep-open").onclick=()=>{const P=profile();if(P?.openKeep)P.openKeep("open");else $("keep-file").click()};
$("keep-read").onclick=()=>profile()?.readableCopy?.();
$("keep-file").onchange=e=>{const f=e.target.files?.[0];if(f)fallbackOpen(f);e.target.value=""};
addEventListener("garden-profile",e=>{if(e.detail?.what==="opened"){fill();say("Your Atlas was opened from the file.")}});
addEventListener("storage",fill);
addEventListener("pageshow",e=>{if(e.persisted)fill()});

/* the room the book lies in, and a first visit: a page to begin on, then the map */
window.GardenLayers?.mount($("hero-art"),"atlas-room",{pos:"50% 40%",at:"50% 45%",flat:$("hero-art").querySelector("img"),calm:.8});
window.Garden?.fireflies?.($("at-flies"));
if(fresh){document.body.classList.add("first-read");$("atlas-title").textContent="This is your Atlas";$("at-ask").hidden=false;$("to-map").lastElementChild.textContent="Choose my first place"}else story?.set("atlas");
$("to-map").addEventListener("click",()=>story?.set("atlas"));
$("at-tiles").addEventListener("click",e=>{if(e.target.closest('[data-go="map"]'))story?.set("atlas")});

toc();fill();loadProfile();
const at=()=>{const h=location.hash.slice(1);return TABS.some(t=>t.id===h)?h:"today"};
current=at();book.show(spreadOf(current));labels();
if(location.hash){scrollTo(0,0);addEventListener("load",()=>scrollTo(0,0),{once:true})}
addEventListener("hashchange",()=>{if(at()!==current)open(at())});
const up=()=>document.documentElement.classList.remove("waking"),opened=current==="today"?book.wake(up):GardenBook.pictures().then(up);
window.GardenAtlas={open,book,fresh,opened,get current(){return current}};
})();
