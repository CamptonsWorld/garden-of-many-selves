// node film-lull.cjs <wide|tall> <k> <of n>: films the approach to Lull with Lull's own renderer. Serve the repository at 8123 first.
const {chromium}=require('playwright'),fs=require('fs');const [,,kind,k0,n0]=process.argv,k=+k0,n=+n0,W=kind==='tall'?720:1280,H=kind==='tall'?1280:720,N=375,FPS=30;
const K=kind==='tall'?[[0,-1000,-620,760,0,0,-160,46],[3.5,-430,-190,400,0,0,-160,56],[6.5,-190,-20,175,-5,0,-95,60],[9,-66,6,50,14,0,-8,62],[11,-22,3,9,16,2,3,62],[12.5,-9,0,2.6,16,3,5.2,62]]
 :[[0,-1000,-620,760,0,0,-160,36],[3.5,-380,-160,350,0,0,-150,42],[6.5,-160,-10,135,0,0,-70,48],[9,-58,6,40,16,0,-4,52],[11,-22,3,8.5,16,1,3,54],[12.5,-9,0,2.6,16,1,4.4,54]];
fs.mkdirSync('fr/'+kind,{recursive:true});
(async()=>{const b=await chromium.launch({args:['--ignore-gpu-blocklist','--enable-unsafe-swiftshader','--use-angle=swiftshader']});const p=await b.newPage({viewport:{width:W,height:H}});p.setDefaultTimeout(150000);p.on('pageerror',e=>console.log('ERR',e.message));
await p.goto('http://127.0.0.1:8123/tools/crossing/lull-from-space.html?w=960');await p.waitForFunction('window.ready');
await p.evaluate(([K,W,H])=>{c.width=W;c.height=H;P.size(W,H);const s=(a,b)=>a.map((v,i)=>v-b[i]),n=a=>{const l=Math.hypot(...a);return a.map(v=>v/l)},x=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
 const L=K.length-1,I=t=>{let i=0;while(i<L-1&&K[i+1][0]<t)i++;const a=K[i],b=K[i+1],h=b[0]-a[0],u=Math.min(1,(t-a[0])/h),m=(j,c)=>j===L?0:j===0?(K[1][c]-K[0][c])/(K[1][0]-K[0][0]):(K[j+1][c]-K[j-1][c])/(K[j+1][0]-K[j-1][0]);return a.slice(1).map((_,q)=>{const c=q+1;return (2*u**3-3*u*u+1)*a[c]+(u**3-2*u*u+u)*h*m(i,c)+(-2*u**3+3*u*u)*b[c]+(u**3-u*u)*h*m(i+1,c)})};
 window.at=(t,dt)=>{const v=I(t),e=v.slice(0,3),l=v.slice(3,6),F=n(s(l,e)),S=n(x([0,0,1],F)),U=x(F,S);P.draw(dt,{eye:e,ahead:F,side:S,top:U,fov:v[6]},null,null);return P.waits}},[K,W,H]);
const from=Math.round(N*k/n),to=Math.round(N*(k+1)/n);await p.evaluate(t=>{P.time=3+t},from/FPS);const T0=Date.now();
for(let i=from;i<to;i++){const t=i/FPS;let w=await p.evaluate(t=>at(t,0),t),c=0;while((w>0||(i===from&&c<4))&&c++<30){await p.waitForTimeout(120);w=await p.evaluate(t=>at(t,0),t)}
 const d=await p.evaluate(t=>{at(t,1/30);return c.toDataURL('image/jpeg',.94)},t);fs.writeFileSync(`fr/${kind}/${String(i).padStart(4,0)}.jpg`,Buffer.from(d.split(',')[1],'base64'))}
console.log(kind,k,'ms/frame',(Date.now()-T0)/(to-from)|0);await b.close()})().catch(e=>{console.log(kind,k,e.message);process.exit(1)})
