(()=>{
"use strict";
const readings={
  1:{label:'Pile one',duration:'16 min 45 sec',poster:'media/poster-1.jpg',parts:['media/pile-1.mp4']},
  2:{label:'Pile two',duration:'20 min 25 sec',poster:'media/poster-2.jpg',parts:['media/pile-2.mp4']},
  3:{label:'Pile three',duration:'28 min 9 sec',poster:'media/poster-3.jpg',parts:['media/pile-3-0.mp4','media/pile-3-1.mp4']}
};
const buttons=[...document.querySelectorAll('#reading .choice')];
const reader=document.querySelector('#reader'),video=document.querySelector('#video'),sound=document.querySelector('#sound'),status=document.querySelector('#status'),chapters=document.querySelector('#chapters');
let active=null,part=0,activeSection="#reading";
function setStatus(message){status.textContent=message}
function tryPlay(){video.muted=false;try{video.volume=1}catch(e){};let p=video.play();if(p)p.catch(()=>setStatus('Tap Play with sound or the video’s play control when you are ready.'))}
function updateParts(){chapters.hidden=!active||readings[active].parts.length===1; chapters.replaceChildren(); if(chapters.hidden){chapters.style.display='none';return}chapters.style.display='flex';readings[active].parts.forEach((_,index)=>{let b=document.createElement('button');b.type='button';b.className='chapter';b.textContent='Part '+(index+1);b.setAttribute('aria-current',index===part?'true':'false');b.addEventListener('click',()=>loadPart(index,true));chapters.append(b)})}
function loadPart(index,autoplay){if(!active)return;part=index;video.pause();video.poster=readings[active].poster;video.src=readings[active].parts[part];video.muted=false;video.load();updateParts();setStatus(readings[active].parts.length>1?'Part '+(part+1)+' of '+readings[active].parts.length+' · Full reading '+readings[active].duration:'Full reading · '+readings[active].duration);if(autoplay)tryPlay()}
function choose(pile){active=pile;buttons.forEach(b=>{const selected=Number(b.dataset.pile)===pile;b.classList.toggle('selected',selected);b.setAttribute('aria-pressed',String(selected))});document.querySelector('#reading-title').textContent=readings[pile].label+' · Your reading';document.querySelector('#reading-description').textContent='You chose pile '+pile+'. Press Play with sound when you’re ready.';reader.hidden=false;loadPart(0,false);document.querySelector("#reading-title").focus()}
buttons.forEach(button=>button.addEventListener('click',()=>choose(Number(button.dataset.pile))));
sound.addEventListener('click',tryPlay);
document.querySelector('#reset').addEventListener('click',()=>{video.pause();video.removeAttribute('src');video.load();reader.hidden=true;const prev=active;active=null;buttons.forEach(b=>{b.classList.remove('selected');b.setAttribute('aria-pressed','false')});const target=buttons.find(b=>Number(b.dataset.pile)===prev);if(target){target.focus({preventScroll:true});target.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth',block:'center'})}});
video.addEventListener('play',()=>{if(active)setStatus('Playing · '+readings[active].label+(readings[active].parts.length>1?' · Part '+(part+1)+' of '+readings[active].parts.length:''))});
video.addEventListener('pause',()=>{if(active&&!video.ended)setStatus('Paused. Continue whenever you’re ready.')});
video.addEventListener('volumechange',()=>{if(active&&video.muted)setStatus('Sound muted. Tap Play with sound to unmute.')});
video.addEventListener('ended',()=>{if(!active)return;const parts=readings[active].parts;if(part+1<parts.length)loadPart(part+1,true);else setStatus('Your reading is complete. Take a moment to reflect.')});
video.addEventListener('error',()=>{if(active)setStatus('This video could not load. Please return to the piles or try Play with sound again.')});
window.addEventListener("hashchange",()=>{if(location.hash!==activeSection)video.pause()});
})();
