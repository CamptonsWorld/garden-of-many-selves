/* The Garden's paintings, parted into four soft layers that drift a little against each other (art/layers, made by
   tools/layers/cut.py). At rest they add up to the painting itself, so nothing about the picture changes but its depth.
   GardenLayers.mount(host, scene, {pos, over, calm, at, flat, enter, scrolls}) lays a scene over any positioned box, cropped just
   as object-fit:cover with that object-position would crop the painting.
     over   how much larger than the box it is drawn, so its edges stay out of sight
     calm   scales the movement          at     the point you walk towards, in the painting
     flat   the <img> of the painting underneath: it is held at the same size, so the layers ease in unseen
     enter  arrive at a walk instead of starting still, when the layers are at hand        scrolls  the far layers fall behind as the page scrolls
   walk(ms) steps forward into the picture, walk(ms, true) goes right through it; pass(ms, dir, leaving, each) draws the scenery
   across, as on a paper stage, and tells each how far along it is (ui/gallery.js); level() brings the layers to rest and level(false) lets them drift again. The layers are left out for anyone who asks for less motion or less data.
   GardenLayers.story remembers, in this browser only, that someone has read the opening and met their Atlas. */
window.GardenLayers=(()=>{
"use strict";
const skip=true; // Keep the original, still room illustrations; experimental layers remain available as source only.
const root=(document.currentScript?.src||"").replace(/ui\/layers\.js.*$/,"");
const PLACES="self grove pool intuition sun moon labyrinth oracle-refined water crypt library campfire cove atlas".split(" ");
const SCENES=new Set(["door","atlas-secret","crypt-goddess",..."wardrobe character mirror hearth together familiar tending".split(" ").map(p=>"yours-"+p),...PLACES.map(p=>p+"-path"),...PLACES.filter(p=>p!=="crypt").map(p=>p+"-room")]);
const src=(scene,i)=>root+"art/layers/"+scene+"-"+i+".webp",files=scene=>SCENES.has(scene)?[0,1,2,3].map(i=>src(scene,i)):[];
// back to front, in pixels on a 1280-wide picture: how far each layer leans with the pointer, how far it drifts by
// itself, how far off it starts when you arrive at a walk, how fast it comes towards you when you step forward or go
// right through, how far it falls behind as the page is scrolled, and how much of the picture's width it goes by when the
// scenery is drawn across
const LEAN=[-9,4,14,27],DRIFT=[4,3,7,12],NEAR=[0,.018,.04,.066],STEP=[.5,1.5,2.6,4],THROUGH=[2.6,3.3,4.4,6],FALL=[64,40,18,0],SIDE=[.045,.13,.25,.40];
const live=new Set();let px=0,py=0,seen=-1e5,running=false;
addEventListener("pointermove",e=>{if(e.pointerType==="touch")return;px=e.clientX/innerWidth*2-1;py=e.clientY/innerHeight*2-1;seen=performance.now()},{passive:true});
function draw(s,t){
 const a=t/1000,u=s.unit*s.calm*s.amp,e=s.enter?1-Math.min(1,(t-s.born)/2600):0,settle=e*e*e,q=s.step,w=!s.through?q*q:q<.5?2*q*q:1-2*(1-q)*(1-q),reach=s.through?THROUGH:STEP,fall=s.scrolls?Math.min(1,scrollY/innerHeight)*s.unit:0;
 if(s.side){const c=s.side,m=Math.min(1,(c.on+=Math.min(50,Math.max(0,t-(c.last??t))))/c.ms),k=m<.5?4*m*m*m:1-Math.pow(2-2*m,3)/2;c.last=t;s.aside=c.from+(c.to-c.from)*k;c.over=m>=1;c.each?.(k)}
 const side=s.aside*s.width;
 s.layers.forEach((el,i)=>{
  const x=side*SIDE[i]-s.x*LEAN[i]*u+DRIFT[i]*u*(Math.sin(a/2.7+i*1.3)*.7+Math.sin(a/1.6+i*2.1)*.3),y=-s.y*LEAN[i]*.5*u+DRIFT[i]*.45*u*Math.sin(a/3.3+i*1.9)+FALL[i]*fall;
  const k=s.over*(1-NEAR[i]*settle)*(1+reach[i]*w)*(i?1:1+.012*s.amp*(1+Math.sin(a/5))),r=i>1?(i-1)*.07*s.amp*Math.sin(a/3.1+i):0;
  el.style.transform="translate3d("+x.toFixed(2)+"px,"+y.toFixed(2)+"px,0) rotate("+r.toFixed(3)+"deg) scale("+k.toFixed(4)+")";
  if(i)el.style.opacity=q>.45&&!s.through?Math.max(0,1-(q-.45)/.5*(1+i*.25)).toFixed(3):"";
 });
}
function frame(t){
 let any=false;
 for(const s of live){
  if(!s.el.isConnected){s.stop();continue}
  if(!s.shown||document.hidden)continue;any=true;
  const away=t-seen>5000,dt=Math.min(3,(t-(s.last||t))/16.7);s.last=t;
  s.x+=((away?0:px)-s.x)*Math.min(1,.035*dt);s.y+=((away?0:py)-s.y)*Math.min(1,.035*dt);s.amp+=((s.flat?0:1)-s.amp)*Math.min(1,(s.flat?.16:.018)*dt);
  if(s.go)s.step=Math.min(1,Math.max(0,(t-s.go.at)/s.go.ms));
  draw(s,t);
  if(s.go&&s.step>=1){const done=s.go.done;s.go=null;done()}
  if(s.side?.over){const c=s.side;s.side=null;c.done()}
 }
 if(any)requestAnimationFrame(frame);else running=false;
}
function wake(){if(!running&&live.size){running=true;requestAnimationFrame(frame)}}
document.addEventListener("visibilitychange",wake);
function mount(host,scene,{pos="50% 50%",over=1.075,calm=1,at="50% 45%",flat=null,enter=false,scrolls=false}={}){
 const el=document.createElement("div"),view=document.createElement("div");el.className="gl-scene";view.className="gl-view";el.setAttribute("aria-hidden","true");el.append(view);host.append(el);
 let nat=null;const layers=[],mist=document.createElement("i"),[ax,ay]=at.split(" ").map(v=>parseFloat(v)/100);mist.className="gl-mist";
 const s={el,layers,over,calm,enter,scrolls,x:0,y:0,amp:0,step:0,aside:0,unit:1,width:0,born:performance.now(),shown:true,stop(){live.delete(s);io.disconnect();ro.disconnect()}};
 function fit(){
  if(!nat)return;const W=el.clientWidth,H=el.clientHeight,k=Math.max(W/nat[0],H/nat[1]),w=nat[0]*k,h=nat[1]*k,[fx,fy]=pos.split(" ").map(v=>parseFloat(v)/100),x=(W-w)*fx,y=(H-h)*fy;
  view.style.cssText="width:"+w+"px;height:"+h+"px;left:"+x+"px;top:"+y+"px";s.unit=Math.min(1.5,Math.max(.5,w/1280));s.width=w;
  if(flat){flat.style.transformOrigin=(x+w*ax)+"px "+(y+h*ay)+"px";flat.style.transform="scale("+over+")";flat.style.animation="none"}
 }
 const io=new IntersectionObserver(es=>{s.shown=es[es.length-1].isIntersecting;s.last=0;if(s.shown)wake()}),ro=new ResizeObserver(fit);io.observe(el);ro.observe(el);
 const known=()=>{if(!nat&&flat.naturalWidth){nat=[flat.naturalWidth,flat.naturalHeight];fit()}},loose=()=>{if(flat)flat.style.transform=flat.style.transformOrigin=flat.style.animation=""};
 if(flat&&!skip)flat.complete?known():flat.addEventListener("load",known,{once:true});
 const waits=skip||!SCENES.has(scene)?[Promise.reject()]:files(scene).map((href,i)=>{
  const d=document.createElement("div");d.className="gl-layer";d.style.backgroundImage="url('"+href+"')";d.style.transformOrigin=at;d.style.transform="scale("+over+")";view.append(d);layers.push(d);if(!i)view.append(mist);
  const im=new Image();im.src=href;return im.decode().then(()=>{if(!i&&!nat){nat=[im.naturalWidth,im.naturalHeight];fit()}});
 });
 // the painting itself is already on the page underneath: the layers ease in over it once all four are here
 const asked=performance.now(),ready=Promise.all(waits).then(()=>{s.born=performance.now();if(s.born-asked>350)s.enter=false;live.add(s);draw(s,s.born);wake();el.offsetWidth;el.classList.add("on");return true},()=>{s.stop();el.remove();loose();return false});
 return{el,ready,level(on=true){s.flat=on;el.classList.toggle("still",on)},remove(){s.stop();el.remove();loose()},
  walk(ms=1400,through=false){if(!live.has(s))return Promise.resolve();s.through=through;return new Promise(done=>{s.go={at:performance.now(),ms,done};wake()})},
  pass(ms,dir,leaving=false,each=null){if(!live.has(s))return Promise.resolve(each?.(1));return new Promise(done=>{s.side={ms,done,each,on:0,from:leaving?s.aside:dir*.6,to:leaving?-dir:0};draw(s,performance.now());wake()})},
  rest(){s.go=null;s.step=0;s.born=performance.now();layers.forEach(l=>l.style.opacity="");wake()}};
}
const KEY="garden-storybook-v1",MARKS=["garden-visited-places-v1","garden-daily-tending-v1","atlas-reflection-pool-v1","garden-profile-v1","garden-character-v1","garden-flower-keepsakes-v1","garden-intention-plots-v1","garden-personal-quests-v1"];
const tab={};
const story={
 get(){try{return{...JSON.parse(localStorage.getItem(KEY)),...tab}}catch{return{...tab}}},
 set(k){tab[k]=true;try{localStorage.setItem(KEY,JSON.stringify(story.get()))}catch{}},
 // someone who already keeps things here has no need of an introduction
 get known(){try{return !!story.get().atlas||MARKS.some(k=>{const v=localStorage.getItem(k);return v&&v!=="[]"&&v!=="{}"})}catch{return !!tab.atlas}}
};
return{mount,story,files,on:!skip,has:s=>SCENES.has(s)};
})();
