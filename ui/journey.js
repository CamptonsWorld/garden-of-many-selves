/* The Living Map (v2) · journey controller
   Map (a pop-up book, with an optional 3D relief view) → place entrance → room → activity.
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
 campfire:[["By the fire","Meet the stars or roast a marshmallow","campfire","flame",49,68],["Moon Garden","Go back up the shore","shore-moon","moon",25,42],["Oracle Nook","Take the lower path","shore-oracle","card",78,50]],
 cove:[["Weekly table","Share gratitude or something learned","cove:circle","voice",45,72],["Passing stone","Choose a step and ask for support","cove:dream","stones",57,80],["Cushioned bench","Sit by the tide","cove:quiet","bed",21,63],["Creek path","Upstream to Healing Waters","upstream","wave",68,49]],
 pool:[["The water","Leave a reflection","pool","drop",46,52],["Violets by the stone","Open saved flowers and memories","flowers:saved","flower",70,86],["Fox tracks","Meet the Fox Guide","fox-guide","paw",37,80],["Mira","Meet the Pool guardian","mira","art/mira.webp",64,44]],
 intuition:[["Brass telescope","Make a birth chart or explore the zodiac","observatory","star",59,29],["Observation Notes","Read or keep a note here","observatory:notes","pen",77,82],["Amanda","Ask about astrology","amanda","art/guides/amanda-small.webp",36,49]],
 labyrinth:[["Lantern path","Take the single-path Moonstone Walk","moonstone-walk","spiral",50,41],["Hedge arch","Explore the branching hedge maze","labyrinth","gate",35,49],["Stone tokens","Play Color & Shape","labyrinth:symbols","crystal",86,66],["Lantern alcove","Try the marble board and Hall of Light","labyrinth-trials","lantern",69,54]],
 sun:[["Terrace seat","Meet the self you show the world","sun","sun",24,66],["Open terrace","Try a small practice in showing up","sun:show-up","yoga",63,68]],
 grove:[["Stone bench","Take a moment of rest","grove","bed",29,53],["Hanging lantern","Follow the breathing light","meditation:breathing","lantern",76,31],["Moon Aster","Keep a rest flower","flowers:rest","flower",58,75]],
 self:[["My garden plot","Plant or tend an intention","intention-plot","sprout",73,76],["Daily Tending","Open your dawn or dusk journal","daily","sun",28,45],["Garden steps","Walk the Intention Garden","intention-walk","trail",80,51],["Fairy House (painted)","Explore the little house in 2D","fairy-house","gate",49,70],["Fairy House (3D)","Visit the tea table in 3D","house-3d","cube",60,65]],
 moon:[["Moonlit bench","Open a dream journal prompt","moon","pen",74,57],["Moonflowers","Keep a dream flower","flowers:dream","flower",52,26],["Lantern by the bench","Follow the light to the Campfire","campfire","lantern",80,33]],
 library:[["Bookshelves","Browse the free practices","library","book",24,49],["Open folio","Learn how to choose a practice","library:folio","note",52,56]],
 water:[["Shrine","Explore Reiki and Dani's sessions","booking","lotus",48,34],["Still water","Notice a small sign of growth","water:growth","drop",48,62],["Creek mouth","Downstream to the Cove Community","downstream","wave",33,78],["Faint glint in the rocks","Look behind the spring","heart-cave","sparkle",12,54]],
 oracle:[["Tarot cards","Draw one card","reading","card",50,61],["Reading journal","Try a reflection on your reading","oracle:reading-note","pen",74,55],["Lantern path","Walk to the Campfire","campfire","lantern",26,42]],
 crypt:[["Hooded goddess statue","Touch the carved flower to open the hidden passage","crypt-chamber","key",70,29],["Lantern at the steps","Find support or take a pause","crypt:pause","lantern",14,23]],
 atlas:[["Scribbled field notes","Open Daily Tending journal prompts","daily","pen",29,74],["Pressed flower","Open the Herbarium","flowers:saved","flower",64,55],["Emerald ribbon","Open the Personal Atlas","atlas","book",53,39]]
};
const worlds={cove:"cove",self:"index",oracle:"oracle",grove:"grove",pool:"pool",moon:"moon",intuition:"observatory",water:"water",sun:"sun",library:"library",atlas:"atlas",crypt:"crypt",labyrinth:"labyrinth"}; // places that can be visited in 3D: world/<page>.html
const approachSpot=GardenTrail.spot;
// the painted entrance in each path picture: centre and size, as % of the picture
const portals={campfire:{t:"glow",x:50,y:53,w:16,h:14},cove:{t:"glow",x:49,y:56,w:24,h:25},self:{t:"door",x:50.94,y:57.45,w:3.4,h:8.1},intuition:{t:"arch",x:59,y:33,w:9,h:20},sun:{t:"arch",x:52,y:34,w:16,h:22},grove:{t:"glow",x:55,y:46,w:14,h:10},
 moon:{t:"ring",x:60,y:39,w:20,h:46},library:{t:"arch",x:58,y:41,w:11,h:26},water:{t:"water",x:44,y:24,w:12,h:16},oracle:{t:"glow",x:57,y:45,w:16,h:12},
 crypt:{t:"arch",x:70,y:42,w:12,h:22},labyrinth:{t:"arch",x:51,y:42,w:22,h:40},atlas:{t:"arch",x:50,y:47,w:16,h:34},pool:{t:"water",x:50,y:34,w:30,h:10}};
const doorstep=window.gardenMap?.doorsteps||{campfire:[80,56],atlas:[52,55],cove:[76,85],door:[55,93],pool:[24,30],intuition:[52,24],sun:[77,27],grove:[15,49],self:[44,55],moon:[81,49],library:[19,79],water:[61,86],oracle:[82,79],crypt:[42,80],labyrinth:[62,54]};
const offerings={campfire:["Constellations","Stories","Marshmallows"],cove:["Weekly circle","Dreams and support","Quiet seat"],pool:["Reflection prompts","Saved memories","Herbarium"],intuition:["Birth chart","Zodiac wheel","Observation Notes"],labyrinth:["Moonstone Walk","Branching hedge maze","Color & Shape","Wayside Trials"],sun:["Sun Terrace reflection","Showing up in small ways"],grove:["A quiet seat beneath the trees"],self:["Fairy House","Inner-child play","Intention Plot"],moon:["Moon phases","Dream journal","Campfire"],library:["Free meditations","Movement","How to choose a practice"],water:["Signs of growth","Personal readings","Reiki"],oracle:["One-card pull","Tarot reflection"],crypt:["Shadow-work prompts","Quiet pause"],atlas:["Daily Tending","Herbarium","Personal Atlas"]};
const roomPurpose={campfire:"Pull up a chair. When you’re ready, follow the creek down to the Cove.",cove:"There’s a place at the table. You can sit by the water, too.",pool:"Look back on a moment worth remembering, or revisit a flower you kept.",intuition:"See what the sky looked like when you were born, and explore astrology as a symbolic lens.",labyrinth:"Wander the maze, collect what catches your eye, and play with first hunches.",sun:"Think about how you show up in the world and try one small way to be more yourself.",grove:"Sit and rest. There is nothing you need to finish.",self:"Make room for your younger self, or plant something you want to grow.",moon:"Touch the basin to see the Moon, bring a dream to the bench or follow the lantern to the Campfire.",library:"Find a free practice that fits the time and energy you have today.",water:"Notice how far you’ve come or see what Dani offers.",oracle:"Draw a card for a written reflection.",crypt:"Explore the Hidden Library at your own pace. You can skip any book.",atlas:"Find the practices, flowers, and moments you choose to keep."};
const scenes={campfire:"night",cove:"water",pool:"pool",intuition:"stars",sun:"day",grove:"forest",self:"forest",moon:"night",library:"library",water:"water",oracle:"night",crypt:"cave",labyrinth:"night",atlas:"library"};
const lumina={
 campfire:["The stars have stories here.",["campfire.html?from=campfire","campfire:room","Take a seat","Choose a constellation."]],
 cove:["The creek meets the sea here. Would you like company or a little room?",["cove.html#circle","cove:room","The weekly table","Come to listen or share."]],
 pool:["Still water shows what's already in you. Sit a moment, then write what rises.",["explore.html#pool","pool:room","Keep a reflection","Write it while it's fresh."]],
 intuition:["The telescope points both ways: up at the sky, and inward.",["observatory.html","intuition:room","Open the Star Observatory","Your birth sky, in 3D."]],
 sun:["On the terrace, notice the self you bring into the light. Is it the one you'd choose?",["explore.html#sun","sun:room","A Sun Terrace prompt","How do you show up?"]],
 grove:["Take a seat or follow the breathing light.",["index.html#grove","grove:room","Take a quiet moment","Nothing to finish."]],
 self:["There is a little room for your younger self behind the fairy door. You can also plant an intention up the steps.",["intentions.html#plots","self:room","My garden plot","Plant or tend an intention."]],
 moon:["Dreams leave images, not instructions. Write one down before it fades.",["explore.html#moon","moon:room","Open a dream prompt","Catch an image."]],
 library:["Everything on these shelves is free. Take a practice, leave the rest.",["explore.html#library","library:room","Browse free practices","Meditation, movement, prompts."]],
 water:["Rest by the shrine, or open Dani's offerings when you feel ready.",["services.html?from=water","water:room","Sessions with Dani","Readings and Reiki."]],
 oracle:["Pause for a moment with one card.",["explore.html#reading","oracle:room","Draw one card","See what it stirs."]],
 crypt:["Shadows are only the parts we haven't met yet. Go gently.",["crypt-chamber.html","crypt:room","The Hidden Library","Ten books by theme, with optional prompts."]],
 labyrinth:["In the maze, the first turn you want is the one worth noticing.",["labyrinth.html","labyrinth:room","Enter the Labyrinth","Hunches, lantern walk, color and shape."]],
 atlas:["Your manuscript waits on the desk. Every page is optional.",["atlas.html","atlas:room","Open the Personal Atlas","Everything you've kept."]]
};
const mapSay=["This is the whole Garden from above. Drag to look around, scroll to lean closer, and choose an outlined place. Places under mist are waiting for your first visit.",["map.html#arrive-pool","pool","Sit at the Reflection Pool","Write or revisit a reflection."],["quests.html","grove:aerial","Take today's quest","Small, kind, optional."]];

/* --------------------------------------------------------------- visited */
const visitedKey="garden-visited-places-v1";
let visited=new Set(),here="door";
// Light the Tree on arrival without erasing a returning visitor’s last stop.
let atThreshold=params.get("from")==="door"&&(!location.hash||location.hash==="#map");
const localVisits=new Set(); // Keep this tab usable even when storage is blocked.
function readVisits(){
 try{
  const saved=JSON.parse(localStorage.getItem(visitedKey)??"[]");
  if(Array.isArray(saved))return saved;
 }catch{}
 return null;
}
function refreshProgress(){
 const saved=readVisits();
 if(saved)visited=new Set([...saved,...localVisits]);
 try{
  const h=sessionStorage.getItem("garden-map-here");
  here=!atThreshold&&trail.loop.includes(h)?h:"door";
 }catch{}
}
function remember(id){
 if(!trail.loop.includes(id))return;
 atThreshold=false;
 // Re-read before appending so a visit in another tab and older entries survive.
 const saved=readVisits();
 visited.add(id);
 if(saved?.includes(id))return;
 if(saved)try{localStorage.setItem(visitedKey,JSON.stringify([...saved,id]));return}catch{}
 localVisits.add(id);
}
refreshProgress();
let clearView=false;
try{clearView=localStorage.getItem("garden-clear-map-v1")==="yes"}catch{}
const isMist=id=>id!=="self"&&!visited.has(id);

/* ---------------------------------------------------------- the pop-up book */
// where each name tag rests, px of the painting: at the foot of its cut-out and clear of its neighbours
const tags={self:[629,574],intuition:[775,280],pool:[372,308],grove:[249,540],library:[302,788],crypt:[612,806],water:[930,822],labyrinth:[966,572],sun:[1215,284],moon:[1216,524],campfire:[1424,574],oracle:[1294,752],cove:[1262,934]};
// the golden path, in the painting's own px, so that it can lie on the page
const wayOnPage=()=>trail.path(here,id=>({x:places[id][8]*15.36,y:places[id][9]*10.24}),(x,y)=>({x:x*15.36,y:y*10.24}));

/* -------------------------------------------------------------- the world */
let world=null;const worldBox=$("w-world");
const pinEls={},chipEls={};
// a place lights up wherever it is shown: its cut-out, its name and its line in the list
function light(id,on){pinEls[id].classList.toggle("on",on);chipEls[id].classList.toggle("on",on);world?.hover(on?id:null)}
let lit=null;const lightOne=id=>{if(lit&&lit!==id)light(lit,false);lit=id;if(id)light(id,true)};
// A drag or pinch can start on the artwork. Only a tap follows a path.
let pressed=null,gesture=false;
worldBox.addEventListener("pointerdown",e=>{
 if(e.isPrimary){pressed=[e.clientX,e.clientY];gesture=false}
 else gesture=true;
},true);
worldBox.addEventListener("pointermove",e=>{
 if(pressed&&Math.hypot(e.clientX-pressed[0],e.clientY-pressed[1])>=6)gesture=true;
},true);
worldBox.addEventListener("pointercancel",()=>{pressed=null;gesture=true},true);
worldBox.addEventListener("pointerup",()=>{pressed=null},true);
worldBox.addEventListener("click",e=>{
 if(gesture&&e.detail){e.preventDefault();e.stopPropagation()}
},true);
// Landmark silhouettes in the 1536 by 1024 coastal painting.
const rims={
 pool:[268,231,288,184,352,159,419,170,469,207,451,266,369,290,295,274],
 intuition:[697,151,707,91,773,58,840,83,859,146,831,196,802,253,746,253,726,202],
 sun:[1131,160,1154,101,1220,66,1310,79,1368,135,1344,203,1250,237,1190,248,1152,211],
 moon:[1192,459,1216,411,1267,391,1322,416,1331,463,1305,505,1248,513,1206,490],
 campfire:[1330,478,1344,440,1414,434,1467,451,1482,501,1440,524,1377,528,1338,514],
 oracle:[1176,661,1209,606,1287,578,1367,596,1415,656,1380,713,1297,735,1202,731],
 cove:[1153,853,1198,817,1196,780,1251,755,1309,779,1312,816,1367,799,1433,832,1463,911,1414,926,1392,887,1354,882,1291,904,1251,939,1148,939,1122,911],
 water:[851,720,878,667,917,649,939,608,1004,605,1025,667,1056,703,1110,739,1105,802,1012,808,977,763,905,773],
 labyrinth:[849,489,863,427,940,395,1029,408,1075,461,1052,514,969,537,900,533],
 self:[460,405,475,341,540,315,602,271,666,284,728,317,784,390,739,431,690,439,722,462,764,485,740,528,652,546,536,531,502,503,559,464,587,441,518,437],
 crypt:[522,728,540,664,596,620,672,627,716,694,680,744,617,774,553,757],
 library:[202,691,223,629,291,583,366,607,394,675,368,730,301,759,233,726],
 grove:[164,437,188,380,248,359,304,379,338,450,295,485,215,487]
};
function paintRim(id,el,s){
 const pts=rims[id],xy=[];
 const box={l:Infinity,t:Infinity,r:-Infinity,b:-Infinity};
 for(let i=0;i<pts.length;i+=2){
  const p=world.projectPct(pts[i]/15.36,pts[i+1]/10.24,0);
  box.l=Math.min(box.l,p.x);box.t=Math.min(box.t,p.y);
  box.r=Math.max(box.r,p.x);box.b=Math.max(box.b,p.y);
  xy.push([p.x-s.x,p.y-s.y]);
 }
 const mid=(a,b)=>((a[0]+b[0])/2).toFixed(1)+' '+((a[1]+b[1])/2).toFixed(1);
 let d='M'+mid(xy.at(-1),xy[0]);
 xy.forEach((p,i)=>d+='Q'+p[0].toFixed(1)+' '+p[1].toFixed(1)+' '+mid(p,xy[(i+1)%xy.length]));
 if(el._rim!==d){el._rim=d;el.querySelector('path').setAttribute('d',d+'Z')}
 return box;
}

// Keep names in the gaps between the projected landmarks. Labels never
// replace a landmark's hit area, even when there isn't space for the text.
const preferAbove=new Set(["grove","sun","pool","intuition","moon","water","crypt","oracle","labyrinth"]);
const overlaps=(a,b)=>a.l<b.r+1&&a.r>b.l-1&&a.t<b.b+1&&a.b>b.t-1;
function placeNames(pins,w,h){
 const occupied=pins.map(p=>p.bounds);
 // Lumina floats above the map. Avoid putting a name underneath her.
 const guide=$("g-lumina")?.querySelector(".g-lumi-btn")?.getBoundingClientRect();
 if(guide?.width){
  const map=worldBox.getBoundingClientRect();
  occupied.push({l:guide.left-map.left-3,r:guide.right-map.left+3,t:guide.top-map.top-3,b:guide.bottom-map.top+3});
 }
 for(const p of pins){
  const {id,el,s,bounds:a}=p, label=el.querySelector("b");
  const [lw,lh]=p.size;
  const gap=w<500?2:4, cx=Math.min(w-lw/2-1,Math.max(lw/2+1,(a.l+a.r)/2)),cy=(a.t+a.b)/2;
  const upper=[cx,Math.max(lh/2+1.5,a.t-gap-lh/2)],lower=[cx,Math.min(h-lh/2-1.5,a.b+gap+lh/2)];
  const options=preferAbove.has(id)?[upper,lower]:[lower,upper];
  // A small diagonal offset leaves room around adjoining coastal stops.
  const shift=Math.min(lw*.45,(a.r-a.l)*.35);
  for(const [x,y] of options.slice())options.push([x-shift,y],[x+shift,y]);
  options.push([a.l-gap-lw/2,cy],[a.r+gap+lw/2,cy]);
  let placed=false;
  if(a.r>0&&a.l<w&&a.t<h&&a.b>0)for(const [x,y] of options){
   const box={l:x-lw/2,r:x+lw/2,t:y-lh/2,b:y+lh/2};
   // Keep fractional font metrics and rounded transforms clear of the viewport.
   if(box.l<1||box.r>w-1||box.t<1||box.b>h-1||occupied.some(r=>overlaps(box,r)))continue;
   occupied.push(box);
   label.style.transform='translate(-50%,-50%) translate('+Math.round(x-s.x)+'px,'+Math.round(y-s.y)+'px)';
   placed=true;break;
  }
  // In a narrow gap, let the name sit over its own painted landmark.
  // The label and the outline both take you to the same place.
  if(!placed&&a.l>=0&&a.r<=w&&a.t>=0&&a.b<=h){
   const box={l:cx-lw/2,r:cx+lw/2,t:cy-lh/2,b:cy+lh/2};
   if(box.l>=0&&box.r<=w&&box.t>=0&&box.b<=h&&!occupied.some(r=>r!==a&&overlaps(box,r))){
    occupied.push(box);placed=true;
    label.style.transform='translate(-50%,-50%) translate('+Math.round(cx-s.x)+'px,'+Math.round(cy-s.y)+'px)';
   }
  }
  // On narrow phones the Moon and Fire outlines nearly touch.
  // Nudge a crowded label inside its own outline, away from its neighbour.
  if(!placed && w<=430 && id==="moon" && a.l>=0 && a.r<=w && a.t>=0 && a.b<=h){
   const x=cx-5, box={l:x-lw/2,r:x+lw/2,t:cy-lh/2,b:cy+lh/2};
   if(box.l>=1&&box.t>=1&&box.b<h&&!occupied.some(r=>r!==a&&overlaps(box,r))){
    occupied.push(box);placed=true;
    label.style.transform='translate(-50%,-50%) translate('+Math.round(x-s.x)+'px,'+Math.round(cy-s.y)+'px)';
   }
  }
  // Avoid stale inherited visibility on WebKit after the map unfolds.
  label.style.opacity=placed?"1":"0";
  label.style.pointerEvents=placed?"auto":"none";
 }
}
function labelPin(button,id,name,short,description){
 // "Fire" must also be a standalone word for speech commands on narrow maps.
 const spoken = short && !name.split(/\s+/).includes(short) ? short+" · "+name : name;
 button.setAttribute("aria-label",spoken);
 button.innerHTML='<svg class="landmark" width="1" height="1" aria-hidden="true"><path/></svg> <b><i class="w-seal">'+trail.icon(id)+'</i><span class="w-full">'+name+'</span><span class="w-tag">'+places[id][2]+'</span><span class="w-short">'+short+'</span></b>';
 button.setAttribute("aria-description","Walk to "+name+". "+description);
}
// a place's own cut-out from the pop-up book, small enough for a list
function cutOut(id,w,h){
 const D=window.GardenPopup,p=D.pieces.find(p=>p.id===id),a=p.at[2]*D.k,b=p.at[3]*D.k,s=Math.min(w/a,h/b),px=v=>(v*s).toFixed(1)+"px";
 return '<i class="w-cut" style="width:'+w+'px;height:'+h+'px"><i style="width:'+px(a)+';height:'+px(b)+';background-size:'+px(D.sheet[0])+' '+px(D.sheet[1])+';background-position:-'+px(p.cut[0])+' -'+px(p.cut[1])+'"></i></i>';
}
function buildPins(){
 trail.loop.forEach(id=>{
  const p=places[id],name=p[1];
  const b=document.createElement("button"),c=document.createElement("button"),li=document.createElement("li");
  b.type=c.type="button";b.className="w-pin";c.className="w-chip";b.dataset.place=c.dataset.place=id;
  labelPin(b,id,name,({intuition:"Star",labyrinth:"Labyrinth"})[id]||trail.short[id],trail.invitation[id]);
  c.setAttribute("aria-description","Enter "+name+".");
  c.innerHTML=cutOut(id,76,58)+'<span><b>'+name+'</b> <em>'+trail.invitation[id]+'</em></span><i class="w-seal">'+trail.icon(id)+'</i>';
  for(const el of [b,c]){
   el.addEventListener("pointerenter",e=>{if(e.pointerType!=="touch")lightOne(id)});
   el.addEventListener("pointerleave",()=>lightOne(null));
   el.addEventListener("focus",()=>lightOne(id));
   el.addEventListener("blur",()=>lightOne(null));
  }
  if(id==="campfire")b.classList.add("fire-pin");
  b.onclick=()=>travel(id);c.onclick=()=>location.hash="room-"+id;
  $("w-pins").append(b);pinEls[id]=b;chipEls[id]=c;li.append(c);$("destinations").append(li);
 });
 syncMist();
}
function syncMist(){
 const current=trail.loop.includes(here)?here:null;
 const next=current?trail.adjacent(current,1):"self";
 const light=$("lantern-glow");
 if(light.dataset.to!==next){
  light.dataset.to=next;
  for(const anim of light.getAnimations())anim.currentTime=0;
 }
 for(const [id,el] of Object.entries(pinEls))el.classList.toggle("quest-next",id===next);
 $("where-now").innerHTML=(current?'<p class="way-you"><i class="wisp-dot" aria-hidden="true"></i>You’re at '+places[current][1]+'</p>':"")+
  '<a href="#arrive-'+next+'">'+cutOut(next,132,104)+'<span><small>Next on the golden path</small> <b>'+places[next][1]+'</b> <em>'+trail.invitation[next]+'</em> <u class="w-tool go">Walk there <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h13M12.500 6.500L18 12l-5.500 5.500"/></svg></u></span></a>';
 document.querySelectorAll("[data-place]").forEach(el=>{
  if(el.dataset.place===current)el.setAttribute("aria-current","location");
  else el.removeAttribute("aria-current");
 });
 for(const id in pinEls){pinEls[id].classList.toggle("mist",isMist(id));pinEls[id].classList.toggle("visited",visited.has(id))}
 for(const id in chipEls){chipEls[id].classList.toggle("mist",isMist(id));chipEls[id].classList.toggle("visited",visited.has(id))}
 // Twelve shader slots, one per discoverable stop. The Tree never needs a slot.
 for(const el of [...Object.values(pinEls),...Object.values(chipEls)]){
  const id=el.dataset.place;
  if(!el.dataset.baseDescription)el.dataset.baseDescription=el.getAttribute('aria-description')||'';
  el.setAttribute('aria-description',(visited.has(id)?'Visited. ':id==='self'?'Starting tree. ':'Not yet visited. ')+el.dataset.baseDescription);
 }
 worldBox.classList.toggle('clear-view',clearView);
 $("mist-clear").setAttribute('aria-pressed',String(clearView));
 $("mist-clear").querySelector('span').textContent=clearView?' · On':' · Off';
 world?.setMist(trail.loop.filter(id=>id!=="self").map(id=>({id,amount:!clearView&&isMist(id)?(world===flat?1:.32):0})));
 flat?.way(wayOnPage(),next,current);
}
function positionPins(){
 if(!world)return;const w=worldBox.clientWidth,h=worldBox.clientHeight;
 $("find-me").hidden=!world.zoomed;
 // on the book, every name is a paper tag at the foot of its cut-out
 if(world===flat){
  worldBox.classList.toggle("small",world.small);
  for(const id in pinEls){
   const s=world.project(id),el=pinEls[id],seen=s.x>4&&s.x<w-4&&s.y>4&&s.y<h-4;
   el.hidden=false;el.style.transform="translate3d("+s.x.toFixed(1)+"px,"+s.y.toFixed(1)+"px,0) translate(-50%,-50%)";
   if(el.tabIndex!==(seen?0:-1))el.tabIndex=seen?0:-1;
  }
  const top=world.crown(here),mark=$("w-here");
  mark.hidden=false;mark.style.transform="translate3d("+top.x.toFixed(1)+"px,"+(top.y+7).toFixed(1)+"px,0) translate(-50%,-100%)";
  return;
 }
 const pins=[];
 for(const id in pinEls){
  const s=world.project(id),el=pinEls[id];
  const hidden=!s?.on||s.x < -w||s.x>2*w||s.y < -h||s.y>2*h;
  if(el.hidden!==hidden)el.hidden=hidden;
  if(el.hidden)continue;
  const label=el.querySelector("b");
  pins.push({id,el,s,size:[label.offsetWidth,label.offsetHeight]});
 }
 for(const p of pins){
  const {id,el,s}=p;
  el.style.transform="translate3d("+s.x.toFixed(1)+"px,"+s.y.toFixed(1)+"px,0) translate(-50%,-50%)";
  p.bounds=paintRim(id,el,s);
  const {l,t,r,b}=p.bounds;
  const onScreen=r>0&&l<w&&b>0&&t<h;
  if(el.tabIndex!==(onScreen?0:-1))el.tabIndex=onScreen?0:-1;
 }
 placeNames(pins,w,h);
 // Project the painted trail with the same camera as the lanterns, including during zoom.

 const line=trail.path(here,id=>world.project(id),(x,y)=>world.projectPct(x,y));
 for(const key of ["lantern-shadow","lantern-next","lantern-glow"]){
  const path=$(key);if(path.getAttribute("d")!==line)path.setAttribute("d",line);
 }
}
function setZoomUI(z){$("overview").setAttribute("aria-pressed",String(world?.whole??!z));$("zoom").setAttribute("aria-pressed",String(z))}
$("overview").onclick=async()=>{const seen=world?.overview(reduce.matches?1:760,true);$("overview").setAttribute("aria-pressed","true");$("zoom").setAttribute("aria-pressed","false");await seen;setZoomUI(world.zoomed)};
$("zoom").onclick=()=>{world?.closer(reduce.matches?1:760,here!=="door"?here:"self");setZoomUI(true)};
$("find-me").onclick=$("zoom").onclick;

/* ---------------------------------------------------------- full-screen scene */
const loc=$("location"),layers=[$("w-layer-a"),$("w-layer-b")];let front=0,active=null,stage="map",activeObject=null,walking=false;
function cover(img,nw,nh,focus,over=1){
 const W=$("scene").clientWidth,H=$("scene").clientHeight,s=Math.max(W/nw,H/nh),w=nw*s,h=nh*s;
 const fx=focus?focus[0]/100:.5,fy=focus?focus[1]/100:.5;
 const left=Math.min(0,Math.max(W-w,W/2-w*fx)),top=Math.min(0,Math.max(H-h,H/2-h*fy));
 const box={left:left-w*(over-1)*.5,top:top-h*(over-1)*.55,w:w*over,h:h*over};if(img)place(img,box);return box}
const place=(el,b)=>{el.style.left=b.left+"px";el.style.top=b.top+"px";el.style.width=b.w+"px";el.style.height=b.h+"px"};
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
 "room-oracle":["oracle","Meet Dani","Dani sits amid moonflowers at her woodland reading table.","Settle in at the table, then draw a card when you’re ready."],
 "room-water":["water","Meet Dani","Dani and a tiny winged Lumina sit beside the moonlit springs.","Dani tends this corner of the Garden. Stay by the spring or explore her sessions."],
 "room-moon":["moon","Meet Sparky","A tiny golden dragon meets Dani and Lumina among the moonflowers.","Sparky has other plans for his first lesson."],
 "room-library":["library","Sparky’s bookmark heist","Lumina rides a golden dragon through the bookshelves.","One missing bookmark. One rather suspicious dragon."],
 "room-intuition":["intuition","The owl at the other end","A small owl peers down from the end of a telescope under a full moon.","The telescope was looking for a constellation. The owl was looking for a perch."]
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
function prefetch(id){if(!places[id])return;load("art/"+pathArt(id)+".webp");load("art/"+roomArt(id)+".webp");
 if(id!=="atlas"&&world===globe)load("art/"+id+"-aerial.webp");if(window.GardenLayers?.on)for(const s of[pathArt(id),roomArt(id)])GardenLayers.files(s).forEach(load)}
function clearDepth(layer){layer._deep?.scene.remove();layer._deep?.box.remove();layer._deep=null;layer.classList.remove("deep")}
async function show(src,cls,focus,opts={}){
 const current=turn,root=document.documentElement;
 if(root.classList.contains("w-inside")){cls="kb";opts={...opts,now:false}} // its small copy is here already: it only comes into focus
 let i=await Promise.race([load(src),wait(opts.patience??220).then(()=>null)]),used=src;
 if(!i||!i.naturalWidth){i=await load(smallOf(src));used=smallOf(src)}
 if(current!==turn)return null;
 const next=layers[front^1],cur=layers[front];const img=next.querySelector("img");
 img.src=used;img.alt=opts.alt||"";next.className="w-layer";["--ox","--oy","--near"].forEach(k=>next.style.removeProperty(k));
 // a painting that has been parted into layers drifts gently: the layers lie over the painting, and both are drawn a
 // little larger than the window so their edges stay out of sight
 const scene=src.replace(/^art\/|\.webp$/g,""),deep=!!window.GardenLayers?.on&&GardenLayers.has(scene);
 next._nat=[i.naturalWidth||1440,i.naturalHeight||810,focus,deep?1.075:1];
 const box=cover(img,...next._nat);
 clearDepth(next);
 if(deep){
  const db=document.createElement("div");db.className="w-depth";place(db,box);next.append(db);next.classList.add("deep");
  const mine=next._deep={box:db,scene:GardenLayers.mount(db,scene,{over:1,at:focus?focus[0]+"% "+focus[1]+"%":"50% 50%"})};
  mine.scene.ready.then(ok=>{if(!ok&&next._deep===mine)clearDepth(next)});
 }
 placePortal(next,opts.portal,box,used);
 if(used!==src)load(src).then(f=>{if(f.naturalWidth&&img.getAttribute("src")===used){img.src=src;next.querySelector(".p-leaf")?.style.setProperty("background-image","url('"+src+"')")}});
 if(opts.now)next.style.transition="none";
 next.offsetWidth;next.classList.add("on",cls||"kb");if(opts.now)setTimeout(()=>next.style.transition="",60);cur.classList.remove("on");setTimeout(()=>{root.classList.remove("w-inside");if(!cur.classList.contains("on")){cur.className="w-layer";cur.querySelector(".w-pbox")?.remove();clearDepth(cur)}},1100);front^=1;return box}

/* painted portals: the entrance in the picture is the way in */
function placePortal(layer,id,box,src){
 layer.querySelector(".w-pbox")?.remove();const P=id&&portals[id];if(!P)return;
 const pb=document.createElement("div");pb.className="w-pbox";place(pb,box);
 const b=document.createElement("button");b.type="button";b.className="w-portal "+P.t;
 // a painted door only lines up with the layers at rest, so they settle while someone is at the door
 if(P.t==="door")for(const[on,off]of[["pointerenter","pointerleave"],["focus","blur"]]){b.addEventListener(on,()=>layer._deep?.scene.level());b.addEventListener(off,()=>{if(!portalBusy)layer._deep?.scene.level(false)})}
 b.style.cssText="--x:"+P.x+";--y:"+P.y+";--w:"+P.w+";--h:"+P.h;b.setAttribute("aria-label",places[id][5]);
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
 portalBusy=true;loc.classList.add("portal");L._deep?.scene.level(); // bring the layers to rest so the painted doorway lines up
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
function layoutSpots(box){
 const s=$("room-hotspots");
 s.style.left=box.left+"px";s.style.top=box.top+"px";s.style.width=box.w+"px";s.style.height=box.h+"px";
 // Keep edge markers in the initial crop. When the painting pans, its markers travel with it.
 s.style.setProperty("--crop-left",-box.left+"px");
 s.style.setProperty("--crop-right",($("scene").clientWidth-box.left)+"px");
}
function layoutScene(){const L=layers[front];if(!loc.hidden&&L._nat){const b=cover(L.querySelector("img"),...L._nat);if(stage==="room")layoutSpots(b);for(const el of[L.querySelector(".w-pbox"),L._deep?.box])if(el)place(el,b)}}
if(window.ResizeObserver)new ResizeObserver(layoutScene).observe($("scene"));else addEventListener("resize",layoutScene);
function focusFor(id,inside){const o=objects[id];if(!inside||!o)return approachSpot[id];const xs=o.map(x=>x[4]),ys=o.map(x=>x[5]);return[(Math.min(...xs)+Math.max(...xs))/2,(Math.min(...ys)+Math.max(...ys))/2]}

/* scene drag (when the painting is wider than the screen) */
(()=>{let d=null;const sc=$("scene");sc.addEventListener("pointerdown",e=>{if(e.target.closest("button,a")||portalBusy)return;const L=layers[front];const img=L.querySelector("img");d={x:e.clientX,l:parseFloat(img.style.left)||0,w:parseFloat(img.style.width)||innerWidth}});
 addEventListener("pointermove",e=>{if(!d)return;const L=layers[front],img=L.querySelector("img");const nl=Math.min(0,Math.max(sc.clientWidth-d.w,d.l+e.clientX-d.x));img.style.left=nl+"px";for(const el of[L.querySelector(".w-pbox"),L._deep?.box])if(el)el.style.left=nl+"px";if(stage==="room")$("room-hotspots").style.left=nl+"px"});addEventListener("pointerup",()=>d=null)})();

function act(destination,label,control){
 if(!active)return;const from="?from="+encodeURIComponent(active[0]);
 const go=h=>{G.go?G.go(h):location.href=h};
 if(destination==="downstream"||destination==="upstream")return travel(destination==="downstream"?"cove":"water");
 if(destination.startsWith("cove:"))return go("cove.html#"+destination.split(":")[1]);
 if(destination==="grove")return go("index.html#grove");
 if(destination==="shore-moon"||destination==="shore-oracle")return travel(destination.slice(6));
 if(destination==="campfire")return go("campfire.html"+from);
 if(destination==="observatory:notes")return go("observatory.html#observation-notes");
 if(destination==="amanda")return go("observatory.html#ask-amanda");
 if(destination==="observatory")return go("observatory.html");
 if(destination==="moonstone-walk")return go("moonstone-walk.html");
 if(destination==="labyrinth-trials")return go("labyrinth-trials.html");
 if(destination.startsWith("labyrinth"))return go("labyrinth.html"+(destination.includes(":")?"#symbol-table":""));
 if(destination==="reading")return go("explore.html"+from+"#reading");
 if(destination==="house-3d")return go("world/fairy.html");
 if(destination==="fairy-house")return go("fairy-house.html");
 if(destination==="intention-plot")return go("intentions.html#plots");
 if(destination==="mira"){location.href="mira.html";return};
 if(destination==="daily")return go("tending.html");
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
 const href=roomPractice?"room-practice.html?practice="+encodeURIComponent(option):"explore.html?"+q+"#"+section;q.set("embed","1");
 const frameHref=roomPractice?href+"&embed=1":"explore.html?"+q+"#"+section;
 $("activity").hidden=false;$("activity-title").textContent=label;$("activity-frame").title=label;$("activity-frame").src=frameHref;$("practice-link").hidden=false;$("practice-link").href=href;
 $("activity-title").focus({preventScroll:true});G.sound.ui("open");
}
function dismissActivity(restore){if(restore)window.PoolBlooms.paint();const prior=activeObject;activeObject=null;$("activity").hidden=true;$("activity-frame").removeAttribute("src");$("practice-link").hidden=true;document.querySelectorAll(".room-object-active").forEach(n=>n.classList.remove("room-object-active"));if(restore&&prior?.isConnected)prior.focus({preventScroll:true})}
$("activity-close").onclick=()=>dismissActivity(true);
$("activity").addEventListener("keydown",e=>{if(e.key==="Escape")dismissActivity(true)});

// what an object shows: a drawn icon (ui/quest-icons.js), or the portrait of whoever is there
const sign=s=>s.includes("/")?'<i class="w-face" aria-hidden="true" style="background-image:url('+s+')"></i>':'<i aria-hidden="true">'+(ICO[s]||GardenIcons.svg(s))+"</i>";
function drawObjects(id){
 const spots=$("room-hotspots"),key=$("room-key");spots.replaceChildren();key.replaceChildren();
 objects[id].forEach(([noun,label,href,symbol,x,y],i)=>{
  const spot=document.createElement("button");spot.type="button";spot.className="w-spot";spot.dataset.roomObject=noun;spot.style.setProperty("--x",x);spot.style.setProperty("--y",y);spot.style.setProperty("--dl",(.5+i*.25)+"s");spot.setAttribute("aria-label",noun+": "+label);spot.innerHTML=sign(symbol)+"<span>"+noun+"</span>";
  spot.onclick=()=>act(href,label,spot);
  const c=document.createElement("button");c.type="button";c.className="w-obj";c.dataset.roomObject=noun;c.innerHTML=sign(symbol)+"<span><b>"+noun+"</b><small>"+label+"</small></span>";c.onclick=()=>act(href,label,c);
  c.addEventListener("pointerenter",()=>spot.classList.add("room-object-active"));c.addEventListener("pointerleave",()=>{if(activeObject!==c)spot.classList.remove("room-object-active")});
  spots.append(spot);key.append(c);
 });
}

const ico=d=>'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+d+'"/></svg>',ICO={back:ico("M15 5l-7 7 7 7"),left:ico("M19 12H5.6M11.2 6.4 5.6 12l5.6 5.6"),right:ico("M5 12h13.4M12.8 6.4l5.6 5.6-5.6 5.6"),cube:ico("M12 2.5l8.5 4.75v9.5L12 21.5l-8.5-4.75v-9.5zM12 12l8.5-4.75M12 12v9.5M12 12L3.5 7.25")};
function setRoomLinks(id){
 document.body.dataset.placeId=id;
 window.dispatchEvent(new Event("garden:look"));
 $("field-book").scrollTop=0;
 $("return-entry").innerHTML=ICO.back+(stage==="room"?"Entrance":"Map");
 const host=$("host-dani");
 host.hidden=!(stage==="room"&&["water","oracle"].includes(id));
 if(!host.hidden){
  const spring=id==="water";
  host.href=spring?"services.html?from=water":"explore.html?from=oracle#reading";
  host.querySelector("span").textContent=spring?"Dani · Sessions":"Dani · Cards";
 }
 const n=trail.loop.indexOf(id);
 $("stage-cut").innerHTML=n<0?"":cutOut(id,150,104);
 $("location-stage").textContent=(n<0?"Your field book":"Stop "+(n+1)+" of "+trail.loop.length)+(stage==="arrive"?" · Entrance":"");
 const back=$("walk-back"),on=$("walk-on");
 const a=n>=0?trail.adjacent(id,-1):"library",b=n>=0?trail.adjacent(id,1):"self";
 back.href="#arrive-"+a;on.href="#arrive-"+b;
 back.innerHTML="<small>"+ICO.left+"Walk back</small>"+places[a][1];
 on.innerHTML="<small>Walk on"+ICO.right+"</small>"+places[b][1];
 const quick=$("location-quick");quick.hidden=!["water","library","self"].includes(id);if(id==="water"){quick.href="services.html?from=water";quick.textContent="Sessions & booking"}else if(id==="library"){quick.href="explore.html?from=library#library";quick.textContent="Free resources"}else if(id==="self"){quick.href="intention-walk.html";quick.textContent="Walk the Intention Garden"}
 const in3d=$("location-3d");in3d.hidden=!worlds[id];if(worlds[id]){in3d.href="world/"+worlds[id]+".html";in3d.innerHTML=(id==="self"?"Walk in 3D":"Enter 3D")+ICO.cube}
}
async function enterPlace(id,{walk=false}={}){
 const current=turn,p=places[id],now=loc.hidden;active=p;stage="arrive"; // now: straight from the map, so only the page itself fades in
 loc.hidden=false;loc.className="w-loc arrive";$("map").hidden=true;prefetch(id);
 $("location-stage").textContent="Entrance";$("location-title").textContent=p[1];$("location-copy").textContent=p[3];$("location-note").textContent=p[4];$("location-note").hidden=false;
 $("midnight-gate")?.remove();
 if(id==="intuition"){
  const gate=document.createElement("a");
  gate.id="midnight-gate";gate.className="button";
  gate.href="observatory.html?from=gate#ask-amanda";
  gate.textContent="☾ Midnight Gate · Meet Amanda";
  $("scene-main").after(gate);
 }
 $("scene-main").textContent=p[5];$("entrance-actions").hidden=false;$("w-objects").hidden=true;$("room-hotspots").hidden=true;
 $("return-map").hidden=false;
 setRoomLinks(id);
 dismissActivity();G.sound.scene(scenes[id],id);G.lumina.set([lumina[id][0],lumina[id][1],["map.html","grove:aerial","Back to the whole map","See every place at once."]]);
 if(walk&&!reduce.matches&&id!=="atlas"){await show("art/"+id+"-aerial.webp","aerial",null,{patience:120});await wait(390)}
 if(active!==p||current!==turn)return;
 await show("art/"+pathArt(id)+".webp","rise",approachSpot[id],{alt:p[1]+" viewed from the approaching path",portal:id,now});
 if(current!==turn)return;
 world?.pause(true);
 $("location-title").focus({preventScroll:true});
}
async function enterRoom(id,{animate=true}={}){
 const current=turn,p=places[id];active=p;dismissActivity();$("room-hotspots").hidden=true;
 if(animate&&stage==="arrive"&&!reduce.matches&&!skipZoom){const L=layers[front],img=L.querySelector("img"),[ax,ay]=approachSpot[id];L.style.setProperty("--ox",ax+"%");L.style.setProperty("--oy",ay+"%");L.classList.remove("kb","rise");L.classList.add("zoom");L._deep?.scene.walk(1050);
  const f=$("w-flash"),b=img.getBoundingClientRect();f.style.setProperty("--fx",(b.left+b.width*ax/100)+"px");f.style.setProperty("--fy",(b.top+b.height*ay/100)+"px");f.classList.remove("go");f.offsetWidth;f.classList.add("go");G.sound.ui("whoosh");
  await new Promise(r=>setTimeout(r,720))}
 if(current!==turn)return;
 skipZoom=false;loc.classList.remove("portal");
 stage="room";loc.hidden=false;loc.className="w-loc room";$("map").hidden=true;
 $("location-stage").textContent="Inside";$("location-title").textContent=p[1];$("location-copy").textContent=roomPurpose[id]||"Look for a soft glow, or choose from the list.";$("location-note").hidden=true;
 $("entrance-actions").hidden=true;$("w-objects").hidden=false;$("return-map").hidden=false;
 remember(id);if(doorstep[id]&&trail.loop.includes(id)){here=id;try{sessionStorage.setItem("garden-map-here",id)}catch{}}
 setRoomLinks(id);drawObjects(id);G.sound.scene(scenes[id],id);G.sound.ui("arrive");G.lumina.set([lumina[id][0],lumina[id][1],["map.html","grove:aerial","Back to the whole map","See every place at once."]]);
 const asset=roomArt(id);
 const box=await show("art/"+asset+".webp","rise",focusFor(id,true),{alt:id==="crypt"?"A hooded stone goddess holds a glowing amethyst flower beside a seam in the wall.":p[1]+" illustrated space with interactive objects"});
 if(!box||current!==turn)return;
 layoutSpots(box);$("room-hotspots").hidden=false;if(id==="pool")window.PoolBlooms.paint();world?.pause(true);$("location-title").focus({preventScroll:true});
}
$("scene-main").onclick=()=>{if(active)openPortal(active[0])};

let turn=0;
let firstFlight=true,flight=null;
function route(){
 flight?.cancel();
 turn++;portalBusy=false;walking=false;
 worldBox.classList.remove("flying","following");
 document.body.classList.remove("w-intro-play");
 $("map").inert=false;
 if(location.hash==="#walk"){
  if(params.get("mode")==="3d"){location.replace("world/index.html");return}
  history.replaceState(history.state,"","#map");
 }
 const m=location.hash.slice(1).match(/^(arrive|room)-([a-z]+)$/),id=m?.[2];
 // Preserve the arch's skippable flight on a fresh painted entry only.
 const treeFlight=params.get("from")==="door"&&m?.[1]==="room"&&id==="self"&&firstFlight&&!reduce.matches;
 const target=Object.hasOwn(places,id)&&!treeFlight;
 setCohesionScene(target?m[1]+"-"+id:null);
 $("map").hidden=target;
 if(target)document.documentElement.style.setProperty("--first-at",focusFor(id,m[1]==="room").map(v=>v.toFixed(1)+"%").join(" "));
 else document.documentElement.classList.remove("w-inside");
 worldBox.inert=!!(target);
 worldBox.setAttribute("aria-hidden",String(worldBox.inert));
 world?.pause(target);
 // the first look at the map in a visit opens the book from its cover; after that it already lies open
 if(firstFlight&&!treeFlight){let first=!target;try{first&&=!sessionStorage.getItem("garden-map-opened");if(!target)sessionStorage.setItem("garden-map-opened","1")}catch{}flat.open(first)}
 const left=stage!=="map"&&active?active[0]:null;
 if(target){
  const via=walkFrom===id;walkFrom=null;
  return m[1]==="arrive"?enterPlace(id,{walk:via&&world!==flat}):enterRoom(id,{animate:stage==="arrive"&&active?.[0]===id});
 }
 active=null;stage="map";dismissActivity();
 if(left&&!reduce.matches){loc.classList.add("leaving");setTimeout(()=>{if(stage==="map")loc.hidden=true},450)}else loc.hidden=true;
 document.body.dataset.placeId="";
 window.dispatchEvent(new Event("garden:look"));
 G.sound.scene("map");
 G.lumina.set(mapSay);
 refreshProgress();syncMist();setZoomUI(false);positionPins();
 firstFlight=false;
 // the map opens on the book; 3D is one tap away (or ?3d in the address)
 const auto3D=params.has("3d")&&!$("terrain").hidden&&!params.has("flat")&&!reduce.matches&&!navigator.connection?.saveData;
 if(treeFlight)descend(turn,auto3D,true);
 else{
  if(left&&world===flat&&pinEls[left]&&!reduce.matches)world.fromPlace(left);else if(!world.opening)world.overview(1);
  if(auto3D&&!globe)terrain(true);
 }
 if(!flight)$("map-heading").focus({preventScroll:true});
}
let walkFrom=null;
async function travel(id){
 if(walking)return;
 const current=turn;walking=true;world?.hover(null);G.sound.ui("whoosh");prefetch(id);
 if(world&&!reduce.matches){
  worldBox.classList.toggle("following",$("lantern-glow").dataset.to===id);
  worldBox.classList.add("flying");
  // over the book, the painting we are flying to is ready before it takes the place of its cut-out
  if(world===flat)await Promise.all([world.flyTo(id,860),Promise.race([load("art/"+pathArt(id)+".webp"),wait(1500)])]);
  else await Promise.race([world.flyTo(id,490),wait(560)]);
 }
 if(current!==turn)return;
 walkFrom=id;location.hash="arrive-"+id;walking=false;
}
// Follow the same painted path whether travelling via the outline or the legend.
$("where-now").addEventListener("click",e=>{
 if(!e.target.closest("a")||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey||e.button)return;
 e.preventDefault();travel($("lantern-glow").dataset.to);
});
$("return-map").onclick=()=>{location.hash="map"};
$("return-entry").onclick=()=>{
 if(!$("activity").hidden){dismissActivity(true);return}
 if(stage==="room"&&active){location.hash="arrive-"+active[0];return}
 if(params.get("from")==="quest"){location.href="quests.html";return}
 location.hash="map";
};
const mapHelp=$("map-help"),helpToggle=$("map-help-toggle"),helpCopy=$("map-help-copy");
$("mist-clear").onclick=()=>{
 clearView=!clearView;
 try{localStorage.setItem('garden-clear-map-v1',clearView?'yes':'no')}catch{}
 syncMist();
};
if(mapHelp&&helpToggle&&helpCopy){
 const showHelp=open=>{helpCopy.hidden=!open;helpToggle.setAttribute("aria-expanded",String(open))};
 mapHelp.addEventListener("pointerenter",e=>{if(e.pointerType==="mouse")showHelp(true)});
 mapHelp.addEventListener("pointerleave",e=>{if(e.pointerType==="mouse")showHelp(false)});
 let input="";
 helpToggle.addEventListener("pointerdown",e=>{input=e.pointerType});
 helpToggle.addEventListener("click",e=>showHelp(e.detail>0&&input==="mouse"?true:helpCopy.hidden));
 mapHelp.addEventListener("focusout",e=>{if(!mapHelp.contains(e.relatedTarget)&&!mapHelp.matches(":hover"))showHelp(false)});
 document.addEventListener("pointerdown",e=>{if(!mapHelp.contains(e.target))showHelp(false)},{capture:true,passive:true});
 worldBox.addEventListener("wheel",()=>showHelp(false),{passive:true});
 addEventListener("hashchange",()=>showHelp(false));
 document.addEventListener("keydown",e=>{if(e.key==="Escape"&&!helpCopy.hidden){helpToggle.focus();showHelp(false)}});
}
document.addEventListener("keydown",e=>{
 if(e.key==="Escape"&&flight){e.preventDefault();flight.skip();return}
 if(e.key!=="Escape"||document.querySelector("#g-menu.open,#g-guide.open,#g-welcome"))return;
 if(!$("activity").hidden){dismissActivity(true);return}
 if(stage!=="map")location.hash="map";
});

/* The pop-up book is there at once. The optional relief view can load independently. */
let flat,globe,loading=false;
function attach(view){
 const keepClose=world?.zoomed;
 if(world){world.onframe=null;world.onzoom=null;world.pause(true)}
 world=view;
 worldBox.classList.toggle("gl",view===globe);
 $("terrain").setAttribute("aria-pressed",String(view===globe));
 $("terrain").textContent=view===globe?"2D":"3D";
 for(const id in pinEls)pinEls[id].querySelector("b").removeAttribute("style");
 world.onframe=positionPins;world.onzoom=setZoomUI;
 world.pause(stage!=="map");
 if(!flight){
  if(keepClose)world.closer(1,here!=="door"?here:"self");
  else if(!world.opening)world.overview(1);
 }
 syncMist();positionPins();setZoomUI(world.zoomed);
}
const skipFlight=$("skip-flight");
skipFlight.onclick=()=>flight?.skip();
reduce.addEventListener("change",()=>{if(reduce.matches)flight?.skip()});
async function descend(entry,auto3D,tree=false){
 const map=$("map"),body=document.body;
 const run=flight={skip:()=>finish(true),cancel:()=>finish(false)};
 const current=()=>flight===run&&entry===turn;
 function finish(complete){
  if(!current())return;
  flight=null;
  body.classList.remove("w-intro-play");
  worldBox.classList.remove("flying","following");
  map.inert=worldBox.inert=false;
  skipFlight.hidden=true;
  world.land();
  if(!complete)return;
  if(tree){
   world.pause(true);worldBox.inert=true;worldBox.setAttribute("aria-hidden","true");
   setCohesionScene("room-self");
   enterRoom("self",{animate:false});
  }else{
   positionPins();setZoomUI(false);
   $("map-heading").focus({preventScroll:true});
  }
 }
 body.classList.add("w-intro-play");
 worldBox.classList.add("flying");
 map.inert=worldBox.inert=true;
 skipFlight.hidden=false;skipFlight.focus({preventScroll:true});
 try{
  let preparing=true;
  const ready=auto3D&&!globe?terrain(true,()=>preparing&&current()):Promise.resolve();
  await Promise.race([ready,wait(1200)]);
  preparing=false;
  if(!current())return;
  await world.intro(3400);
  if(current()&&tree){
   await wait(280);
   if(current())await world.flyTo("self",620);
  }
 }finally{finish(true)}
}
async function terrain(automatic=false,canAttach=()=>true){
 if(loading||automatic&&globe)return;
 if(globe){attach(world===flat?globe:flat);return}
 loading=true;
 const button=$("terrain");button.disabled=true;button.textContent="…";
 try{
  const cfg=window.gardenMap;
  const mod=await import(new URL("ui/world3d.js?v=coast-labels1",document.baseURI).href);
  globe=await mod.createWorld({texture:cfg.image,referenceTexture:cfg.referenceImage,referencePlaces:cfg.referencePlaces,
   canvas:$("w-gl"),container:worldBox,places:trail.loop.map(id=>({id,x:places[id][8],y:places[id][9]}))});
  if(!walking&&stage==="map"&&(!automatic||!world.zoomed)&&canAttach())attach(globe);
  else{globe.pause(true);button.textContent="3D"}
 }catch(err){
  console.warn("Relief view unavailable",err);button.hidden=true;
  if(!automatic)G.toast?.("The painted map is ready. This browser couldn’t open the 3D view.");
 }finally{loading=false;button.disabled=false}
}
function boot(){
 buildPins();flat=GardenPopbook(worldBox,{tags,pick:travel,over:lightOne});attach(flat);
 $("terrain").onclick=()=>terrain();
 if(location.protocol==="file:")$("terrain").hidden=true;
 addEventListener("hashchange",route);
 document.fonts?.ready.then(positionPins);
 route();
}
function restoreMap(){
 refreshProgress();
 if(stage==="map"){syncMist();positionPins()}
}
addEventListener("storage",e=>{if(e.key===visitedKey||e.key===null)restoreMap()});
addEventListener("pageshow",e=>{
 if(!e.persisted)return;
 restoreMap();
 if(stage==="map"&&!document.body.classList.contains("w-intro-play")){world?.overview(1);setZoomUI(false)}
});
boot();
})();
