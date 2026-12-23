/* The wisp shows people round: it flies to one thing at a time, lights it, dims the rest and says a line about it.
     GardenWisp.tour([{at, say, before, pad, next}], {from, label, end})
       at      a selector or element to light (or a function that gives one)
       say     its words
       before  runs first, such as turning a page; may be a promise. The light rests on `during` meanwhile
       next    the words on the button ("Next" by default); go: an address the last button leads to
       from    the element the wisp lives in between tours (a .wisp-dot): it flies out of it and back
   The page moves so that what is lit can be seen. Pressing the lit thing ends the tour and uses it; Escape ends it. */
window.GardenWisp=(()=>{
"use strict";
const calm=matchMedia("(prefers-reduced-motion: reduce)").matches,ease=t=>t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2,mix=(a,b,t)=>a+(b-a)*t,keep=(v,a,b)=>Math.max(a,Math.min(Math.max(a,b),v));
const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n};
const find=x=>typeof x==="function"?x():typeof x==="string"?document.querySelector(x):x;
let running=null;

// one soft round light, drawn once and used for the wisp, its tail and its sparks
let spot;function light(){
 if(spot)return spot;spot=document.createElement("canvas");spot.width=spot.height=128;const c=spot.getContext("2d"),g=c.createRadialGradient(64,64,0,64,64,64);
 g.addColorStop(0,"rgba(255,250,226,1)");g.addColorStop(.09,"rgba(255,236,170,.95)");g.addColorStop(.2,"rgba(252,190,84,.5)");g.addColorStop(.48,"rgba(240,150,44,.14)");g.addColorStop(1,"rgba(240,150,44,0)");c.fillStyle=g;c.fillRect(0,0,128,128);return spot;
}

function tour(steps,{from,label="The wisp shows you round",end}={}){
 if(running)return running.promise;
 let finish;const promise=new Promise(r=>finish=r),home=find(from),came=document.activeElement;
 const root=el("div","wisp g-noglass"),dark=el("canvas","wisp-dark"),sky=el("canvas","wisp-sky"),card=el("div","wisp-card g-noglass");
 const say=el("p"),row=el("div","wisp-row"),lights=el("span","wisp-lights"),back=el("button",null,"Back"),next=el("button","go","Next"),x=el("button","wisp-x");
 card.setAttribute("role","dialog");card.setAttribute("aria-modal","true");card.setAttribute("aria-label",label);say.setAttribute("aria-live","polite");lights.setAttribute("aria-hidden","true");
 for(const b of[back,next,x])b.type="button";x.setAttribute("aria-label","Leave the tour");x.innerHTML='<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 3l10 10M13 3L3 13"/></svg>';
 lights.append(...steps.map(()=>el("i")));row.append(lights,back,next);card.append(say,row,x);root.append(dark,sky,card);document.body.append(root);
 const d=dark.getContext("2d"),s=sky.getContext("2d"),SMALL=6;let W=0,H=0,ratio=1;
 const size=()=>{W=innerWidth;H=innerHeight;ratio=Math.min(devicePixelRatio||1,1.5);dark.width=Math.ceil(W/SMALL);dark.height=Math.ceil(H/SMALL);sky.width=Math.round(W*ratio);sky.height=Math.round(H*ratio)};size();addEventListener("resize",size);
 const box=e=>{const r=e?.getBoundingClientRect();return r?{x:r.left,y:r.top,w:r.width,h:r.height}:{x:W/2-60,y:H/2-60,w:120,h:120}};
 const mid=e=>{const r=box(e);return{x:r.x+r.w/2,y:r.y+r.h/2}};
 let n=-1,target=null,pad=14,L={x:0,y:0,w:W,h:H},L0=L,t0=0,DUR=calm?1:950,orb=home?mid(home):{x:W/2,y:-20},orb0=orb,bow=0,spotAt=null,cardAt=null,arrived=false,busy=false,over=false,last=performance.now();
 const tail=[],sparks=[];home?.classList.add("away");
 const top=()=>{const b=document.querySelector(".g-topbar")?.getBoundingClientRect();return b&&b.bottom>0&&b.bottom<160?b.bottom:0};
 const phone=()=>W<=760;

 // where its words go: beside the light where there is room, else above or below it, always on the screen
 function place(r){
  const w=card.offsetWidth,h=card.offsetHeight,g=34,m=14,up=top()+10;
  const room=[["right",W-(r.x+r.w)-g-w-m],["left",r.x-g-w-m],["below",H-(r.y+r.h)-g-h-m],["above",r.y-g-h-up]];
  let side=(room.find(([k,v])=>v>=0&&!(phone()&&(k==="right"||k==="left")))||[])[0];
  const c={side:side||"below"};
  if(side==="right"||side==="left"){c.x=side==="right"?r.x+r.w+g:r.x-g-w;c.y=keep(r.y+Math.min(r.h*.5-h*.5,r.h*.32),up,H-h-m)}
  else{c.x=keep(r.x+r.w/2-w/2,m,W-w-m);c.y=side==="above"?r.y-g-h:side==="below"?r.y+r.h+g:H-h-m-6}
  return c;
 }
 const perch=c=>c.side==="right"?{x:c.x-20,y:c.y+20}:c.side==="left"?{x:c.x+card.offsetWidth+20,y:c.y+20}:c.side==="above"?{x:c.x+28,y:c.y+card.offsetHeight+22}:{x:c.x+28,y:c.y-22};
 // how far the page has to move for the light and its words to be seen together
 function shift(){
  if(!target)return 0;const r=box(target),h=card.offsetHeight,up=top()+22,low=phone()?H-h-58:H-22,free=low-up;
  if(r.h+pad*2>free)return r.y-pad-up;
  if(phone())return r.y-pad-(up+(free-r.h-pad*2)/2);
  return r.y-pad<up?r.y-pad-up:r.y+r.h+pad>low?r.y+r.h+pad-low:0;
 }
 let y0=0,dy=0;
 function to(e,p=14){target=e;pad=p;L0={...L};orb0={...orb};bow=(Math.random()<.5?-1:1)*Math.min(130,40+Math.random()*90);t0=performance.now();arrived=false;y0=scrollY;const most=document.documentElement.scrollHeight-H;dy=keep(scrollY+shift(),0,most)-scrollY}

 async function go(i){
  if(busy||over)return;busy=true;const st=steps[i];n=i;card.classList.remove("in");
  if(!calm)await new Promise(r=>setTimeout(r,i?180:60));
  if(st.before){if(st.during)to(find(st.during),6);const wait=st.before();await wait}
  if(over)return;
  say.textContent=st.say;back.hidden=!i;next.textContent=st.next||"Next";[...lights.children].forEach((l,k)=>l.classList.toggle("on",k<=i));cardAt=null;
  to(find(st.at),st.pad??14);busy=false;
 }
 function show(){card.classList.add("in");next.focus({preventScroll:true})}

 function frame(now){
  if(over==="gone")return;const dt=Math.min(.05,(now-last)/1000);last=now;
  if(target){
   const p=Math.min(1,(now-t0)/DUR),e=ease(p);
   if(p<1&&dy)scrollTo(0,y0+dy*e);else if(dy){scrollTo(0,y0+dy);dy=0}
   const r=box(target),f=calm?0:Math.sin(now/420)*1.6,want={x:r.x-pad-f,y:r.y-pad-f,w:r.w+pad*2+f*2,h:r.h+pad*2+f*2};
   L=p<1?{x:mix(L0.x,want.x,e),y:mix(L0.y,want.y,e),w:mix(L0.w,want.w,e),h:mix(L0.h,want.h,e)}:want;
   // the words are placed for where the light will be, then keep beside it
   const c=place({x:want.x,y:want.y-(p<1?dy*(1-e):0),w:want.w,h:want.h});
   if(!over){card.dataset.side=c.side;if(!cardAt||calm)cardAt={x:c.x,y:c.y};cardAt.x=mix(cardAt.x,c.x,.25);cardAt.y=mix(cardAt.y,c.y,.25);card.style.transform="translate("+Math.round(cardAt.x)+"px,"+Math.round(cardAt.y)+"px)";spotAt=perch({...c,x:cardAt.x,y:cardAt.y})}
   const q=Math.min(1,(now-t0)/(DUR*1.12)),eq=ease(q);
   if(q<1){const dx=spotAt.x-orb0.x,ddy=spotAt.y-orb0.y,len=Math.hypot(dx,ddy)||1,b=Math.sin(Math.PI*eq)*bow*Math.min(1,len/260);orb={x:mix(orb0.x,spotAt.x,eq)-ddy/len*b,y:mix(orb0.y,spotAt.y,eq)+dx/len*b}}
   else orb={x:spotAt.x+(calm?0:Math.sin(now/760)*3.4),y:spotAt.y+(calm?0:Math.sin(now/520)*4.6)};
   if(!arrived&&p>=.86&&!over&&!busy){arrived=true;show()}
  }
  draw(now,dt);requestAnimationFrame(frame);
 }
 function draw(now,dt){
  // the dark, with a soft-edged hole in it: drawn small and stretched, which is what softens it
  const k=1/SMALL;d.globalCompositeOperation="source-over";d.shadowBlur=0;d.clearRect(0,0,dark.width,dark.height);d.fillStyle="rgba(5,11,9,.76)";d.fillRect(0,0,dark.width,dark.height);
  if(target){d.globalCompositeOperation="destination-out";d.shadowColor="#000";d.shadowBlur=3.2;d.fillStyle="#000";const a=L.x*k,b=L.y*k,w=Math.max(2,L.w*k),h=Math.max(2,L.h*k),r=Math.min(4.4,w/2,h/2);d.beginPath();d.moveTo(a+r,b);d.arcTo(a+w,b,a+w,b+h,r);d.arcTo(a+w,b+h,a,b+h,r);d.arcTo(a,b+h,a,b,r);d.arcTo(a,b,a+w,b,r);d.fill()}
  s.setTransform(ratio,0,0,ratio,0,0);s.clearRect(0,0,W,H);s.globalCompositeOperation="lighter";const g=light(),puff=(px,py,r,a)=>{if(a<=0||r<=0)return;s.globalAlpha=a;s.drawImage(g,px-r,py-r,r*2,r*2)};
  // a wide warm wash, then the tail that licks upward behind it, then the light itself
  puff(orb.x,orb.y,190,.16);
  if(!calm){
   tail.unshift({x:orb.x,y:orb.y});if(tail.length>26)tail.pop();
   tail.forEach((p,i)=>{p.y-=dt*(26+i*1.6);p.x+=Math.sin(now/170+i*.55)*dt*13;const u=1-i/26;if(i%2===0)puff(p.x,p.y,25*u+3,.30*u*u)});
   const fast=Math.hypot(orb.x-(tail[3]?.x??orb.x),orb.y-(tail[3]?.y??orb.y))>9;
   if(Math.random()<dt*(fast?60:6)&&sparks.length<70)sparks.push({x:orb.x+(Math.random()-.5)*10,y:orb.y+(Math.random()-.5)*10,vx:(Math.random()-.5)*34,vy:fast?Math.random()*22:-14-Math.random()*20,t:0,life:.7+Math.random()*1.1,r:2.4+Math.random()*3.6});
   for(let i=sparks.length;i--;){const p=sparks[i];p.t+=dt;if(p.t>p.life){sparks.splice(i,1);continue}p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=16*dt;puff(p.x,p.y,p.r*2,Math.sin(Math.PI*Math.min(1,p.t/p.life+.12))*.9)}
  }
  puff(orb.x,orb.y,46+(calm?0:Math.sin(now/300)*3),.85);puff(orb.x,orb.y,20,1);puff(orb.x,orb.y,11,1);s.globalAlpha=1;
 }

 function leave(use){
  if(over)return;over=true;card.classList.remove("in");root.classList.remove("on");root.style.pointerEvents="none";removeEventListener("keydown",keys,true);
  const h=home&&home.offsetParent?home:null,away=h?mid(h):{x:W*.5,y:-60};
  spotAt=away;orb0={...orb};L0={...L};dy=0;t0=performance.now();const fade=calm?0:700;
  setTimeout(()=>{over="gone";removeEventListener("resize",size);root.remove();home?.classList.remove("away");running=null;end?.();finish();if(!use&&came?.isConnected&&came.offsetParent)came.focus({preventScroll:true})},fade);
  use?.();
 }
 function keys(e){
  if(e.key==="Escape"){e.preventDefault();e.stopPropagation();leave()}
  else if(e.key==="ArrowRight"&&!next.hidden){e.preventDefault();next.click()}
  else if(e.key==="ArrowLeft"&&!back.hidden){e.preventDefault();back.click()}
  else if(e.key==="Tab"){const f=[...card.querySelectorAll("button:not([hidden])")],i=f.indexOf(document.activeElement);e.preventDefault();f[(i+(e.shiftKey?-1:1)+f.length)%f.length].focus()}
 }
 addEventListener("keydown",keys,true);
 next.onclick=()=>{if(!arrived)return;const st=steps[n];if(n<steps.length-1)go(n+1);else leave(st.go?()=>{location.href=st.go}:undefined)};
 back.onclick=()=>{if(arrived&&n)go(n-1)};
 x.onclick=()=>leave();
 root.onclick=e=>{
  if(card.contains(e.target)||!arrived)return;
  if(e.clientX>L.x&&e.clientX<L.x+L.w&&e.clientY>L.y&&e.clientY<L.y+L.h&&steps[n].use!==false){const a=e.clientX,b=e.clientY;leave(()=>{const hit=document.elementFromPoint(a,b)?.closest("a,button,textarea,input,label,[role=tab]");if(!hit)return;hit.focus({preventScroll:true});if(!hit.matches("textarea,input"))hit.click()});return}
  card.classList.remove("nudge");void card.offsetWidth;card.classList.add("nudge");
 };
 root.addEventListener("wheel",e=>e.preventDefault(),{passive:false});root.addEventListener("touchmove",e=>e.preventDefault(),{passive:false});
 running={promise,leave};requestAnimationFrame(t=>{last=t;root.classList.add("on");frame(t);go(0)});
 return promise;
}
return{tour,get running(){return !!running}};
})();
