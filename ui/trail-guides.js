/* Wayside encounters, independent of places and saves. */
(() => {
  const guides = [
    {name:'Fox at Fern Bend', symbol:'fox', x:19.5, y:32.9, note:'A russet fox slips between the ferns, then stops on a sun-warmed stone.', invitation:'Trace one curving fern frond with your eyes. The fox has a little time to spare, and so do you.', nearby:[['Quiet Grove','grove'],['Reflection Pool','pool']]},
    {name:'Owl at Lantern Fork', symbol:'owl', x:38.1, y:23.8, note:'An owl settles on the forked branch above a little brass lantern.', invitation:'Let your eyes drift to one thing in the distance. What detail comes into view when you give it a second look?', nearby:[['Star Observatory','intuition'],['Sun Terrace','sun']]},
    {name:'Frog at Reed Crossing', symbol:'frog', x:76.3, y:85.1, note:'A green frog sits beside the path where the reeds brush the stones.', invitation:'Imagine the frog taking one enormous leap. If you felt like being a little silly today, what would you try?', nearby:[['Moon Garden','moon'],['Healing Waters','water']]}
  ];
  const draw = {
    fox:'<path fill="#efae70" d="M4 3l6 4a8 8 0 0 1 4 0l6-4-1 9c-1 5-4 8-7 9-3-1-6-4-7-9z"/><path fill="#fff2c1" d="M5 12l7 4 7-4c-1 5-4 8-7 9-3-1-6-4-7-9"/><path fill="#352520" d="M7 11h2v2H7zm8 0h2v2h-2zm-5 5h4l-2 2z"/>',
    owl:'<path fill="#beacdf" d="M4 5l5 3a12 12 0 0 1 6 0l5-3v7a8 8 0 0 1-16 0z"/><circle cx="8" cy="12" r="3" fill="#ffefbf"/><circle cx="16" cy="12" r="3" fill="#ffefbf"/><path fill="#352520" d="M7 11h2v2H7zm8 0h2v2h-2zm-5 4h4l-2 3z"/>',
    frog:'<path fill="#99d5a5" d="M3 12a4 4 0 1 1 7-3 11 11 0 0 1 4 0 4 4 0 1 1 7 3c5 7-5 9-9 9s-14-2-9-9z"/><path fill="#213331" d="M6 8h2v3H6zm10 0h2v3h-2zm-8 7q4 4 8 0l-1 2q-3 3-6 0z"/>'
  };
  const icon = g => '<svg viewBox="0 0 24 24" aria-hidden="true">'+draw[g.symbol]+'</svg>';
  const get = id => document.getElementById(id);
  const pins = [];
  let nextPosition = 0;
  function build(travel) {
    const d=get('trail-dialog');
    if(!d || pins.length) return;
    const entry=get('trail-guide-list');
    let opener=null;
    function open(i, from) {
      opener=from;
      get('trail-dialog-title').textContent=i===null?'Garden trail guides':guides[i].name;
      const body=get('trail-dialog-body');
      body.replaceChildren();
      if(i===null){
        const p=document.createElement('p');p.textContent='Some surprises are along the path, not at the destination.';body.append(p);
        for(const [j,g] of guides.entries()){
          const b=document.createElement('button');b.type='button';b.className='button';b.textContent=g.name;
          b.addEventListener('click',()=>open(j,opener));body.append(b);
        }
      }else{
        const g=guides[i];
        const im=document.createElement('span');im.className='trail-dialog-icon';im.innerHTML=icon(g);
        const p=document.createElement('p');p.textContent=g.note;
        const q=document.createElement('p');q.textContent=g.invitation;
        const nearby=document.createElement('p');nearby.textContent='Keep walking toward:';
        body.append(im,p,q,nearby);
        for(const [name,id] of g.nearby){
          const a=document.createElement('a');a.className='button';a.href='#arrive-'+id;a.textContent=name;
          a.addEventListener('click', e=>{if(e.button||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;opener=null;d.close();if(travel){e.preventDefault();travel(id)}});body.append(a);
        }
      }
      if(!d.open)d.showModal();
      get('trail-dialog-title').focus();
    }
    d.addEventListener('close',()=>{(opener?.hidden ? entry : opener)?.focus()});
    entry?.addEventListener('click',()=>open(null,entry));
    guides.forEach((g,i)=>{
      const b=document.createElement('button');b.type='button';
      b.className='w-pin trail-guide-pin';b.hidden=true;
      b.setAttribute('aria-label',g.name);b.title=g.name;b.innerHTML=icon(g);
      get('w-pins')?.append(b);pins.push(b);
      b.addEventListener('click',()=>open(i,b));
    });
  }
  window.GardenTrailGuides={
    build,
    position(world, w, h) {
      const now=performance.now();if(now<nextPosition)return;nextPosition=now+65;
      const obstacles=[...(get('w-pins')?.querySelectorAll('[data-place]')||[])].map(el=>el.getBoundingClientRect());
      for(const [i,b] of pins.entries()){
        const g=guides[i], p=world.projectPct(g.x,g.y,.3);
        const crowded=obstacles.some(r=>p.x>=r.left-20&&p.x<=r.right+20&&p.y>=r.top-20&&p.y<=r.bottom+20);
        const hide=!(p.x>=24&&p.x<=w-24&&p.y>=70&&p.y<=h-110&&!crowded);
        if(b.hidden!==hide)b.hidden=hide;
        if(!hide)b.style.transform='translate3d('+(p.x-22).toFixed(1)+'px,'+(p.y-22).toFixed(1)+'px,0)';
      }
    }
  };
})();
