// Three original, twelve-pulse arrangements. Schedule ahead on the audio clock
// so screen animation and input latency don't change the rhythm.
(()=>{
"use strict";
const play=document.getElementById("music"),skip=document.getElementById("skip");
const pieces=[
 {title:"Still water",bpm:65,bass:[50,45,47,43,50,52,45,50],
  treble:[[69,74,76,78],[76,73,69],[71,74,78,81],[79,78,74],[76,78,69,66],[67,71,76],[73,71,69,64],[66,69,74]]},
 {title:"Lantern waltz",bpm:86,bass:[48,45,41,43,48,41,43,48],
  treble:[[64,67,72],[76,74,72,69],[65,69,72],[71,67,62,65],[64,67,76],[77,76,72],[74,71,67,65],[64,67,72]]},
 {title:"Silver thread",bpm:58,bass:[45,43,41,48,45,41,43,45],
  treble:[[69,72,76],[74,71,67,64],[65,69,72],[67,64,60],[64,69,71,72],[77,76,72,69],[71,74,67],[69,64,69]]}
];
let ctx,out,timer,bar=0,beat=0,nextTime=0,track=0,playing=false,busy=false;
function voice(midi,t,dur,vol,bass=false){
 const freq=440*Math.pow(2,(midi-69)/12);
 for(const [n,l] of [[1,1],[2,bass?.12:.23],[3,.051],[4,.021]]){
  const osc=ctx.createOscillator(),gain=ctx.createGain();
  osc.frequency.value=freq*n;osc.type="sine";
  const end=t+dur/Math.sqrt(n);
  gain.gain.setValueAtTime(.00001,t);
  gain.gain.exponentialRampToValueAtTime(l*vol,t+(bass?.065:.018));
  gain.gain.exponentialRampToValueAtTime(.00001,end);
  osc.connect(gain).connect(out);osc.start(t);osc.stop(end+.03);
 }
}
function schedule(){
 if(!playing)return;
 const song=pieces[track],step=15/song.bpm;
 nextTime=Math.max(nextTime,ctx.currentTime+.01);
 while(nextTime<ctx.currentTime+.32){
  const root=song.bass[bar],line=song.treble[bar];
  if(beat===0)voice(root,nextTime,step*19,.14,true);
  if(beat===3||beat===9)voice(root+7,nextTime,step*10,.063,true);
  if(beat===6)voice(root+12,nextTime,step*12,.072,true);
  const note=(line.length===3?[0,4,8]:[0,4,6,9]).indexOf(beat);
  if(note!==-1)voice(line[note],nextTime,step*(note===0?15:12),.118);
  nextTime+=step;
  if(++beat===12){beat=0;bar=(bar+1)%8;}
 }
}
function fade(){
 clearInterval(timer);
 if(!out)return;
 const node=out,now=ctx.currentTime;node.gain.cancelScheduledValues(now);node.gain.setValueAtTime(node.gain.value,now);
 node.gain.linearRampToValueAtTime(0,now+.22);setTimeout(()=>node.disconnect(),280);out=null;
}
function draw(){
 const title=pieces[track].title;
 play.querySelector("use").setAttribute("href",playing?"#pause":"#note");
 play.setAttribute("aria-pressed",String(playing));
 play.setAttribute("aria-label",playing?"Pause "+title:"Play music");
 document.getElementById("now").textContent=playing?title:"Play music";
 skip.hidden=!playing;
}
async function start(){
 if(busy)return;
 busy=true;
 try{
  if(!ctx)ctx=new (window.AudioContext||window.webkitAudioContext)();
  await ctx.resume();
  if(document.hidden)return;
  fade();out=ctx.createGain();out.gain.value=.52;out.connect(ctx.destination);
  playing=true;nextTime=ctx.currentTime+.035;schedule();timer=setInterval(schedule,120);draw();
 }catch{playing=false;fade();draw();document.getElementById("now").textContent="Audio unavailable";}
 finally{busy=false;}
}
function stop(){playing=false;fade();draw();}
play.addEventListener("click",()=>playing?stop():start());
skip.addEventListener("click",()=>{if(!busy){track=(track+1)%pieces.length;bar=beat=0;start();}});
window.addEventListener("pagehide",stop);
document.addEventListener("visibilitychange",()=>{if(document.hidden)stop();});
})();
