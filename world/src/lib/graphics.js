import {modes, choice, policy} from './graphics-policy.js';

const key = 'garden.graphics.v1';
const query = new URLSearchParams(location.search);
let saved;
try {saved = localStorage.getItem(key)}catch {}
const mode = choice(query,saved);
const test = query.has('shot') || query.has('step');
const mobile = matchMedia('(pointer:coarse)').matches || Math.min(innerWidth,innerHeight)<600;
const governor = policy(mode, mobile, Number(query.get('dpr')));
let renderer, resize, started, readyTime, last, frames=0, elapsed=0, slow=0, nextReport=0;
let panel,summary,button,display, badge;
const profile = governor.profile;
function sharp(w=innerWidth,h=innerHeight) {
  return governor.ratio(devicePixelRatio||1,w,h);
}
function restart(){
  last=undefined;frames=elapsed=slow=nextReport=0;governor.reset();
}
function report(){
  if (!display) return;
  const memory = renderer?.info?.memory;
  const surface=renderer?.domElement || document.querySelector('canvas');
  const pixels=surface ? surface.width+' × '+surface.height : '';
  const avg=elapsed ? (frames*1000/elapsed).toFixed(1)+' FPS' : 'Waiting for movement';
  const delayed=frames ? (100*slow/frames).toFixed(1)+'% over 33.4 ms' : '';
  const data=[readyTime ? 'Ready in '+readyTime+' s' : 'Preparing the scene',pixels,avg,delayed,
    memory ? memory.geometries+' geometries · '+memory.textures+' textures' : '',
    'Sample '+(elapsed/1000).toFixed(1)+' s'].filter(Boolean);
  display.textContent=data.join('\n');
  if(badge)badge.textContent=avg;
  summary.textContent=modes[mode][0] + (governor.adaptive ? ' · '+Math.round(sharp()*100)+'% pixel scale' : '');
}
function tick(now){
  if (!started || document.hidden || panel?.open || test){last=undefined;return}
  const ms=now-last;
  last=now;
  if(!Number.isFinite(ms)||ms<=0)return;
  frames++;elapsed+=ms;
  if(ms>33.4)slow++;
  if(governor.sample(ms)) {resize?.();last=undefined}
  if(badge && elapsed>=nextReport){nextReport=elapsed+1000;report()}
}
function begin(surface,onResize) {
  renderer=surface;resize=onResize;
  readyTime=(performance.now()/1000).toFixed(1);
  started=true; restart();report();
}
export const graphics={profile,mode,begin,tick,sharp,
  get light(){return governor.lean}, get scale(){return governor.scale},
  get paused(){return !!panel?.open || document.hidden}
};
function mount(){
  if(test)return;
  const css=document.createElement('link');
  css.rel='stylesheet';css.href=new URL('./graphics.css',import.meta.url);document.head.append(css);
  panel=document.createElement('dialog');
  panel.id='garden-graphics';panel.setAttribute('aria-labelledby','gg-title');
  const choices=Object.entries(modes).map(([id,[name,detail]])=>
    '<label><input type="radio" name="quality" value="'+id+'"><span><b>'+name+'</b><small>'+detail+'</small></span></label>').join('');
  panel.innerHTML='<form><div class="gg-top"><h2 id="gg-title">Garden graphics</h2><button type="button" aria-label="Close graphics" class="gg-dismiss"><i class="i-close" aria-hidden="true"></i></button></div>'+
    '<p class="gg-active"></p><fieldset aria-label="Graphics quality">'+choices+'</fieldset>'+
    '<details><summary>Performance check</summary><output aria-live="off"></output><p>Measurements stay on this device. Close this panel and walk to collect a sample.</p><button type="button" class="gg-reset">Start a fresh check</button></details>'+
    '<p class="gg-note">Applying a change reopens this scene from its entrance.</p><div class="gg-bottom"><button type="button" class="gg-cancel">Close</button><button type="submit" class="gg-apply">Apply &amp; reopen</button></div></form>';
  document.body.append(panel);
  button=document.createElement('button');button.type='button';
  button.className='gg-open';button.title='Garden graphics and performance';
  button.setAttribute('aria-haspopup','dialog');button.setAttribute('aria-controls',panel.id);
  button.innerHTML='<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><path d="M3 21 17 7M6 18C0 6 14 5 21 3c-1 10-4 20-15 15Z"/></svg><span>Graphics</span>';
  button.setAttribute('aria-label','Garden graphics');
  const nav = document.querySelector('.hud-actions,.wd-nav');
  if(nav)nav.prepend(button);else{button.classList.add('gg-floating');document.body.append(button)}
  summary=panel.querySelector('.gg-active');display=panel.querySelector('output');
  const form=panel.querySelector('form');
  const apply=panel.querySelector('.gg-apply');
  const select=()=>{apply.disabled=form.elements.quality.value===mode&&!query.has('quality')&&!query.has('dpr')};
  button.onclick=()=>{
    if(document.pointerLockElement)document.exitPointerLock();
    form.elements.quality.value=mode;select();report();last=undefined;
    panel.showModal();panel.scrollTop=0;
  };
  form.onchange=select;
  panel.querySelector('.gg-dismiss').onclick=panel.querySelector('.gg-cancel').onclick=()=>panel.close();
  panel.querySelector('.gg-reset').onclick=()=>{restart();panel.close()};
  panel.addEventListener('keydown',e=>e.stopPropagation());
  panel.addEventListener('close',()=>{last=undefined;button.focus({preventScroll:true})});
  form.onsubmit=e=>{
    e.preventDefault();if(apply.disabled)return;
    const value=form.elements.quality.value;
    const url=new URL(location.href);
    for(const name of ['quality','dpr','seeds','paint'])url.searchParams.delete(name);
    try{localStorage.setItem(key,value)}catch{url.searchParams.set('quality',value)}
    location.replace(url.href);
  };
  if(query.has('performance')){
    badge=document.createElement('span');badge.className='gg-meter';
    document.body.append(badge);badge.textContent='Preparing 3D';
  }
  document.addEventListener('visibilitychange',()=>{last=undefined;governor.reset()});
  addEventListener('pageshow',e=>{if(e.persisted){
    let stored;try{stored=localStorage.getItem(key)}catch{}
    if(choice(query,stored)!==mode)location.reload();else restart();
  }});
}
mount();
