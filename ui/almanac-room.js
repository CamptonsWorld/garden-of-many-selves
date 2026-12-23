// The Moon and the quiet-minute practice use local calculations and no deck data.
(() => {
  "use strict";
  const $ = id => document.getElementById(id);
  const rhythm = {"title":"Six Breaths a Minute","pattern":"six_a_minute","url":"https://joyfulexhale.com/toolkit/six-breaths-a-minute/","safety":"https://joyfulexhale.com/before-you-begin/","seconds":[5,5],"cycles":6};
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  const model = GardenMoon, sky = window.Astronomy;
  const svg = (tag, attrs, parent) => {
    const node = document.createElementNS("http://www.w3.org/2000/svg", tag);
    for (const [key,value] of Object.entries(attrs)) node.setAttribute(key,value);
    parent.append(node);
    return node;
  };
  let lane, preview = null, events = [];
  const labelTime = new Intl.DateTimeFormat(undefined, {hour:"numeric",minute:"2-digit"});
  const labelDate = new Intl.DateTimeFormat(undefined, {month:"short",day:"numeric"});
  const labelZone = new Intl.DateTimeFormat(undefined, {timeZoneName:"short",hour:"numeric",minute:"2-digit"});
  const calendarDate = new Intl.DateTimeFormat(undefined,{day:"numeric",month:"short",year:"numeric"});
  const dateText = date => calendarDate.format(date) + " · " + labelZone.format(date);

  // Moon. Project the lunar map onto a sphere. The light vector comes from the phase angle.
  const disc=$("lunar-disc"), diskCtx=disc.getContext("2d"), n=disc.width;
  const bitmap=diskCtx.createImageData(n,n), map=new Float32Array(n*n);
  const z=new Float32Array(n*n), x=new Float32Array(n*n);
  function mapSurface(texture){
    for(let i=0;i<n*n;i++){
      const u=(i%n+.5)*2/n-1, v=(.5+Math.floor(i/n))*2/n-1;
      if(u*u+v*v>1) continue;
      x[i]=u;
      z[i]=Math.sqrt(1-u*u-v*v);
      const lon=Math.atan2(u,z[i])/(2*Math.PI)+.5, lat=.5+Math.asin(v)/Math.PI;
      const offset=4*(Math.floor(lon*1024)+Math.min(511,Math.floor(lat*512))*1024);
      map[i]=texture ? Math.min(1.03,Math.max(.22,(texture[offset]-40)/171)) : .84;
    }
  }
  function light(d){
    const sunX=Math.sin(d.phaseAngle)*(d.waxing?1:-1), sunZ=Math.cos(d.phaseAngle);
    const out=bitmap.data;
    for(let i=0;i<n*n;i++){
      if(!z[i])continue;
      const k=x[i]*sunX+z[i]*sunZ, shade=k>0 ? Math.pow(k,.23) : 0;
      const a=map[i], j=i*4;
      out[j]=18+a*(24+235*shade);
      out[j+1]=22+a*(29+219*shade);
      out[j+2]=43+a*(42+164*shade);
      out[j+3]=255;
    }
    diskCtx.putImageData(bitmap,0,0);
  }
  for(let i=0;i<120;i++){
    svg("path",{d:"M0 -145V"+(i%10===0?-130:i%5===0?-135:-141),transform:"rotate("+i*3+")"},$("ticks"));
  }
  mapSurface();
  const surface=new Image();
  surface.onload=()=>{
    const c=document.createElement("canvas");c.width=1024;c.height=512;
    const ctx=c.getContext("2d");
    try {ctx.drawImage(surface,0,0,1024,512); mapSurface(ctx.getImageData(0,0,1024,512).data);}
    catch { return; } // Local file viewing may disallow reading pixels.
    if(lane==="moon") showSky();
  };
  surface.src="art/lunar-surface.jpg";
  const observations = [
    {"utc": "2024-04-08T18:21:00.000Z", "phase": "New Moon", "illuminationPercent": 8.309097299097346e-08, "sign": "Aries"},
    {"utc": "2025-03-14T06:55:00.000Z", "phase": "Full Moon", "illuminationPercent": 99.99999926661344, "sign": "Virgo"},
    {"utc": "2026-12-18T00:00:00.000Z", "phase": "First Quarter", "illuminationPercent": 57.79826682803064, "sign": "Aries"},
    {"utc": "2027-03-25T12:00:00.000Z", "phase": "Waning Gibbous", "illuminationPercent": 89.15937905443413, "sign": "Scorpio"}
  ];
  for(const sample of observations){
    const button=document.createElement("button");
    const date=new Date(sample.utc);
    button.textContent=calendarDate.format(date);
    button.onclick=()=>{preview=date;showSky()};
    $("samples").append(button);
  }
  function stampQuarter(canvas,q){
    const ctx=canvas.getContext("2d");
    ctx.beginPath();ctx.arc(48,48,44,0,2*Math.PI);ctx.fillStyle="#202c45";ctx.fill();
    ctx.strokeStyle="#e5d5ba";ctx.lineWidth=2;ctx.stroke();
    ctx.clip();ctx.fillStyle="#faeac7";
    if(q===1)ctx.fillRect(48,0,48,96);
    if(q===2)ctx.fillRect(0,0,96,96);
    if(q===3)ctx.fillRect(0,0,48,96);
  }
  function listPhases(now){
    events=model.upcoming(sky,now);
    $("milestones").replaceChildren();
    for (const {name,date,quarter} of events){
      const b=document.createElement("button"), dot=document.createElement("canvas");
      dot.width=dot.height=96;dot.setAttribute("aria-hidden","true");stampQuarter(dot,quarter);
      const title=document.createElement("b"), when=document.createElement("time");
      title.textContent=name;
      when.dateTime=date.toISOString();when.append(labelDate.format(date),document.createElement("br"),labelTime.format(date));
      b.append(dot,title,when);b.title=dateText(date);
      b.onclick=()=>{preview=date;showSky()};
      $("milestones").append(b);
    }
  }
  function showSky(){
    const now=new Date(), date=preview||now;
    if(!sky){
      $("phase").textContent="The sky is resting";
      $("invitation").textContent="Try reloading to see the Moon. You can still rest in the grove.";
      document.querySelector(".date-line").hidden=true;
      document.querySelector(".label").hidden=true;
      return;
    }
    if(!events.length || events[0].date<=now || events[0].date-now>9*86400000)listPhases(now);
    const m=model.at(sky,date);
    $("phase").textContent=m.phase;
    $("position").textContent=m.percent.toFixed(1)+"% lit · Moon in "+GardenStarChart.signs[m.sign];
    const sample=observations.find(s=>s.utc===date.toISOString());
    $("comparison").textContent=sample
      ? "AstroBella · "+sample.phase+" · "+sample.illuminationPercent.toFixed(1)+"% lit · "+sample.sign+
        "\nGarden · "+m.phase+" · "+m.percent.toFixed(1)+"% lit · "+GardenStarChart.signs[m.sign]
      : "";
    [...$("samples").children].forEach((el,i)=>el.setAttribute("aria-pressed",String(observations[i]===sample)));
    $("invitation").textContent=m.prompt;
    $("when").dateTime=date.toISOString();
    $("when").textContent=(preview?"":"Now · ")+dateText(date);
    $("now").hidden=!preview;
    $("hand").setAttribute("transform","rotate("+m.angle+")");
    disc.setAttribute("aria-label",m.phase+", "+m.percent.toFixed(1)+"% illuminated. Lunar north up.");
    light(m);
    if(window.GardenAlmanac){
      GardenAlmanac.render(date,m,chosen=>{preview=chosen;showSky()});
      $("moon-almanac").hidden=$("moon-open").hidden=false;
    }
    [...$("milestones").children].forEach((b,i)=>b.setAttribute("aria-pressed",String(preview===events[i].date)));
  }
  function day(by){const d=new Date(preview||Date.now());d.setDate(d.getDate()+by);preview=d;showSky()}
  $("day-back").onclick=()=>day(-1);
  $("day-on").onclick=()=>day(1);
  $("now").onclick=()=>{preview=null;showSky();$("phase").focus({preventScroll:true})};
  setInterval(()=>{if(lane==="moon"&&!document.hidden)showSky()},60000);

  // A visit to the grove never starts a timer on its own.
  const clock=$("rounds"), petals=$("petal-layer");
  for(let i=0;i<18;i++){
    const g=svg("g",{transform:"rotate("+i*20+")"},petals);
    svg("path",{d:"M0 0C-49-50-25-98 0-131C25-100 47-47 0 0Z",fill:"url(#dew)",stroke:"#f7eab9","stroke-width":.8},g);
    svg("path",{d:"M0-28Q-6-83 0-125M0-98L-13-80M0-98L13-80",fill:"none",stroke:"#f9d9a8","stroke-width":.6},g);
  }
  for(let i=0;i<rhythm.cycles;i++)clock.append(document.createElement("i"));
  $("method").href=rhythm.url;$("caution").href=rhythm.safety;
  let natural=false, running=false, stoppedAt=0, startAt=0, timer=null;
  function cues(word, count="", fraction=.3, completed=0) {
    if($("word").textContent!==word)$("word").textContent=word;
    $("number").textContent=count;
    petals.style.transform="scale("+((reduce.matches||natural) ? .86 : .64+.36*(.5-.5*Math.cos(fraction*Math.PI)))+")";
    [...clock.children].forEach((dot,i)=>dot.classList.toggle("on",i<completed));
    clock.setAttribute("aria-label",completed+" of "+rhythm.cycles+" breaths completed");
  }
  function reset(done=false){
    clearInterval(timer);timer=null;running=false;stoppedAt=0;
    $("start").textContent=done?"Begin again":"Begin";
    $("pause").hidden=true;
    $("natural").hidden=false;
    cues(done?"Complete":"Ready","",.35,done?rhythm.cycles:0);
  }
  function tick(){
    const ms=performance.now()-startAt+stoppedAt;
    const b=model.breath(rhythm,ms);
    if(b.done)return reset(true);
    if(natural)cues("Rest");
    else cues(b.label,b.count,b.fraction,b.cycles);
  }
  function begin(){
    startAt=performance.now();running=true;
    $("start").textContent="Stop";
    $("pause").hidden=false;$("pause").textContent="Pause";
    $("natural").hidden=true;
    timer=setInterval(tick,50);tick();
  }
  function pause(){
    if(!running)return;
    stoppedAt+=performance.now()-startAt;
    clearInterval(timer);timer=null;running=false;
    $("pause").textContent="Resume";
    cues("Paused","",.35,model.breath(rhythm,stoppedAt).cycles);
  }
  $("start").onclick=()=>{if($("pause").hidden)begin();else reset()};
  $("pause").onclick=()=>running?pause():begin();
  $("natural").onclick=()=>{
    natural=!natural;clock.hidden=natural;
    $("natural").textContent=natural?"Follow six breaths":"Rest without counts";
    $("natural").setAttribute("aria-pressed",String(natural));
    $("pacing").textContent=natural?"Let your breath find its own rhythm. Rest with the flower for one minute.":"Follow the flower for six easy breaths. Five seconds in, five out, with no holds.";
    reset();
  };
  document.addEventListener("visibilitychange",()=>{if(document.hidden)pause();else if(lane==="moon")showSky()});
  addEventListener("pagehide",pause);


  // All previous collection, reading, guide and story links land on a single notice.
  function route(first=false) {
    const page=location.hash.slice(1).toLowerCase();
    const next=page==="rest"?"rest":(!page||page==="moon"||page==="almanac")?"moon":"deck";
    if(lane==="rest" && next!=="rest")reset();
    lane=next;
    const [room,sound,title,words]={
      moon:["moon","night","Moon Almanac","The Moon changes as you walk the days. Try the little moons to visit the next four turning points."],
      rest:["grove","forest","Quiet Grove","We can sit here for a minute. The flower will wait for you."],
      deck:["oracle","night","Garden Tarot","The Garden deck is still taking shape. A written reflection is waiting in the Oracle Nook."]
    }[lane];
    document.body.dataset.lane=lane;
    document.title=title+" · Garden of Many Selves";
    for(const a of $("lanes").children){
      if(a.hash==="#"+lane)a.setAttribute("aria-current","page");
      else a.removeAttribute("aria-current");
    }
    for(const section of document.querySelectorAll("section[data-lane]"))section.hidden=section.dataset.lane!==lane;
    if(lane==="moon")showSky();
    if(lane==="rest")$("pacing").setAttribute("aria-live","polite");
    if(window.Garden){
      Garden.setArt(room+"-room");
      Garden.sound.scene(sound);
      Garden.lumina.set([words,["map.html#room-"+room,room+":room","Visit "+Garden.places[room].name,"Follow the lanterns back to the path."],["tending.html","self:room","Daily Tending","Write a few words of your own."]]);
    }
    if(!first){window.scrollTo(0,0);document.querySelector("section[data-lane]:not([hidden]) h1").focus({preventScroll:true})}
  }
  addEventListener("hashchange",()=>route());
  route(true);
})();
