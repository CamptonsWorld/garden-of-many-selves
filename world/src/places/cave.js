import * as T from '../../vendor/three/three.module.js';
import { graphics } from '../lib/graphics.js';
import { roomSound } from '../../../ui/woodland.js';
import { time, calm, createFinish } from './kit.js';
import { hearts, waterRadius } from './cave-path.js';
import { buildCave } from './cave-scene.js';
import { walkCave } from './cave-walk.js';

const $=id=>document.getElementById(id);
const params=new URLSearchParams(location.search), via=params.get('via');
// Return to the entrance used, including the trail's open activity list.
const entries = new Map([
  ['water', ['Healing Waters','./water.html','?from=water-3d']],
  ['cove', ['The Cove','./cove.html?walk&via=cave','?from=cove-3d']],
  ['creek', ['The creek','../creek.html#cave','']],
  ['painting', ['Painted cave','../heart-cave.html','']],
  ['trail', ['The trail','../trail.html?view=inside#water','?from=trail']],
]);
const home=entries.get(via)||entries.get('water');
const painted='../heart-cave.html'+home[2];
for(const node of [$('home'),document.querySelector('[data-exit]')]){
  if(node===$('home')){node.innerHTML='<i class="i-back" aria-hidden="true"></i>';node.append(home[0]);}
  else node.textContent='Return to '+home[0];
  node.href=home[1];
}
function setLinks(i) {
  const url=painted+(hearts[i]?'#'+hearts[i].id:'');
  document.querySelectorAll('[data-painted]').forEach(a=>a.href=url);
  if(via==='painting')$('home').href=url;
}
setLinks(-1);
const canvas=$('waterlight'), buttons=[...document.querySelectorAll('[data-stop]')];
const paths=$('paths'), pause=$('pause'), hear=$('reflect'), spoken=$('announce');
let quiet=calm, near=-1, lost=false;
const phone=matchMedia('(pointer:coarse)').matches||Math.min(innerWidth,innerHeight)<600;
const aspect=()=>innerWidth/Math.max(1,innerHeight);
const renderer=new T.WebGLRenderer({canvas,antialias:false,powerPreference:'high-performance'});
if(!renderer.extensions.has('EXT_color_buffer_float')&&!renderer.extensions.has('EXT_color_buffer_half_float'))throw Error('No HDR render target');
renderer.toneMapping=T.ACESFilmicToneMapping; renderer.toneMappingExposure=1.08;
function fallBack(){
  lost=true;$('threshold').hidden=false;
  $('finding').textContent='The 3D view paused. The painted cave is still here for you.';
}
canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();fallBack();});
canvas.addEventListener('webglcontextrestored',()=>location.reload());
renderer.debug.onShaderError=()=>{fallBack();console.warn('A cave shader failed to compile.');};
const camera=new T.PerspectiveCamera(48,aspect(),.036,50);
const finish=createFinish(renderer,{strength:.44,bleed:.083,mid:.94,saturation:1.09,warmth:.062,vignette:.44});
const {scene,w,water,gems,fairy,paving,update}=buildCave(phone||graphics.light);
void fairy.load();
const fit=()=>{
  const ratio=graphics.sharp();
  renderer.setPixelRatio(ratio);renderer.setSize(innerWidth,innerHeight,false);w.setView(innerHeight*ratio);
};
fit();addEventListener('resize',fit);
roomSound('water',document.querySelector('.hud-actions'));

// Read the existing painted page once. Only its illustration and reflection text
// are used, so these questions stay identical whichever entrance the visitor chose.
function readPainted(markup) {
  const template=document.createElement('template');
  template.innerHTML=markup;
  return template.content;
}
const source=fetch('../heart-cave.html').then(r=>{if(!r.ok)throw Error();return r.text();})
  .then(markup=>readPainted(markup)).catch(()=>null);
function mark(i) {
  buttons.forEach((b,j)=>{if(i===j)b.setAttribute('aria-current','true');else b.removeAttribute('aria-current');});
}
const walk=walkCave({aspect,viewport:()=>innerHeight,still:()=>quiet,onSelect(i,instant){
  setLinks(i);mark(i);fairy.fly(i,instant);near=-1;
  $('near').hidden=true;$('invitation').hidden=false;
  $('invitation').textContent=i<0?'Touch a heart or follow the stones.':'On the way to the '+hearts[i].name+' Heart…';
  if(!instant)spoken.textContent=$('invitation').textContent;
},onArrive(i){
  showNear(i);
  if(i>=0){
    const h=hearts[i];spoken.textContent=h.name+' Heart. '+h.words+'. Open the reflection or stay here.';
    if(!quiet)water.pool.ripple(i===1?.62:h.x*.61,i===1?-1.93:1.38,1.08);
  } else {
    $('invitation').textContent='Touch a heart or follow the stones.';
  }
}});
function showNear(i){
  near=i;
  $('near').hidden=i<0;$('invitation').hidden=i>=0;
  if(i>=0)hear.textContent='Sit with '+hearts[i].name;
  setLinks(i);
}
function visit(i){
  clearInput();
  if(near===i&&walk.stop===i&&!walk.walking){reflect();return;}
  walk.select(i);
}
async function reflect(){
  if(near<0||pause.open)return;
  const h=hearts[near];clearInput();setLinks(near);
  $('heart-name').textContent='The '+h.name+' Heart';$('theme').textContent=h.words;
  const art=document.createElement('img');art.alt='Fairy Lumina beside the '+h.name+' Heart';
  art.src='../art/heart-'+h.name.toLowerCase()+'-lumina.webp';art.width=900;art.height=507;
  $('picture').replaceChildren(art);$('prompt').textContent='A moment beside the water…';
  pause.showModal();pause.scrollTop=0;
  const doc=await source;
  const response=doc?.getElementById(h.id)?.querySelector('.response');
  if(!pause.open||hearts[near]!==h)return;
  if(!response){$('prompt').textContent='Stay here as long as you like. The painted page holds the question for this heart.';return;}
  const original=response.querySelector('img');
  if(original)art.alt=original.alt;
  $('prompt').replaceChildren(...[...response.querySelectorAll('p')].map(p=>document.importNode(p,true)));
}
function displayMotion(){
  $('still').setAttribute('aria-pressed',String(quiet));
  $('still').textContent=quiet?'Resume the water and movement':'Still the water and movement';
}
displayMotion();
$('still').onclick=()=>{quiet=!quiet;displayMotion();if(quiet)fairy.fly(near>=0?near:walk.stop,true);};
$('help').onclick=()=>{clearInput();paths.showModal();};
$('entrance').onclick=()=>{paths.close();walk.reset();canvas.focus();};
$('leave').onclick=()=>{walk.reset();canvas.focus();};
hear.onclick=reflect;
for(const el of document.querySelectorAll('[data-close]'))el.onclick=()=>el.closest('dialog').close();
buttons.forEach((b,i)=>b.onclick=()=>visit(i));

const keys=new Set(), stick=$('stick'), knob=stick.firstElementChild;
let held=null, pointer=null, joyX=0, joyZ=0;
function release(){held=null;joyX=joyZ=0;knob.style.transform='';}
function clearInput(){keys.clear();release();pointer=null;}
addEventListener('blur',clearInput);
document.addEventListener('visibilitychange',clearInput);
const modal=()=>!!document.querySelector('dialog[open]')||!!document.activeElement?.closest?.('.tg-panel,input,textarea');
addEventListener('keydown',e=>{
  if(e.altKey||e.metaKey||e.ctrlKey||modal())return;
  if(e.key==='Escape'){clearInput();walk.reset();canvas.focus();return;}
  if(e.repeat){if(keys.has(e.code))e.preventDefault();return;}
  if(['1','2','3'].includes(e.key))visit(Number(e.key)-1);
  else if(e.code==='KeyE'&&near>=0)reflect();
  else if(['KeyA','KeyS','KeyW','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code)){
    e.preventDefault();keys.add(e.code);
  }
});
addEventListener('keyup',e=>keys.delete(e.code));
function thumb(e){
  if(held!==e.pointerId)return;
  const r=stick.getBoundingClientRect(),x=e.clientX-r.left-r.width*.5,z=r.top+r.height*.5-e.clientY;
  const limit=r.width*.34,d=Math.max(limit,Math.hypot(x,z));
  joyX=x/d;joyZ=z/d;
  knob.style.transform='translate('+joyX*limit+'px,'+-joyZ*limit+'px)';
}
stick.onpointerdown=e=>{held=e.pointerId;stick.setPointerCapture(held);thumb(e);};
stick.onpointermove=thumb;
stick.onlostpointercapture=stick.onpointerup=stick.onpointercancel=e=>{if(held===e.pointerId)release();};
const ray=new T.Raycaster(),mouse=new T.Vector2(),targets=[...gems.map(g=>g.crystal),paving,water.pool.mesh];
function tap(e){
  mouse.set(e.clientX/innerWidth*2-1,1-e.clientY/innerHeight*2);
  ray.setFromCamera(mouse,camera);
  const hit=ray.intersectObjects(targets,false)[0];
  if(!hit)return;
  const {x,z}=hit.point,id=hit.object.userData.heartIndex;
  if(id!==undefined)visit(id);
  else if(hit.object===water.pool.mesh&&waterRadius(x,z)<1){
    if(!quiet)water.pool.ripple(x,z,1.1);
  }else if(walk.go([x,z])){
    showNear(-1);mark(-1);fairy.fly(-1,quiet);
  }else{
    const index=hearts.findIndex(h=>Math.hypot(h.x-x,h.z-z)<1.08);
    if(index>=0)visit(index);
  }
}
canvas.onpointerdown=e=>{
  if(e.button!==0||pointer)return;
  pointer={id:e.pointerId,x:e.clientX,y:e.clientY,d:0};
  canvas.setPointerCapture(e.pointerId);canvas.focus({preventScroll:true});
};
canvas.onpointermove=e=>{
  if(pointer?.id!==e.pointerId)return;
  const dx=e.clientX-pointer.x,dy=e.clientY-pointer.y;
  pointer.d+=Math.hypot(dx,dy);pointer.x=e.clientX;pointer.y=e.clientY;
  if(pointer.d>=6)walk.look(-dx*.0047,dy*.0047);
};
canvas.onpointerup=e=>{if(pointer?.id!==e.pointerId)return;const click=pointer.d<6;pointer=null;if(click)tap(e);};
canvas.onlostpointercapture=canvas.onpointercancel=e=>{if(pointer?.id===e.pointerId)pointer=null;};

function frame(dt){
  if(!modal()){
    const axis=(a,b)=>Number(keys.has(a))-Number(keys.has(b));
    const dx=axis('ArrowRight','ArrowLeft'),dy=axis('ArrowUp','ArrowDown');
    if(dx||dy)walk.look(dx*dt*1.67,dy*dt*1.19);
    const x=joyX+axis('KeyD','KeyA'),z=joyZ+axis('KeyW','KeyS');
    const n=walk.tick(dt,x,z);
    if(Math.hypot(x,z)>.06&&n!==near){
      showNear(n);mark(n);fairy.fly(n,quiet);
    }
  }else clearInput();
  if(!quiet)time.value+=dt;
  walk.pose(dt,camera);update(dt,near);
  w.before(renderer,scene,camera);finish.render(scene,camera);
}
let last=performance.now();
function loop(now){
  const dt=Math.min(.05,Math.max(0,(now-last)/1000));last=now;
  if(lost)return;
  graphics.tick(now);
  if(!graphics.paused&&!document.hidden){
    try{frame(dt);}catch(err){fallBack();console.warn(err);return;}
  }
  requestAnimationFrame(loop);
}
const initial=hearts.findIndex(h=>location.hash==='#'+h.id);
if(initial>=0)walk.select(initial,true);
walk.pose(0,camera);
await finish.ready(scene,camera);
frame(0);frame(0);
if(!lost){
  $('threshold').hidden=true;$('dock').hidden=false;
  graphics.begin(renderer,fit);canvas.classList.add('arrived');canvas.focus({preventScroll:true});
  addEventListener('keydown',()=>canvas.classList.remove('arrived'),{once:true});
  requestAnimationFrame(loop);
  // Walking together (together/auto.js): in here you are your own eyes, so the others are told where your feet are.
  let was=walk.feet,then=performance.now(),pace=0;
  const ahead=new T.Vector3();
  window.__place={scene,camera,state:'walk',w:{ground:()=>0},def:{id:'cave',name:'Heart Crystal Cave'},self(){
    const [x,z]=walk.feet,now=performance.now(),s=(now-then)/1000;
    if(s>.03){pace+=(Math.min(4,Math.hypot(x-was[0],z-was[1])/s)-pace)*Math.min(1,s*7);was=[x,z];then=now;}
    camera.getWorldDirection(ahead);
    return {p:[x,0,z],r:Math.atan2(ahead.x,ahead.z),a:pace>.25?'walk':walk.stop>=0&&!walk.walking?'sit':'idle',v:pace};
  }};
}
