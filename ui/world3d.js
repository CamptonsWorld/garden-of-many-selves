// Garden of Many Selves · 3D living map (Three.js)
// The painted map sits in a wider twilight wood: the painting is lifted into gentle relief and lit
// by a low sun, the forest runs on past its edges into a hazy distance, mist hugs the island and
// drifts in two layers above it, fireflies wander, lantern beacons mark the places, and the camera
// flies down into them.
import * as THREE from "../vendor/three.module.min.js";

const W=30,H=20; // the painted map (3:2)
const R=118;     // how far the wider wood runs
const DARK=new THREE.Color(0x07120e);   // before the world is revealed
const HAZE=new THREE.Color(0x2a2d3c);   // twilight haze in the distance
const ease=t=>t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2;
const lerp=(a,b,t)=>a+(b-a)*t;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const curve=(x,z)=>-.010*(x*x)-.016*(z*z);
const S=(e,k=7)=>k*(1-Math.exp(-e/k));

// small CPU value noise for the wider wood's canopy and hills
function h2(x,y){const s=Math.sin(x*127.1+y*311.7)*43758.5453;return s-Math.floor(s)}
function vn(x,y){const ix=Math.floor(x),iy=Math.floor(y),fx=x-ix,fy=y-iy,ux=fx*fx*(3-2*fx),uy=fy*fy*(3-2*fy);
 return lerp(lerp(h2(ix,iy),h2(ix+1,iy),ux),lerp(h2(ix,iy+1),h2(ix+1,iy+1),ux),uy)}
function fbm(x,y,o=4){let v=0,a=.5;for(let i=0;i<o;i++){v+=a*vn(x,y);x*=2.03;y*=2.03;a*=.5}return v}

const NOISE=`
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vnoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float v=0.,a=.5;for(int i=0;i<5;i++){v+=a*vnoise(p);p*=2.03;a*=.5;}return v;}
float fbm3(vec2 p){float v=0.,a=.5;for(int i=0;i<3;i++){v+=a*vnoise(p);p*=2.03;a*=.5;}return v;}
`;

// grid coordinates: fine across the painting, widening steps out into the wood
function axis(half,seg,reach){const step=half*2/seg,a=[];for(let i=0;i<=seg;i++)a.push(-half+i*step);
 let s=step,x=half;const out=[];while(x<reach){s*=1.17;x+=s;out.push(Math.min(x,reach))}
 return [...out.slice().reverse().map(v=>-v),...a,...out]}

export async function createWorld({canvas,container,places,texture="art/world.webp",referenceTexture=null,referencePlaces=null}){
 const renderer=new THREE.WebGLRenderer({canvas,antialias:true,powerPreference:"high-performance"});
 renderer.setPixelRatio(Math.min(1.75,devicePixelRatio||1));
 renderer.outputColorSpace=THREE.LinearSRGBColorSpace;
 renderer.setClearColor(HAZE,1);
 const scene=new THREE.Scene();
 const camera=new THREE.PerspectiveCamera(38,1,.1,600);

 // decode the painting off the main thread where the browser allows it, so the page never freezes on it
 async function decodePainting(url){
  let tex,src=null;
  try{const response=await fetch(url);if(!response.ok)throw new Error("map image unavailable");
   src=await createImageBitmap(await response.blob());const up=await createImageBitmap(src,{imageOrientation:"flipY"});
   tex=new THREE.Texture(up);tex.flipY=false;tex.needsUpdate=true}
  catch(e){tex=await new THREE.TextureLoader().loadAsync(url);src=tex.image}
  tex.anisotropy=renderer.capabilities.getMaxAnisotropy();tex.colorSpace=THREE.NoColorSpace;tex.generateMipmaps=true;tex.minFilter=THREE.LinearMipmapLinearFilter;
  return {tex,src};
 }
 const [painting,reference]=await Promise.all([decodePainting(texture),referenceTexture&&referenceTexture!==texture?decodePainting(referenceTexture).catch(()=>null):null]);
 const {tex}=painting;
 const {src,tex:woodTex}=reference||painting;
 const breathe=()=>new Promise(r=>setTimeout(r,0));

 // ---------- relief: read the painting's light and dark into a soft height field ----------
 const RX=240,RZ=160;let lum=null;
 try{const c1=document.createElement("canvas");c1.width=480;c1.height=320;const x1=c1.getContext("2d",{willReadFrequently:true});x1.drawImage(src,0,0,480,320);
  const c2=document.createElement("canvas");c2.width=RX+1;c2.height=RZ+1;const x2=c2.getContext("2d",{willReadFrequently:true});x2.filter="blur(2px)";x2.drawImage(c1,0,0,RX+1,RZ+1);
  const d=x2.getImageData(0,0,RX+1,RZ+1).data;lum=new Float32Array((RX+1)*(RZ+1));for(let i=0;i<lum.length;i++){const r=d[i*4]/255,g=d[i*4+1]/255,b=d[i*4+2]/255;lum[i]=.3*r+.55*g+.15*b-Math.max(0,b-Math.max(r,g))*.8}
 }catch(e){lum=null}
 const spots=(reference?referencePlaces||places:places).map(pl=>[(pl.x/100-.5)*W,(pl.y/100-.5)*H]);
 function relief(x,z){if(!lum)return 0;const u=(x/W+.5)*RX,v=(z/H+.5)*RZ;const i=clamp(Math.round(u),0,RX),j=clamp(Math.round(v),0,RZ);
  let r=(.42-lum[j*(RX+1)+i])*1.05;
  const ex=Math.min(x+W/2,W/2-x)/W,ez=Math.min(z+H/2,H/2-z)/H;r*=clamp(Math.min(ex,ez)*9,0,1); // settle into the edges
  for(const [px,pz] of spots){const d2=(x-px)**2+(z-pz)**2;r*=1-Math.exp(-d2/1.6)}            // clearings where the places sit
  return r}
 function ground(x,z){
  let y=curve(clamp(x,-W/2,W/2),clamp(z,-H/2,H/2));
  const ex=Math.abs(x)-W/2,ez=Math.abs(z)-H/2;
  if(ex>0)y-=.3*S(ex);if(ez>0)y-=.32*S(ez);
  const out=Math.hypot(Math.max(0,ex),Math.max(0,ez));
  if(out>0){y+=(fbm(x*.18,z*.18)-.5)*1.6*clamp(out/5,0,1);                       // canopy swells
   const r=Math.hypot(x,z);y+=Math.pow(clamp((r-38)/60,0,1),1.6)*(7+9*fbm(Math.atan2(z,x)*2.2+5,1.3))} // far ridges
  else y+=relief(x,z);
  return y}

 // ---------- the land: one mesh, painting in the middle, the wood all around ----------
 const xs=axis(W/2,RX,R),zs=axis(H/2,RZ,R*.85),nx=xs.length,nz=zs.length;
 const pos=new Float32Array(nx*nz*3),uvs=new Float32Array(nx*nz*2);
 for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){const k=j*nx+i,x=xs[i],z=zs[j];pos[k*3]=x;pos[k*3+1]=ground(x,z);pos[k*3+2]=z;uvs[k*2]=x/W+.5;uvs[k*2+1]=.5-z/H}
 const idx=new Uint32Array((nx-1)*(nz-1)*6);let q=0;
 for(let j=0;j<nz-1;j++)for(let i=0;i<nx-1;i++){const a=j*nx+i,b=a+1,c=a+nx,d=c+1;idx[q++]=a;idx[q++]=c;idx[q++]=b;idx[q++]=b;idx[q++]=c;idx[q++]=d}
 await breathe();
 const geo=new THREE.BufferGeometry();geo.setAttribute("position",new THREE.BufferAttribute(pos,3));geo.setAttribute("uv",new THREE.BufferAttribute(uvs,2));geo.setIndex(new THREE.BufferAttribute(idx,1));geo.computeVertexNormals();
 // height lookup for beacons and the camera
 function seek(a,v){let lo=0,hi=a.length-1;while(hi-lo>1){const m=(lo+hi)>>1;if(a[m]>v)hi=m;else lo=m}return lo}
 function heightAt(x,z){const i=clamp(seek(xs,x),0,nx-2),j=clamp(seek(zs,z),0,nz-2);const tx=clamp((x-xs[i])/(xs[i+1]-xs[i]),0,1),tz=clamp((z-zs[j])/(zs[j+1]-zs[j]),0,1);
  const y=(ii,jj)=>pos[(jj*nx+ii)*3+1];return lerp(lerp(y(i,j),y(i+1,j),tx),lerp(y(i,j+1),y(i+1,j+1),tx),tz)}

 const MIST_N=12;
 const uni={map:{value:tex},classicWood:{value:woodTex},t:{value:0},mist:{value:Array.from({length:MIST_N},()=>new THREE.Vector3(0,0,0))},hover:{value:new THREE.Vector2(-1,-1)},hoverAmt:{value:0},
  dark:{value:DARK},haze:{value:HAZE},reveal:{value:1},sun:{value:new THREE.Vector3(-.55,.75,-.38).normalize()}};
 const land=new THREE.Mesh(geo,new THREE.ShaderMaterial({uniforms:uni,
  vertexShader:`varying vec2 vUv;varying vec3 vPos,vN;varying float vDepth;void main(){vUv=uv;vPos=position;vN=normal;vec4 mv=modelViewMatrix*vec4(position,1.);vDepth=-mv.z;gl_Position=projectionMatrix*mv;}`,
  fragmentShader:`uniform sampler2D map,classicWood;uniform float t,hoverAmt,reveal;uniform vec3 mist[${MIST_N}];uniform vec2 hover;uniform vec3 dark,haze,sun;varying vec2 vUv;varying vec3 vPos,vN;varying float vDepth;
  ${NOISE}
  vec3 wood(vec2 p,vec3 tc,float beyond){
   float n=fbm3(p*.3);
   vec3 c=mix(vec3(.07,.11,.07),vec3(.25,.29,.14),smoothstep(.2,.8,n));
   c=mix(c,vec3(.44,.31,.52),smoothstep(.62,.82,vnoise(p*1.1+7.))*.55);        // lilac blooms
   c+=vec3(.34,.26,.09)*smoothstep(.72,.92,vnoise(p*2.3+3.))*.6;             // sunlit crowns
   return mix(tc*.9,c,smoothstep(0.,8.,beyond));                                // the painting's colour carried past its edge
  }
  void main(){
   vec2 uv=vUv;
   float beyond=max(max(-uv.x,uv.x-1.)*${W}.,max(-uv.y,uv.y-1.)*${H}.);         // world units beyond the painting
   float e=smoothstep(0.,.06,uv.x)*smoothstep(1.,.94,uv.x)*smoothstep(0.,.09,uv.y)*smoothstep(1.,.91,uv.y);
   // texture reads stay outside the branches
   vec2 um=1.-abs(1.-mod(uv,2.));vec3 tc=texture2D(classicWood,um,4.5).rgb;
   vec3 c0=texture2D(map,uv).rgb;
   float water=smoothstep(.04,.16,c0.b-max(c0.r,c0.g*.94))*smoothstep(.15,.35,c0.b);
   vec2 w=water*vec2(sin(uv.y*140.+t*1.4)+sin(uv.x*90.-t*.9),cos(uv.x*120.+t*1.2))*.0009;
   vec3 p=texture2D(map,uv+w).rgb;
   vec3 c=vec3(0.);
   if(e<.999)c=wood(vPos.xz,tc,max(beyond,0.));
   if(e>0.){
    float n=vnoise(uv*vec2(420.,280.)+vec2(t*.9,t*.4));p+=pow(max(0.,n-.74)/.26,5.)*water*vec3(1.,.96,.85)*1.1;
    float m=0.;for(int i=0;i<${MIST_N};i++){vec3 q=mist[i];if(q.z<=0.)continue;vec2 d=(uv-q.xy)*vec2(1.5,1.);float f=fbm(uv*11.+vec2(t*.03,float(i)));m=max(m,q.z*smoothstep(.12,.02,length(d)+(f-.5)*.07));}
    p=mix(p,vec3(.82,.86,.88),m*.8);
    float hg=hoverAmt*smoothstep(.085,0.,length((uv-hover)*vec2(1.5,1.)));p+=hg*vec3(1.,.78,.42)*.32;
    c=mix(c,p*1.07,e);
   }
   // drifting cloud shadows over everything
   float cl=fbm3(vPos.xz*.07+vec2(t*.03,t*.012));c*=mix(1.04,.88,smoothstep(.5,.78,cl));
   // a low warm sun gives the relief its shape
   float li=max(0.,dot(normalize(vN),sun));float inside=step(beyond,0.);
   c*=mix(1.,.7+.55*li,mix(.95,.6,inside));c+=vec3(.09,.06,.02)*pow(li,6.)*(1.-inside*.6);
   // mist hugging the island's edge
   float ring=smoothstep(-.2,2.,beyond)*smoothstep(12.,2.5,beyond);
   float mf=fbm3(vPos.xz*.22+vec2(t*.025,-t*.012));
   c=mix(c,vec3(.64,.63,.74),ring*smoothstep(.32,.74,mf)*.5*(1.-smoothstep(32.,60.,vDepth)*.65));
   // haze into the distance
   float fogF=smoothstep(30.,130.,vDepth);fogF=sqrt(fogF)*.92;
   c=mix(c,haze,clamp(fogF,0.,1.));
   gl_FragColor=vec4(mix(dark,c,reveal),1.);
  }`}));
 scene.add(land);

 // ---------- two layers of drifting mist above the land (they parallax as you move) ----------
 const mistU={t:uni.t,reveal:uni.reveal,haze:uni.haze};
 function mistLayer(y,scale,speed,alpha,inner,col){[scale,speed,alpha,inner]=[scale,speed,alpha,inner].map(n=>n.toFixed(4));
  const g=new THREE.PlaneGeometry(R*2,R*1.7,1,1);g.rotateX(-Math.PI/2);
  const m=new THREE.Mesh(g,new THREE.ShaderMaterial({uniforms:{...mistU,y:{value:y}},transparent:true,depthWrite:false,
   vertexShader:`varying vec3 vPos;varying float vDepth;void main(){vPos=position;vec4 mv=modelViewMatrix*vec4(position,1.);vDepth=-mv.z;gl_Position=projectionMatrix*mv;}`,
   fragmentShader:`uniform float t,reveal;uniform vec3 haze;varying vec3 vPos;varying float vDepth;${NOISE}
   void main(){vec2 p=vPos.xz;float beyond=max(abs(p.x)-${W/2}.,abs(p.y)-${H/2}.);
    float f=fbm3(p*${scale}+vec2(t*${speed},t*${(speed*.4).toFixed(4)}));
    float a=smoothstep(.45,.85,f)*mix(${inner},1.,smoothstep(-3.,4.,beyond));
    a*=smoothstep(.5,6.,vDepth)*(1.-smoothstep(34.,80.,vDepth)*.7);
    vec3 c=mix(vec3(${col}),haze,smoothstep(30.,140.,vDepth));
    gl_FragColor=vec4(c,a*${alpha}*reveal);}`}));
  m.position.y=y;m.renderOrder=2;scene.add(m);return m}
 mistLayer(.7,.09,.035,.5,0.,".7,.7,.78");
 mistLayer(2.6,.055,.06,.32,.06,".78,.76,.84");

 // ---------- soft sprite textures ----------
 function glowTex(stops,size=128){const c=document.createElement("canvas");c.width=c.height=size;const x=c.getContext("2d"),g=x.createRadialGradient(size/2,size/2,0,size/2,size/2,size/2);stops.forEach(([o,col])=>g.addColorStop(o,col));x.fillStyle=g;x.fillRect(0,0,size,size);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.NoColorSpace;return t}
 function beamTex(){const c=document.createElement("canvas");c.width=64;c.height=256;const x=c.getContext("2d");const g=x.createLinearGradient(0,256,0,0);g.addColorStop(0,"rgba(255,230,170,.95)");g.addColorStop(.25,"rgba(255,200,120,.35)");g.addColorStop(1,"rgba(255,200,120,0)");x.fillStyle=g;x.fillRect(0,0,64,256);const m=x.getImageData(0,0,64,256);for(let yy=0;yy<256;yy++)for(let xx=0;xx<64;xx++){const k=(yy*64+xx)*4,f=Math.pow(Math.max(0,1-Math.abs(xx-31.5)/32),2.2);m.data[k+3]*=f}x.putImageData(m,0,0);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.NoColorSpace;return t}
 function cloudTex(){const s=256,c=document.createElement("canvas");c.width=s;c.height=s;const x=c.getContext("2d");for(let i=0;i<26;i++){const r=30+Math.random()*60,px=s/2+(Math.random()-.5)*s*.5,py=s/2+(Math.random()-.5)*s*.25,g=x.createRadialGradient(px,py,0,px,py,r);g.addColorStop(0,"rgba(235,240,245,.22)");g.addColorStop(1,"rgba(235,240,245,0)");x.fillStyle=g;x.fillRect(0,0,s,s)}const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.NoColorSpace;return t}

 // ---------- places, beacons ----------
 const byId={};
 const beam=beamTex(),halo=glowTex([[0,"rgba(255,246,210,1)"],[.25,"rgba(255,205,120,.6)"],[1,"rgba(255,200,120,0)"]]);
 places.forEach((pl,i)=>{
  const x=(pl.x/100-.5)*W,z=(pl.y/100-.5)*H,y=heightAt(x,z);
  const v=new THREE.Vector3(x,y,z);
  const b=new THREE.Sprite(new THREE.SpriteMaterial({map:beam,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,opacity:.55,fog:false}));b.center.set(.5,0);b.scale.set(.55,2.6,1);b.position.copy(v);b.renderOrder=3;scene.add(b);
  const h=new THREE.Sprite(new THREE.SpriteMaterial({map:halo,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,opacity:.75,fog:false}));h.scale.set(1.5,1.5,1);h.position.copy(v).add(new THREE.Vector3(0,.12,0));h.renderOrder=3;scene.add(h);
  b.visible=h.visible=false;
  byId[pl.id]={v,b,h,uv:new THREE.Vector2(pl.x/100,1-pl.y/100),phase:i*.7,hot:0};
 });

 // ---------- fireflies, over the garden and out into the wood ----------
 const N=420,fp=new Float32Array(N*3),fs=new Float32Array(N);
 for(let i=0;i<N;i++){const wide=i>300;const x=(Math.random()-.5)*W*(wide?2.4:1.05),z=(Math.random()-.5)*H*(wide?2.4:1.05);fp[i*3]=x;fp[i*3+1]=heightAt(x,z)+.2+Math.random()*2.2;fp[i*3+2]=z;fs[i]=Math.random()*100}
 const fg=new THREE.BufferGeometry();fg.setAttribute("position",new THREE.BufferAttribute(fp,3));fg.setAttribute("seed",new THREE.BufferAttribute(fs,1));
 const fu={t:{value:0},px:{value:renderer.getPixelRatio()}};
 const flies=new THREE.Points(fg,new THREE.ShaderMaterial({uniforms:fu,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
  vertexShader:`uniform float t,px;attribute float seed;varying float a;void main(){vec3 p=position;p.x+=sin(t*.23+seed)*.6+sin(t*.07+seed*3.)*.9;p.z+=cos(t*.19+seed*1.7)*.6;p.y+=sin(t*.5+seed*2.)*.25;vec4 mv=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mv;a=(.35+.65*max(0.,sin(t*1.6+seed*5.)))*(1.-smoothstep(40.,110.,-mv.z));gl_PointSize=px*(40./-mv.z)*(.6+.4*a);}`,
  fragmentShader:`varying float a;void main(){float d=length(gl_PointCoord-.5);float g=smoothstep(.5,0.,d);gl_FragColor=vec4(vec3(1.,.86,.55)*g*a,g*a);}`}));
 flies.renderOrder=4;scene.add(flies);

 // ---------- high clouds, only seen on the way in ----------
 const ct=cloudTex(),clouds=[];
 for(let i=0;i<14;i++){const s=new THREE.Sprite(new THREE.SpriteMaterial({map:ct,transparent:true,depthWrite:false,opacity:0,fog:false}));const k=9+Math.random()*12;s.scale.set(k,k*.5,1);
  s.position.set((Math.random()-.5)*W*1.4,8+Math.random()*16,(Math.random()-.5)*H*1.3);
  s.userData={sp:.05+Math.random()*.1,base:.6+Math.random()*.3};s.renderOrder=5;scene.add(s);clouds.push(s)}

 // ---------- camera rig ----------
 const rig={tx:0,tz:.6,d:30,phi:.62,theta:0};let fitD=30,zoomed=false,PHI=.62;const look={x:0,y:0};
 function fit(){const w=container.clientWidth,h=container.clientHeight,a=w/h;camera.aspect=a;camera.updateProjectionMatrix();renderer.setSize(w,h,false);
  const tan=Math.tan(THREE.MathUtils.degToRad(camera.fov/2));PHI=a<1?.22:a<1.3?.45:.62;const dW=(W*.5)/(tan*a),dH=(H*.5*Math.cos(PHI))/tan*1.05;fitD=Math.max(dW,dH)*(w<580?1.01:1.055);if(!busy&&!zoomed){rig.d=fitD;rig.phi=PHI}clampRig()}
 function clampRig(){const s=Math.max(0,1-rig.d/fitD);const mx=W*.5*((camera.aspect<1?.7:.12)+s*.85),mz=H*.5*(.14+s*.8);rig.tx=Math.max(-mx,Math.min(mx,rig.tx));rig.tz=Math.max(-mz+.6,Math.min(mz+.6,rig.tz))}
 function place(){const ph=rig.phi+look.y*.035,th=rig.theta+look.x*.06;const ty=curve(rig.tx,rig.tz);
  camera.position.set(rig.tx+rig.d*Math.sin(ph)*Math.sin(th),ty+rig.d*Math.cos(ph),rig.tz+rig.d*Math.sin(ph)*Math.cos(th));camera.lookAt(rig.tx,ty,rig.tz)}

 let busy=false,move=0;
 function tween(to,ms){const token=++move;busy=true;const from={...rig},t0=performance.now();return new Promise(res=>{function step(now){if(token!==move){res();return}const k=Math.max(0,Math.min(1,(now-t0)/ms)),e=ease(k);for(const key in to)rig[key]=lerp(from[key],to[key],e);if(k<1)requestAnimationFrame(step);else{busy=false;res()}}requestAnimationFrame(step)})}

 // ---------- input: drag pan, wheel / pinch zoom, gentle parallax ----------
 let drag=null,pinch=null;const pts=new Map();
 container.addEventListener("pointerdown",e=>{if(!running||busy||!container.classList.contains("gl"))return;pts.set(e.pointerId,{x:e.clientX,y:e.clientY});if(!e.target.closest(".w-pin")&&container.hasPointerCapture(e.pointerId)===false&&e.isTrusted)container.setPointerCapture(e.pointerId);
  if(pts.size===1)drag={x:e.clientX,y:e.clientY,tx:rig.tx,tz:rig.tz,moved:false};
  if(pts.size===2){const [a,b]=[...pts.values()];pinch={d0:Math.hypot(a.x-b.x,a.y-b.y),r0:rig.d};drag=null}});
 container.addEventListener("pointermove",e=>{if(!running||!container.classList.contains("gl"))return;
  if(e.pointerType==="mouse"&&!pts.size){const r=container.getBoundingClientRect();look.x=(e.clientX-r.left)/r.width*2-1;look.y=(e.clientY-r.top)/r.height*2-1;api.onlook?.(look.x,look.y);}
  if(!pts.has(e.pointerId))return;pts.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(pinch&&pts.size===2){const [a,b]=[...pts.values()];const d=Math.hypot(a.x-b.x,a.y-b.y);rig.d=Math.max(fitD*.28,Math.min(fitD*1.05,pinch.r0*pinch.d0/d));zoomed=rig.d<fitD*.97;clampRig();api.onzoom?.(zoomed);return}
  if(!drag||busy)return;const dx=e.clientX-drag.x,dy=e.clientY-drag.y;if(!drag.moved&&Math.hypot(dx,dy)<6)return;
  if(!drag.moved&&e.isTrusted)container.setPointerCapture(e.pointerId);
  drag.moved=true;container.classList.add("dragging");
  const k=rig.d/container.clientHeight*.9;rig.tx=drag.tx-dx*k;rig.tz=drag.tz-dy*k/Math.cos(rig.phi);clampRig()});
 const up=e=>{pts.delete(e.pointerId);if(pts.size<2)pinch=null;if(!pts.size){drag=null;container.classList.remove("dragging")}};
 container.addEventListener("pointerup",up);container.addEventListener("pointercancel",up);container.addEventListener("lostpointercapture",up);container.addEventListener("pointerleave",()=>{look.x*=.5;look.y*=.5});
 container.addEventListener("wheel",e=>{if(!running||!container.classList.contains("gl"))return;e.preventDefault();if(busy)return;rig.d=Math.max(fitD*.28,Math.min(fitD*1.05,rig.d*Math.exp(e.deltaY*.0012)));zoomed=rig.d<fitD*.97;clampRig();api.onzoom?.(zoomed)},{passive:false});

 // ---------- loop ----------
 let running=true,last=performance.now(),hoverId=null;const tmp=new THREE.Vector3();
 const clock={t:0};
 function frame(now){if(!running)return;const dt=Math.min(.05,(now-last)/1000);last=now;clock.t+=dt;
  uni.t.value=clock.t;fu.t.value=clock.t;
  if(uni.reveal.value<1)uni.reveal.value=Math.min(1,uni.reveal.value+dt*.8);
  for(const id in byId){const o=byId[id];o.hot+=((id===hoverId?1:0)-o.hot)*Math.min(1,dt*6);const pulse=.5+.5*Math.sin(clock.t*1.6+o.phase);o.b.material.opacity=(.32+.25*pulse+o.hot*.5)*(o.mist?.55:1);o.b.scale.y=2.2+pulse*.5+o.hot*1.4;o.h.material.opacity=.55+.25*pulse+o.hot*.4}
  uni.hoverAmt.value+=((hoverId?1:0)-uni.hoverAmt.value)*Math.min(1,dt*6);
  const camH=camera.position.y,hiK=Math.max(0,Math.min(1,(rig.d/fitD-1.25)/1.2));for(const c of clouds){const u=c.userData;c.position.x+=u.sp*dt;if(c.position.x>W*.8)c.position.x=-W*.8;const near=Math.abs(camH-c.position.y);c.material.opacity=u.base*hiK*Math.min(1,Math.max(0,(near-1.5)/5))}
  place();renderer.render(scene,camera);api.onframe?.();requestAnimationFrame(frame)}
 if(window.ResizeObserver)new ResizeObserver(fit).observe(container);else addEventListener("resize",fit);fit();place();

 const api={
  project(id,lift=.25){const o=byId[id];if(!o)return null;tmp.copy(o.v);tmp.y+=lift;tmp.project(camera);return{x:(tmp.x*.5+.5)*container.clientWidth,y:(-tmp.y*.5+.5)*container.clientHeight,on:tmp.z<1&&tmp.z>-1}},
  projectPct(x,y,lift=.1){const wx=(x/100-.5)*W,wz=(y/100-.5)*H;tmp.set(wx,heightAt(wx,wz)+lift,wz).project(camera);return{x:(tmp.x*.5+.5)*container.clientWidth,y:(-tmp.y*.5+.5)*container.clientHeight}},
  hover(id){hoverId=id;if(id&&byId[id])uni.hover.value.copy(byId[id].uv)},
  setMist(list){uni.mist.value.forEach(v=>v.set(0,0,0));list.slice(0,MIST_N).forEach((m,i)=>{const o=byId[m.id];if(o){uni.mist.value[i].set(o.uv.x,o.uv.y,m.amount);o.mist=m.amount>0}})},
  // A full-screen descent changes the canvas aspect. Fit the final rail layout
  // synchronously so an old tween cannot write the wide camera back afterward.
  land(){++move;busy=zoomed=false;uni.reveal.value=1;Object.assign(rig,{tx:0,tz:.6,theta:0});fit();place()},
  overview(ms=1200){zoomed=false;uni.reveal.value=1;return tween({tx:0,tz:.6,d:fitD,phi:PHI,theta:0},ms)},
  closer(ms=1100,id){zoomed=true;const o=id&&byId[id];return tween({tx:o?o.v.x:rig.tx,tz:o?o.v.z:rig.tz,d:fitD*.5,phi:Math.min(.6,PHI+.05),theta:0},ms)},
  flyTo(id,ms=1500){const o=byId[id];if(!o)return Promise.resolve();return tween({tx:o.v.x,tz:o.v.z,d:fitD*.14,phi:.28,theta:rig.theta+.15},ms)},
  fromPlace(id,ms=1700){const o=byId[id];if(o){Object.assign(rig,{tx:o.v.x,tz:o.v.z,d:fitD*.16,phi:.3,theta:.12})}return zoomed?tween({tx:o?o.v.x:0,tz:o?o.v.z:.6,d:fitD*.5,phi:Math.min(.6,PHI+.05),theta:0},ms):this.overview(ms)},
  intro(ms=3200){zoomed=false;Object.assign(rig,{tx:0,tz:-1,d:fitD*3.4,phi:.04,theta:-.5});uni.reveal.value=0;return tween({tx:0,tz:.6,d:fitD,phi:PHI,theta:0},ms)},
  get zoomed(){return zoomed},
  pause(v){if(v){running=false;drag=pinch=null;pts.clear();container.classList.remove("dragging")}else if(!running){running=true;last=performance.now();fit();requestAnimationFrame(frame)}},
  wasDrag(){return !!(drag&&drag.moved)},
  onframe:null,onzoom:null,onlook:null
 };
 // upload and compile before the first frame, without holding the page still while the GPU works
 await breathe();renderer.initTexture(tex);await breathe();
 try{if(renderer.extensions.has("KHR_parallel_shader_compile"))await renderer.compileAsync(scene,camera);else renderer.compile(scene,camera)}catch(e){}
 last=performance.now();if(running)requestAnimationFrame(frame);
 return api;
}
