/* The island as a pop-up book, for the map page. The painting lies printed across an open book, tilted on the table, and the
   places and some of the trees stand up out of it (ui/popbook.css; the cut-outs come from tools/book/popup.py).
     const world = GardenPopbook(box, {pick(id), over(id|null), tags:{id:[x,y]}})      tags: where each name rests, px of the painting
   ui/journey.js drives it as it drives the relief view: project(id) and projectPct(x,y) say where things are on the screen,
   overview(), closer(), flyTo(id) and fromPlace(id) move the camera, and onframe is called whenever it has moved.
   Names are ordinary buttons laid over the book, so they stay sharp; only their places are worked out here. */
window.GardenPopbook=(box,{pick,over,tags={}}={})=>{
const D=window.GardenPopup,[BW,BH]=D.book,[IX,IY]=D.island,K=D.k,calm=matchMedia("(prefers-reduced-motion: reduce)"),rad=Math.PI/180;
const mix=(a,b,t)=>a+(b-a)*t,keep=(v,a,b)=>Math.max(a,Math.min(b,v)),ease=t=>t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2;
const el=(tag,cls)=>{const n=document.createElement(tag);if(cls)n.className=cls;return n},wait=ms=>new Promise(r=>setTimeout(r,ms));
const root=el("div","pb flat"),book=el("div","pb-book"),half={l:el("div","pb-half l"),r:el("div","pb-half r")},whole=el("i","pb-whole");
root.setAttribute("aria-hidden","true");
for(const[k,v]of Object.entries({bw:BW,bh:BH,sw:D.sheet[0],sh:D.sheet[1]}))root.style.setProperty("--"+k,v);
const cover=el("div","pb-cover"),crest=new Image();crest.src="ui/emblem.svg";crest.alt="";cover.append(crest,"Garden of",el("br"),"Many Selves");
half.l.append(el("i","pb-print"),cover);half.r.append(el("i","pb-print"));
const svg=document.createElementNS("http://www.w3.org/2000/svg","svg"),lines=[0,1,2].map(()=>svg.appendChild(document.createElementNS(svg.namespaceURI,"path"))),light=el("i","pb-light");
svg.setAttribute("class","pb-way");svg.setAttribute("viewBox","0 0 1536 1024");
const u$=v=>"calc(var(--u)*"+v.toFixed(1)+"px)",pops={},piece={};
for(const p of D.pieces){
 // a cut-out is a little larger than its print, so it stands proud of the page
 const G=p.hit?1.14:1.05,w=p.at[2]*G,h=p.at[3]*G,x=p.at[0]-(w-p.at[2])/2,y=p.at[1]-(h-p.at[3]),n=el("div","pb-pop"+(p.hit?" place":"")),cut=el("i","pb-cut"),side=x+w/2<768?"l":"r",X=IX+x*K-(side==="r"?BW/2:0),far=Math.abs(x+w/2-768)/768;
 Object.assign(n.style,{left:u$(X),top:u$(IY+y*K),width:u$(w*K),height:u$(h*K)});
 n.style.setProperty("--st",p.stand);n.style.setProperty("--dl",(.1+far*.45+(1-(y+h)/1024)*.35).toFixed(2)+"s");n.style.setProperty("--sd",(-((x*7+y*3)%74)/10).toFixed(1)+"s");
 cut.style.setProperty("--sx",p.cut[0]*G);cut.style.setProperty("--sy",p.cut[1]*G);n.style.setProperty("--g",G);n.append(cut);
 if(p.hit){
  const hit=el("i","pb-hit"),pts=[];for(let i=0;i<p.hit.length;i+=2)pts.push(p.hit[i]+"% "+p.hit[i+1]+"%");hit.style.clipPath="polygon("+pts.join()+")";
  hit.onclick=()=>pick?.(p.id);hit.onpointerenter=e=>{if(e.pointerType!=="touch")over?.(p.id)};hit.onpointerleave=()=>over?.(null);n.append(hit);
 }
 half[side].append(n);pops[p.id]=n;piece[p.id]={...p,at:[x,y,w,h]};
}
Object.assign(svg.style,{left:u$(IX),top:u$(IY),width:u$(1536*K),height:u$(1024*K)});
book.append(whole,half.l,half.r,svg,light);root.append(book);
const flies=el("canvas","pb-flies");
box.prepend(root);root.after(flies);window.Garden?.fireflies?.(flies);

/* ---------- the camera: a point of the book (fx,fy) held at a point of the screen (cx,cy), z times nearer, tilted back */
let W=0,H=0,u=.5,fit=.5,P=2000,home={},cam={},lean={x:0,y:0,tx:0,ty:0},move=0,busy=false,zoomed=false,shown=false,paused=false,wide=false;
const phone=()=>innerWidth<=700;
function put(X,Y,up=0,stand=90,c=cam,s=u){
 const k=s*c.z,a=(c.tilt+lean.x)*rad,b=lean.y*rad;let x=(X-c.fx)*k,y=(Y-c.fy)*k-up*k*Math.cos(stand*rad),q=up*k*Math.sin(stand*rad);
 const x1=x*Math.cos(b)+q*Math.sin(b),q1=-x*Math.sin(b)+q*Math.cos(b),y1=y*Math.cos(a)-q1*Math.sin(a),q2=y*Math.sin(a)+q1*Math.cos(a),px=c.cx+x1,py=c.cy+y1,f=P/(P-q2);
 return{x:home.cx+(px-home.cx)*f,y:home.cy+(py-home.cy)*f};
}
const on=(x,y)=>[IX+x*K,IY+y*K];
// the size at which the whole book, with everything standing in it, fills the box
function measure(){
 W=box.clientWidth;H=box.clientHeight;if(!W||!H)return;
 const tilt=phone()?33:36,edge=[[8,30],[BW-8,30],[8,BH-20],[BW-8,BH-20]],tops=Object.values(piece).map(p=>[IX+(p.at[0]+p.at[2]/2)*K,IY+(p.at[1]+p.at[3])*K,p.at[3]*K,p.stand]),was={...lean};
 lean.x=lean.y=0;home={cx:W/2,cy:H/2};let lo=.05,hi=2;const across=phone()?1.95:1;
 const size=s=>{P=BW*s*2.05;let l=1e9,r=-1e9,t=1e9,b=-1e9;const c={fx:BW/2,fy:BH/2,z:1,cx:home.cx,cy:home.cy,tilt};for(const q of[...edge.map(e=>put(...e,0,90,c,s)),...tops.map(e=>put(...e,c,s))]){l=Math.min(l,q.x);r=Math.max(r,q.x);t=Math.min(t,q.y);b=Math.max(b,q.y)}return{l,r,t,b}};
 for(let i=0;i<22;i++){const s=(lo+hi)/2,z=size(s);if(z.r-z.l<W*across-(phone()?0:14)&&z.b-z.t<H-(phone()?6:16))lo=s;else hi=s}
 fit=lo;let z=size(fit);home.cy+=(H-(z.t+z.b))/2;z=size(fit);home.cy+=(H-(z.t+z.b))/2;P=BW*fit*2.05;wide=z.r-z.l>W+4;home.half=(z.r-z.l)/2;Object.assign(lean,was);
 home.base={fx:BW/2,fy:BH/2,z:1,cx:home.cx,cy:home.cy,tilt};
 root.style.perspective=P+"px";root.style.setProperty("--ox",home.cx+"px");root.style.setProperty("--oy",home.cy+"px");
}
const scale=v=>{u=v;root.style.setProperty("--u",v.toFixed(5))};
function draw(){
 book.style.transform="translate3d("+cam.cx.toFixed(2)+"px,"+cam.cy.toFixed(2)+"px,0) rotateX("+(cam.tilt+lean.x).toFixed(3)+"deg) rotateY("+lean.y.toFixed(3)+"deg) scale3d("+[cam.z,cam.z,cam.z].map(v=>v.toFixed(4))+") translate3d("+(-cam.fx*u).toFixed(2)+"px,"+(-cam.fy*u).toFixed(2)+"px,0)";
 api.onframe?.();
}
// at rest the nearness goes into the layout itself, so the pictures are drawn afresh at that size and stay sharp
function settle(){const k=Math.min(1.3,u*cam.z);cam.z=u*cam.z/k;scale(k);run();draw()}
function to(target,ms){
 const token=++move,size=target.size??fit,a={...cam,s:u*cam.z},b={...home.base,...target,s:size};delete b.size;
 const at=e=>{for(const k of["fx","fy","cx","cy","tilt"])cam[k]=mix(a[k],b[k],e);cam.z=a.s*Math.pow(b.s/a.s,e)/u};
 if(ms<=1||calm.matches){at(1);busy=false;settle();return Promise.resolve()}
 busy=true;let on=0,last=0;                                                 // held back while a picture is still being drawn
 return new Promise(done=>{(function step(now){if(token!==move)return done();on+=last?keep(now-last,0,50):0;last=now;const k=keep(on/ms,0,1);at(ease(k));draw();if(k<1)requestAnimationFrame(step);else{busy=false;settle();done()}})(performance.now())});
}
const bounds=()=>{const k=u*cam.z,span=Math.max(0,home.half*(k/fit)-W/2)/k,fall=Math.max(0,BH*k*.76/2-H*.36)/k;return{x:[BW/2-span,BW/2+span],y:[BH/2-fall,BH/2+fall]}};
const inside=c=>{const b=bounds();c.fx=keep(c.fx,...b.x);c.fy=keep(c.fy,...b.y);return c};
const heart=id=>{const p=piece[id]||piece.door;return on(p.at[0]+p.at[2]/2,p.at[1]+p.at[3]*.72)};
// a phone holds the book a little closer than it can show whole: it opens on the next place and slides from side to side
function start(){const b={...home.base};if(wide){const span=Math.max(0,home.half-W/2)/fit;b.fx=keep(from?mix(heart(from)[0],heart(next)[0],.5):heart(next)[0],BW/2-span,BW/2+span)}return b}
let next="self",from=null;
// whatever stands between the reader and a place folds down while they fly to it
function clear(id){
 const t=piece[id],[x,y,w,h]=t?t.at:[0,0,0,0];
 for(const k in piece){const[a,b,c,d]=piece[k].at;pops[k].classList.toggle("aside",!!t&&k!==id&&b+d>y+h&&b<y+h*1.5&&a<x+w*.95&&a+c>x+w*.05)}
}

/* ---------- a gentle lean towards the pointer, and dragging when there is more than fits */
let leaning=0;
function follow(){leaning=0;if(paused||busy)return;lean.x+=(lean.tx-lean.x)*.09;lean.y+=(lean.ty-lean.y)*.09;const left=Math.abs(lean.tx-lean.x)+Math.abs(lean.ty-lean.y);if(left<.01){lean.x=lean.tx;lean.y=lean.ty}draw();if(left>=.01)leaning=requestAnimationFrame(follow)}
const nudge=()=>{if(!leaning&&!busy&&!paused)leaning=requestAnimationFrame(follow)};
box.addEventListener("pointermove",e=>{if(e.pointerType!=="mouse"||calm.matches||!shown||drag)return;const r=box.getBoundingClientRect();lean.ty=((e.clientX-r.left)/r.width-.5)*5.4;lean.tx=((e.clientY-r.top)/r.height-.5)*-4.2;nudge()});
box.addEventListener("pointerleave",()=>{lean.tx=lean.ty=0;nudge()});
let drag=null,glide=0;
const loose=()=>zoomed||wide;
box.addEventListener("pointerdown",e=>{if(paused||!loose()||busy||!e.isPrimary)return;cancelAnimationFrame(glide);drag={x:e.clientX,y:e.clientY,fx:cam.fx,fy:cam.fy,moved:false,vx:0,vy:0,lx:e.clientX,ly:e.clientY,t:e.timeStamp}});
addEventListener("pointermove",e=>{
 if(!drag)return;const dx=e.clientX-drag.x,dy=e.clientY-drag.y,k=u*cam.z;if(!drag.moved&&Math.hypot(dx,dy)<6)return;drag.moved=true;
 const dt=Math.max(8,e.timeStamp-drag.t);drag.vx=mix(drag.vx,(e.clientX-drag.lx)/dt,.5);drag.vy=mix(drag.vy,(e.clientY-drag.ly)/dt,.5);drag.lx=e.clientX;drag.ly=e.clientY;drag.t=e.timeStamp;
 cam.fx=drag.fx-dx/k;cam.fy=drag.fy-dy/k/.76;inside(cam);draw();
});
const drop=()=>{
 const d=drag;drag=null;if(!d?.moved||calm.matches)return;let vx=d.vx*16,vy=d.vy*16;
 (function on(){if(drag||busy||Math.hypot(vx,vy)<.25)return;const k=u*cam.z;cam.fx-=vx/k;cam.fy-=vy/k/.76;inside(cam);draw();vx*=.93;vy*=.93;glide=requestAnimationFrame(on)})();
};
addEventListener("pointerup",drop);addEventListener("pointercancel",drop);

/* ---------- opening: the closed book, its cover swinging over, and everything rising in a wave from the fold */
const loaded=Promise.race([Promise.all(["map","popup","cover-tall"].map(n=>{const i=new Image();i.src="art/book/"+n+".webp";return i.decode().catch(()=>{})})),wait(6000)]);
let opening=null,fresh=false,rest=0;
const stand=()=>{root.classList.remove("shut","swing","flat");root.classList.add("open","named","up");shown=true;api.onframe?.()};
async function rise(){
 root.classList.remove("flat","swing");root.classList.add("open");shown=true;
 await wait(620);root.classList.add("named");api.onframe?.();await wait(760);root.classList.add("up");
}
function open(whole){
 if(opening)return opening;
 if(calm.matches||paused){loaded.then(()=>root.classList.add("ready"));stand();return opening=Promise.resolve()}
 if(whole){fresh=true;root.classList.add("shut");Object.assign(cam,start(),{fx:BW*.75,z:.9});draw()}
 return opening=loaded.then(async()=>{
  root.classList.add("ready");
  if(whole){await wait(460);if(!paused){to(start(),1200);root.classList.add("swing");root.classList.remove("shut");await wait(980)}fresh=false}
  if(paused)stand();else await rise();
 });
}
function run(){const d=api.route;if(!d)return;const k=u*K,o=[IX*u,IY*u];light.style.offsetPath='path("'+d.replace(/(-?[\d.]+)[ ,](-?[\d.]+)/g,(m,x,y)=>(o[0]+x*k).toFixed(1)+" "+(o[1]+y*k).toFixed(1))+'")'}

const api={
 book:true,route:"",onframe:null,onzoom:null,
 project(id){const t=tags[id];return t?{...put(...on(...t)),on:true}:null},
 // the top of a standing cut-out (the arch stands for the way in)
 crown(id){const p=piece[id]||piece.door,[x,y,w,h]=p.at;return put(...on(x+w/2,y+h),h*K,p.stand)},
 projectPct(x,y){return put(...on(x*15.36,y*10.24))},
 hover(id){for(const k in pops)pops[k].classList.toggle("on",k===id)},
 setMist(list){for(const{id,amount}of list)pops[id]?.classList.toggle("mist",!!amount)},
 // the painted way from one place (null: the arch) to the next, in the painting's own px
 way(d,to,at){next=to;from=at;api.route=d;for(const l of lines)l.setAttribute("d",d);for(const k in pops)pops[k].classList.toggle("next",k===to);if(W)run()},
 land(){++move;busy=zoomed=false;clear();measure();cam=start();settle()},
 // all: the whole book, even where the screen usually holds only a part of it
 overview(ms=700,all=false){zoomed=false;clear();cancelAnimationFrame(glide);return to(all&&wide?{size:fit*(W-10)/(home.half*2)}:start(),ms)},
 get small(){return u*cam.z*BW<520},
 get whole(){return !zoomed&&(!wide||u*cam.z<fit*.9)},
 closer(ms=700,id){zoomed=true;const[x,y]=heart(id||next),k=fit*(wide?1.45:1.9);return to({fx:x,fy:y,cx:W/2,cy:H*.56,tilt:42,size:k},ms).then(()=>{inside(cam);draw()})},
 flyTo(id,ms=900){const[x,y]=heart(id);clear(id);return to({fx:x,fy:y,cx:W/2,cy:H*.62,tilt:58,size:fit*(wide?2.6:3.6)},ms)},
 fromPlace(id,ms=1100){const[x,y]=heart(id);zoomed=false;setTimeout(clear,ms*.3);Object.assign(cam,{fx:x,fy:y,cx:W/2,cy:H*.62,tilt:58,z:fit*(wide?2.4:3.2)/u});draw();return to(start(),ms)},
 intro(){return open(true)},open,get opening(){return fresh},
 // out of sight the book rests, once whatever covers it has faded in
 pause(v){paused=!!v;clearTimeout(rest);if(v)rest=setTimeout(()=>root.style.display=flies.style.display="none",shown?700:0);else root.style.display=flies.style.display=""},wasDrag(){return !!drag?.moved},get zoomed(){return zoomed},get shown(){return shown}
};
const refit=()=>{if(!box.clientWidth)return;const was=[W,H];measure();if(was[0]===W&&was[1]===H)return;if(busy&&was[0])++move,busy=false;zoomed=false;cam=start();if(root.classList.contains("shut"))Object.assign(cam,{fx:BW*.75,z:.9});scale(fit);run();draw();api.onzoom?.(false)};
measure();cam=start();scale(fit);draw();
if(window.ResizeObserver)new ResizeObserver(refit).observe(box);else addEventListener("resize",refit);
return api;
};
