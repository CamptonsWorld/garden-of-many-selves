/* One thing at a time, in a hollow set into the page: a painting that moves like paper scenery, and beside it a stack of loose
   sheets that say what it is. The home page has two (its thirteen places, and everything that can be made one's own).
   GardenGallery(host, items, {label, left, seconds}) builds one inside host.
     items    {name, line, note, over, href, go, icon, scene, art, pos, at, step}: the words of one sheet, where its button leads,
              the painting's name in art/layers (scene) and the painting itself (art), and the short name under its icon (step)
     left     the sheets lie to the left of the painting instead of to its right
   It goes on by itself every few seconds and says so with a ring round the icon; it waits while someone points at it, is inside
   it with the keyboard, scrolls away or presses pause, and never starts for anyone who asks for less motion. */
window.GardenGallery=(()=>{
"use strict";
const calm=matchMedia("(prefers-reduced-motion: reduce)").matches,thrift=!!navigator.connection?.saveData,mouse=matchMedia("(hover: hover)").matches;
const svg=d=>'<svg viewBox="0 0 24 24" aria-hidden="true">'+d+'</svg>',ARROW=svg('<path d="M9 5l7 7-7 7"/>');
const node=(tag,cls,html)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(html)e.innerHTML=html;return e};
const later=ms=>new Promise(r=>setTimeout(r,ms));
return(host,items,{label="",left=false,seconds=9,autoplay=true}={})=>{
 const n=items.length,mark="gallery-"+host.id,box=node("div","gal g-noglass"+(left?" left":""));box.setAttribute("role","group");box.setAttribute("aria-roledescription","carousel");box.setAttribute("aria-label",label);box.style.setProperty("--gal-s",seconds+"s");
 const well=node("div","gal-well"),stage=node("div","gal-stage"),into=node("a","gal-into"),pile=node("div","gal-pile"),foot=node("div","gal-foot"),steps=node("ol","gal-steps");
 into.tabIndex=-1;into.setAttribute("aria-hidden","true");into.draggable=false;
 const arrow=(by,name)=>{const b=node("button","gal-arrow "+(by<0?"back":"next"),ARROW);b.type="button";b.setAttribute("aria-label",name);b.onclick=()=>turn(at+by,by,true);return b};
 const sheets=items.map((p,i)=>{
  const s=node("article","gal-sheet",'<i class="gal-paper"></i><div class="gal-words"><p class="gal-over"><span class="bk-seal">'+p.icon+'</span><span>'+p.over+'</span></p><h3>'+p.name+'</h3><p class="gal-line">'+p.line+'</p>'+(p.note?'<p class="gal-note">'+p.note+'</p>':"")+'<a class="gal-go" href="'+p.href+'">'+p.go+ARROW+'</a></div><i class="gal-dim"></i>');
  s.setAttribute("role","group");s.setAttribute("aria-roledescription","slide");s.setAttribute("aria-label",p.name+", "+(i+1)+" of "+n);return s});
 const dots=items.map((p,i)=>{
  const li=node("li"),b=node("button","gal-step",'<span class="gal-dot">'+p.icon+'<svg class="gal-ring" viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="22.500" pathLength="1"/></svg></span><span class="gal-name">'+p.step+'</span>');
  b.type="button";b.setAttribute("aria-label",!p.step||p.name.toLowerCase().split(/\s+/).includes(p.step.toLowerCase())?p.name:p.step+" · "+p.name);b.onclick=()=>turn(i,i>at?1:-1,true);li.append(b);steps.append(li);return b});
 const pause=node("button","gal-pause",svg('<path class="p" d="M9 6v12M15 6v12"/><path class="g" d="M9 6.500v11l8.500-5.500z"/>'));pause.type="button";pause.hidden=calm||!autoplay;
 pile.append(...sheets);well.append(stage,into,node("i","gal-cut"),pile,arrow(-1,"Back"),arrow(1,"Next"));foot.append(pause,steps);box.append(well,foot);
 let at=-1,now=null,busy=0,playing=autoplay&&!calm&&!thrift,taken=false;const kept=new Map();

 // ---------- the painting ----------
 const layered=p=>p.scene&&window.GardenLayers?.on&&GardenLayers.has(p.scene),still=p=>layered(p)?(p.soft||p.art):p.art;
 function ready(i){                                                        // have a painting at hand before it is needed
  i=(i+n)%n;if(kept.has(i))return kept.get(i);const p=items[i];
  const all=Promise.all([still(p),...(layered(p)?GardenLayers.files(p.scene):[])].map(src=>{const im=new Image();im.src=src;return im.decode().catch(()=>{})}));kept.set(i,all);return all}
 function hang(i){
  const p=items[i],v=node("div","gal-view"),im=new Image();im.alt="";im.draggable=false;im.src=still(p);im.style.objectPosition=p.pos||"50% 50%";v.append(im);
  return{v,im,g:layered(p)?GardenLayers.mount(v,p.scene,{pos:p.pos,at:p.at,flat:im,over:1.09,calm:1.15}):null}}
 // the scenery is drawn across, and what stands nearest goes by quickest; the old one is wiped softly away over the new, a
 // little ahead of its own near edge
 function pass(o,dir,leaving,ms){
  const wipe=leaving?k=>{const w=87*Math.pow(k,.8);o.v.style.setProperty("--at",(dir>0?w:100-w)+"%")}:null;
  if(leaving){o.v.classList.add("off");o.v.style.setProperty("--to",dir>0?"90deg":"270deg");wipe(0)}
  if(o.g)return o.g.pass(ms,dir,leaving,wipe);
  const far=leaving?-dir*14:dir*9;let on=0,last=0;
  return new Promise(done=>(function step(t){
   on+=last?Math.min(50,Math.max(0,t-last)):0;last=t;const m=Math.min(1,on/ms),k=m<.5?4*m*m*m:1-Math.pow(2-2*m,3)/2;
   o.im.style.translate=far*(leaving?k:1-k)+"%";wipe?.(k);m<1?requestAnimationFrame(step):done()})(performance.now()))}

 // ---------- a sheet turns over, like a page ----------
 const running=()=>pile.querySelectorAll(".turning").forEach(s=>s.getAnimations({subtree:true}).forEach(a=>a.finish()));
 function leaf(s,away,ms,under){
  s.classList.add("turning");under?.classList.add("under");const f=[{transform:"rotateY(0deg)"},{transform:"rotateY(-94deg)"}],d=[{opacity:0},{opacity:.62}],how={duration:ms,easing:"cubic-bezier(.42,.02,.4,1)"};
  s.querySelector(".gal-dim").animate(away?d:d.reverse(),how);
  return s.animate(away?f:f.reverse(),how).finished.catch(()=>{}).then(()=>{s.classList.remove("turning");under?.classList.remove("under")})}

 async function turn(i,dir,hand){
  i=(i+n)%n;if(i===at)return;const old=now,was=sheets[at],me=++busy,first=at<0;at=i;
  if(hand){taken=!mouse;if(taken)play(false);window.Garden?.sound?.ui?.("tick")}
  pile.setAttribute("aria-live",hand?"polite":"off");
  const p=items[i];into.href=p.href;box.dataset.at=i;
  dots.forEach((b,k)=>{k===i?b.setAttribute("aria-current","true"):b.removeAttribute("aria-current")});follow(dots[i]);
  running();sheets.forEach(s=>s.classList.toggle("on",s===sheets[i]));
  if(!first&&!calm){if(dir>0)leaf(was,true,780);else leaf(sheets[i],false,780,was)}
  if(!first)await Promise.race([ready(i),later(900)]);if(me!==busy)return;
  const next=hang(i);now=next;stage.prepend(next.v);if(first)next.v.classList.add("first");
  if(next.g&&!first)await Promise.race([next.g.ready,later(500)]);
  if(me!==busy){next.g?.remove();next.v.remove();return}
  if(old){if(calm)await old.v.animate({opacity:[1,0]},{duration:350}).finished.catch(()=>{});else{pass(next,dir,false,1500);await pass(old,dir,true,1500)}old.g?.remove();old.v.remove()}
  if(autoplay)ready(i+1)}
 // keep the lit icon in sight on a narrow screen, without moving the page
 function follow(b){const r=steps.scrollWidth>steps.clientWidth&&b.parentElement;if(r)steps.scrollTo({left:r.offsetLeft-steps.offsetLeft-(steps.clientWidth-r.offsetWidth)/2,behavior:calm?"auto":"smooth"})}

 // ---------- the show ----------
 const why=new Set(["away"]),wait=(k,on)=>{on?why.add(k):why.delete(k);box.classList.toggle("hold",why.size>0)};
 function play(on){playing=on;box.classList.toggle("play",on);pause.setAttribute("aria-label",on?"Pause the show":"Play the show");pause.title=on?"Pause":"Play"}
 play(playing);wait("away",true);pause.onclick=()=>{taken=false;play(!playing)};
 steps.addEventListener("animationend",e=>{if(e.animationName==="gal-time"&&playing)turn(at+1,1)});
 if(mouse)for(const e of[well,steps]){e.addEventListener("pointerenter",()=>wait("point"+e.className,true));e.addEventListener("pointerleave",()=>wait("point"+e.className,false))}
 box.addEventListener("focusin",e=>wait("keys",e.target.matches(":focus-visible")));box.addEventListener("focusout",()=>wait("keys",false));
 box.addEventListener("keydown",e=>{const d={ArrowRight:1,ArrowLeft:-1}[e.key];if(!d||e.altKey||e.ctrlKey||e.metaKey)return;e.preventDefault();turn(at+d,d,true);if(document.activeElement?.classList.contains("gal-step"))dots[at].focus({preventScroll:true})});
 // a finger can brush the picture on
 let down=null;well.addEventListener("pointerdown",e=>{down=e.isPrimary&&!e.target.closest(".gal-arrow")?{x:e.clientX,y:e.clientY}:null});
 addEventListener("pointerup",e=>{if(!down)return;const dx=e.clientX-down.x,dy=e.clientY-down.y;down=null;if(Math.abs(dx)>44&&Math.abs(dx)>Math.abs(dy)*1.4){swept=performance.now();turn(at+(dx<0?1:-1),dx<0?1:-1,true)}});addEventListener("pointercancel",()=>down=null);
 let swept=-1e4;
 // the way in: a step into the painting, then the page itself
 well.addEventListener("click",e=>{
  const a=e.target.closest("a[href]");if(!a)return;if(performance.now()-swept<400){e.preventDefault();return}
  try{history.replaceState({...history.state,[mark]:at},"")}catch{}       // whoever comes back finds the same sheet on top
  if(e.metaKey||e.ctrlKey||e.shiftKey||e.button||calm||!now?.g||a.target)return;
  e.preventDefault();box.classList.add("going");wait("going",true);now.g.walk(1900);setTimeout(()=>location.assign(a.href),520)});
 addEventListener("pageshow",e=>{if(e.persisted){box.classList.remove("going");wait("going",false);now?.g?.rest()}});

 host.append(box);
 new IntersectionObserver((es,o)=>{if(!es.some(e=>e.isIntersecting))return;o.disconnect();turn(history.state?.[mark]|0,1)},{rootMargin:"900px 0px"}).observe(box);
 new IntersectionObserver(es=>wait("away",es[es.length-1].intersectionRatio<.55),{threshold:[0,.55,1]}).observe(well);
 return{box,go:i=>turn(i,1,true)}};
})();
