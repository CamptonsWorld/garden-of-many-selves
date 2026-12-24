/* Garden quest kit: makes the small quests and journals narrow, legible and playful.
   - dropdowns with a handful of answers become picture chips (the <select> stays, hidden, and stays in charge)
   - number boxes get − / + steppers (spoons show as spoons)
   - labels lose the shouty capitals; "(optional)" becomes a small tag; each question gets an icon
   - Daily Tending becomes a short path, one question at a time (with "show all on one page")
   - each room on explore.html gets a painted medallion cut from its own painting
   Loaded after the page scripts, so it only decorates what they built. */
(function(){
"use strict";
const I=window.GardenIcons; if(!I)return;
const d=document,$=id=>d.getElementById(id);
d.documentElement.classList.add("qk");
const reduce=matchMedia("(prefers-reduced-motion: reduce)").matches;
const el=(tag,cls,html)=>{const n=d.createElement(tag);if(cls)n.className=cls;if(html!=null)n.innerHTML=html;return n;};
const iconFor=text=>{const p=I.pick(text);return p.glyph?'<span class="qk-glyph" aria-hidden="true">'+p.glyph+'</span>':I.svg(p.name);};
const fire=(n,...types)=>types.forEach(t=>n.dispatchEvent(new Event(t,{bubbles:true})));
const syncers=[];

/* ---------- labels: readable, with an icon and an "optional" tag ---------- */
const LABEL_ICONS={dailyDate:"calendar",dailyPreference:"cycle",dailyMood:"peaceful",dailySpoons:"spoon",dailyCard:"card",dailyDream:"cloud",
 dailyPractice:"lotus",dailyMinutes:"hourglass",dailyNotes:"feather",poolKind:"flower",poolNote:"feather",poolFilter:"sparkle",
 dreamTopic:"moon",dreamNote:"feather",sunTopic:"sun",sunNote:"feather",shadowTopic:"mask",shadowNote:"feather",
 breathNeed:"wind",breathDuration:"hourglass",breathVisual:"orb",breathPace:"wave",practice:"lotus",
 "flower-kind":"flower","flower-title":"pen","flower-note":"feather","flower-search":"sparkle",
 "field-name":"person","field-chapter":"book","field-sun":"sun","field-moon":"moon","field-rising":"sparkle","field-guide":"animal","field-herb":"herb","field-tarot":"card",
 "birth-date":"calendar","birth-time":"clock","place-search":"pin","note-text":"feather","intention-name":"seed"};
function dressLabel(lab){
 if(!lab||lab.closest(".qk-chips"))return;
 // a label that wraps its control (character page) keeps its control; we only touch its first text
 const txt=[...lab.childNodes].find(n=>n.nodeType===3&&n.textContent.trim());
 const holder=txt?null:lab;
 const raw=(txt?txt.textContent:lab.textContent)||"";
 const opt=/\(optional\)|—\s*optional/i.test(raw);
 if(opt){const clean=raw.replace(/\s*\(optional\)\s*/i," ").replace(/\s*—\s*optional\s*/i," ").replace(/\s+$/,"")+" ";if(txt)txt.textContent=clean;else holder.textContent=clean.trim();}
 if(opt&&!lab.querySelector(".qk-opt"))lab.append(el("span","qk-opt","optional"));
 if(!lab.querySelector(".qk-lab-ico")){
  const id=lab.htmlFor||lab.querySelector("input,select,textarea")?.id;
  const name=LABEL_ICONS[id];
  if(name){const i=el("span","qk-lab-ico",I.svg(name));lab.prepend(i);}
 }
 lab.classList.add("qk-label");
}
function dressLabels(root){root.querySelectorAll("label:not(.seed-option):not(.keep-harvest):not(.qk-chip)").forEach(l=>{if(!l.querySelector('input[type=checkbox],input[type=radio]'))dressLabel(l);});}

/* ---------- picture chips for short dropdowns ---------- */
const NO_CHIPS=new Set(["place-match","clock-choice","field-tarot","sign-select","practice"]);
function chipify(sel){
 if(sel.multiple||sel.dataset.qk||NO_CHIPS.has(sel.id)||sel.closest(".qk-off-kit"))return;
 sel.dataset.qk="chips";
 const box=el("div","qk-chips");box.setAttribute("role","radiogroup");
 const lab=sel.id&&d.querySelector('label[for="'+CSS.escape(sel.id)+'"]');
 if(lab){if(!lab.id)lab.id="qk-l-"+sel.id;box.setAttribute("aria-labelledby",lab.id);}
 else if(sel.getAttribute("aria-label"))box.setAttribute("aria-label",sel.getAttribute("aria-label"));
 let sig="";
 const build=()=>{
  const opts=[...sel.options];
  sig=opts.map(o=>o.value+"\u0001"+o.text).join("\u0002");
  box.replaceChildren();
  const blank=opts.find(o=>o.value==="");
  box.classList.toggle("qk-faces",sel.id==="dailyMood");
  box.classList.toggle("qk-many",opts.length>7);
  box.classList.toggle("qk-long",opts.length<=7&&opts.some(o=>o.text.length>26));
  for(const o of opts){
   if(o.value===""&&/choose|skip|^—/i.test(o.text))continue; // "Choose or skip" is the empty state, not a chip
   const b=el("button","qk qk-chip");b.type="button";b.setAttribute("role","radio");b.dataset.v=o.value;
   const short=o.text.replace(/\s*·\s*/," · ");
   b.innerHTML='<span class="qk-chip-ico">'+iconFor(o.text)+'</span><span class="qk-chip-t"></span>';
   b.querySelector(".qk-chip-t").textContent=short;
   b.onclick=()=>{
    const v=(sel.value===o.value&&blank&&o.value!=="")?"":o.value;
    if(sel.value===v&&!blank)return;
    sel.value=v;fire(sel,"input","change");sync();
    if(v!==""&&!reduce){b.classList.remove("qk-pop");void b.offsetWidth;b.classList.add("qk-pop");}
    box.dispatchEvent(new CustomEvent("qk-pick",{bubbles:true,detail:{value:v}}));
   };
   b.onkeydown=e=>{
    const all=[...box.querySelectorAll(".qk-chip")],i=all.indexOf(b);
    const k={ArrowRight:1,ArrowDown:1,ArrowLeft:-1,ArrowUp:-1}[e.key];
    if(k){e.preventDefault();const n=all[(i+k+all.length)%all.length];n.focus();n.click();}
   };
   box.append(b);
  }
 };
 const sync=()=>{
  const now=[...sel.options].map(o=>o.value+"\u0001"+o.text).join("\u0002");
  if(now!==sig)build();
  let any=false;
  for(const b of box.querySelectorAll(".qk-chip")){const on=b.dataset.v===sel.value;any=any||on;b.setAttribute("aria-checked",String(on));b.tabIndex=on?0:-1;}
  if(!any){const f=box.querySelector(".qk-chip");if(f)f.tabIndex=0;}
  box.hidden=sel.hidden||sel.closest("[hidden]")!==box.closest("[hidden]");
 };
 build();sel.classList.add("qk-native");sel.after(box);sel.setAttribute("tabindex","-1");sel.setAttribute("aria-hidden","true");
 if(lab)lab.addEventListener("click",e=>{if(e.target.closest("a"))return;e.preventDefault();(box.querySelector('[aria-checked="true"]')||box.querySelector(".qk-chip"))?.focus();});
 syncers.push(sync);sync();
}

/* ---------- steppers for number boxes ---------- */
function stepper(inp){
 if(inp.dataset.qk||inp.closest(".qk-off-kit")||/latitude|longitude/.test(inp.id))return;
 inp.dataset.qk="step";
 const wrap=el("div","qk-step");
 const minus=el("button","qk qk-step-b",I.svg("back"));minus.type="button";minus.setAttribute("aria-label","Less");
 const plus=el("button","qk qk-step-b",I.svg("next"));plus.type="button";plus.setAttribute("aria-label","More");
 const spoons=inp.id==="dailySpoons";
 const min=+inp.min||0,max=inp.max?+inp.max:9999;
 const bump=n=>{const v=inp.value===""?(n>0?min:min):Math.min(max,Math.max(min,(+inp.value||0)+n));inp.value=String(v);fire(inp,"input","change");sync();};
 minus.onclick=()=>{if(inp.value==="")return;bump(-1);};plus.onclick=()=>bump(inp.value===""?0:1);
 inp.parentNode.insertBefore(wrap,inp);wrap.append(minus,inp,plus);
 let row=null,quick=null;
 if(spoons){
  row=el("div","qk-spoons");row.setAttribute("aria-hidden","true");
  for(let i=1;i<=12;i++){const s=el("button","qk qk-spoon",I.svg("spoon"));s.type="button";s.tabIndex=-1;s.title=i+(i===1?" spoon":" spoons");
   s.onclick=()=>{inp.value=String(inp.value===String(i)?i-1:i);fire(inp,"input","change");sync();};row.append(s);}
  wrap.after(row);
 }
 if(inp.id==="dailyMinutes"){
  quick=el("div","qk-quick");
  for(const m of [5,10,20,30,60]){const q=el("button","qk qk-mini");q.type="button";q.textContent=m+" min";q.onclick=()=>{inp.value=String(m);fire(inp,"input","change");sync();};quick.append(q);}
  (row||wrap).after(quick);
 }
 const sync=()=>{
  if(row){const n=+inp.value||0;[...row.children].forEach((s,i)=>s.classList.toggle("on",i<n));row.dataset.more=n>12?"+"+(n-12):"";}
  if(quick)[...quick.children].forEach(q=>q.setAttribute("aria-pressed",String(q.textContent===inp.value+" min")));
 };
 inp.addEventListener("input",sync);syncers.push(sync);sync();
}

/* ---------- small helpers that read better as links-with-icons ---------- */
function softenQuestActions(root){
 root.querySelectorAll(".pq-source-actions").forEach(w=>{
  if(w.dataset.qk)return;w.dataset.qk="1";w.classList.add("qk-softlinks");
  const map=[[/quest/i,"quest","Make it a quest"],[/note/i,"note","Keep a note"],[/my quests/i,"book","My notebook"]];
  [...w.children].forEach(n=>{
   const full=n.textContent.trim();
   const m=/my quests/i.test(full)?map[2]:/quest/i.test(full)?map[0]:/note/i.test(full)?map[1]:null;
   if(!m)return;n.setAttribute("aria-label",full);n.classList.add("qk");n.innerHTML=I.svg(m[1])+'<span></span>';n.lastChild.textContent=m[2];
  });
 });
}

/* ---------- painted medallions for each room on explore.html ---------- */
const MEDAL={daily:["self-room","50% 60%"],reading:["oracle-room","50% 55%"],meditation:["grove-room","50% 50%"],booking:["water-room","50% 50%"],
 self:["self-room","50% 60%"],library:["library-room","50% 45%"],moon:["moon-room","50% 40%"],sun:["sun-room","50% 45%"],crypt:["crypt-room","50% 50%"],
 pool:["pool-room","50% 50%"],atlas:["atlas-room","50% 45%"],intuition:["intuition-room","50% 50%"],flowers:["pool-path","50% 55%"],free:["grove-path","50% 50%"],support:["grove-aerial","50% 50%"]};
// <span data-qk-ico="sun"></span> is filled with that drawing
function drawn(root){root.querySelectorAll("[data-qk-ico]").forEach(n=>{if(!n.firstChild)n.innerHTML=I.svg(n.dataset.qkIco);});}
function medallions(){
 for(const [id,[art,pos]] of Object.entries(MEDAL)){
  const s=$(id);if(!s||!s.classList.contains("panel")||s.querySelector(":scope>.qk-medal"))continue;
  const m=el("div","qk-medal");m.setAttribute("aria-hidden","true");
  m.style.backgroundImage="url(art/"+art+"-small.webp)";m.style.backgroundPosition=pos;
  s.prepend(m);s.classList.add("qk-has-medal");
 }
}

/* ---------- Daily Tending: one question at a time ---------- */
function dailyPath(){
 const sec=$("daily"),form=$("dailyForm");if(!sec||!form||sec.dataset.qk)return;
 sec.dataset.qk="path";sec.classList.add("qk-daily");
 const grid=form.querySelector(".journal-grid");
 const cell=id=>$(id)?.closest(".journal-grid>div");
 const prompt=$("dailyPrompt"),pq=prompt?.nextElementSibling?.classList.contains("pq-source-actions")?prompt.nextElementSibling:null;
 // move the question of the day next to the writing box
 const notes=cell("dailyNotes");
 if(notes&&prompt){notes.prepend(prompt);if(pq)notes.append(pq);}
 const pre=sec.querySelector(":scope>.journal-grid"),tabs=sec.querySelector(".journal-tabs");
 function tuck(grid){
  const box=el("details","qk-when-more"),sum=el("summary");
  const date=$("dailyDate");
  const say=()=>{let t="Today";try{const v=date.value;if(v){const [y,m,dd]=v.split("-").map(Number);const dt=new Date(y,m-1,dd),now=new Date();
   t=(dt.toDateString()===now.toDateString()?"Today · ":"")+dt.toLocaleDateString(undefined,{weekday:"long",month:"long",day:"numeric"});}}catch{}
   sum.innerHTML=I.svg("calendar")+'<span></span><em>change date or rhythm</em>';sum.querySelector("span").textContent=t;};
  say();date?.addEventListener("change",say);syncers.push(()=>{if(!box.open)say();});
  tabs.after(box);box.append(sum,grid);
  return box;
 }
 const STEPS=[
  {key:"when",title:"Dawn or dusk?",nodes:[tabs,pre&&tuck(pre)]},
  {key:"feel",opt:1,title:"How are you, really?",art:"grove-room",pos:"50% 50%",nodes:[cell("dailyMood")]},
  {key:"energy",opt:1,title:"How many spoons today?",art:"sun-path",pos:"50% 60%",nodes:[cell("dailySpoons")]},
  {key:"card",opt:1,title:"A card for the day",art:"oracle-room",pos:"50% 55%",nodes:[cell("dailyCard")]},
  {key:"dream",opt:1,title:"Anything from your dreams?",art:"moon-room",pos:"50% 40%",nodes:[cell("dailyDream")]},
  {key:"practice",opt:1,title:"Did you practise today?",art:"grove-path",pos:"50% 50%",nodes:[cell("dailyPractice"),cell("dailyMinutes")]},
  {key:"reflect",opt:1,title:"Today’s question",art:"pool-room",pos:"50% 50%",nodes:[notes]},
  {key:"still",opt:1,title:"A moment of stillness",art:"grove-aerial",pos:"50% 50%",nodes:[form.querySelector(".well")]},
  {key:"keep",title:"Keep it, or let it go",art:"atlas-room",pos:"50% 45%",nodes:[form.querySelector(":scope>.privacy"),form.querySelector(":scope>.actions"),$("dailyStatus"),$("dailyHistory")?.closest("details"),sec.querySelector(":scope>.fine")]}
 ];
 const ICON={when:"cycle",feel:"peaceful",energy:"spoon",card:"card",dream:"cloud",practice:"lotus",reflect:"feather",still:"timer",keep:"save"};
 // keep-step bits that live outside the form move inside it (they are all type=button)
 const keepStep=STEPS[8];
 for(const n of keepStep.nodes)if(n&&!form.contains(n))form.append(n);
 // headings for each step
 STEPS.forEach((s,i)=>{
  s.nodes=s.nodes.filter(Boolean);
  if(!s.nodes.length)return;
  const head=el("div","qk-step-head");
  head.innerHTML=(s.art?'<div class="qk-step-medal" style="background-image:url(art/'+s.art+'-small.webp);background-position:'+s.pos+'"><span>'+I.svg(ICON[s.key])+'</span></div>':'')+'<p class="qk-step-n">Step '+(i+1)+' of '+STEPS.length+(s.opt?'<span class="qk-opt">optional</span>':'')+'</p><h3 class="qk-step-title"></h3>';
  head.querySelector("h3").textContent=s.title;
  s.nodes[0].parentNode.insertBefore(head,s.nodes[0]);
  s.nodes.unshift(head);
  s.nodes.forEach(n=>n.dataset.qkStep=i);
 });
 // the dawn / dusk buttons become two painted cards
 if(tabs){
  tabs.classList.add("qk-dawndusk");
  const art={dailyDawn:["sun-room","50% 35%","Dawn","Morning tending"],dailyDusk:["moon-room","50% 35%","Dusk","Evening tending"]};
  for(const [id,[a,pos,big,small]] of Object.entries(art)){
   const b=$(id);if(!b)continue;b.classList.add("qk");
   b.innerHTML='<span class="qk-dd-art" style="background-image:url(art/'+a+'-small.webp);background-position:'+pos+'"></span><span class="qk-dd-ico">'+I.svg(id==="dailyDawn"?"sun":"moon")+'</span><span class="qk-dd-t">'+big+'</span><small>'+small+'</small>';
  }
 }
 // stillness timer: small pills; keep step: one gilded save, quiet links for the rest
 form.querySelectorAll(".well [data-quiet], #quietStop").forEach(x=>x.classList.add("qk","qk-mini"));
 const save=form.querySelector(':scope>.actions [type=submit]');
 if(save){save.classList.add("qk","qk-save");save.innerHTML=I.svg("save")+"<span>Keep this ritual</span>";save.setAttribute("aria-label","Save this ritual on this device");}
 [["dailyDelete","trash","Delete this one"],["dailyExport","download","Export my journal"]].forEach(([id,ic,t])=>{const x=$(id);if(!x)return;x.classList.add("qk","qk-quiet");x.setAttribute("aria-label",x.textContent.trim());x.innerHTML=I.svg(ic)+"<span>"+t+"</span>";});
 const priv=form.querySelector(":scope>.privacy");
 if(priv&&!priv.querySelector("details")){const dd=el("details","qk-priv");const sm=el("summary",null,'<span class="qk-lock">'+I.svg("eye")+'</span><span>Private by default: saved only in this browser</span>');const body=el("div");while(priv.firstChild)body.append(priv.firstChild);dd.append(sm,body);priv.append(dd);}
 // the path itself: a vine of buds, and back / next
 const vine=el("nav","qk-vine");vine.setAttribute("aria-label","Daily Tending steps");
 STEPS.forEach((s,i)=>{const b=el("button","qk qk-bud",'<span class="qk-bud-dot">'+I.svg(ICON[s.key])+'</span><span class="qk-bud-t"></span>');b.type="button";b.querySelector(".qk-bud-t").textContent=s.title;b.setAttribute("aria-label","Step "+(i+1)+": "+s.title);b.onclick=()=>go(i,true);vine.append(b);});
 const nav=el("div","qk-nav");
 const back=el("button","qk qk-navb qk-ghost",I.svg("back")+"<span>Back</span>");back.type="button";
 const skip=el("button","qk qk-navb qk-ghost","<span>Skip</span>");skip.type="button";
 const next=el("button","qk qk-navb qk-go","<span>Next</span>"+I.svg("next"));next.type="button";
 const all=el("button","qk qk-linkish");all.type="button";
 nav.append(back,skip,next);
 const head=sec.querySelector(".journal-head");
 head.after(vine);
 form.append(nav);
 const modeRow=el("p","qk-mode");modeRow.append(all);form.after(modeRow);
 const KEY="garden-daily-path-mode";
 let cur=0,one=true;try{one=localStorage.getItem(KEY)!=="all";}catch{}
 const filled=i=>{
  const s=STEPS[i];return s.nodes.some(n=>[...n.querySelectorAll("input[name],select[name],textarea[name]")].some(f=>f.value&&f.value.trim()));
 };
 function paint(){
  sec.classList.toggle("qk-one",one);
  STEPS.forEach((s,i)=>s.nodes.forEach(n=>n.classList.toggle("qk-off",one&&i!==cur)));
  [...vine.children].forEach((b,i)=>{b.classList.toggle("cur",i===cur);b.classList.toggle("done",i!==cur&&filled(i));if(one)b.setAttribute("aria-current",i===cur?"step":"false");else b.removeAttribute("aria-current");});
  back.disabled=cur===0;skip.hidden=cur>=STEPS.length-1||cur===0;
  next.hidden=cur>=STEPS.length-1;
  next.querySelector("span").textContent=cur===STEPS.length-2?"Almost done":cur===0?"Begin":"Next";
  nav.hidden=!one;
  all.textContent=one?"Show every question on one page":"Go back to one question at a time";
 }
 function go(i,focus){
  cur=Math.max(0,Math.min(STEPS.length-1,i));
  if(!one){const t=STEPS[cur].nodes[0];t?.scrollIntoView({behavior:reduce?"auto":"smooth",block:"start"});return;}
  paint();
  sec.classList.remove("qk-turn");void sec.offsetWidth;if(!reduce)sec.classList.add("qk-turn");
  const r=vine.getBoundingClientRect();if(r.top<0||r.top>innerHeight*.6)vine.scrollIntoView({behavior:reduce?"auto":"smooth",block:"start"});
  if(focus){const h=STEPS[cur].nodes[0].querySelector("h3");if(h){h.tabIndex=-1;h.focus({preventScroll:true});}}
 }
 back.onclick=()=>go(cur-1,true);next.onclick=()=>go(cur+1,true);skip.onclick=()=>go(cur+1,true);
 all.onclick=()=>{one=!one;try{localStorage.setItem(KEY,one?"one":"all");}catch{}paint();};
 // picking a feeling moves on by itself
 sec.addEventListener("qk-pick",e=>{if(one&&e.target.closest(".qk-faces")&&e.detail.value)setTimeout(()=>{if(STEPS[cur].key==="feel")go(cur+1,true);},reduce?0:420);});
 // choosing dawn or dusk is a natural "next"
 ["dailyDawn","dailyDusk"].forEach(id=>$(id)?.addEventListener("click",()=>setTimeout(paint,0)));
 // a deep link to a saved entry, or "My saved rituals", should open where it makes sense
 if(/^#daily\/\d{4}/.test(location.hash))cur=6;
 syncers.push(()=>{[...vine.children].forEach((b,i)=>b.classList.toggle("done",i!==cur&&filled(i)));});
 paint();
}

/* ---------- Intention Plot: seeds as little picture cards ---------- */
const SEED_ICON={violet:"flower",calendula:"sun",fern:"leaf"};
function seedCards(){
 d.querySelectorAll(".seed-option:not([data-qk])").forEach(l=>{
  l.dataset.qk="1";const r=l.querySelector("input");if(!r)return;
  const i=el("span","qk-seed-ico",I.svg(SEED_ICON[r.value]||"seed"));r.after(i);
 });
}

/* ---------- run ---------- */
function run(){
 const main=d.querySelector("main")||d.body;
 medallions();
 drawn(main);
 dailyPath();
 dressLabels(main);
 main.querySelectorAll("select").forEach(s=>{if(s.options.length&&s.options.length<=14)chipify(s);});
 main.querySelectorAll('input[type=number]').forEach(stepper);
 softenQuestActions(d);
 seedCards();
 // toggle rows (Quiet Grove: meditation / affirmations / breathwork) become picture chips too
 main.querySelectorAll(".modes:not(.int-choices)>button").forEach(btn=>{
  if(btn.dataset.qk)return;btn.dataset.qk="1";const t=btn.textContent.trim();
  btn.classList.add("qk","qk-chip");btn.innerHTML='<span class="qk-chip-ico">'+iconFor(t)+'</span><span class="qk-chip-t"></span>';btn.querySelector(".qk-chip-t").textContent=t;
  btn.parentElement.classList.add("qk-chips");
 });
 // pages that build controls later (quest notebook dialog, character form) get the same treatment
 const mo=new MutationObserver(()=>{
  d.querySelectorAll("select:not([data-qk])").forEach(s=>{if(s.options.length&&s.options.length<=14&&s.closest("main,dialog")){chipify(s);const l=s.closest("label")||d.querySelector('label[for="'+CSS.escape(s.id||"-")+'"]');if(l)dressLabel(l);}});
  softenQuestActions(d);
  d.querySelectorAll("dialog form,.character-editor,#birth-form,#notes-form,#plot-editor").forEach(f=>dressLabels(f));
  seedCards();
 });
 mo.observe(d.body,{childList:true,subtree:true});
 // page scripts set values without events (loading a saved entry): keep chips honest
 let t=0;const tick=()=>{syncers.forEach(f=>{try{f();}catch{}});
  d.querySelectorAll("label.qk-label").forEach(l=>{if(/\(optional\)/i.test(l.textContent)){l.querySelectorAll(".qk-opt").forEach(x=>x.remove());dressLabel(l);}});
 };
 setInterval(tick,400);
 d.addEventListener("click",()=>{clearTimeout(t);t=setTimeout(tick,30);},true);
 addEventListener("hashchange",()=>setTimeout(tick,60));
}
if(d.readyState==="loading")d.addEventListener("DOMContentLoaded",run);else run();
})();
