(() => {
  'use strict';
  const view = (name, area, copy, alt, next, steps, point, extra) =>
    ({name, area, copy, alt, next, steps, point, extra});
  const scenes = Object.freeze({
    gate: view('The open gate','The entrance','The garden is already growing along the edges. The soil closer to the path is yours to fill.','An iron gate opens onto a curving English cottage garden path.', ['guide','Walk through the gate'], [], [51,65]),
    guide: view('A welcome at the gate','The entrance','Lumina has left the gate open. “You don’t have to decide what to plant yet. Come see what’s here.”','A garden guide welcomes the traveler just inside the open threshold.', ['path','Follow the gravel path'], [['gate','Back to the gate']], [54,72]),
    path: view('Along the rose walk','The garden path','Roses mark the way back. The open soil is ahead, with room for whatever you’re ready to tend.','Brick-edged beds line a curving garden path, with a rose arch ahead.', ['empty','See the open beds'], [['guide','Back to the welcome'],['fountain','Visit the water']], [53,64]),
    empty: view('Room for a seed','The beds','Good soil, a little shade, and space left open. If you have something in mind, open your own bed and plant it.','Freshly prepared soil in an open garden bed beside the gravel walk.', ['seedling','See the first growth'], [['path','Back to the path']], [52,60], 'plots'),
    seedling: view('The first leaves','The beds','New growth can be small enough to miss. The next leaf arrives only when you choose to tend your plant.','Small seedlings open their first leaves in a cottage garden bed.', ['bloom','See the full-grown bed'], [['empty','Back to the open beds']], [50,65], 'plots'),
    bloom: view('A bed in full leaf','The beds','Violets, calendula, and ferns spread into the spaces left for them. You can enjoy a plant at any stage, harvest it, or let it go.','Violets and calendula in flower beside mature ferns in a garden bed.', ['fountain','Go toward the water'], [['seedling','Back to the seedlings'],['clearing','Go straight to the clearing']], [50,62], 'plots'),
    fountain: view('Water over stone','The water garden','A low stone fountain makes a place to pause. If you prefer moving water, follow it down to the stream.','A low, weathered fountain beside the planted border of an English cottage garden.', ['clearing','Walk to the quiet clearing'], [['stream','Try the stream view'],['bloom','Back to the flowering beds']], null),
    stream: view('The little stream','The water garden','The same water takes a different shape here. Ferns draw close at the edge, and stepping stones keep the way to the clearing open.','A narrow stream winds between fern-lined banks beside the cottage garden path.', ['clearing','Walk to the quiet clearing'], [['fountain','Try the fountain view'],['bloom','Back to the flowering beds']], null),
    clearing: view('The moss clearing','The heart of the garden','Past the last arch there’s a small patch of moss in the sun. The rest of the garden can wait here.','A secluded woodland clearing with a soft moss bed and sunlight filtering through the canopy.', ['sun','Come closer to the sunlight'], [['fountain','Back by the fountain'],['stream','Back by the stream']], [54,63], 'quiet'),
    sun: view('Under the sunbeam','The heart of the garden','Nothing needs to happen here. Sit, lie down, dance, sing, meditate, or stay a little longer without doing anything at all.','Warm sunlight falls across a mossy resting place at the center of the clearing.', ['gate','Return to the gate'], [['clearing','Back to the edge of the clearing']], null, 'quiet')
  });
  const quiet = Object.freeze({
    'Sit': 'Find a position you can rest in. See if there’s one sound near you and another farther away.',
    'Lie down': 'If it’s comfortable to lie down where you are, let whatever is underneath you take a little more of your weight.',
    'Dance': 'Start with a movement small enough to feel easy. You can do it seated, standing, or just imagine it.',
    'Sing': 'Try one easy note, a quiet hum, or a song you only hear in your head.',
    'Meditate': 'Keep your eyes open or closed, whichever you prefer. Let your attention return to one unhurried breath.',
    'Tend or let be': 'Think of one thing you can tend today and one thing that isn’t yours to control. You can let the second one be weather.'
  });
  if(typeof module==='object' && module.exports) {module.exports={scenes,quiet}; return;}
  const $ = (id) => document.getElementById(id);
  const views = Object.keys(scenes);
  const elements = {
    picture: $('scene-picture'), pictureLink: $('picture-link'), marker: $('scene-marker'),
    heading: $('scene-title'), area: $('scene-area'), description: $('scene-copy'), actions: $('scene-actions'),
    optional: $('walk-optional'), plots: $('plot-status'), quiet: $('quiet-choices'),
    quietActions: $('quiet-actions'), quietNote: $('quiet-note'), nav: $('all-views')
  };
  const href = (key) => '#' + key;
  function link([key,label], important=false) {
    const a = document.createElement('a');
    a.href=href(key); a.textContent=label; a.className=important?'action primary':'action';
    return a;
  }
  function plotInfo() {
    const model=window.GardenIntentionModel;
    if(!model) return $('plot-count').textContent='Open the illustrated plot to see your beds.';
    let state;
    try{ state=model.load(localStorage); }catch{ state=model.clean(); }
    const count=state.beds.filter(Boolean).length;
    $('plot-count').textContent=count===0?'All three beds are open.':count+' of '+model.total+' beds planted. The same beds appear in your illustrated plot.';
  }
  function quietReset() {
    elements.quietNote.textContent='You can stay without choosing anything.';
    for(const button of elements.quietActions.querySelectorAll('button'))button.setAttribute('aria-pressed','false');
  }
  for(const [label,instruction] of Object.entries(quiet)) {
    const item=document.createElement('button');
    item.type='button'; item.className='action'; item.textContent=label; item.setAttribute('aria-pressed','false');
    item.onclick=()=>{
      const wasActive=item.getAttribute('aria-pressed')==='true';
      quietReset();
      if(wasActive)return;
      item.setAttribute('aria-pressed','true'); elements.quietNote.textContent=instruction;
    };
    elements.quietActions.append(item);
  }
  for(const [key,v] of Object.entries(scenes)){
    const li=document.createElement('li');
    const a=link([key,v.name]); a.dataset.view=key;
    li.append(a); elements.nav.append(li);
  }
  const loadVideo = $('quiet-video-load'), removeVideo = $('quiet-video-remove'), player = $('quiet-video-player');
  function clearVideo(moveFocus=false) {
    player.replaceChildren(); removeVideo.hidden=true; loadVideo.hidden=false;
    if(moveFocus)loadVideo.focus();
  }
  const reikiId = 'fflf6kRkDHg';
  loadVideo.onclick=()=>{
    if(elements.quiet.hidden || player.childElementCount)return;
    const frame=document.createElement('iframe');
    frame.title='Reiki Self Healing by Dani Downloads';
    frame.style.height='auto';
    frame.referrerPolicy='strict-origin-when-cross-origin';
    frame.setAttribute('allow','encrypted-media; fullscreen');
    frame.allowFullscreen=true;
    // Do not create a remote frame until the user explicitly asks; playing is a separate choice.
    frame.src='https://www.youtube-nocookie.com/embed/'+reikiId+'?autoplay=0&playsinline=1';
    const fallback=document.createElement('a');
    fallback.href='https://www.youtube.com/watch?v='+reikiId;
    fallback.rel='noopener noreferrer'; fallback.target='_blank'; fallback.className='quiet-link';
    fallback.innerHTML='Open the same Reiki video on YouTube <i class="i-out" aria-hidden="true"></i>';
    player.append(frame,fallback);loadVideo.hidden=true;removeVideo.hidden=false;removeVideo.focus();
  };
  window.addEventListener('pagehide',()=>clearVideo());
  removeVideo.onclick=()=>clearVideo(true);
  $('view-menu').hidden=false;
  elements.picture.addEventListener('load',()=>elements.picture.parentElement.classList.remove('failed'));
  elements.picture.addEventListener('error',()=>elements.picture.parentElement.classList.add('failed'));
  const waterKey='garden-cottage-water-feature-v1';
  function preferredWater(){try{return localStorage.getItem(waterKey)==='stream'?'stream':'fountain'}catch{return 'fountain'}}
  function render(moveFocus=false) {
    const key=location.hash.slice(1);
    const active=Object.hasOwn(scenes,key)?key:'gate';
    const scene=scenes[active];
    const source='art/intention-walk/'+active+'.webp';
    if(elements.picture.getAttribute('src')!==source)elements.picture.src=source;
    elements.picture.alt=scene.alt;
    if(elements.picture.complete && !elements.picture.naturalWidth)elements.picture.parentElement.classList.add('failed');
    else elements.picture.parentElement.classList.remove('failed');
    elements.area.textContent=scene.area;
    elements.heading.textContent=scene.name;
    elements.description.textContent=scene.copy;
    elements.marker.textContent=String(views.indexOf(active)+1).padStart(2,'0')+' / '+views.length;
    const waterDirection=step=>step[0]==='fountain'&&['path','bloom'].includes(active)?[preferredWater(),step[1]]:step;
    const onward=waterDirection(scene.next);
    elements.actions.replaceChildren(link(onward,true),...scene.steps.map(step=>link(waterDirection(step))));
    if(active==='fountain'||active==='stream'){
      const pick=document.createElement('button');pick.type='button';pick.className='action';pick.setAttribute('aria-pressed',String(preferredWater()===active));
      pick.textContent=preferredWater()===active?'Water feature: '+active:'Keep the '+active+' in my garden';
      pick.onclick=()=>{try{localStorage.setItem(waterKey,active);pick.setAttribute('aria-pressed','true');pick.textContent='Water feature: '+active}catch{pick.textContent='This browser couldn’t keep the choice'}};
      elements.actions.append(pick);
    }
    const [next,label]=onward;
    elements.pictureLink.hidden=!scene.point;
    if(scene.point){
      elements.pictureLink.href=href(next);
      elements.pictureLink.setAttribute('aria-label',label);
      elements.pictureLink.style.left=scene.point[0]+'%';
      elements.pictureLink.style.top=scene.point[1]+'%';
    }
    elements.optional.hidden=!scene.extra;
    elements.plots.hidden=scene.extra!=='plots';
    elements.quiet.hidden=scene.extra!=='quiet';
    if(!elements.plots.hidden)plotInfo();
    if(elements.quiet.hidden){quietReset();clearVideo();}
    for(const a of elements.nav.querySelectorAll('a')){
      if(a.dataset.view===active)a.setAttribute('aria-current','true');else a.removeAttribute('aria-current');
    }
    if(moveFocus)elements.heading.focus();
  }
  addEventListener('hashchange',()=>render(true));
  addEventListener('pageshow',plotInfo);
  addEventListener('storage',e=>{if(!e.key||e.key===window.GardenIntentionModel?.KEY)plotInfo();});
  render(false);
})();
