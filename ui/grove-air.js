// A transparent canvas over the original 1440 x 810 painting. Coordinates are in painting pixels.
function grovePainter(ctx) {
  const tau=2*Math.PI, sin=Math.sin, cos=Math.cos;
  let seed=3175;
  function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
  const spots=Array.from({length:106},(_,i)=>{
    const seat=i<53, x=seat?385+rand()*250:840+rand()*452;
    return [x,(seat?431-.075*(x-450):478)+(rand()-.5)*(seat?64:96),5+rand()*32,rand()*tau];
  });
  const motes=Array.from({length:200},()=>[rand()*1440,rand()*720,rand()*tau,.25+rand()**2*1.3]);
  const grass=[];
  // Independent blades bend about fixed roots in the moss, the verge and low flower beds.
  for (const [x0,y0,span,h,n,slope] of [[300,823,140,87,100,-.06],[490,821,161,67,88,-.29],[646,784,202,66,92,-.31],[832,714,125,38,49,-.28],[100,757,185,53,56,.19],[1210,684,185,69,77,-.35],[1350,716,135,94,66,-.35],[732,429,108,21,33,.11],[1130,410,142,21,51,-.26]]) {
    for(let i=0;i<n;i++){
      const u=rand()-.5;
      const l=h*(.18+rand()*.72)*(.85+.2*cos(u*tau*3));
      grass.push([x0+span*u,y0+u*span*slope+rand()*14,l,(rand()-.5)*l*1.22+sin(u*21)*l*.2,rand()*tau,.42+l*.025,rand(),rand()<.095]);
    }
  }
  function glow(x,y,rx,ry,rgb,alpha,tilt=0){
    ctx.save();ctx.translate(x,y);ctx.rotate(tilt);ctx.scale(rx,ry);
    const g=ctx.createRadialGradient(0,0,0,0,0,1);
    g.addColorStop(0,'rgba('+rgb+','+alpha+')');g.addColorStop(.52,'rgba('+rgb+','+alpha*.43+')');g.addColorStop(1,'rgba('+rgb+',0)');
    ctx.fillStyle=g;ctx.fillRect(-1,-1,2,2);ctx.restore();
  }
  function wing(){
    // Glassy blue forewing and scalloped violet hindwing with a copper margin.
    const g=ctx.createLinearGradient(0,3,21,-14);
    g.addColorStop(0,'#282039');g.addColorStop(.22,'#6c54a4');g.addColorStop(.56,'#77c9eb');g.addColorStop(.8,'#537ec2');g.addColorStop(.92,'#302842');g.addColorStop(1,'#19162b');
    ctx.fillStyle=g;ctx.strokeStyle='#2c1c32';ctx.lineWidth=1.08;
    ctx.beginPath();ctx.moveTo(0,1);ctx.bezierCurveTo(12,-5,20,0,16,7);ctx.quadraticCurveTo(16,11,13,10);ctx.quadraticCurveTo(10,15,8,12);ctx.quadraticCurveTo(3,16,0,1);ctx.fill();ctx.stroke();
    ctx.beginPath();ctx.moveTo(0,2);ctx.bezierCurveTo(1,-5,12,-20,24,-20);ctx.bezierCurveTo(25,-12,21,-3,16,0);ctx.quadraticCurveTo(7,5,0,2);ctx.fill();ctx.stroke();
    ctx.lineWidth=.38;ctx.strokeStyle='#34264e';
    for (const [i,j] of [[23,-19],[23,-14],[20,-8],[17,-2],[15,7],[11,10],[6,12]]) {
      ctx.beginPath();ctx.moveTo(0,1);ctx.quadraticCurveTo(i*.57,j*.25-1,i,j);ctx.stroke();
    }
    ctx.fillStyle='#ffe5a5';
    for (const [i,j] of [[22,-17],[21,-13],[19,-9],[17,-5],[14,6],[11,9],[7,10]]) {
      ctx.beginPath();ctx.arc(i,j,.88,0,tau);ctx.fill();
    }
  }
  function butterfly(t,left,width) {
    const time=t%71;
    if(time<4||time>15)return;
    const u=(time-4)/11;
    const reach=Math.min(width,690),cx=left+width*.5;
    const x=cx+reach*(-.64+u*1.28+.058*sin(u*tau*2)) + 8*sin(4.4*time);
    const y=355+64*cos(u*tau*1.33)+52*sin(u*tau*2.2)-135*u+7*sin(6*time)+3*sin(10.2*time);
    const phase=sin(28*time+1.85*sin(3*time))*.5+.5;
    const scale=(.39+.62*sin(u*Math.PI))*(.95+.046*sin(6*time));
    ctx.save();ctx.globalAlpha=Math.min(1,12*u,12*(1-u));
    glow(x,y,40,36,'255,212,155',.135);
    ctx.translate(x,y);ctx.rotate(1.12+.5*cos(u*14)+.18*sin(4.4*time));ctx.scale(scale,scale);
    for(const side of [-1,1]){
      ctx.save();ctx.transform(side*(.17+.77*phase),side*(1-phase)*.24,0,1,0,0);wing();ctx.restore();
    }
    ctx.fillStyle='#2e1e2a';ctx.beginPath();ctx.ellipse(0,1,1.42,7.5,0,0,tau);ctx.fill();
    ctx.strokeStyle='#291c22';ctx.lineWidth=.58;
    for(const side of [-1,1]){ctx.beginPath();ctx.moveTo(0,-5);ctx.quadraticCurveTo(side,-11,side*5,-12);ctx.stroke()}
    ctx.restore();
  }
  return function draw(w,h,t){
    ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,w,h);
    const scale=Math.max(w/1440,h/810),width=w/scale,left=(1440-width)*.284;
    ctx.setTransform(scale,0,0,scale,-left*scale,(h-810*scale)*.46);
    const a=t*tau/24;
    // Slanting, softly broken shafts share a source above the birches.
    ctx.globalCompositeOperation='source-over';
    glow(491+83*sin(a*2),244,359,388,'29,32,52',.15+.09*sin(2*a+.8));
    glow(582+85*sin(a*3+.2),420,259,45,'27,22,42',.17+.11*cos(3*a));
    ctx.globalCompositeOperation='screen';
    for(let i=0;i<11;i++){
      const v=.31+i*.052+.046*sin(a*2+i*.48)+.011*sin(5*a+i);
      const length=220+60*cos(i*14);
      glow(361+(i-5)*5+124*sin(v),126*cos(v)+5,6+(i%4)*7,length,'255,203,122',.052+.055*(.5+.5*cos(a*3+1.7*i)), -v);
    }
    glow(351+19*sin(2*a),109+10*sin(3*a),96,109,'255,209,128',.18+.13*cos(2*a));
    glow(1091,241,100,126,'255,167,58',.12+.026*sin(a*5)+.018*sin(7*a));
    for(const [x,y,r,p] of spots) {
      if(x<left-65||x>left+width+65)continue;
      const shimmer=.5+.5*sin(2*a+x*.037+p+sin(a*3+p)*.8);
      glow(x+14*sin(a*2+x*.019)+4*cos(5*a+p),y+2*sin(3*a+p),r,r*.21,'255,216,137',shimmer*.33,-.09);
    }
    for(const [x,y,p,r] of motes){
      if(x<left-60||x>left+width+60)continue;
      const u=x+26*sin(a+p)+6*sin(3*a+p),v=y+28*cos(a*2+p)+3*cos(4*a+p);
      const alpha=(.5+.5*cos(a*3+p*3))**2*(y<440?.74:.38);
      if(alpha<.06)continue;
      glow(u,v,r*4.4,r*4.4,'255,187,78',alpha*.4);
      ctx.fillStyle='rgba(255,239,175,'+alpha+')';ctx.beginPath();ctx.arc(u,v,r,0,tau);ctx.fill();
    }
    ctx.globalCompositeOperation='source-over';
    for(const [x,y,l,lean,p,wid,tint,seed] of grass){
      if(x<left-85||x>left+width+85)continue;
      const breeze=(.55+.42*cos(a*2-x*.012))*(.18*sin(6*a-x*.027)+.057*cos(10*a+p)+.07);
      const tx=x+lean+breeze*l,ty=y-l+Math.abs(tx-x)*.19;
      const mx=x+lean*.24+breeze*l*.12;
      ctx.fillStyle=tint<.28?'#393920':tint<.58?'#696426':tint<.88?'#968635':'#d3b458';
      ctx.globalAlpha=.8;
      ctx.beginPath();ctx.moveTo(x-wid,y);ctx.quadraticCurveTo(mx-wid*.85,y-l*.61,tx,ty);ctx.quadraticCurveTo(mx+wid*.55,y-l*.57,x+wid,y);ctx.fill();
      if(seed||tint>.7){
        ctx.beginPath();ctx.moveTo(x,y);ctx.quadraticCurveTo(mx,y-l*.59,tx,ty);
        ctx.lineWidth=.52;ctx.strokeStyle='#f5d486';ctx.stroke();
        if(seed){ctx.fillStyle='#e3bc71';for(let j=0;j<5;j++){ctx.beginPath();ctx.ellipse(tx+(j%2-.5)*2+j*(tx-x)*.016,ty-j*1.34,.63,1.9,(j%2?1:-1)*.55,0,tau);ctx.fill()}}
      }
    }
    ctx.globalAlpha=1;
    butterfly(t,left,width);
    ctx.setTransform(1,0,0,1,0,0);
  };
}

function mountQuietGrove(){
  const by=id=>document.getElementById(id);
  const scene=by('grove-still'), canvas=by('grove-air'), ctx=canvas.getContext('2d');
  const paint=ctx&&grovePainter(ctx), tools=by('grove-tools'), toggle=by('grove-reveal');
  const motion=by('grove-motion'), intro=scene.querySelector('.grove-arrival');
  const reduce=matchMedia('(prefers-reduced-motion: reduce)');
  let elapsed=0, last=null, job=0, timer=0, active=false, paused=reduce.matches;
  function resize(){
    if(!active||!paint)return;
    const w=scene.clientWidth,h=scene.clientHeight;
    if(!w||!h)return;
    const ratio=Math.min(devicePixelRatio||1,1.65,Math.sqrt(1300000/(w*h)));
    canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio);
    paint(canvas.width,canvas.height,elapsed);
  }
  function tick(now){
    if(last===null)last=now;
    if(now-last>=39){
      elapsed+=Math.min(100,now-last)/1000;last=now;
      paint(canvas.width,canvas.height,elapsed);
    }
    job=requestAnimationFrame(tick);
  }
  function playback(){
    cancelAnimationFrame(job);last=null;
    motion.textContent=paused?'Play motion':'Pause motion';
    motion.hidden=!paint;
    if(active&&paint&&!paused&&!document.hidden)job=requestAnimationFrame(tick);
  }
  function reveal(show,brief=false){
    clearTimeout(timer);
    tools.hidden=!show;
    toggle.setAttribute('aria-expanded',String(show));
    if(show&&brief)timer=setTimeout(()=>{if(!tools.contains(document.activeElement))reveal(false)},3100);
  }
  const exit=by('grove-exit'), gift=by('rest-gift'), keep=by('keep-rest');
  const bloom=window.GardenFlowers?.svg?.('moon-aster');
  if(bloom)by('flower').innerHTML=bloom;
  function reset(){
    exit.hidden=gift.hidden=true;
    keep.removeAttribute('aria-disabled');
    keep.textContent='Keep my Moon Aster';
    by('rest-save-status').textContent='';
    active=false;elapsed=0;paused=reduce.matches;
    playback();reveal(false);toggle.hidden=true;
    intro.inert=false;intro.removeAttribute('aria-hidden');
    scene.classList.remove('resting');scene.hidden=true;
    canvas.width=canvas.height=1;
  }
  by('grove-begin').onclick=()=>{
    active=true;exit.hidden=false;scene.classList.add('resting');toggle.hidden=false;
    toggle.focus({preventScroll:true});intro.inert=true;intro.setAttribute('aria-hidden','true');
    resize();playback();reveal(true,true);
  };
  // Leaving the bench offers a keepsake. Only the existing Keep button saves it.
  exit.onclick=()=>{
    active=false;playback();reveal(false);exit.hidden=toggle.hidden=true;
    gift.hidden=false;by('gift-title').focus({preventScroll:true});
  };
  motion.onclick=()=>{paused=!paused;playback()};
  toggle.onclick=()=>reveal(tools.hidden);
  scene.addEventListener('click',e=>{if(active&&!e.target.closest('button,a,nav'))reveal(tools.hidden)});
  toggle.addEventListener('keydown',e=>{if(e.key==='Tab')reveal(true)});
  toggle.addEventListener('focus',()=>{if(active)reveal(true)});
  document.addEventListener('keydown',e=>{
    if(!active)return;
    if(e.key==='Tab')reveal(true);
    if(e.key==='Escape'){e.preventDefault();exit.click()}
  });
  addEventListener('resize',resize);
  document.addEventListener('visibilitychange',playback);
  addEventListener('pagehide',()=>{cancelAnimationFrame(job);clearTimeout(timer)});
  addEventListener('pageshow',()=>{if(active){resize();playback();reveal(true,true)}});
  reduce.addEventListener?.('change',()=>{paused=reduce.matches;playback()});
  if(window.Garden?.soundButton)tools.append(Garden.soundButton());
  return {reset,enter(){reset();scene.hidden=false;by('grove-title').focus({preventScroll:true})}};
}
