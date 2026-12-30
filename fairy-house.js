import {roomDefaults,roomOptions,sceneObjects,roomLink,stories,teaFriend,friendLink} from './fairy-house-room.mjs';
import {createTeaFriends} from './fairy-house-guests.mjs';
const $=id=>document.getElementById(id);
const setup=$('room-setup'),visit=$('room-visit'),panel=$('play-panel');
const state={...roomDefaults};let scene='door',lastTrigger=null,companion='solo';
const views={
 door:{src:'art/cohesion/self.webp',text:'A squirrel stops by the open door. Try the little lantern.',points:{lantern:[13,39]}},
 clock:{src:'art/fairy-clock.webp',text:'The clockmaker is mending a tiny brass clock. What could he try next?',points:{clock:[60,62]}},
 table:{src:'art/fairy-house.webp',text:'An acorn lantern lights the tea table. Set out a treat or visit the rose stone.',points:{'tea-table':[51,68],'heart-stone':[73,53]}}
};
const objectNames={lantern:'Acorn Lantern',clock:'The little clock','tea-table':'Tiny Tea Table','heart-stone':'Rose Stone'};
if(new URLSearchParams(location.search).get('from')==='world'){$('house-back').href='world/index.html';$('house-back').textContent='Back to the 3D tree';}
function buttons(container,opts,chosen,handler){
 container.replaceChildren(...Object.entries(opts).map(([key,option])=>{
  const el=document.createElement('button');el.type='button';el.dataset.value=key;
  el.setAttribute('aria-pressed',String(key===chosen));el.textContent=(option.icon?option.icon+'  ':'')+option.label;
  if(option.color)el.style.setProperty('--swatch',option.color);
  el.addEventListener('click',()=>{container.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(b===el)));handler(key);});
  return el;
 }));
}
function decorate(){
 $('room-decor').replaceChildren(...Object.keys(state).map(k=>{const v=roomOptions[k][state[k]],el=document.createElement('span');el.textContent=v.icon+' '+v.label;el.style.setProperty('--swatch',v.color);return el;}));
 for(const [id,k] of [['lantern','lantern'],['tea-table','treat'],['heart-stone','window']]){
  const v=roomOptions[k][state[k]],spot=document.querySelector('[data-object="'+id+'"]');
  spot.style.setProperty('--spot-light',v.color);spot.querySelector('span').textContent=v.icon;
 }
 $('window-jewel-glow').style.setProperty('--swatch',roomOptions.window[state.window].color);
 $('fairy-3d').hidden=companion!=='fairy';
 if(companion!=='fairy')closeViewer();
 $('room-3d').href=friendLink(state,companion);const l=$('fairy-invite');l.href=friendLink(state,companion);l.textContent=teaFriend(companion).model?'Invite Fairy Lumina for tea in 3D':'Walk inside in 3D';
}
function prep(){
 $('room-choices').replaceChildren(...Object.keys(roomOptions).map(k=>{
  const group=document.createElement('section'),title=document.createElement('h3'),row=document.createElement('div');
  title.textContent={lantern:'Lantern',treat:'Tiny treat',window:'Window jewel'}[k];row.className='house-choice';row.setAttribute('role','group');row.setAttribute('aria-label',title.textContent);group.append(title,row);
  buttons(row,roomOptions[k],state[k],key=>{state[k]=key;decorate();});return group;
 }));
}
function populatePlay(){
 createTeaFriends($('tea-friends'),{selected:companion,onChoose:(key,friend)=>{companion=key;$('tea-friend-result').textContent=friend.message;decorate();}});
 buttons($('lantern-play'),roomOptions.lantern,state.lantern,key=>{state.lantern=key;decorate();$('lantern-choice-result').textContent=stories.lantern[key];});
 buttons($('treat-play'),roomOptions.treat,state.treat,key=>{state.treat=key;decorate();$('treat-choice-result').textContent=stories.treat[key];});
 buttons($('clock-play'),{listen:{label:'Listen for a tick',icon:'♪'},slow:{label:'Pause the gears',icon:'◷'},try:{label:'Try again',icon:'↻'}},null,key=>{$('clock-choice-result').textContent=stories.clock[key];});
 buttons($('feel-play'),{happy:{label:'Sunshine',icon:'☀'},sad:{label:'Rain',icon:'☂'},angry:{label:'Thunder',icon:'ϟ'},unsure:{label:'Mist',icon:'☁'}},null,key=>{$('stone-choice-result').textContent=stories.feeling[key];});
}
function closeViewer(){$('fairy-3d').querySelector('[data-model-toggle][aria-expanded="true"]')?.click();}
function closePlay(restore=false){closeViewer();panel.hidden=true;panel.querySelectorAll('.room-object').forEach(el=>el.hidden=true);if(restore&&lastTrigger?.isConnected)lastTrigger.focus();}
function openObject(id,source){
 if(!sceneObjects[scene].includes(id))return;
 lastTrigger=source;panel.hidden=false;panel.querySelectorAll('.room-object').forEach(el=>el.hidden=el.id!==id);
 $(id).querySelector('h2').focus({preventScroll:true});panel.scrollIntoView({block:'start',behavior:'instant'});
}
function choose(key){
 if(!views[key])return;scene=key;closePlay();$('window-jewel-glow').hidden=key!=='table';
 document.querySelector('.house-art').classList.toggle('table',key==='table');
 const v=views[key],img=document.querySelector('.house-art img');img.src=v.src;img.alt=v.text;
 $('painting-caption').textContent=v.text;
 document.querySelectorAll('[data-picture]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.picture===key)));
 document.querySelectorAll('[data-object]').forEach(b=>{const p=v.points[b.dataset.object];b.hidden=!p;if(p){b.style.setProperty('--x',p[0]+'%');b.style.setProperty('--y',p[1]+'%');}});
 $('object-actions').replaceChildren(...sceneObjects[key].map(id=>{const b=document.createElement('button');b.type='button';b.textContent=objectNames[id];b.onclick=()=>openObject(id,b);return b;}));
 decorate();
}
function enter(){setup.hidden=true;visit.hidden=false;populatePlay();choose('door');$('room-reset').focus({preventScroll:true});}
function reset(){if(location.hash)history.replaceState(null,'',location.pathname+location.search);Object.assign(state,roomDefaults);companion='solo';$('tea-friend-result').textContent='A cup for you, and a little chair if you want company.';for(const [id,msg] of [['lantern-choice-result','A little light for you.'],['clock-choice-result','Choose a tiny adventure, or just watch.'],['treat-choice-result','The table is ready.'],['stone-choice-result','The rose stone welcomes every kind of weather.']])$(id).textContent=msg;closePlay();visit.hidden=true;setup.hidden=false;prep();decorate();$('setup-title').scrollIntoView({block:'start'});$('room-enter').focus({preventScroll:true});}
$('room-enter').onclick=enter;$('room-skip').onclick=()=>{Object.assign(state,roomDefaults);enter();};$('room-reset').onclick=reset;$('close-play').onclick=()=>closePlay(true);
document.querySelectorAll('[data-picture]').forEach(b=>b.onclick=()=>choose(b.dataset.picture));
document.querySelectorAll('[data-object]').forEach(b=>b.onclick=()=>openObject(b.dataset.object,b));
prep();decorate();
// Existing deep links remain functional, but no 3D starts until a link is activated.
function openLinkedObject(){
 const hash=location.hash.slice(1),target=hash==='fairy-3d'?'tea-table':hash;
 const found=Object.keys(sceneObjects).find(k=>sceneObjects[k].includes(target));
 if(!found)return;
 if(hash==='fairy-3d')companion='fairy';
 enter();choose(found);openObject(target,document.querySelector('[data-object="'+target+'"]'));
}
addEventListener('hashchange',openLinkedObject);openLinkedObject();
