// Shared lightweight cards; only the 3D room's own invite handler can load its fairy.
import {teaFriends,teaFriend} from './fairy-house-room.mjs';
export function createTeaFriends(container,{selected='solo',prefix='',onChoose=()=>{}}={}){
 const group=document.createElement('div');group.className='tea-friend-grid';group.setAttribute('role','group');group.setAttribute('aria-label','Choose a tea friend');
 const selectedPicture=document.createElement('figure');selectedPicture.className='tea-friend-picture';selectedPicture.hidden=true;
 const portrait=document.createElement('img');portrait.decoding='async';portrait.loading='lazy';selectedPicture.append(portrait);
 const buttons=new Map();
 function choose(key,notify=true){
  const friend=teaFriend(key);if(friend===teaFriends.solo)key='solo';
  for(const [id,button] of buttons)button.setAttribute('aria-pressed',String(id===key));
  selectedPicture.hidden=!friend.image||friend.model;
  if(!selectedPicture.hidden){portrait.src=prefix+friend.image;portrait.alt=friend.alt;}
  else{portrait.removeAttribute('src');portrait.alt='';}
  if(notify)onChoose(key,friend);
 }
 for(const [key,friend] of Object.entries(teaFriends)){
  const b=document.createElement('button');b.type='button';b.className='tea-friend-card';b.dataset.friend=key;
  if(friend.image){const img=document.createElement('img');img.src=prefix+friend.image;img.alt='';img.loading='lazy';img.decoding='async';img.style.objectPosition=friend.position||'center';b.append(img);}
  else if(key==='solo') b.classList.add('tea-friend-solo');
  else {
   const shapes={
    moth:'M32 25Q7 0 6 15Q5 31 22 32Q6 43 19 48Q28 50 32 34Q36 50 45 48Q58 43 42 32Q59 31 58 15Q57 0 32 25ZM32 22V40M32 24Q28 12 24 13M32 24Q36 12 40 13M17 20L21 24M47 20L43 24',
    frog:'M12 26C4 9 21 4 27 16H37C43 4 60 9 52 26Q64 49 32 49Q0 49 12 26ZM17 32Q32 45 47 32M20 20V22M44 20V22',
    mouse:'M13 28C-3 17 16 1 23 17Q32 13 41 17C48 1 67 17 51 28Q48 42 32 48Q16 42 13 28ZM22 28V30M42 28V30M29 37H35L32 40ZM18 37L4 33M18 40L5 45M46 37L60 33M46 40L59 45'
   };
   const icon=document.createElementNS('http://www.w3.org/2000/svg','svg');
   icon.setAttribute('viewBox','0 0 64 56');icon.setAttribute('aria-hidden','true');
   const shape=document.createElementNS(icon.namespaceURI,'path');
   shape.setAttribute('d',shapes[key]);icon.append(shape);b.append(icon);
  }
  const label=document.createElement('span');label.textContent=friend.label;b.append(label);
  b.addEventListener('click',()=>choose(key));buttons.set(key,b);group.append(b);
 }
 container.replaceChildren(group,selectedPicture);choose(selected,false);return {choose};
}
