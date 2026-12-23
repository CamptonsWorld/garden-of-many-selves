(()=>{
"use strict";
try{const k="garden-visited-places-v1",v=JSON.parse(localStorage.getItem(k)||"[]");if(Array.isArray(v)&&!v.includes("campfire"))localStorage.setItem(k,JSON.stringify([...v,"campfire"]));}catch{}
const get=id=>document.getElementById(id);
try{sessionStorage.setItem("garden-map-here","campfire")}catch{}
const space=get("fireplace"),canvas=get("embers"),pen=canvas.getContext("2d"),motion=matchMedia("(prefers-reduced-motion: reduce)");
const start=new URLSearchParams(location.search).get("from");
// Only return to known Garden rooms. Never take a URL from a query parameter.
const rooms={campfire:"the clearing",oracle:"Oracle Nook",moon:"Moon Garden",grove:"Quiet Grove",intuition:"Observatory"};
const worlds={cove:"The Cove Community",index:"Tree of Self",moon:"Moon Garden",grove:"Quiet Grove",oracle:"Oracle Nook",pool:"Reflection Pool",observatory:"Observatory",water:"Healing Waters",sun:"Sun Terrace",library:"Wisdom Library",atlas:"Personal Atlas",crypt:"Shadow Crypt",labyrinth:"Labyrinth"};
const world=start?.startsWith("world-")?start.slice(6):"";
const inWorld=Object.hasOwn(worlds,world);
const via=inWorld||Object.hasOwn(rooms,start)?"&via="+encodeURIComponent(start):"";
if(via){
 get("return").href=inWorld?"world/"+world+".html":"map.html#room-"+start;
 get("return").querySelector("span").textContent="Back to "+(inWorld?worlds[world]:rooms[start]);
}
if(start==="trail" || (start?.startsWith("trail-") && window.GardenTrail?.loop.includes(start.slice(6)))){
 get("return").href="trail.html"+(start==="trail"?"#campfire":"#"+start.slice(6));
 get("return").querySelector("span").textContent="Back to the Trail";
}
get("return").setAttribute("aria-label",get("return").textContent);
const skyButtons=[...document.querySelectorAll("[data-sky]")];
const constellations=[
 [[9,53],[32,21],[62,62],[82,30],[115,71],[139,38],[82,30],[32,21]],
 [[15,32],[41,70],[105,70],[131,32],[76,49],[15,32],[73,10],[131,32]],
 [[10,65],[42,42],[83,49],[106,20],[141,28],[113,71],[83,49]]
];
for(const [i,button] of skyButtons.entries()){
 const path=constellations[i];
 const shape=button.querySelector("svg");
 shape.innerHTML='<polyline points="'+path.map(p=>p.join(",")).join(" ")+'"/>'+
 path.map(([x,y],k)=>'<circle cx="'+x+'" cy="'+y+'" r="'+((k+i)%3===0?3:2.1)+'" style="animation-delay:-'+(k*.76)+'s"/>').join("")+
 path.filter((p,k)=>(k+i)%3===0).map(([x,y])=>'<path transform="translate('+x+' '+y+')" d="M0-9 Q1 -1 7 0 Q1 1 0 9 Q-1 1 -7 0 Q-1 -1 0 -9"/>').join("");
 button.onclick=()=>meet(i);
}
// The entire painting stays in frame. Extend the night above the lake on a phone.
let width,height,fireY,artHeight,artTop,raf,lastTime=0;
const stars=Array.from({length:360},()=>[Math.random(),Math.random(),Math.random()*.85+.3,Math.random()*6.28]);
const sparks=Array.from({length:58},()=>[Math.random(),.12+Math.random()*.23,Math.random()-.5,Math.random()*1.3+.4]);
function size(){
 width=space.clientWidth;height=space.clientHeight;
 const dpr=Math.min(2,devicePixelRatio||1);
 canvas.width=Math.round(width*dpr);canvas.height=Math.round(height*dpr);
 pen.setTransform(dpr,0,0,dpr,0,0);
 artHeight=Math.min(height,width*9/16);
 artTop=artHeight===height?0:Math.min(height-artHeight,Math.max(0,height*.615-artHeight*.63));
 if(width<=750)artTop=Math.max(0,Math.min(height-artHeight-120,artTop));
 fireY=artTop+artHeight*.63;
 space.style.setProperty("--art-w",Math.min(width,artHeight*16/9)+"px");
 space.style.setProperty("--art-top",artTop+"px");space.style.setProperty("--art-h",artHeight+"px");
 space.style.setProperty("--fire-y",fireY+"px");
 draw(0);
}
function draw(t){
 pen.clearRect(0,0,width,height);
 for(const [x,y,r,a] of stars){
  pen.globalAlpha=(.55+.32*Math.sin(a+t*.00074))*(artTop?1:.62);
  pen.fillStyle="#d7ecff";pen.beginPath();pen.arc(x*width,y*(artTop+artHeight*.375),r,0,Math.PI*2);pen.fill();
 }
 pen.globalCompositeOperation="lighter";
 for(const [offset,reach,drift,r] of sparks){
  const f=(offset+t*(.00024+offset*.00022))%1;
  const x=width*.5+artHeight*(drift*(.088+.07*f)+.009*Math.sin(t*.004+offset*59));
  const y=fireY+artHeight*(.08-f*reach);
  pen.globalAlpha=Math.sin(Math.PI*f)*.88;
  pen.fillStyle="#ff9938";pen.beginPath();pen.ellipse(x,y,r*.66,r*1.45,.15,0,Math.PI*2);pen.fill();
 }
 pen.globalAlpha=1;pen.globalCompositeOperation="source-over";
}
function frame(t){if(t-lastTime>40){draw(t);lastTime=t;}raf=requestAnimationFrame(frame);}
function animate(){
 cancelAnimationFrame(raf);
 if(motion.matches||document.hidden){draw(0);return;}
 raf=requestAnimationFrame(frame);
}
size();animate();window.addEventListener("resize",size);motion.addEventListener("change",animate);
// WebKit can run deferred scripts before the final phone layout settles.
// Keep the painted fire, its embers and the roasting controls aligned.
function fitClearing(){
 if(space.clientWidth!==width||space.clientHeight!==height)size();
}
window.addEventListener("load",fitClearing,{once:true});
if("ResizeObserver" in window)new ResizeObserver(fitClearing).observe(space);
document.addEventListener("visibilitychange",animate);
function quiet(on){
 space.classList.toggle("still",on);get("quiet").setAttribute("aria-pressed",String(on));
 get("resume").hidden=!on;(on?get("resume"):get("quiet")).focus({preventScroll:true});
}
get("quiet").onclick=()=>quiet(true);get("resume").onclick=()=>quiet(false);
let delay=0;
function notify(note){clearTimeout(delay);get("message").textContent=note;delay=setTimeout(()=>get("message").textContent="",3400);}
// Toast both sides independently. The colder side is exposed on each turn.
let timer,side=0,heat=[0,0],previous=0;
const stick=get("stick"),roasting=get("roasting");
function cook(){
 const now=performance.now(),dt=Math.min(250,now-previous);previous=now;
 if(!document.hidden&&!story.open&&!space.classList.contains("still"))heat[side]=Math.min(1,heat[side]+dt/12000);
 const temp=heat[side];
 get("tan").setAttribute("opacity",String(temp));
 get("progress").style.transform="scaleX("+temp+")";
 const label=temp<.22?"Soft and warm":temp<.52?"Lightly toasted":temp<.82?"Golden brown":"Extra toasty";
 const line=(side?"Second":"First")+" side · "+label;
 if(get("toast-label").textContent!==line)get("toast-label").textContent=line;
}
function putAway(eat){
 clearInterval(timer);roasting.hidden=stick.hidden=true;
 if(eat)notify(Math.min(...heat)>.48?"Golden all around. Save room for another.":Math.max(...heat)>.8?"A smoky little crunch, then a soft middle.":"Warm sugar and a little starlight.");
 get("roast").focus({preventScroll:true});
}
get("roast").onclick=()=>{
 clearTimeout(delay);get("message").textContent="";
 side=0;heat=[0,0];stick.classList.remove("turned");
 roasting.hidden=stick.hidden=false;previous=performance.now();cook();timer=setInterval(cook,140);
 get("turn").focus({preventScroll:true});
};
get("turn").onclick=()=>{side=1-side;stick.classList.toggle("turned",!!side);cook();};
get("put-away").onclick=()=>putAway(false);get("eat").onclick=()=>putAway(true);
const story=get("story");
get("close").onclick=()=>story.close();
story.onclick=e=>{if(e.target===story)story.close();};
document.addEventListener("keydown",e=>{
 if(e.key!=="Escape"||story.open)return;
 if(space.classList.contains("still"))quiet(false);
 else if(!roasting.hidden)putAway(false);
});
function tell(byline,title,lines,options,caption="",image=null){
 const portrait=get("portrait"),passage=get("passage"),choices=get("choices");
 story.classList.toggle("prose",image!==null);portrait.hidden=image===null;
 portrait.style.setProperty("--index",[0,50,100][image]+"%");
 get("byline").textContent=byline;get("story-title").textContent=title;
 passage.replaceChildren();choices.replaceChildren();
 for(const text of lines){const p=document.createElement("p");p.textContent=text;passage.append(p);}
 for(const [label,action] of options){
  const btn=document.createElement(typeof action==="string"?"a":"button");
  btn.textContent=label;
  if(typeof action==="string")btn.href=action;else btn.onclick=action;
  choices.append(btn);
 }
 get("caption").textContent=caption;
 if(!story.open)story.showModal();
 story.scrollTop=0;get("story-title").focus({preventScroll:true});
}
const home=()=>story.close();
const ancestors=[
 ["The Weaver","She draws a length of gold through a frayed cuff. “I saved a scrap from every coat my children outgrew. See this little bit of blue? That was a whole winter once.”","What ordinary object carries a whole season of your life?",
 "“Some stitches hold better when you leave a little give.” She loops the thread loosely over one finger.","What would you like to carry forward, and where could you leave yourself more room?"],
 ["The Hearthkeeper","He sets a clay cup on the stone between you. “When someone arrived late, my father always asked if they had eaten. The story could wait until the soup was warm.”","What small kindness has made you feel at home?",
 "He nudges a log into the center of the fire. “I still make enough for one more bowl.”","Whose welcome lives on in the way you care for others? How might you offer some of it to yourself?"],
 ["The Wayfinder","She holds her brass ring up to the sky. “A star can tell you which way is north. It took me half a lifetime to realize I was allowed to go west.”","When have you changed direction and felt more like yourself?",
 "The ring comes to rest in her lap. “On cloudy nights, I used to ask a friend to walk as far as the bend with me.”","Who would you choose for the next bend? What would you like to ask them?"]
];
function meet(i,more=false){
 const [name,scene,q,second,other]=ancestors[i];
 tell("Ancestors beyond the Ages",name,more?[second,other]:[scene,q],
  [more?["Visit "+ancestors[(i+1)%3][0],()=>meet((i+1)%3)]:["Stay a little longer",()=>meet(i,true)],["Return to the fire",home]],
  "An imagined fireside story. Bring to mind someone from your family or a person who helped shape you.",i);
}
get("dani").onclick=()=>tell("Oracle Nook","Divine with Dani",[
 "Let a question settle as you watch the flames. In the Oracle Nook, draw a card for a written reflection.",
 "What do you hear differently when you let the question change?"
],[["Draw one card","explore.html?from=campfire"+via+"#reading"],["Stay by the fire",home]],"");
const conversations=[
 ["Belonging","What part of yourself gets to come out around the people at this fire?","What’s the smallest thing someone does that tells you it’s safe to be that person?","What could we do to offer that welcome to the next person who sits down?"],
 ["Wonder","When did you last get so curious that you lost track of time?","What detail pulled you in first? Let the others tell you what caught their attention in your story.","If we had a free afternoon together, where would we go looking for that feeling?"],
 ["Change","Which version of you would be most surprised to see you here?","If that earlier self reached for a marshmallow, what story would you tell them while it toasted?","Which part of that story is still yours to write?"]
];
function lumina(){
 tell("Around the fire","Illuminate with Lumina",[
  "Take a question for yourself or pass it around the circle. Anyone can pass. The person who asks gets to listen first.",
  "What shall we talk about tonight?"
 ],[...conversations.map((item,i)=>[item[0],()=>talk(i,1)]),["Sit in silence",()=>{home();quiet(true); }]],
 "These are written conversation prompts. Nothing you say is recorded or sent.");
}
function talk(i,step){
 const [topic,...questions]=conversations[i];
 const q=questions[step-1],prompt="Have a thoughtful fireside conversation with me. Ask one question at a time, listen to my answer and build on it. Begin with this question: "+q;
 tell("Illuminate with Lumina",topic,[q],[
  step===3?["Choose another topic",lumina]:["Go a little deeper",()=>talk(i,step+1)],
  ["Copy a prompt for ChatGPT",async()=>{
   try{await navigator.clipboard.writeText(prompt);get("caption").textContent="Copied. Paste into your own ChatGPT conversation when you’re ready.";}
   catch{get("caption").textContent=prompt;}
  }],["Return to the fire",home]
 ],"Read it aloud, or continue in your own chat. The Garden doesn’t listen in.");
}
get("lumina").onclick=lumina;
get("spark").onclick=()=>tell("A secret in the sparks","Lumina",[
 "Four seats, a handful of stars, and a small message in the rising sparks. Listen with your eyes.",
 "·–··  ··–  ––  ··  –·  ·–"
],[["Follow the light",lumina],["Let it glow",home]],"The six groups spell Lumina in Morse code.");
})();
