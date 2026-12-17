/* Garden of Many Selves · shared experience layer (v2)
   Soundscape (generated live with Web Audio, no audio files), full-bleed art stage,
   fireflies, ornate button feel, menu, Lumina the guide, page transitions. */
(()=>{"use strict";
const root=document.documentElement;root.classList.add("g");
const reduce=matchMedia("(prefers-reduced-motion: reduce)");
const page=(location.pathname.split("/").pop()||"index.html").replace(/\.html?$/,"")||"index";
const store={get(k){try{return localStorage.getItem(k)}catch{return null}},set(k,v){try{localStorage.setItem(k,v)}catch{}}};
const base=(()=>{const s=document.currentScript&&document.currentScript.src;return s?s.replace(/ui\/garden-ui\.js.*$/,""):""})();
const asset=p=>base+p;

/* ------------------------------------------------------------------ places */
const PLACES={
 pool:{name:"Reflection Pool",line:"Write or revisit a reflection.",href:"map.html#arrive-pool",scene:"water"},
 intuition:{name:"Star Observatory",line:"A birth chart and the sky you were born under.",href:"map.html#arrive-intuition",scene:"stars"},
 sun:{name:"Sun Terrace",line:"How you show up in the world.",href:"map.html#arrive-sun",scene:"day"},
 grove:{name:"Quiet Grove",line:"Rest, breathe, keep a flower.",href:"map.html#arrive-grove",scene:"forest"},
 self:{name:"Tree of Self",line:"Plant an intention, tend your day.",href:"map.html#arrive-self",scene:"forest"},
 moon:{name:"Moon Garden",line:"Dreams and the images that stay.",href:"map.html#arrive-moon",scene:"night"},
 library:{name:"Wisdom Library",line:"Free practices and prompts.",href:"map.html#arrive-library",scene:"library"},
 water:{name:"Healing Waters",line:"Reflection, readings and Reiki.",href:"map.html#arrive-water",scene:"water"},
 oracle:{name:"Oracle Nook",line:"Choose a pile, draw a reading.",href:"map.html#arrive-oracle",scene:"night"},
 crypt:{name:"The Shadow Crypt",line:"Gentle shadow-work prompts.",href:"map.html#arrive-crypt",scene:"cave"},
 labyrinth:{name:"The Labyrinth",line:"Hunches, lantern maze, hidden symbols.",href:"map.html#arrive-labyrinth",scene:"night"},
 atlas:{name:"Personal Atlas",line:"Your living manuscript.",href:"map.html#arrive-atlas",scene:"library"}
};
const thumb=(id,kind="path")=>asset("ui/thumbs/"+id+"-"+kind+".webp");

/* page → backdrop art + sound scene */
const PAGE={
 services:{art:"water-room",scene:"water"},atlas:{art:"atlas-room",scene:"library"},quests:{art:"world-coast",scene:"forest"},
 character:{art:"atlas-path",scene:"library"},intentions:{art:"self-room",scene:"forest"},observatory:{art:"intuition-room",scene:"stars"},
 "crypt-chamber":{art:"crypt-room",scene:"cave",dim:1},labyrinth:{art:"labyrinth-room",scene:"night"},explore:{art:"self-room",scene:"forest"},
 index:{scene:"threshold"},map:{scene:"map"}
};
const EXPLORE={pool:"pool",intuition:"labyrinth",sun:"sun",meditation:"grove",self:"self",daily:"self",moon:"moon",library:"library",booking:"water",reading:"oracle",crypt:"crypt",atlas:"atlas",flowers:"atlas",free:"library",support:"library"};

/* =================================================================== SOUND */
const Sound=(()=>{
 let ctx=null,master,verb,dry,layers={},timers=[],scene="threshold",on=store.get("garden-sound-v2")!=="off",started=false,lastHover=0;
 const PROFILES={
  threshold:{wind:.32,birds:0,crickets:.5,stream:.18,waves:0,pad:.5,chimes:.55,drips:0},
  map:{wind:.45,birds:.35,crickets:0,stream:0,waves:.45,pad:.4,chimes:.4,drips:0},
  forest:{wind:.4,birds:.55,crickets:0,stream:.12,waves:0,pad:.42,chimes:.45,drips:0},
  day:{wind:.38,birds:.75,crickets:0,stream:0,waves:.15,pad:.38,chimes:.35,drips:0},
  night:{wind:.3,birds:0,crickets:.7,stream:0,waves:0,pad:.55,chimes:.5,drips:0},
  water:{wind:.22,birds:.25,crickets:0,stream:.75,waves:0,pad:.45,chimes:.55,drips:0},
  stars:{wind:.18,birds:0,crickets:.35,stream:0,waves:0,pad:.75,chimes:.7,drips:0},
  library:{wind:.12,birds:.15,crickets:0,stream:0,waves:0,pad:.55,chimes:.35,drips:0},
  cave:{wind:.25,birds:0,crickets:0,stream:0,waves:0,pad:.6,chimes:.25,drips:.7}
 };
 function noiseBuffer(kind){
  const len=ctx.sampleRate*4,b=ctx.createBuffer(1,len,ctx.sampleRate),d=b.getChannelData(0);let last=0;
  for(let i=0;i<len;i++){const w=Math.random()*2-1;if(kind==="brown"){last=(last+.02*w)/1.02;d[i]=last*3.5}else d[i]=w}
  return b;
 }
 function impulse(sec=3.2){const len=ctx.sampleRate*sec,b=ctx.createBuffer(2,len,ctx.sampleRate);for(let c=0;c<2;c++){const d=b.getChannelData(c);for(let i=0;i<len;i++)d[i]=(Math.random()*2-1)*Math.pow(1-i/len,2.6)}return b}
 function loopNoise(kind){const s=ctx.createBufferSource();s.buffer=kind==="brown"?ctx._brown:ctx._white;s.loop=true;s.start(ctx.currentTime+Math.random());return s}
 function layer(name){const g=ctx.createGain();g.gain.value=0;g.connect(dry);const send=ctx.createGain();send.gain.value=.35;g.connect(send).connect(verb);layers[name]=g;return g}
 function build(){
  ctx=new (window.AudioContext||window.webkitAudioContext)();
  ctx._white=noiseBuffer("white");ctx._brown=noiseBuffer("brown");
  master=ctx.createGain();master.gain.value=0;
  const comp=ctx.createDynamicsCompressor();comp.threshold.value=-18;comp.ratio.value=3;
  master.connect(comp).connect(ctx.destination);
  dry=ctx.createGain();dry.connect(master);
  verb=ctx.createConvolver();verb.buffer=impulse();const vg=ctx.createGain();vg.gain.value=.55;verb.connect(vg).connect(master);
  // wind: brown noise through a slowly wandering low-pass
  {const g=layer("wind"),f=ctx.createBiquadFilter();f.type="lowpass";f.frequency.value=500;f.Q.value=.7;loopNoise("brown").connect(f).connect(g);
   const lfo=ctx.createOscillator(),lg=ctx.createGain();lfo.frequency.value=.07;lg.gain.value=260;lfo.connect(lg).connect(f.frequency);lfo.start();
   const lfo2=ctx.createOscillator(),lg2=ctx.createGain(),amp=ctx.createGain();amp.gain.value=.55;lfo2.frequency.value=.11;lg2.gain.value=.35;lfo2.connect(lg2).connect(amp.gain);lfo2.start();g.disconnect();g.connect(amp).connect(dry);const s=ctx.createGain();s.gain.value=.2;amp.connect(s).connect(verb)}
  // stream: band-passed white noise with fluttering amplitude
  {const g=layer("stream");[900,1700,2900].forEach((fr,i)=>{const f=ctx.createBiquadFilter();f.type="bandpass";f.frequency.value=fr;f.Q.value=1.4;const a=ctx.createGain();a.gain.value=.22;loopNoise("white").connect(f).connect(a).connect(g);
   const o=ctx.createOscillator(),og=ctx.createGain();o.type="triangle";o.frequency.value=3.1+i*2.3;og.gain.value=.12;o.connect(og).connect(a.gain);o.start()})}
  // waves: low noise with slow swells (scheduled)
  {const g=layer("waves"),f=ctx.createBiquadFilter();f.type="lowpass";f.frequency.value=700;const sw=ctx.createGain();sw.gain.value=.1;loopNoise("brown").connect(f).connect(sw).connect(g);ctx._swell=sw}
  // pad: slow pentatonic chords
  {const g=layer("pad"),f=ctx.createBiquadFilter();f.type="lowpass";f.frequency.value=1100;f.connect(g);ctx._padIn=f}
  layer("birds");layer("crickets");layer("chimes");layer("drips");layer("ui").gain.value=1;
 }
 const pick=a=>a[Math.floor(Math.random()*a.length)];
 const SCALE=[220,246.94,277.18,329.63,369.99,440,493.88,554.37,659.25,739.99,880,987.77];
 function bell(freq,dest,vol=.12,decay=3.2,when=0){
  const t=ctx.currentTime+when,p=ctx.createStereoPanner?ctx.createStereoPanner():null;
  const out=ctx.createGain();out.gain.value=vol;if(p){p.pan.value=Math.random()*1.4-.7;out.connect(p).connect(dest)}else out.connect(dest);
  [[1,1],[2.76,.35],[5.4,.12],[8.93,.05]].forEach(([m,a])=>{const o=ctx.createOscillator(),e=ctx.createGain();o.frequency.value=freq*m;e.gain.setValueAtTime(0,t);e.gain.linearRampToValueAtTime(a,t+.008);e.gain.exponentialRampToValueAtTime(.0001,t+decay/m**.4);o.connect(e).connect(out);o.start(t);o.stop(t+decay+.1)});
 }
 function chirp(dest){const t=ctx.currentTime,o=ctx.createOscillator(),e=ctx.createGain(),p=ctx.createStereoPanner?ctx.createStereoPanner():ctx.createGain();if(p.pan)p.pan.value=Math.random()*1.6-.8;
  const base=2200+Math.random()*1800,n=2+Math.floor(Math.random()*4);o.type="sine";o.connect(e).connect(p).connect(dest);e.gain.value=0;
  for(let i=0;i<n;i++){const s=t+i*(.09+Math.random()*.07);o.frequency.setValueAtTime(base*(.85+Math.random()*.3),s);o.frequency.exponentialRampToValueAtTime(base*(1.25+Math.random()*.4),s+.06);e.gain.setValueAtTime(0,s);e.gain.linearRampToValueAtTime(.07,s+.012);e.gain.exponentialRampToValueAtTime(.0005,s+.075)}
  o.start(t);o.stop(t+n*.17+.2)}
 function cricket(dest){const t=ctx.currentTime,o=ctx.createOscillator(),e=ctx.createGain(),am=ctx.createOscillator(),ag=ctx.createGain();o.frequency.value=4300+Math.random()*700;am.type="square";am.frequency.value=28+Math.random()*12;ag.gain.value=.5;am.connect(ag).connect(e.gain);
  o.connect(e).connect(dest);e.gain.setValueAtTime(0,t);const reps=2+Math.floor(Math.random()*3);const out=ctx.createGain();out.gain.value=0;e.disconnect();e.connect(out).connect(dest);
  for(let i=0;i<reps;i++){const s=t+i*.32;out.gain.setValueAtTime(0,s);out.gain.linearRampToValueAtTime(.025,s+.03);out.gain.linearRampToValueAtTime(0,s+.2)}
  o.start(t);am.start(t);o.stop(t+reps*.32+.3);am.stop(t+reps*.32+.3)}
 function drip(dest){const t=ctx.currentTime,o=ctx.createOscillator(),e=ctx.createGain();const f=900+Math.random()*700;o.frequency.setValueAtTime(f*1.6,t);o.frequency.exponentialRampToValueAtTime(f,t+.05);e.gain.setValueAtTime(.0001,t);e.gain.exponentialRampToValueAtTime(.12,t+.005);e.gain.exponentialRampToValueAtTime(.0001,t+.25);o.connect(e).connect(dest);o.start(t);o.stop(t+.3)}
 let chordIx=0;const CHORDS=[[110,164.81,220,277.18,329.63],[123.47,185,246.94,293.66,369.99],[98,146.83,196,246.94,329.63],[110,164.81,207.65,277.18,369.99]];
 function padChord(){const t=ctx.currentTime,ch=CHORDS[chordIx++%CHORDS.length];
  ch.forEach(f=>{[-6,0,7].forEach(d=>{const o=ctx.createOscillator(),e=ctx.createGain();o.type=d?"sine":"triangle";o.frequency.value=f;o.detune.value=d;e.gain.setValueAtTime(0,t);e.gain.linearRampToValueAtTime(.018,t+4);e.gain.setValueAtTime(.018,t+10);e.gain.linearRampToValueAtTime(0,t+15);o.connect(e).connect(ctx._padIn);o.start(t);o.stop(t+15.2)})})}
 function swell(){const t=ctx.currentTime,g=ctx._swell.gain,d=6+Math.random()*4;g.cancelScheduledValues(t);g.setTargetAtTime(.9,t,d*.35);g.setTargetAtTime(.12,t+d*.55,d*.3)}
 function every(fn,min,max){let stop=false;const tick=()=>{if(stop)return;fn();timers.push(setTimeout(tick,(min+Math.random()*(max-min))*1000))};timers.push(setTimeout(tick,Math.random()*min*1000));return()=>stop=true}
 function startLoops(){
  every(()=>{if(layers.birds.gain.value>.01)chirp(layers.birds)},1.4,5.5);
  every(()=>{if(layers.crickets.gain.value>.01)cricket(layers.crickets)},.6,2.2);
  every(()=>{if(layers.chimes.gain.value>.01){bell(pick(SCALE)*2,layers.chimes,.07,4);if(Math.random()<.4)bell(pick(SCALE)*2,layers.chimes,.05,4,.18)}},3.5,9);
  every(()=>{if(layers.drips.gain.value>.01)drip(layers.drips)},.9,3.5);
  every(padChord,11,11);every(swell,8,12);
 }
 function apply(fade=2.5){if(!ctx)return;const p=PROFILES[scene]||PROFILES.forest,t=ctx.currentTime;for(const k of Object.keys(p))layers[k]&&layers[k].gain.setTargetAtTime(p[k],t,fade/3)}
 function start(){
  if(!ctx){build();startLoops()}
  if(ctx.state!=="running")ctx.resume();
  master.gain.cancelScheduledValues(ctx.currentTime);master.gain.setTargetAtTime(.85,ctx.currentTime,.9);apply(1.5);started=true;
 }
 function stop(){if(!ctx)return;master.gain.setTargetAtTime(0,ctx.currentTime,.35)}
 function set(v){on=v;store.set("garden-sound-v2",v?"on":"off");if(v)start();else stop();document.querySelectorAll(".g-sound").forEach(b=>{b.setAttribute("aria-pressed",String(v));b.classList.remove("g-nudge");b.querySelector(".g-lbl")&&(b.querySelector(".g-lbl").textContent=v?"Sound on":"Sound off")});window.dispatchEvent(new CustomEvent("garden:sound",{detail:v}))}
 function ui(kind){
  if(!on||!ctx||ctx.state!=="running")return;const d=layers.ui,t=ctx.currentTime;
  if(kind==="hover"){const now=performance.now();if(now-lastHover<90)return;lastHover=now;const o=ctx.createOscillator(),e=ctx.createGain();o.frequency.value=1650+Math.random()*250;e.gain.setValueAtTime(.0001,t);e.gain.exponentialRampToValueAtTime(.018,t+.01);e.gain.exponentialRampToValueAtTime(.0001,t+.09);o.connect(e).connect(d);o.start(t);o.stop(t+.1)}
  else if(kind==="click"){bell(pick([880,987.77,1108.73,1318.51]),d,.09,1.6)}
  else if(kind==="open"){[659.25,880,1108.73,1318.51].forEach((f,i)=>bell(f,d,.06,2.2,i*.07))}
  else if(kind==="whoosh"){const s=loopNoise("white"),f=ctx.createBiquadFilter(),e=ctx.createGain();f.type="bandpass";f.Q.value=.9;f.frequency.setValueAtTime(300,t);f.frequency.exponentialRampToValueAtTime(3200,t+.9);e.gain.setValueAtTime(.0001,t);e.gain.exponentialRampToValueAtTime(.22,t+.35);e.gain.exponentialRampToValueAtTime(.0001,t+1.2);s.connect(f).connect(e).connect(d);s.stop(t+1.3);const v=ctx.createGain();v.gain.value=.5;e.connect(v).connect(verb)}
  else if(kind==="door"){const o=ctx.createOscillator(),f=ctx.createBiquadFilter(),e=ctx.createGain();o.type="sawtooth";o.frequency.setValueAtTime(70,t);o.frequency.linearRampToValueAtTime(122,t+.5);o.frequency.linearRampToValueAtTime(84,t+.9);f.type="bandpass";f.frequency.value=900;f.Q.value=6;e.gain.setValueAtTime(.0001,t);e.gain.exponentialRampToValueAtTime(.05,t+.08);e.gain.exponentialRampToValueAtTime(.0001,t+1);o.connect(f).connect(e).connect(d);o.start(t);o.stop(t+1.05);[523.25,783.99,1046.5].forEach((fr,i)=>bell(fr,d,.05,2.4,.55+i*.09))}
  else if(kind==="ripple"){[0,.18,.36].forEach((dl,i)=>{const o=ctx.createOscillator(),e=ctx.createGain();o.type="sine";o.frequency.setValueAtTime(900-i*120,t+dl);o.frequency.exponentialRampToValueAtTime(380-i*40,t+dl+.18);e.gain.setValueAtTime(.0001,t+dl);e.gain.exponentialRampToValueAtTime(.06,t+dl+.01);e.gain.exponentialRampToValueAtTime(.0001,t+dl+.3);o.connect(e).connect(d);o.start(t+dl);o.stop(t+dl+.32)})}
  else if(kind==="arrive"){[440,554.37,659.25,880].forEach((f,i)=>bell(f,d,.05,3,i*.11))}
 }
 return{get on(){return on},set,start,ui,scene(s){if(s&&s!==scene){scene=s;apply()}},get current(){return scene},resumeIfOn(){if(on&&!started)start();else if(on&&ctx&&ctx.state!=="running")ctx.resume()}};
})();

/* ============================================================== STAGE ART */
let stage,artNodes=[],artIx=0,currentArt="";
function setArt(name,dim){
 if(!stage||!name||name===currentArt)return;currentArt=name;
 const next=artNodes[artIx^=1],prev=artNodes[artIx^1];
 const img=new Image();img.onload=()=>{next.style.backgroundImage="url('"+img.src+"')";requestAnimationFrame(()=>{next.classList.add("on");prev.classList.remove("on")})};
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
 size();addEventListener("resize",size);addEventListener("pointermove",e=>{mx=e.clientX;my=e.clientY},{passive:true});
 let seen=true;const wake=()=>{const was=run;run=!document.hidden&&seen;if(run&&!was){last=performance.now();requestAnimationFrame(f)}};
 document.addEventListener("visibilitychange",wake);new IntersectionObserver(es=>{seen=es[0].isIntersecting;wake()}).observe(c);
 let last=performance.now();
 function f(t){if(!run||!c.isConnected)return;const dt=Math.min(50,t-last)/16.7;last=t;x.setTransform(dpr,0,0,dpr,0,0);x.clearRect(0,0,w,h);
  for(const p of flies){p.p+=.012*dt;p.vx+=(Math.cos(p.p*1.3)*.02+(Math.random()-.5)*.03)*dt;p.vy+=(Math.sin(p.p)*.02-.004+(Math.random()-.5)*.03)*dt;
   const dx=p.x-mx,dy=p.y-my,d2=dx*dx+dy*dy;if(d2<16000){const k=(1-d2/16000)*.25;p.vx+=dx/Math.sqrt(d2+1)*k;p.vy+=dy/Math.sqrt(d2+1)*k}
   p.vx*=.96;p.vy*=.96;p.x+=p.vx*p.sp*dt*2;p.y+=p.vy*p.sp*dt*2;if(p.x<-20)p.x=w+20;if(p.x>w+20)p.x=-20;if(p.y<-20)p.y=h+20;if(p.y>h+20)p.y=-20;
   const a=.35+.65*Math.max(0,Math.sin(p.p*2.2));x.globalAlpha=a;x.drawImage(spr,p.x-p.s,p.y-p.s,p.s*2,p.s*2)}
  requestAnimationFrame(f)}
 requestAnimationFrame(f);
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
 sound:'<svg viewBox="0 0 24 24"><path d="M4 10v4h3l5 4V6L7 10z"/><path class="g-wave" d="M16 9.5a4 4 0 0 1 0 5"/><path class="g-wave" d="M18.5 7a7.5 7.5 0 0 1 0 10"/></svg>',
 menu:'<svg viewBox="0 0 24 24"><path d="M4 7h16M4 12h16M4 17h10"/></svg>',
 map:'<svg viewBox="0 0 24 24"><path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2z"/><path d="M9 4v14M15 6v14"/></svg>'
};
function soundButton(){const b=document.createElement("button");b.type="button";b.className="g-icon-btn g-sound";b.setAttribute("aria-pressed",String(Sound.on));b.setAttribute("aria-label","Garden soundscape");b.innerHTML=ICON.sound+'<span class="g-lbl">'+(Sound.on?"Sound on":"Sound off")+"</span>";if(!Sound.on&&!store.get("garden-sound-seen"))b.classList.add("g-nudge");b.onclick=()=>{store.set("garden-sound-seen","1");Sound.set(!Sound.on);if(Sound.on)Sound.ui("open")};return b}
function tools(){const t=document.createElement("div");t.className="g-tools";const m=document.createElement("button");m.type="button";m.className="g-icon-btn g-menu-btn";m.setAttribute("aria-haspopup","dialog");m.innerHTML=ICON.menu+'<span class="g-lbl">Menu</span>';m.onclick=()=>Menu.open();t.append(soundButton(),m);return t}
function topbar(){
 if(page==="index")return;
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
 const GROUPS=[
  ["Wander the Garden",["grove","pool","library","self","sun","moon","water","oracle","crypt","labyrinth","intuition"].map(id=>({href:PLACES[id].href,img:thumb(id,"path"),name:PLACES[id].name,line:PLACES[id].line}))],
  ["Your own pages",[
   {href:"atlas.html",img:thumb("atlas","room"),name:"Personal Atlas",line:"Reflections, flowers and your character page."},
   {href:"quests.html",img:thumb("grove","aerial"),name:"Garden Quests",line:"A daily and weekly invitation."},
   {href:"intentions.html",img:thumb("self","room"),name:"Intention Plot",line:"Plant something you want to nurture."},
   {href:"character.html",img:thumb("atlas","path"),name:"My Character",line:"Your familiar, herb and favorite card."}]],
  ["Sessions & play",[
   {href:"campfire.html",img:asset("art/campfire-small.webp"),name:"The Campfire",line:"A tune, a story and a marshmallow under the stars."},
   {href:"services.html",img:thumb("water","room"),name:"Sessions with Dani",line:"Readings and Reiki."},
   {href:"explore.html#reading",img:thumb("oracle","room"),name:"Pick a card pile",line:"An Inner Garden Sanctuary reading."},
   {href:"observatory.html",img:thumb("intuition","room"),name:"Star Observatory",line:"Your birth sky in 3D."},
   {href:"labyrinth.html",img:thumb("labyrinth","room"),name:"The Labyrinth",line:"Intuition games."},
   {href:"crypt-chamber.html",img:asset("ui/thumbs/crypt-chamber.webp"),name:"The Hidden Chamber",line:"Ten books in the lamplight."}]]
 ];
 function build(){
  el=document.createElement("div");el.id="g-menu";el.setAttribute("role","dialog");el.setAttribute("aria-modal","true");el.setAttribute("aria-label","Garden menu");
  let d=0;
  el.innerHTML='<div class="g-menu-head"><a class="g-brand" href="'+asset("index.html")+'">Garden of Many Selves</a><div class="g-tools"></div></div><div class="g-menu-body">'+
   GROUPS.map(([t,items])=>'<section class="g-menu-group"><p>'+t+'</p><div class="g-menu-grid">'+items.map(i=>'<a class="g-card" style="--d:'+(d+=35)+'ms" href="'+asset(i.href)+'"><img src="'+i.img+'" alt="" loading="lazy"><span><b>'+i.name+'</b><small>'+i.line+"</small></span></a>").join("")+"</div></section>").join("")+
   '</div><div class="g-menu-foot"><a href="'+asset("map.html")+'">Open the full map</a><span>·</span><a href="'+asset("explore.html#free")+'">Free practices</a><span>·</span><a href="'+asset("explore.html#support")+'">Safety &amp; support</a></div>';
  const tl=el.querySelector(".g-tools");tl.append(soundButton());const x=document.createElement("button");x.type="button";x.className="g-icon-btn";x.innerHTML='<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg><span class="g-lbl">Close</span>';x.onclick=close;tl.append(x);
  el.addEventListener("keydown",e=>{if(e.key==="Escape")close()});document.body.append(el);
 }
 function open(){if(!el)build();lastFocus=document.activeElement;el.classList.add("open");document.body.style.overflow="hidden";Sound.ui("open");setTimeout(()=>el.querySelector(".g-card")?.focus({preventScroll:true}),60)}
 function close(){el.classList.remove("open");document.body.style.overflow="";lastFocus?.focus?.({preventScroll:true})}
 return{open,close};
})();

/* ================================================================ LUMINA */
const SAY={
 index:["Welcome, traveller. I'm Lumina, and I keep the lanterns lit. Step through the arch whenever you're ready. There's no wrong way to wander.",["map.html","grove","Open the Garden map","Fly over every place at once."],["index.html#grove","grove:room","Rest in the Quiet Grove","Nothing to finish here."],["services.html","water:room","Sessions with Dani","Readings and Reiki."]],
 map:["This is the whole Garden from above. Drag to look around, then choose a light. Places still under mist are waiting for your first visit.",["map.html#arrive-grove","grove","Begin in the Quiet Grove","A bench beneath the trees."],["map.html#arrive-pool","pool","Sit at the Reflection Pool","Write or revisit a reflection."],["quests.html","grove:aerial","Take today's quest","Small, kind, optional."]],
 services:["Dani's work lives here, by the Healing Waters. Open a card to see what a session holds. Booking and current details live at Dani Downloads.",["explore.html#reading","oracle:room","Try a free card pile first","Pick a pile and see what it stirs."],["map.html#room-water","water:room","Return to the shrine","Sit by the water a while."]],
 atlas:["Your Atlas remembers what you choose to keep, and only in this browser. Nothing is graded and nothing expires.",["character.html","atlas:path","My Character","Familiar, herb, favorite card."],["explore.html#daily","self:room","Daily Tending","A prompt for the start or end of the day."],["explore.html#flowers","atlas:room","The Herbarium","Press a flower for a moment."]],
 quests:["Quests are invitations, never obligations. Choose one, bend it to fit your day, or leave it for tomorrow.",["map.html","grove","Wander the map instead","Find your own way."],["atlas.html","atlas:room","Open your Atlas","See what you've gathered."]],
 character:["This page is a portrait of this chapter of you. Change it as often as you change.",["atlas.html","atlas:room","Back to the Atlas","Your living manuscript."]],
 intentions:["Plant one small seed. It won't wilt if you forget it. Come back when something has shifted, and tend it then.",["explore.html#daily","self:room","Daily Tending","A short prompt for today."],["map.html#room-self","self:room","Back to the Tree of Self","The fairy door is still open."]],
 observatory:["Look up. Your birth sky is a mirror for questions, not a forecast. Turn the heavens with your hand and see which lights feel like yours.",["observatory.html#birth-chart","intuition:room","Make my chart","Date, time and place."],["observatory.html#observation-notes","intuition:path","Observation Notes","Keep what you noticed."]],
 "crypt-chamber":["Ten books wait behind the carved flower. Open whichever one speaks to you, and close it again whenever you need.",["map.html#room-crypt","crypt:room","Back to the crypt","Up toward the light."],["index.html#grove","grove:room","Rest in the Quiet Grove","Breathe after the deep work."]],
 labyrinth:["The Labyrinth rewards your first hunch. Don't explain it yet. Just notice what tugs at you.",["labyrinth.html#first-hunch","labyrinth:room","Try a first hunch","The crossroads waits."],["labyrinth.html#symbol-table","labyrinth:path","Hidden Symbols","Guess what lies beneath."]],
 explore:["Every room here has something to try. Take what helps and leave the rest.",["map.html","grove","Back to the map","See the whole Garden."],["atlas.html","atlas:room","Your Atlas","Keep what you found."]]
};
// her welcome, the first time someone comes to the home page (or any time with #meet-lumina; #welcome is the
// home page's Welcome Clearing): each line has a clip
// in her own voice in ui/voice, like her guide lines
const WKEY="garden-welcome-v1",WELCOME=["Welcome to the Garden of Many Selves. I'm Lumina, and I keep the lanterns lit.",
 "This is a place to rest, to reflect, and to play. Each light on the map is a room with something gentle to try.",
 "Keep what you find in your Atlas, and take a quest only if it calls to you. Nothing here is graded, and there's no wrong way to wander.",
 "Whenever you need me, I'll be right here in the corner, with my lantern. Come in."];
const Lumina=(()=>{let wrap,bubble,panel,say=null,custom=null,live=null,pending=null,fig=null,welcoming=false;
 // her 3D figure, alive in the guide button (and the home page portrait): loaded once the page has settled (or
 // at once for her welcome); the pictures stay if it can't be (ui/lumina3d.js)
 function act(name,secs){if(live)live.act(name,secs);else pending=name}
 function figure(detail){return fig||(fig=import(new URL(asset("ui/lumina3d.js"),location.href).href).then(m=>m.mountLumina3D({detail})).then(L=>live=L))}
 let afterWelcome=null;
 // (not on a connection that's asked to save data, or a very slow one: her figure is about 2.5 MB)
 const thrifty=(c=>!!c&&(c.saveData||/(^|-)2g$/.test(c.effectiveType||"")))(navigator.connection);
 function alive(btn){if(thrifty)return;const go=()=>{if(welcoming){afterWelcome=go;return}figure().then(L=>{L.mount(btn,{frame:"face"});L.mount(panel.querySelector(".g-guide-hero"),{frame:"guide",active:()=>panel.classList.contains("open")});const p=document.getElementById("hm-lumi-open");if(p)L.mount(p,{frame:"bust"});L.act(pending||"wave");pending=null;
   btn.addEventListener("pointerenter",()=>L.act("wave"));p&&p.addEventListener("pointerenter",()=>L.act("wave"));
   if(p)new IntersectionObserver((es,o)=>{if(es[0].isIntersecting&&!welcoming){o.disconnect();L.act("arrive")}},{threshold:.6}).observe(p);
   document.addEventListener("qk-pick",()=>L.act("nod"))}).catch(()=>{})};
  "requestIdleCallback" in window?requestIdleCallback(go,{timeout:2500}):setTimeout(go,1200)}
 function img(spec){const [id,k]=spec.split(":");return thumb(id,k||"path")}
 function content(){const s=custom||SAY[page]||SAY.explore;return s}
 function render(){const [text,...links]=content();panel.querySelector(".g-guide-say").textContent=text;
  panel.querySelector(".g-guide-links").innerHTML=links.map(([href,im,b,sm])=>'<a href="'+asset(href)+'"><img src="'+img(im)+'" alt=""><span><b>'+b+'</b><small>'+sm+"</small></span></a>").join("")}
 function build(){
  wrap=document.createElement("div");wrap.id="g-lumina";
  bubble=document.createElement("div");bubble.className="g-bubble";bubble.setAttribute("role","status");
  const btn=document.createElement("button");btn.type="button";btn.className="g-lumi-btn";btn.setAttribute("aria-label","Ask Lumina, your guide");btn.setAttribute("aria-expanded","false");btn.innerHTML='<img src="'+asset("ui/lumina-face.webp")+'" alt=""><span class="g-dot"></span>';
  btn.onclick=()=>toggle();bubble.onclick=()=>toggle(true);
  wrap.append(bubble,btn);document.body.append(wrap);alive(btn);
  panel=document.createElement("section");panel.id="g-guide";panel.setAttribute("aria-label","Lumina, your guide");
  panel.innerHTML='<div class="g-guide-hero"></div><button class="g-guide-x" type="button" aria-label="Close">×</button><div class="g-guide-name"><h2>Lumina</h2><p>Keeper of the lanterns · your guide</p></div><div class="g-guide-body"><div class="g-guide-bubble"><p class="g-guide-say"></p></div><div class="g-guide-links"></div><div class="g-guide-sound"></div></div>';
  panel.querySelector(".g-guide-x").onclick=()=>toggle(false);panel.querySelector(".g-guide-sound").append(soundButton(),Object.assign(document.createElement("span"),{textContent:"A soft, generated soundscape for each place."}));
  panel.addEventListener("keydown",e=>{if(e.key==="Escape")toggle(false)});
  document.body.append(panel);render();
  const key="garden-lumina-"+page;let seen=false;try{seen=sessionStorage.getItem(key)}catch{}
  let met=false;try{met=localStorage.getItem(WKEY)}catch{}
  if(page==="index"&&(!met||location.hash==="#meet-lumina")){welcome();seen=true}
  if(!seen){setTimeout(()=>{tease(content()[0].split(/(?<=[.!?])\s/)[0]);try{sessionStorage.setItem(key,"1")}catch{}},1600)}
 }
 let tt;function tease(text){if(!bubble)return;bubble.innerHTML="<b>Lumina</b>";bubble.append(document.createTextNode(text));bubble.classList.add("show");act("talk");clearTimeout(tt);tt=setTimeout(()=>bubble.classList.remove("show"),7000)}
  // her words written out as she says them; aloud too, softly, when the garden's sound is on: in her own voice
  // (ui/voice/<voiceKey>.mp3, each line rendered ahead of time; see ui/voice/README.md), or the browser's voice
  // for a line that has no clip yet
 let typing=0,clip=null;
 function voiceKey(t){let h=0x811c9dc5;for(let i=0;i<t.length;i++){h^=t.charCodeAt(i);h=Math.imul(h,0x01000193)}return(h>>>0).toString(16).padStart(8,"0")}
 function write(text,secs){const el=panel.querySelector(".g-guide-say");clearInterval(typing);el.textContent="";el.classList.add("typing");const t0=performance.now();
  live?live.act("talk",secs+.4):pending="talk";
  typing=setInterval(()=>{const i=Math.min(text.length,Math.ceil(text.length*(performance.now()-t0)/(secs*1000)));el.textContent=text.slice(0,i);if(i>=text.length){clearInterval(typing);el.classList.remove("typing")}},1000/30)}
 function browserVoice(text){try{if("speechSynthesis"in window){speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(text);u.rate=.95;u.pitch=1.12;const v=speechSynthesis.getVoices().find(v=>/female|samantha|aria|jenny|zira|libby|sonia/i.test(v.name)&&/^en/i.test(v.lang));if(v)u.voice=v;speechSynthesis.speak(u)}}catch{}}
 function stopClip(){if(clip){clip.pause();clip=null}}
 function speak(text){clearInterval(typing);stopClip();if(reduce.matches){panel.querySelector(".g-guide-say").textContent=text;return}
  const secs=Math.min(9,Math.max(2.5,text.length/34));write(text,secs);if(!Sound.on)return;
  const a=clip=new Audio(asset("ui/voice/"+voiceKey(text)+".mp3")),fallback=()=>{if(clip===a){clip=null;browserVoice(text)}};
  // she speaks slowly: once the clip's length is known, the words are written out over the same time
  a.addEventListener("loadedmetadata",()=>{if(clip===a&&isFinite(a.duration))write(text,Math.max(secs,a.duration*.92))},{once:true});
  a.addEventListener("error",fallback,{once:true});a.play().catch(fallback)}
 function hush(){clearInterval(typing);stopClip();panel.querySelector(".g-guide-say").classList.remove("typing");try{speechSynthesis.cancel()}catch{};live&&live.hush()}
 // the welcome: the Garden opens on her alone in the grove, filling the screen, close on her head and shoulders
 // (her full figure where the screen and connection can take it: lumina.glb). The place's name comes first, then
 // she says hello in four lines in her own voice, each with its own move and its own framing, her head and hand
 // keeping time with her voice (ui/voice/mouth.json: each clip's loudness), her words arriving big at the bottom
 // as she says them. Browsers only let sound start after a tap, so if hers is held back she waits for one. Then
 // she shrinks, face first, into her place at the bottom right. Skip, or Escape, sends her there at once.
 const WEL_LIGHTS=[[7,30],[15,64],[23,16],[29,80],[71,18],[79,66],[87,32],[93,74],[12,46],[86,50],[37,10],[63,86]];
 const WEL_GOLD=/^(Lumina|lanterns?|Garden|Many|Selves|rest|reflect|play|map|Atlas|quest|corner)\W*$/i;
 // for each line: the move she opens with, and the camera (nearer or further, and across)
 const WEL_BEATS=[["wave",1,0],["joy",1.12,-.05],["heart",.92,.05],["nod",.86,0]];
 function welcome(){welcoming=true;wrap.classList.add("g-welcome-in-flight");
  const el=document.createElement("div");el.id="g-welcome";el.setAttribute("role","dialog");el.setAttribute("aria-modal","true");el.setAttribute("aria-label","Lumina welcomes you to the Garden");
  el.innerHTML='<div class="g-wel-bg" style="background-image:url('+asset("art/grove-path.webp")+')"></div><div class="g-wel-glow"></div>'+
   '<div class="g-wel-lights" aria-hidden="true">'+WEL_LIGHTS.map(([x,y],i)=>'<i style="left:'+x+'%;top:'+y+'%;transition-delay:'+i*150+'ms;animation-delay:'+(i%5)*-.7+'s"></i>').join("")+'</div>'+
   '<div class="g-wel-lumi" aria-hidden="true"></div><canvas class="g-wel-motes" aria-hidden="true"></canvas>'+
   '<p class="g-wel-title">Garden of Many Selves<small>Lumina is waiting for you</small></p><button type="button" class="g-wel-skip">Skip</button>'+
   '<div class="g-wel-words"><p class="g-wel-say" aria-live="polite"></p><div class="g-wel-foot"><button type="button" class="g-wel-tap"><svg viewBox="0 0 24 24"><path d="M4 10v4h3l5 4V6L7 10z"/><path d="M16 9.5a4 4 0 0 1 0 5M18.5 7a7.5 7.5 0 0 1 0 10"/></svg>Tap to hear Lumina</button><div class="g-wel-dots" aria-hidden="true">'+WELCOME.map(()=>"<i></i>").join("")+"</div></div></div>";
  document.body.append(el);document.body.style.overflow="hidden";requestAnimationFrame(()=>requestAnimationFrame(()=>el.classList.add("in")));
  const host=el.querySelector(".g-wel-lumi"),sayEl=el.querySelector(".g-wel-say"),dots=[...el.querySelectorAll(".g-wel-dots i")];
  let voice=new Audio(),n=-1,timer=0,ticker=0,lead=0,done=false,tapped=false,view=null,mouths=null;voice.preload="auto";
  fireflies(el.querySelector(".g-wel-motes"));
  fetch(asset("ui/voice/mouth.json")).then(r=>r.ok?r.json():null).then(m=>mouths=m).catch(()=>{});
  // how loud her voice is now, 0..1 (-1 when she isn't speaking)
  function level(){if(n<0||n>=WELCOME.length||voice.paused)return -1;const env=mouths&&mouths[voiceKey(WELCOME[n])];if(!env)return -1;const i=Math.floor(voice.currentTime*25);return i<env.length?+env[i]/9:0}
  const big=!(navigator.connection&&/(^|-)[23]g$/.test(navigator.connection.effectiveType||""));
  const wait=ms=>new Promise(r=>setTimeout(r,ms));
  const ready=figure(big).then(L=>{if(done)return;view=L.mount(host,{frame:"welcome",active:()=>el.isConnected});L.voice(level);L.act("wave")}).catch(()=>{});
  // her words, one at a time as she says them (keeping pace with her clip once it plays)
  function words(text,secs){clearInterval(ticker);const parts=text.split(" ");let at=0;
   sayEl.innerHTML=parts.map(w=>{const s=at;at+=w.length+1;return'<span data-at="'+s/text.length+'"'+(WEL_GOLD.test(w)?' class="lit"':"")+">"+w.replace(/&/g,"&amp;").replace(/</g,"&lt;")+"</span>"}).join(" ");
   const spans=[...sayEl.children];if(reduce.matches){spans.forEach(s=>s.classList.add("on"));return}const t0=performance.now();
   ticker=setInterval(()=>{const t=!voice.paused&&voice.currentTime>0?voice.currentTime:(performance.now()-t0)/1000,k=t/secs;let left=0;spans.forEach(s=>{if(+s.dataset.at<=k+.02)s.classList.add("on");else left++});if(!left)clearInterval(ticker)},50)}
  function line(i){if(done)return;n=i;clearTimeout(timer);clearTimeout(lead);
   if(i>=WELCOME.length){act("bow");timer=setTimeout(leave,1500);return}
   const [move,zoom,pan]=WEL_BEATS[i];if(view){view.zoom=zoom;view.pan=pan}
   el.classList.remove("beat-0","beat-1","beat-2","beat-3");el.classList.add("talking","beat-"+i);el.classList.toggle("lights",i>=1);dots.forEach((d,k)=>d.classList.toggle("on",k<=i));
   if(i)act(move);lead=setTimeout(()=>act("talk",60),i?1300:400);
   const text=WELCOME[i],guess=Math.max(3,text.length/12);let moved=false;const next=ms=>{if(!moved&&!done){moved=true;live&&live.hush();timer=setTimeout(()=>line(i+1),ms)}};
   words(text,guess);
   voice.onloadedmetadata=()=>{if(n===i&&isFinite(voice.duration))words(text,voice.duration*.9)};
   voice.onended=()=>next(500);voice.onerror=()=>next(guess*1000);
   voice.muted=!Sound.on;voice.src=asset("ui/voice/"+voiceKey(text)+".mp3");
   voice.play().catch(e=>{if(done)return;
    // sound held back until a tap: she waits for one
    if(e&&e.name==="NotAllowedError"&&!tapped){clearInterval(ticker);clearTimeout(lead);live&&live.hush();n=-1;sayEl.textContent="";el.classList.remove("talking","beat-0");el.classList.add("waiting");dots.forEach(d=>d.classList.remove("on"));return}
    next(guess*1000)})}
  function begin(){if(done||!el.classList.contains("waiting"))return;tapped=true;el.classList.remove("waiting");Sound.resumeIfOn();line(0)}
  function leave(){if(done)return;done=true;clearTimeout(timer);clearTimeout(lead);clearInterval(ticker);voice.onended=voice.onerror=voice.onloadedmetadata=null;voice.pause();live&&live.voice(null);
   try{localStorage.setItem(WKEY,"1")}catch{}
   const btn=wrap.querySelector(".g-lumi-btn"),b=btn.getBoundingClientRect();
   // her face lands on the button, in a circle closing round it
   const f=(view&&live&&live.screen(view,"Head"))||{x:innerWidth/2,y:innerHeight*.4,r:Math.min(innerWidth,innerHeight)*.16};
   host.style.transformOrigin=f.x+"px "+f.y+"px";host.style.clipPath="circle(150vmax at "+f.x+"px "+f.y+"px)";
   el.classList.add("out");document.body.style.overflow="";
   requestAnimationFrame(()=>{host.style.clipPath="circle("+f.r+"px at "+f.x+"px "+f.y+"px)";host.style.transform="translate("+(b.left+b.width/2-f.x)+"px,"+(b.top+b.height/2-f.y)+"px) scale("+(b.width/(2*f.r))+")"});
   setTimeout(()=>{if(view&&live)live.unmount(view);el.remove();welcoming=false;wrap.classList.remove("g-welcome-in-flight");btn.classList.add("g-pop");act("wave");setTimeout(()=>btn.classList.remove("g-pop"),1000);btn.focus({preventScroll:true});
    if(afterWelcome){const go=afterWelcome;afterWelcome=null;"requestIdleCallback"in window?requestIdleCallback(go,{timeout:2000}):setTimeout(go,600)}},reduce.matches?0:1400)}
  el.addEventListener("click",e=>{if(!e.target.closest(".g-wel-skip"))begin()});
  el.querySelector(".g-wel-skip").onclick=leave;el.addEventListener("keydown",e=>{if(e.key==="Escape")leave()});
  // the place's name first, while she comes into the light; she speaks once she's there (or soon, without her)
  Promise.all([wait(reduce.matches?300:2600),Promise.race([ready,wait(9000)])]).then(()=>{if(!done)line(0)});
  setTimeout(()=>{if(!done)(el.classList.contains("waiting")?el.querySelector(".g-wel-tap"):el.querySelector(".g-wel-skip")).focus({preventScroll:true})},2800)}
 function toggle(force){const open=force??!panel.classList.contains("open");panel.classList.toggle("open",open);wrap.querySelector(".g-lumi-btn").setAttribute("aria-expanded",String(open));bubble.classList.remove("show");wrap.querySelector(".g-dot")?.remove();if(!open){hush();act("bow")}if(open){render();speak(content()[0]);Sound.ui("open");setTimeout(()=>panel.querySelector(".g-guide-x").focus(),50)}}
 return{build,tease,toggle,act,set(s){custom=s;if(panel&&panel.classList.contains("open"))render()}};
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

/* ========================================================== BUTTON FEEL */
function feel(){
 const sel="a.button,button,.quest-button,.g-btn,.g-card,[role=button],summary,.g-guide-links a";
 document.addEventListener("pointerover",e=>{const t=e.target.closest(sel);if(t&&!t.contains(e.relatedTarget))Sound.ui("hover")});
 document.addEventListener("pointerdown",e=>{Sound.resumeIfOn();const t=e.target.closest("a.button,button.button,.button,.quest-button,.g-btn");if(!t||reduce.matches)return;const r=t.getBoundingClientRect(),s=Math.max(r.width,r.height)*2.2,d=document.createElement("span");d.className="g-ripple";d.style.cssText="width:"+s+"px;height:"+s+"px;left:"+(e.clientX-r.left)+"px;top:"+(e.clientY-r.top)+"px";t.append(d);setTimeout(()=>d.remove(),800)},{passive:true});
 document.addEventListener("click",e=>{if(e.target.closest(sel))Sound.ui("click")});
 document.addEventListener("keydown",()=>Sound.resumeIfOn(),{once:true});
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
 if(cfg.art||page==="explore"){const dimmer=()=>root.classList.toggle("g-dim",!!cfg.dim||scrollY>innerHeight*.4);addEventListener("scroll",dimmer,{passive:true});dimmer()}
 if(page!=="map"&&page!=="index")fireflies();
 for(const f of [topbar,links,feel,Lumina.build,cardThumbs,heroCue,trail]){try{f()}catch(e){console.error(e)}}
 requestAnimationFrame(()=>{glassify();reveal()});
 let mt;new MutationObserver(()=>{clearTimeout(mt);mt=setTimeout(()=>glassify(),120)}).observe(document.querySelector("main")||document.body,{childList:true,subtree:true,attributes:true,attributeFilter:["hidden","open"]});
}
window.Garden={sound:Sound,setArt,lumina:Lumina,menu:Menu,toast,go,fireflies,places:PLACES,thumb,asset,tools,soundButton};
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init);else init();
})();
