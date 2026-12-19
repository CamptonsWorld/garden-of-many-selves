"use strict";
const $=id=>document.getElementById(id);
const stops=[
 ["At the threshold","The first stone is cool and silver. Walk when you’re ready.","Walk toward the first lantern"],
 ["Fern Lantern","A moth pauses above the ferns. You can pause here too.","Follow the outer curve"],
 ["Rain Lantern","A drop falls from an ivy leaf, then another. There is nothing you need to catch up to.","Wind inward"],
 ["Star Lantern","The light moves across the stones. What is one ordinary thing you’re glad you noticed?","Follow the curve"],
 ["Still Lantern","The sounds from the edge are farther away now. A pale flower waits at the center.","Go to the center"],
 ["At the center","Moonflowers lean into the circle. A silver cup is tucked between the petals.",""]
];
const marks=[0,.19,.41,.62,.81,1];
const svg="http://www.w3.org/2000/svg";
const points = [[320,622]];
for(let i=0;i<=400;i++){
 const t=i/400;
 const a=Math.PI/2+t*10.0*Math.PI;
 const radius=272*(1-t);
 points.push([320+Math.cos(a)*radius,320+Math.sin(a)*radius]);
}
const d=points.map(([x,y],i)=>(i?"L":"M")+x.toFixed(2)+","+y.toFixed(2)).join(" ");
for(const id of ["edging","trail","studs"]) $(id).setAttribute("d",d);
const path=$("trail"), length=path.getTotalLength();
function node(parent,tag,attrs){const n=document.createElementNS(svg,tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,v);parent.append(n);return n;}
for(let i=0;i<75;i++){const a=i*2.39996, r=277+20*Math.sin(i*37),x=320+Math.cos(a)*r,y=320+Math.sin(a)*r;node($("leaves"),"ellipse",{cx:x,cy:y,rx:3.2,ry:7,fill:i%5===0?"#9b859d":"#587267",opacity:.7,transform:"rotate("+i*73+" "+x+" "+y+")"});}
for(let i=1;i<marks.length-1;i++){const {x,y}=path.getPointAtLength(marks[i]*length);node($("stops"),"circle",{cx:x,cy:y,r:20,fill:"url(#lamp)"});node($("stops"),"circle",{cx:x,cy:y,r:3.3,fill:"#ffe3a1"});}
const reduced=matchMedia("(prefers-reduced-motion: reduce)");let step=0, distance=0, anim=0;
function marker(distance){const {x,y}=path.getPointAtLength(distance*length);$("walker").setAttribute("cx",x);$("walker").setAttribute("cy",y);}
function show(next, motion=true){
 const last=stops.length-1;
 step=Math.max(0,Math.min(last,next));cancelAnimationFrame(anim);
 const start=distance,end=marks[step];
 if(motion&&!reduced.matches){const began=performance.now();function slide(now){const t=Math.min(1,(now-began)/1250);distance=start+(end-start)*t;marker(distance);if(t<1)anim=requestAnimationFrame(slide);}anim=requestAnimationFrame(slide)}else{distance=end;marker(distance)}
 $("walk-marker").textContent=stops[step][0];$("walk-story").textContent=stops[step][1];
 $("walk-forward").textContent=step===last?"At the center":stops[step][2];
 $("walk-forward").disabled=step===last;$("walk-back").disabled=step===0;$("walk-reset").hidden=step===0;$("grail").hidden=step!==last;
 if(step!==last){$("grail-story").hidden=true;$("grail-open").setAttribute("aria-expanded","false");}
 if(step===last&&document.activeElement===$("walk-forward"))$("grail-open").focus({preventScroll:true});
}
$("walk-forward").onclick=()=>show(step+1);$("walk-back").onclick=()=>show(step-1);
$("walk-reset").onclick=()=>{show(0,false);$("walk-forward").focus({preventScroll:true});};
$("grail-open").onclick=()=>{const open=$("grail-story").hidden;$("grail-story").hidden=!open;$("grail-open").setAttribute("aria-expanded",String(open))};
show(0,false);
