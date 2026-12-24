"use strict";
const D=[[0,-1],[-1,0],[0,1],[1,0]];
const OP=[2,3,0,1];
const dirs=["up","left","down","right"];
const moveText=["north","west","south","east"];
const plans=[
 {size:5,seed:7261,n:"Lantern Alcove"},
 {size:7,seed:7417,n:"Moss Gallery"},
 {size:9,seed:3981,n:"Deepwood Chamber"}
];
const seedRand=(seed)=>()=>((seed=(Math.imul(seed,1664525)+1013904223)|0)>>>0)/4294967296;
const step=(i,d,w)=>{const x=i%w+D[d][0],y=Math.floor(i/w)+D[d][1];return x<0||y<0||x>=w||y>=w?-1:y*w+x};
const open=(m,i,d)=>!!(m.edges[i]&(1<<d));
const edge=(a,b)=>[Math.min(a,b),Math.max(a,b)].join(":");
function generate(plan,mode,level){
 const w=plan.size,rng=seedRand(plan.seed),edges=new Uint8Array(w*w),seen=new Set([0]),stack=[0];
 function join(a,b,d){edges[a]|=1<<d;edges[b]|=1<<OP[d]}
 while(stack.length){
   const a=stack.at(-1), opts=D.map((_,d)=>[step(a,d,w),d]).filter(([b])=>b>=0&&!seen.has(b));
   if(!opts.length){stack.pop();continue}
   const [b,d]=opts[Math.floor(rng()*opts.length)];join(a,b,d);seen.add(b);stack.push(b);
 }
 const m={edges,w,start:0,goal:w*w-1,beams:new Map()};
 if(mode==="beams"){
   for(let a=0;a<w*w;a++)for(const d of [2,3]){
     const b=step(a,d,w);
     if(b<0)continue;
     if(!open(m,a,d) && rng()<.09+level*.06)join(a,b,d);
     if(open(m,a,d) && a!==m.start && rng()<.23+level*.1)m.beams.set(edge(a,b),Math.floor(rng()*(level+2)));
   }
   m.cycle=level+2;
 }
 return m;
}
function roll(m,at,d){let a=at;while (open(m,a,d)){a=step(a,d,m.w);if(a===m.goal)break}return a}
function beamActive(m,a,b,beat){const gap=m.beams.get(edge(a,b));return gap!==undefined && gap!==beat}
function solvedPath(m,mode){
 const q=[[0,0,[]]],seen=new Set();
 while(q.length){
   const [at,beat,path]=q.shift(),key=at+":"+beat;
   if(seen.has(key))continue;seen.add(key);if(at===m.goal)return path;
   D.forEach((_,d)=>{
     if(mode==="marble"){const next=roll(m,at,d);if(next!==at)q.push([next,0,[...path,d]]);}
     else if(open(m,at,d)&&!beamActive(m,at,step(at,d,m.w),beat))q.push([step(at,d,m.w),(beat+1)%m.cycle,[...path,d]]);
   });
   if(mode==="beams")q.push([at,(beat+1)%m.cycle,[...path,4]]);
 }
 return null;
}
function boardFor(level,mode){
 let i=0,m;const p=plans[level];
 do {m=generate({...p,seed:p.seed+i++},mode,level)}
 while ((solvedPath(m,mode)?.length||0)<[5,12,20][level]);
 return m;
}
if(typeof module!=="undefined")module.exports={boardFor,roll,step,beamActive,solvedPath};
if(typeof document!=="undefined")document.querySelectorAll("[data-game]").forEach(setup);
function setup(host){
 const mode=host.dataset.game,marble=mode==="marble";
 host.innerHTML='<div class="levels" role="group" aria-label="Chamber"></div><div class="board" tabindex="0" aria-label="Game board. Use arrow keys to move."></div><p class="legend"></p><p class="status" role="status" aria-live="polite"></p><div class="pad" role="group" aria-label="Direction controls"><button data-dir="0" aria-label="Move up"><i class="i-up" aria-hidden="true"></i></button><button data-dir="1" aria-label="Move left"><i class="i-back" aria-hidden="true"></i></button><button data-dir="2" aria-label="Move down"><i class="i-down" aria-hidden="true"></i></button><button data-dir="3" aria-label="Move right"><i class="i-next" aria-hidden="true"></i></button></div><div class="toolbar"><button data-act="wait">Wait one beat</button><button data-act="pause" aria-pressed="false">Pause</button><button data-act="reset">Restart</button><button data-act="next" class="next" hidden>Go deeper</button></div>';
 const $=s=>host.querySelector(s),board=$(".board"),stat=$(".status"),next=$('[data-act="next"]'),wait=$('[data-act="wait"]'),pause=$('[data-act="pause"]');
 const controls=[...host.querySelectorAll('[data-dir]')];
 wait.hidden=marble;
 $(".legend").textContent=marble?"Pearl: your marble. Gold ✧: the basin.":"Pearl: your place. Striped ribbons block the way; dotted ribbons leave a gap. Gold ✧: the far arch.";
 let level=0,m,at,beat,paused,win,note,animation;
 const switches=plans.map((p,i)=>{const b=document.createElement("button");b.type="button";b.textContent=p.n;b.addEventListener("click",()=>reset(i));$(".levels").append(b);return b});
 function reset(l){animation?.cancel();level=l;m=boardFor(l,mode);at=m.start;beat=0;paused=win=false;note="Ready.";render()}
 function render(){
   const geom=(i)=>[i%m.w*60+32,Math.floor(i/m.w)*60+32];
   const [x,y]=geom(at),[gx,gy]=geom(m.goal),N=m.w*60+4;
   let svg='<svg viewBox="0 0 '+N+' '+N+'" aria-hidden="true" focusable="false"><defs><radialGradient id="'+mode+'-pearl" cx=".35" cy=".28" r=".7"><stop stop-color="#fff3d2"/><stop offset=".55" stop-color="#d4bdde"/><stop offset="1" stop-color="#785c9f"/></radialGradient></defs><rect width="100%" height="100%" fill="'+(marble?"#322522":"#132625")+'"/>';
   for(let i=0;i<m.w*m.w;i++){
     const [cx,cy]=geom(i),left=cx-30,top=cy-30;
     svg+='<rect x="'+(left+1)+'" y="'+(top+1)+'" width="58" height="58" rx="8" fill="'+(marble?(i%2?"#544136":"#614939"):(i%2?"#253943":"#26344c"))+'"/>';
     for(let d=0;d<4;d++){
       if(!open(m,i,d)){
         if((d===3||d===2)&&step(i,d,m.w)>=0)continue;
         const seg=[[left,top,left+60,top],[left,top,left,top+60],[left,top+60,left+60,top+60],[left+60,top,left+60,top+60]][d];
         svg+='<path d="M'+seg[0]+' '+seg[1]+'L'+seg[2]+' '+seg[3]+'" stroke="'+(marble?"#9f825e":"#a88bb6")+'" stroke-width="5"/>';
       }else if(!marble&&[2,3].includes(d)&&m.beams.has(edge(i,step(i,d,m.w)))){
         const on=beamActive(m,i,step(i,d,m.w),beat),seg=d===2?[left+5,top+60,left+55,top+60]:[left+60,top+5,left+60,top+55];
         svg+='<path d="M'+seg[0]+' '+seg[1]+'L'+seg[2]+' '+seg[3]+'" stroke="'+(on?"#ffdaba":"#b7d7d6")+'" stroke-width="'+(on?6:2)+'" stroke-dasharray="'+(on?"12 4":"2 9")+'"/>';
       }
     }
   }
   svg+='<circle cx="'+gx+'" cy="'+gy+'" r="19" fill="#30252a" stroke="#ffd69a" stroke-width="3"/><path d="M'+gx+' '+(gy-10)+'l3 7 7 3-7 3-3 7-3-7-7-3 7-3z" fill="#ffd69a"/><circle cx="'+x+'" cy="'+y+'" r="12" fill="url(#'+mode+'-pearl)" stroke="#fff2df" stroke-width="2"/></svg>';
   board.innerHTML=svg;
   const available=dirs.filter((_,d)=>open(m,at,d)).join(", ");
   stat.textContent=note+" Row "+(Math.floor(at/m.w)+1)+", column "+(at%m.w+1)+". Open directions: "+(available||"none")+".";
   if(!marble&&!win){const blocked=dirs.filter((_,d)=>open(m,at,d)&&beamActive(m,at,step(at,d,m.w),beat));stat.textContent+=" Ribbons blocking: "+(blocked.join(", ")||"none")+"."}
   controls.forEach(b=>b.disabled=paused||win);wait.disabled=paused||win;pause.disabled=win;
   pause.textContent=paused?"Resume":"Pause";pause.setAttribute("aria-pressed",String(paused));
   next.hidden=!win||level===plans.length-1;switches.forEach((b,i)=>b.setAttribute("aria-pressed",String(i===level)));
 }
 function move(d){
   if(win||paused)return;
   if(d===4){beat=(beat+1)%m.cycle;note="The light shifts.";render();return;}
   if(!open(m,at,d)){note="A stone edge holds the way.";render();return;}
   const from=at;let dest=step(at,d,m.w);
   if(!marble&&beamActive(m,at,dest,beat)){note="A ribbon is bright here. Wait one beat or turn.";render();return;}
   if(marble)dest=roll(m,at,d);else beat=(beat+1)%m.cycle;
   at=dest;win=at===m.goal;
   note=win?(marble?"The marble settles into the basin.":"The far arch opens at your touch."):marble?"Moonstone rolls "+moveText[d]+".":"You step "+moveText[d]+".";
   render();
   if(from!==at&&marble&&!matchMedia("(prefers-reduced-motion: reduce)").matches){
     animation?.cancel();
     const c=board.querySelector("svg circle:last-child");
     const dx=(from%m.w-at%m.w)*60,dy=(Math.floor(from/m.w)-Math.floor(at/m.w))*60;
     animation=c.animate([{translate:dx+"px "+dy+"px"},{translate:"0 0"}],{duration:Math.min(500,150+Math.hypot(dx,dy)/2),easing:"ease-out"});
   }
   if(win){(next.hidden?$('[data-act="reset"]'):next).focus({preventScroll:true})}
 }
 controls.forEach(b=>b.addEventListener("click",()=>move(Number(b.dataset.dir))));
 wait.addEventListener("click",()=>move(4));pause.addEventListener("click",()=>{animation?.finish();paused=!paused;note=paused?"Paused.":"Ready when you are.";render()});
 $('[data-act="reset"]').addEventListener("click",()=>reset(level));next.addEventListener("click",()=>{reset(level+1);board.focus({preventScroll:true})});
 host.addEventListener("keydown",e=>{const k=["ArrowUp","ArrowLeft","ArrowDown","ArrowRight"].indexOf(e.key);if(k>=0||(!marble&&e.code==="Space"&&e.target===board)){e.preventDefault();move(k<0?4:k)}});
 reset(0);
}
