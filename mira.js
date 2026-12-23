"use strict";
const el=id=>document.getElementById(id);
const key="garden-mira-willow-v1";
try{
 const old=localStorage.getItem("garden.mira.willow.v1");
 if(localStorage.getItem(key)===null&&["1","2"].includes(old))localStorage.setItem(key,old);
 localStorage.setItem("garden-lumina-stop-v1","mira");
}catch{}
let level=0, memory=true;
try{level=[1,2].includes(Number(localStorage.getItem(key)))?Number(localStorage.getItem(key)):0}catch{memory=false}
function save(n){
 level=Math.max(level,n);
 try{localStorage.setItem(key,String(level))}catch{memory=false}
}
const art={
 mira:["Mira at the Reflection Pool","A white river otter in a violet crown holds a crescent pendant by the water.",36],
 willow:["The path under the willow","Stepping stones wind through the water beneath a tunnel of willow roots.",61],
 pearl:["The chamber","A glowing lily rests below a crescent skylight in a chamber of living roots.",51]
};
let current="mira";
function page(scene,kicker,title,words,choices){
 const [name,alt,x]=art[scene];
 el("painting").setAttribute("aria-label",name);
 if(current!==scene){
  current=scene;
  el("scene").src="art/"+scene+".webp";
  el("scene").alt=alt;
  el("scene").style.setProperty("--x",x+"%");
 }
 el("lily").hidden=scene!=="pearl"||title!=="The Pearl Vault";
 el("kicker").textContent=kicker;
 el("kicker").classList.toggle("kept",level===2);
 const heading=document.querySelector("h1");
 heading.textContent=title;
 el("words").textContent=words;
 el("echo").textContent="";
 el("actions").replaceChildren();
 for(const [label,fn,primary] of choices){
  const b=document.createElement("button");
  b.textContent=label;b.onclick=fn;
  if(primary)b.className="primary";
  el("actions").append(b);
 }
 el("notice").textContent=!memory?"Your progress will last for this visit only.":level===2?"✧  Moonpearl kept on this browser":level?"The willow path is open on this browser.":"";
 window.scrollTo(0,0);
 heading.focus({preventScroll:true});
}
const back=["Sit with Mira",meet];
function meet(){
 page("mira","Reflection Pool  ·  Guardian","Mira",level===2?
 "“There you are, Pearlkeeper!” Mira slides a smooth stone onto the bank beside her. “I saved your seat. Has the moon shown you anything new?”":
 level?"“I knew you’d find your way back. See the gap in the roots? The willow remembers you.”":
 "A small otter surfaces with a violet balanced on her nose.\n\n“Quick, before I sneeze! Would you tuck this into my crown? I’m Mira. I keep the little things that slip through the ripples.”",
 [[level?"Walk the hidden path":"Tuck in the violet",level?path:invite,true],["What do you keep?",story],["Sit quietly together",rest],...(level?[["Try the riddle again",puzzle]]:[])]);
}
function story(){
 page("mira","Mira  ·  A pocketful of things","The lost laugh","“Once, a laugh fell in. I chased it all the way under the willow. Every time I opened my mouth to catch it, out came another one.”\n\nHer whiskers twitch. “I still hear it on rainy days.”",[[level?"Show me the path":"What’s under the willow?",level?path:invite,true],back]);
}
function rest(){
 page("mira","Beside Mira","A quiet minute","Mira floats on her back. One paw rests lightly against the bank.\n\nIf you like, notice one color in the water. Stay with it until you feel ready to move.",[back,["Watch the ripples",invite]]);
}
function invite(){
 page("mira","A quest from Mira","The Willow Door","“Thank you!” Mira taps her pendant. A thread of gold skims the Pool.\n\n“Beneath that willow is a door with no handle. I can sing it open from this side. Will you sing the reflection back?”",[["Listen to Mira’s song",puzzle,true],["Maybe later",meet]]);
}
function puzzle(){
 const notes=["Violet","Moon","Ripple"];
 let count=0;
 page("mira","The Willow Door  ·  1 of 3","The mirror song","“From high to low, I sing my crown of violets, my crescent moon, then the ripple at my feet. In the water, which is nearest the surface?”\n\nPlay all three from the waterline down.",[
 ...notes.map(n=>[n,()=>play(n)]),
 ["A hint, please",()=>el("echo").textContent="Mira whispers, “Turn my song around. Start with Ripple, then Moon, then Violet.”"],back]);
 function play(n){
  if(n!==notes[2-count]){
   el("echo").textContent="A frog croaks out of tune. Mira grins. “Try "+(count?"the next note":"the first note")+" again. We have time.”";
   return;
  }
  count++;
  if(count<3){el("echo").textContent="✧  "+notes.slice(3-count).reverse().join("  ·  ")+"   ("+count+"/3)";return}
  save(1);path();
 }
}
function path(){
 page("willow","The Willow Door  ·  2 of 3","Below the willow","The roots lift. A line of stones rises from the dark water. Mira swims beside you until the path forks.\n\n“Only one light is real,” she calls. “Follow the one that moves when the wind shakes the branches.”",[["Follow the hanging lantern",vault],["Follow its reflection",()=>{el("echo").textContent="Your toes get wet. A silver nose nudges you back onto the stone. “Look up,” says Mira."}],back]);
}
function vault(){
 page("pearl","The Willow Door  ·  3 of 3","The Pearl Vault","Bottles of laughter glint between the roots. In the middle of the room a lily opens, petal by petal.\n\nMira’s voice comes up through the water. “Touch the flower. What would you like to carry home?”",[["Touch the pearl lily",bloom,true],["Return to the path",path],back]);
}
el("lily").onclick=bloom;
function bloom(){
 page("pearl","Inside the Pearl Vault","A wish in the water","Take a moment to picture a memory you’d like to keep close. You can leave the details in the water. Choose a gift to carry with you.",["Courage","Wonder","Stillness"].map((gift,i)=>[gift,()=>{
  save(2);
  page("pearl","Mira’s gift  ·  Quest complete","The Moonpearl",["A fleck of sunrise burns inside the pearl. “For the next small brave thing,” Mira says.","A tiny upside-down sky turns inside the pearl. “For when you forget to look up,” Mira says.","A single drop hangs perfectly still inside the pearl. “For a quiet place you can take along,” Mira says."][i]+"\n\nThe willow will open for you whenever you return.",[["Bring the pearl to Mira",meet,true],["Stay in the vault",vault]]);
 }]));
}
meet();
// Keep the lily button over its painted petals when the cover image crops.
function alignLily(){
 const img=el("scene");
 if(current!=="pearl"||!img.naturalWidth)return;
 const w=img.clientWidth,h=img.clientHeight;
 const scale=Math.max(w/img.naturalWidth,h/img.naturalHeight);
 el("lily").style.top=(h*.5+img.naturalHeight*scale*.16)+"px";
 el("lily").style.left=(w*.51+img.naturalWidth*scale*.01)+"px";
}
el("scene").onload=alignLily;
new ResizeObserver(alignLily).observe(el("scene"));
if(new URLSearchParams(location.search).get("from")==="3d")el("home").href="world/pool.html";
