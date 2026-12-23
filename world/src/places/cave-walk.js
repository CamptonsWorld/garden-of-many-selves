import { path, dry, hearts } from './cave-path.js';
const clamp=(n,lo,hi)=>Math.max(lo,Math.min(n,hi));
const delta=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
const lerp=(a,b,k)=>a+(b-a)*k;
const dist=(p,q)=>Math.hypot(p[0]-q[0],p[1]-q[1]);

// Walk in the first person. Only the arrival pose changes the eye height.
export function walkCave({onSelect,onArrive,still,aspect,viewport=()=>800}) {
  const entrance=()=>[0,aspect()<.75?7.45:6.72];
  let feet=entrance(), route=[], stop=-1, atDoor=true, settling=0, facing=false;
  let yaw=0, pitch=-.099, height=1.56, focused=0;
  function aim(i) {
    const h=hearts[i];
    const x=h.x+Math.cos(h.angle)*h.side*.15*h.size-feet[0],z=h.z-Math.sin(h.angle)*h.side*.15*h.size-feet[1];
    const level=h.base+.42*h.size;
    return [Math.atan2(x,-z),Math.atan2(level-height,Math.hypot(x,z))];
  }
  function seat(instant) {
    const h=hearts[stop];
    facing=!!h;
    if(h){
      if(instant){height=1.19;[yaw,pitch]=aim(stop);focused=1;}
      else settling=1.32;
    }
    onArrive(stop);
  }
  function select(i,instant=still()) {
    const h=hearts[i];if(!h)return;
    const way=path(feet,h.seat);
    // If rounding at a stone lip makes a point unreachable, an immediate visit is still available.
    route=instant||!way ? [] : way;
    atDoor=facing=false;stop=i;settling=0;
    onSelect(i,instant||!way);
    if(!route.length) {feet=h.seat.slice();seat(true);}
  }
  function reset() {
    route=[];stop=-1;atDoor=true;settling=0;focused=0;facing=false;
    feet=entrance();yaw=0;pitch=-.099;height=1.56;
    onSelect(-1,true);onArrive(-1);
  }
  function free() {
    atDoor=false;
    if(route.length||stop!==-1) {
      route=[];stop=-1;settling=0;facing=false;onSelect(-1,false);onArrive(-1);
    }
  }
  function go(p) {
    const way=path(feet,p);
    if(!way)return false;
    free();
    if(still())feet=p.slice();else route=way;
    return true;
  }
  function look(dx,dy) {
    if(route.length)free();
    facing=atDoor=false;settling=0;
    yaw+=dx;pitch=clamp(pitch+dy,-1.24,1.13);
  }
  function tick(dt,sx=0,sz=0) {
    const k=still()?1:1-Math.exp(-5.3*dt),speed=dt*1.79;
    if(Math.hypot(sx,sz)>.06){
      free();
      const scale=speed/Math.max(1,Math.hypot(sx,sz));
      const nx=feet[0]+scale*(sx*Math.cos(yaw)+sz*Math.sin(yaw));
      const nz=feet[1]+scale*(sx*Math.sin(yaw)-sz*Math.cos(yaw));
      if(dry(nx,feet[1]))feet[0]=nx;
      if(dry(feet[0],nz))feet[1]=nz;
      const near=hearts.findIndex(h=>Math.hypot(feet[0]-h.x,feet[1]-h.z)<1.76);
      return near;
    }
    if(route.length) {
      const p=route[0],d=dist(p,feet),s=Math.min(1,dt*2.18/Math.max(.0001,d));
      if(stop!==-1) {
        const [dir,tilt]=aim(stop);
        yaw+=delta(yaw,dir)*k*.67;
        pitch=lerp(pitch,tilt-.046,k);
      }
      feet=[lerp(feet[0],p[0],s),lerp(feet[1],p[1],s)];
      if(s===1){route.shift();if(!route.length)seat(false);}
    }
    if(still()&&route.length){
      feet=route[route.length-1].slice();route=[];seat(true);
    }
    if(facing && settling>0) {
      const [dir,tilt]=aim(stop);
      yaw+=delta(yaw,dir)*k;pitch=lerp(pitch,tilt,k);settling-=dt;
    }
    return -1;
  }
  function pose(dt,camera) {
    if(atDoor)feet=entrance();
    const k=still()?1:1-Math.exp(-5*dt), close=stop>=0&&!route.length;
    height=lerp(height,close?1.19:1.56,k);
    focused=lerp(focused,close?1:0,k);
    camera.position.set(feet[0],height,feet[1]);
    camera.rotation.set(pitch,-yaw,0,'YXZ');
    const a=aspect(), hfov=lerp(a<.75?62:77,a<.75?56:66,focused);
    const vfov=360/Math.PI*Math.atan(Math.tan(hfov*Math.PI/360)/a);
    // Keep the heart's lower tip clear of the invitation on short landscape screens.
    const compact=clamp((780-viewport())/405,0,1);
    const minFov=lerp(45,39,focused)+compact*lerp(4,17,focused);
    camera.fov=clamp(vfov,minFov,105);
    camera.aspect=a;camera.updateProjectionMatrix();
    camera.projectionMatrix.elements[9]-=.1*compact*focused;
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    camera.updateMatrixWorld();
  }
  return {select,reset,go,look,tick,pose,get stop(){return stop;},get feet(){return feet.slice();},get walking(){return route.length>0;}};
}
