/* The Living Map (v2) · journey controller
   Map (3D world, with a flat fallback) → place entrance → room → activity.
   Keeps the original hash routes: #map, #arrive-<place>, #room-<place>. */
(()=>{"use strict";
const $=id=>document.getElementById(id);
const G=window.Garden||{sound:{ui(){},scene(){}},lumina:{set(){}},setArt(){},thumb:(i,k)=>"ui/thumbs/"+i+"-"+(k||"path")+".webp"};
const reduce=matchMedia("(prefers-reduced-motion: reduce)");
const places=Object.fromEntries(gardenPlaces.map(p=>[p[0],p]));
const params=new URLSearchParams(location.search);
const trail=window.GardenTrail;

/* ------------------------------------------------------------ data (from v1) */
const objects={
 cove:[["Weekly table","Share gratitude or something learned","cove:circle","◌",43,55],["Passing stone","Choose a step and ask for support","cove:dream","◇",54,59],["Wide chair","Sit by the tide","cove:quiet","☾",16,59],["Creek path","Upstream to Healing Waters","upstream","≋",87,70]],
 pool:[["The water","Record a reflection","pool","≋",46,52],["Violets by the stone","Open saved flowers and memories","flowers:saved","❀",70,86],["Fox tracks","Meet the Fox Guide","fox-guide","✦",37,80]],
 intuition:[["Brass telescope","Make a birth chart or explore the zodiac","observatory","✦",59,29],["Observation Notes","Read or keep a note here","observatory:notes","✎",77,82]],
 labyrinth:[["Lantern path","Take the single-path Moonstone Walk","moonstone-walk","◉",50,41],["Hedge arch","Explore the branching hedge maze","labyrinth","❧",35,49],["Stone tokens","Play Color & Shape","labyrinth:symbols","◇",86,66],["Lantern alcove","Try the marble board and Hall of Light","labyrinth-trials","✦",69,54]],
 sun:[["Terrace seat","Meet the self you show the world","sun","☀",24,66],["Open terrace","Try a small practice in showing up","sun:show-up","◌",63,68]],
 grove:[["Stone bench","Take a moment of rest","grove","❧",29,53],["Hanging lantern","Follow the breathing light","meditation:breathing","✦",76,31],["Moon Aster","Keep a rest flower","flowers:rest","❀",58,75]],
 self:[["My garden plot","Plant or tend an intention","intention-plot","❀",73,76],["Daily Tending","Open your dawn or dusk journal","daily","☀",28,45],["Garden steps","Walk the Intention Garden","intention-walk","❧",80,51],["Fairy door","Step inside the fairy house","fairy-house","◇",49,70]],
 moon:[["Moonlit bench","Open a dream journal prompt","moon","✎",74,57],["Moonflowers","Keep a dream flower","flowers:dream","❀",52,26],["Lantern by the bench","Follow the light to the Campfire","campfire","☽",80,33]],
 library:[["Bookshelves","Browse the free practices","library","▤",24,49],["Open folio","Learn how to choose a practice","library:folio","✎",52,56]],
 water:[["Shrine","Explore Reiki and Dani's sessions","booking","≋",48,34],["Still water","Notice a small sign of growth","water:growth","◈",48,62],["Faint glint in the rocks","Look behind the spring","heart-cave","✧",12,54],["Creek mouth","Downstream to the Cove Community","downstream","≋",78,79]],
 oracle:[["Tarot cards","Choose a reading pile","reading","◇",50,61],["Reading journal","Try a reflection on your reading","oracle:reading-note","✦",74,55]],
 crypt:[["Hooded goddess statue","Touch the carved flower to open the hidden passage","crypt-chamber","✧",70,29],["Lantern at the steps","Find support or take a pause","crypt:pause","❧",14,23]],
 atlas:[["Scribbled field notes","Open Daily Tending journal prompts","daily","✎",29,74],["Pressed flower","Open the Herbarium","flowers:saved","❀",64,55],["Emerald ribbon","Open the Personal Atlas","atlas","▤",53,39]]
};
const worlds={cove:"cove",self:"index",oracle:"oracle",grove:"grove",pool:"pool",moon:"moon",intuition:"observatory",water:"water",sun:"sun",library:"library",atlas:"atlas",crypt:"crypt",labyrinth:"labyrinth"}; // places that can be visited in 3D: world/<page>.html
const approachSpot={cove:[49,54],pool:[51,55],intuition:[58,48],sun:[51,51],grove:[57,56],self:[52,62],moon:[57,52],library:[56,51],water:[47,48],oracle:[54,55],crypt:[65,49],labyrinth:[50,54],atlas:[52,58]};
// the painted entrance in each path picture: centre and size, as % of the picture
const portals={cove:{t:"glow",x:49,y:56,w:24,h:25},self:{t:"door",x:50.94,y:57.45,w:3.4,h:8.1},intuition:{t:"arch",x:59,y:33,w:9,h:20},sun:{t:"arch",x:52,y:34,w:16,h:22},grove:{t:"glow",x:55,y:46,w:14,h:10},
 moon:{t:"ring",x:60,y:39,w:20,h:46},library:{t:"arch",x:58,y:41,w:11,h:26},water:{t:"water",x:44,y:24,w:12,h:16},oracle:{t:"glow",x:57,y:45,w:16,h:12},
 crypt:{t:"arch",x:70,y:42,w:12,h:22},labyrinth:{t:"arch",x:51,y:42,w:22,h:40},atlas:{t:"arch",x:50,y:47,w:16,h:34},pool:{t:"water",x:50,y:34,w:30,h:10}};
const doorstep=window.gardenMap?.doorsteps||{atlas:[52,55],cove:[76,85],door:[55,93],pool:[24,30],intuition:[52,24],sun:[77,27],grove:[15,49],self:[44,55],moon:[81,49],library:[19,79],water:[61,86],oracle:[82,79],crypt:[42,80],labyrinth:[62,54]};
const offerings={cove:["Weekly circle","Dreams and support","Quiet seat"],pool:["Reflection prompts","Saved memories","Herbarium"],intuition:["Birth chart","Zodiac wheel","Observation Notes"],labyrinth:["Moonstone Walk","Branching hedge maze","Color & Shape","Wayside Trials"],sun:["Sun Terrace reflection","Showing up in small ways"],grove:["Unpaced rest","Guided breathing","Keepsake flower"],self:["Fairy House","Inner-child play","Intention Plot"],moon:["Dream journal","Keepsake flower"],library:["Free meditations","Movement","How to choose a practice"],water:["Signs of growth","Personal readings","Reiki"],oracle:["Pick a reading pile","One-card pull","Tarot reflection"],crypt:["Shadow-work prompts","Quiet pause"],atlas:["Daily Tending","Herbarium","Personal Atlas"]};
const roomPurpose={cove:"There’s a place at the table. You can sit by the water, too.",pool:"Look back on a moment worth remembering, or revisit a flower you kept.",intuition:"See what the sky looked like when you were born, and explore astrology as a symbolic lens.",labyrinth:"Wander the maze, collect what catches your eye, and play with first hunches.",sun:"Think about how you show up in the world and try one small way to be more yourself.",grove:"Sit and rest. There is nothing you need to finish.",self:"Make room for your younger self, or plant something you want to grow.",moon:"Bring a dream to the bench, or follow the lantern to the Campfire.",library:"Find a free practice that fits the time and energy you have today.",water:"Notice how far you’ve come or see what Dani offers.",oracle:"Pick a pile to hear Dani’s voice, or pull one card as a reflection.",crypt:"Explore the Hidden Library at your own pace. You can skip any book.",atlas:"Find the practices, flowers, and moments you choose to keep."};
const scenes={cove:"water",pool:"pool",intuition:"stars",sun:"day",grove:"forest",self:"forest",moon:"night",library:"library",water:"water",oracle:"night",crypt:"cave",labyrinth:"night",atlas:"library"};
const lumina={
 cove:["The creek meets the sea here. Would you like company or a little room?",["cove.html#circle","cove:room","The weekly table","Come to listen or share."]],
 pool:["Still water shows what's already in you. Sit a moment, then write what rises.",["explore.html#pool","pool:room","Keep a reflection","Write it while it's fresh."]],
 intuition:["The telescope points both ways: up at the sky, and inward.",["observatory.html","intuition:room","Open the Star Observatory","Your birth sky, in 3D."]],
 sun:["On the terrace, notice the self you bring into the light. Is it the one you'd choose?",["explore.html#sun","sun:room","A Sun Terrace prompt","How do you show up?"]],
 grove:["No task here. The bench is the whole destination.",["index.html#grove","grove:room","Take a quiet moment","Nothing to finish."]],
 self:["There is a little room for your younger self behind the fairy door. You can also plant an intention up the steps.",["intentions.html#plots","self:room","My garden plot","Plant or tend an intention."]],
 moon:["Dreams leave images, not instructions. Write one down before it fades.",["explore.html#moon","moon:room","Open a dream prompt","Catch an image."]],
 library:["Everything on these shelves is free. Take a practice, leave the rest.",["explore.html#library","library:room","Browse free practices","Meditation, movement, prompts."]],
 water:["Rest by the shrine, or open Dani's offerings when you feel ready.",["services.html?from=water","water:room","Sessions with Dani","Readings and Reiki."]],
 oracle:["Three piles, one choice. Trust whichever your eye returns to.",["explore.html#reading","oracle:room","Choose a card pile","See what it stirs."]],
 crypt:["Shadows are only the parts we haven't met yet. Go gently.",["crypt-chamber.html","crypt:room","The Hidden Library","Ten books by theme, with optional prompts."]],
 labyrinth:["In the maze, the first turn you want is the one worth noticing.",["labyrinth.html","labyrinth:room","Enter the Labyrinth","Hunches, lantern walk, color and shape."]],
 atlas:["Your manuscript waits on the desk. Every page is optional.",["atlas.html","atlas:room","Open the Personal Atlas","Everything you've kept."]]
};
const mapSay=["This is the whole Garden from above. Drag to look around, scroll to lean closer, and choose a light. Places under mist are waiting for your first visit.",["map.html#walk","self:path","Walk with Lumina","Follow the path to your garden plot."],["map.html#arrive-pool","pool","Sit at the Reflection Pool","Write or revisit a reflection."],["quests.html","grove:aerial","Take today's quest","Small, kind, optional."]];

/* --------------------------------------------------------------- visited */
const starter=new Set(["self","grove","pool","library"]),visitedKey="garden-visited-places-v1",visited=new Set();
try{const l=JSON.parse(localStorage.getItem(visitedKey)||"[]");if(Array.isArray(l))l.forEach(id=>{if(places[id])visited.add(id)})}catch{}
function remember(id){if(visited.has(id))return;visited.add(id);try{localStorage.setItem(visitedKey,JSON.stringify([...visited]))}catch{}}
let here="door";try{const h=sessionStorage.getItem("garden-map-here");if(doorstep[h])here=h}catch{}
if(params.get("from")==="door"&&!location.hash){here="door";try{sessionStorage.removeItem("garden-map-here")}catch{}}
const isMist=id=>!visited.has(id)&&!starter.has(id)&&id!=="atlas";

/* ---------------------------------------------------------- flat fallback */
function flatWorld(){
 const box=$("w-world"),img=$("w-flat-img");let s=1,ox=0,oy=0,base=1,busy=false,zoomed=false;
 const nat={w:2400,h:1600};
 function fit(){const w=box.clientWidth,h=box.clientHeight;base=Math.min(w/nat.w,h/nat.h);if(!busy){zoomed=false;s=base;ox=(w-nat.w*s)/2;oy=(h-nat.h*s)/2}apply()}
 function apply(){img.style.height=nat.h+"px";img.style.width=nat.w+"px";img.style.transform="translate3d("+ox+"px,"+oy+"px,0) scale("+s+")"}
 function anim(ts,tx,ty,ms){busy=true;const f={s,ox,oy},t0=performance.now();return new Promise(r=>{(function st(n){const k=Math.min(1,(n-t0)/ms),e=k<.5?4*k*k*k:1-Math.pow(-2*k+2,3)/2;s=f.s+(ts-f.s)*e;ox=f.ox+(tx-f.ox)*e;oy=f.oy+(ty-f.oy)*e;apply();api.onframe?.();if(k<1)requestAnimationFrame(st);else{busy=false;r()}})(performance.now())})}
 function to(px,py,k){const w=box.clientWidth,h=box.clientHeight,ss=base*k;return[ss,w/2-px/100*nat.w*ss,h/2-py/100*nat.h*ss]}
 let drag=null;
 box.addEventListener("pointerdown",e=>{if(world!==api||!zoomed||e.target.closest(".w-pin"))return;drag={x:e.clientX,y:e.clientY,ox,oy,moved:false}});
 addEventListener("pointermove",e=>{if(!drag)return;const dx=e.clientX-drag.x,dy=e.clientY-drag.y;if(Math.hypot(dx,dy)>4)drag.moved=true;const w=box.clientWidth,h=box.clientHeight;ox=Math.min(0,Math.max(w-nat.w*s,drag.ox+dx));oy=Math.min(0,Math.max(h-nat.h*s,drag.oy+dy));apply();api.onframe?.()});
 addEventListener("pointerup",()=>drag=null);addEventListener("pointercancel",()=>drag=null);const refit=()=>{fit();api.onframe?.();api.onzoom?.(zoomed)};
 if(window.ResizeObserver)new ResizeObserver(refit).observe(box);
 addEventListener("resize",refit);
 window.visualViewport?.addEventListener("resize",refit);
 const api={
  project(id){const p=places[id];return{x:ox+p[8]/100*nat.w*s,y:oy+p[9]/100*nat.h*s,on:true}},
  projectPct(x,y){return{x:ox+x/100*nat.w*s,y:oy+y/100*nat.h*s}},
  hover(){},setMist(){},
  overview(ms=380){zoomed=false;const w=box.clientWidth,h=box.clientHeight;return anim(base,(w-nat.w*base)/2,(h-nat.h*base)/2,ms)},
  closer(ms=450,id){zoomed=true;const p=places[id||"self"];return anim(...to(p[8],p[9],1.9),ms)},
  flyTo(id,ms=1200){const p=places[id];return anim(...to(p[8],p[9],4.2),ms)},
  fromPlace(id,ms=1200){const p=places[id];[s,ox,oy]=to(p[8],p[9],4.2);apply();return this.overview(ms)},
  intro(ms=1600){[s,ox,oy]=to(50,50,2.4);apply();return this.overview(ms)},
  pause(){},wasDrag(){return !!(drag&&drag.moved)},get zoomed(){return zoomed},onframe:null
 };
 fit();return api;
}

/* -------------------------------------------------------------- the world */
let world=null;const worldBox=$("w-world");
const pinEls={};
function buildPins(){
 trail.loop.forEach((id,i)=>{
  const p=places[id],name=p[1],n=i+1;
  const b=document.createElement("button"),c=document.createElement("button"),li=document.createElement("li");
  b.type=c.type="button";b.className="w-pin";c.className="w-chip";b.dataset.place=c.dataset.place=id;
  b.innerHTML='<span class="w-lamp">'+n+'</span><b data-compact="'+trail.short[id]+'">'+name+'</b>';
  c.style.backgroundImage="url('"+G.thumb(id,"path")+"')";
  c.innerHTML="<small>"+n+"</small><span>"+name+"<em>"+trail.invitation[id]+"</em></span>";
  b.setAttribute("aria-label",n+". Walk to "+name+". "+trail.invitation[id]);
  c.setAttribute("aria-label",n+". Enter "+name+". "+trail.invitation[id]);
  for(const el of [b,c]){
   function light(on){b.classList.toggle("on",on);c.classList.toggle("on",on);world?.hover(on?id:null)}
   el.addEventListener("pointerenter",e=>{if(e.pointerType!=="touch")light(true)});
   el.addEventListener("pointerleave",()=>light(false));
   el.addEventListener("focus",()=>light(true));
   el.addEventListener("blur",()=>light(false));
  }
  b.onclick=()=>travel(id);c.onclick=()=>location.hash="room-"+id;
  $("w-pins").append(b);pinEls[id]=b;li.append(c);$("destinations").append(li);
 });
 // The Campfire is an evening stop. Keep the map's numbered places and their mist unchanged.
 const fire=document.createElement("li"),night=document.createElement("a");
 night.className="w-chip";night.href="campfire.html";night.style.backgroundImage="url('art/campfire-small.webp')";
 night.innerHTML='<small aria-hidden="true">☾</small><span>The Campfire<em>Listen, talk or roast a marshmallow</em></span>';
 fire.append(night);
 const dock=$("destinations"),moon=dock.querySelector('[data-place="moon"]')?.closest("li");
 if(moon)moon.after(fire);else dock.append(fire);
 document.querySelectorAll(".w-dock-arrow").forEach(a=>a.onclick=()=>$("destinations").scrollBy({left:+a.dataset.dir*360,behavior:"smooth"}));
 syncMist();
}
function syncMist(){
 const current=trail.loop.includes(here)?here:null;
 const next=current?trail.adjacent(current,1):"self";
 $("where-now").innerHTML=(current?"You’re at <strong>"+places[current][1]+"</strong> · ":"Choose a light or ")+
  '<a href="#arrive-'+next+'">'+(current?'Walk to ':'start at the ')+places[next][1]+' →</a>';
 document.querySelectorAll("[data-place]").forEach(el=>{
  if(el.dataset.place===current)el.setAttribute("aria-current","location");
  else el.removeAttribute("aria-current");
 });
 for(const id in pinEls){pinEls[id].classList.toggle("mist",isMist(id));pinEls[id].classList.toggle("visited",visited.has(id))}
 document.querySelectorAll(".w-chip[data-place]").forEach(c=>c.classList.toggle("mist",isMist(c.dataset.place)));
 world?.setMist(gardenPlaces.filter(p=>p[0]!=="atlas").map(p=>({id:p[0],amount:isMist(p[0])?1:0})));
}
function positionPins(){
 if(!world)return;const w=worldBox.clientWidth,h=worldBox.clientHeight;
 for(const id in pinEls){const s=world.project(id);const el=pinEls[id];if(!s||!s.on||s.x<-60||s.x>w+60||s.y<-60||s.y>h+60){el.style.transform="translate3d(-999px,-999px,0)";continue}el.style.transform="translate3d("+(s.x-el.offsetWidth/2).toFixed(1)+"px,"+(s.y-13).toFixed(1)+"px,0)"}
 // Project the painted trail with the same camera as the lanterns, including during zoom.
 const points=trail.loop.map(id=>world.project(id));
 const point=p=>p.x.toFixed(1)+" "+p.y.toFixed(1);
 let line="M"+point(points[0]),bright="";
 points.forEach((a,i)=>{
  const b=points[(i+1)%points.length], dx=b.x-a.x, dy=b.y-a.y;
  const turn=i%2?.12:-.12;
  const segment=" Q"+point({x:(a.x+b.x)/2+dy*turn,y:(a.y+b.y)/2-dx*turn})+" "+point(b);
  line+=segment;
  if(trail.loop[i]===here)bright="M"+point(a)+segment;
 });
 if(here==="door"){
  const a=world.projectPct(...doorstep.door),mid=world.projectPct(51,67),b=points[0];
  bright="M"+point(a)+" Q"+point(mid)+" "+point(b);
 }
 for(const [key,value] of [["lantern-path",line],["lantern-shadow",line],["lantern-next",bright]]){
  const path=$(key);if(path.getAttribute("d")!==value)path.setAttribute("d",value);
 }
 $("find-me").hidden=!world.zoomed;
}
function setZoomUI(z){$("overview").setAttribute("aria-pressed",String(!z));$("zoom").setAttribute("aria-pressed",String(z))}
$("overview").onclick=()=>{world?.overview(reduce.matches?1:480);setZoomUI(false)};
$("zoom").onclick=()=>{world?.closer(reduce.matches?1:480,here!=="door"?here:"self");setZoomUI(true)};
$("find-me").onclick=$("zoom").onclick;

/* ---------------------------------------------------------- full-screen scene */
const loc=$("location"),layers=[$("w-layer-a"),$("w-layer-b")];let front=0,active=null,stage="map",activeObject=null,walking=false;
function cover(img,nw,nh,focus){
 const W=$("scene").clientWidth,H=$("scene").clientHeight,s=Math.max(W/nw,H/nh),w=nw*s,h=nh*s;
 const fx=focus?focus[0]/100:.5,fy=focus?focus[1]/100:.5;
 const left=Math.min(0,Math.max(W-w,W/2-w*fx)),top=Math.min(0,Math.max(H-h,H/2-h*fy));
 const box={left,top,w,h};if(img){img.style.cssText+=";width:"+w+"px;height:"+h+"px;left:"+left+"px;top:"+top+"px"}return box}
const cache=new Map();
function load(src){if(cache.has(src))return cache.get(src);const pr=new Promise(r=>{const i=new Image();i.decoding="async";i.onload=()=>{(i.decode?i.decode().catch(()=>{}):Promise.resolve()).then(()=>r(i))};i.onerror=()=>r(i);i.src=src});cache.set(src,pr);return pr}
const wait=ms=>new Promise(r=>setTimeout(r,ms));
const smallOf=src=>src.replace(/\.webp$/,"-small.webp");
// warm the pictures for a place before they're needed
function pathArt(id){return id==="oracle"?"oracle-refined-path":id+"-path"}
const cohesionArt={
 "room-sun":["sun","Notice the rainbow","On the Sun Terrace, friends catch a rainbow between a prism and an open hand.","A little daylight, passed from hand to hand."],
 "room-grove":["grove","Look toward the bench","A quiet bench waits in a leafy grove.","You can sit for a moment without doing anything else."],
 "room-self":["self","Look through the fairy door","A tiny woodland door opens toward a garden.","The smallest doorway in the Garden has quite a view."],
 "room-crypt":["crypt","Look beyond the secret door","Purple crystals and books line a hidden stone chamber.","The chamber is here when you’re ready to explore."],
 "room-labyrinth":["labyrinth","Look into the brass mirror","A brass mirror stands in a winding woodland labyrinth.","Take a moment to notice what catches your eye."],
 "room-atlas":["atlas","Look at the pressed aster","A pressed flower rests in the pages of an illustrated atlas.","A small thing kept for another day."],
 "arrive-pool":["pool-path","Look along the lantern path","A lantern lights a woodland path toward the Reflection Pool.","Follow the glow around the last bend."],
 "room-pool":["pool-detail","Look closer at the water","A golden leaf sends ripples across a deep blue pool.","Stay a moment with the still water."],
 "room-oracle":["oracle","Meet Dani","Dani sits amid moonflowers at her woodland reading table.","Settle in at Dani’s table, then choose a pile when you’re ready."],
 "room-water":["water","Meet Dani","Dani and a tiny winged Lumina sit beside the moonlit springs.","Dani tends this corner of the Garden. Stay by the spring or explore her sessions."],
 "room-moon":["moon","Meet Sparky","A tiny golden dragon meets Dani and Lumina among the moonflowers.","Sparky has other plans for his first lesson."],
 "room-library":["library","Sparky’s bookmark heist","Lumina rides a golden dragon through the bookshelves.","One missing bookmark. One rather suspicious dragon."],
 "room-intuition":["intuition","The owl at the other end","Dani grins as Campton finds an owl at the end of a telescope.","Campton was looking for a constellation. The owl was looking for a perch."]
};
function setCohesionScene(key){
 const scene=cohesionArt[key], panel=$("cohesion-scene"),img=panel.querySelector("img");
 panel.open=false;panel.hidden=!scene;img.removeAttribute("src");
 panel.querySelector("summary").textContent=scene?.[1]||"";
 img.alt=scene?.[2]||"";
 panel.querySelector("figcaption").textContent=scene?.[3]||"";
 panel.ontoggle=scene?()=>{if(panel.open&&!img.hasAttribute("src"))img.src="art/cohesion/"+scene[0]+".webp";}:null;
}
function roomArt(id){return id==="crypt"?"crypt-goddess":id==="oracle"?"oracle-refined-room":id+"-room"}
function prefetch(id){if(!places[id])return;load("art/"+pathArt(id)+".webp");if(id!=="atlas")load("art/"+id+"-aerial.webp");load("art/"+roomArt(id)+".webp")}
async function show(src,cls,focus,opts={}){
 const current=turn;
 let i=await Promise.race([load(src),wait(opts.patience??220).then(()=>null)]),used=src;
 if(!i||!i.naturalWidth){i=await load(smallOf(src));used=smallOf(src)}
 if(current!==turn)return null;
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
 b.innerHTML=inner+'<span class="portal-go" aria-hidden="true"><svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 19L18 6M6 6h12v12"/></svg></span>'+'<span class="p-label">'+places[id][5]+'</span>';
 b.onclick=e=>{e.stopPropagation();openPortal(id)};
 pb.append(b);layer.append(pb);
}
let portalBusy=false,skipZoom=false;
async function openPortal(id){
 if(portalBusy)return; if(stage!=="arrive"||!active||active[0]!==id){location.hash="room-"+id;return}
 const L=layers[front],P=portals[id],btn=L.querySelector(".w-portal");
 const current=turn,proceed=()=>{if(current===turn)location.hash="room-"+id};
 prefetch(id);
 if(reduce.matches||!P||!btn){proceed();return}
 portalBusy=true;loc.classList.add("portal");
 const near=Math.min(4.6,Math.max(1.5,38/Math.max(P.h,P.w*.6)));
 L.style.setProperty("--ox",P.x+"%");L.style.setProperty("--oy",P.y+"%");L.style.setProperty("--near",near);
 L.classList.remove("kb","rise");btn.classList.add("opening");L.offsetWidth;L.classList.add("near");
 G.sound.ui(P.t==="door"?"door":P.t==="water"?"ripple":"open");
 await wait(P.t==="door"?820:560);
 if(current!==turn)return;
 btn.classList.add("open");
 await wait(P.t==="door"?950:650);
 if(current!==turn)return;
 const r=btn.getBoundingClientRect(),f=$("w-flash");f.style.setProperty("--fx",(r.left+r.width/2)+"px");f.style.setProperty("--fy",(r.top+r.height/2)+"px");f.classList.remove("go");f.offsetWidth;f.classList.add("go");
 L.classList.add("through");G.sound.ui("whoosh");
 await wait(560);
 if(current!==turn)return;
 skipZoom=true;portalBusy=false;proceed();
}
function layoutSpots(box){const s=$("room-hotspots");s.style.left=box.left+"px";s.style.top=box.top+"px";s.style.width=box.w+"px";s.style.height=box.h+"px"}
function layoutScene(){const L=layers[front];if(!loc.hidden&&L._nat){const b=cover(L.querySelector("img"),...L._nat);if(stage==="room")layoutSpots(b);const pb=L.querySelector(".w-pbox");if(pb)pb.style.cssText="left:"+b.left+"px;top:"+b.top+"px;width:"+b.w+"px;height:"+b.h+"px"}}
if(window.ResizeObserver)new ResizeObserver(layoutScene).observe($("scene"));else addEventListener("resize",layoutScene);
function focusFor(id,inside){const o=objects[id];if(!inside||!o)return approachSpot[id];const xs=o.map(x=>x[4]),ys=o.map(x=>x[5]);return[(Math.min(...xs)+Math.max(...xs))/2,(Math.min(...ys)+Math.max(...ys))/2]}

/* scene drag (when the painting is wider than the screen) */
(()=>{let d=null;const sc=$("scene");sc.addEventListener("pointerdown",e=>{if(e.target.closest("button,a")||portalBusy)return;const L=layers[front];const img=L.querySelector("img");d={x:e.clientX,l:parseFloat(img.style.left)||0,w:parseFloat(img.style.width)||innerWidth}});
 addEventListener("pointermove",e=>{if(!d)return;const L=layers[front],img=L.querySelector("img");const nl=Math.min(0,Math.max(sc.clientWidth-d.w,d.l+e.clientX-d.x));img.style.left=nl+"px";const pb=L.querySelector(".w-pbox");if(pb)pb.style.left=nl+"px";if(stage==="room")$("room-hotspots").style.left=nl+"px"});addEventListener("pointerup",()=>d=null)})();

function act(destination,label,control){
 if(!active)return;const from="?from="+encodeURIComponent(active[0]);
 const go=h=>{G.go?G.go(h):location.href=h};
 if(destination==="downstream"||destination==="upstream")return travel(destination==="downstream"?"cove":"water");
 if(destination.startsWith("cove:"))return go("cove.html#"+destination.split(":")[1]);
 if(destination==="campfire")return go("campfire.html"+from);
 if(destination==="observatory:notes")return go("observatory.html#observation-notes");
 if(destination==="observatory")return go("observatory.html");
 if(destination==="moonstone-walk")return go("moonstone-walk.html");
 if(destination==="labyrinth-trials")return go("labyrinth-trials.html");
 if(destination.startsWith("labyrinth"))return go("labyrinth.html"+(destination.includes(":")?"#symbol-table":""));
 if(destination==="reading")return go("explore.html"+from+"#reading");
 if(destination==="fairy-house")return go("fairy-house.html");
 if(destination==="intention-plot")return go("intentions.html#plots");
 if(destination==="daily")return go("explore.html#daily");
 if(destination==="atlas")return go("atlas.html?from=map");
 if(destination==="intention-walk")return go("intention-walk.html");
 if(destination==="crypt-chamber")return go("crypt-chamber.html");
 if(destination==="booking")return go("services.html"+from);
 if(destination==="heart-cave")return go("heart-cave.html");
 if(destination==="fox-guide")return go("fox-guide.html");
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
 document.body.dataset.placeId=id;
 window.dispatchEvent(new Event("garden:look"));
 $("field-book").scrollTop=0;
 $("return-entry").textContent=stage==="room"?"‹ Entrance":"‹ Map";
 const host=$("host-dani");
 host.hidden=!(stage==="room"&&["water","oracle"].includes(id));
 if(!host.hidden){
  const spring=id==="water";
  host.href=spring?"services.html?from=water":"explore.html?from=oracle#reading";
  host.querySelector("span").textContent=spring?"Dani · Sessions":"Dani · Cards";
 }
 const n=trail.loop.indexOf(id);
 $("location-stage").textContent=(n<0?"Your field book":"Stop "+(n+1)+" of "+trail.loop.length)+(stage==="arrive"?" · Entrance":"");
 const look=$("room-look");look.href="wardrobe.html#"+id;
 look.setAttribute("aria-label","See Lumina’s "+places[id][1]+" outfit");
 trail.look(look.firstElementChild,id);
 const back=$("walk-back"),on=$("walk-on");
 const a=n>=0?trail.adjacent(id,-1):"library",b=n>=0?trail.adjacent(id,1):"self";
 back.href="#arrive-"+a;on.href="#arrive-"+b;
 back.innerHTML="<small>← Walk back</small>"+places[a][1];
 on.innerHTML="<small>Walk on →</small>"+places[b][1];
 const quick=$("location-quick");quick.hidden=!["water","library","self"].includes(id);if(id==="water"){quick.href="services.html?from=water";quick.textContent="Sessions & booking"}else if(id==="library"){quick.href="explore.html?from=library#library";quick.textContent="Free resources"}else if(id==="self"){quick.href="intention-walk.html";quick.textContent="Walk the Intention Garden"}
 const in3d=$("location-3d");in3d.hidden=!worlds[id];if(worlds[id]){in3d.href="world/"+worlds[id]+".html";in3d.textContent=id==="self"?"Walk in 3D ✦":"Enter 3D ✦"}
}
async function enterPlace(id,{walk=false}={}){
 const current=turn,p=places[id];active=p;stage="arrive";
 loc.hidden=false;loc.className="w-loc arrive";$("map").hidden=true;prefetch(id);
 $("location-stage").textContent="Entrance";$("location-title").textContent=p[1];$("location-copy").textContent=p[3];$("location-note").textContent=p[4];$("location-note").hidden=false;
 $("scene-main").textContent=p[5];$("entrance-actions").hidden=false;$("w-objects").hidden=true;$("room-hotspots").hidden=true;
 $("return-map").hidden=false;
 setRoomLinks(id);
 dismissActivity();G.sound.scene(scenes[id]);G.lumina.set([lumina[id][0],lumina[id][1],["map.html","grove:aerial","Back to the whole map","See every place at once."]]);
 if(walk&&!reduce.matches&&id!=="atlas"){await show("art/"+id+"-aerial.webp","aerial",null,{patience:120});await wait(390)}
 if(active!==p||current!==turn)return;
 await show("art/"+pathArt(id)+".webp","rise",approachSpot[id],{alt:p[1]+" viewed from the approaching path",portal:id});
 if(current!==turn)return;
 world?.pause(true);
 $("location-title").focus({preventScroll:true});
}
async function enterRoom(id,{animate=true}={}){
 const current=turn,p=places[id];active=p;dismissActivity();$("room-hotspots").hidden=true;
 if(animate&&stage==="arrive"&&!reduce.matches&&!skipZoom){const L=layers[front],img=L.querySelector("img"),[ax,ay]=approachSpot[id];img.style.setProperty("--ox",ax+"%");img.style.setProperty("--oy",ay+"%");L.classList.remove("kb","rise");L.classList.add("zoom");
  const f=$("w-flash"),b=img.getBoundingClientRect();f.style.setProperty("--fx",(b.left+b.width*ax/100)+"px");f.style.setProperty("--fy",(b.top+b.height*ay/100)+"px");f.classList.remove("go");f.offsetWidth;f.classList.add("go");G.sound.ui("whoosh");
  await new Promise(r=>setTimeout(r,720))}
 if(current!==turn)return;
 skipZoom=false;loc.classList.remove("portal");
 stage="room";loc.hidden=false;loc.className="w-loc room";$("map").hidden=true;
 $("location-stage").textContent="Inside";$("location-title").textContent=p[1];$("location-copy").textContent=roomPurpose[id]||"Look for a soft glow, or choose from the list.";$("location-note").hidden=true;
 $("entrance-actions").hidden=true;$("w-objects").hidden=false;$("return-map").hidden=false;
 remember(id);if(doorstep[id]){here=id;try{sessionStorage.setItem("garden-map-here",id)}catch{}}
 setRoomLinks(id);drawObjects(id);G.sound.scene(scenes[id]);G.sound.ui("arrive");G.lumina.set([lumina[id][0],lumina[id][1],["map.html","grove:aerial","Back to the whole map","See every place at once."]]);
 const asset=roomArt(id);
 const box=await show("art/"+asset+".webp","rise",focusFor(id,true),{alt:id==="crypt"?"A hooded stone goddess holds a glowing amethyst flower beside a seam in the wall.":p[1]+" illustrated space with interactive objects"});
 if(!box||current!==turn)return;
 layoutSpots(box);$("room-hotspots").hidden=false;world?.pause(true);$("location-title").focus({preventScroll:true});
}
$("scene-main").onclick=()=>{if(active)openPortal(active[0])};

let turn=0;
// just beyond the arch she is the same Lumina who said hello: her 3D figure, standing on the woodland painting and
// beckoning. The painted cut-out stays only where she can't be drawn.
let woodLumina=null,beckoning=0;
function meetLumina(){
 const host=$("wood-lumina"),wave=()=>G.lumina.act?.("beckon");
 clearInterval(beckoning);
 if(!woodLumina)woodLumina=(G.lumina.stand?G.lumina.stand(host,"walk"):Promise.reject()).then(()=>{host.classList.add("alive");return true},()=>{host.classList.add("painted");return false});
 woodLumina.then(ok=>{if(!ok)return;setTimeout(wave,500);beckoning=setInterval(()=>{if($("woodland").hidden)clearInterval(beckoning);else wave()},9000)});
}
function route(){
 turn++;portalBusy=false;walking=false;
 worldBox.classList.remove("flying");
 document.body.classList.remove("w-intro-play");
 $("map").inert=false;
 const m=location.hash.slice(1).match(/^(arrive|room)-([a-z]+)$/),id=m?.[2];
 const walk=location.hash==="#walk",target=Object.hasOwn(places,id);
 setCohesionScene(target?m[1]+"-"+id:null);
 $("woodland").hidden=!walk;
 $("map").hidden=walk||target;
 worldBox.inert=!!(walk||target);
 worldBox.setAttribute("aria-hidden",String(worldBox.inert));
 world?.pause(walk||target);
 if(target){
  const via=walkFrom===id;walkFrom=null;
  return m[1]==="arrive"?enterPlace(id,{walk:via}):enterRoom(id,{animate:stage==="arrive"&&active?.[0]===id});
 }
 active=null;stage=walk?"walk":"map";loc.hidden=true;dismissActivity();
 document.body.dataset.placeId="";
 window.dispatchEvent(new Event("garden:look"));
 G.sound.scene(walk?"forest":"map");
 if(walk)meetLumina();
 G.lumina.set(walk?[lumina.self[0],["map.html#room-self","self:room","Follow me to the tree","Your plot is beside the fairy house."]]:mapSay);
 if(!walk){
  syncMist();setZoomUI(false);positionPins();
  const arrival=turn===1&&!location.hash&&params.get("from")==="door"&&!reduce.matches;
  const auto3D=!$("terrain").hidden&&!params.has("flat")&&!reduce.matches&&!navigator.connection?.saveData;
  if(arrival)descend(turn,auto3D);
  else{
   world.overview(1);
   if(auto3D&&!globe)terrain(true);
  }
 }
 $(walk?"wood-title":"map-heading").focus({preventScroll:true});
}
let walkFrom=null;
async function travel(id){
 if(walking)return;
 const current=turn;walking=true;world?.hover(null);G.sound.ui("whoosh");prefetch(id);
 if(world&&!reduce.matches){
  worldBox.classList.add("flying");
  await Promise.race([world.flyTo(id,490),wait(560)]);
 }
 if(current!==turn)return;
 walkFrom=id;location.hash="arrive-"+id;walking=false;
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
document.addEventListener("keydown",e=>{
 if(e.key!=="Escape"||document.querySelector("#g-menu.open,#g-guide.open"))return;
 if(!$("activity").hidden){dismissActivity(true);return}
 if(stage!=="map")location.hash="map";
});

/* Draw the complete map immediately. The optional relief view can load independently. */
let flat,globe,loading=false;
function attach(view){
 if(world){world.onframe=null;world.onzoom=null;world.pause(true)}
 world=view;
 worldBox.classList.toggle("gl",view===globe);
 $("terrain").setAttribute("aria-pressed",String(view===globe));
 $("terrain").textContent=view===globe?"2D":"3D";
 world.onframe=positionPins;world.onzoom=setZoomUI;
 world.pause(stage!=="map");syncMist();positionPins();setZoomUI(world.zoomed);
}
// Only the arch triggers a descent. Room links and the woodland return stay immediate.
async function descend(entry,auto3D){
 const map=$("map");
 document.body.classList.add("w-intro-play");
 worldBox.classList.add("flying");
 map.inert=worldBox.inert=true;
 try{
  if(auto3D){
   let waiting=true;
   await Promise.race([terrain(true,()=>waiting&&entry===turn),wait(5000)]);
   waiting=false;
  }
  if(entry===turn&&!reduce.matches)await world.intro(3400);
 }finally{
  if(entry===turn){
   document.body.classList.remove("w-intro-play");
   worldBox.classList.remove("flying");
   map.inert=worldBox.inert=false;
   positionPins();
   $("map-heading").focus({preventScroll:true});
  }
 }
}
async function terrain(automatic=false,canAttach=()=>true){
 if(loading||automatic&&globe)return;
 if(globe){attach(world===flat?globe:flat);return}
 loading=true;
 const button=$("terrain");button.disabled=true;button.textContent="…";
 try{
  const cfg=window.gardenMap;
  const mod=await import(new URL("ui/world3d.js?v=arrival1",document.baseURI).href);
  globe=await mod.createWorld({texture:cfg.image,referenceTexture:cfg.referenceImage,referencePlaces:cfg.referencePlaces,
   canvas:$("w-gl"),container:worldBox,places:trail.loop.map(id=>({id,x:places[id][8],y:places[id][9]}))});
  if(!walking&&stage==="map"&&!world.zoomed&&canAttach())attach(globe);
  else{globe.pause(true);button.textContent="3D"}
 }catch(err){
  console.warn("Relief view unavailable",err);button.hidden=true;
  if(!automatic)G.toast?.("The painted map is ready. This browser couldn’t open the 3D view.");
 }finally{loading=false;button.disabled=false}
}
function boot(){
 $("w-flat-img").src=window.gardenMap.image;
 buildPins();flat=flatWorld();attach(flat);
 $("terrain").onclick=()=>terrain();
 if(location.protocol==="file:")$("terrain").hidden=true;
 addEventListener("hashchange",route);
 document.fonts?.ready.then(positionPins);
 route();
}
addEventListener("pageshow",()=>{if(stage==="map"&&!document.body.classList.contains("w-intro-play")){world?.overview(1);setZoomUI(false)}});
boot();
})();
