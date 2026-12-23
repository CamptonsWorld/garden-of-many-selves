/* Daily Tending, as a page of its own. Same saved journal as the Tree of Self room (rooms.js) and the 3D places
   (world/src/places/keep.js): localStorage "garden-daily-tending-v1" = {preference, entries:{"YYYY-MM-DD|dawn|dusk": {...}}}.
   Nothing is kept until the person presses the button that says so. */
(()=>{
"use strict";
const KEY="garden-daily-tending-v1",$=id=>document.getElementById(id),form=$("tend-form"),main=$("tending");
const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n};
const ymd=d=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-");
const fromYmd=s=>{const [y,m,d]=s.split("-").map(Number);return new Date(y,m-1,d)};
const nice=s=>fromYmd(s).toLocaleDateString(undefined,{weekday:"long",month:"long",day:"numeric"});
const reduce=matchMedia("(prefers-reduced-motion: reduce)");

/* the site's own words (rooms.js) */
const WORDS={
 dawn:{prompt:"What do you need to feel supported today?",spoons:"Available spoons or energy, on your own scale.",notes:"Intention or journal reflection",ph:"What would you like to nurture today?"},
 dusk:{prompt:"What did today teach you? What can you set down before rest?",spoons:"Remaining spoons or energy, on your own scale.",notes:"Reflection, gratitude or release",ph:"What did I notice, appreciate or learn today?"}
};
const MOODS=[
 ["Peaceful",'<path d="M6 30q8-5 16 0t16 0" stroke="#6f9fc4" stroke-width="2.4" fill="none" stroke-linecap="round"/><path d="M10 36q6-3 12 0t12 0" stroke="#9fc2dc" stroke-width="2" fill="none" stroke-linecap="round"/><circle cx="22" cy="17" r="6" fill="#f4dfa0"/>'],
 ["Joyful",'<circle cx="22" cy="22" r="8" fill="#f4c43c"/>'+[0,1,2,3,4,5,6,7].map(i=>{const a=i*Math.PI/4;return`<path d="M${22+Math.cos(a)*11} ${22+Math.sin(a)*11}L${22+Math.cos(a)*16} ${22+Math.sin(a)*16}" stroke="#e8a52a" stroke-width="2.4" stroke-linecap="round"/>`}).join("")],
 ["Hopeful",'<path d="M22 38V22" stroke="#5f8a3a" stroke-width="2.4" stroke-linecap="round"/><path d="M22 26c-10 0-12-8-12-10 8 0 12 4 12 10ZM22 22c0-8 6-12 12-12 0 8-6 12-12 12Z" fill="#8fbf4a" stroke="#5f8a3a" stroke-width="1.4"/><path d="M12 38h20" stroke="#8a6a44" stroke-width="2.4" stroke-linecap="round"/>'],
 ["Neutral",'<path d="M12 28a6 6 0 0 1 2-11 8 8 0 0 1 15-2 6 6 0 0 1 3 13Z" fill="#d9d4c8" stroke="#a39a88" stroke-width="1.4"/>'],
 ["Tired",'<path d="M30 30a12 12 0 1 1-12-18 10 10 0 0 0 12 18Z" fill="#c9c3e8" stroke="#8f86b8" stroke-width="1.4"/><text x="29" y="15" font-size="9" fill="#8f86b8" font-family="Georgia">z</text><text x="34" y="9" font-size="7" fill="#8f86b8" font-family="Georgia">z</text>'],
 ["Anxious",'<path d="M6 16q8-6 14 0t16-2M8 24q8-6 14 0t14 0M6 32q8-6 14 0t16-2" stroke="#8aa6b8" stroke-width="2.4" fill="none" stroke-linecap="round"/>'],
 ["Sad",'<path d="M12 22a6 6 0 0 1 2-11 8 8 0 0 1 15-2 6 6 0 0 1 3 13Z" fill="#a9b6cc" stroke="#7a8aa6" stroke-width="1.4"/><path d="M15 27l-2 5M22 27l-2 6M29 27l-2 5" stroke="#5f8ac4" stroke-width="2.2" stroke-linecap="round"/>'],
 ["Overwhelmed",'<path d="M10 22a6 6 0 0 1 2-11 8 8 0 0 1 15-2 7 7 0 0 1 5 13Z" fill="#7d7f96" stroke="#55576e" stroke-width="1.4"/><path d="M22 22l-4 8h6l-4 9" stroke="#f4c43c" stroke-width="2.4" fill="none" stroke-linejoin="round" stroke-linecap="round"/>'],
 ["Frustrated",'<path d="M22 38c-8 0-11-6-9-12 1 3 3 4 4 4-2-6 2-12 8-15-1 4 1 6 3 8 2-2 2-4 2-6 4 4 5 9 3 14-1 4-5 7-11 7Z" fill="#e8874a" stroke="#b55a2a" stroke-width="1.4"/>'],
 ["Mixed / unsure",'<circle cx="17" cy="17" r="7" fill="#f4c43c"/><path d="M14 30a6 6 0 0 1 2-10 8 8 0 0 1 14-2 6 6 0 0 1 3 12Z" fill="#e4e0d8" stroke="#a39a88" stroke-width="1.4"/>']
];
const PRACTICES=[
 ["Meditation",'<path d="M22 12c4 5 4 11 0 16-4-5-4-11 0-16ZM22 28c-6-1-11-5-12-11 6 0 10 4 12 11ZM22 28c6-1 11-5 12-11-6 0-10 4-12 11Z" fill="#d6b8e8" stroke="#9a7bc0" stroke-width="1.3"/><path d="M8 33h28" stroke="#9a7bc0" stroke-width="2" stroke-linecap="round"/>'],
 ["Breathwork",'<path d="M6 18h20a5 5 0 1 0-5-5M6 26h26a5 5 0 1 1-5 5M6 22h14" stroke="#6f9fc4" stroke-width="2.4" fill="none" stroke-linecap="round"/>'],
 ["Yoga",'<circle cx="22" cy="9" r="3.4" fill="#c99a45"/><path d="M22 13v12M22 17l-10-5M22 17l10-5M22 25l-8 11M22 25l8 11" stroke="#8a6a2a" stroke-width="2.6" stroke-linecap="round"/>'],
 ["Qigong",'<circle cx="22" cy="22" r="13" fill="#f3ecdc" stroke="#6b4f38" stroke-width="1.6"/><path d="M22 9a6.5 6.5 0 0 1 0 13 6.5 6.5 0 0 0 0 13 13 13 0 0 1 0-26Z" fill="#3d2a1c"/><circle cx="22" cy="15.5" r="2" fill="#3d2a1c"/><circle cx="22" cy="28.5" r="2" fill="#f3ecdc"/>'],
 ["Affirmations",'<path d="M22 34C10 26 8 18 14 14c4-2 7 1 8 4 1-3 4-6 8-4 6 4 4 12-8 20Z" fill="#e89aa8" stroke="#b55a6e" stroke-width="1.4"/>'],
 ["Quiet reflection",'<rect x="17" y="18" width="10" height="18" rx="2" fill="#f3ecdc" stroke="#a38a6a" stroke-width="1.3"/><path d="M22 6c3 4 3 7 0 10-3-3-3-6 0-10Z" fill="#f4b84a"/><path d="M22 16v2" stroke="#3d2a1c" stroke-width="1.4"/>'],
 ["Rest",'<path d="M6 30V18M6 26h32v6M10 26v-5h10v5" stroke="#8f86b8" stroke-width="2.4" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="M34 12a6 6 0 1 1-6-6 5 5 0 0 0 6 6Z" fill="#c9c3e8"/>'],
 ["Other",'<path d="M22 6l3 11 11 3-11 3-3 11-3-11-11-3 11-3Z" fill="#f4dfa0" stroke="#c99a45" stroke-width="1.3"/>']
];
const icon=(svg,label)=>`<svg viewBox="0 0 44 44" aria-hidden="true">${svg}</svg>`;

/* ------------------------------------------------------------------ state */
let state={entries:{},preference:"both"},storageOK=true;
try{const raw=localStorage.getItem(KEY);if(raw){const p=JSON.parse(raw);if(p&&p.entries&&typeof p.entries==="object")state=p}}catch{storageOK=false}
if(!["both","dawn","dusk"].includes(state.preference))state.preference="both";
const now=new Date(),today=ymd(now);
let date=today,phase=state.preference==="both"?(now.getHours()<12?"dawn":"dusk"):state.preference,dirty=false;
const hash=location.hash.match(/^#(\d{4}-\d{2}-\d{2})(?:\/(dawn|dusk))?$/);if(hash){date=hash[1];if(hash[2])phase=hash[2]}
const key=()=>date+"|"+phase;
function write(){try{localStorage.setItem(KEY,JSON.stringify(state));storageOK=true;try{dispatchEvent(new CustomEvent("garden-tending"))}catch{}return true}catch{storageOK=false;return false}}

/* ------------------------------------------------------------------ building */
function picker(box,items,name){
 const buttons=items.map(([value,svg],i)=>{const b=el("button","mood");b.type="button";b.setAttribute("role","radio");b.dataset.value=value;b.innerHTML=icon(svg);b.append(el("span",null,value));
  b.onclick=()=>{const input=form.elements[name];input.value=input.value===value?"":value;sync();changed()};
  b.onkeydown=e=>{const k={ArrowRight:1,ArrowDown:1,ArrowLeft:-1,ArrowUp:-1}[e.key];if(!k)return;e.preventDefault();const n=buttons[(i+k+buttons.length)%buttons.length];n.focus();n.click()};
  box.append(b);return b});
 const hidden=el("input");hidden.type="hidden";hidden.name=name;form.append(hidden);
 const sync=()=>{const v=hidden.value;let any=false;for(const b of buttons){const on=b.dataset.value===v;b.setAttribute("aria-checked",String(on));b.tabIndex=on?0:-1;any||=on}if(!any)buttons[0].tabIndex=0};
 picker[name]=sync;return sync;
}
picker($("moods"),MOODS,"mood");picker($("practices"),PRACTICES,"practice");
function jar(n){
 // Two staggered rows stay within the glass. The clip is a safeguard for SVG rounding.
 const rim="M24 43h72v11q10 7 10 18v58q0 18-18 18H32q-18 0-18-18V72q0-11 10-18Z";
 let s='<defs><clipPath id="inside-jar"><path d="'+rim+'"/></clipPath>'+
 '<linearGradient id="jg"><stop stop-color="#a6d5cd" stop-opacity=".6"/><stop offset=".41" stop-color="#f9fff2" stop-opacity=".1"/><stop offset="1" stop-color="#6aa9aa" stop-opacity=".4"/></linearGradient>'+
 '<linearGradient id="honey"><stop stop-color="#c18a35"/><stop offset=".52" stop-color="#ffdf8d"/><stop offset="1" stop-color="#b67e27"/></linearGradient></defs>'+
 '<path d="'+rim+'" fill="#c3e2db" fill-opacity=".55"/><g clip-path="url(#inside-jar)">';
 const visible=Math.min(14,n);
 for(let i=0;i<visible;i++){
  const row=i<7?0:1, count=row?visible-7:Math.min(visible,7);
  const slot=i%7-(count-1)/2;
  const x=60+slot*11, y=59+row*23+Math.abs(slot)*2;
  s+='<g transform="translate('+x+' '+y+') rotate('+(slot*1.6)+')" stroke="#85511d" stroke-width="1.1">'+
   '<path d="M-1.4 7L-2.2 '+(134-y)+'q2 4 4.4 0L1.4 7Z" fill="url(#honey)"/>'+
   '<ellipse rx="5" ry="8.3" fill="url(#honey)"/><path d="M-2 2Q-4-3 0-5" stroke="#fff8d5" stroke-width="1.7" stroke-linecap="round" fill="none"/></g>';
 }
 s+='</g><path d="'+rim+'" stroke="#517b74" stroke-width="2.1" fill="url(#jg)"/>'+
 '<path d="M20 78v39M25 131q1 8 9 8" fill="none" stroke="white" opacity=".8" stroke-width="2.8" stroke-linecap="round"/>'+
 '<rect x="18" y="35" width="84" height="12" rx="4" fill="url(#honey)" stroke="#85511d" stroke-width="1.6"/>';
 if(n>14)s+='<rect x="35" y="106" width="50" height="24" rx="11" fill="#fff6db" stroke="#ac8432"/><text x="60" y="123" text-anchor="middle" font-family="Georgia" font-size="15" fill="#3d2a1c">+'+(n-14)+'</text>';
 $("jar").innerHTML='<svg viewBox="0 0 120 160">'+s+'</svg>';
}
function spoons(){const v=form.elements.spoons.value,n=v===""?0:Math.max(0,Math.min(999,Math.round(+v)||0));$("spoon-out").textContent=v===""?"–":String(n);jar(n)}
$("spoon-more").onclick=()=>{const f=form.elements.spoons;f.value=String(Math.min(999,(+f.value||0)+1));spoons();changed()};
$("spoon-less").onclick=()=>{const f=form.elements.spoons;f.value=String(Math.max(0,(+f.value||0)-1));spoons();changed()};
$("spoon-clear").onclick=()=>{form.elements.spoons.value="";spoons();changed()};

function cardFace(){
 form.elements.card.dispatchEvent(new Event("garden-show-card"));
 const morning=state.entries[date+"|dawn"];
 $("card-hint").textContent=phase==="dusk"&&morning?.card?"This morning’s card: "+morning.card+". Consider what it meant to you today.":"Keep this page to remember your card.";
}
form.elements.card.addEventListener("input",cardFace);

/* the days along the top */
function days(){
 const box=$("days");box.replaceChildren();
 for(let i=20;i>=-0;i--){
  const d=new Date(now.getFullYear(),now.getMonth(),now.getDate()-i),k=ymd(d),b=el("button","day");b.type="button";
  if(k===today)b.classList.add("today");if(k===date)b.setAttribute("aria-current","date");
  const marks=el("span","marks");for(const p of ["dawn","dusk"]){const m=el("i",p+(state.entries[k+"|"+p]?" on":""));marks.append(m)}
  // Keep the visible weekday and number as the button name. Announce the full date and saved visits separately.
  b.append(el("small",null,k===today?"Today":d.toLocaleDateString(undefined,{weekday:"short"}))," ",el("b",null,String(d.getDate())),marks);
  const kept=["dawn","dusk"].filter(p=>state.entries[k+"|"+p]);
  b.setAttribute("aria-description",d.toLocaleDateString(undefined,{weekday:"long",month:"long",day:"numeric"})+(kept.length?", "+kept.join(" and ")+" kept":""));
  b.onclick=()=>{if(go(k,phase))box.querySelector("[aria-current]")?.focus({preventScroll:true})};box.append(b);
 }
 requestAnimationFrame(()=>{const c=box.querySelector("[aria-current]");if(c)box.scrollLeft=c.offsetLeft-box.clientWidth/2+c.offsetWidth/2});
}

/* ------------------------------------------------------------------ showing a page */
function show(){
 const e=state.entries[key()]||{},w=WORDS[phase];
 main.dataset.phase=phase;
 $("guided-tending").href="explore.html#daily/"+date+"/"+phase;
 $("tend-status").textContent="";
 $("phase-dawn").setAttribute("aria-pressed",String(phase==="dawn"));$("phase-dusk").setAttribute("aria-pressed",String(phase==="dusk"));
 $("tend-date").textContent=(date===today?"Today · ":"")+nice(date)+" · "+(phase==="dawn"?"Dawn":"Dusk");
 $("tend-prompt").textContent=w.prompt;$("spoon-label").textContent=w.spoons;$("notes-label").textContent=w.notes;$("notes").placeholder=w.ph;
 for(const f of ["mood","spoons","fatigue","card","dream","practice","minutes","notes","support"])form.elements[f].value=e[f]??"";
 $("support").placeholder=phase==="dawn"?"A little help with…":"Tonight I can let go of…";
 picker.mood();picker.practice();spoons();cardFace();
 $("tend-state").textContent=e.savedAt?"Kept on "+new Date(e.savedAt).toLocaleString(undefined,{month:"short",day:"numeric",hour:"numeric",minute:"2-digit"})+". Change anything and keep it again.":storageOK?"Nothing kept in this browser for this "+(phase==="dawn"?"morning":"evening")+" yet.":"This browser can’t keep pages right now. You can still reflect here.";
 $("delete").hidden=!e.savedAt;
 dirty=false;days();renderHistory();
 window.Garden?.setArt?.(phase==="dawn"?"sun-room":"moon-room");
}
function go(nextDate,nextPhase){
 if(nextDate===date&&nextPhase===phase)return true;
 if(dirty&&!confirm("Leave this page without keeping it? Keep it first if you want it."))return false;
 date=nextDate;phase=nextPhase;history_replace();show();return true;
}
const history_replace=()=>{try{history.replaceState(null,"","#"+date+"/"+phase)}catch{}};
function changed(){dirty=true;$("tend-state").textContent="Changes stay here until you choose Keep this page.";$("tend-status").textContent="Not kept yet.";}
form.addEventListener("input",e=>{if(e.target.name)changed()});
$("phase-dawn").onclick=()=>go(date,"dawn");$("phase-dusk").onclick=()=>go(date,"dusk");

function renderHistory(){
 const ul=$("history");ul.replaceChildren();
 const keys=Object.keys(state.entries).sort().reverse();
 if(!keys.length){const li=el("li","page-empty","No pages kept yet. The first one can be a single word.");ul.append(li);return}
 for(const k of keys){const [d,p]=k.split("|"),e=state.entries[k]||{},li=el("li"),b=el("button");b.type="button";
  const dot=el("span","dot "+p);dot.setAttribute("aria-hidden","true");const mid=el("div");mid.append(el("b",null,nice(d)+" · "+(p==="dawn"?"Dawn":"Dusk")),el("small",null,[e.mood,e.support&&String(e.support).slice(0,60),e.notes&&("“"+String(e.notes).slice(0,60)+(String(e.notes).length>60?"…":"")+"”")].filter(Boolean).join(" · ")||"A page kept"));
  b.append(dot,mid,el("small",null,"Open"));b.onclick=()=>{if(go(d,p))scrollTo({top:0,behavior:reduce.matches?"auto":"smooth"})};li.append(b);ul.append(li)}
}

form.addEventListener("submit",e=>{
 e.preventDefault();
 const before=state.entries[key()],fields={};
 for(const f of ["mood","spoons","fatigue","card","dream","practice","minutes","notes","support"])fields[f]=String(form.elements[f].value??"").slice(0,f==="card"?200:5000);
 state.entries[key()]={...before,...fields,savedAt:new Date().toISOString()};
 if(write()){dirty=false;show();say("Kept on this device. This page is yours.");window.Garden?.lumina?.act?.("nod")}
 else{if(before)state.entries[key()]=before;else delete state.entries[key()];say("This browser couldn’t keep it. Copy your words somewhere safe before leaving.")}
});
$("delete").onclick=()=>{
 if(!state.entries[key()])return;if(!confirm("Delete this kept page from this browser?"))return;
 const before=state.entries[key()];delete state.entries[key()];
 if(write()){show();say("Page deleted.")}else{state.entries[key()]=before;say("The page couldn’t be deleted.")}
};
$("clear-all").onclick=()=>{
 if(!confirm("Delete EVERY Daily Tending page in this browser? Download your journal first if you want a copy."))return;
 const old=state.entries;state.entries={};if(write()){show();say("Every page deleted.")}else{state.entries=old;say("The pages couldn’t be deleted.")}
};
$("export").onclick=()=>{
 const rows=Object.entries(state.entries).sort(([a],[b])=>a.localeCompare(b));if(!rows.length){say("No pages kept yet.");return}
 const data={format:"Daily Tending journal",exportedAt:new Date().toISOString(),entries:rows.map(([k,v])=>({date:k.split("|")[0],ritual:k.split("|")[1],...v}))};
 const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:"application/json"})),a=el("a");a.href=url;a.download="my-daily-tending-journal.json";document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),2000);
 say("Your journal is downloading. Keep the file somewhere private.");
};
$("preference").value=state.preference;
$("preference").onchange=e=>{state.preference=e.target.value;if(!write())say("Couldn’t remember that in this browser.");if(state.preference!=="both"&&state.preference!==phase)go(date,state.preference)};
const say=t=>{$("tend-status").textContent=t;window.Garden?.toast?.(t)};
addEventListener("beforeunload",e=>{if(dirty){e.preventDefault();e.returnValue=""}});
addEventListener("storage",e=>{if(e.key!==KEY&&e.key!==null)return;try{const p=JSON.parse(localStorage.getItem(KEY));if(p&&p.entries)state=p}catch{}if(!dirty)show();else{days();renderHistory()}});

/* stillness */
let clock=0,deadline=0,total=0;
const arc=$("ring-arc"),C=276.5;
function tick(){const left=Math.max(0,Math.ceil((deadline-Date.now())/1000));$("quiet-time").textContent=Math.floor(left/60)+":"+String(left%60).padStart(2,"0");arc.style.strokeDashoffset=String(C*(left/total));if(!left){clearInterval(clock);clock=0;$("quiet-status").textContent="Your quiet moment is complete.";window.Garden?.sound?.chime?.()}}
document.querySelectorAll("[data-quiet]").forEach(b=>b.onclick=()=>{clearInterval(clock);total=+b.dataset.quiet;deadline=Date.now()+total*1000;$("quiet-status").textContent="Quiet time. Rest however is comfortable.";tick();clock=setInterval(tick,250)});
$("quiet-stop").onclick=()=>{clearInterval(clock);clock=0;$("quiet-time").textContent="0:00";arc.style.strokeDashoffset=String(C);$("quiet-status").textContent="Timer stopped."};

show();
})();
