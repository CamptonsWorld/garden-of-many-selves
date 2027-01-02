/* Garden of Many Selves · shared experience layer (v2)
   Soundscape (generated live with Web Audio, no audio files), full-bleed art stage,
   fireflies, ornate button feel, menu, Lumina the guide, page transitions. */
(()=>{"use strict";
const root=document.documentElement;root.classList.add("g");
const reduce=matchMedia("(prefers-reduced-motion: reduce)");
const page=(location.pathname.split("/").pop()||"index.html").replace(/\.html?$/,"")||"index";
const guideReplays=page==="map"||page==="atlas";
const store={get(k){try{return localStorage.getItem(k)}catch{return null}},set(k,v){try{localStorage.setItem(k,v)}catch{}}};
const base=(()=>{const s=document.currentScript&&document.currentScript.src;return s?s.replace(/ui\/garden-ui\.js.*$/,""):""})();
const asset=p=>base+p;

/* ------------------------------------------------------------------ places */
const PLACES={
 campfire:{name:"The Campfire",line:"Find a place by the fire.",href:"map.html#arrive-campfire",scene:"night"},
 cove:{name:"The Cove Community",line:"The weekly circle at the mouth of the creek.",href:"map.html#arrive-cove",scene:"water"},
 pool:{name:"Reflection Pool",line:"Write or revisit a reflection.",href:"map.html#arrive-pool",scene:"pool"},
 intuition:{name:"Star Observatory",line:"A birth chart and the sky you were born under.",href:"map.html#arrive-intuition",scene:"stars"},
 sun:{name:"Sun Terrace",line:"How you show up in the world.",href:"map.html#arrive-sun",scene:"day"},
 grove:{name:"Quiet Grove",line:"Rest beneath the birches.",href:"map.html#arrive-grove",scene:"forest"},
 self:{name:"Tree of Self",line:"Plant an intention, tend your day.",href:"map.html#arrive-self",scene:"forest"},
 moon:{name:"Moon Garden",line:"Dreams and the images that stay.",href:"map.html#arrive-moon",scene:"night"},
 library:{name:"Wisdom Library",line:"Free practices and prompts.",href:"map.html#arrive-library",scene:"library"},
 water:{name:"Healing Waters",line:"Reflection, readings and Reiki.",href:"map.html#arrive-water",scene:"water"},
 oracle:{name:"Oracle Nook",line:"Draw a card for reflection.",href:"map.html#arrive-oracle",scene:"night"},
 crypt:{name:"The Shadow Crypt",line:"Gentle shadow-work prompts.",href:"map.html#arrive-crypt",scene:"cave"},
 labyrinth:{name:"The Labyrinth",line:"Hunches, lantern maze, hidden symbols.",href:"map.html#arrive-labyrinth",scene:"night"},
 atlas:{name:"Personal Atlas",line:"Your living manuscript.",href:"map.html#arrive-atlas",scene:"library"}
};
const thumb=(id,kind="path")=>asset("ui/thumbs/"+id+"-"+kind+".webp");

/* page → backdrop art + sound scene */
const PAGE={
 moonlight:{art:"moon-room",scene:"night"},
 services:{art:"water-room",scene:"water"},atlas:{art:"atlas-room",scene:"library"},quests:{art:"world-coast",scene:"forest"},
 character:{art:"atlas-path",scene:"library"},tending:{art:"sun-room",scene:"day"},profile:{art:"atlas-room",scene:"library"},"first-steps":{art:"self-path",scene:"forest"},hearth:{art:"grove-room",dim:1,scene:"night"},familiar:{art:"moon-room",dim:1,scene:"night"},"familiar-ai":{art:"moon-room",dim:1,scene:"night"},u:{art:"atlas-room",dim:1,scene:"library"},chat:{art:"campfire",dim:1,scene:"night"},forum:{art:"cove-circle",dim:1,scene:"water"},intentions:{art:"self-room",scene:"forest"},observatory:{art:"intuition-room",scene:"stars"},
 "crypt-chamber":{art:"crypt-room",scene:"cave",dim:1},labyrinth:{art:"labyrinth-room",scene:"night"},explore:{art:"self-room",scene:"forest"},
 den:{scene:"forest"},cove:{scene:"water"},"cove-tea":{scene:"water"},index:{scene:"threshold"},map:{scene:"map"}
};
const EXPLORE={pool:"pool",intuition:"labyrinth",sun:"sun",meditation:"grove",self:"self",daily:"self",moon:"moon",library:"library",booking:"water",reading:"oracle",crypt:"crypt",atlas:"atlas",flowers:"atlas",free:"library",support:"library"};

/* =================================================================== SOUND */
const Sound=(()=>{
 let ctx=null,woods=null,loading=null,sleep=0,scene="threshold",room="",speaking=false;
 let on=store.get("garden-sound-v2")!=="off";
 const embedded=window.frameElement?.id==="activity-frame"||(window.parent!==window&&new URLSearchParams(location.search).get("embed")==="1");
 function sync(){
  clearTimeout(sleep);
  const enabled=on&&!document.hidden;
  woods?.play(enabled);
  if(ctx&&!enabled)sleep=setTimeout(()=>{if(!on||document.hidden)ctx.suspend()?.catch(()=>{})},500);
 }
 function listenState(){
  if(on && ctx?.state==="running")try{sessionStorage.setItem("garden-sound-started","1")}catch{}
  const waiting=on && !!ctx && ctx.state!=="running";
  document.querySelectorAll(".g-sound").forEach(b=>{
   b.classList.toggle("needs-tap",waiting);
   b.title=waiting?"Tap for sound":on?"Mute the Garden":"Listen to the Garden";
   const label=b.querySelector(".g-lbl");
   const text=waiting?"Tap for sound":on?"Sound on":"Sound off";
   if(label)label.textContent=text;
   b.setAttribute("aria-label",text);
   b.title=waiting?"Garden sounds: tap to begin":on?"Garden sounds are on":"Garden sounds are off";
  });
 }
 function start(){
  if(!on||embedded||document.hidden)return;
  // Unlock audio on the gesture itself, including on iOS. Loading the sound
  // module later must never re-enable sound someone switched off in the meantime.
  const Audio=window.AudioContext||window.webkitAudioContext;
  if(!Audio)return;
  try{ctx??=new Audio()}catch{return}
  ctx.onstatechange=listenState;listenState();
  if(ctx.state!=="running")ctx.resume()?.catch(()=>{});
  if(!loading)loading=import(new URL(asset("ui/woodland.js?v=cove1"),location.href).href).then(m=>{
   woods=m.createWoodland(ctx);woods.place(scene,room);woods.speech(speaking);sync();
  }).catch(()=>{loading=null});
  sync();
 }
 function set(value){
  on=!!value;store.set("garden-sound-v2",on?"on":"off");
  if(on)start();else sync();
  document.querySelectorAll(".g-sound").forEach(b=>{
   b.setAttribute("aria-pressed",String(on));b.classList.remove("g-nudge");
   const label=b.querySelector(".g-lbl");if(label)label.textContent=on?"Sound on":"Sound off";b.title=on?"Garden sounds are on":"Garden sounds are off";
  });
  listenState();window.dispatchEvent(new CustomEvent("garden:sound",{detail:on}));
 }
 document.addEventListener("visibilitychange",()=>{if(ctx&&on&&!document.hidden)start();else sync()});
 addEventListener("pagehide",()=>{woods?.play(false);ctx?.suspend()?.catch(()=>{})});
 addEventListener("pageshow",e=>{if(e.persisted&&ctx&&on)start()});
 return{get on(){return on},set,start,resumeIfOn:start,
  get waiting(){return !!ctx&&on&&ctx.state!=="running"},
  volume(v){woods?.volume(v);store.set("garden-ambience",String(v))},
  ui(kind){if(on)woods?.cue(kind)},
  scene(name,id=""){if(name&&(name!==scene||room!==id)){scene=name;room=id;woods?.place(scene,room)}},
  get current(){return scene},
  speech(active){speaking=active;woods?.speech(active)}
 };
})();

/* ============================================================== STAGE ART */
let stage,artNodes=[],artIx=0,currentArt="";
function setArt(name,dim){
 if(!stage||!name||name===currentArt)return;currentArt=name;
 const next=artNodes[artIx^=1],prev=artNodes[artIx^1];
 const img=new Image();img.onload=()=>{if(currentArt!==name)return;next.style.backgroundImage="url('"+img.src+"')";requestAnimationFrame(()=>{if(currentArt!==name)return;next.classList.add("on");prev.classList.remove("on")})};
 img.src=asset("art/"+name+".webp");
}
function buildStage(){
 stage=document.createElement("div");stage.id="g-stage";stage.setAttribute("aria-hidden","true");
 artNodes=[document.createElement("div"),document.createElement("div")];artNodes.forEach(n=>{n.className="g-art";stage.append(n)});
 document.body.prepend(stage);root.classList.add("g-art");
}

/* ============================================================== FIREFLIES */
function fireflies(target){
 if(reduce.matches)return;
 const c=target||document.createElement("canvas");if(!target){c.id="g-flies";document.body.prepend(c)}
 const x=c.getContext("2d");let w,h,dpr,flies=[],mx=-999,my=-999,run=true;
 const spr=document.createElement("canvas");spr.width=spr.height=64;const s=spr.getContext("2d"),gr=s.createRadialGradient(32,32,0,32,32,32);gr.addColorStop(0,"rgba(255,248,210,1)");gr.addColorStop(.18,"rgba(255,214,120,.85)");gr.addColorStop(.5,"rgba(244,184,96,.18)");gr.addColorStop(1,"rgba(244,184,96,0)");s.fillStyle=gr;s.fillRect(0,0,64,64);
 function size(){dpr=1;w=c.clientWidth||innerWidth;h=c.clientHeight||innerHeight;c.width=w*dpr;c.height=h*dpr;const n=Math.round(Math.min(60,Math.max(18,w*h/26000)));while(flies.length<n)flies.push({x:Math.random()*w,y:Math.random()*h,vx:0,vy:0,p:Math.random()*6.28,s:6+Math.random()*12,sp:.15+Math.random()*.35});flies.length=n}
 const move=e=>{mx=e.clientX;my=e.clientY};
 size();addEventListener("resize",size);addEventListener("pointermove",move,{passive:true});
 let seen=true;const wake=()=>{const was=run;run=!document.hidden&&seen;if(run&&!was){last=performance.now();requestAnimationFrame(f)}};
 const observer=new IntersectionObserver(es=>{seen=es[0].isIntersecting;wake()});
 document.addEventListener("visibilitychange",wake);observer.observe(c);
 let last=performance.now();
 function f(t){if(!run||!c.isConnected)return;const dt=Math.min(50,t-last)/16.7;last=t;x.setTransform(dpr,0,0,dpr,0,0);x.clearRect(0,0,w,h);
  for(const p of flies){p.p+=.012*dt;p.vx+=(Math.cos(p.p*1.3)*.02+(Math.random()-.5)*.03)*dt;p.vy+=(Math.sin(p.p)*.02-.004+(Math.random()-.5)*.03)*dt;
   const dx=p.x-mx,dy=p.y-my,d2=dx*dx+dy*dy;if(d2<16000){const k=(1-d2/16000)*.25;p.vx+=dx/Math.sqrt(d2+1)*k;p.vy+=dy/Math.sqrt(d2+1)*k}
   p.vx*=.96;p.vy*=.96;p.x+=p.vx*p.sp*dt*2;p.y+=p.vy*p.sp*dt*2;if(p.x<-20)p.x=w+20;if(p.x>w+20)p.x=-20;if(p.y<-20)p.y=h+20;if(p.y>h+20)p.y=-20;
   const a=.35+.65*Math.max(0,Math.sin(p.p*2.2));x.globalAlpha=a;x.drawImage(spr,p.x-p.s,p.y-p.s,p.s*2,p.s*2)}
  requestAnimationFrame(f)}
 requestAnimationFrame(f);
 return ()=>{run=false;observer.disconnect();removeEventListener("resize",size);removeEventListener("pointermove",move);document.removeEventListener("visibilitychange",wake)};
}

/* ======================================================= CURSOR TRAIL */
function trail(){
 if(reduce.matches||!matchMedia("(pointer:fine)").matches)return;
 const c=document.createElement("canvas");c.id="g-trail";c.setAttribute("aria-hidden","true");document.body.append(c);
 const x=c.getContext("2d");let w=0,h=0,dpr=1,motes=[],on=false,lx=-1,ly=-1;
 function size(){dpr=Math.min(2,devicePixelRatio||1);w=innerWidth;h=innerHeight;c.width=w*dpr;c.height=h*dpr}size();addEventListener("resize",size);
 addEventListener("pointermove",e=>{if(e.pointerType!=="mouse")return;const d=Math.hypot(e.clientX-lx,e.clientY-ly);lx=e.clientX;ly=e.clientY;if(d<3)return;
  const n=Math.min(3,1+(d/22|0));for(let i=0;i<n;i++)motes.push({x:e.clientX+(Math.random()-.5)*6,y:e.clientY+(Math.random()-.5)*6,vx:(Math.random()-.5)*.5,vy:-.15-Math.random()*.45,l:1,r:1+Math.random()*1.8});
  if(motes.length>90)motes.splice(0,motes.length-90);if(!on){on=true;requestAnimationFrame(f)}},{passive:true});
 function f(){x.setTransform(dpr,0,0,dpr,0,0);x.clearRect(0,0,w,h);
  for(const m of motes){m.l-=.022;m.x+=m.vx;m.y+=m.vy;m.vy-=.004;const a=Math.max(0,m.l);x.globalAlpha=a*.9;x.fillStyle="#ffe4a0";x.beginPath();x.arc(m.x,m.y,m.r*(.5+a*.6),0,6.283);x.fill();x.globalAlpha=a*.25;x.beginPath();x.arc(m.x,m.y,m.r*4*a,0,6.283);x.fill()}
  motes=motes.filter(m=>m.l>0);if(motes.length)requestAnimationFrame(f);else{on=false;x.clearRect(0,0,w,h)}}
}

/* ============================================================ GLASS + REVEAL */
function alphaOf(el){const m=getComputedStyle(el).backgroundColor.match(/rgba?\(([^)]+)\)/);if(!m)return 0;const p=m[1].split(/[ ,/]+/).filter(Boolean);return p.length>3?parseFloat(p[3]):1}
const ART_V=["","g-art-vine","g-art-moons","g-art-sprig"];let artN=0;
function glassify(scope=document){
 const sel="main section,main article,main aside,main details,main form,main figure,main li,main .panel,main>div,.quest-wrap section,.quest-wrap article,#quest-app section,#quest-app article,dialog";
 for(const el of scope.querySelectorAll(sel)){
  if(el.classList.contains("g-glass")||el.closest(".g-noglass")||el.closest("#g-menu,#g-guide"))continue;
  const r=el.getBoundingClientRect();if(r.width<150)continue;
  if(alphaOf(el)>=.55&&!el.parentElement.closest(".g-glass")){el.classList.add("g-glass");if(r.height<150||r.width<300)el.classList.add("g-slim");else{const v=ART_V[artN++%ART_V.length];if(v)el.classList.add(v)}}
 }
}
function reveal(){
 if(reduce.matches||!("IntersectionObserver" in window))return;
 const io=new IntersectionObserver(es=>{for(const e of es)if(e.isIntersecting){e.target.classList.add("in");io.unobserve(e.target)}},{rootMargin:"0px 0px -8% 0px"});
 const items=document.querySelectorAll("main section,main article,main .field-card,main .satchel>li,#quest-app article,.g-reveal");
 let i=0;for(const el of items){if(el.closest(".g-norev")||el.hidden)continue;const r=el.getBoundingClientRect();if(r.top<innerHeight*.92)continue;el.classList.add("g-rev");el.style.setProperty("--rd",(i++%4)*90+"ms");io.observe(el)}
}

/* ======================================================= CARD THUMBNAILS */
const CARD_ART=[[/character/i,"atlas","path"],[/daily tending/i,"self","room"],[/reflection pool/i,"pool","room"],[/quests?/i,"grove","aerial"],[/herbarium|flower/i,"atlas","room"],[/intention/i,"self","path"],[/observation|star|birth/i,"intuition","room"],[/dream|moon/i,"moon","room"],[/labyrinth|symbol/i,"labyrinth","room"],[/library|free/i,"library","room"],[/reading|card/i,"oracle","room"],[/reiki|water/i,"water","room"],[/shadow|crypt/i,"crypt","room"],[/grove|rest/i,"grove","path"]];
function cardThumbs(){document.querySelectorAll(".field-card").forEach(c=>{if(c.querySelector(".g-thumb"))return;const t=(c.querySelector("h3")||c).textContent;const m=CARD_ART.find(([r])=>r.test(t));if(!m)return;const d=document.createElement("div");d.className="g-thumb";d.style.backgroundImage="url('"+thumb(m[1],m[2])+"')";c.prepend(d)})}
function heroCue(){const h=document.querySelector(".field-hero,.plot-hero,.quest-hero,.chapter-card,body>main>.hero");if(!h||h.querySelector(".g-hero-cue"))return;const c=document.createElement("span");c.className="g-hero-cue";c.setAttribute("aria-hidden","true");c.textContent="Scroll to begin";h.append(c)}

/* ============================================================== TOP BAR */
const ICON={
 sound:'<svg viewBox="0 0 24 24"><path d="M4 10v4h3l5 4V6L7 10z"/><path class="g-wave" d="M16 9.5a4 4 0 0 1 0 5"/><path class="g-wave" d="M18.5 7a7.5 7.5 0 0 1 0 10"/><path class="g-mute" d="M16.5 9.5l5 5M21.5 9.5l-5 5"/></svg>',
 menu:'<svg viewBox="0 0 24 24"><path d="M4 7h16M4 12h16M4 17h10"/></svg>',
 map:'<svg viewBox="0 0 24 24"><path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2z"/><path d="M9 4v14M15 6v14"/></svg>'
};
function soundButton(){const b=document.createElement("button");b.type="button";b.className="g-icon-btn g-sound";b.setAttribute("aria-pressed",String(Sound.on));b.setAttribute("aria-label",Sound.on?"Sound on":"Sound off");b.title=Sound.on?"Garden sounds are on":"Garden sounds are off";b.innerHTML=ICON.sound+'<span class="g-lbl">'+(Sound.on?"Sound on":"Sound off")+"</span>";if(!Sound.on&&!store.get("garden-sound-seen"))b.classList.add("g-nudge");b.onclick=()=>{store.set("garden-sound-seen","1");if(Sound.waiting){Sound.start();return}Sound.set(!Sound.on);if(Sound.on)Sound.ui("open")};return b}
/* who you are, in the corner of every page: your picture (to your place in the Garden), or Join (to your first steps).
   Read straight from the profile this browser keeps, so no page has to load anything more for it. */
function youChip(){
 const a=document.createElement("a");
 function paint(){
  let p=null;try{p=JSON.parse(localStorage.getItem("garden-profile-v1"))}catch{}
  if(!p||typeof p!=="object"||typeof p.pub!=="string"){a.className="g-join";a.href=asset("first-steps.html");a.removeAttribute("aria-label");a.title="Join the Garden: all it asks is your name";a.textContent="Join";a.hidden=page==="first-steps";return}
  a.hidden=false;a.className="g-you";a.href=asset("profile.html");a.title="Your place in the Garden";
  const name=typeof p.name==="string"?p.name.trim().slice(0,38):"",color=/^#[0-9a-f]{6}$/i.test(p.color||"")?p.color:"#e9c983";
  a.setAttribute("aria-label",name?name+": your place in the Garden":"Your place in the Garden");
  if(page==="profile")a.setAttribute("aria-current","page");
  const f=document.createElement("span");f.className="g-you-face";f.style.setProperty("--c",color);
  const src=p.pic==="photo"&&/^data:image\//.test(p.photo||"")?p.photo:/^fam-[a-z]+$/.test(p.pic||"")?asset("art/sheets/"+p.pic+".webp"):"";
  if(src){const i=new Image();i.alt="";i.draggable=false;i.src=src;f.append(i)}else if(name)f.textContent=Array.from(name)[0].toLocaleUpperCase();
  else f.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M16 8.5a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM4.5 20.5a7.5 6.5 0 0 1 15 0"/></svg>';
  a.replaceChildren(f);
 }
 paint();addEventListener("garden-profile",paint);addEventListener("storage",e=>{if(!e.key||e.key==="garden-profile-v1")paint()});addEventListener("pageshow",e=>{if(e.persisted)paint()});
 return a}
/* Garden Chat, the Garden's main chat, one tap from every page: a plain link, which ui/chat-button.js gives its light and opens beside the page */
function chatButton(){const a=document.createElement("a");a.className="g-icon-btn g-chat-btn";a.href=asset("chat.html");a.setAttribute("aria-label","Garden Chat");if(page==="chat")a.setAttribute("aria-current","page");
 a.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 11.5a7.5 7.5 0 0 1-11 6.6L4.5 19.5l1.3-4A7.5 7.5 0 1 1 20 11.5z"/></svg><span class="g-lbl">Chat</span><i class="g-chat-dot" aria-hidden="true"></i>';
 if(!document.querySelector("script[data-garden-chat]")){const s=document.createElement("script");s.src=asset("ui/chat-button.js");s.dataset.gardenChat="";document.head.append(s)}
 return a}
function tools(){const t=document.createElement("div");t.className="g-tools";const m=document.createElement("button");m.type="button";m.className="g-icon-btn g-menu-btn";m.setAttribute("aria-label","Menu");m.setAttribute("aria-haspopup","dialog");m.innerHTML=ICON.menu+'<span class="g-lbl">Menu</span>';m.onclick=()=>Menu.open();t.append(soundButton(),chatButton(),m,youChip());return t}
function topbar(){
 if(page==="index"){const n=document.querySelector(".t-nav");if(n){n.insertBefore(chatButton(),n.querySelector("#t-menu"));n.append(youChip())}return}
 let h=document.querySelector(".g-topbar")||document.querySelector("header.bar,header.quest-mast,body>header.frame,header.room-bar");
 if(!h)return;h.classList.add("g-topbar");
 const back=document.querySelector("main>nav.garden-backbar");if(back&&!h.contains(back)){back.classList.remove("garden-backbar");h.append(back)}
 let nav=h.querySelector("nav");const loose=[...h.children].filter(c=>c.matches("a.button"));if(loose.length){if(!nav){nav=document.createElement("nav");nav.setAttribute("aria-label","Garden navigation");h.append(nav)}loose.forEach(a=>nav.append(a))}
 h.querySelectorAll("nav a:not(.button):not(.quest-button)").forEach(a=>a.classList.add("button"));
 if(!h.querySelector(".g-tools"))h.append(tools());
 if(h.parentElement!==document.body)document.body.prepend(h);
 const onScroll=()=>h.classList.toggle("g-scrolled",scrollY>30);addEventListener("scroll",onScroll,{passive:true});onScroll();
}

/* ================================================================= MENU */
const Menu=(()=>{let el,lastFocus;
 const joined=()=>{try{return typeof JSON.parse(localStorage.getItem("garden-profile-v1"))?.pub==="string"}catch{return false}};
 const groups=()=>[
  ["Start here",[
   {href:"chat.html",img:thumb("campfire","room"),name:"Garden Chat",line:"Where everyone in the Garden talks. Your friends and private circles are here too."},
   {href:"forum.html",img:asset("art/cove-room-small.webp"),name:"The Forum",line:"Topics and answers that stay. Ask, say hello, show what you make."},
   {href:"atlas.html",img:thumb("atlas","room"),name:"Personal Atlas",line:"Your journal: everything you chose to keep."},
   {href:"map.html#map",img:thumb("self","aerial"),name:"Garden Map",line:"Pick a place, or follow the light."},
   {href:"tending.html",img:thumb("sun","path"),name:"Daily Tending",line:"Your dawn or dusk page."},
   {href:"index.html#story",img:thumb("self","path"),name:"About the Garden",line:"An interactive journal, and how it works."}]],
  ["Guides & help",[
   {href:"index.html?welcome=1#meet-lumina",img:asset("ui/lumina-face.webp"),name:"Meet Lumina",line:"Replay her welcome in the grove."},
   {href:"little-lanterns.html",img:asset("art/sheets/fam-duckling.webp"),name:"Little Lanterns",line:"Open the Acorn Door with Fairy Lumina."},
   {href:"world/index.html",img:asset("ui/thumbs/way-3d.webp"),name:"3D Garden",line:"The whole Garden as one island. Walk it or fly over it, alone or with friends."},
   {href:"intentions.html#plots",img:asset("art/intention-walk/empty.webp"),name:"My garden plot",line:"Plant a seed or tend an intention."},
   {href:"cove-tea.html",img:asset("art/cove-tea-path.webp"),name:"Tea at the Cove",line:"Follow the wisteria path to a quiet circle."},
   {href:"explore.html#support",img:thumb("grove","path"),name:"Safety & support",line:"About the practices and where to find help."}]],
  ["Wander the Garden",["grove","pool","library","self","sun","moon","water","oracle","crypt","labyrinth","intuition","campfire","cove"].map(id=>({href:PLACES[id].href,img:thumb(id,"path"),name:PLACES[id].name,line:PLACES[id].line}))],
  ["Your own pages",[
   joined()?{href:"profile.html",img:thumb("library","room"),name:"Your place in the Garden",line:"Your picture and name, your friend link, what others see, save it all."}
    :{href:"first-steps.html",img:thumb("library","room"),name:"Join the Garden",line:"All it asks is your name. No email, no password."},
   {href:"first-steps.html",img:thumb("self","room"),name:"Your first steps",line:"Your figure, familiar, the Bell and friends, one step at a time."},
   {href:"den.html",img:asset("art/den/lantern-wood-small.webp"),name:"Your den",line:"A home of your own to decorate, and your gold coins."},
   {href:"world/ship.html",img:asset("art/ship/dandelion-small.webp"),name:"Your ship",line:"A spacecraft of your own. Walk about in it, and make every part yours."},
   {href:"character.html",img:thumb("atlas","path"),name:"My Character",line:"Your portrait, familiar, herb and favorite card."},
   {href:"world/wardrobe.html",img:asset("art/wardrobe-small.webp"),name:"The Wardrobe",line:"Dress your own figure for the 3D Garden."},
   {href:"world/character.html",img:thumb("moon","path"),name:"The Mirror Bower",line:"Meet your character and familiar in 3D."},
   {href:"world/familiar-look.html",img:asset("art/sheets/fam-fox.webp"),name:"Your familiar",line:"Choose who keeps you company, and dress them."},
   {href:"quests.html",img:thumb("grove","aerial"),name:"Garden Quests",line:"A daily and weekly invitation."},
   {href:"hearth.html",img:thumb("grove","room"),name:"Your familiar\u2019s hearth",line:"A quiet word with your familiar, and the Garden Bell."},
   {href:"familiar-ai.html",img:thumb("moon","aerial"),name:"Choose your familiar\u2019s AI",line:"Claude, ChatGPT, another one or none, step by step."}]],
  ["Together",[
   {href:"lanterns.html",img:thumb("moon","aerial"),name:"The Night of Lanterns",line:"On the full moon, let a lantern go with everyone else\u2019s."},
   {href:"gather.html",img:asset("art/campfire-small.webp"),name:"The Garden Party",line:"Sit round the fire with friends. Talk out loud and keep notes together."},
   {href:"profile.html#pf-link",img:thumb("atlas","aerial"),name:"Your friend link",line:"A link friends can add you by, on your page."},
   {href:"familiar.html",img:thumb("moon","room"),name:"Invite your AI familiar",line:"Bring your AI agent in as your companion, always shown as AI."},
   {href:"campfire.html",img:asset("art/campfire-path-small.webp"),name:"The Campfire",line:"A constellation, a story and a marshmallow under the stars."}]],
  ["Sessions & play",[
   {href:"services.html",img:thumb("water","room"),name:"Sessions with Dani",line:"Readings and Reiki."},
   {href:"explore.html#reading",img:thumb("oracle","room"),name:"Draw one card",line:"A written reflection."},
   {href:"observatory.html",img:thumb("intuition","room"),name:"Star Observatory",line:"Your birth sky in 3D."},
   {href:"labyrinth.html",img:thumb("labyrinth","room"),name:"The Labyrinth",line:"Intuition games."},
   {href:"world/lull.html",img:asset("ui/thumbs/lull.webp"),name:"Lull",line:"A small world past the telescope. Walk right round it."},
   {href:"crypt-chamber.html",img:asset("ui/thumbs/crypt-chamber.webp"),name:"The Hidden Chamber",line:"Ten books in the lamplight."},
   {href:"world/ley-lands.html",img:asset("art/ley-lands-small.webp"),name:"Fly the Ley Lands",line:"A night flight over isles of light."}]],
  ["Take part",[
   {href:"take-part.html",img:thumb("campfire","path"),name:"The ways in",line:"Make, teach, offer a place, lend a hand or be a friend."},
   {href:"creators.html",img:thumb("cove","path"),name:"For creators",line:"See your own page here, and how it all joins up."},
   {href:"join-in.html",img:thumb("library","path"),name:"Tell us about you",line:"Three short steps, and a person writes back."},
   {href:"projects.html",img:thumb("sun","aerial"),name:"Our projects",line:"What\u2019s here, what\u2019s being made and what we hope for."},
   {href:"privacy.html",img:thumb("moon","path"),name:"Privacy",line:"What we keep, for how long, and how to take it back."}]],
  ["What the Garden gives back",[
   {href:"roots.html#money",img:thumb("self","room"),name:"Where money goes",line:"The path we plan for every session, sale and gift."},
   {href:"roots.html#world",img:asset("art/photos/bee-small.webp"),name:"The work outside",line:"Bees, seeds, wetlands and our own footprint."},
   {href:"roots.html#jar",img:asset("art/campfire-small.webp"),name:"The giving jar",line:"Why the lid is still on."},
   {href:"roots.html#take-home",img:thumb("atlas","room"),name:"Things to take home",line:"What we\u2019re planning to make."}]]
 ];
 /* pages that arrive with a later change (the shop thread's): each is listed only once it is really on the site.
    One small check per visit, when the menu first opens; once both pages are live, move them into groups() and drop the check. */
 const SOON=["Take part",[
  {href:"shop.html",img:thumb("library","room"),name:"The Garden Shop",line:"The deck, the mystery box and keepsakes, coming soon."},
  {href:"campaign.html",img:thumb("self","aerial"),name:"Grow the Garden, 2027",line:"Our $500,000 plan for the year."}]];
 const card=(i,d)=>'<a class="g-card" style="--d:'+d+'ms" href="'+asset(i.href)+'"><img src="'+i.img+'" alt="" loading="lazy"><span><b>'+i.name+'</b><small>'+i.line+"</small></span></a>";
 function soon(menu){
  const there=i=>{const k="garden-page-"+i.href;let v=null;try{v=sessionStorage.getItem(k)}catch{}
   if(v!==null)return Promise.resolve(v==="1");
   return fetch(asset(i.href),{method:"HEAD"}).then(r=>r.ok,()=>false).then(ok=>{try{sessionStorage.setItem(k,ok?"1":"0")}catch{}return ok})};
  Promise.all(SOON[1].map(there)).then(ok=>{const items=SOON[1].filter((_,n)=>ok[n]);if(!items.length||menu!==el)return;
   const g=document.createElement("section");g.className="g-menu-group";g.innerHTML="<p>"+SOON[0]+'</p><div class="g-menu-grid">'+items.map(i=>card(i,0)).join("")+"</div>";
   menu.querySelector(".g-menu-body").append(g)});
 }
 function build(){
  el=document.createElement("div");el.id="g-menu";el.setAttribute("role","dialog");el.setAttribute("aria-modal","true");el.setAttribute("aria-label","Garden menu");
  let d=0;
  el.innerHTML='<div class="g-menu-head"><a class="g-brand" href="'+asset("index.html")+'">Garden of Many Selves</a><div class="g-tools"></div></div><div class="g-menu-body">'+
   groups().map(([t,items],n)=>{const grid='<div class="g-menu-grid">'+items.map(i=>card(i,n?0:d+=35)).join("")+"</div>";
    return n?'<details class="g-menu-group"><summary>'+t+"</summary>"+grid+"</details>":'<section class="g-menu-group g-menu-first">'+grid+"</section>"}).join("")+
   '</div><div class="g-menu-foot"><a href="'+asset("map.html")+'">Open the full map</a><span>·</span><a href="'+asset("explore.html#free")+'">Free practices</a><span>·</span><a href="'+asset("explore.html#support")+'">Safety &amp; support</a></div>';
  if(page==="index")el.querySelector('a[href$="#meet-lumina"]').onclick=e=>{
   if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;
   e.preventDefault();close();location.hash="#meet-lumina";location.reload();
  };
  // (on a phone: the way to keep the Garden on the Home Screen, ui/garden-app.js)
  const app=window.GardenApp;if(app&&!["installed","desktop"].includes(app.state())){const k=document.createElement("button");k.type="button";k.className="g-menu-keep";
   k.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 2.5h8a2 2 0 0 1 2 2v15a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2v-15a2 2 0 0 1 2-2zM12 7v6M9 10.5l3 3 3-3M10.5 18.5h3"/></svg><span><b>Keep the Garden on my phone</b><small>Open it from your Home Screen, like an app.</small></span>';
   k.onclick=()=>{close();app.open()};el.querySelector(".g-menu-body").prepend(k)}
  const tl=el.querySelector(".g-tools");tl.append(soundButton());const x=document.createElement("button");x.type="button";x.className="g-icon-btn";x.innerHTML='<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg><span class="g-lbl">Close</span>';x.onclick=close;tl.append(x);
  el.addEventListener("click",e=>{
   if(e.button||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey||e.defaultPrevented)return;
   const a=e.target.closest("a.g-card");if(!a)return;
   close();
  });
  el.addEventListener("keydown",e=>{if(e.key==="Escape")close()});document.body.append(el);soon(el);
 }
 for(const t of ["garden-profile","garden-install"])addEventListener(t,()=>{if(el&&!el.classList.contains("open")){el.remove();el=null}});
 function open(){if(!el)build();lastFocus=document.activeElement;el.classList.add("open");document.body.style.overflow="hidden";Sound.ui("open");setTimeout(()=>{if(el?.classList.contains("open"))el.querySelector(".g-card")?.focus({preventScroll:true})},60)}
 function close(){el.classList.remove("open");document.body.style.overflow="";lastFocus?.focus?.({preventScroll:true})}
 return{open,close};
})();

/* ================================================================ LUMINA */
const SAY={
 index:["Welcome, traveller. I'm Lumina, and I keep the lanterns lit. Step through the arch whenever you're ready. There's no wrong way to wander.",["index.html#story","self:path","About the Garden","An interactive journal, and how it works."],["index.html#grove","grove:room","Rest in the Quiet Grove","Nothing to finish here."],["services.html","water:room","Sessions with Dani","Readings and Reiki."]],
 map:["This is the whole Garden from above. Drag to look around, then choose a light. Places still under mist are waiting for your first visit.",["map.html#arrive-grove","grove","Begin in the Quiet Grove","A bench beneath the trees."],["map.html#arrive-pool","pool","Sit at the Reflection Pool","Write or revisit a reflection."],["quests.html","grove:aerial","Take today's quest","Small, kind, optional."]],
 services:["Dani's work lives here, by the Healing Waters. Open a card to see what a session holds. Booking and current details live at Dani Downloads.",["explore.html#reading","oracle:room","Try a written reflection first","Draw one card and see what it stirs."],["map.html#room-water","water:room","Return to the shrine","Sit by the water a while."]],
 atlas:["Your Atlas remembers what you choose to keep, and only in this browser. Nothing is graded and nothing expires.",["character.html","atlas:path","My Character","Familiar, herb, favorite card."],["tending.html","self:room","Daily Tending","A prompt for the start or end of the day."],["explore.html#flowers","atlas:room","The Herbarium","Press a flower for a moment."]],
 quests:["Quests are invitations, never obligations. Choose one, bend it to fit your day, or leave it for tomorrow.",["map.html","grove","Wander the map instead","Find your own way."],["atlas.html","atlas:room","Open your Atlas","See what you've gathered."]],
 tending:["Dawn or dusk, a single word is a whole page. Nothing here is graded, and nothing expires.",["character.html","atlas:path","My Character","Your portrait and familiar."],["atlas.html","atlas:room","Your Atlas","Everything you have kept."]],
 profile:["A picture, a name and a colour, and you're in. Everything you make stays in this browser: save it to one file whenever you like, and drop the file on any page to bring it back.",["character.html","atlas:path","My Character","Your look and familiar."],["atlas.html","atlas:room","Personal Atlas","Your living manuscript."]],
 character:["This page is a portrait of this chapter of you. Change it as often as you change.",["atlas.html","atlas:room","Back to the Atlas","Your living manuscript."]],
 intentions:["Plant one small seed. It won't wilt if you forget it. Come back when something has shifted, and tend it then.",["tending.html","self:room","Daily Tending","A short prompt for today."],["map.html#room-self","self:room","Back to the Tree of Self","The fairy door is still open."]],
 observatory:["Look up. Your birth sky is a mirror for questions, not a forecast. Turn the heavens with your hand and see which lights feel like yours.",["observatory.html#birth-chart","intuition:room","Make my chart","Date, time and place."],["observatory.html#observation-notes","intuition:path","Observation Notes","Keep what you noticed."]],
 "crypt-chamber":["Ten books wait behind the carved flower. Open whichever one speaks to you, and close it again whenever you need.",["map.html#room-crypt","crypt:room","Back to the crypt","Up toward the light."],["index.html#grove","grove:room","Rest in the Quiet Grove","Breathe after the deep work."]],
 labyrinth:["The Labyrinth rewards your first hunch. Don't explain it yet. Just notice what tugs at you.",["labyrinth.html#first-hunch","labyrinth:room","Try a first hunch","The crossroads waits."],["labyrinth.html#symbol-table","labyrinth:path","Hidden Symbols","Guess what lies beneath."]],
 explore:["Every room here has something to try. Take what helps and leave the rest.",["map.html","grove","Back to the map","See the whole Garden."],["atlas.html","atlas:room","Your Atlas","Keep what you found."]]
};
// her welcome, whenever someone asks to meet her (#meet-lumina; #welcome is the
// home page's Welcome Clearing): each line has a clip
// in her own voice in ui/voice, like her guide lines
const WKEY="garden-welcome-v1",WELCOME=["Welcome to the Garden of Many Selves. I'm Lumina, and I keep the lanterns lit.",
 "This is a place to rest, to reflect, and to play. Each light on the map is a room with something gentle to try.",
 "Nothing here is graded, and there's no wrong way to wander. What you keep stays on your own device, yours alone to tend.",
 "You can wander the Painted Garden, or step inside and walk it in 3D. Choose either one, whenever you like.",
 "I'll walk with you the whole way. Choose your path at the arch, and come in."];
const Lumina=(()=>{let wrap,bubble,panel,say=null,custom=null,live=null,pending=null,fig=null,welcoming=false;
 // her 3D figure, alive in the guide button (and the home page portrait): loaded once the page has settled (or
 // at once for her welcome); the pictures stay if it can't be (ui/lumina3d.js)
 function act(name,secs){if(live)live.act(name,secs);else pending=name}
 function figure(detail){return fig||(fig=import(new URL(asset("ui/lumina3d.js?v=lantern1"),location.href).href).then(m=>m.mountLumina3D({detail})).then(L=>{live=L;L.voice(readVoice);return L}))}
 let afterWelcome=null;
 // (not on a connection that's asked to save data, or a very slow one: her figure is about 2.5 MB)
 const thrifty=(c=>!!c&&(c.saveData||/(^|-)2g$/.test(c.effectiveType||"")))(navigator.connection);
 function alive(btn){if(thrifty||reduce.matches)return;const go=()=>{if(welcoming){afterWelcome=go;return}figure().then(L=>{L.mount(btn,{frame:"face",active:()=>!panel.classList.contains("open")});L.mount(panel.querySelector(".g-guide-hero"),{frame:"guide",active:()=>panel.classList.contains("open")});const p=document.getElementById("hm-lumi-open");if(p)L.mount(p,{frame:"bust"});L.act(pending||"wave");pending=null;
   btn.addEventListener("pointerenter",()=>L.act("wave"));p&&p.addEventListener("pointerenter",()=>L.act("wave"));
   if(p)new IntersectionObserver((es,o)=>{if(es[0].isIntersecting&&!welcoming){o.disconnect();L.act("arrive")}},{threshold:.6}).observe(p);
   document.addEventListener("qk-pick",()=>L.act("nod"))}).catch(()=>{})};
  "requestIdleCallback" in window?requestIdleCallback(go,{timeout:2500}):setTimeout(go,1200)}
 function img(spec){const [id,k]=spec.split(":");return thumb(id,k||"path")}
 function content(){const s=custom||SAY[page]||SAY.explore;return s}
// Keep only known route keys. Never persist a question, free-form URL or journal content.
const stops = new Map([
 ["daily",["Daily Tending","tending.html"]],
 ["tending",["Daily Tending","tending.html"]],
 ["mira",["Mira at the Reflection Pool","mira.html"]],
 ["amanda",["Amanda at the Observatory","observatory.html#amanda"]],
 ["cove",["The Cove","cove.html"]],["observatory",["Star Observatory","observatory.html"]],
 ["meditation",["Guided meditation","explore.html#meditation"]],
 ["pool",["Reflection Pool","map.html#room-pool"]],
 ["flowers",["Herbarium","explore.html#flowers"]],
 ["atlas",["Personal Atlas","atlas.html"]],
 ["quests",["Garden Quests","quests.html"]],
 ["campfire",["Campfire","campfire.html"]],
 ["map",["Garden Map","map.html"]]
]);
for(const [key,p] of Object.entries(PLACES)){
 for(const step of ["room","arrive"]) stops.set(step+"-"+key,[p.name,"map.html#"+step+"-"+key]);
}
const bookmark="garden-lumina-stop-v1";
if(!store.get(bookmark)&&stops.has(store.get("lumina-stop-v1")))store.set(bookmark,store.get("lumina-stop-v1"));
let previous=store.get(bookmark);
try{
 const snapshot=bookmark+"-arrival";
 if(sessionStorage.getItem(snapshot)===null)sessionStorage.setItem(snapshot,previous||"");
 previous=sessionStorage.getItem(snapshot);
}catch{}
function markStop(){
 const hash=location.hash.slice(1);
 const key=page==="map"||page==="explore"?hash:page==="observatory"&&hash==="amanda"?"amanda":page;
 if(window.self!==window.top||key==="map"||!stops.has(key))return;

 store.set(bookmark,key);
}
markStop();
addEventListener("hashchange",markStop);
function addQuestions(){
 const box=document.createElement("div");
 box.className="lumi-ask";
 box.innerHTML=`<form autocomplete="off"><input type="text" maxlength="150" aria-label="Ask Lumina about the Garden" placeholder="Ask me about the Garden…" required><button>Ask</button></form>
 <div class="lumi-choices"><button type="button">Where’s Daily Tending?</button><button type="button">Where did we leave off?</button><button type="button">How can I learn to meditate?</button><button type="button">What can I explore here?</button></div>
 <div role="status" aria-live="polite" aria-atomic="true"></div>`;
 panel.querySelector(".g-guide-links").before(box);
 const form=box.querySelector("form"),input=form.querySelector("input"),reply=box.lastElementChild;
 function answer(question){
  const q=question.toLowerCase();
  let key, words;
  if(/explore here|what can i do|surprise|hidden/.test(q)){
   const target=location.hash.startsWith("#room-")&&document.querySelector("#room-key .w-obj");
   if(target){
    const noun=target.dataset.roomObject;
    reply.textContent="Try this · "+noun+" — "+target.querySelector("small").textContent;
    const go=document.createElement("button");
    go.type="button";go.textContent="Explore · "+noun;
    go.onclick=()=>{toggle(false);target.click()};
    reply.append(document.createElement("br"),go);
    reply.scrollIntoView({block:"nearest"});return;
   }
   key="arrive-labyrinth";words="Follow the lanterns to the Labyrinth. Look for the stone tokens to find Hidden Symbols.";
  }else if(/left off|leave off|last (time|visit|stop|place)|where (was|were)|resume|continue/.test(q)){
   key=stops.has(previous)?previous:null;
   words=stops.has(key)?"I left a lantern at "+stops.get(key)[0]+". That’s the stop I remember on this browser.":"I don’t have a stop saved here yet. Shall we start with the map?";
   if(!stops.has(key))key="map";
  }else if(/daily|tend|journal|check.in/.test(q)){
   key="daily";words="Your Daily Tending page is just here. We can start with a single line about your day.";
  }else if(/medit|mediat|meditaion|breath|calm|relax/.test(q)){
   key="meditation";words="Let’s follow the path to Quiet Grove. Choose a guided practice and begin with one easy breath.";
  }else{
   key=[[/mira|willow door|pearl vault/,"mira"],[/amanda|midnight gate|astrolog/,"amanda"],[/cove/,"cove"],[/keepsake|flower|herbarium/,"flowers"],[/reflect|pool/,"pool"],[/quest/,"quests"],[/atlas/,"atlas"],[/campfire/,"campfire"],[/map/,"map"]].find(([pattern])=>pattern.test(q))?.[1];
   const room=Object.entries(PLACES).find(([,p])=>q.includes(p.name.toLowerCase().replace(/^the /,"")));
   if(!key&&room)key="arrive-"+room[0];
   words=key?"I can show you the way.":"I’m not sure which path you mean. Try a place name or one of the questions above.";
  }
  reply.textContent=words;
  if(key){
   const [label,path]=stops.get(key)||stops.get("map");
   const link=document.createElement("a");
   link.href=asset(path);link.innerHTML=label+' <i class="i-next" aria-hidden="true"></i>';
   link.onclick=()=>toggle(false);
   reply.append(link);
  }
  reply.scrollIntoView({block:"nearest"});
 }
 form.onsubmit=e=>{e.preventDefault();answer(input.value);input.value=""};
 for(const b of box.querySelectorAll(".lumi-choices button"))b.onclick=()=>answer(b.textContent);
}
 function render(){const [text,...links]=content();panel.querySelector(".g-guide-say").textContent=text;
  if(guideReplays)panel.querySelector(".g-guide-measure").textContent=text;
  panel.querySelector(".g-guide-links").innerHTML=links.map(([href,im,b,sm])=>'<a href="'+asset(href)+'"><img src="'+img(im)+'" alt=""><span><b>'+b+'</b><small>'+sm+"</small></span></a>").join("")}
 function build(){
  wrap=document.createElement("div");wrap.id="g-lumina";
  bubble=document.createElement("div");bubble.className="g-bubble";bubble.setAttribute("role","status");
  const btn=document.createElement("button");btn.type="button";btn.className="g-lumi-btn";btn.setAttribute("aria-label","Ask Lumina, your guide");btn.setAttribute("aria-controls","g-guide");btn.setAttribute("aria-expanded","false");btn.innerHTML='<img src="'+asset("ui/lumina-face.webp")+'" alt=""><span class="g-dot"></span>';
  btn.onclick=()=>toggle();bubble.onclick=()=>toggle(true);
  wrap.append(bubble,btn);document.body.append(wrap);alive(btn);
  // On a phone she stands over the page: when a button or a field comes to rest under her, she leans out of its way.
  if(matchMedia("(max-width:720px)").matches){let still;
   const lean=()=>{btn.classList.remove("g-lean");const r=btn.getBoundingClientRect();if(!r.width||r.top<innerHeight/2)return;
    const under=[[.5,.5],[-.06,.35],[.15,.3],[.15,.75],[.6,.1]].some(([x,y])=>document.elementsFromPoint(r.left+r.width*x,r.top+r.height*y).some(e=>!wrap.contains(e)&&!e.closest("#g-tabs")&&e.closest("a,button,input,textarea,select,summary")));
    btn.classList.toggle("g-lean",under&&!panel?.classList.contains("open"))};
   const soon=()=>{clearTimeout(still);still=setTimeout(lean,180)};
   addEventListener("scroll",soon,{passive:true});addEventListener("resize",soon);addEventListener("load",()=>setTimeout(lean,600));setTimeout(lean,1200)}
  panel=document.createElement("section");panel.id="g-guide";panel.setAttribute("aria-label","Lumina, your guide");
  panel.innerHTML='<div class="g-guide-hero"></div><button class="g-guide-x" type="button" aria-label="Close"><i class="i-close" aria-hidden="true"></i></button><div class="g-guide-name"><h2>Lumina</h2><p>Keeper of the lanterns · your guide</p></div><div class="g-guide-body"><div class="g-guide-bubble"><p class="g-guide-say"></p></div><div class="g-guide-links"></div><div class="g-guide-sound"></div></div>';
  panel.querySelector(".g-guide-x").onclick=()=>toggle(false);panel.querySelector(".g-guide-sound").append(soundButton(),Object.assign(document.createElement("span"),{textContent:"Leaves, birdsong and the occasional twinkle. Water by the pools."}));
  panel.addEventListener("keydown",e=>{if(e.key==="Escape")toggle(false)});
  if(guideReplays){
   // Reserve the full greeting height so the actions stay still as Lumina speaks.
   const greeting=panel.querySelector(".g-guide-bubble");
   const measure=document.createElement("p");
   measure.className="g-guide-say g-guide-measure";
   measure.setAttribute("aria-hidden","true");
   greeting.classList.add("g-stable-greeting");greeting.append(measure);
   const actions=document.createElement("div");
   actions.className="g-guide-replays";
   actions.innerHTML='<button type="button">Replay my welcome</button>';
   const intro=actions.firstElementChild;
   intro.onclick=()=>{toggle(false);if(!welcoming)welcome()};
   greeting.after(actions);
  }
  document.body.append(panel);addQuestions();render();
  const level=document.createElement("label");level.className="forest-volume";
  level.innerHTML='Garden sounds <input type="range" aria-label="Garden sound level" min="10" max="145" step="5"><output></output>';
  const range=level.querySelector("input"),value=level.querySelector("output");
  range.value=String((Number(store.get("garden-ambience"))||1)*100);
  value.textContent=range.value+"%";
  range.oninput=()=>{value.textContent=range.value+"%";Sound.volume(Number(range.value)/100)};
  panel.querySelector(".g-guide-sound").after(level);
  const key="garden-lumina-"+page;let seen=false;try{seen=sessionStorage.getItem(key)}catch{}
  if(page==="index"&&location.hash==="#meet-lumina"){welcome();seen=true}
  // on the Atlas the wisp shows people round instead (ui/wisp.js), and her line would lie over the dashboard
  if(!seen&&page!=="index"&&page!=="atlas"){setTimeout(()=>{tease(content()[0].split(/(?<=[.!?])\s/)[0]);try{sessionStorage.setItem(key,"1")}catch{}},1600)}
 }
 // her small line on arrival stays away where it would lie over something to press or to read
 function clear(){const r=bubble.getBoundingClientRect(),on="a,button,input,select,textarea,summary,label,[role=button],h1,h2,h3,h4,p,li,dt,dd,small";
  for(let x=r.left+6;x<r.right;x+=22)for(let y=r.top+6;y<r.bottom;y+=14)if(document.elementsFromPoint(x,y).some(e=>!wrap.contains(e)&&e.closest(on)))return false;
  return true}
 let tt;function tease(text){if(!bubble)return;bubble.innerHTML="<b>Lumina</b>";bubble.append(document.createTextNode(text));if(!clear())return;bubble.classList.add("show");act("talk");clearTimeout(tt);tt=setTimeout(()=>bubble.classList.remove("show"),7000)}
  // her words written out as she says them; aloud too, softly, when the garden's sound is on: in her own voice
  // (ui/voice/<voiceKey>.mp3, each line rendered ahead of time; see ui/voice/README.md), or the browser's voice
  // for a line that has no clip yet
 let typing=0,clip=null,utterance=null,mouths=null,loadingMouths=null,readVoice=null;
 let speechRequest=0;
 function guideClips(){
  if(!loadingMouths)loadingMouths=fetch(asset("ui/voice/mouth.json?v=arch"))
   .then(r=>r.ok?r.json():null).then(m=>mouths=m).catch(()=>null)
   .finally(()=>{if(!mouths)loadingMouths=null});
  return loadingMouths;
 }
 function follow(fn){
  readVoice=fn;Sound.speech(!!fn&&Sound.on);
  live?.voice(fn);
  if(fn)guideClips();
 }
 // The media clock also works when her welcome is captioned and muted. Interpolate
 // between the 25 Hz samples, leading a fraction of a frame to allow for jaw easing.
 function movingLips(audio,key){
  if(audio.paused||audio.ended||audio.readyState<2)return null;
  const t=audio.currentTime,env=mouths?.[key];
  if(!env)return estimate(t);
  const frame=t*25+.38,i=Math.floor(frame),mix=frame-i;
  const sample=track=>((track?.[i]||0)*(1-mix)+(track?.[i+1]||0)*mix)/9;
  return {open:sample(env),round:sample(mouths._round?.[key])};
 }
 // For caption-only lines, browser speech and recordings without timing data.
 function estimate(t){return {open:Math.max(0,.30+.29*Math.sin(t*23)+.18*Math.sin(t*14)),round:.19+.16*Math.cos(t*10)}}
 function voiceKey(t){let h=0x811c9dc5;for(let i=0;i<t.length;i++){h^=t.charCodeAt(i);h=Math.imul(h,0x01000193)}return(h>>>0).toString(16).padStart(8,"0")}
 function write(text,secs){const el=panel.querySelector(".g-guide-say");clearInterval(typing);el.textContent="";el.classList.add("typing");const t0=performance.now();
  live?live.act("talk",secs+.4):pending="talk";
  typing=setInterval(()=>{const i=Math.min(text.length,Math.ceil(text.length*(performance.now()-t0)/(secs*1000)));el.textContent=text.slice(0,i);if(i>=text.length){clearInterval(typing);el.classList.remove("typing")}},1000/30)}
 function browserVoice(text){
  if(!("speechSynthesis" in window))return;
  try{
   const u=utterance=new SpeechSynthesisUtterance(text);u.rate=.95;u.pitch=1.12;
   const v=speechSynthesis.getVoices().find(v=>/female|samantha|aria|jenny|zira|libby|sonia/i.test(v.name)&&/^en/i.test(v.lang));if(v)u.voice=v;
   u.onstart=()=>{if(utterance===u){const start=performance.now();follow(()=>speechSynthesis.speaking&&!speechSynthesis.paused?estimate((performance.now()-start)/1000):null)}};
   u.onend=u.onerror=()=>{if(utterance===u){utterance=null;follow(null)}};
   speechSynthesis.speak(u);
  }catch{}
 }
 function stopClip(){
  speechRequest++;
  if(clip){clip.pause();clip=null}
  if(utterance){utterance=null;try{speechSynthesis.cancel()}catch{}}
  follow(null);
 }
 function quietGuide(){if(panel&&!welcoming)hush()}
 window.addEventListener("garden:sound",e=>{if(!welcoming)stopClip()});
 window.addEventListener("pagehide",quietGuide);
 window.addEventListener("hashchange",quietGuide);
 document.addEventListener("visibilitychange",()=>{if(document.hidden)quietGuide()});
 async function speak(text){clearInterval(typing);stopClip();if(reduce.matches){panel.querySelector(".g-guide-say").textContent=text;return}
  const secs=Math.min(9,Math.max(2.5,text.length/34)),key=voiceKey(text);
  write(text,secs);
  if(!Sound.on){
   // A silent visit needs no MP3. Follow the caption, coming to rest on punctuation.
   const started=performance.now();
   follow(()=>{
    const t=(performance.now()-started)/1000;
    if(t>=secs)return null;
    const letter=text[Math.floor(text.length*t/secs)];
    return /[a-z]/i.test(letter)?estimate(t):null;
   });
   return;
  }
  // Only request a recorded guide line when the local voice index includes it.
  const request=speechRequest;
  const index=mouths||await guideClips();
  if(request!==speechRequest||!Sound.on||!panel.classList.contains("open"))return;
  if(!index?.[key]){browserVoice(text);return}
  const a=clip=new Audio(asset("ui/voice/"+key+".mp3"));
  const fallback=()=>{if(clip===a){stopClip();browserVoice(text)}};
  follow(()=>movingLips(a,key));
  a.onended=()=>{if(clip===a)stopClip()};
  // she speaks slowly: once the clip's length is known, the words are written out over the same time
  a.addEventListener("loadedmetadata",()=>{if(clip===a&&isFinite(a.duration))write(text,Math.max(secs,a.duration*.92))},{once:true});
  a.addEventListener("error",fallback,{once:true});a.play().catch(fallback)}
 function hush(){clearInterval(typing);stopClip();panel.querySelector(".g-guide-say").classList.remove("typing");live&&live.hush()}
 // the welcome: the Garden opens on her alone in the grove, filling the screen, close on her head and shoulders
 // (her full figure where the screen and connection can take it: lumina.glb). The place's name comes first, then
 // she says hello in five lines in her own voice, each with its own move and its own framing, her lips, head and hand
 // keeping time with her voice (ui/voice/mouth.json), her words arriving big at the bottom
 // as she says them. Browsers only let sound start after a tap, so if hers is held back she waits for one. Then
 // she shrinks, face first, into her place at the bottom right. Skip, or Escape, sends her there at once.
 const WEL_LIGHTS=[[7,30],[15,64],[23,16],[29,80],[71,18],[79,66],[87,32],[93,74],[12,46],[86,50],[37,10],[63,86]];
 const WEL_GOLD=/^(Lumina|lanterns?|Garden|Many|Selves|rest|reflect|play|map|Atlas|quest|corner)\W*$/i;
 // for each line: the move she opens with, and the camera (nearer or further, and across)
 const WEL_BEATS=[["wave",1,0],["joy",1.12,-.05],["heart",.92,.05],["think",1.04,-.04],["beckon",1.3,0]];
 function welcome(){welcoming=true;wrap.classList.add("g-welcome-in-flight");
  const el=document.createElement("div");el.id="g-welcome";el.setAttribute("role","dialog");el.setAttribute("aria-modal","true");el.setAttribute("aria-label","Lumina welcomes you to the Garden");
  el.innerHTML='<div class="g-wel-bg" style="background-image:url('+asset("art/grove-path.webp")+')"></div><div class="g-wel-glow"></div>'+
   '<div class="g-wel-lights" aria-hidden="true">'+WEL_LIGHTS.map(([x,y],i)=>'<i style="left:'+x+'%;top:'+y+'%;transition-delay:'+i*150+'ms;animation-delay:'+(i%5)*-.7+'s"></i>').join("")+'</div>'+
   '<div class="g-wel-lumi" aria-hidden="true"><img class="g-wel-painting" src="'+asset("art/wardrobe/beckon.webp")+'" alt="" fetchpriority="high"></div><canvas class="g-wel-motes" aria-hidden="true"></canvas>'+
   '<p class="g-wel-title">Garden of Many Selves<small>Lumina is waiting for you</small></p><button type="button" class="g-wel-skip">Skip</button>'+
   '<div class="g-wel-words"><p class="g-wel-say" aria-live="polite"></p><div class="g-wel-foot"><button type="button" class="g-wel-tap"><svg viewBox="0 0 24 24"><path d="M4 10v4h3l5 4V6L7 10z"/><path d="M16 9.5a4 4 0 0 1 0 5M18.5 7a7.5 7.5 0 0 1 0 10"/></svg>Tap to hear Lumina</button><div class="g-wel-dots" aria-hidden="true">'+WELCOME.map(()=>"<i></i>").join("")+'</div><button type="button" class="g-wel-next" aria-label="Next line">Next<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h13M13 6l6 6-6 6"/></svg></button></div></div>';
  const sound=soundButton();
  sound.classList.remove("g-nudge");
  sound.setAttribute("aria-description","Lumina’s voice and Garden sounds");
  el.querySelector(".g-wel-skip").before(sound);
  const oldOverflow=document.body.style.overflow;
  document.body.append(el);document.body.style.overflow="hidden";
  {
   el.querySelector(".g-wel-skip").focus({preventScroll:true});
   el.addEventListener("keydown",e=>{
    if(e.key!=="Tab")return;
    const buttons=[...el.querySelectorAll("button")].filter(b=>b.getClientRects().length);
    const first=buttons[0],last=buttons[buttons.length-1];
    if(e.target===(e.shiftKey?first:last)){e.preventDefault();(e.shiftKey?last:first).focus()}
   });
  }
  requestAnimationFrame(()=>requestAnimationFrame(()=>el.classList.add("in")));
  const host=el.querySelector(".g-wel-lumi"),sayEl=el.querySelector(".g-wel-say"),dots=[...el.querySelectorAll(".g-wel-dots i")];
  let voice=new Audio(),n=-1,timer=0,ticker=0,lead=0,done=false,tapped=false,view=null,voiceId=null,walked=false;voice.preload="auto";
  const stopMotes=fireflies(el.querySelector(".g-wel-motes"));
  function soundChanged(){
   voice.muted=!Sound.on;
   Sound.speech(Sound.on);
   el.querySelector(".g-wel-tap").lastChild.textContent=Sound.on?"Tap to hear Lumina":"Tap to begin";
  }
  soundChanged();
  window.addEventListener("garden:sound",soundChanged);
  follow(()=>n<0||n>=WELCOME.length?null:movingLips(voice,voiceId));
  const big=!(navigator.connection&&/(^|-)[23]g$/.test(navigator.connection.effectiveType||""));
  const painting=host.querySelector(".g-wel-painting");
  painting.addEventListener("error",()=>{painting.src=asset("ui/lumina.webp")},{once:true});
  // Keep the 3D welcome even when her model finishes loading after
  // the first line starts. Leave the painting in place until a frame is drawn.
  if(!thrifty&&!reduce.matches)figure(big).then(L=>{
   if(done||n>=WELCOME.length)return;
   view=L.mount(host,{frame:"welcome",active:()=>el.isConnected});
   const [move,zoom,pan]=WEL_BEATS[Math.max(0,n)];
   view.zoom=zoom;view.pan=pan;L.act(move);
  }).catch(()=>{});
  // her words, one at a time as she says them (keeping pace with her clip once it plays)
  function words(text,secs){clearInterval(ticker);const parts=text.split(" ");let at=0;
   sayEl.innerHTML=parts.map(w=>{const s=at;at+=w.length+1;return'<span data-at="'+s/text.length+'"'+(WEL_GOLD.test(w)?' class="lit"':"")+">"+w.replace(/&/g,"&amp;").replace(/</g,"&lt;")+"</span>"}).join(" ");
   const spans=[...sayEl.children];if(reduce.matches){spans.forEach(s=>s.classList.add("on"));return}const t0=performance.now();
   ticker=setInterval(()=>{const t=!voice.paused&&voice.currentTime>0?voice.currentTime:(performance.now()-t0)/1000,k=t/secs;let left=0;spans.forEach(s=>{if(+s.dataset.at<=k+.02)s.classList.add("on");else left++});if(!left)clearInterval(ticker)},50)}
  function line(i){if(done)return;n=i;clearTimeout(timer);clearTimeout(lead);
   if(i>=WELCOME.length){walked=true;act("bow");timer=setTimeout(leave,1500);return}
   const [move,zoom,pan]=WEL_BEATS[i];if(view){view.zoom=zoom;view.pan=pan}
   el.classList.remove("beat-0","beat-1","beat-2","beat-3","beat-4");el.classList.add("talking","beat-"+i);el.classList.toggle("lights",i>=1);dots.forEach((d,k)=>d.classList.toggle("on",k<=i));nextBtn.firstChild.textContent=i===WELCOME.length-1?"Enter":"Next";nextBtn.setAttribute("aria-label",i===WELCOME.length-1?"Enter the Garden":"Next line");
   if(i)act(move);lead=setTimeout(()=>act("talk",60),i?1300:400);
   const text=WELCOME[i],guess=Math.max(3,text.length/12);let moved=false;const next=ms=>{if(!moved&&!done){moved=true;live&&live.hush();timer=setTimeout(()=>line(i+1),ms)}};
   words(text,guess);
   voice.onloadedmetadata=()=>{if(n===i&&isFinite(voice.duration))words(text,voice.duration*.9)};
   voice.onended=()=>next(500);voice.onerror=()=>next(guess*1000);
   voiceId=voiceKey(text);voice.muted=!Sound.on;voice.src=asset("ui/voice/"+voiceId+".mp3");
   voice.play().catch(e=>{if(done||n!==i)return;
    // sound held back until a tap: she waits for one
    if(e&&e.name==="NotAllowedError"&&!tapped){clearInterval(ticker);clearTimeout(lead);live&&live.hush();n=-1;sayEl.textContent="";el.classList.remove("talking","beat-0");el.classList.add("waiting");dots.forEach(d=>d.classList.remove("on"));return}
    next(guess*1000)})}
  // moving on without hearing a line out: the Next button, a tap on the picture, or the right arrow, Enter or Space
  const nextBtn=el.querySelector(".g-wel-next");
  function onward(){if(done||n<0)return;voice.onended=voice.onerror=null;voice.pause();live&&live.hush();line(n+1)}
  nextBtn.onclick=onward;
  function begin(){if(done||!el.classList.contains("waiting"))return;tapped=true;el.classList.remove("waiting");Sound.resumeIfOn();line(0);nextBtn.focus({preventScroll:true})}
  function leave(){if(done)return;done=true;clearTimeout(timer);clearTimeout(lead);clearInterval(ticker);voice.onended=voice.onerror=voice.onloadedmetadata=null;voice.pause();window.removeEventListener("garden:sound",soundChanged);follow(null);
   if(page==="index")try{sessionStorage.setItem(WKEY,"1")}catch{}
   const btn=wrap.querySelector(".g-lumi-btn"),b=btn.getBoundingClientRect();
   // her face lands on the button, in a circle closing round it
   const f=(view&&live&&host.classList.contains("lumi3d-on")&&live.screen(view,"Head"))||{x:innerWidth/2,y:innerHeight*.4,r:Math.min(innerWidth,innerHeight)*.16};
   if(host.classList.contains("lumi3d-on")){
   host.style.transformOrigin=f.x+"px "+f.y+"px";host.style.clipPath="circle(150vmax at "+f.x+"px "+f.y+"px)";
   requestAnimationFrame(()=>{host.style.clipPath="circle("+f.r+"px at "+f.x+"px "+f.y+"px)";host.style.transform="translate("+(b.left+b.width/2-f.x)+"px,"+(b.top+b.height/2-f.y)+"px) scale("+(b.width/(2*f.r))+")"});
   }
   el.classList.add("out");document.body.style.overflow=oldOverflow;
   setTimeout(()=>{stopMotes?.();if(view&&live)live.unmount(view);el.remove();welcoming=false;wrap.classList.remove("g-welcome-in-flight");btn.classList.add("g-pop");act("wave");setTimeout(()=>btn.classList.remove("g-pop"),1000);
    // she leaves you at the threshold, where the two ways in are (painted or 3D): the choice is the visitor's
    const ways=document.querySelector('#world[data-stage="door"]:not([hidden]) #ways');
    if(ways){if(walked)ways.classList.add("lit");ways.querySelector("button").focus()}else btn.focus({preventScroll:true});
    if(afterWelcome){const go=afterWelcome;afterWelcome=null;"requestIdleCallback"in window?requestIdleCallback(go,{timeout:2000}):setTimeout(go,600)}},reduce.matches?0:1400)}
  el.addEventListener("click",e=>{if(e.target.closest(".g-wel-skip,.g-sound,.g-wel-next"))return;el.classList.contains("waiting")?begin():onward()});
  el.querySelector(".g-wel-skip").onclick=leave;el.addEventListener("keydown",e=>{if(e.key==="Escape")leave();else if((e.key==="ArrowRight"||e.key==="Enter"||e.key===" ")&&!e.target.closest("button")){e.preventDefault();el.classList.contains("waiting")?begin():onward()}});
  // Keep the greeting on time even if the network or renderer stalls.
  timer=setTimeout(()=>line(0),reduce.matches?300:2600);
}
 function toggle(force){const open=force??!panel.classList.contains("open");panel.classList.toggle("open",open);wrap.querySelector(".g-lumi-btn").setAttribute("aria-expanded",String(open));bubble.classList.remove("show");wrap.querySelector(".g-dot")?.remove();if(!open){hush();act("bow")}if(open){panel.querySelector(".lumi-ask [role=status]").replaceChildren();panel.querySelector(".g-guide-body").scrollTop=0;render();speak(content()[0]);Sound.ui("open");setTimeout(()=>{if(panel.classList.contains("open"))panel.querySelector(".g-guide-x").focus()},50)}}
 return{build,tease,toggle,act,
  // her 3D figure standing in an element of the page (additional views); rejects where she can't be drawn
  stand(host,frame){return thrifty?Promise.reject(new Error("thrifty")):figure(!(navigator.connection&&/(^|-)[23]g$/.test(navigator.connection.effectiveType||""))).then(L=>L.mount(host,{frame,active:()=>!!host.offsetParent}))},
  set(s){custom=s;if(panel&&panel.classList.contains("open"))render()}};
})();

/* ========================================================== TRANSITIONS */
const crossDoc=("onpagereveal" in window)&&CSS.supports&&CSS.supports("view-transition-name: a");
function go(href){Sound.ui("whoosh");if(crossDoc||reduce.matches){location.href=href;return}root.classList.add("g-leaving");setTimeout(()=>location.href=href,300)}
function links(){
 document.addEventListener("click",e=>{
  const a=e.target.closest("a[href]");if(!a||e.defaultPrevented||e.button||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;
  if(a.target&&a.target!=="_self"||a.hasAttribute("download"))return;
  const u=new URL(a.href,location.href);if(u.origin!==location.origin)return;
  if(u.pathname===location.pathname&&u.search===location.search)return; // same page hash links
  if(crossDoc){Sound.ui("whoosh");return}
  e.preventDefault();go(u.href);
 });
 if(!crossDoc&&!reduce.matches)root.classList.add("g-arrive");
 addEventListener("pageshow",e=>{if(e.persisted)root.classList.remove("g-leaving")});
}

/* =============================================== SOUND WAKES WITH A TOUCH */
function feel(){
 document.addEventListener("pointerdown",e=>{if(!e.target.closest(".g-sound"))Sound.resumeIfOn()},{passive:true});
 document.addEventListener("keydown",e=>{if(!e.target.closest(".g-sound"))Sound.resumeIfOn()});
 document.addEventListener("click",()=>Sound.resumeIfOn(),{passive:true});
}

/* ================================================================ TOAST */
function toast(msg){let t=document.getElementById("g-toast");if(!t){t=document.createElement("div");t.id="g-toast";t.setAttribute("role","status");document.body.append(t)}t.textContent=msg;t.classList.add("show");clearTimeout(t._t);t._t=setTimeout(()=>t.classList.remove("show"),2600)}

/* ================================================================= INIT */
function exploreArt(){const sec=location.hash.slice(1).split("/")[0]||"self",id=EXPLORE[sec]||"self";setArt(id+"-room");Sound.scene((PLACES[id]||{}).scene||"forest")}
function init(){
 const cfg=PAGE[page]||{};const embedded=window.parent!==window&&new URLSearchParams(location.search).get("embed")==="1";
 if(embedded){root.classList.add("g-embedded");feel();requestAnimationFrame(()=>glassify());return}
 if(cfg.art||page==="explore"){buildStage();setArt(cfg.art,cfg.dim);if(page==="explore"){exploreArt();addEventListener("hashchange",exploreArt)}}
 if(cfg.scene)Sound.scene(cfg.scene);
 try{if(sessionStorage.getItem("garden-sound-started"))Sound.start()}catch{}
 if(cfg.art||page==="explore"){const dimmer=()=>root.classList.toggle("g-dim",!!cfg.dim||scrollY>innerHeight*.4);addEventListener("scroll",dimmer,{passive:true});dimmer()}
 if(page!=="map"&&page!=="index")fireflies();
 for(const f of [topbar,links,feel,Lumina.build,cardThumbs,heroCue,trail]){try{f()}catch(e){console.error(e)}}
 requestAnimationFrame(()=>{glassify();reveal()});
 let mt;new MutationObserver(()=>{clearTimeout(mt);mt=setTimeout(()=>glassify(),120)}).observe(document.querySelector("main")||document.body,{childList:true,subtree:true,attributes:true,attributeFilter:["hidden","open"]});
}
/* ------------------------------------------------------------------ a saved Garden file dropped on any page opens it
   (ui/garden-profile.js does the opening; it is fetched the first time, and once on the page it listens for itself) */
const mayBeGarden=e=>[...(e.dataTransfer?.items||[])].some(i=>i.kind==="file"&&/^(|application\/(json|octet-stream))$/.test(i.type));
addEventListener("dragover",e=>{if(window.__gardenDrops||e.defaultPrevented||!mayBeGarden(e))return;e.preventDefault();e.dataTransfer.dropEffect="copy"});
addEventListener("drop",e=>{if(window.__gardenDrops||e.defaultPrevented)return;const f=[...(e.dataTransfer?.files||[])].find(x=>/\.(garden|json)$/i.test(x.name));if(!f)return;e.preventDefault();
 const open=()=>window.GardenProfile?.openKeep("open",{file:f});if(window.GardenProfile)return open();
 const s=document.createElement("script");s.src=asset("ui/garden-profile.js");s.onload=open;document.head.append(s)});
/* Join asks for a name right where you are: every "Join" link (to first-steps.html, the way it still goes without this) opens
   the one-field panel instead. A link that isn't about joining, like "Your first steps", keeps going to its page. */
addEventListener("click",e=>{
 const a=e.target.closest?.('a[href$="first-steps.html"]');
 if(!a||e.defaultPrevented||e.button||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey||!/^\s*Join\b/.test(a.textContent))return;
 try{if(JSON.parse(localStorage.getItem("garden-profile-v1"))?.pub)return}catch{}
 e.preventDefault();
 const open=()=>window.GardenProfile?window.GardenProfile.openJoin():location.assign(a.href);
 if(window.GardenProfile)return open();
 const s=document.createElement("script");s.src=asset("ui/garden-profile.js");s.onload=open;s.onerror=open;document.head.append(s)});
/* gold coins (ui/garden-coins.js): the Garden's thank-you for what someone does here, on every page */
try{if(!window.GardenCoins&&!document.querySelector('script[src*="garden-coins.js"]')&&window.parent===window){const s=document.createElement("script");s.src=asset("ui/garden-coins.js");s.defer=true;document.head.append(s)}}catch{}
/* the Garden Bell (ui/garden-bell.js): once someone has turned it on, any page tells it when today's tending is kept */
try{if(!window.GardenBell&&JSON.parse(localStorage.getItem("garden-bell-v1"))?.on){const s=document.createElement("script");s.src=asset("ui/garden-bell.js");s.defer=true;document.head.append(s)}}catch{}
/* the phone's bottom bar and the Home Screen (ui/garden-app.js): a page that doesn't name them itself gets them here */
try{if(!window.GardenApp&&!document.querySelector('script[src*="garden-app.js"]')&&window.parent===window){const c=document.createElement("link");c.rel="stylesheet";c.href=asset("ui/garden-app.css");const s=document.createElement("script");s.src=asset("ui/garden-app.js");document.head.append(c,s)}}catch{}
window.Garden={sound:Sound,setArt,lumina:Lumina,menu:Menu,toast,go,fireflies,places:PLACES,thumb,asset,tools,soundButton};
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init);else init();
})();
