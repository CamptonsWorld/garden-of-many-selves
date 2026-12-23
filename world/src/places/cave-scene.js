import * as T from '../../vendor/three/three.module.js';
import { workshop } from './props.js';
import { time, V } from './kit.js';
import { makeWater, makeStone } from './cave-stone.js';
import { lantern, makeHearts, companion } from './cave-jewels.js';

export function buildCave(phone) {
  const scene=new T.Scene();
  scene.background=new T.Color('#182628');
  scene.fog=new T.FogExp2('#343134',.043);
  const w=workshop({phone});
  const paving=makeStone(w);
  const water=makeWater(w), lamp=lantern(w), gems=makeHearts(w), fairy=companion(w,gems);
  w.soft({sky:'#d7d6ee',earth:'#86b8bc',strength:1.04,fill:'#ffe2bd',fillStrength:1.14,from:[3,4,7]});
  for(const [p,c,s,d] of [
    [[-.18,1.14,-.4],'#58fbe3',6,6.9],[[2.05,2.94,-1.21],'#c1f7ff',4.8,4.8],
    [[-2.6,2.27,-3.53],'#ffd187',5.3,5.5],[[.35,1.87,5.02],'#ffd196',3.1,5]
  ]){
    const l=new T.PointLight(c,s,d);l.position.copy(V(...p));w.root.add(l);
  }
  w.dust([[-4,.3,-4.2],[4,3.6,4.7]],{count:103,color:'#ffd87e',size:.022,drift:.1});
  w.finish();scene.add(w.root);
  function update(dt,near) {
    const t=time.value;
    lamp.bright=(near===0?1.43:.94)+.06*Math.sin(t*1.33);
    water.update(t,near);
    fairy.update(t);w.update(dt);
  }
  update(0,-1);
  scene.updateMatrixWorld(true);
  return {scene,w,water,gems,fairy,paving,update};
}
