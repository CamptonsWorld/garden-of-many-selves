// The entrance looks upstream along -Z. The water line, rather than the paving, is y = 0.
import * as T from '../../vendor/three/three.module.js';
import { V, TAU, rng, ease, fbm, boulder, flagstone, sheet, tinted, time, taperTube, glowTexture, canvasTexture, leafMaterial } from './kit.js';
import { hearts, steps, waterRadius } from './cave-path.js';

const floorAt=(x,z)=>{
  const r=waterRadius(x,z);
  const rise=ease((r-.81)/.235);
  return -.48+.62*rise+.14*(fbm(x*1.9,z*1.9,426)-.5)+.08*Math.min(1,r);
};

// Two drifting fields of light cross on the vault, on the submerged stones and along wet edges.
function wetStone(w) {
  const mat=w.mats.stone.clone();
  mat.side=T.DoubleSide;
  mat.bumpMap=mat.map;mat.bumpScale=.042;
  mat.onBeforeCompile=shader=>{
    shader.uniforms.caveTime=time;
    shader.vertexShader='varying vec3 cavePoint;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n cavePoint = (modelMatrix * vec4(position,1.)).xyz;');
    shader.fragmentShader='varying vec3 cavePoint; uniform float caveTime;\n'+shader.fragmentShader.replace('#include <emissivemap_fragment>',`
      #include <emissivemap_fragment>
      {
      vec2 p=cavePoint.xz+vec2(.51,.13)*cavePoint.y;
      float water=1.-smoothstep(1.6,5.,length(cavePoint.xz));
      float wet=water*max(1.-smoothstep(.06,.34,cavePoint.y),smoothstep(2.1,3.8,cavePoint.y));
      float t=caveTime*.43;
      vec2 u=p*4.1+.56*sin(p.yx*5.8+t)+.22*sin(p.xy*14.-t);
      float a=sin(u.x*1.32+t)+sin(u.y*1.56-.76*t)+.48*sin(u.x+u.y*2.+t);
      float b=cos(u.y*1.2+.52*t)+cos(u.x-.55*t)+.68*sin(1.5*u.y-u.x);
      float caustic=.34*exp(-abs(a)*6.)+.24*exp(-abs(b)*8.);
      vec3 shimmer=mix(vec3(.057,.74,.67),vec3(1.,.62,.23),.52+.44*sin(.8*p.x-.56*p.y+.26*t));
      totalEmissiveRadiance+=wet*(vec3(.006,.041,.033)+shimmer*caustic);
      }
    `);
  };
  return mat;
}

export function makeStone(w) {
  const r=rng(843), rocks=[], slabs=[], small=[], mineral=wetStone(w);
  const batch=(geos,name)=>{
    const mesh=w.add(w.join(geos),mineral,{cast:false});
    mesh.name=name; return mesh;
  };
  const rock=(x,y,z,rx,ry,rz,moss=.69,grain=5)=>{
    const g=boulder(Math.round(r()*30000),moss,w.phone?Math.max(2,grain-3):Math.max(3,grain-1));
    g.scale(rx,ry,rz).rotateY(r.in(-.21,.21)).translate(x,y,z);
    const uv=g.attributes.uv;
    for(let j=0;j<uv.count;j++)uv.setXY(j,uv.getX(j)*Math.max(1,rx),uv.getY(j)*Math.max(1,ry,rz));
    rocks.push(g);
  };
  const terrace=(x,z,rx,rz,top=.234,depth=1)=>{
    const g=flagstone(Math.round(r()*30000),rx,rz);
    g.scale(1,depth,1).translate(x,top-.03*depth,z);
    slabs.push(g);
  };
  // Overlapping strata form a closed vault. The entrance flares a little to fit a tall screen.
  const vault=sheet(w.phone?104:156,w.phone?39:59,(u,v,p)=>{
    const a=u*TAU, x=Math.sin(a), z=Math.cos(a);
    const bend=Math.max(0,(v-.52)/.48)*Math.PI/2;
    const d= Math.cos(bend);
    const scallop=(.38*Math.cos(9*a+2*v)+.25*Math.sin(17*a-v*4)+.4*fbm(x*6,v*9,z*6))*d;
    const width=5.73+scallop, depth=(z>0?8.75:6.43)+scallop;
    const y=v<.52 ? -.76+v*6.23 : 2.48+Math.sin(bend)*1.68;
    p.set(x*d*width,y,z*d*depth);
    const crag=fbm(p.x*1.35,p.y*1.83,p.z*1.35)-.5;
    p.y+=crag*.66+Math.sin(p.x*1.58-p.z*.72)*.14;
    p.x+=.36*crag;p.z+=.29*crag;
  },(u,v)=>[u*23,v*7]);
  tinted(vault,(p,n,c)=>{
    const strata=fbm(p.x*1.3,p.z*.72,p.y*3-.67*p.x);
    c.set('#756770').lerp(new T.Color('#cda980'),ease((strata-.27)*2.1));
    c.lerp(new T.Color('#76823b'),ease((fbm(p.x,1.9*p.y,p.z)-.52)*5)*.89);
    c.multiplyScalar(.74+.34*strata);
  });
  const bed=sheet(w.phone?78:120,w.phone?82:124,(u,v,p)=>{
    const x=(u-.5)*14,z=(v-.46)*18;
    p.set(x,floorAt(x,z),z);
  },(u,v)=>[u*11,v*15]);
  tinted(bed,(p,n,c)=>{
    c.set(p.y<0?'#8db39b':'#9f824d');
    c.multiplyScalar(.66+fbm(p.x*3,p.z*3,48)*.55);
  });
  // A few leaning ribs are deliberately left high so the walking path is clear below.
  for (let k=0;k<41;k++){
    const a=k/41*TAU,x=Math.sin(a),z=Math.cos(a);
    const xx=5.66*x, zz=(z>0?8.6:6.45)*z;
    rock(xx,.46,zz,r.in(.73,1.11),r.in(.57,1.63),r.in(.84,1.24),.84);
    if(k%2===0)rock(xx*.966,2.42,zz*.98,r.in(.65,1.13),r.in(1.24,2.16),1.12,.54,7);
    rock(xx*.85,3.85,zz*.85,1.65,r.in(.64,1.31),1.66,.52,7);
  }
  for(const side of [-1,1]){
    for(let j=0;j<4;j++){
      const z=.7+j*1.71;
      rock(side*(4.2-j*.24),3.68,z,1.62,.93,1.32,.54,7);
    }
    rock(side*2.81,1.66,5.98,1.14,2.14,1.21,.89,9);
    rock(side*2.31,2.96,5.67,1.33,.92,1.09,.67,8);
    rock(side*2.94,.39,3.93,.65,.65,.71,.92);
  }
  // Wet stones under the surface. Darker holes between the pebbles give the water its depth.
  for(let i=0;i<(w.phone?330:640);i++) {
    const a=r()*TAU,k=Math.sqrt(r()),x=2.95*k*Math.cos(a),z=2.69*k*Math.sin(a)-.39;
    const radius=r.in(.052,.175),tone=r.pick(['#b29b72','#839887','#78a39e','#d5b786','#918686']);
    const g=new T.IcosahedronGeometry(radius,0);
    g.scale(1.15,.55,1).rotateY(a).translate(x,floorAt(x,z)+.016,z);
    small.push(tinted(g,(a,n,c)=>c.set(tone)));
  }
  // Low flags around the bank and a winding approach.
  for(let i=0;i<28;i++){
    const a=TAU*i/28,x=Math.sin(a)*3.53,z=Math.cos(a)*3.24-.39;
    if(x>2.18 && z<.05 && z>-2.5)continue;
    if(hearts.some(h=>Math.hypot(x-h.x,z-h.z)<.63))continue;
    terrace(x,z,r.in(.53,.71),r.in(.52,.7),r.in(.243,.266),1.74);
  }
  for(let i=0;i<7;i++){
    const z=3.23+i*.73;
    terrace(.21*Math.sin(i*2.3),z,.86,.53,.245+i*.004,1.8);
    for(const a of [-1,1])terrace(a*1.32,z+r.in(-.18,.18),.68,.5,.238,1.6);
  }
  steps.forEach(([x,z],i)=>{
    rock(x,-.26,z,.57,.47,.52,.59,4);
    terrace(x,z,.56,.52,.146+Math.cos(i*2)*.022,3.75);
  });
  // Crystal plinths, with low moss pockets clear of the heart silhouettes.
  for(const h of hearts){
    const {x,base:y,z}=h;
    rock(x,-.055,z,.99,.47,.8,.97,7);
    terrace(x,z,1.03,.8,y,4);
    for(const sign of [-1,1]){
      rock(x+sign*.76,y-.17,z-.12,.38,.26,.45,.98);
      w.ferns([[x+sign*.76,z-.2,.43,y+.018]],'#798d31');
      w.beds([[x+sign*.62,z+.15,'violet',{ground:()=>y-.015,count:12,spread:.21,high:[.082,.2],size:.14}]]);
    }
    // Soft contact shadow under the tip.
    const shade=new T.MeshBasicMaterial({map:glowTexture,color:'#390c23',transparent:true,opacity:.74,depthWrite:false});
    w.add(new T.PlaneGeometry(1.04,.59).rotateX(-Math.PI/2),shade,{at:[x,y+.02,z],order:2});
  }
  terrace(-2.92,1.78,.56,.62,.405,3.15);
  rock(3.86,1.18,-1.17,1.21,1.99,1.36,.87,9);
  rock(3.77,2.91,-1.16,.89,.5,1.42,.94,8);
  rock(3.32,.16,-.21,.64,.62,.54,.96);
  for(const s of [-1,1]){
    for(let j=0;j<7;j++){
      const z=3.75+j*.5, x=s*(2.22-.115*j);
      rock(x,.28,z,.37,.45,.46,.95,4);
      w.ferns([[x,z,.43,.52]]);
      w.beds([[x-.23*s,z,'lilac',{ground:()=>.43,count:10,spread:.22,size:.125}]]);
    }
  }
  for(let i=0;i<31;i++){
    const a=TAU*i/31,x=4.68*Math.sin(a),z=5.56*Math.cos(a);
    if(z>4.17)continue;
    w.ferns([[x,z,r.in(.49,.82),.21]]);
    w.beds([[x,z,r.pick(['lilac','violet','white']),{ground:()=>.25,spread:.31,count:13,high:[.11,.38],size:.15}]]);
  }
  // Roots run along the arch, then trail down like curtains at either shoulder.
  const roots=[];
  for(let i=0;i<29;i++){
    const z=r.in(-5.25,4.7),x=r.pick([-1,1])*r.in(2.7,4.74);
    const low=r.in(1.9,2.97);
    const a=[[x*1.25,4.4,z-.88],[x,3.64,z-.55],[x*.96,3.12,z],[x*.93,low,z+.06]];
    roots.push(taperTube(a.map(p=>V(...p)),[.13,.086,.041,.003],{bump:.18,seed:i+1,seg:14,round:6}));
    w.climb(119+i,a,[-Math.sign(x)*.53,0,1],{color:i%2?'#98a946':'#687d2e',size:r.in(.168,.235),every:.062,spread:.085,hang:.7});
  }
  // Heart-shaped ivy under the lip of the vault. The tip faces down, and the
  // branching golden veins point back to each leaf's attachment on the vine.
  const leaf=canvasTexture(192,224,g=>{
    const fill=g.createLinearGradient(14,42,167,197);
    fill.addColorStop(0,'#ccba59');fill.addColorStop(.49,'#789439');fill.addColorStop(.53,'#647d2d');fill.addColorStop(1,'#385637');
    g.fillStyle=fill;g.beginPath();g.moveTo(96,43);
    g.bezierCurveTo(36,-34,-51,53,58,157);g.quadraticCurveTo(89,186,97,220);
    g.bezierCurveTo(112,143,217,89,176,30);g.quadraticCurveTo(140,-13,96,43);g.fill();
    g.strokeStyle='rgba(251,218,114,.72)';g.lineWidth=2;g.beginPath();g.moveTo(96,42);g.quadraticCurveTo(89,115,97,210);
    for(const side of [-1,1])for(let i=0;i<4;i++){
      g.moveTo(94,47+i*32);g.quadraticCurveTo(94+side*(46-i*5),27+i*38,94+side*(66-i*9),54+i*28);
    }
    g.stroke();
  });
  const ivy=w.deck(leafMaterial(leaf,{glow:.76,sway:.007,all:true,cut:.4}));
  const hanging=[[-1.23,4.24,2.08],[-.96,4.05,2.38],[-.71,4.6,2.84],[1.29,4.32,2.26],[1.01,4.25,2.61],
    [-2.63,.7,2.17],[-2.18,-.05,2.76],[1.92,-1.48,2.68],[-1.21,-4.64,1.92],[-.85,-4.55,2.36],[1.59,-4.3,2.21]];
  for(const [x,z,low] of hanging){
    const pts=Array.from({length:9},(_,i)=>V(x+.071*Math.cos(i*1.02+x),4.54-(4.54-low)*i/8,z+.11*Math.sin(i*.76+x)));
    roots.push(taperTube(pts,t=>.026-.022*t,{seg:25,round:5}));
    const stem=new T.CatmullRomCurve3(pts);
    for(let i=0;i<15;i++){
      const at=stem.getPoint(.135+.865*i/14),sign=i%2?-1:1;
      const h=r.in(.215,.356)*(1-.26*i/14),angle=sign*r.in(.23,.94);
      const up=V(-Math.sin(angle)*h,Math.cos(angle)*h,-.025);
      const side=V(Math.cos(angle)*h*.79,Math.sin(angle)*h*.79,r.in(-.083,.083));
      ivy.add(at.addScaledVector(up,-.81),up,side,V(0,.3,1).normalize(),new T.Color().setScalar(r.in(.89,1.5)));
    }
  }
  w.add(w.join(roots),w.mats.bark);
  for(const side of [-1,1]){
    for(let i=0;i<5;i++){
      const x=side*(1.68-.105*i),z=4.12+i*.48;
      rock(x,.225,z,.36,.38,.48,.8,4);
      w.ferns([[x,z,.48,.43]]);
      w.beds([[x-.17*side,z+.08,'violet',{ground:()=>.405,count:9,spread:.14,high:[.095,.23],size:.125}]]);
    }
  }
  batch([vault,bed,...rocks,...small],'Vault, rocks and streambed');
  return batch(slabs,'Footstones');
}

export function makeWater(w) {
  const outline=new T.Shape();
  outline.absellipse(0,.39,3.15,2.86,0,TAU,false,0);
  const pool=w.water(outline,{y:0,bed:floorAt,mirror:.78,deep:'#0b939b',shallow:'#84ffe2',tint:'#ecebff',
    res:.44,murk:.54,chop:.59,flow:[.009,-.018],plain:w.phone?'#438f86':undefined});
  pool.uniforms.uGlow.value.setRGB(.006,.086,.079);
  const r=rng(6182);
  const curtain=[[3.43,3.435,-1.18],[2.88,3.445,-1.18],[2.66,3.06,-1.18],[2.49,1.65,-1.18],[2.36,0,-1.18]];
  w.fall(curtain,[.27,0,1],1.66,{speed:.72,strength:.69});
  // Split the edge into thin filaments that catch the skylight.
  for(let i=0;i<(w.phone?8:14);i++){
    const offset=r.in(-.78,.78);
    const trace=curtain.map(([x,y,z],j)=>[x+offset*.27-.11-r.in(.015,.09)*j,y+.018,z+offset+r.in(-.017,.017)*j]);
    w.fall(trace,[.25,0,1],r.in(.016,.077),{speed:r.in(.71,1.3),strength:r.in(.55,1.02)});
  }
  for(let j=0;j<6;j++)w.foam([2.06+j*.057,.06,-1.94+j*.29],.61);
  const count=w.phone?110:205;
  const seed=Array.from({length:count},()=>[r(),r.in(-.83,.83),r.in(.12,.62),r.in(-.57,.23)]);
  const spray=new T.BufferGeometry();
  const pos=new T.BufferAttribute(new Float32Array(count*3),3);
  spray.setAttribute('position',pos);
  const drops=new T.Points(spray,new T.PointsMaterial({color:'#d3feff',size:.047,map:glowTexture,transparent:true,depthWrite:false,opacity:.9,blending:T.AdditiveBlending}));
  drops.frustumCulled=false;drops.renderOrder=3;w.root.add(drops);
  let next=0;
  return {pool,update(t,near){
    if(t>next){pool.ripple(2.18,r.in(-1.91,-.5),.38);next=t+1.33;}
    for(let i=0;i<count;i++){
      const [offset,side,high,swirl]=seed[i],k=(t*(1.32-high*.41)+offset)%1;
      pos.setXYZ(i,2.24+side*.28+swirl*k,.015+4*k*(1-k)*high*(near===2?1:.71),-1.19+side*(.95+.28*k));
    }
    pos.needsUpdate=true;
  }};
}
