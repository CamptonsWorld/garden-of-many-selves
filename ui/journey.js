/* The Living Map (v2) · journey controller
   Map (3D world, with a flat fallback) → place entrance → room → activity.
   Keeps the original hash routes: #map, #arrive-<place>, #room-<place>. */
(()=>{"use strict";
const $=id=>document.getElementById(id);
const G=window.Garden||{sound:{ui(){},scene(){}},lumina:{set(){}},setArt(){},thumb:(i,k)=>"ui/thumbs/"+i+"-"+(k||"path")+".webp"};
const reduce=matchMedia("(prefers-reduced-motion: reduce)");
const places=Object.fromEntries(gardenPlaces.map(p=>[p[0],p]));
const params=new URLSearchParams(location.search);

/* ------------------------------------------------------------ data (from v1) */
const objects={
 pool:[["The water","Record a reflection","pool","≋",46,52],["Violets by the stone","Open saved flowers and memories","flowers:saved","❀",70,86]],
 intuition:[["Brass telescope","Make a birth chart or explore the zodiac","observatory","✦",59,29],["Observation Notes","Read or keep a note here","observatory:notes","✎",77,82]],
 labyrinth:[["Lantern path","Walk the Labyrinth","labyrinth","◉",50,41],["Stone tokens","Play the Hidden Symbols game","labyrinth:symbols","◇",86,66]],
 sun:[["Terrace seat","Meet the self you show the world","sun","☀",24,66],["Open terrace","Try guided breathing","meditation:breathing","◌",63,68]],
 grove:[["Stone bench","Take a moment of rest","grove","❧",29,53],["Hanging lantern","Follow the breathing light","meditation:breathing","✦",76,31],["Moon Aster","Keep a rest flower","flowers:rest","❀",58,75]],
 self:[["Fairy door","Plant an intention","self","◇",49,70],["Garden steps","Open a Daily Tending prompt","daily","✎",80,59]],
 moon:[["Moonlit bench","Open a dream journal prompt","moon","✎",74,57],["Moonflowers","Keep a dream flower","flowers:dream","❀",52,26]],
 library:[["Bookshelves","Browse the free practices","library","▤",24,49],["Open folio","Open Daily Tending","daily","✎",52,56]],
 water:[["Shrine","Explore Reiki and Dani's sessions","booking","≋",48,34],["Quiet bank","Take an unpaced pause","grove","❧",82,76],["Still water","Reflect on a healing or growth moment","pool","✎",48,62]],
 oracle:[["Tarot cards","Choose a reading pile","reading","◇",51,64],["Reading journal","Record what the reading brought up","pool","✎",79,58]],
 crypt:[["Hooded statue","A seam in the wall hints at a hidden passage","crypt-chamber","✧",70,29],["Wooden chest","Open the shadow journal","crypt","▤",82,54],["Lantern at the steps","Pause in Quiet Grove","grove","❧",14,23]],
 atlas:[["Scribbled field notes","Open Daily Tending journal prompts","daily","✎",29,74],["Pressed flower","Open the Herbarium","flowers:saved","❀",64,55],["Emerald ribbon","Open the Personal Atlas","atlas","▤",53,39]]
};
const approachSpot={pool:[51,55],intuition:[58,48],sun:[51,51],grove:[57,56],self:[52,62],moon:[57,52],library:[56,51],water:[47,48],oracle:[54,55],crypt:[65,49],labyrinth:[50,54],atlas:[52,58]};
const doorstep={door:[55,93],pool:[24,30],intuition:[52,24],sun:[77,27],grove:[15,49],self:[44,55],moon:[81,49],library:[19,79],water:[61,86],oracle:[82,79],crypt:[42,80],labyrinth:[62,54]};
const offerings={pool:["Reflection prompts","Saved memories","Herbarium"],intuition:["Birth chart","Zodiac wheel","Observation Notes"],labyrinth:["First hunches","Lantern maze","Hidden Symbols"],sun:["Sun Terrace reflection","Gentle breathwork"],grove:["Unpaced rest","Guided breathing","Keepsake flower"],self:["Intention Plot","Daily Tending"],moon:["Dream journal","Keepsake flower"],library:["Free meditations","Movement","Reflection prompts"],water:["Reflection","Personal readings","Reiki"],oracle:["Pick a card pile","Reading journal"],crypt:["Shadow-work prompts","Quiet pause"],atlas:["Daily Tending","Herbarium","Personal Atlas"]};
const scenes={pool:"water",intuition:"stars",sun:"day",grove:"forest",self:"forest",moon:"night",library:"library",water:"water",oracle:"night",crypt:"cave",labyrinth:"night",atlas:"library"};
const lumina={
 pool:["Still water shows what's already in you. Sit a moment, then write what rises.",["explore.html#pool","pool:room","Keep a reflection","Write it while it's fresh."]],
 intuition:["The telescope points both ways: up at the sky, and inward.",["observatory.html","intuition:room","Open the Star Observatory","Your birth sky, in 3D."]],
 sun:["On the terrace, notice the self you bring into the light. Is it the one you'd choose?",["explore.html#sun","sun:room","A Sun Terrace prompt","How do you show up?"]],
 grove:["No task here. The bench is the whole destination.",["index.html#grove","grove:room","Take a quiet moment","Nothing to finish."]],
 self:["The fairy door opens to whatever you want to grow. Small is perfect.",["intentions.html","self:room","Plant an intention","A seed for this season."]],
 moon:["Dreams leave images, not instructions. Write one down before it fades.",["explore.html#moon","moon:room","Open a dream prompt","Catch an image."]],
 library:["Everything on these shelves is free. Take a practice, leave the rest.",["explore.html#library","library:room","Browse free practices","Meditation, movement, prompts."]],
 water:["Rest by the shrine, or open Dani's offerings when you feel ready.",["services.html?from=water","water:room","Sessions with Dani","Readings and Reiki."]],
 oracle:["Three piles, one choice. Trust whichever your eye returns to.",["explore.html#reading","oracle:room","Choose a card pile","See what it stirs."]],
 crypt:["Shadows are only the parts we haven't met yet. Go gently.",["crypt-chamber.html","crypt:room","The Hidden Chamber","Three books in the lamplight."]],
 labyrinth:["In the maze, the first turn you want is the one worth noticing.",["labyrinth.html","labyrinth:room","Enter the Labyrinth","Hunches, maze, symbols."]],
 atlas:["Your manuscript waits on the desk. Every page is optional.",["atlas.html","atlas:room","Open the Personal Atlas","Everything you've kept."]]
};
const mapSay=["This is the whole Garden from above. Drag to look around, scroll to lean closer, and choose a light. Places under mist are waiting for your first visit.",["map.html#arrive-grove","grove","Begin in the Quiet Grove","A bench beneath the trees."],["map.html#arrive-pool","pool","Sit at the Reflection Pool","Write or revisit a reflection."],["quests.html","grove:aerial","Take today's quest","Small, kind, optional."]];

/* --------------------------------------------------------------- visited */
const starter=new Set(["grove","pool","library"]),visitedKey="garden-visited-places-v1",visited=new Set();
try{const l=JSON.parse(localStorage.getItem(visitedKey)||"[]");if(Array.isArray(l))l.forEach(id=>{if(places[id])visited.add(id)})}catch{}
function remember(id){if(id==="atlas"||visited.has(id))return;visited.add(id);try{localStorage.setItem(visitedKey,JSON.stringify([...visited]))}catch{}}
let here="door";try{const h=sessionStorage.getItem("garden-map-here");if(doorstep[h])here=h}catch{}
if(params.get("from")==="door"){here="door";try{sessionStorage.removeItem("garden-map-here")}catch{}}
const isMist=id=>!visited.has(id)&&!starter.has(id)&&id!=="atlas";

/* ---------------------------------------------------------- flat fallback */
function flatWorld(){
 const box=$("w-world"),img=$("w-flat-img");let s=1,ox=0,oy=0,base=1,busy=false;
 const nat={w:2400,h:1600};
 function fit(){const w=box.clientWidth,h=box.clientHeight;base=Math.max(w/nat.w,h/nat.h);if(!busy){s=base;ox=(w-nat.w*s)/2;oy=(h-nat.h*s)/2}apply()}
 function apply(){img.style.width=nat.w+"px";img.style.transform="translate3d("+ox+"px,"+oy+"px,0) scale("+s+")"}
 function anim(ts,tx,ty,ms){busy=true;const f={s,ox,oy},t0=performance.now();return new Promise(r=>{(function st(n){const k=Math.min(1,(n-t0)/ms),e=k<.5?4*k*k*k:1-Math.pow(-2*k+2,3)/2;s=f.s+(ts-f.s)*e;ox=f.ox+(tx-f.ox)*e;oy=f.oy+(ty-f.oy)*e;apply();api.onframe?.();if(k<1)requestAnimationFrame(st);else{busy=false;r()}})(performance.now())})}
 function to(px,py,k){const w=box.clientWidth,h=box.clientHeight,ss=base*k;return[ss,w/2-px/100*nat.w*ss,h/2-py/100*nat.h*ss]}
 let drag=null;
 box.addEventListener("pointerdown",e=>{if(e.target.closest(".w-pin"))return;drag={x:e.clientX,y:e.clientY,ox,oy,moved:false}});
 addEventListener("pointermove",e=>{if(!drag)return;const dx=e.clientX-drag.x,dy=e.clientY-drag.y;if(Math.hypot(dx,dy)>4)drag.moved=true;const w=box.clientWidth,h=box.clientHeight;ox=Math.min(0,Math.max(w-nat.w*s,drag.ox+dx));oy=Math.min(0,Math.max(h-nat.h*s,drag.oy+dy));apply();api.onframe?.()});
 addEventListener("pointerup",()=>drag=null);addEventListener("resize",()=>{fit();api.onframe?.()});
 const api={
  project(id){const p=places[id];return{x:ox+p[8]/100*nat.w*s,y:oy+p[9]/100*nat.h*s,on:true}},
  projectPct(x,y){return{x:ox+x/100*nat.w*s,y:oy+y/100*nat.h*s}},
  hover(){},setMist(){},
  overview(ms=900){const w=box.clientWidth,h=box.clientHeight;return anim(base,(w-nat.w*base)/2,(h-nat.h*base)/2,ms)},
  closer(ms=900,id){const p=places[id||"self"];return anim(...to(p[8],p[9],1.9),ms)},
  flyTo(id,ms=1200){const p=places[id];return anim(...to(p[8],p[9],4.2),ms)},
  fromPlace(id,ms=1200){const p=places[id];[s,ox,oy]=to(p[8],p[9],4.2);apply();return this.overview(ms)},
  intro(ms=1600){s=base*2.4;apply();return this.overview(ms)},
  pause(){},wasDrag(){return !!(drag&&drag.moved)},zoomed:false,onframe:null
 };
 img.decode?.().catch(()=>{}).finally(fit);fit();return api;
}

/* -------------------------------------------------------------- the world */
let world=null;const worldBox=$("w-world");
const pinEls={};
function buildPins(){
 let n=0;
 for(const p of gardenPlaces){const [id,name]=p;if(id==="atlas")continue;n++;
  const b=document.createElement("button");b.type="button";b.className="w-pin";b.dataset.place=id;b.style.setProperty("--dl",(n*.23)+"s");
  b.innerHTML='<span class="w-lamp">'+n+"</span><b>"+name+"</b>";b.setAttribute("aria-label",name+". "+p[3]);
  b.addEventListener("pointerenter",e=>{if(e.pointerType!=="touch")preview(id)});b.addEventListener("focus",()=>preview(id));
  b.addEventListener("click",e=>{if(e.pointerType==="touch"||e.detail===0&&false){}if(world&&world.wasDrag&&world.wasDrag())return;if(matchMedia("(hover: none)").matches&&card.id!==id){preview(id,true);return}travel(id,b)});
  $("w-pins").append(b);pinEls[id]=b;
  const li=document.createElement("li"),c=document.createElement("button");c.type="button";c.className="w-chip";c.dataset.place=id;c.style.backgroundImage="url('"+G.thumb(id,"path")+"')";c.innerHTML="<small>"+n+"</small><span>"+name+"</span>";c.setAttribute("aria-label",name+". "+p[3]);
  c.addEventListener("pointerenter",()=>preview(id));c.addEventListener("focus",()=>preview(id));c.addEventListener("click",()=>travel(id,c));li.append(c);$("destinations").append(li);
 }
 const li=document.createElement("li"),c=document.createElement("a");c.className="w-chip";c.href="atlas.html?from=map";c.style.backgroundImage="url('"+G.thumb("atlas","room")+"')";c.innerHTML="<small>✦</small><span>Personal Atlas</span>";li.append(c);$("destinations").append(li);
 document.querySelectorAll(".w-dock-arrow").forEach(a=>a.onclick=()=>$("destinations").scrollBy({left:+a.dataset.dir*360,behavior:"smooth"}));
 syncMist();
}
function syncMist(){
 for(const id in pinEls){pinEls[id].classList.toggle("mist",isMist(id));pinEls[id].classList.toggle("visited",visited.has(id))}
 document.querySelectorAll(".w-chip[data-place]").forEach(c=>c.classList.toggle("mist",isMist(c.dataset.place)));
 world?.setMist(gardenPlaces.filter(p=>p[0]!=="atlas").map(p=>({id:p[0],amount:isMist(p[0])?1:0})));
}
function positionPins(){
 if(!world)return;const w=worldBox.clientWidth,h=worldBox.clientHeight;
 for(const id in pinEls){const s=world.project(id);const el=pinEls[id];if(!s||!s.on||s.x<-60||s.x>w+60||s.y<-60||s.y>h+60){el.style.transform="translate3d(-999px,-999px,0)";continue}el.style.transform="translate3d("+(s.x-el.offsetWidth/2).toFixed(1)+"px,"+(s.y-13).toFixed(1)+"px,0)"}
 const hm=$("w-here");if(world.zoomed&&here){const [x,y]=doorstep[here];const s=world.projectPct(x,y);hm.hidden=false;hm.style.transform="translate3d("+(s.x-40)+"px,"+(s.y-10)+"px,0)"}else hm.hidden=true;
 $("find-me").hidden=!world.zoomed;
}

/* ------------------------------------------------------------- preview card */
const card={id:null,el:$("w-card")};
function preview(id,sticky){
 if(card.id===id&&!card.el.hidden)return;card.id=id;const p=places[id];const n=Object.keys(pinEls).indexOf(id)+1;
 $("w-card-img").src=G.thumb(id,"path");$("w-card-n").textContent=n;$("w-card-kind").textContent=isMist(id)?"Still under mist":visited.has(id)?"Visited":"A place to begin";
 $("w-card-title").textContent=p[1];$("w-card-copy").textContent=p[3];$("w-card-offer").innerHTML=(offerings[id]||[]).map(o=>"<li>"+o+"</li>").join("");
 $("w-card-go").textContent="Travel to "+p[1];$("w-card-go").onclick=()=>travel(id,pinEls[id]);
 const sp=world&&world.project(id);card.el.classList.toggle("left",!!sp&&sp.x>innerWidth*.55);card.el.hidden=false;card.el.style.animation="none";card.el.offsetWidth;card.el.style.animation="";
 for(const k in pinEls)pinEls[k].classList.toggle("on",k===id);document.querySelectorAll(".w-chip").forEach(c=>c.classList.toggle("on",c.dataset.place===id));
 world?.hover(id);G.sound.ui("hover");
}
$("w-card-x").onclick=()=>{card.el.hidden=true;card.id=null;world?.hover(null);for(const k in pinEls)pinEls[k].classList.remove("on")};

/* ------------------------------------------------------------ map controls */
function setZoomUI(z){$("overview").setAttribute("aria-pressed",String(!z));$("zoom").setAttribute("aria-pressed",String(z))}
$("overview").onclick=()=>{world?.overview();setZoomUI(false)};
$("zoom").onclick=()=>{world?.closer(1100,here!=="door"?here:"self");setZoomUI(true)};
$("find-me").onclick=()=>world?.closer(900,here!=="door"?here:"self");

/* ---------------------------------------------------------- full-screen scene */
const loc=$("location"),layers=[$("w-layer-a"),$("w-layer-b")];let front=0,active=null,stage="map",activeObject=null,walking=false;
function cover(img,nw,nh,focus){
 const W=innerWidth,H=innerHeight,s=Math.max(W/nw,H/nh),w=nw*s,h=nh*s;
 const fx=focus?focus[0]/100:.5,fy=focus?focus[1]/100:.5;
 const left=Math.min(0,Math.max(W-w,W/2-w*fx)),top=Math.min(0,Math.max(H-h,H/2-h*fy));
 const box={left,top,w,h};if(img){img.style.cssText+=";width:"+w+"px;height:"+h+"px;left:"+left+"px;top:"+top+"px"}return box}
function load(src){return new Promise(r=>{const i=new Image();i.onload=()=>r(i);i.onerror=()=>r(i);i.src=src})}
async function show(src,cls,focus,opts={}){
 const i=await load(src);const next=layers[front^1],cur=layers[front];const img=next.querySelector("img");
 img.src=src;img.alt=opts.alt||"";next.className="w-layer";const box=cover(img,i.naturalWidth||1440,i.naturalHeight||810,focus);
 next._nat=[i.naturalWidth,i.naturalHeight,focus];next.offsetWidth;next.classList.add("on",cls||"kb");cur.classList.remove("on");setTimeout(()=>{if(!cur.classList.contains("on"))cur.className="w-layer"},1100);front^=1;return box}
function layoutSpots(box){const s=$("room-hotspots");s.style.left=box.left+"px";s.style.top=box.top+"px";s.style.width=box.w+"px";s.style.height=box.h+"px"}
addEventListener("resize",()=>{const L=layers[front];if(L._nat){const b=cover(L.querySelector("img"),...L._nat);if(stage==="room")layoutSpots(b)}});
function focusFor(id,inside){const o=objects[id];if(!inside||!o)return approachSpot[id];const xs=o.map(x=>x[4]),ys=o.map(x=>x[5]);return[(Math.min(...xs)+Math.max(...xs))/2,(Math.min(...ys)+Math.max(...ys))/2]}

/* scene drag (when the painting is wider than the screen) */
(()=>{let d=null;const sc=$("scene");sc.addEventListener("pointerdown",e=>{if(e.target.closest("button"))return;const L=layers[front];const img=L.querySelector("img");d={x:e.clientX,l:parseFloat(img.style.left)||0,w:parseFloat(img.style.width)||innerWidth}});
 addEventListener("pointermove",e=>{if(!d)return;const L=layers[front],img=L.querySelector("img");const nl=Math.min(0,Math.max(innerWidth-d.w,d.l+e.clientX-d.x));img.style.left=nl+"px";if(stage==="room")$("room-hotspots").style.left=nl+"px"});addEventListener("pointerup",()=>d=null)})();

function act(destination,label,control){
 if(!active)return;const from="?from="+encodeURIComponent(active[0]);
 const go=h=>{G.go?G.go(h):location.href=h};
 if(destination==="observatory:notes")return go("observatory.html#observation-notes");
 if(destination==="observatory")return go("observatory.html");
 if(destination.startsWith("labyrinth"))return go("labyrinth.html"+(destination.includes(":")?"#symbol-table":""));
 if(destination==="reading")return go("explore.html"+from+"#reading");
 if(destination==="self")return go("intentions.html");
 if(destination==="crypt-chamber")return go("crypt-chamber.html");
 if(destination==="booking")return go("services.html"+from);
 const [section,option]=destination.split(":");
 document.querySelectorAll(".room-object-active").forEach(n=>n.classList.remove("room-object-active"));
 activeObject=control;document.querySelectorAll("[data-room-object]").forEach(n=>{if(n.dataset.roomObject===control.dataset.roomObject)n.classList.add("room-object-active")});
 const q=new URLSearchParams();q.set("room",section);q.set("from",active[0]);if(option)q.set("view",option);
 const href=section==="grove"?"index.html#grove":"explore.html?"+q+"#"+section;q.set("embed","1");
 const frameHref=section==="grove"?"index.html?embed=1#grove":"explore.html?"+q+"#"+section;
 $("activity").hidden=false;$("activity-title").textContent=label;$("activity-frame").title=label;$("activity-frame").src=frameHref;$("practice-link").hidden=false;$("practice-link").href=href;
 $("activity-title").focus({preventScroll:true});G.sound.ui("open");
}
function dismissActivity(restore){const prior=activeObject;activeObject=null;$("activity").hidden=true;$("activity-frame").removeAttribute("src");$("practice-link").hidden=true;document.querySelectorAll(".room-object-active").forEach(n=>n.classList.remove("room-object-active"));if(restore&&prior?.isConnected)prior.focus({preventScroll:true})}
$("activity-close").onclick=()=>dismissActivity(true);
$("activity").addEventListener("keydown",e=>{if(e.key==="Escape")dismissActivity(true)});

function drawObjects(id){
 const spots=$("room-hotspots"),key=$("room-key");spots.replaceChildren();key.replaceChildren();
 objects[id].forEach(([noun,label,href,symbol,x,y],i)=>{
  const spot=document.createElement("button");spot.type="button";spot.className="w-spot";spot.dataset.roomObject=noun;spot.style.setProperty("--x",x);spot.style.setProperty("--y",y);spot.style.setProperty("--dl",(.5+i*.25)+"s");spot.setAttribute("aria-label",noun+": "+label);spot.innerHTML='<i aria-hidden="true" style="font-style:normal">'+symbol+"</i><span>"+noun+"</span>";spot.onclick=()=>act(href,label,spot);
  const c=document.createElement("button");c.type="button";c.className="w-obj";c.dataset.roomObject=noun;c.innerHTML='<i aria-hidden="true">'+symbol+"</i><span><b>"+noun+"</b><small>"+label+"</small></span>";c.onclick=()=>act(href,label,c);
  c.addEventListener("pointerenter",()=>spot.classList.add("room-object-active"));c.addEventListener("pointerleave",()=>{if(activeObject!==c)spot.classList.remove("room-object-active")});
  spots.append(spot);key.append(c);
 });
}

async function enterPlace(id,{walk=false}={}){
 const p=places[id];active=p;stage="arrive";
 loc.hidden=false;loc.className="w-loc arrive";$("map").hidden=true;
 $("location-stage").textContent="Entrance";$("location-title").textContent=p[1];$("location-copy").textContent=p[3];$("location-note").textContent=p[4];$("location-note").hidden=false;
 $("scene-main").textContent=p[5];$("entrance-actions").hidden=false;$("w-objects").hidden=true;$("room-hotspots").hidden=true;
 $("return-map").hidden=false;
 const quick=$("location-quick");quick.hidden=!["water","library"].includes(id);if(id==="water"){quick.href="services.html?from=water";quick.textContent="Sessions & booking"}else if(id==="library"){quick.href="explore.html?from=library#library";quick.textContent="Free resources"}
 dismissActivity();G.sound.scene(scenes[id]);G.lumina.set([lumina[id][0],lumina[id][1],["map.html","grove:aerial","Back to the whole map","See every place at once."]]);
 if(walk&&!reduce.matches&&id!=="atlas"){await show("art/"+id+"-aerial.webp","aerial");await new Promise(r=>setTimeout(r,850))}
 await show("art/"+id+"-path.webp","rise",approachSpot[id],{alt:p[1]+" viewed from the approaching path"});
 world?.pause(true);
 $("location-title").focus({preventScroll:true});
}
async function enterRoom(id,{animate=true}={}){
 const p=places[id];active=p;
 if(animate&&stage==="arrive"&&!reduce.matches){const L=layers[front],img=L.querySelector("img"),[ax,ay]=approachSpot[id];img.style.setProperty("--ox",ax+"%");img.style.setProperty("--oy",ay+"%");L.classList.remove("kb","rise");L.classList.add("zoom");
  const f=$("w-flash"),b=img.getBoundingClientRect();f.style.setProperty("--fx",(b.left+b.width*ax/100)+"px");f.style.setProperty("--fy",(b.top+b.height*ay/100)+"px");f.classList.remove("go");f.offsetWidth;f.classList.add("go");G.sound.ui("whoosh");
  await new Promise(r=>setTimeout(r,720))}
 stage="room";loc.hidden=false;loc.className="w-loc room";$("map").hidden=true;
 $("location-stage").textContent="Inside";$("location-title").textContent=p[1];$("location-copy").textContent="Look for a soft glow, or choose from the list.";$("location-note").hidden=true;
 $("entrance-actions").hidden=true;$("w-objects").hidden=false;$("return-map").hidden=false;
 remember(id);if(doorstep[id]){here=id;try{sessionStorage.setItem("garden-map-here",id)}catch{}}
 drawObjects(id);G.sound.scene(scenes[id]);G.sound.ui("arrive");G.lumina.set([lumina[id][0],lumina[id][1],["map.html","grove:aerial","Back to the whole map","See every place at once."]]);
 const asset=id==="crypt"?"crypt-statue":id+"-room";
 const box=await show("art/"+asset+".webp","rise",focusFor(id,true),{alt:id==="crypt"?"A hooded stone statue above a carved bench, with a wooden chest and a lantern beside the stairs.":p[1]+" illustrated space with interactive objects"});
 layoutSpots(box);$("room-hotspots").hidden=false;world?.pause(true);$("location-title").focus({preventScroll:true});
}
$("scene-main").onclick=()=>{if(active)location.hash="room-"+active[0]};

async function showMap(from){
 active=null;stage="map";dismissActivity();
 const wasLoc=!loc.hidden;$("map").hidden=false;G.sound.scene("map");G.lumina.set(mapSay);
 world?.pause(false);
 if(wasLoc){loc.style.transition="opacity .7s";loc.style.opacity="0";if(from&&world){worldBox.classList.add("flying");world.fromPlace(from).then(()=>worldBox.classList.remove("flying"))}setTimeout(()=>{loc.hidden=true;loc.style.opacity="";loc.style.transition=""},700)}else loc.hidden=true;
 syncMist();$("map-heading").focus({preventScroll:true});
}
async function travel(id){
 if(walking)return;walking=true;card.el.hidden=true;world?.hover(null);G.sound.ui("whoosh");
 if(world&&!reduce.matches){worldBox.classList.add("flying");const fly=world.flyTo(id,1500);await new Promise(r=>setTimeout(r,950));walkFrom=id;location.hash="arrive-"+id;await fly;worldBox.classList.remove("flying")}
 else{walkFrom=id;location.hash="arrive-"+id}
 walking=false;
}
let walkFrom=null,lastPlace=null;
function route(){
 const m=location.hash.slice(1).match(/^(arrive|room)-(.+)$/),p=m&&places[m[2]];
 if(!p){const from=lastPlace;lastPlace=null;showMap(from);return}
 const id=p[0],walk=walkFrom===id;walkFrom=null;lastPlace=id;
 if(m[1]==="arrive")enterPlace(id,{walk});else enterRoom(id,{animate:stage==="arrive"&&active&&active[0]===id});
}
$("return-map").onclick=()=>{location.hash="map"};
$("return-entry").onclick=()=>{
 if(!$("activity").hidden){dismissActivity(true);return}
 if(stage==="room"&&active){location.hash="arrive-"+active[0];return}
 if(params.get("from")==="quest"){location.href="quests.html";return}
 location.hash="map";
};
document.addEventListener("keydown",e=>{if(e.key==="Escape"&&!card.el.hidden&&stage==="map")$("w-card-x").click()});

/* ------------------------------------------------------------------- boot */
async function boot(){
 buildPins();
 let gl=null;
 try{const c=document.createElement("canvas");gl=c.getContext("webgl2")||c.getContext("webgl")}catch{}
 if(gl&&!params.has("flat")){
  try{const mod=window.GardenWorld||await import(new URL("ui/world3d.js",document.baseURI).href);
   let texture;
   if(location.protocol==="file:"){await new Promise((ok,no)=>{const s=document.createElement("script");s.src="ui/world-tex.js";s.onload=ok;s.onerror=no;document.head.append(s)});texture=window.GARDEN_WORLD_TEX}
   world=await mod.createWorld({texture,canvas:$("w-gl"),container:worldBox,places:gardenPlaces.filter(p=>p[0]!=="atlas").map(p=>({id:p[0],x:p[8],y:p[9]}))});
   worldBox.classList.add("gl");
  }catch(err){console.warn("3D map unavailable, using the painted map",err);world=null}
 }
 if(!world)world=flatWorld();
 world.onframe=positionPins;world.onzoom=setZoomUI;syncMist();
 const hash=location.hash.slice(1);
 if(!/^(arrive|room)-/.test(hash)&&!reduce.matches){document.body.classList.add("w-intro-play");worldBox.classList.add("flying");await world.intro(params.get("from")==="door"?3400:2400);worldBox.classList.remove("flying");document.body.classList.remove("w-intro-play");if(!store("garden-map-tip")){G.lumina.tease?.("Hover a light to preview it. Drag to look around.");store("garden-map-tip",1)}}
 route();
}
function store(k,v){try{if(v===undefined)return sessionStorage.getItem(k);sessionStorage.setItem(k,v)}catch{}}
addEventListener("hashchange",route);
boot();
})();
