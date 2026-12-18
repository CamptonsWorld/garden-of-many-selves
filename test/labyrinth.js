(()=>{
'use strict';
const m=window.LabyrinthModel,{links,stops}=m.makeMaze();
const $=id=>document.getElementById(id), svg=$('maze-art'), maze=$('maze');
const buttons=[...document.querySelectorAll('[data-move]')];
const keys={ArrowUp:'up',ArrowLeft:'left',ArrowDown:'down',ArrowRight:'right'};
const center=i=>m.xy(i).map(k=>40+52*k);
const line=(a,b)=>'M'+center(a).join(' ')+'L'+center(b).join(' ');
const coord=(x,y)=>y*m.width+x;
const mid=(a,b)=>[(a[0]+b[0])/2,(a[1]+b[1])/2];
const random=m.seeded(91);
const round=x=>x.toFixed(1);
const pathAttr=(d,stroke,w,more='')=>'<path d="'+d+'" stroke="'+stroke+'" stroke-width="'+w+'" fill="none" stroke-linecap="round" '+more+'/>';
function mapArtwork(){
 let art=`<defs>
   <radialGradient id="soil"><stop stop-color="#433641"/><stop offset=".72" stop-color="#192927"/><stop offset="1" stop-color="#111c1c"/></radialGradient>
   <radialGradient id="hedge" cx=".3" cy=".2"><stop stop-color="#668567"/><stop offset=".45" stop-color="#3e624e"/><stop offset="1" stop-color="#172c2b"/></radialGradient>
   <radialGradient id="glimmer"><stop stop-color="#fff1b6" stop-opacity=".85"/><stop offset="1" stop-color="#ffc16c" stop-opacity="0"/></radialGradient>
   <radialGradient id="well"><stop stop-color="#7aa79e"/><stop offset="1" stop-color="#283d48"/></radialGradient>
   <filter id="grain"><feTurbulence type="fractalNoise" baseFrequency=".45" numOctaves="3" stitchTiles="stitch"/></filter>
   <linearGradient id="pebble" x2=".5" y2="1"><stop stop-color="#bca998"/><stop offset="1" stop-color="#5a5157"/></linearGradient>
 </defs><rect width="704" height="704" fill="url(#soil)"/>
 <rect x="14" y="14" width="676" height="676" rx="14" fill="none" stroke="#9a8b6d" stroke-opacity=".6"/>
 <rect x="20" y="20" width="664" height="664" rx="12" fill="none" stroke="#6d7964" stroke-opacity=".5"/>`;
 const all=links.flatMap((a,i)=>a.filter(j=>j>i).map(j=>line(i,j))).join('');
 art+=pathAttr(all,'#111d1e',40)+pathAttr(all,'#768477',31)+pathAttr(all,'#a18a73',25)+pathAttr(all,'#77634f',14,'opacity=".75"');
 for(let i=0;i<links.length;i++){
   const [x,y]=center(i);
   for(const j of links[i])if(j>i){
     const [u,v]=mid([x,y],center(j));
     for(let k=0;k<4;k++)art+='<ellipse cx="'+round(u+(random()-.5)*11)+'" cy="'+round(v+(random()-.5)*11)+'" rx="'+round(1+random()*2.4)+'" ry="1.2" fill="#d1b59b" opacity=".56"/>';
   }
   const [cx,cy]=m.xy(i);
   const blocked=[];
   if(cx<m.width-1&&!links[i].includes(coord(cx+1,cy)))blocked.push([x+26,y,90]);
   if(cy<m.height-1&&!links[i].includes(coord(cx,cy+1)))blocked.push([x,y+26,0]);
   if(cx<m.width-1&&cy<m.height-1)blocked.push([x+26,y+26,40]);
   for(const [a,b,angle] of blocked){
     const wide=7+random()*8;
     art+='<g transform="translate('+a+' '+b+') rotate('+angle+')"><ellipse cy="3" rx="'+round(wide+3)+'" ry="9" fill="#111c1d"/>';
     art+='<ellipse rx="'+round(wide)+'" ry="8" fill="url(#hedge)"/>';
     for(let k=0;k<4;k++)art+='<path d="M'+round((random()-.5)*20)+' '+round((random()-.5)*8)+'q4 -5 7 -1q-3 4 -7 1Z" fill="'+['#adc692','#93b779','#768e94','#afacc0'][k]+'" opacity=".44"/>';
     if(random()<.14)art+='<circle cx="4" cy="-2" r="2.1" fill="#eac0e2"/>';
     art+='</g>';
   }
 }
 art+='<rect x="20" y="20" width="664" height="664" fill="#ccc" filter="url(#grain)" opacity=".12" pointer-events="none" style="mix-blend-mode:soft-light"/>';
 for(const s of stops){
   const [x,y]=center(s.at), rim=s.id==='finish'?'#f6c6ed':'#d9c0e1';
   art+='<g transform="translate('+x+' '+y+')"><circle r="23" fill="#211c29" stroke="#1a2320" stroke-width="4"/><circle r="19" fill="'+(s.id==='color'?'url(#well)':'#473b4c')+'" stroke="'+rim+'" stroke-width="2"/><circle r="14" fill="none" stroke="'+rim+'" stroke-opacity=".42" stroke-dasharray="1 3"/><text y="7" text-anchor="middle" fill="#fff2e4" font-size="21" font-family="Georgia, serif">'+s.icon+'</text></g>';
 }
 art+='<g fill="#e4c39b" font-size="10" letter-spacing="3" font-family="Georgia, serif"><text x="352" y="12" text-anchor="middle">THE LANTERN WALK</text><text x="352" y="700" text-anchor="middle">GARDEN OF MANY SELVES</text></g>';
 return art;
}
svg.innerHTML=mapArtwork()+'<g id="trail-layer"></g><g id="lantern-layer"></g><g id="movement-layer"></g>';
let cell=m.start, traveled=new Set(), items=new Set(), hint=false;
const edge=(a,b)=>a<b?a+':'+b:b+':'+a;
const stopAt=()=>stops.find(s=>s.at===cell);
function targets(){
 const map=new Map();
 for(const dir of Object.keys(m.steps)){
  let cur=cell,next;const steps=[];
  while((next=m.neighbor(links,cur,dir))!==null){
    steps.push(next);map.set(next,[...steps]);cur=next;
    if(stops.some(s=>s.at===cur))break;
  }
 }
 return map;
}
function render(prefix){
 let panes='';
 for(const e of traveled){const [a,b]=e.split(':').map(Number);panes+=pathAttr(line(a,b),'#e3b775',4,'opacity=".58"');}
 if(hint&&cell!==m.goal){const dest=m.route(links,cell,m.goal)[1];panes+=pathAttr(line(cell,dest),'#ffe4aa',5,'stroke-dasharray="4 8"');}
 $('trail-layer').innerHTML=panes;
 const [x,y]=center(cell);
 $('lantern-layer').innerHTML='<g transform="translate('+x+' '+y+')"><circle class="lantern-halo" r="37" fill="url(#glimmer)"/><path d="M0 -15L11 0L0 15L-11 0Z" fill="#ffe2a6" stroke="#50352c" stroke-width="2"/><circle r="4.2" fill="#fff8db"/></g>';
 $('movement-layer').innerHTML=[...targets()].map(([i,route])=>{
   const [x,y]=center(i);
   return '<circle class="step" data-step="'+i+'" cx="'+x+'" cy="'+y+'" r="24" fill="transparent" '+(route.length===1?'stroke="#fff2c2" stroke-opacity=".72" stroke-width="1.8"':'')+'/>';
 }).join('');
 const dirs=buttons.filter(b=>m.neighbor(links,cell,b.dataset.move)!==null).map(b=>b.dataset.move);
 for(const b of buttons)b.setAttribute('aria-disabled',String(!dirs.includes(b.dataset.move)));
 const [col,row]=m.xy(cell),stop=stopAt();
 $('maze-status').textContent=[prefix,stop?'At '+stop.name+'.':'Row '+(row+1)+', column '+(col+1)+'.','Open: '+dirs.join(', ')+'.'].filter(Boolean).join(' ');
 $('encounter').hidden=!stop;
 if(stop){
   $('encounter-name').textContent=stop.name;$('encounter-text').textContent=stop.text;
   const add=$('collect-artifact');
   add.textContent=items.has(stop.id)?'In your satchel: '+stop.artifact:'Collect '+stop.artifact;
   add.setAttribute('aria-disabled',String(items.has(stop.id)));
   const a=$('play-at-stop');a.hidden=!stop.game;
   if(stop.game){a.href='#'+stop.game;a.textContent=stop.id==='color'?'Play the color game':'Play the shape game';}
 }
 $('satchel-count').textContent='('+items.size+')';
 $('satchel-empty').hidden=items.size>0;
 $('artifact-list').replaceChildren(...stops.filter(s=>items.has(s.id)).map(s=>{const li=document.createElement('li');li.textContent=s.artifact;return li}));
}
function follow(seq){
 if(!seq?.length)return;
 for(const next of seq){if(!links[cell].includes(next))break;traveled.add(edge(cell,next));cell=next;}
 hint=false;$('next-step').setAttribute('aria-pressed','false');$('next-step').textContent='Show one step';
 $('artifact-note').textContent='';render();
}
function move(dir){const n=m.neighbor(links,cell,dir);if(n!==null)follow([n]);}
 for(const b of buttons)b.onclick=()=>move(b.dataset.move);
 maze.addEventListener('keydown',e=>{if(keys[e.key]){e.preventDefault();move(keys[e.key]);}});
 svg.addEventListener('click',e=>{const marker=e.target.closest('[data-step]');if(marker)follow(targets().get(+marker.dataset.step));});
 $('collect-artifact').onclick=()=>{
   const s=stopAt();if(!s||items.has(s.id))return;
   items.add(s.id);$('artifact-note').textContent=s.artifact+' kept in your trail satchel.';render();
 };
 $('next-step').onclick=()=>{
   if(cell===m.goal){render('You’re already at the center. You can keep exploring.');return}
   hint=!hint;$('next-step').setAttribute('aria-pressed',String(hint));$('next-step').textContent=hint?'Hide hint':'Show one step';
   const next=m.route(links,cell,m.goal)[1];
   const dir=Object.keys(m.steps).find(d=>m.neighbor(links,cell,d)===next);
   render(hint?'One step toward the center: '+dir+'.':'Hint hidden.');
 };
 $('restart-walk').onclick=()=>{
   if((traveled.size||items.size)&&!window.confirm('Restart the walk and empty this visit’s satchel?'))return;
   cell=m.start;traveled.clear();items.clear();hint=false;$('next-step').setAttribute('aria-pressed','false');$('next-step').textContent='Show one step';
   $('artifact-note').textContent='';render('Lantern lit.');
 };
 $('play-at-stop').onclick=()=>{
   const id=stopAt()?.game;
   if(id) requestAnimationFrame(()=>$(id).querySelector('h3').focus({preventScroll:true}));
 };
 for(const a of document.querySelectorAll('.rejoin'))a.addEventListener('click',()=>requestAnimationFrame(()=>maze.focus({preventScroll:true})));
 render('Lantern lit.');

 const decks={
   color:[['Emerald','●','#79d899'],['Amethyst','●','#c7a1ff'],['Amber','●','#ffcb6c'],['Moon Blue','●','#a2d7ff']],
   shape:[['Circle','○'],['Triangle','△'],['Square','□'],['Diamond','◇']]
 };
 for(const game of document.querySelectorAll('[data-game]')){
  const deck=decks[game.dataset.game], panel=game.querySelector('.game-options'), reveal=game.querySelector('.reveal'), status=game.querySelector('.game-status'), replay=game.querySelector('.replay');
  let target,locked;
  function next(focus){
   target=globalThis.crypto.getRandomValues(new Uint8Array(1))[0]&3;
   locked=false;game.classList.remove('is-match');reveal.textContent='?';reveal.style.removeProperty('--rune');
   for(const b of panel.children){b.removeAttribute('aria-disabled');b.removeAttribute('aria-pressed');}
   replay.hidden=true;status.textContent='The answer is set. Choose whenever you’re ready.';
   if(focus)panel.firstElementChild.focus({preventScroll:true});
  }
  function choose(i){
   if(locked)return;locked=true;
   const correct=i===target,[name,glyph,color]=deck[target];
   for(const [j,b] of [...panel.children].entries()){b.setAttribute('aria-disabled','true');b.setAttribute('aria-pressed',String(i===j));}
   reveal.textContent=glyph;reveal.style.setProperty('--rune',color||'#efcbff');
   game.classList.toggle('is-match',correct);
   status.textContent=correct?'You matched! '+name+' lights up the clearing.':'The reveal was '+name+'. You chose '+deck[i][0]+'. Try again if you like.';
   replay.hidden=false;replay.focus({preventScroll:true});
  }
  deck.forEach(([name,glyph,color],i)=>{
   const b=document.createElement('button'), icon=document.createElement('span');b.className='button';b.type='button';icon.className='rune';icon.textContent=glyph;icon.setAttribute('aria-hidden','true');if(color)icon.style.color=color;
   b.append(icon,document.createTextNode(name));b.onclick=()=>choose(i);panel.append(b);
  });
  replay.onclick=()=>next(true);next(false);
 }
})();
(()=>{
'use strict';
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
