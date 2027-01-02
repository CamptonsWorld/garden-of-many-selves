// node film.cjs <scene> <worker k> <of n> [--stills] [width]
const {chromium}=require('playwright'),fs=require('fs');const S=require('./film-garden-scenes.cjs');
const [,,id,k0='0',n0='1',mode='',w0='1920']=process.argv,s=S[id],FPS=30,W=+w0,H=s.tall?W*16/9:W*9/16,N=Math.round(s.seconds*FPS),k=+k0,n=+n0;
const from=Math.round(N*k/n),to=Math.round(N*(k+1)/n),out=mode==='--stills'?'stills':'fr/'+id;fs.mkdirSync(out,{recursive:true});
(async()=>{const b=await chromium.launch({args:['--ignore-gpu-blocklist','--enable-unsafe-swiftshader','--use-angle=swiftshader']});
const p=await b.newPage({viewport:{width:W,height:H}});p.setDefaultTimeout(400000);p.on('pageerror',e=>console.log(id,'ERR',e.message));
await p.addInitScript(()=>{const r=window.requestAnimationFrame.bind(window);window.__hold=false;window.requestAnimationFrame=f=>r(t=>{if(!window.__hold)f(t)})});
await p.route('**/world/src/island/main.js*',async r=>{const x=await r.fetch();let t=await x.text();t=t.replace("const posed = still","const posed = window.__posed = still");await r.fulfill({response:x,body:t})});
await p.goto('http://127.0.0.1:8123/'+s.url,{timeout:400000});
await p.waitForFunction(s.kind==='tour'?'window.__isle&&__isle.state==="walk"':'window.__shotReady===true');
await p.evaluate(s=>{window.__hold=true;const K=s.keys,I=(t)=>{if(t<=K[0][0])return K[0].slice(1);const L=K.length-1;if(t>=K[L][0])return K[L].slice(1);let i=0;while(K[i+1][0]<t)i++;const a=K[i],b=K[i+1],h=b[0]-a[0],u=(t-a[0])/h;
  const m=(j,c)=>{if(j===0)return (K[1][c]-K[0][c])/(K[1][0]-K[0][0]);if(j===L)return s.soft?0:(K[L][c]-K[L-1][c])/(K[L][0]-K[L-1][0]);return (K[j+1][c]-K[j-1][c])/(K[j+1][0]-K[j-1][0])};
  return a.slice(1).map((_,q)=>{const c=q+1;return (2*u**3-3*u*u+1)*a[c]+(u**3-2*u*u+u)*h*m(i,c)+(-2*u**3+3*u*u)*b[c]+(u**3-u*u)*h*m(i+1,c)})};
 const done={};
 window.__go=(t,dt,draw)=>{
  if(s.kind==='isle'){const v=I(t);__posed.splice(0,9,...v);if(s.leap&&t>=s.leap[0]&&!done.l){done.l=1;__isle.life.leap(...s.leap.slice(1))}__isle.tick(dt,draw)}
  else if(s.kind==='place'){const v=I(t),e=__place.eye;e.at.set(v[0],v[1],v[2]);e.to.set(v[3],v[4],v[5]);e.wide=v[6];__place.tick(dt)}
  else __isle.tick(dt,draw)};
 window.__grab=()=>{const c=s.kind==='place'?__place.renderer.domElement:__isle.renderer.domElement;return c.toDataURL('image/jpeg',.95)}},s);
if(s.kind==='tour')await p.evaluate(async T=>{for(let i=0;i<T*30;i++){__isle.tick(1/30,false);if(i%20==0)await new Promise(r=>setTimeout(r))}},s.from);
if(s.kind==='isle'){await p.evaluate(async t=>{for(let i=0;i<30;i++)__go(0,.05,false);__go(t,0.0001,false);await __isle.places.ready(__isle.camera.position,new URL('island/',location.href)).catch(()=>{});for(let i=0;i<4;i++)__go(t,.0001,true)},0)}
else for(let i=0;i<6;i++)await p.evaluate(()=>__go(0,.033,true));
const want=mode==='--stills'?new Set([.04,.35,.65,.97].map(f=>Math.round(f*(N-1)))):null;let t0=Date.now(),c=0;
if(!want&&s.kind!=='place')await p.evaluate(async a=>{for(let i=0;i<a;i++){__go(i/30,1/30,false);if(i%20==0)await new Promise(r=>setTimeout(r))}if(a)for(let i=0;i<3;i++)__go(a/30,.0001,true)},from);
for(let i=want||s.kind==='place'?0:from;i<(want?N:to);i++){const draw=want?want.has(i):true;
 if(want&&draw&&s.kind==='isle')await p.evaluate(async t=>{__go(t,.0001,false);await __isle.places.ready(__isle.camera.position,new URL('island/',location.href)).catch(()=>{});for(let i=0;i<3;i++)__go(t,.0001,true)},i/30);
 if(!want&&s.kind==='isle'&&i%15===0)await p.evaluate(()=>__isle.places.ready(__isle.camera.position,new URL('island/',location.href)).catch(()=>{}));
 if(s.kind==='place'&&!draw){await p.evaluate(t=>{const r=__place.finish?0:0;},0);if(want&&i%10)continue;await p.evaluate(t=>__go(t,1/3,true),i/30);continue}
 const d=await p.evaluate(([t,dr])=>{__go(t,1/30,dr);return dr?__grab():0},[i/30,draw]);
 if(draw){c++;fs.writeFileSync(`${out}/${want?id+'-':''}${String(i).padStart(4,0)}.jpg`,Buffer.from(d.split(',')[1],'base64'))}}
console.log(id,k,'ms/frame',((Date.now()-t0)/c)|0,c,await p.evaluate(()=>{const c=(window.__place||__isle).renderer.domElement;return c.width+'x'+c.height}));await b.close()})().catch(e=>{console.error(id,e.message);process.exit(1)})
