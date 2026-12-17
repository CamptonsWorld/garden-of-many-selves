(()=>{
"use strict";
const readings={
  1:{label:'Pile one',duration:'16 min 45 sec',poster:'media/poster-1.jpg',parts:['media/pile-1.mp4']},
  2:{label:'Pile two',duration:'20 min 25 sec',poster:'media/poster-2.jpg',parts:['media/pile-2.mp4']},
  3:{label:'Pile three',duration:'28 min 9 sec',poster:'media/poster-3.jpg',parts:['media/pile-3-0.mp4','media/pile-3-1.mp4']}
};
const buttons=[...document.querySelectorAll('#reading .choice')];
const reader=document.querySelector('#reader'),video=document.querySelector('#video'),sound=document.querySelector('#sound'),status=document.querySelector('#status'),chapters=document.querySelector('#chapters');
let pickedPile=null,active=null,part=0,activeSection="#reading",mode="original",deck=[],lastTrack=null,lastCard=-1;
const tarot=[
["The Fool","Where could you begin without needing to be good at it?"],
["The Magician","What is already within reach that could help you begin?"],
["The High Priestess","What do you notice when you stop reaching for an immediate answer?"],
["The Empress","What would feel nourishing, even in the smallest amount?"],
["The Emperor","What simple boundary would make the day steadier?"],
["The Hierophant","Which tradition would you keep, and which would you adjust?"],
["The Lovers","What choice would honor the values you want to live by?"],
["The Chariot","What would give your energy a clearer direction?"],
["Strength","Where might being gentle take more courage than pushing through?"],
["The Hermit","What question would you take on a quiet walk?"],
["Wheel of Fortune","Amid the things changing around you, what can you still choose?"],
["Justice","What would feel fair if your needs counted too?"],
["The Hanged Man","What could become clearer if you let the decision wait?"],
["Death","What season is closing, and what are you ready to let go of?"],
["Temperance","What two needs could you make a little room for today?"],
["The Devil","What habit feels like a requirement, and where might you have a choice?"],
["The Tower","What small thing could help you feel steadier when a plan changes?"],
["The Star","What quiet source of hope would you like to return to?"],
["The Moon","What can you leave gently unanswered for now?"],
["The Sun","Where do you feel free to enjoy something just because?"],
["Judgement","Is there a story about yourself you would tell differently now?"],
["The World","What have you finished that you haven’t stopped to acknowledge?"]
];
function shuffleReading(){if(!deck.length){deck=[1,2,3];for(let i=deck.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[deck[i],deck[j]]=[deck[j],deck[i]]}if(deck[0]===lastTrack)[deck[0],deck[1]]=[deck[1],deck[0]]}return lastTrack=deck.shift()}
const $=id=>document.getElementById(id);
$("pull-card").onclick=()=>{let i=Math.floor(Math.random()*(tarot.length-(lastCard<0?0:1)));if(lastCard>=0&&i>=lastCard)i++;lastCard=i;$("one-card-title").textContent=tarot[i][0];$("one-card-prompt").textContent=tarot[i][1];$("card-sigil").textContent=String(i).padStart(2,"0")+" ✧";$("pull-card").textContent="Pull another card"};

function setStatus(message){status.textContent=message}
function tryPlay(){video.muted=false;try{video.volume=1}catch(e){};let p=video.play();if(p)p.catch(()=>setStatus('Tap Play with sound or the video’s play control when you are ready.'))}
function updateParts(){chapters.hidden=!active||readings[active].parts.length===1; chapters.replaceChildren(); if(chapters.hidden){chapters.style.display='none';return}chapters.style.display='flex';readings[active].parts.forEach((_,index)=>{let b=document.createElement('button');b.type='button';b.className='chapter';b.textContent='Part '+(index+1);b.setAttribute('aria-current',index===part?'true':'false');b.addEventListener('click',()=>loadPart(index,true));chapters.append(b)})}
function loadPart(index,autoplay){if(!active)return;part=index;video.pause();video.poster=readings[active].poster;video.src=readings[active].parts[part];video.muted=false;video.load();updateParts();setStatus(readings[active].parts.length>1?'Part '+(part+1)+' of '+readings[active].parts.length+' · Full reading '+readings[active].duration:'Full reading · '+readings[active].duration);if(autoplay)tryPlay()}
function choose(pile){pickedPile=pile;active=mode==="shuffle"?shuffleReading():pile;buttons.forEach(b=>{const selected=Number(b.dataset.pile)===pile;b.classList.toggle('selected',selected);b.setAttribute('aria-pressed',String(selected))});document.querySelector('#reading-title').textContent=readings[active].label+' · Original reading';document.querySelector('#reading-description').textContent=(mode==="shuffle"?"Shuffled from Dani’s three original recordings. ":"You chose pile "+pile+". ")+"Press Play with sound when you’re ready.";reader.hidden=false;if(mode==="shuffle")buttons[pile-1].querySelector(".back small").textContent=readings[active].duration;loadPart(0,false);document.querySelector("#reading-title").focus()}
const selector=document.querySelector("#reading .selector");
const modes=[...document.querySelectorAll("[data-oracle-mode]")];
function setMode(next){
 if(!["original","shuffle","card"].includes(next)||next===mode)return;
 mode=next;active=null;pickedPile=null;video.pause();video.removeAttribute("src");video.removeAttribute("poster");video.load();reader.hidden=true;
 for(const b of buttons){b.classList.remove("selected");b.setAttribute("aria-pressed","false");b.querySelector(".back small").textContent=next==="original"?readings[b.dataset.pile].duration:"Recording rotates"}
 for(const b of modes)b.setAttribute("aria-pressed",String(b.dataset.oracleMode===next));
 selector.hidden=next==="card";$("one-card").hidden=next!=="card";
 $("oracle-mode-note").textContent=next==="card"?"A short written reflection, not a recording.":next==="shuffle"?"Pick any pile. The three recordings rotate without repeating until all three come up.":"Each pile opens the original reading Dani recorded for it.";
}
for(const b of modes)b.onclick=()=>setMode(b.dataset.oracleMode);
if(new URLSearchParams(location.search).get("style")==="card")setMode("card");
buttons.forEach(button=>button.addEventListener('click',()=>choose(Number(button.dataset.pile))));
sound.addEventListener('click',tryPlay);
document.querySelector('#reset').addEventListener('click',()=>{video.pause();video.removeAttribute('src');video.load();reader.hidden=true;const prev=pickedPile;pickedPile=null;active=null;buttons.forEach(b=>{b.classList.remove('selected');b.setAttribute('aria-pressed','false')});const target=buttons.find(b=>Number(b.dataset.pile)===prev);if(target){target.focus({preventScroll:true});target.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth',block:'center'})}});
video.addEventListener('play',()=>{if(active)setStatus('Playing · '+readings[active].label+(readings[active].parts.length>1?' · Part '+(part+1)+' of '+readings[active].parts.length:''))});
video.addEventListener('pause',()=>{if(active&&!video.ended)setStatus('Paused. Continue whenever you’re ready.')});
video.addEventListener('volumechange',()=>{if(active&&video.muted)setStatus('Sound muted. Tap Play with sound to unmute.')});
video.addEventListener('ended',()=>{if(!active)return;const parts=readings[active].parts;if(part+1<parts.length)loadPart(part+1,true);else setStatus('Your reading is complete. Take a moment to reflect.')});
video.addEventListener('error',()=>{if(active)setStatus('This video could not load. Please return to the piles or try Play with sound again.')});
window.addEventListener("hashchange",()=>{if(location.hash!==activeSection)video.pause()});
})();
