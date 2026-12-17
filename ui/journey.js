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
 labyrinth:[["Lantern path","Take the single-path Moonstone Walk","moonstone-walk","◉",50,41],["Hedge arch","Explore the branching hedge maze","labyrinth","❧",35,49],["Stone tokens","Play Color & Shape","labyrinth:symbols","◇",86,66],["Lantern alcove","Try the marble board and Hall of Light","labyrinth-trials","✦",69,54]],
 sun:[["Terrace seat","Meet the self you show the world","sun","☀",24,66],["Open terrace","Try a small practice in showing up","sun:show-up","◌",63,68]],
 grove:[["Stone bench","Take a moment of rest","grove","❧",29,53],["Hanging lantern","Follow the breathing light","meditation:breathing","✦",76,31],["Moon Aster","Keep a rest flower","flowers:rest","❀",58,75]],
 self:[["Fairy door","Step inside the fairy house","fairy-house","◇",49,70],["Garden steps","Walk through the Intention Garden","intention-walk","❧",80,59],["Planting bed","Plant or tend an intention","intention-plot","✿",73,76]],
 moon:[["Moonlit bench","Open a dream journal prompt","moon","✎",74,57],["Moonflowers","Keep a dream flower","flowers:dream","❀",52,26],["Lantern by the bench","Follow the light to the Campfire","campfire","☽",80,33]],
 library:[["Bookshelves","Browse the free practices","library","▤",24,49],["Open folio","Learn how to choose a practice","library:folio","✎",52,56]],
 water:[["Shrine","Explore Reiki and Dani's sessions","booking","≋",48,34],["Still water","Notice a small sign of growth","water:growth","◈",48,62],["Faint glint in the rocks","Look behind the spring","heart-cave","✧",12,54]],
 oracle:[["Tarot cards","Choose a reading pile","reading","◇",50,61],["Reading journal","Try a reflection on your reading","oracle:reading-note","✦",74,55]],
 crypt:[["Hooded goddess statue","Touch the carved flower to open the hidden passage","crypt-chamber","✧",70,29],["Lantern at the steps","Find support or take a pause","crypt:pause","❧",14,23]],
 atlas:[["Scribbled field notes","Open Daily Tending journal prompts","daily","✎",29,74],["Pressed flower","Open the Herbarium","flowers:saved","❀",64,55],["Emerald ribbon","Open the Personal Atlas","atlas","▤",53,39]]
};
const worlds={self:"index",oracle:"oracle",grove:"grove",pool:"pool",moon:"moon",intuition:"observatory",water:"water",sun:"sun",library:"library",atlas:"atlas",crypt:"crypt",labyrinth:"labyrinth"}; // places that can be visited in 3D: world/<page>.html
const approachSpot={pool:[51,55],intuition:[58,48],sun:[51,51],grove:[57,56],self:[52,62],moon:[57,52],library:[56,51],water:[47,48],oracle:[54,55],crypt:[65,49],labyrinth:[50,54],atlas:[52,58]};
// the painted entrance in each path picture: centre and size, as % of the picture
const portals={self:{t:"door",x:50.94,y:57.45,w:3.4,h:8.1},intuition:{t:"arch",x:59,y:33,w:9,h:20},sun:{t:"arch",x:52,y:34,w:16,h:22},grove:{t:"glow",x:55,y:46,w:14,h:10},
 moon:{t:"ring",x:60,y:39,w:20,h:46},library:{t:"arch",x:58,y:41,w:11,h:26},water:{t:"water",x:44,y:24,w:12,h:16},oracle:{t:"glow",x:57,y:45,w:16,h:12},
 crypt:{t:"arch",x:70,y:42,w:12,h:22},labyrinth:{t:"arch",x:51,y:42,w:22,h:40},atlas:{t:"arch",x:50,y:47,w:16,h:34},pool:{t:"water",x:50,y:34,w:30,h:10}};
const doorstep=window.gardenMap?.doorsteps||{door:[55,93],pool:[24,30],intuition:[52,24],sun:[77,27],grove:[15,49],self:[44,55],moon:[81,49],library:[19,79],water:[61,86],oracle:[82,79],crypt:[42,80],labyrinth:[62,54]};
const offerings={pool:["Reflection prompts","Saved memories","Herbarium"],intuition:["Birth chart","Zodiac wheel","Observation Notes"],labyrinth:["Moonstone Walk","Branching hedge maze","Color & Shape","Wayside Trials"],sun:["Sun Terrace reflection","Showing up in small ways"],grove:["Unpaced rest","Guided breathing","Keepsake flower"],self:["Fairy House","Inner-child play","Intention Plot"],moon:["Dream journal","Keepsake flower"],library:["Free meditations","Movement","How to choose a practice"],water:["Signs of growth","Personal readings","Reiki"],oracle:["Pick a reading pile","One-card pull","Tarot reflection"],crypt:["Shadow-work prompts","Quiet pause"],atlas:["Daily Tending","Herbarium","Personal Atlas"]};
const roomPurpose={pool:"Look back on a moment worth remembering, or revisit a flower you kept.",intuition:"See what the sky looked like when you were born, and explore astrology as a symbolic lens.",labyrinth:"Wander the maze, collect what catches your eye, and play with first hunches.",sun:"Think about how you show up in the world and try one small way to be more yourself.",grove:"Sit and rest. There is nothing you need to finish.",self:"Make room for your younger self, or plant something you want to grow.",moon:"Bring a dream to the bench, or follow the lantern to the Campfire.",library:"Find a free practice that fits the time and energy you have today.",water:"Notice how far you’ve come or see what Dani offers.",oracle:"Pick a pile to hear Dani’s voice, or pull one card as a reflection.",crypt:"Explore the Hidden Library at your own pace. You can skip any book.",atlas:"Find the practices, flowers, and moments you choose to keep."};
const scenes={pool:"water",intuition:"stars",sun:"day",grove:"forest",self:"forest",moon:"night",library:"library",water:"water",oracle:"night",crypt:"cave",labyrinth:"night",atlas:"library"};
const lumina={
 pool:["Still water shows what's already in you. Sit a moment, then write what rises.",["explore.html#pool","pool:room","Keep a reflection","Write it while it's fresh."]],
 intuition:["The telescope points both ways: up at the sky, and inward.",["observatory.html","intuition:room","Open the Star Observatory","Your birth sky, in 3D."]],
 sun:["On the terrace, notice the self you bring into the light. Is it the one you'd choose?",["explore.html#sun","sun:room","A Sun Terrace prompt","How do you show up?"]],
 grove:["No task here. The bench is the whole destination.",["index.html#grove","grove:room","Take a quiet moment","Nothing to finish."]],
 self:["There is a little room for your younger self behind the fairy door. You can also plant an intention up the steps.",["fairy-house.html","self:room","Step through the fairy door","A little room for play and comfort."]],
 moon:["Dreams leave images, not instructions. Write one down before it fades.",["explore.html#moon","moon:room","Open a dream prompt","Catch an image."]],
 library:["Everything on these shelves is free. Take a practice, leave the rest.",["explore.html#library","library:room","Browse free practices","Meditation, movement, prompts."]],
 water:["Rest by the shrine, or open Dani's offerings when you feel ready.",["services.html?from=water","water:room","Sessions with Dani","Readings and Reiki."]],
 oracle:["Three piles, one choice. Trust whichever your eye returns to.",["explore.html#reading","oracle:room","Choose a card pile","See what it stirs."]],
 crypt:["Shadows are only the parts we haven't met yet. Go gently.",["crypt-chamber.html","crypt:room","The Hidden Library","Ten books by theme, with optional prompts."]],
 labyrinth:["In the maze, the first turn you want is the one worth noticing.",["labyrinth.html","labyrinth:room","Enter the Labyrinth","Hunches, lantern walk, color and shape."]],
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
 // The Campfire is an evening stop. Keep the map's numbered places and their mist unchanged.
 const fire=document.createElement("li"),night=document.createElement("a");
 night.className="w-chip";night.href="campfire.html";night.style.backgroundImage="url('art/campfire-small.webp')";
 night.innerHTML='<small aria-hidden="true">☾</small><span>The Campfire</span>';
 fire.append(night);
 const dock=$("destinations"),moon=dock.querySelector('[data-place="moon"]')?.closest("li");
 if(moon)moon.after(fire);else dock.append(fire);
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
 world?.hover(id);G.sound.ui("hover");prefetch(id);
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
const cache=new Map();
function load(src){if(cache.has(src))return cache.get(src);const pr=new Promise(r=>{const i=new Image();i.decoding="async";i.onload=()=>{(i.decode?i.decode().catch(()=>{}):Promise.resolve()).then(()=>r(i))};i.onerror=()=>r(i);i.src=src});cache.set(src,pr);return pr}
const wait=ms=>new Promise(r=>setTimeout(r,ms));
const smallOf=src=>src.replace(/\.webp$/,"-small.webp");
// warm the pictures for a place before they're needed
function pathArt(id){return id==="oracle"?"oracle-refined-path":id+"-path"}
function roomArt(id){return id==="crypt"?"crypt-goddess":id==="oracle"?"oracle-refined-room":id+"-room"}
function prefetch(id){if(!places[id])return;load("art/"+pathArt(id)+".webp");if(id!=="atlas")load("art/"+id+"-aerial.webp");load("art/"+roomArt(id)+".webp")}
async function show(src,cls,focus,opts={}){
 let i=await Promise.race([load(src),wait(opts.patience??220).then(()=>null)]),used=src;
 if(!i||!i.naturalWidth){i=await load(smallOf(src));used=smallOf(src)}
 const next=layers[front^1],cur=layers[front];const img=next.querySelector("img");
 img.src=used;img.alt=opts.alt||"";next.className="w-layer";["--ox","--oy","--near"].forEach(k=>next.style.removeProperty(k));
 const box=cover(img,i.naturalWidth||1440,i.naturalHeight||810,focus);
 next._nat=[i.naturalWidth||1440,i.naturalHeight||810,focus];placePortal(next,opts.portal,box,used);
 if(used!==src)load(src).then(f=>{if(f.naturalWidth&&img.getAttribute("src")===used){img.src=src;next.querySelector(".p-leaf")?.style.setProperty("background-image","url('"+src+"')")}});
 next.offsetWidth;next.classList.add("on",cls||"kb");cur.classList.remove("on");setTimeout(()=>{if(!cur.classList.contains("on")){cur.className="w-layer";cur.querySelector(".w-pbox")?.remove()}},1100);front^=1;return box}

/* painted portals: the entrance in the picture is the way in */
function placePortal(layer,id,box,src){
 layer.querySelector(".w-pbox")?.remove();const P=id&&portals[id];if(!P)return;
 const pb=document.createElement("div");pb.className="w-pbox";pb.style.cssText="left:"+box.left+"px;top:"+box.top+"px;width:"+box.w+"px;height:"+box.h+"px";
 const b=document.createElement("button");b.type="button";b.className="w-portal "+P.t;b.style.cssText="--x:"+P.x+";--y:"+P.y+";--w:"+P.w+";--h:"+P.h;b.setAttribute("aria-label",places[id][5]);
 let inner='<span class="p-light"></span>';
 if(P.t==="door"){const x0=P.x-P.w/2,y0=P.y-P.h/2;inner='<span class="p-glow"></span><span class="p-leaf" style="background-image:url(\''+src+'\');background-size:'+(10000/P.w).toFixed(2)+'% '+(10000/P.h).toFixed(2)+'%;background-position:'+(x0/(100-P.w)*100).toFixed(3)+'% '+(y0/(100-P.h)*100).toFixed(3)+'%"></span>'}
 if(P.t==="water")inner+='<span class="p-rip"></span><span class="p-rip"></span><span class="p-rip"></span>';
 for(let k=0;k<12;k++){const a=Math.random()*Math.PI*2,r=60+Math.random()*90;inner+='<i class="p-spark" style="--dx:'+(Math.cos(a)*r).toFixed(0)+'px;--dy:'+(Math.sin(a)*r-30).toFixed(0)+'px;--sd:'+(Math.random()*.5).toFixed(2)+'s"></i>'}
 b.innerHTML=inner+'<span class="p-label">'+places[id][5]+'</span>';
 b.addEventListener("pointerenter",()=>G.sound.ui("hover"));
 b.onclick=e=>{e.stopPropagation();openPortal(id)};
 pb.append(b);layer.append(pb);
}
let portalBusy=false,skipZoom=false;
async function openPortal(id){
 if(portalBusy)return; if(stage!=="arrive"||!active||active[0]!==id){location.hash="room-"+id;return}
 const L=layers[front],P=portals[id],btn=L.querySelector(".w-portal");
 const proceed=()=>{if(id!=="self"){location.hash="room-"+id;return;} remember(id);try{sessionStorage.setItem("garden-map-here",id)}catch{}; G.go?G.go("fairy-house.html?from=entrance"):location.assign("fairy-house.html?from=entrance");};
 prefetch(id);
 if(reduce.matches||!P||!btn){proceed();return}
 portalBusy=true;loc.classList.add("portal");
 const near=Math.min(4.6,Math.max(1.5,38/Math.max(P.h,P.w*.6)));
 L.style.setProperty("--ox",P.x+"%");L.style.setProperty("--oy",P.y+"%");L.style.setProperty("--near",near);
 L.classList.remove("kb","rise");btn.classList.add("opening");L.offsetWidth;L.classList.add("near");
 G.sound.ui(P.t==="door"?"door":P.t==="water"?"ripple":"open");
 await wait(P.t==="door"?820:560);
 btn.classList.add("open");
 await wait(P.t==="door"?950:650);
 const r=btn.getBoundingClientRect(),f=$("w-flash");f.style.setProperty("--fx",(r.left+r.width/2)+"px");f.style.setProperty("--fy",(r.top+r.height/2)+"px");f.classList.remove("go");f.offsetWidth;f.classList.add("go");
 L.classList.add("through");G.sound.ui("whoosh");
 await wait(560);
 skipZoom=true;portalBusy=false;proceed();
}
function layoutSpots(box){const s=$("room-hotspots");s.style.left=box.left+"px";s.style.top=box.top+"px";s.style.width=box.w+"px";s.style.height=box.h+"px"}
addEventListener("resize",()=>{const L=layers[front];if(L._nat){const b=cover(L.querySelector("img"),...L._nat);if(stage==="room")layoutSpots(b);const pb=L.querySelector(".w-pbox");if(pb)pb.style.cssText="left:"+b.left+"px;top:"+b.top+"px;width:"+b.w+"px;height:"+b.h+"px"}});
function focusFor(id,inside){const o=objects[id];if(!inside||!o)return approachSpot[id];const xs=o.map(x=>x[4]),ys=o.map(x=>x[5]);return[(Math.min(...xs)+Math.max(...xs))/2,(Math.min(...ys)+Math.max(...ys))/2]}

/* scene drag (when the painting is wider than the screen) */
(()=>{let d=null;const sc=$("scene");sc.addEventListener("pointerdown",e=>{if(e.target.closest("button")||portalBusy)return;const L=layers[front];const img=L.querySelector("img");d={x:e.clientX,l:parseFloat(img.style.left)||0,w:parseFloat(img.style.width)||innerWidth}});
 addEventListener("pointermove",e=>{if(!d)return;const L=layers[front],img=L.querySelector("img");const nl=Math.min(0,Math.max(innerWidth-d.w,d.l+e.clientX-d.x));img.style.left=nl+"px";const pb=L.querySelector(".w-pbox");if(pb)pb.style.left=nl+"px";if(stage==="room")$("room-hotspots").style.left=nl+"px"});addEventListener("pointerup",()=>d=null)})();

function act(destination,label,control){
 if(!active)return;const from="?from="+encodeURIComponent(active[0]);
 const go=h=>{G.go?G.go(h):location.href=h};
 if(destination==="campfire")return go("campfire.html"+from);
 if(destination==="observatory:notes")return go("observatory.html#observation-notes");
 if(destination==="observatory")return go("observatory.html");
 if(destination==="moonstone-walk")return go("moonstone-walk.html");
 if(destination==="labyrinth-trials")return go("labyrinth-trials.html");
 if(destination.startsWith("labyrinth"))return go("labyrinth.html"+(destination.includes(":")?"#symbol-table":""));
 if(destination==="reading")return go("explore.html"+from+"#reading");
 if(destination==="fairy-house")return go("fairy-house.html");
 if(destination==="intention-plot")return go("intentions.html");
 if(destination==="intention-walk")return go("intention-walk.html");
 if(destination==="crypt-chamber")return go("crypt-chamber.html");
 if(destination==="booking")return go("services.html"+from);
 if(destination==="heart-cave")return go("heart-cave.html");
 const roomPractice=/^(sun:show-up|library:folio|water:growth|oracle:reading-note|crypt:pause)$/.test(destination);
 const [section,option]=destination.split(":");
 document.querySelectorAll(".room-object-active").forEach(n=>n.classList.remove("room-object-active"));
 activeObject=control;document.querySelectorAll("[data-room-object]").forEach(n=>{if(n.dataset.roomObject===control.dataset.roomObject)n.classList.add("room-object-active")});
 const q=new URLSearchParams();q.set("room",section);q.set("from",active[0]);if(option)q.set("view",option);
 const href=roomPractice?"room-practice.html?practice="+encodeURIComponent(option):section==="grove"?"index.html#grove":"explore.html?"+q+"#"+section;q.set("embed","1");
 const frameHref=roomPractice?href+"&embed=1":section==="grove"?"index.html?embed=1#grove":"explore.html?"+q+"#"+section;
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

function setRoomLinks(id){
 const quick=$("location-quick");quick.hidden=!["water","library","self"].includes(id);if(id==="water"){quick.href="services.html?from=water";quick.textContent="Sessions & booking"}else if(id==="library"){quick.href="explore.html?from=library#library";quick.textContent="Free resources"}else if(id==="self"){quick.href="intention-walk.html";quick.textContent="Walk the Intention Garden"}
 const in3d=$("location-3d");in3d.hidden=!worlds[id];if(worlds[id]){in3d.href="world/"+worlds[id]+".html";in3d.textContent=id==="self"?"Walk it in 3D ✦":"Sit here in 3D ✦"}
}
async function enterPlace(id,{walk=false}={}){
 const p=places[id];active=p;stage="arrive";
 loc.hidden=false;loc.className="w-loc arrive";$("map").hidden=true;prefetch(id);
 $("location-stage").textContent="Entrance";$("location-title").textContent=p[1];$("location-copy").textContent=p[3];$("location-note").textContent=p[4];$("location-note").hidden=false;
 $("scene-main").textContent=p[5];$("entrance-actions").hidden=false;$("w-objects").hidden=true;$("room-hotspots").hidden=true;
 $("return-map").hidden=false;
 setRoomLinks(id);
 dismissActivity();G.sound.scene(scenes[id]);G.lumina.set([lumina[id][0],lumina[id][1],["map.html","grove:aerial","Back to the whole map","See every place at once."]]);
 if(walk&&!reduce.matches&&id!=="atlas"){await show("art/"+id+"-aerial.webp","aerial",null,{patience:120});await wait(800)}
 if(active!==p)return;
 await show("art/"+pathArt(id)+".webp","rise",approachSpot[id],{alt:p[1]+" viewed from the approaching path",portal:id});
 world?.pause(true);
 $("location-title").focus({preventScroll:true});
}
async function enterRoom(id,{animate=true}={}){
 const p=places[id];active=p;dismissActivity();
 if(animate&&stage==="arrive"&&!reduce.matches&&!skipZoom){const L=layers[front],img=L.querySelector("img"),[ax,ay]=approachSpot[id];img.style.setProperty("--ox",ax+"%");img.style.setProperty("--oy",ay+"%");L.classList.remove("kb","rise");L.classList.add("zoom");
  const f=$("w-flash"),b=img.getBoundingClientRect();f.style.setProperty("--fx",(b.left+b.width*ax/100)+"px");f.style.setProperty("--fy",(b.top+b.height*ay/100)+"px");f.classList.remove("go");f.offsetWidth;f.classList.add("go");G.sound.ui("whoosh");
  await new Promise(r=>setTimeout(r,720))}
 skipZoom=false;loc.classList.remove("portal");
 stage="room";loc.hidden=false;loc.className="w-loc room";$("map").hidden=true;
 $("location-stage").textContent="Inside";$("location-title").textContent=p[1];$("location-copy").textContent=roomPurpose[id]||"Look for a soft glow, or choose from the list.";$("location-note").hidden=true;
 $("entrance-actions").hidden=true;$("w-objects").hidden=false;$("return-map").hidden=false;
 remember(id);if(doorstep[id]){here=id;try{sessionStorage.setItem("garden-map-here",id)}catch{}}
 setRoomLinks(id);drawObjects(id);G.sound.scene(scenes[id]);G.sound.ui("arrive");G.lumina.set([lumina[id][0],lumina[id][1],["map.html","grove:aerial","Back to the whole map","See every place at once."]]);
 const asset=roomArt(id);
 const box=await show("art/"+asset+".webp","rise",focusFor(id,true),{alt:id==="crypt"?"A hooded stone goddess holds a glowing amethyst flower beside a seam in the wall.":p[1]+" illustrated space with interactive objects"});
 layoutSpots(box);$("room-hotspots").hidden=false;world?.pause(true);$("location-title").focus({preventScroll:true});
}
$("scene-main").onclick=()=>{if(active)openPortal(active[0])};

async function showMap(from){
 active=null;stage="map";dismissActivity();
 const wasLoc=!loc.hidden;$("map").hidden=false;G.sound.scene("map");G.lumina.set(mapSay);
 world?.pause(false);
 if(wasLoc){loc.style.transition="opacity .7s";loc.style.opacity="0";if(from&&world){worldBox.classList.add("flying");world.fromPlace(from).then(()=>worldBox.classList.remove("flying"))}setTimeout(()=>{loc.hidden=true;loc.style.opacity="";loc.style.transition=""},700)}else loc.hidden=true;
 syncMist();$("map-heading").focus({preventScroll:true});
}
async function travel(id){
 if(walking)return;walking=true;card.el.hidden=true;world?.hover(null);G.sound.ui("whoosh");prefetch(id);
 if(world&&!reduce.matches){worldBox.classList.add("flying");const fly=world.flyTo(id,1500);await new Promise(r=>setTimeout(r,950));walkFrom=id;location.hash="arrive-"+id;await fly;worldBox.classList.remove("flying")}
 else{walkFrom=id;location.hash="arrive-"+id}
 walking=false;
}
let walkFrom=null,lastPlace=null;
function route(){
 const m=location.hash.slice(1).match(/^(arrive|room)-(.+)$/),p=m&&places[m[2]];
 if(!p){const from=lastPlace;lastPlace=null;return showMap(from)}
 const id=p[0],walk=walkFrom===id;walkFrom=null;lastPlace=id;
 return m[1]==="arrive"?enterPlace(id,{walk}):enterRoom(id,{animate:stage==="arrive"&&active&&active[0]===id});
}
$("return-map").onclick=()=>{location.hash="map"};
$("return-entry").onclick=()=>{
 if(!$("activity").hidden){dismissActivity(true);return}
 if(stage==="room"&&active){location.hash="arrive-"+active[0];return}
 if(params.get("from")==="quest"){location.href="quests.html";return}
 location.hash="map";
};
const mapHelp=$("map-help"),helpToggle=$("map-help-toggle"),helpCopy=$("map-help-copy");
if(mapHelp&&helpToggle&&helpCopy){
 const showHelp=open=>{helpCopy.hidden=!open;helpToggle.setAttribute("aria-expanded",String(open))};
 mapHelp.addEventListener("pointerenter",e=>{if(e.pointerType==="mouse")showHelp(true)});
 mapHelp.addEventListener("pointerleave",e=>{if(e.pointerType==="mouse")showHelp(false)});
 let input="";
 helpToggle.addEventListener("pointerdown",e=>{input=e.pointerType});
 helpToggle.addEventListener("click",e=>showHelp(e.detail>0&&input==="mouse"?true:helpCopy.hidden));
 helpToggle.addEventListener("blur",()=>{if(!mapHelp.matches(":hover"))showHelp(false)});
 document.addEventListener("pointerdown",e=>{if(!mapHelp.contains(e.target))showHelp(false)},{capture:true,passive:true});
 worldBox.addEventListener("wheel",()=>showHelp(false),{passive:true});
 addEventListener("hashchange",()=>showHelp(false));
 document.addEventListener("keydown",e=>{if(e.key==="Escape"&&!helpCopy.hidden)showHelp(false)});
}
document.addEventListener("keydown",e=>{if(e.key==="Escape"&&!card.el.hidden&&stage==="map")$("w-card-x").click()});

/* ------------------------------------------------------------------- boot */
async function boot(){
 const image=window.gardenMap?.image||"art/world.webp";
 if($("w-flat-img").getAttribute("src")!==image)$("w-flat-img").src=image;
 buildPins();
 const deep=/^(arrive|room)-/.test(location.hash.slice(1));
 // a link straight to a place shows the place first, then builds the 3D map quietly behind it
 if(deep){await route();await new Promise(r=>window.requestIdleCallback?requestIdleCallback(r,{timeout:1800}):setTimeout(r,900))}
 let gl=null;
 try{const c=document.createElement("canvas");gl=c.getContext("webgl2")||c.getContext("webgl")}catch{}
 if(gl&&!params.has("flat")){
  try{const liveCoast=location.protocol!=="file:"&&image!==window.gardenMap?.referenceImage;
   const mod=liveCoast?await import(new URL("ui/world3d.js",document.baseURI).href):(window.GardenWorld||await import(new URL("ui/world3d.js",document.baseURI).href));
   let texture=image;
   if(location.protocol==="file:"){await new Promise((ok,no)=>{const s=document.createElement("script");s.src="ui/world-tex.js";s.onload=ok;s.onerror=no;document.head.append(s)});texture=window.GARDEN_WORLD_TEX}
   world=await mod.createWorld({texture,referenceTexture:liveCoast?window.gardenMap?.referenceImage:null,referencePlaces:liveCoast?window.gardenMap?.referencePlaces:null,canvas:$("w-gl"),container:worldBox,places:gardenPlaces.filter(p=>p[0]!=="atlas").map(p=>({id:p[0],x:p[8],y:p[9]}))});
   worldBox.classList.add("gl");
  }catch(err){console.warn("3D map unavailable, using the painted map",err);world=null}
 }
 if(!world)world=flatWorld();
 const fore=$("w-fore");if(fore&&!reduce.matches)worldBox.addEventListener("pointermove",e=>{fore.style.setProperty("--lx",(e.clientX/innerWidth*2-1).toFixed(3));fore.style.setProperty("--ly",(e.clientY/innerHeight*2-1).toFixed(3))});
  world.onframe=positionPins;world.onzoom=setZoomUI;syncMist();
 if(deep){if(!loc.hidden)world.pause(true);return}
 if(!reduce.matches){document.body.classList.add("w-intro-play");worldBox.classList.add("flying");await world.intro(params.get("from")==="door"?3400:2400);worldBox.classList.remove("flying");document.body.classList.remove("w-intro-play");if(!store("garden-map-tip")){G.lumina.tease?.("Hover a light to preview it. Drag to look around.");store("garden-map-tip",1)}}
 route();
}
function store(k,v){try{if(v===undefined)return sessionStorage.getItem(k);sessionStorage.setItem(k,v)}catch{}}
addEventListener("hashchange",route);
boot();
})();
