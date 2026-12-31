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
// Simplified, illustrative star patterns, not a chart for a particular place or night.
// Astronomy references:
// https://science.nasa.gov/mission/hubble/science/explore-the-night-sky/hubble-messier-catalog/messier-45/
// https://science.nasa.gov/solar-system/skywatching/night-sky-network/spot-the-young-stars-of-the-hyades-and-pleiades/
// https://www.iau.org/static/public/constellations/pdf/ORI.pdf
// https://science.nasa.gov/resource/whats-up-september-2021/
// https://science.nasa.gov/solar-system/skywatching/night-sky-network/connecting-the-dots-with-asterisms/
const skyObjects=[
 {name:"Pleiades",fact:"Astronomy · The Pleiades (M45) are an open star cluster in Taurus. A handful of its brightest stars make a compact, almost dipper-shaped pattern.",root:"Garden reflection · What small things have held your people together?",source:"NASA Hubble Messier 45 and NASA Night Sky Network",points:[[20,53,2.8],[20,46,1.8],[65,48,4],[102,28,3.2],[127,47,2.7],[116,18,2.3],[88,66,3],[133,34,1.8],[114,13,1.6]],lines:[]},
 {name:"Orion",fact:"Astronomy · Orion is a constellation. Its three bright Belt stars lead the eye to the Sword, where the Orion Nebula is a birthplace of new stars.",root:"Garden reflection · What began with someone making room for you?",source:"NASA Night Sky Network and IAU Orion chart",points:[[33,12,4],[101,16,2.4],[50,88,2.5],[123,82,4],[61,52,3],[72,47,3],[82,43,3],[73,57,1.6],[74,64,2],[75,71,1.5]],lines:[[0,4,5,6,1],[4,2],[6,3],[5,7,8,9]]},
 {name:"Arcturus",fact:"Astronomy · Arcturus is a bright star in Boötes. Follow the curve of the Big Dipper’s handle to find it; the Dipper itself belongs to Ursa Major.",root:"Garden reflection · Who helped you find your way without deciding it for you?",source:"NASA What’s Up: September 2021; NASA Night Sky Network",points:[[10,12,2],[34,9,2],[40,28,2],[13,36,2],[57,27,2],[76,35,2],[90,48,2],[121,78,5]],lines:[[0,1,2,3,0],[2,4,5,6]],arc:"M90 48 Q111 54 121 78"}
];
for(const [i,button] of skyButtons.entries()){
 const sky=skyObjects[i], shape=button.querySelector("svg");
 shape.innerHTML=sky.lines.map(line=>'<polyline points="'+line.map(k=>sky.points[k].slice(0,2).join(",")).join(" ")+'"/>').join("")+
 (sky.arc?'<path class="sky-arc" d="'+sky.arc+'"/>':'')+
 sky.points.map(([x,y,r],k)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" style="animation-delay:-'+(k*.76)+'s"/>').join("");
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
let returnFocus=null;
story.addEventListener("close",()=>{ if(returnFocus?.isConnected&&!space.classList.contains("still"))returnFocus.focus({preventScroll:true}); returnFocus=null; });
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
 if(!story.open){returnFocus=document.activeElement;story.showModal();}
 story.scrollTop=0;get("story-title").focus({preventScroll:true});
}
const home=()=>story.close();
const ancestors=[
 ["The Weaver","She draws a length of gold through a frayed cuff. “I saved a scrap from every coat my children outgrew. See this little bit of blue? That was a whole winter once.”","What ordinary object carries a whole season of your life?",
 "“Some stitches hold better when you leave a little give.” She loops the thread loosely over one finger.","What would you like to carry forward, and where could you leave yourself more room?"],
 ["The Hearthkeeper","He sets a clay cup on the stone between you. “When someone arrived late, my father always asked if they had eaten. The story could wait until the soup was warm.”","What small kindness has made you feel at home?",
 "He nudges a log into the center of the fire. “I still make enough for one more bowl.”","Whose welcome lives on in the way you care for others? How might you offer some of it to yourself?"],
 ["The Wayfinder","She holds her brass ring up to the sky. “A star can help you find your way. It took me half a lifetime to realize I was allowed to change direction.”","When have you changed direction and felt more like yourself?",
 "The ring comes to rest in her lap. “On cloudy nights, I used to ask a friend to walk as far as the bend with me.”","Who would you choose for the next bend? What would you like to ask them?"]
];
function meet(i,more=false){
 const [name,scene,q,second,other]=ancestors[i],sky=skyObjects[i];
 tell("Star Roots · "+sky.name,name,more?[second,other,sky.root]:[sky.fact,scene,q,sky.root],
  [more?["Listen to "+ancestors[(i+1)%3][0],()=>meet((i+1)%3)]:["Stay a little longer",()=>meet(i,true)],["Return to the fire",home]],
  "Illustrated sky pattern, not a live sky map. Astronomy: "+sky.source+". The ancestor and symbolic roots are imagined Garden stories, not claims about anyone’s lineage.",i);
}
const firesideSymbols=[
 ["Ember","A tiny glow can endure without needing to become a blaze.","Tell of a small courage that stayed warm through a difficult time."],
 ["Cup","A cup has room to hold whatever we pour into it.","Who once welcomed you when you had nothing particularly useful to offer?"],
 ["Path","Even a familiar path can look different in the light of a fire.","What choice have you made that brought you closer to a person, place or sense of home?"]
];
function dani(){
 tell("Fireside symbolism","Hearth symbols",[
 "Choose a small symbol from the hearth. Let it open a story about something that matters to you.",
 "There is no right choice or prediction; these are imagined symbols for reflection."
 ],[...firesideSymbols.map((item,i)=>[item[0],()=>symbolStory(i)]),["Draw one card","explore.html?from=campfire"+via+"#reading"],["Return to the fire",home]],"Choose any symbol or simply stay by the fire.");
}
function symbolStory(i){
 const [name,meaning,q]=firesideSymbols[i];
 tell("Hearth symbols",name,[meaning,q],[
 ["Choose another symbol",dani],
 ["Tell, listen or pass",()=>storyCircle(q,()=>symbolStory(i))],
 ["Return to the fire",home]
 ],"You can keep the answer to yourself or speak together with someone who is with you.");
}
get("dani").onclick=dani;
const conversations=[
 ["Belonging","What part of yourself shines when you feel welcome?","What’s the smallest thing someone does that tells you it’s safe to be that person?","What could we do to offer that welcome to the next person who sits down?"],
 ["Wonder","When did you last get so curious that you lost track of time?","What detail pulled you in first? If you are with someone, ask what caught their attention in your story.","If we had a free afternoon together, where would we go looking for that feeling?"],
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
  ["Tell, listen or pass",()=>storyCircle(q,()=>talk(i,step))],
  step===3?["Choose another topic",lumina]:["Go a little deeper",()=>talk(i,step+1)],
  ["Copy a prompt for ChatGPT",async()=>{
   try{await navigator.clipboard.writeText(prompt);get("caption").textContent="Copied. Paste into your own ChatGPT conversation when you’re ready.";}
   catch{get("caption").textContent=prompt;}
  }],["Return to the fire",home]
 ],"Read it aloud, or continue in your own chat. The Garden doesn’t listen in.");
}
function fireside(){
 tell("Fireside stories","Gather round",[
 "Take a turn telling a story, listening or simply resting by the embers. You can play on your own, too."
 ],[["A story circle",()=>storyCircle("What small moment would you like to remember?")],
 ["Star stories",()=>meet(0)],["Return to the fire",home]],"Nothing is recorded or sent.");
}
function storyCircle(question,back=fireside){
 tell("A story circle","Tell, listen or pass",[question,"Any person present can take a turn, and anyone can pass. Visiting alone? Imagine a tale, reflect quietly or read the words."],[
 ["Tell a little",()=>tell("Story circle","The storyteller’s turn",["Begin with “I remember…” and let one detail lead the way.","If you’re alone, you can think of the story rather than saying it."],[["Another turn",()=>storyCircle(question,back)],["Back to the activity",back],["Return to the fire",home]],"This is a private, unrecorded invitation. No answers are saved.")],
 ["Listen",()=>tell("Story circle","Listen with care",["If someone is with you, let their story finish before offering your own. A simple “Thank you for sharing” is enough.","If you’re alone, give yourself a quiet moment to read or notice the fire."],[["Another turn",()=>storyCircle(question,back)],["Back to the activity",back],["Return to the fire",home]],"No chat, recording or connection to other users.")],
 ["Pass for now",home],["Back to the activity",back]
 ],"A local conversation activity, not a live chat. Nothing you say is recorded or sent.");
}
get("circle").onclick=fireside;
get("lumina").onclick=lumina;
get("spark").onclick=()=>tell("A secret in the sparks","Lumina",[
 "Four seats, a handful of stars, and a small message in the rising sparks. Listen with your eyes.",
 "·–··  ··–  ––  ··  –·  ·–"
],[["Follow the light",lumina],["Let it glow",home]],"The six groups spell Lumina in Morse code.");
})();
