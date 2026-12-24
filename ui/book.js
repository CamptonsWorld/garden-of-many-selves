/* Turns the pages of the Garden's open book (ui/book.css).
     const book = GardenBook(el)             el is a .bk with .bk-paper and a .bk-body of .bk-spread, all but one hidden
     book.show(spread)                       straight there, no turn
     book.turn(spread, change)               turns a page to it, forwards or back by the order they stand in; a promise.
                                             change() is where the labels round the page switch over. Asked for while a page is
                                             still turning, it hurries that one along and then turns to whatever was asked for last
     book.open()                             the closed book opens on the spread that is showing
     book.wake(up)                           for a painting with an open book in it: ours comes up over that one, at a blank page,
                                             and a leaf turns to the spread that is showing. up() is where the page lets it be seen
   A leaf is cut into strips that follow a soft curl. Each strip carries a slice of the page it lifts and of the page behind
   it, copied for the length of the turn and hidden from screen readers. The cuts fall on whole pixels, each strip reaches a
   little under the next, and the edge that lies on top is always the start of its own sheet: anywhere else the browser
   softens it, and a pale line runs down the page. That is also why the back is mirrored inside its sheet. Anyone who asks for
   less motion just sees the page. */
window.GardenBook=(()=>{
"use strict";
const ROOT=document.currentScript.src,calm=matchMedia("(prefers-reduced-motion: reduce)").matches,STRIPS=14,UNDER=6,ease=t=>t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2;
const el=(cls,...kids)=>{const n=document.createElement("div");n.className=cls;n.append(...kids);return n};
function copy(node){
 const c=node.cloneNode(true),from=node.querySelectorAll("input,textarea,select"),to=c.querySelectorAll("input,textarea,select");
 to.forEach((f,i)=>{if(f.type!=="file")f.value=from[i].value;f.removeAttribute("name")});
 c.querySelectorAll("audio,video,iframe,script").forEach(n=>n.remove());
 // a painting's own ids (its gradients) are found on the page itself, so a copy needs none
 for(const n of[c,...c.querySelectorAll("[id]")])n.removeAttribute("id");
 c.hidden=false;c.classList.remove("bk-half-off");if(node.previousElementSibling?.classList.contains("bk-page"))c.classList.add("r");return c;
}
const art=n=>new URL("../art/book/"+n+".webp",ROOT).href;let ready=null;
const needs=()=>["leaf",matchMedia("(max-width:760px)").matches?"single":document.querySelector(".bk.deep")?"tall":"wide"].map(art);
const pictures=()=>ready??=Promise.race([Promise.all([...needs(),...(document.querySelector(".bk.deep")?[]:[art("cover"),new URL("emblem.svg",ROOT).href])].map(h=>{const i=new Image();i.src=h;return i.decode().catch(()=>{})})),new Promise(r=>setTimeout(r,2500))]);
function make(book){
 const body=book.querySelector(".bk-body"),paper=book.querySelector(".bk-paper"),spreads=()=>[...body.children].filter(n=>n.classList.contains("bk-spread"));
 let now=spreads().find(s=>!s.hidden)||spreads()[0],busy=null,asked=0,rush=1;
 const free=()=>{book.classList.remove("turning");busy=null;rush=1};
 const single=()=>getComputedStyle(now).display==="block";
 const half=(s,i)=>single()?(i?null:s):s.children[i];
 // Back and Next are printed on the pages, as far as a turning leaf is concerned
 const nav=book.querySelector(".bk-nav"),print=()=>{if(!nav)return null;const c=el("bk-printed",copy(nav));return c};
 // one leaf: what its front and its back carry (a page to copy, "cover", or nothing at all), and the labels printed on them
 function leaf(front,back,fn,bn){
  const turn=el("bk-turn");turn.setAttribute("aria-hidden","true");turn.inert=true;book.append(turn);
  const css=getComputedStyle(turn),W=parseFloat(css.width),deep=parseFloat(css.perspective),cut=i=>i<STRIPS?Math.round(i*W/STRIPS):W;
  const side=(what,i,isBack)=>{
   const inner=el("bk-in"),label=isBack?bn:fn;inner.style.width=W+"px";inner.style.left=-cut(i)+"px";
   if(what==="cover"){inner.classList.add("cover");const p=el("bk-plate"),e=new Image();e.src=new URL("emblem.svg",ROOT);e.alt="";p.append(e,"Garden of",document.createElement("br"),"Many Selves");inner.append(p)}
   else if(what){inner.append(what.cloneNode(true));if(label)inner.append(label.cloneNode(true))}
   return el("bk-face"+(isBack?" back":""),inner);
  };
  const f=front&&front!=="cover"?copy(front):front,b=back?copy(back):null;
  // from the fold outwards: each strip is painted over the edge of the one before it, and is always the nearer of the two
  const strips=Array.from({length:STRIPS},(_,i)=>{
   const w=cut(i+1)-cut(i),near=side(f,i,false),far=side(b,i,true),dim=el("bk-dim"),dim2=el("bk-dim far"),s=el("bk-strip",near,far,dim,dim2);
   s.style.width=w+UNDER+"px";turn.append(s);return{s,w,near,far,dim,dim2,over:false};
  });
  return{turn,W,pose(t,stiff){
   let x=0,z=0,was=null;const lag=stiff?.06:.34,turnAt=u=>Math.PI*ease(Math.min(1,Math.max(0,t*(1+lag)-lag*(1-u))));
   strips.forEach((p,i)=>{
    const a=turnAt(i/(STRIPS-1)),here=.30*Math.pow(Math.sin(a),1.25)-Math.min(.1,(turnAt((i+1)/(STRIPS-1))-a)*.4),x1=x+p.w*Math.cos(a),z1=z+p.w*Math.sin(a);was??=here;
    p.s.style.transform="translate3d("+x.toFixed(2)+"px,0,"+z.toFixed(2)+"px) rotateY("+(-a*180/Math.PI).toFixed(3)+"deg)";
    // its back shows once its outer edge is seen to the left of its inner one
    const over=x1*(deep-z)<x*(deep-z1);if(over!==p.over){p.over=over;p.near.style.visibility=over?"hidden":"visible";p.far.style.visibility=over?"visible":"hidden"}
    // each strip shades from its neighbour's tone to its own, so the curl reads as one surface
    p.dim.style.opacity=Math.max(0,was).toFixed(3);p.dim2.style.opacity=Math.max(0,here).toFixed(3);was=here;x=x1;z=z1;
   });
   return x/W;
  },remove(){turn.remove()}};
 }
 // plays one or more leaves; done runs as the last one lands. far(i) is told how far across each leaf reaches
 function play(leaves,{ms=950,gap=110,back=false,stiff=false,each}={}){
  const r=el("bk-shade r"),l=el("bk-shade l");book.append(r,l);
  return new Promise(done=>{
   const total=ms+gap*(leaves.length-1);let at=0,last=0;
   (function step(t){
    // the clock never runs far ahead of what has been drawn: a slow first picture holds the leaf, it doesn't skip it
    at+=last?Math.min(50,Math.max(0,t-last))*rush:0;last=t;const shade=[0,0];
    leaves.forEach((f,i)=>{let p=Math.min(1,Math.max(0,(at-i*gap)/ms));if(back)p=1-p;const far=f.pose(p,stiff);f.turn.style.zIndex=String(far>0?20-i:20+i);
     const lift=1-Math.abs(far);if(far>0)shade[0]=Math.max(shade[0],Math.min(1,lift*2.4)*(.25+.75*far));else shade[1]=Math.max(shade[1],Math.min(1,lift*2.4)*(.25+.75*-far));each?.(i,far,p)});
    r.style.opacity=(shade[0]*.85).toFixed(3);l.style.opacity=(shade[1]*.85).toFixed(3);
    if(at<total)requestAnimationFrame(step);else{r.remove();l.remove();done()}
   })(performance.now());
  });
 }
 function show(s){spreads().forEach(x=>x.hidden=x!==s);now=s;return s}
 function turn(to,change){
  if(!to)return Promise.resolve();
  if(busy){const mine=++asked;rush=3;return busy.then(()=>mine===asked?turn(to,change):undefined)}
  if(to===now){change?.();return Promise.resolve()}
  const from=now,all=spreads(),back=all.indexOf(to)<all.indexOf(from);
  if(calm||document.hidden){change?.();show(to);return Promise.resolve()}
  const one=single(),before=print();change?.();const after=print();to.hidden=false;book.classList.add("turning");
  // underneath lie the page that stays and the page that comes; the leaf carries the other two
  const under=back?from:to,over=back?to:from;let f;
  if(one){f=leaf(over,null,back?after:before);over.classList.add("bk-half-off")}
  else{f=leaf(half(over,1),half(under,0),back?after:before,back?before:after);half(over,1).classList.add("bk-half-off");half(under,0).classList.add("bk-half-off")}
  f.pose(back?1:0);now=to;
  busy=play([f],{back}).then(()=>{book.querySelectorAll(".bk-half-off").forEach(n=>n.classList.remove("bk-half-off"));show(to);f.remove();free()});
  return busy;
 }
 // the closed book: its cover, then a leaf or two, swing over, and the left-hand side comes out from under them
 function open(){
  if(calm||document.hidden||busy)return Promise.resolve();
  book.classList.add("closed");
  return busy=pictures().then(swing);
 }
 function swing(){
  const one=single(),s=now,left=one?null:half(s,0),leaves=[leaf("cover",null),leaf(null,null),leaf(null,left)];
  book.classList.remove("closed");book.classList.add("turning","opening");left?.classList.add("bk-half-off");
  // the cover lies on top from the first moment: without this the bare leaf after it showed until the swing began
  leaves.forEach((f,i)=>{f.pose(0);f.turn.style.zIndex=String(20-i)});
  const clip=x=>{const c=one?"":"inset(-12% -6% -12% "+(50-Math.max(0,-x)*47.2-(x<-.98?6:0)).toFixed(2)+"%)";paper.style.clipPath=c};clip(1);
  return soon(650).then(()=>{book.classList.add("swing");return play(leaves,{ms:1150,gap:170,each:(i,far)=>{if(!i)clip(far)}})}).then(()=>{
   paper.style.clipPath="";left?.classList.remove("bk-half-off");leaves.forEach(f=>f.remove());book.classList.remove("opening","swing");free()});
 }
 // a moment's wait, a shorter one for somebody in a hurry
 const soon=ms=>new Promise(r=>{const t0=performance.now();(function f(){performance.now()-t0>=ms/rush?r():requestAnimationFrame(f)})()});
 function wake(up=()=>{}){
  if(calm||document.hidden||busy){up();return Promise.resolve()}
  return busy=pictures().then(async()=>{
   const left=single()?null:half(now,0),f=leaf(null,left);
   book.classList.add("turning");left?.classList.add("bk-half-off");f.pose(0);
   await soon(30);up();await soon(340);await play([f],{ms:1150});
   left?.classList.remove("bk-half-off");f.remove();free()});
 }
 return{show,turn,open,wake,get now(){return now},get busy(){return !!busy},spreads,single};
}
make.pictures=pictures;
return make;
})();
