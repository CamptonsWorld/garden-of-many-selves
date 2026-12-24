import * as T from '../../vendor/three/three.module.js';
import { V, TAU, rng, glow, time, canvasTexture, turned, ease, clamp } from './kit.js';
import { hearts } from './cave-path.js';

// Each rough has two unequal lobes, a girdle and two granular crowns. Shared points
// keep the mineral closed while independent triangle normals scatter the light.
export function cutHeart(seed) {
  const r = rng(seed), outline = [[0,.65],[-.102,.772],[-.23,.819],[-.38,.776],[-.488,.65],[-.502,.49],
    [-.436,.375],[-.263,.211],[-.08,.037],[-.016,0],[.052,.018],[.275,.233],
    [.435,.38],[.498,.51],[.458,.682],[.342,.789],[.21,.802],[.099,.754]];
  const edge = outline.map(([x,y])=>V(x+r.in(-.019,.019),y+(y ? r.in(-.015,.015):0),r.in(-.035,.035)));
  const pos=[], grain=[], bary=[];
  function facet(a,b,c) {
    const k = r.in(.42,1.14);
    pos.push(...a,...b,...c);
    grain.push(k,k,k); bary.push(1,0,0,0,1,0,0,0,1);
  }
  for (const sign of [1,-1]) {
    let ring = edge;
    for (const [scale,d] of [[.83,.128],[.49,.206]]) {
      const inner = edge.map(p => V(p.x*scale + r.in(-.021,.021),.422+(p.y-.422)*scale+r.in(-.012,.012),(d+r.in(-.024,.024))*sign));
      ring.forEach((p,i) => {
        const j = (i+1)%ring.length;
        const a=sign>0?i:j,b=sign>0?j:i;
        if (r()<.5) {facet(ring[a],ring[b],inner[b]); facet(ring[a],inner[b],inner[a]);}
        else {facet(ring[a],ring[b],inner[a]); facet(inner[a],ring[b],inner[b]);}
      });
      ring = inner;
    }
    const peak = V(.018,.43,.254*sign);
    ring.forEach((p,i)=>sign>0 ? facet(p,ring[(i+1)%ring.length],peak) : facet(ring[(i+1)%ring.length],p,peak));
  }
  const geo=new T.BufferGeometry();
  for (const [name,data,item] of [['position',pos,3],['seed',grain,1],['bary',bary,3]]) geo.setAttribute(name,new T.Float32BufferAttribute(data,item));
  geo.computeVertexNormals();
  return geo;
}

/** Rose quartz: its own light inside, silk through it, bright edges. `i` picks one of three roses. */
export function quartz(i) {
  return new T.ShaderMaterial({
    uniforms:{ t:time, awake:{value:0}, tint:{value:new T.Color(['#ffc2ab','#ffb4cc','#ffa29e'][i])} },
    side:T.DoubleSide,
    vertexShader:`
      attribute float seed;
      attribute vec3 bary;
      varying float grain;
      varying vec3 facet, p, ray, n;
      void main(){
        grain=seed; facet=bary; p=position;
        vec4 w=modelMatrix*vec4(p,1.);
        n=normalize(mat3(modelMatrix)*normal);
        ray=cameraPosition-w.xyz;
        gl_Position=projectionMatrix*viewMatrix*w;
      }`,
    fragmentShader:`
      uniform float t, awake; uniform vec3 tint;
      varying float grain; varying vec3 facet, p, ray, n;
      void main(){
        vec3 v=normalize(ray), f=normalize(n), r=reflect(-v,f);
        vec3 q=p+refract(-v,f,.67)*.22;
        float body=length((q.xy-vec2(0.,.38))*vec2(1.15,1.44));
        float silk=sin(q.y*47.+q.x*23.+q.z*16.+sin(q.x*21.+sin(q.z*42.))*1.7);
        float seam=smoothstep(.944,1.,silk);
        float edge=1.-smoothstep(.02,.043,min(facet.x,min(facet.y,facet.z)));
        float inner=exp(-6.*body)*(.87+.13*sin(1.8*t)+awake);
        float top=max(dot(r,normalize(vec3(-.3,.78,.42))),0.);
        float gleam=pow(top,14.)+.42*pow(max(dot(r,normalize(vec3(.55,-.66,.38))),0.),11.);
        float rim=pow(1.-clamp(abs(dot(v,f)),0.,1.),2.);
        vec3 rose=mix(vec3(.38,.049,.095),tint,clamp(grain*.67+.09*silk+.22*r.y,0.,1.));
        vec3 light=vec3(1.,.77,.57);
        vec3 col=rose*(.62+.43*grain+.31*awake)+light*(.17*seam+.14*edge*grain+2.2*inner);
        col+=vec3(1.,.88,.76)*(1.9*gleam+.51*rim+.075*edge);
        gl_FragColor=vec4(col,1.);
      }`
  });
}

export function lantern(w) {
  const lamp = w.group([-2.92,.405,1.78],.65);
  const metal = w.std({color:'#b07432',emissive:'#502001',metalness:.46,roughness:.44});
  // The light shines through six flowers and two rows of small pierced lozenges.
  const cutouts = canvasTexture(768,256,g=>{
    g.fillStyle='white';g.fillRect(0,0,768,256);g.fillStyle='black';
    for (let i=0;i<6;i++) {
      const x=64+128*i;
      for (let j=0;j<7;j++) {
        const a=TAU*j/7;
        g.beginPath(); g.ellipse(x+33*Math.cos(a),128+41*Math.sin(a),21,9,a,0,TAU);g.fill();
      }
      g.beginPath();g.arc(x,128,9,0,TAU);g.fill();
      for(const y of [36,220])for(const dx of [-34,0,34]){
        g.beginPath();g.ellipse(x+dx,y,6.5,14,dx*.013,0,TAU);g.fill();
      }
    }
  },{srgb:false});
  const cage=metal.clone(); cage.alphaMap=cutouts; cage.alphaTest=.48;cage.side=T.DoubleSide;
  w.add(turned([[.241,.04],[.3,.16],[.32,.36],[.3,.52],[.237,.645]],48),cage,{to:lamp});
  const fire=new T.MeshBasicMaterial({color:new T.Color(4.5,2.24,.48)});
  w.add(new T.SphereGeometry(1,32,18),fire,{to:lamp,scale:[.272,.37,.272],at:[0,.338,0]});
  for(const y of [.045,.655]){
    w.add(new T.TorusGeometry(.245,.029,10,48),metal,{to:lamp,at:[0,y,0],turn:[Math.PI/2,0,0]});
    w.add(new T.CylinderGeometry(.25,.255,.066,40),metal,{to:lamp,at:[0,y,0]});
  }
  w.add(new T.TorusGeometry(.232,.012,8,36,Math.PI),metal,{to:lamp,at:[0,.651,0],turn:[-.42,0,0]});
  const halo=glow(V(0,.35,.324),1.35,'#ffb53e',.52);
  lamp.add(halo);
  return w.flame(V(-2.73,.89,1.99),{strength:2.85,reach:4.5,size:1.5,halo:.35,color:'#ffaf48'});
}
export function makeHearts(w) {
  return hearts.map((h,i)=>{
    const stand=w.group([h.x,h.base,h.z],h.angle);
    stand.scale.setScalar(h.size);stand.name=h.name+' Heart';
    const crystal=w.add(cutHeart(111+i*37),quartz(i),{to:stand});
    crystal.userData.heartIndex=i;
    const core=glow(V(.015,.38,.225),1.41,'#ff9d87',.2);
    const fire=glow(V(.02,.038,.075),.95,'#ffb55f',.65);
    fire.scale.y=.3;stand.add(core,fire);
    const flecks=[[-.39,.7,.125],[.22,.766,.154],[.32,.311,.19],[-.112,.205,.193],[-.26,.526,.224]].map(p=>{
      const star=glow(V(...p),.1,'#fff4df',.8);
      stand.add(star);return star;
    });
    const light=new T.PointLight(['#ff9565','#ffb77c','#ffa59c'][i],1.5,3.4);
    light.position.set(h.x,h.base+.55,h.z+.18);w.root.add(light);
    return {crystal,stand,update(t,k){
      crystal.material.uniforms.awake.value=k;
      core.material.opacity=.18+.12*k+.035*Math.sin(t*1.7+i);
      light.intensity=1.42+.75*k+.08*Math.sin(t*1.24+i);
      flecks.forEach((s,j)=>{const flash=Math.max(0,Math.cos(t*1.9+j*7.4+i*2))**22;
        s.scale.setScalar(.036+flash*.17);s.material.opacity=.52+flash*.46;});
    }};
  });
}

// One fairy keeps company along the whole bank. Her painted moments are in the
// reflections. The walk never waits for a model or fails if the model is missing.
export function companion(w,objects) {
  const guide=w.group([-.79,1.26,2.74]), wings=w.group([0,0,0],0,guide);
  guide.name='Fairy Lumina';
  const halo=glow(V(0,0,-.12),1.03,'#ffe09f',.53);
  const ember=glow(V(),.22,'#ffdb81',1);
  guide.add(halo,ember);
  const trail=Array.from({length:9},(_,i)=>{
    const s=glow(V(),.11-i*.007,'#ffcf74',.68);s.visible=false;w.root.add(s);return s;
  });
  let active=-1, start=V(), dest=guide.position.clone(), angle=0, targetAngle=0, began=-4;
  const origin=dest.clone(), temp=V(), axis=V(0,1,0);
  async function load() {
    try {
      const {GLTFLoader}=await import('../../vendor/three/addons/loaders/GLTFLoader.js');
      const {scene}=await new GLTFLoader().loadAsync(new URL('../../../art/visitor-models/fairy.glb',import.meta.url).href);
      const bounds=new T.Box3().setFromObject(scene), centre=bounds.getCenter(V());
      const height=bounds.max.y-bounds.min.y;
      if(!isFinite(height)||height<.01)return;
      scene.position.sub(centre);wings.scale.setScalar(.61/height);wings.add(scene);ember.visible=false;
      scene.traverse(o=>{if(o.isMesh && o.material?.map){o.material.emissiveMap=o.material.map;o.material.emissive.setRGB(.42,.34,.22);o.material.needsUpdate=true;}});
    } catch { /* A gold light continues guiding visitors on low-memory devices. */ }
  }
  function fly(i,instant) {
    if(i===active&&!instant)return;
    start.copy(guide.position);angle=guide.rotation.y;active=i;
    const h=hearts[i];
    if(h) {
      dest.set(h.side*.645, i===1?.36:.54,.18).multiplyScalar(h.size).applyAxisAngle(axis,h.angle).add(temp.set(h.x,h.base,h.z));
      targetAngle=h.angle-h.side*.82;
    } else {dest.copy(origin);targetAngle=0;}
    began=time.value-(instant?4:0);
  }
  function arc(p,q) {
    q.lerpVectors(start,dest,ease(p));
    q.y+=Math.sin(p*Math.PI)*.71;
  }
  function update(t) {
    const p=clamp((t-began)/2.08);
    arc(p,guide.position);
    guide.position.y+=.038*Math.sin(t*2.5)+.011*Math.cos(t*5);
    guide.rotation.set(.032*Math.cos(t*1.7),angle+(targetAngle-angle)*ease(p)+.065*Math.sin(t*1.4),
      .046*Math.sin(t*1.9)+(hearts[active]?.side||0)*.14*ease(p));
    trail.forEach((s,j)=>{
      const f=p-(j+1)*.023;
      s.visible=f>0&&p<1;
      if(s.visible){arc(f,s.position);s.material.opacity=Math.sin(p*Math.PI)*.88;}
    });
    objects.forEach((o,j)=>o.update(t,j===active?ease(p):0));
  }
  return {guide,load,fly,update};
}
