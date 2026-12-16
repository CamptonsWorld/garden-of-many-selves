// Garden of Many Selves · 3D living map (Three.js)
// The painted map becomes a small floating world: animated water, drifting cloud shadows,
// mist over unexplored places, fireflies, lantern beacons and a camera that flies down into places.
import * as THREE from "../vendor/three.module.min.js";

const W=30,H=20; // world size (map image is 3:2)
const FOG=new THREE.Color(0x07120e);
const ease=t=>t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2;
const lerp=(a,b,t)=>a+(b-a)*t;
const curve=(x,z)=>-.010*(x*x)-.016*(z*z);

const NOISE=`
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vnoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float v=0.,a=.5;for(int i=0;i<5;i++){v+=a*vnoise(p);p*=2.03;a*=.5;}return v;}
`;

export async function createWorld({canvas,container,places,texture="art/world.webp"}){
 const renderer=new THREE.WebGLRenderer({canvas,antialias:true,powerPreference:"high-performance"});
 renderer.setPixelRatio(Math.min(2,devicePixelRatio||1));
 renderer.outputColorSpace=THREE.LinearSRGBColorSpace;
 renderer.setClearColor(FOG,1);
 const scene=new THREE.Scene();scene.fog=new THREE.Fog(FOG,40,95);
 const camera=new THREE.PerspectiveCamera(38,1,.1,400);

 const tex=await new THREE.TextureLoader().loadAsync(texture);
 tex.anisotropy=renderer.capabilities.getMaxAnisotropy();tex.colorSpace=THREE.NoColorSpace;tex.generateMipmaps=true;tex.minFilter=THREE.LinearMipmapLinearFilter;

 // ---------- the land ----------
 const geo=new THREE.PlaneGeometry(W,H,240,160);geo.rotateX(-Math.PI/2);
 const p=geo.attributes.position;for(let i=0;i<p.count;i++){p.setY(i,curve(p.getX(i),p.getZ(i)))}geo.computeVertexNormals();
 const MIST_N=12;
 const uni={map:{value:tex},t:{value:0},mist:{value:Array.from({length:MIST_N},()=>new THREE.Vector3(0,0,0))},hover:{value:new THREE.Vector2(-1,-1)},hoverAmt:{value:0},fogCol:{value:FOG},reveal:{value:0}};
 const land=new THREE.Mesh(geo,new THREE.ShaderMaterial({uniforms:uni,
  vertexShader:`varying vec2 vUv;varying float vDepth;void main(){vUv=uv;vec4 mv=modelViewMatrix*vec4(position,1.);vDepth=-mv.z;gl_Position=projectionMatrix*mv;}`,
  fragmentShader:`uniform sampler2D map;uniform float t,hoverAmt,reveal;uniform vec3 mist[${MIST_N}];uniform vec2 hover;uniform vec3 fogCol;varying vec2 vUv;varying float vDepth;
  ${NOISE}
  void main(){
   vec2 uv=vUv;vec3 c0=texture2D(map,uv).rgb;
   float water=smoothstep(.04,.16,c0.b-max(c0.r,c0.g*.94))*smoothstep(.15,.35,c0.b);
   vec2 w=water*vec2(sin(uv.y*140.+t*1.4)+sin(uv.x*90.-t*.9),cos(uv.x*120.+t*1.2))*.0009;
   vec3 c=texture2D(map,uv+w).rgb;
   float n=vnoise(uv*vec2(420.,280.)+vec2(t*.9,t*.4));c+=pow(max(0.,n-.74)/.26,5.)*water*vec3(1.,.96,.85)*1.1;
   float cl=fbm(uv*vec2(2.6,1.8)+vec2(t*.011,t*.004));c*=mix(1.03,.74,smoothstep(.5,.78,cl));
   float m=0.;for(int i=0;i<${MIST_N};i++){vec3 q=mist[i];if(q.z<=0.)continue;vec2 d=(uv-q.xy)*vec2(1.5,1.);float f=fbm(uv*11.+vec2(t*.03,float(i)));m=max(m,q.z*smoothstep(.12,.02,length(d)+(f-.5)*.07));}
   c=mix(c,vec3(.82,.86,.88),m*.8);
   float hg=hoverAmt*smoothstep(.085,0.,length((uv-hover)*vec2(1.5,1.)));c+=hg*vec3(1.,.78,.42)*.32;
   float e=smoothstep(0.,.07,uv.x)*smoothstep(1.,.93,uv.x)*smoothstep(0.,.1,uv.y)*smoothstep(1.,.9,uv.y);
   c=mix(fogCol,c,e*reveal);
   float fogF=smoothstep(40.,95.,vDepth);c=mix(c,fogCol,fogF);
   gl_FragColor=vec4(c,1.);
  }`}));
 scene.add(land);

 // ---------- soft sprite texture ----------
 function glowTex(stops,size=128){const c=document.createElement("canvas");c.width=c.height=size;const x=c.getContext("2d"),g=x.createRadialGradient(size/2,size/2,0,size/2,size/2,size/2);stops.forEach(([o,col])=>g.addColorStop(o,col));x.fillStyle=g;x.fillRect(0,0,size,size);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.NoColorSpace;return t}
 function beamTex(){const c=document.createElement("canvas");c.width=64;c.height=256;const x=c.getContext("2d");const g=x.createLinearGradient(0,256,0,0);g.addColorStop(0,"rgba(255,230,170,.95)");g.addColorStop(.25,"rgba(255,200,120,.35)");g.addColorStop(1,"rgba(255,200,120,0)");x.fillStyle=g;x.fillRect(0,0,64,256);const m=x.getImageData(0,0,64,256);for(let yy=0;yy<256;yy++)for(let xx=0;xx<64;xx++){const k=(yy*64+xx)*4,f=Math.pow(Math.max(0,1-Math.abs(xx-31.5)/32),2.2);m.data[k+3]*=f}x.putImageData(m,0,0);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.NoColorSpace;return t}
 function cloudTex(){const s=256,c=document.createElement("canvas");c.width=s;c.height=s;const x=c.getContext("2d");for(let i=0;i<26;i++){const r=30+Math.random()*60,px=s/2+(Math.random()-.5)*s*.5,py=s/2+(Math.random()-.5)*s*.25,g=x.createRadialGradient(px,py,0,px,py,r);g.addColorStop(0,"rgba(235,240,245,.22)");g.addColorStop(1,"rgba(235,240,245,0)");x.fillStyle=g;x.fillRect(0,0,s,s)}const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.NoColorSpace;return t}

 // ---------- places, beacons ----------
 const byId={};
 const beam=beamTex(),halo=glowTex([[0,"rgba(255,246,210,1)"],[.25,"rgba(255,205,120,.6)"],[1,"rgba(255,200,120,0)"]]);
 places.forEach((pl,i)=>{
  const x=(pl.x/100-.5)*W,z=(pl.y/100-.5)*H,y=curve(x,z);
  const v=new THREE.Vector3(x,y,z);
  const b=new THREE.Sprite(new THREE.SpriteMaterial({map:beam,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,opacity:.55,fog:false}));b.center.set(.5,0);b.scale.set(.55,2.6,1);b.position.copy(v);scene.add(b);
  const h=new THREE.Sprite(new THREE.SpriteMaterial({map:halo,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,opacity:.75,fog:false}));h.scale.set(1.5,1.5,1);h.position.copy(v).add(new THREE.Vector3(0,.12,0));scene.add(h);
  byId[pl.id]={v,b,h,uv:new THREE.Vector2(pl.x/100,1-pl.y/100),phase:i*.7,hot:0};
 });

 // ---------- fireflies ----------
 const N=320,fp=new Float32Array(N*3),fs=new Float32Array(N);
 for(let i=0;i<N;i++){fp[i*3]=(Math.random()-.5)*W*1.05;fp[i*3+1]=.2+Math.random()*2.2;fp[i*3+2]=(Math.random()-.5)*H*1.05;fs[i]=Math.random()*100}
 const fg=new THREE.BufferGeometry();fg.setAttribute("position",new THREE.BufferAttribute(fp,3));fg.setAttribute("seed",new THREE.BufferAttribute(fs,1));
 const fu={t:{value:0},px:{value:renderer.getPixelRatio()}};
 const flies=new THREE.Points(fg,new THREE.ShaderMaterial({uniforms:fu,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
  vertexShader:`uniform float t,px;attribute float seed;varying float a;void main(){vec3 p=position;p.x+=sin(t*.23+seed)*.6+sin(t*.07+seed*3.)*.9;p.z+=cos(t*.19+seed*1.7)*.6;p.y+=sin(t*.5+seed*2.)*.25;vec4 mv=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mv;a=.35+.65*max(0.,sin(t*1.6+seed*5.));gl_PointSize=px*(40./-mv.z)*(.6+.4*a);}`,
  fragmentShader:`varying float a;void main(){float d=length(gl_PointCoord-.5);float g=smoothstep(.5,0.,d);gl_FragColor=vec4(vec3(1.,.86,.55)*g*a,g*a);}`}));
 scene.add(flies);

 // ---------- clouds ----------
 const ct=cloudTex(),clouds=[];
 for(let i=0;i<22;i++){const edge=i>=12;const s=new THREE.Sprite(new THREE.SpriteMaterial({map:ct,transparent:true,depthWrite:false,opacity:0,fog:false}));const k=edge?14+Math.random()*10:9+Math.random()*12;s.scale.set(k,k*.5,1);
  if(edge){const side=i%3;s.position.set(side===0?-W*.62-Math.random()*4:side===1?W*.62+Math.random()*4:(Math.random()-.5)*W,1.5+Math.random()*2.5,side===2?-H*.62-Math.random()*4:(Math.random()-.5)*H*.9)}
  else s.position.set((Math.random()-.5)*W*1.3,8+Math.random()*16,(Math.random()-.5)*H*1.2);
  s.userData={sp:.05+Math.random()*.1,base:edge?.55+Math.random()*.3:.6+Math.random()*.3,edge,x0:s.position.x};scene.add(s);clouds.push(s)}

 // ---------- camera rig ----------
 const rig={tx:0,tz:.6,d:30,phi:.62,theta:0};let fitD=30,zoomed=false,PHI=.62;const look={x:0,y:0};
 function fit(){const w=container.clientWidth,h=container.clientHeight,a=w/h;camera.aspect=a;camera.updateProjectionMatrix();renderer.setSize(w,h,false);
  const tan=Math.tan(THREE.MathUtils.degToRad(camera.fov/2));PHI=a<1?.22:a<1.3?.45:.62;const dW=(W*.5)/(tan*a),dH=(H*.5*Math.cos(PHI))/tan*1.05;fitD=a<1?(H*.5*Math.cos(PHI))/tan*.98:Math.min(dW,dH)*1.02;if(!busy&&!zoomed){rig.d=fitD;rig.phi=PHI}clampRig()}
 function clampRig(){const s=Math.max(0,1-rig.d/fitD);const mx=W*.5*((camera.aspect<1?.7:.08)+s*.85),mz=H*.5*(.1+s*.8);rig.tx=Math.max(-mx,Math.min(mx,rig.tx));rig.tz=Math.max(-mz+.6,Math.min(mz+.6,rig.tz))}
 function place(){const ph=rig.phi+look.y*.035,th=rig.theta+look.x*.06;const ty=curve(rig.tx,rig.tz);
  camera.position.set(rig.tx+rig.d*Math.sin(ph)*Math.sin(th),ty+rig.d*Math.cos(ph),rig.tz+rig.d*Math.sin(ph)*Math.cos(th));camera.lookAt(rig.tx,ty,rig.tz)}

 let busy=false;
 function tween(to,ms){busy=true;const from={...rig},t0=performance.now();return new Promise(res=>{function step(now){const k=Math.min(1,(now-t0)/ms),e=ease(k);for(const key in to)rig[key]=lerp(from[key],to[key],e);if(k<1)requestAnimationFrame(step);else{busy=false;res()}}requestAnimationFrame(step)})}

 // ---------- input: drag pan, wheel / pinch zoom, gentle parallax ----------
 let drag=null,pinch=null;const pts=new Map();
 container.addEventListener("pointerdown",e=>{if(e.target.closest(".w-pin"))return;pts.set(e.pointerId,{x:e.clientX,y:e.clientY});container.setPointerCapture(e.pointerId);
  if(pts.size===1)drag={x:e.clientX,y:e.clientY,tx:rig.tx,tz:rig.tz,moved:false};
  if(pts.size===2){const [a,b]=[...pts.values()];pinch={d0:Math.hypot(a.x-b.x,a.y-b.y),r0:rig.d};drag=null}});
 container.addEventListener("pointermove",e=>{const r=container.getBoundingClientRect();look.x=(e.clientX-r.left)/r.width*2-1;look.y=(e.clientY-r.top)/r.height*2-1;
  if(!pts.has(e.pointerId))return;pts.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(pinch&&pts.size===2){const [a,b]=[...pts.values()];const d=Math.hypot(a.x-b.x,a.y-b.y);rig.d=Math.max(fitD*.28,Math.min(fitD*1.05,pinch.r0*pinch.d0/d));zoomed=rig.d<fitD*.97;clampRig();api.onzoom?.(zoomed);return}
  if(!drag||busy)return;const dx=e.clientX-drag.x,dy=e.clientY-drag.y;if(Math.hypot(dx,dy)>4){drag.moved=true;container.classList.add("dragging")}
  const k=rig.d/container.clientHeight*.9;rig.tx=drag.tx-dx*k;rig.tz=drag.tz-dy*k/Math.cos(rig.phi);clampRig()});
 const up=e=>{pts.delete(e.pointerId);if(pts.size<2)pinch=null;if(!pts.size){drag=null;container.classList.remove("dragging")}};
 container.addEventListener("pointerup",up);container.addEventListener("pointercancel",up);container.addEventListener("pointerleave",()=>{look.x*=.5;look.y*=.5});
 container.addEventListener("wheel",e=>{e.preventDefault();if(busy)return;rig.d=Math.max(fitD*.28,Math.min(fitD*1.05,rig.d*Math.exp(e.deltaY*.0012)));zoomed=rig.d<fitD*.97;clampRig();api.onzoom?.(zoomed)},{passive:false});

 // ---------- loop ----------
 let running=true,last=performance.now(),hoverId=null;const tmp=new THREE.Vector3();
 const clock={t:0};
 function frame(now){if(!running)return;const dt=Math.min(.05,(now-last)/1000);last=now;clock.t+=dt;
  uni.t.value=clock.t;fu.t.value=clock.t;
  if(uni.reveal.value<1)uni.reveal.value=Math.min(1,uni.reveal.value+dt*.8);
  for(const id in byId){const o=byId[id];o.hot+=((id===hoverId?1:0)-o.hot)*Math.min(1,dt*6);const pulse=.5+.5*Math.sin(clock.t*1.6+o.phase);o.b.material.opacity=(.32+.25*pulse+o.hot*.5)*(o.mist?.55:1);o.b.scale.y=2.2+pulse*.5+o.hot*1.4;o.h.material.opacity=.55+.25*pulse+o.hot*.4}
  uni.hoverAmt.value+=((hoverId?1:0)-uni.hoverAmt.value)*Math.min(1,dt*6);
  const camH=camera.position.y,hiK=Math.max(0,Math.min(1,(rig.d/fitD-1.25)/1.2));for(const c of clouds){const u=c.userData;if(u.edge){c.position.x=u.x0+Math.sin(clock.t*.03+u.sp*40)*1.5;c.material.opacity=u.base}else{c.position.x+=u.sp*dt;if(c.position.x>W*.8)c.position.x=-W*.8;const near=Math.abs(camH-c.position.y);c.material.opacity=u.base*hiK*Math.min(1,Math.max(0,(near-1.5)/5))}}
  place();renderer.render(scene,camera);api.onframe?.();requestAnimationFrame(frame)}
 addEventListener("resize",fit);fit();place();requestAnimationFrame(frame);

 const api={
  project(id,lift=.25){const o=byId[id];if(!o)return null;tmp.copy(o.v);tmp.y+=lift;tmp.project(camera);return{x:(tmp.x*.5+.5)*container.clientWidth,y:(-tmp.y*.5+.5)*container.clientHeight,on:tmp.z<1&&tmp.z>-1}},
  projectPct(x,y,lift=.1){const wx=(x/100-.5)*W,wz=(y/100-.5)*H;tmp.set(wx,curve(wx,wz)+lift,wz).project(camera);return{x:(tmp.x*.5+.5)*container.clientWidth,y:(-tmp.y*.5+.5)*container.clientHeight}},
  hover(id){hoverId=id;if(id&&byId[id])uni.hover.value.copy(byId[id].uv)},
  setMist(list){uni.mist.value.forEach(v=>v.set(0,0,0));list.slice(0,MIST_N).forEach((m,i)=>{const o=byId[m.id];if(o){uni.mist.value[i].set(o.uv.x,o.uv.y,m.amount);o.mist=m.amount>0}})},
  overview(ms=1200){zoomed=false;return tween({tx:0,tz:.6,d:fitD,phi:PHI,theta:0},ms)},
  closer(ms=1100,id){zoomed=true;const o=id&&byId[id];return tween({tx:o?o.v.x:rig.tx,tz:o?o.v.z:rig.tz,d:fitD*.5,phi:Math.min(.6,PHI+.05),theta:0},ms)},
  flyTo(id,ms=1500){const o=byId[id];if(!o)return Promise.resolve();return tween({tx:o.v.x,tz:o.v.z,d:fitD*.14,phi:.28,theta:rig.theta+.15},ms)},
  fromPlace(id,ms=1700){const o=byId[id];if(o){Object.assign(rig,{tx:o.v.x,tz:o.v.z,d:fitD*.16,phi:.3,theta:.12})}return zoomed?tween({tx:o?o.v.x:0,tz:o?o.v.z:.6,d:fitD*.5,phi:Math.min(.6,PHI+.05),theta:0},ms):this.overview(ms)},
  intro(ms=3200){Object.assign(rig,{tx:0,tz:-1,d:fitD*3.4,phi:.04,theta:-.5});uni.reveal.value=0;return tween({tx:0,tz:.6,d:fitD,phi:PHI,theta:0},ms)},
  get zoomed(){return zoomed},
  pause(v){if(v){running=false}else if(!running){running=true;last=performance.now();fit();requestAnimationFrame(frame)}},
  wasDrag(){return !!(drag&&drag.moved)},
  onframe:null,onzoom:null
 };
 return api;
}
