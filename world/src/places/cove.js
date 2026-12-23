// The creek follows the right bank, broadening into the bay past the shelter.
import * as THREE from '../../vendor/three/three.module.js';
import { V, rng, hewn, turned, ease, fbm, taperTube } from './kit.js';
import { visit } from './visit.js';

const creek = z => 4.8 + 0.62 * Math.sin(z * .63);
const shore = (x,z) => Math.min(z + 4.7 - .85*Math.cos(.52*x),
  Math.abs(x-creek(z)) - 1.05 - .25 * Math.max(0, 2-z));
const blocked = (x,z) => shore(x,z)<.36 || x>creek(z);
function build(w) {
  const {add,mats,std}=w, r=rng(413);
  w.sky({top:'#314979',mid:'#b391ae',low:'#ffb779',clouds:'#ffe4c9',cloudAmount:.46,
    sun:V(4,.96,-11),sunColor:'#ffcc71',stars:.4});
  w.hills([[42,7,'#a38795',12,-1],[32,5,'#756980',9,-1]]);
  w.land({paths:[[[0,14],[.4,8],[.1,4.2],[0,1],[0,-2.8]]],width:1.28,
    soil:'#bd8b65',moss:'#808846',deep:'#556643',pathColor:'#dbb683',
    shape(x,z,y) {
      const bank=shore(x,z), hill=ease((Math.abs(x)-5)/6)*ease((z+6)/5);
      return -.88+ease((bank+1)/1.55)*(.88+hill*(1+y)+.18*ease((Math.abs(x)-2.6)/2)*fbm(x,z));
    }});
  const bay=new THREE.Shape();
  bay.moveTo(-39,-18);bay.lineTo(39,-18);bay.lineTo(39,41);bay.lineTo(-39,41);bay.closePath();
  const sea=w.water(bay,{y:-.21,deep:'#135467',shallow:'#58bda9',mirror:.62,flow:[.006,.042],chop:.55,
    bed:(x,z)=>Math.abs(x)>15||z< -14?-4:w.ground(x,z),res:.42});
  sea.mesh.userData.pass=true;
  w.soft({sky:'#ffdabe',earth:'#966879',strength:1.55,fill:'#b2d4ff',fillStrength:1.12});
  w.sunlight({from:[6,5,-9],color:'#ffcb83',strength:4.3,reach:10,at:[0,0,1]});
  // Staggered headlands leave open water between them.
  const rocks=[];
  for(let i=0;i<18;i++){
    for(const side of [-1,1]) rocks.push([side*(9+i*.82),-9-r()*6,1.5+3*r(),i+2,-1]);
    const z=i*.84-4.1;
    rocks.push([creek(z)+1.2+r(),z,.38+r()*.72,i+24,-.16]);
    if(i%2)rocks.push([creek(z)-1.24-Math.max(0,2-z)*.25,z,.27+r()*.33,i,-.22]);
  }
  w.rocks(rocks,{tone:'#e6c4b2',moss:.42});
  for(const side of [-1,1]){
    for(let i=0;i<10;i++){
      const x=side*(side<0?4.9:8.5)+r()*1.1,z=i*1.7-2.6;
      w.tree(i%2?'oak':'birch',x,z,{scale:r.in(.49,.88),seed:i+4,leaves:w.leaf('spray',r.pick(['#8c973d','#678257','#ba8b37']))});
    }
  }
  for(let i=0;i<9;i++)w.tree('oak',i*2-8,14,{seed:i,leaves:w.leaf('spray','#709147')});
  const beds=[],ferns=[];
  for(let i=0;i<60;i++){
    const z=r.in(-3,11),x=r.pick([-1,1])*r.in(z<2?3.15:1.45,4.8);
    if(blocked(x,z)||Math.hypot(x+3.3,z-.5)<1.1)continue;
    beds.push([x,z,r.pick(['pink','white','aster','lilac']),{spread:.41,high:[.18,.48],size:.091}]);
    ferns.push([x+.13,z,r.in(.28,.61)]);
  }
  w.beds(beds);w.ferns(ferns);
  w.grass({count:1700,avoid:(x,z)=>blocked(x,z)||Math.abs(x)<(z<2.4?3:1.25)});
  w.flags([-1,1,2,12],(x,z)=>Math.abs(x)<.82,{tone:'#ffdaa8',step:.54,size:[.24,.32]});

  // Worn boards, low sill, an opening wide enough to enter from either side.
  const timber=(x,y,z,a,b,c,m=mats.wood,turn=[0,0,0])=>add(hewn(a,b,c,Math.floor(r()*999),.007),m,{at:[x,y,z],turn});
  for(let i=0;i<16;i++)timber(0,.018,1.88-i*.25,5.5,.10,.245,i%5?mats.wood:mats.dark);
  const vines=[];
  for(const x of [-2.5,2.5]) {
    for(const z of [-1.82,1.82]){
      timber(x,1.38,z,.18,3.03,.18,mats.dark);
      timber(.86*x,2.46,z,.13,1.11,.12,mats.wood,[0,0,.79*Math.sign(x)]);
      w.lantern([x*.88,1.79,z],{scale:1.35,hang:.52,light:z>0,strength:2.8,reach:4,gold:true});
    }
    timber(x,2.85,0,.19,.2,4.7,mats.dark);
    for(let j=0;j<10;j++)timber(x*.59,3.39,2.11-j*.47,3.24,.12,.472,mats.wood,[0,0,-Math.sign(x)*.36]);
    for(let i=0;i<23;i++)vines.push([x*1.17,2.87,i*.2-2.2,r.in(.15,.73)]);
  }
  for(const z of [-1.82,1.82])timber(0,2.89,z,5.49,.17,.17,mats.dark);
  timber(0,3.98,0,.23,.18,4.89,mats.dark);
  for(let i=0;i<49;i++)vines.push([r.pick([-1,1])*r.in(1.42,2.92),2.94,2.29,r.in(.18,.78)]);
  w.wisteria(vines);
  const strand=Array.from({length:15},(_,i)=>V((i-7)*.35,2.44+.008*(i-7)**2,1.94));
  add(taperTube(strand,()=>.014),mats.dark);
  for(let i=1;i<14;i+=2)w.lantern(strand[i].clone().add(V(0,-.31,0)),{scale:.84,light:false,gold:true});
  // The table is offset just enough to leave a walk-through beside the creek.
  timber(-.3,.84,0,3.1,.105,1.04,w.tabletop());
  for(const x of [-1.58,.98])for(const z of [-.36,.36])timber(x,.45,z,.116,.82,.116,mats.dark);
  const cushions=['#178586','#b25956','#e1a75c'].map(color=>std({color}));
  [[-1.38,-.92,0],[-.32,-.94,.13],[.7,-.88,-.16],[-1.49,.98,3.4],[.6,.99,2.86]].forEach(([x,z,yaw],i)=>{
    w.chair([x,.074,z],yaw,{cushion:cushions[i%3],arms:i===0});
  });
  w.chair([-3.32,.01,.4],2.55,{arms:true,cushion:cushions[0],scale:1.24});
  w.lantern([-3.35,.02,1.22],{scale:1.55,light:false});
  w.jug([-.65,.897,-.1],{scale:1.15});
  w.lantern([.5,.894,0],{scale:1.24,strength:2.4,reach:3});
  const china=std({color:'#cce9d9',roughness:.25});
  for(const x of [-1.43,-.25,.94])for(const z of [-.31,.31]){
    add(turned([[.036,0],[.06,.09],[.055,.091],[.046,.04],[0,.035]]),china,{at:[x,.895,z]});
    add(new THREE.TorusGeometry(.033,.006,7,18),china,{at:[x+.055,.944,z]});
  }
  add(new THREE.SphereGeometry(.084,24,12),std({color:'#446b66'}),{at:[-.02,.93,.19],scale:[1,.45,.78]});
  for(const z of [3.7,6.9,10.1])for(const x of [-1.38,1.38]){
    timber(x,.25,z,.12,.58,.12,mats.dark);w.lantern([x,.55,z],{scale:1.34,light:false});
  }
  w.dust([[-4,.1,-2],[4,3,6]],{count:80});
}

visit({
  id:'cove',name:'The Cove Community',short:'the Cove',painted:'../map.html#room-cove',
  sit:'Take a seat',hello:'There’s a place at the table. You can sit by the water, too.',
  lines:['Following the creek','Setting out the cups'],build,background:'#ffce9f',fog:['#ffd1b1',.021],
  lumina:{at:[-1.88,null,2.45],toward:[0,8],sun:[6,5,-9],sunColor:'#ffc57c',sky:'#ffceb9',lamp:[-2,1.79,1.82]},
  roam:{from:[0,8.1],face:[0,0],at:[0,2.8],reach:8.7,block:blocked,fly:false},
  views:{
    far:{at:[2.9,8,10],to:[0,.3,.2],wide:66},path:{at:[.42,1.67,9],to:[0,1.52,0],wide:70},
    seat:{at:[.05,1.52,5.36],to:[0,1.31,0],wide:86},
    circle:{at:[.14,1.58,1.97],to:[-.24,.84,0],wide:74},
    tide:{at:[-3.2,1.18,.25],to:[1,.2,-9],wide:76},
    bank:{at:[2.6,1.51,3.4],to:[4,.1,-2.7],wide:72}
  },
  spots:({h,link,row})=>[
    {id:'circle',label:'Weekly circle',hint:'Gratitude, dreams and support',at:[-.26,1.1,0],size:[3,1,1.1],view:'circle',title:'The stone goes round',
      open(body){body.append(h('p','What have you learned this week, or what are you grateful for? You can always pass.'),row(link('Gather at the table','../cove.html#circle','primary'),link('Choose a small step','../cove.html#dream')));}},
    {id:'chair',label:'Wide chair',hint:'Listen to the tide',at:[-3.32,.96,.4],size:[.84,1,.9],view:'tide',title:'The chair by the opening',bare:true,
      open(body){body.append(h('p','If you like, listen for the small stones as the water slips away. You can stay as long as you like.'),row(link('A quiet moment','../cove.html#quiet')));}},
    {id:'creek',label:'Creek path',hint:'Back to Healing Waters',at:[3.13,.49,2.03],size:[1,.85,1.35],view:'bank',title:'Upstream',
      open(body){body.append(h('p','Follow the stream back to the spring. A faint glint between the creek stones leads into the Heart Crystal Cave.'),row(link('Healing Waters','./water.html?walk&via=cove','primary'),link('Heart Crystal Cave in 3D','./cave.html?via=cove'),link('Painted cave','../heart-cave.html?from=cove-3d')));}}
  ]
});
