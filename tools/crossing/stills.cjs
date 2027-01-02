const {chromium}=require('playwright');
// node shot.cjs out w h "stop:t,stop:t" [query]
(async()=>{const [,,out,w,h,list,q='']=process.argv;const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
const p=await b.newPage({viewport:{width:+w,height:+h},deviceScaleFactor:1});p.on('console',m=>{const t=m.text();if(!/GPU stall|GL Driver/.test(t))console.log(m.type(),t.slice(0,600))});p.on('pageerror',e=>console.log('ERR',e.stack.slice(0,800)));p.on('requestfailed',r=>console.log('fail',r.url()));p.on('response',r=>r.status()>=400&&console.log(r.status(),r.url()));
const t0=Date.now();await p.goto('http://127.0.0.1:8123/world/crossing.html?shot'+q,{waitUntil:'commit'});await p.waitForFunction('window.__shotReady',null,{timeout:170000,polling:500});console.log('ready',(Date.now()-t0)/1000);
for(const it of list.split(',')){const [s,t]=it.split(':');
 if(s==='title'){await p.evaluate(()=>{const c=__cross;c.tick(.03);c.draw()});}
 else await p.evaluate(async([s,t])=>{const c=__cross;if(!c.S.flying)c.begin(false);c.S.calm=location.search.includes('calm');const i=c.INDEX[s];
  if(i>0&&!c.S.calm){c.goTo(i-1,{quick:true});for(let k=0;k<20;k++)c.tick(.05);c.S.t=6;c.tick(.05)}c.goTo(i);
  if(s==="lift")await c.seek('lift',+t);if(s==='lull'&&+t>1.8&&c.films.lull.ok)await c.seek('lull',+t-1.7);
  let n=Math.round(t/.05);for(let k=0;k<n;k++){if(s==='paths'&&k===80&&t>6)c.choose(1);c.tick(.05);if(c.INDEX[s]!==c.S.i)break}if(s==='lull'&&+t>1.8){await new Promise(d=>setTimeout(d,1500));await c.seek('lull',+t-1.7)}c.draw();await new Promise(d=>setTimeout(d,2500));c.draw()},[s,t]);
 await p.waitForTimeout(300);await p.screenshot({path:`${out}-${s}-${t||0}.jpg`,quality:85,type:'jpeg'});console.log('shot',it,await p.evaluate(()=>__cross.S.i))}
await b.close()})().catch(e=>{console.log(e.message.slice(0,500));process.exit(1)})
