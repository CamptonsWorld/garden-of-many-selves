(()=>{"use strict";
const size=7,start=42,goal=24,dirs={up:[0,-1],left:[-1,0],down:[0,1],right:[1,0]},keys={ArrowUp:"up",ArrowLeft:"left",ArrowDown:"down",ArrowRight:"right"};
function near(cell,[dx,dy]){
  const x=cell%size+dx,y=Math.floor(cell/size)+dy;
  return x>=0&&x<size&&y>=0&&y<size?y*size+x:-1;
}
function generate(seed){
  const rng=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
  const paths=Array.from({length:size*size},()=>new Set()),visited=new Set([start]),todo=[start];
  while(todo.length){
    const cell=todo[todo.length-1],choices=Object.values(dirs).map(d=>near(cell,d)).filter(n=>n>=0&&!visited.has(n));
    if(!choices.length){todo.pop();continue;}
    const next=choices[Math.floor(rng()*choices.length)];paths[cell].add(next);paths[next].add(cell);visited.add(next);todo.push(next);
  }
  return paths;
}
function nextOnPath(paths,from){
  const next=[from],parent=new Map([[from,null]]);
  for(let i=0;i<next.length;i++){
    const n=next[i];if(n===goal)break;
    for(const q of paths[n])if(!parent.has(q)){parent.set(q,n);next.push(q);}
  }
  if(!parent.has(goal)||from===goal)return from;
  let here=goal;while(parent.get(here)!==from)here=parent.get(here);return here;
}
if(typeof module!=="undefined"&&module.exports)module.exports={generate,near,nextOnPath,start,goal};
if(typeof document==="undefined")return;
const $=id=>document.getElementById(id),buttons=[...document.querySelectorAll("[data-move]")],svg=$("maze-art"),maze=$("maze");
const center=n=>[50+100*(n%size),50+100*Math.floor(n/size)];
let paths,cell,visited,hint,finished,walk=0;
function render(message){
  let output='<defs><radialGradient id="hedge"><stop stop-color="#587c55"/><stop offset="1" stop-color="#253d2e"/></radialGradient><filter id="lanternLight"><feGaussianBlur stdDeviation="9"/></filter></defs><rect width="700" height="700" fill="#23372b"/>';
  for(let i=0;i<169;i++){
    const x=21+((i*173)%658),y=21+((i*293)%658),rx=12+((i*19)%28),ry=10+((i*13)%17);
    output+='<ellipse cx="'+x+'" cy="'+y+'" rx="'+rx+'" ry="'+ry+'" fill="url(#hedge)" transform="rotate('+(i*19%90)+' '+x+' '+y+')" opacity=".8"/>';
    if(i%8===0)output+='<circle cx="'+(x+6)+'" cy="'+(y-3)+'" r="3.2" fill="'+(["#d0a7c9","#e4bd80","#b7c99c"][i%3])+'" opacity=".65"/>';
  }
  for(let i=0;i<paths.length;i++){
    const [x,y]=center(i);
    for(const j of paths[i])if(j>i){
      const [tx,ty]=center(j);
      output+='<path d="M'+x+' '+y+'L'+tx+' '+ty+'" stroke="'+(visited.has(i)&&visited.has(j)?"#8d725a":"#635144")+'" stroke-width="42" stroke-linecap="round"/>';
    }
  }
  for(let i=0;i<paths.length;i++){
    const [x,y]=center(i);
    output+='<circle cx="'+x+'" cy="'+y+'" r="22" fill="'+(visited.has(i)?"#8d725a":"#635144")+'"/>';
  }
  const [gx,gy]=center(goal),[cx,cy]=center(cell);
  output+='<circle cx="'+gx+'" cy="'+gy+'" r="19" fill="#3d2c42" stroke="#ddafd8" stroke-width="2"/><text x="'+gx+'" y="'+(gy+9)+'" text-anchor="middle" fill="#f9d8ee" font-size="26">✿</text>';
  if(hint&&!finished){
    const [hx,hy]=center(nextOnPath(paths,cell));
    output+='<path d="M'+cx+' '+cy+'L'+hx+' '+hy+'" fill="none" stroke="#e8c992" stroke-width="4" stroke-dasharray="10 5"/><circle cx="'+hx+'" cy="'+hy+'" r="10" fill="#e8c992"/>';
  }
  output+='<circle cx="'+cx+'" cy="'+cy+'" r="21" fill="#ffd083" filter="url(#lanternLight)"/><path d="M'+cx+' '+(cy-13)+'l13 13-13 13-13-13Z" fill="#ffdc97" stroke="#412c1c" stroke-width="2"/>';
  for(const j of paths[cell]){
    if(finished)break;
    const [x,y]=center(j);
    output+='<circle class="step" data-step="'+j+'" cx="'+x+'" cy="'+y+'" r="33" fill="transparent" stroke="#f0d19b" stroke-opacity=".44" stroke-width="2"/>';
  }
  svg.innerHTML=output;
  const available=Object.entries(dirs).filter(([,d])=>paths[cell].has(near(cell,d))).map(([label])=>label);
  buttons.forEach(b=>{b.disabled=finished||!available.includes(b.dataset.move);});
  $("next-step").disabled=finished;$("moonflower-message").hidden=!finished;
  $("maze-status").textContent=finished?"You reached the moonflower. The lantern can rest.":(message||"Lantern lit.")+" Row "+(Math.floor(cell/size)+1)+", column "+(cell%size+1)+". Open paths: "+available.join(", ")+".";
}
function walkTo(n){
  if(finished||!paths[cell].has(n))return;
  cell=n;visited.add(n);finished=n===goal;render("Lantern moved.");
}
function reset(){
  paths=generate((20789+walk++*5981)>>>0);cell=start;visited=new Set([cell]);hint=false;finished=false;
  $("next-step").setAttribute("aria-pressed","false");render("The walk begins.");
}
buttons.forEach(b=>b.addEventListener("click",()=>{walkTo(near(cell,dirs[b.dataset.move]));maze.focus({preventScroll:true});}));
maze.addEventListener("keydown",ev=>{if(keys[ev.key]){ev.preventDefault();walkTo(near(cell,dirs[keys[ev.key]]));}});
svg.addEventListener("click",ev=>{const step=ev.target.closest("[data-step]");if(step)walkTo(Number(step.dataset.step));});
$("next-step").addEventListener("click",()=>{
  hint=!hint;$("next-step").setAttribute("aria-pressed",String(hint));$("next-step").textContent=hint?"Hide next step":"Show next step";render(hint?"Suggested path: "+Object.keys(dirs).find(d=>near(cell,dirs[d])===nextOnPath(paths,cell))+".":"Suggestion hidden.");
});
$("restart-walk").addEventListener("click",()=>{$("next-step").textContent="Show next step";reset();});reset();

const words=["Moon","Star","Flower","Crystal"],choices=[...document.querySelectorAll("[data-symbol]")],status=$("symbol-status"),advance=$("symbol-next");
let turn=1,target=null,locked=false;
function selectTarget(){
  target=window.crypto.getRandomValues(new Uint8Array(1))[0]%4;locked=false;
  for(const b of choices){b.disabled=false;b.setAttribute("aria-pressed","false");}
  advance.hidden=true;
}
function reveal(chosen){
  if(locked)return;locked=true;
  for(const b of choices){b.disabled=true;b.setAttribute("aria-pressed",String(Number(b.dataset.symbol)===chosen));}
  status.textContent="Turn "+turn+" of 4. You chose "+words[chosen]+". The table drew "+words[target]+". "+(turn===4?"Take a moment to notice how you chose.":"Continue whenever you’re ready.");
  advance.textContent=turn===4?"Play another set":"Next turn";advance.hidden=false;advance.focus({preventScroll:true});
}
choices.forEach(b=>b.addEventListener("click",()=>reveal(Number(b.dataset.symbol))));
advance.addEventListener("click",()=>{
  turn=turn===4?1:turn+1;selectTarget();status.textContent="Turn "+turn+" of 4. What catches your attention this time?";choices[0].focus({preventScroll:true});
});
selectTarget();
})();

(()=>{
"use strict";
const $=id=>document.getElementById(id),choices=[...document.querySelectorAll("[data-hunch]")];
const beats={
 moss:["Moss Gate","Beyond the gate, a path narrows beside a sun-warmed wall. It looks familiar, but there’s a birdcall you don’t recognize."],
 stone:["River Stones","The stepping stones look steady from here. Then a little ripple shows which one is just below the surface."],
 lantern:["Amber Lantern","The lantern makes the next few steps clear, not the whole path. You can take one step, or pause where you are."]
};
for(const b of choices)b.addEventListener("click",()=>{
 const data=beats[b.dataset.hunch],switched=choices.some(x=>x!==b&&x.getAttribute("aria-pressed")==="true");
 for(const x of choices)x.setAttribute("aria-pressed",String(x===b));
 $("hunch-pick").textContent=data[0];$("hunch-beat").textContent=data[1];
 $("hunch-question").textContent=switched?"What made the other path feel different when you came back to it? Changing your mind is part of the game.":"Did the new detail change what you wanted to do? You can stay with your first choice, try another path, or stop.";
 $("hunch-response").hidden=false;
});
$("hunch-reset").onclick=()=>{
 for(const b of choices)b.setAttribute("aria-pressed","false");
 $("hunch-response").hidden=true;choices[0]?.focus();
};
})();
