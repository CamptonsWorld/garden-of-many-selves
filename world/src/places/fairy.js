// A room under the oak. The visitor, camera, shadows, controls and panels belong to the Garden.
import * as T from '../../vendor/three/three.module.js';
import { visit } from './visit.js';
import { V, turned, taperTube, canvasTexture, glow, paints, rng, sheet, TAU, time } from './kit.js';
import { cutHeart, quartz } from './cave-jewels.js';

// The guest is independent of the visitor's character. One model per visit, only on invitation.
import { roomState, roomDefaults, roomOptions, stories, teaFriend } from '../../../fairy-house-room.mjs';
import { createTeaFriends } from '../../../fairy-house-guests.mjs';
function teaGuests(w, decor, applyDecor) {
  const invitation = 'A cup for you, and an empty chair if you want company.';
  const welcome = 'Fairy Lumina brings a little sugar star. You can share a pretend treat, or just sit together.';
  let guest = 'solo', fairy, flight, message = invitation;
  let report;
  const tell = text => { message = text; if (report) report.textContent = text; };
  async function bringFairy() {
    const { GLTFLoader } = await import('../../vendor/three/addons/loaders/GLTFLoader.js');
    const url = new URL('../../../art/visitor-models/fairy.glb', import.meta.url);
    const { scene } = await new GLTFLoader().loadAsync(url.href);
    const box = new T.Box3().setFromObject(scene);
    const height = box.max.y - box.min.y;
    if (!Number.isFinite(height) || height < .001) throw new Error('Empty fairy model');
    const center = box.getCenter(V());
    scene.position.sub(V(center.x, box.min.y, center.z));
    fairy = w.group([.33, 1.03, -.43], -.23);
    fairy.name = 'Fairy Lumina';
    fairy.scale.setScalar(.60 / height);
    fairy.add(scene);
    fairy.visible = teaFriend(guest).model;
    // The shared Garden clock stays still in reduced motion.
    w.each(() => {
      if (!fairy.visible) return;
      const t = time.value;
      fairy.position.set(.33 + .065 * Math.sin(.89*t), 1.03 + .04 * Math.sin(1.78*t), -.43 + .045 * Math.sin(1.34*t));
      fairy.rotation.y = -.23 + .13 * Math.sin(.89*t);
      fairy.rotation.z = .04 * Math.sin(1.78*t);
    });
    if (fairy.visible) tell(welcome);
  }
  function invite(name) {
    guest = teaFriend(name) === teaFriend('solo') ? 'solo' : name;
    if (fairy) fairy.visible = teaFriend(guest).model;
    if (!teaFriend(guest).model) return tell(guest==='solo'?invitation:teaFriend(guest).message);
    if (fairy) return tell(welcome);
    tell('A little light is coming through the window…');
    flight ??= bringFairy().catch(() => {
      flight = null;
      if (teaFriend(guest).model) tell('Her wings couldn’t load. Tap Fairy Lumina to try again, or enjoy tea by yourself.');
    });
  }
  function reset(){
    Object.assign(decor, roomDefaults);applyDecor();invite('solo');
    const back=document.querySelector('.reader:not([hidden]) .reader-foot button');
    if(back)back.click();
    const url=new URL(location.href);
    for(const key of ['lantern','treat','window','friend'])url.searchParams.delete(key);
    if(url.hash==='#fairy-guest')url.hash='';
    history.replaceState(history.state,'',url);
  }
  const resetButton=document.createElement('button');
  resetButton.className='gbtn quiet fairy-reset';resetButton.type='button';resetButton.setAttribute('aria-label','Reset room');resetButton.innerHTML='<span aria-hidden="true">↻</span><span class="reset-text"> Reset room</span>';resetButton.onclick=reset;
  document.querySelector('.hud-actions')?.append(resetButton);
  if (location.hash === '#fairy-guest') invite('fairy');
  else {const selected=new URLSearchParams(location.search).get('friend');if(selected&&!teaFriend(selected).model)invite(selected);}
  return {
    tea(body, { h, choices }) {
      report = h('p', { role:'status' }, message);
      const cards=h('div');createTeaFriends(cards,{selected:guest,prefix:'../',onChoose:key=>invite(key)});
      body.append(report, cards,
        choices('Pretend treats',Object.entries(roomOptions.treat).map(([key,v])=>[key,v.label]),key=>{decor.treat=key;applyDecor();tell(stories.treat[key]);},decor.treat));
      return () => { report = null; };
    },
    lamp(body,{h,choices}){
      const result=h('p',{role:'status'},'Pick a light for the little room, or just watch.');
      body.append(result,choices('Choose a lantern',Object.entries(roomOptions.lantern).map(([key,v])=>[key,v.label]),key=>{decor.lantern=key;applyDecor();result.textContent=stories.lantern[key];},decor.lantern));
    },
    rose(body,{h,choices}){
      const result=h('p',{role:'status'},'If feelings were weather, what might visit today? You can pretend or pass.');
      body.append(result,choices('Imagine a kind of weather',[['happy','Sunshine'],['sad','Rain'],['angry','Thunder'],['unsure','Mist']],key=>{result.textContent=stories.feeling[key];}));
    }
  };
}

function build(w) {
  const decor=roomState(new URLSearchParams(location.search));
  const {add, std, mats, group} = w;
  const wood=mats.wood, dark=mats.dark, gold=mats.brass, bark=mats.bark;
  const cream=std({color:'#ffdfac'}), cap=std({color:'#c53c30',roughness:.65});
  const glaze=std({color:'#578779',roughness:.2}), honey=std({color:'#9d472c'});
  const round=(r,y,a)=>[Math.sin(a)*r,y,Math.cos(a)*r];
  const sphere=(at,scale,material,to)=>add(new T.SphereGeometry(1,20,14),material,{at,scale,to});
  const rim=(at,r,d,mat,to,flat=true)=>add(new T.TorusGeometry(r,d,8,48),mat,{to,at,turn:[flat?Math.PI/2:0,0,0]});
  const spin=(at,profile,mat,to)=>add(turned(profile,40),mat,{at,to});
  const r=rng(76);
  w.land({size:15,rise:0,rough:0,shape:()=>-.04,soil:'#875931',moss:'#48552e'});
  const oak=std({map:wood.map,color:'#be8d64',side:T.DoubleSide});
  // The low entrance extends behind the walking camera.
  for(let i=-13;i<=13;i++){
    const x=i*.4;
    add(new T.BoxGeometry(.392,.06,2*Math.sqrt(Math.max(0,5.42**2-x*x))),oak,{at:[x,-.028,0]});
  }
  const interior=std({map:bark.map,side:T.DoubleSide,color:'#aa7157'});
  add(new T.CylinderGeometry(4.5,5.3,5.8,64,1,true,.58,TAU-1.16),interior,{at:[0,2.84,0],cast:false});
  add(new T.CylinderGeometry(3.3,3.3,6,32,1,true,-1.62,3.24),interior,{at:[0,2.94,4.1],cast:false});
  add(new T.CircleGeometry(6,48),dark,{at:[0,5.65,0],turn:[Math.PI/2,0,0],cast:false});
  for(let i=0;i<18;i++){
    const a=.61+i*(TAU-1.22)/17;
    const p=[round(4.43,0,a),round(4.89,1.8,a+.05),round(4.5,3.38,a),round(3.95,4.5,a-.1),round(1.7,5.3,a-.18),[0,5.55,0]];
    add(taperTube(p.map(v=>V(...v)),[.47,.23,.29,.36,.21,.13],{bump:.065,seed:i}),bark);
    const [x,,z]=round(4.04,0,a);
    w.ferns([[x,z,.5+r()*.52]]);
    if(i%3===1)w.lantern(round(3.78,2.66,a),{scale:1.34,gold:true,hang:1.45,light:false});
  }
  // A round leaded window, with petal panes and a little brass moon.
  const glass=canvasTexture(512,512,(g)=>{
    const shade=g.createLinearGradient(0,0,0,512);
    shade.addColorStop(0,'#30498b');shade.addColorStop(.52,'#88cfc6');shade.addColorStop(1,'#ffd783');
    g.fillStyle=shade;g.fillRect(0,0,512,512);
    g.translate(256,256);
    for(let i=0;i<60;i++){
      g.fillStyle='#fffccf';g.beginPath();g.arc(r()*490-245,r()*490-245,1+r()*2,0,TAU);g.fill();
    }
    for(let i=0;i<8;i++){
      g.rotate(TAU/8);g.lineWidth=9;g.strokeStyle='#622e29';g.fillStyle=i%2?'#f1b4baab':'#ffdd8ba6';
      g.beginPath();g.moveTo(0,0);g.bezierCurveTo(104,-122,8,-212,0,-250);g.bezierCurveTo(-8,-212,-104,-122,0,0);g.fill();g.stroke();
    }
    g.beginPath();g.arc(0,0,61,0,TAU);g.fillStyle='#fff9ac';g.fill();g.stroke();
  });
  const windowGlassMat=new T.MeshBasicMaterial({map:glass});
  add(new T.CircleGeometry(1.24,64),windowGlassMat,{at:[0,2.62,-4.12],cast:false});
  rim([0,2.62,-4.14],1.34,.148,dark,undefined,false);
  rim([0,2.62,-4.03],1.235,.042,gold,undefined,false);
  const shelf=w.bookcase([-2.7,.02,-2.75],.64,{wide:1.36,rows:6,step:.36});
  w.jug([0,shelf.top,0],{to:shelf.group,scale:1.22});
  w.bookcase([3,.02,-2.4],-.82,{wide:1.28,rows:4});
  for(const x of [-1,1]){
    w.beds([[x*1.4,-3.76,'lilac',{count:28,high:[.54,1.15]}],[x*1.85,-3.43,'pink']]);
    w.ferns([[x*1.2,-3.41,.95],[x*2.7,-1.47,1.1]]);
  }
  const rug=canvasTexture(512,512,(g)=>{
    g.fillStyle='#632344';g.fillRect(0,0,512,512);g.translate(256,256);
    for(const radius of [177,184,231,235,249]){
      g.lineWidth=radius===184?7:3;g.strokeStyle='#d6a250';g.beginPath();g.arc(0,0,radius,0,TAU);g.stroke();
    }
    for(let i=0;i<48;i++){g.rotate(TAU/48);g.fillStyle=i%2?'#d4a766':'#a66967';g.beginPath();g.ellipse(0,209,6,18,.5,0,TAU);g.fill();}
  });
  add(new T.CircleGeometry(2.04,80),std({map:rug}),{at:[0,.015,-.12],turn:[-Math.PI/2,0,0],cast:false});
  // The table and acorn cups are separate solids, visible from every angle.
  spin([0,.015,0],[[0,0],[.5,.01],[.39,.12],[.27,.33],[.32,.52],[.75,.62],[.81,.7],[.77,.74],[0,.74]],wood);
  rim([0,.73,0],.79,.017,gold);
  for(const a of [-.7,1.42,3.87]){
    const cup=group(round(.49,.76,a),a);
    spin([0,0,0],[[0,0],[.06,0],[.065,.02],[.118,.1],[.119,.14],[.1,.14],[.075,.06],[0,.04]],glaze,cup);
    rim([0,.14,0],.111,.009,gold,cup);
    rim([.122,.08,0],.048,.014,glaze,cup,false);
    sphere([0,.112,0],[.10,.006,.10],honey,cup);
  }
  sphere([-.085,.93,.06],[.187,.168,.19],cream);
  spin([-.085,1.06,.06],[[0,0],[.147,.015],[.104,.05],[.045,.055],[.03,.1],[0,.1]],glaze);
  rim([-.28,.947,.06],.099,.02,gold,undefined,false);
  add(taperTube([V(.05,.91,.07),V(.175,.92,.07),V(.245,1.035,.06)],[.069,.055,.033]),cream);
  for(const [x,z,k] of [[-1.095,.47,1],[1.1,.45,.97],[-.8,-.88,.84],[2.58,-1.2,.78],[-2.72,1.25,.55]]){
    const stool=group([x,.015,z]);stool.scale.setScalar(k);
    spin([0,0,0],[[0,0],[.24,.01],[.17,.16],[.15,.31],[.28,.39],[0,.4]],cream,stool);
    sphere([0,.415,0],[.399,.168,.399],cap,stool);
    for(let i=0;i<12;i++){
      const [x,y,z]=round(i%2?.2:.308,i%2?.562:.523,i*TAU/12);
      sphere([x,y,z],[.041,.018,.047],cream,stool);
    }
  }
  // A hanging acorn with a ribbed cap, paired with a cut rose crystal.
  const lamp=group([-1.57,1.57,-1.21]);
  const light=std({color:'#fff6b4',emissive:'#ffae38',emissiveIntensity:2});
  sphere([0,0,0],[.24,.32,.24],light,lamp);
  sphere([0,.205,0],[.293,.141,.293],dark,lamp);
  for(let i=0;i<4;i++)rim([0,.136+i*.047,0],.256+.04*Math.sin(i*.91),.012,gold,lamp);
  add(new T.CylinderGeometry(.018,.018,3.56,8),gold,{at:[0,2.04,0],to:lamp});
  const bulb=new T.PointLight(0xffac4d,3.7,4);lamp.add(bulb);
  spin([1.625,0,-1.27],[[0,0],[.33,.03],[.22,.42],[.29,.75],[.34,.83],[0,.86]],bark);
  // the rose stone is a cut heart, bedded in moss
  add(new T.SphereGeometry(1,24,12),std({map:paints.ground?.(5)??null,color:'#7f9a45'}),{at:[1.625,.85,-1.27],scale:[.31,.075,.31]});
  add(cutHeart(111),quartz(1),{at:[1.625,.88,-1.27],scale:.66,turn:[0,.32,0]});
  rim([1.625,.845,-1.27],.28,.024,gold);
  // The oak has been lived in for a long time: moss at its foot, ivy up its ribs, small lights grown into the wood.
  const ribAt=y=>y<1.8?[4.43+.256*y,.47-.133*y]:[4.89-.247*(y-1.8),.23+.038*(y-1.8)]; // (how far out a rib stands at a height, and how thick it is)
  const lights=[],glowing=['#ffd98a','#a8f0d4','#ffb9dc'],blossom=[];
  for(let i=1;i<17;i++){
    const a=.61+i*(TAU-1.22)/17,p=[round(4.0,.06,a+.02),round(4.42,1.2,a+.06),round(4.44,2.2,a+.05),round(4.2,3.3,a),round(3.78,4.1,a-.06)];
    if(Math.abs(a-Math.PI)<.36)continue;
    if(i%2)w.climb(200+i,p.slice(0,3+i%3),q=>V(-q.x,.25,-q.z).normalize(),{size:.15,every:.012,spread:.17,color:i%4===1?'#7f9a3c':'#6d8a42'});
    for(let j=0;j<3;j++){const y=.7+j*.74+r()*.5,[out,thick]=ribAt(y),b=a+.028*Math.min(y,1.8)+(j%2?.03:-.03);for(const k of [0,1])lights.push([round(out-thick-.05,y+k*.13,b+k*.035),b,(.1+r()*.05)*(1-k*.4),glowing[(i+(j>1))%3]]);}
    if(i%2)blossom.push(...Array.from({length:7},()=>{const q=round(3.98,.5+r()*2.4,a+r.in(-.05,.13));return [...q,.07+r()*.04,[-q[0],.6,-q[2]]];}));
  }
  w.blooms(blossom.filter((_,i)=>i%2),'white');w.blooms(blossom.filter((_,i)=>i%2===0),'clematis');
  // little shelf mushrooms, each with a light of its own
  const shelfCap=turned([[0,.78],[.34,.72],[.7,.48],[.95,.12],[1,-.04],[.82,-.1],[.24,-.02],[.2,-.3],[.26,-.62],[0,-.64]],22);
  glowing.forEach(color=>{
    const m=std({color,emissive:color,emissiveIntensity:.95});
    for(const [q,a,s,c] of lights)if(c===color)add(shelfCap,m,{at:q,scale:s,turn:[.16,a+Math.PI,.1*Math.sin(s*90)],cast:false});
  });
  for(const [q,,s,c] of lights.filter((_,i)=>i%2===0)){const g=glow(V(q[0]*.96,q[1]+.02,q[2]*.96),s*5.5,c,.3);w.root.add(g);}
  // strings of tiny lanterns from rib to rib, and wisteria let down from the crown of the roof
  for(let k=0;k<5;k++){
    const a0=1.25+k*.78,a1=a0+.8,line=Array.from({length:11},(_,i)=>{const t=i/10;return V(...round(3.5-.35*Math.sin(t*Math.PI),3.62-.5*Math.sin(t*Math.PI),a0+(a1-a0)*t));});
    add(taperTube(line,()=>.008,{seg:26,round:5}),dark,{cast:false});
    for(let i=1;i<10;i+=2){const b=line[i].clone().add(V(0,-.05,0));add(new T.SphereGeometry(.032,10,8),w.once('bead',()=>new T.MeshBasicMaterial({color:new T.Color('#ffd08a').multiplyScalar(2.2)})),{at:b,cast:false});w.root.add(glow(b,.34,'#ffb45a',.4));}
  }
  w.wisteria(Array.from({length:46},()=>{const a=.9+r()*4.5,d=2.1+r()*1.5;return [...round(d,4.95-d*.3,a),.3+r()*.7];}));
  // The window throws its flower across the floor.
  const thrown=add(sheet(24,24,(u,v,q)=>{const x=u*2-1,y=v*2-1;q.set(x*1.32,.034,.35+y*1.75);}),new T.MeshBasicMaterial({map:glass,transparent:true,opacity:.17,blending:T.AdditiveBlending,depthWrite:false,alphaMap:canvasTexture(256,256,g=>{const f=g.createRadialGradient(128,128,40,128,128,122);f.addColorStop(0,'#fff');f.addColorStop(.86,'#ddd');f.addColorStop(1,'#000');g.fillStyle=f;g.fillRect(0,0,256,256);},{srgb:false}),fog:false}),{cast:false,get:false,order:2});
  thrown.userData.pass=true;
  w.rays([[-.34,2.4,-3.6,.6,.34,-.06,4.6],[.3,2.5,-3.5,.7,.3,.08,4.6],[0,2.7,-3.4,.5,.36,.01,4.6]],'#ffe6b0');
  w.dust([[-3,.25,-3.2],[3,4,3]],{count:170,size:.02,color:'#fff0ac',drift:.4});
  w.butterflies([[-2.4,1.4,-1.6],[2.2,1.7,-.9],[.2,2.2,-2.6]],['#ffe2a0','#cdb2ff','#a8ecd8'],{size:.06,light:'#ffe6c0'});
  w.soft({sky:'#d8b088',earth:'#7a4a44',strength:1.15,fill:'#ffd2a0',fillStrength:1.15,from:[1,3,4]});
  w.sunlight({from:[0,3.9,-3.7],color:'#ffe2a8',strength:2.7,reach:6,at:[0,.3,.4]});
  const extra=new T.PointLight(0xff91ba,2.15,4);extra.position.set(1.62,1.55,-1.25);w.root.add(extra);
  // Small color/prop choices, no new character, texture or renderer.
  const treatMat=std({color:'#efc37d',roughness:.8});
  const biscuit=group([.32,.76,.30]),cake=group([.32,.76,.30]);
  add(new T.CylinderGeometry(.12,.12,.025,20),gold,{to:biscuit,at:[0,.012,0]});
  add(new T.CylinderGeometry(.087,.087,.035,16),treatMat,{to:biscuit,at:[0,.038,0]});
  add(new T.CylinderGeometry(.12,.12,.025,20),gold,{to:cake,at:[0,.012,0]});
  add(new T.CylinderGeometry(.082,.088,.085,16),treatMat,{to:cake,at:[0,.062,0]});
  sphere([0,.11,0],[.027,.026,.027],glaze,cake);
  function applyDecor(){
    const l=roomOptions.lantern[decor.lantern],t=roomOptions.treat[decor.treat],g=roomOptions.window[decor.window];
    light.color.set(l.color);light.emissive.set(l.color);light.emissiveIntensity=l.intensity/1.85;bulb.color.set(l.color);bulb.intensity=l.intensity;
    extra.color.set(g.color);windowGlassMat.color.set(g.color).lerp(new T.Color('#ffffff'),.55);
    honey.color.set(t.color);treatMat.color.set(t.color);biscuit.visible=decor.treat==='biscuit';cake.visible=decor.treat==='cake';
  }
  applyDecor();
  return teaGuests(w,decor,applyDecor);
}

visit({
  id:'fairy',name:'The Fairy House',short:'the little room',painted:'../fairy-house.html',build,
  background:'#331b20',fog:['#482123',.026],exposure:1.1,finish:{warmth:.1,saturation:1.04},
  lines:['Opening the fairy door','Putting the kettle on'],sit:'Come to the tea table',
  hello:location.hash === '#fairy-guest' ? 'A cup for Fairy Lumina and one for you. Touch the table for tea.' : 'The kettle is warm. Shall we invite someone for tea?',
  lumina:{stand:false,at:[0,0,1.9],sun:[0,3,-3],sunColor:'#ffde9a',sky:'#978367',lamp:[-1.57,1.57,-1.21]},
  roam:{from:[0,3.85],face:[0,0],at:[0,0],reach:4.08,eye:2.2,light:1.5,fly:false,
    solids:[[0,0,.79,.74],[-1.1,.47,.37,.56],[1.1,.45,.37,.56],[-.8,-.88,.32,.54],[1.63,-1.27,.32,1.46]]},
  views:{
    far:{at:[0,1.4,4.9],to:[0,1.48,-1],wide:81,tall:.91},
    path:{at:[0,1.45,4.13],to:[0,1.37,-1],wide:83,tall:.9},
    seat:{at:[.04,1.24,3.04],to:[0,1.19,-1],wide:83,tall:.89},
    lamp:{at:[-.75,1.36,.18],to:[-1.55,1.52,-1.2],wide:64},
    tea:{at:[.38,1.54,1.74],to:[.18,1.32,0],wide:67},
    rose:{at:[1.18,1.39,.19],to:[1.63,1.12,-1.27],wide:57}
  },
  spots:({h,link,row,world})=>[
    {id:'lamp',label:'Acorn Lantern',hint:'A little comfort',at:[-1.57,1.33,-1.21],hit:[-1.57,1.6,-1.21],view:'lamp',
     open(body,ctx){world.lamp(body,ctx);body.append(h('p','If you could leave a light on for someone, where would you hang it?'),row(link('Look through the little door','../fairy-house.html')))}},
    {id:'tea',label:'Tiny Tea Table',hint:'Invite Fairy Lumina or a friend',at:[0,.7,.54],hit:[0,1,0],size:[1.44,.72,1.47],view:'tea',
     open:world.tea},
    {id:'rose',label:'Rose Stone',hint:'A kind word',at:[1.63,.83,-1.27],hit:[1.63,1.12,-1.27],view:'rose',color:'#efa1cf',
     open(body,ctx){world.rose(body,ctx);body.append(h('p','Think of a kind word to leave here for your younger self. You can keep the word to yourself.'),row(link('Enter the Heart of the Tree','./heart.html'),link('Back to the oak','./index.html?out')))}}
  ]
});
