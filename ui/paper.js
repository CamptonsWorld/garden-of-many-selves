/* Paper storybook: the Garden's own paintings as layered paper scenes (art/paper, made by tools/paper/cut.py).
   GardenPaper.mount(host, scene, {pop, pos, over}) stands a scene up inside any positioned box. "over" is how much
   larger than the box the picture is drawn, so its edges stay out of sight when it leans.
   GardenPaper.story remembers, in this browser only, that someone has read the opening and met their Atlas. */
window.GardenPaper=(()=>{
"use strict";
const reduce=matchMedia("(prefers-reduced-motion: reduce)");
const root=(document.currentScript?.src||"").replace(/ui\/paper\.js.*$/,"");
const PLACES="self grove pool intuition sun moon labyrinth oracle-refined water crypt library campfire cove atlas".split(" ");
const SCENES=new Set(["door","crypt-goddess",...PLACES.map(p=>p+"-path"),...PLACES.filter(p=>p!=="crypt").map(p=>p+"-room")]);
const src=(scene,i)=>root+"art/paper/"+scene+"-"+i+".webp",sheets=scene=>SCENES.has(scene)?DEPTH.map((z,i)=>src(scene,i)):[];
const DEPTH=[-70,0,55,115],EYE=1200,live=new Set();
let px=0,py=0,seen=-1e4,running=false;
addEventListener("pointermove",e=>{if(e.pointerType==="touch")return;px=e.clientX/innerWidth*2-1;py=e.clientY/innerHeight*2-1;seen=performance.now()},{passive:true});
function frame(t){
 let any=false;
 for(const s of live){
  if(!s.host.isConnected){s.stop();continue}
  if(!s.seen||document.hidden)continue;any=true;
  // the pointer leans the page; left alone, it breathes
  const idle=t-seen>2600,tx=s.flat?0:idle?Math.sin(t/4100)*.6:px,ty=s.flat?0:idle?Math.sin(t/5300)*.35:py,ease=s.flat?.16:.045;
  s.x+=(tx-s.x)*ease;s.y+=(ty-s.y)*ease;
  s.tilt.style.transform="rotateY("+(s.x*3.4).toFixed(3)+"deg) rotateX("+(-s.y*2.2).toFixed(3)+"deg)";
 }
 if(any)requestAnimationFrame(frame);else running=false;
}
function wake(){if(!running&&!reduce.matches){running=true;requestAnimationFrame(frame)}}
document.addEventListener("visibilitychange",wake);
function mount(host,scene,{pop=true,pos="50% 50%",over=1.075}={}){
 if(!SCENES.has(scene))return null;
 const box=document.createElement("div");box.className="pp"+(pop&&!reduce.matches?" folded":"");box.setAttribute("aria-hidden","true");
 const tilt=document.createElement("div");tilt.className="pp-tilt";box.append(tilt);
 const waits=DEPTH.map((z,i)=>{
  const d=document.createElement("div");d.className="pp-sheet";
  d.style.cssText="--z:"+z+"px;--k:"+((EYE-z)/EYE*over).toFixed(4)+";--i:"+i+";background-position:"+pos+";background-image:url('"+src(scene,i)+"')";
  tilt.append(d);const im=new Image();im.src=src(scene,i);return im.decode().catch(()=>{});
 });
 host.append(box);
 const s={host:box,tilt,x:0,y:0,seen:true,stop(){live.delete(s);io.disconnect()}};
 const io=new IntersectionObserver(es=>{s.seen=es[es.length-1].isIntersecting;if(s.seen)wake()});io.observe(box);
 live.add(s);wake();
 const ready=Promise.race([Promise.all(waits),new Promise(r=>setTimeout(r,2500))]).then(()=>{box.offsetWidth;box.classList.remove("folded")});
 return{el:box,ready,level(on=true){s.flat=on},remove(){s.stop();box.remove()},fold(){if(!reduce.matches)box.classList.add("folded")},open(){box.classList.remove("folded")}};
}
const KEY="garden-storybook-v1",MARKS=["garden-visited-places-v1","garden-daily-tending-v1","atlas-reflection-pool-v1","garden-profile-v1","garden-character-v1","garden-flower-keepsakes-v1","garden-intention-plots-v1","garden-personal-quests-v1"];
const tab={};
const story={
 get(){try{return{...JSON.parse(localStorage.getItem(KEY)),...tab}}catch{return{...tab}}},
 set(k){tab[k]=true;try{localStorage.setItem(KEY,JSON.stringify(story.get()))}catch{}},
 // someone who already keeps things here has no need of an introduction
 get known(){try{return !!story.get().atlas||MARKS.some(k=>{const v=localStorage.getItem(k);return v&&v!=="[]"&&v!=="{}"})}catch{return !!tab.atlas}}
};
return{mount,story,sheets,has:s=>SCENES.has(s)};
})();
