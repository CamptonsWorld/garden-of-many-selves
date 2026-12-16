// Star Observatory · a turnable 3D night sky behind the page (Three.js)
import * as THREE from "../vendor/three.module.min.js";

const reduce=matchMedia("(prefers-reduced-motion: reduce)").matches;
const canvas=document.createElement("canvas");canvas.id="g-sky";canvas.setAttribute("aria-hidden","true");document.body.prepend(canvas);
let renderer;try{renderer=new THREE.WebGLRenderer({canvas,antialias:true,alpha:true})}catch(e){canvas.remove();throw e}
renderer.setPixelRatio(Math.min(2,devicePixelRatio||1));renderer.setClearColor(0x000000,0);renderer.outputColorSpace=THREE.LinearSRGBColorSpace;
const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(62,1,.1,500);
const sky=new THREE.Group();scene.add(sky);

function sphere(n,spread,band){const p=new Float32Array(n*3),s=new Float32Array(n),c=new Float32Array(n*3);
 for(let i=0;i<n;i++){let x,y,z;if(band){const a=Math.random()*Math.PI*2,off=(Math.random()+Math.random()+Math.random()-1.5)*spread;x=Math.cos(a);y=off;z=Math.sin(a);const l=Math.hypot(x,y,z);x/=l;y/=l;z/=l}else{const u=Math.random()*2-1,a=Math.random()*Math.PI*2,r=Math.sqrt(1-u*u);x=r*Math.cos(a);y=u;z=r*Math.sin(a)}
  p.set([x*100,y*100,z*100],i*3);s[i]=band?.5+Math.random()*1.2:Math.pow(Math.random(),3)*4+.6;const t=Math.random();c.set(t<.2?[.75,.82,1]:t<.4?[1,.86,.65]:[1,.97,.9],i*3)}
 const g=new THREE.BufferGeometry();g.setAttribute("position",new THREE.BufferAttribute(p,3));g.setAttribute("size",new THREE.BufferAttribute(s,1));g.setAttribute("color",new THREE.BufferAttribute(c,3));return g}
const uni={t:{value:0},px:{value:renderer.getPixelRatio()}};
const starMat=a=>new THREE.ShaderMaterial({uniforms:uni,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
 vertexShader:`uniform float t,px;attribute float size;attribute vec3 color;varying vec3 vc;varying float tw;void main(){vc=color;tw=.65+.35*sin(t*(1.2+fract(position.x*.37)*2.)+position.y);vec4 mv=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*mv;gl_PointSize=size*px*${a.toFixed(2)};}`,
 fragmentShader:`varying vec3 vc;varying float tw;void main(){float d=length(gl_PointCoord-.5);float g=smoothstep(.5,.0,d);g=g*g;gl_FragColor=vec4(vc*g*tw,g*tw);}`});
sky.add(new THREE.Points(sphere(2600,0,false),starMat(3.4)));
const band=new THREE.Points(sphere(5200,.11,true),starMat(2.2));band.rotation.set(.9,.2,.5);sky.add(band);

// ecliptic ring with the twelve signs
const ecl=new THREE.Group();ecl.rotation.x=THREE.MathUtils.degToRad(23.4);sky.add(ecl);
const ring=new THREE.BufferGeometry().setFromPoints(Array.from({length:241},(_,i)=>{const a=i/240*Math.PI*2;return new THREE.Vector3(Math.cos(a)*80,0,Math.sin(a)*80)}));
ecl.add(new THREE.Line(ring,new THREE.LineBasicMaterial({color:0xe9c983,transparent:true,opacity:.35})));
const signs=["♈","♉","♊","♋","♌","♍","♎","♏","♐","♑","♒","♓"];
signs.forEach((s,i)=>{const c=document.createElement("canvas");c.width=c.height=128;const x=c.getContext("2d");const g=x.createRadialGradient(64,64,0,64,64,64);g.addColorStop(0,"rgba(244,184,96,.35)");g.addColorStop(1,"rgba(244,184,96,0)");x.fillStyle=g;x.fillRect(0,0,128,128);x.fillStyle="#fbe7b4";x.font="64px 'Segoe UI Symbol','Noto Sans Symbols 2','Apple Symbols',serif";x.textAlign="center";x.textBaseline="middle";x.fillText(s+"︎",64,68);
 const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.NoColorSpace;const sp=new THREE.Sprite(new THREE.SpriteMaterial({map:t,transparent:true,depthWrite:false,opacity:.9}));const a=i/12*Math.PI*2;sp.position.set(Math.cos(a)*80,0,Math.sin(a)*80);sp.scale.set(9,9,1);ecl.add(sp)});

// shooting stars
const streaks=[];function streak(){const g=new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(),new THREE.Vector3(-6,-2,0)]);const l=new THREE.Line(g,new THREE.LineBasicMaterial({color:0xfff6dd,transparent:true,opacity:0}));const a=Math.random()*Math.PI*2;l.position.set(Math.cos(a)*90,20+Math.random()*40,Math.sin(a)*90);l.lookAt(0,0,0);l.userData={life:0,v:new THREE.Vector3(-1.2,-.4,0).applyQuaternion(l.quaternion)};scene.add(l);streaks.push(l)}

// drag to turn the heavens
let yaw=0,pitch=.25,vy=reduce?0:.012,drag=null;
canvas.style.pointerEvents="none"; // content stays clickable; drag works on empty hero space
const hero=document.querySelector(".observatory-hero")||document.body;
hero.addEventListener("pointerdown",e=>{if(e.target.closest("a,button,input,select,textarea,label"))return;drag={x:e.clientX,y:e.clientY,yaw,pitch};hero.setPointerCapture(e.pointerId);hero.style.cursor="grabbing"});
hero.addEventListener("pointermove",e=>{if(!drag)return;yaw=drag.yaw-(e.clientX-drag.x)*.004;pitch=Math.max(-1.2,Math.min(1.2,drag.pitch+(e.clientY-drag.y)*.003))});
hero.addEventListener("pointerup",()=>{drag=null;hero.style.cursor=""});hero.style.cursor="grab";

function size(){const w=innerWidth,h=innerHeight;renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix()}
addEventListener("resize",size);size();
let last=performance.now(),run=true;document.addEventListener("visibilitychange",()=>{run=!document.hidden;if(run){last=performance.now();requestAnimationFrame(f)}});
function f(now){if(!run)return;const dt=Math.min(.05,(now-last)/1000);last=now;uni.t.value+=dt;
 if(!drag)yaw+=vy*dt;sky.rotation.set(pitch,yaw,0,"YXZ");
 if(!reduce&&Math.random()<dt*.18)streak();
 for(let i=streaks.length-1;i>=0;i--){const s=streaks[i];s.userData.life+=dt;s.position.addScaledVector(s.userData.v,dt*60);s.material.opacity=Math.sin(Math.min(1,s.userData.life/1.1)*Math.PI)*.9;if(s.userData.life>1.1){scene.remove(s);streaks.splice(i,1)}}
 // fade the sky as the visitor scrolls into the chart tools
 canvas.style.opacity=String(Math.max(.25,1-scrollY/(innerHeight*1.4)));
 renderer.render(scene,camera);requestAnimationFrame(f)}
requestAnimationFrame(f);canvas.classList.add("on");
