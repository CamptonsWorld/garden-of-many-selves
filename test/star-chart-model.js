(()=>{
"use strict";
const signs=["Aries","Taurus","Gemini","Cancer","Leo","Virgo","Libra","Scorpio","Sagittarius","Capricorn","Aquarius","Pisces"];
const rad=Math.PI/180, degrees=1/rad, mod=(x,m)=>((x%m)+m)%m;
const fmts=new Map();
function formatter(zone){
 if(fmts.has(zone))return fmts.get(zone);
 const f=new Intl.DateTimeFormat("en-GB",{timeZone:zone,calendar:"gregory",numberingSystem:"latn",year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",second:"2-digit",hourCycle:"h23"});
 if(fmts.size<24)fmts.set(zone,f);return f;
}
function modeledWall(date,time){
 const d=/^(\d{4})-(\d\d)-(\d\d)$/.exec(date||""),t=/^(\d\d):(\d\d)$/.exec(time||"");
 if(!d||!t)return NaN;
 const [y,m,day,h,min]=[...d.slice(1),...t.slice(1)].map(Number);
 if(y<1900||y>new Date().getUTCFullYear()||h>23||min>59||m<1||m>12||day<1||day>31)return NaN;
 const v=Date.UTC(y,m-1,day,h,min),z=new Date(v);
 return z.getUTCDate()===day&&z.getUTCMonth()===m-1?v:NaN;
}
function wallAt(f,ms){
 const q={};for(const part of f.formatToParts(ms))q[part.type]=Number(part.value);
 return Date.UTC(q.year,q.month-1,q.day,q.hour,q.minute,q.second);
}
function wallTimeChoices(date,time,zone){
 const wall=modeledWall(date,time);
 if(!Number.isFinite(wall)||typeof zone!=="string"||!zone.trim())throw RangeError("Check the birth date, clock time, and time zone.");
 let f;try{f=formatter(zone.trim());}catch{throw RangeError("Use a valid time zone such as America/Chicago or Europe/London.");}
 const offsets=new Set();
 for(let n=-48;n<=48;n+=6){const sample=wall+n*3600000;offsets.add(wallAt(f,sample)-sample);}
 const results=[];
 for(const offset of offsets){
  const stamp=wall-offset;
  if(wallAt(f,stamp)===wall)results.push({stamp,offset});
 }
 return results.sort((p,q)=>p.stamp-q.stamp);
}
function offsetLabel(ms){
 const m=Math.round(Math.abs(ms)/60000), sign=ms<0?"−":"+";
 return "UTC"+sign+String(Math.floor(m/60)).padStart(2,"0")+":"+String(m%60).padStart(2,"0");
}
function placement(longitude){
 const angle=mod(longitude,360), index=Math.floor(angle/30);
 return {longitude:angle,sign:signs[index],degree:Math.floor(mod(angle,30)*10)/10};
}
function eastIntersection(zenith,east){
 const n=Math.hypot(zenith.x,zenith.y);
 if(n<1e-8)return null;
 let x=-zenith.y/n,y=zenith.x/n;
 const dot=x*east.x+y*east.y;
 if(Math.abs(dot)<1e-7)return null;
 if(dot<0){x=-x;y=-y;}
 return mod(Math.atan2(y,x)*degrees,360);
}
function ascendant(astro,date,latitude,longitude){
 if(!Number.isFinite(latitude)||!Number.isFinite(longitude)||Math.abs(latitude)>=89.99||Math.abs(longitude)>180)return null;
 const t=astro.MakeTime(date), theta=(astro.SiderealTime(t)*15+longitude)*rad, phi=latitude*rad, rot=astro.Rotation_EQD_ECT(t);
 const vec=(x,y,z)=>astro.RotateVector(rot,new astro.Vector(x,y,z,t));
 const zenith=vec(Math.cos(phi)*Math.cos(theta),Math.cos(phi)*Math.sin(theta),Math.sin(phi));
 const east=vec(-Math.sin(theta),Math.cos(theta),0);
 return eastIntersection(zenith,east);
}
function calculate(astro,stamp,latitude,longitude){
 const date=new Date(stamp),rising=ascendant(astro,date,latitude,longitude);
 return {sun:placement(astro.SunPosition(date).elon),moon:placement(astro.EclipticGeoMoon(date).lon),rising:rising===null?null:placement(rising)};
}
function signsForLocalDay(astro,date,zone){
 // Sample each hour and use all candidates for the clock-hour folds.
 const sun=new Set(),moon=new Set();
 for(const time of [...Array.from({length:24},(_,i)=>String(i).padStart(2,"0")+":00"),"23:59"]){
  for(const {stamp} of wallTimeChoices(date,time,zone)){
   const t=new Date(stamp);
   sun.add(placement(astro.SunPosition(t).elon).sign);
   moon.add(placement(astro.EclipticGeoMoon(t).lon).sign);
  }
 }
 if(!sun.size)throw RangeError("That date does not exist in the selected local time zone. Check the date and place.");
 return {sun:[...sun],moon:[...moon]};
}
const model={signs,modeledWall,wallTimeChoices,offsetLabel,placement,eastIntersection,ascendant,calculate,signsForLocalDay};
if(typeof module!=="undefined"&&module.exports)module.exports=model;
if(typeof window!=="undefined")window.GardenStarChart=model;
})();
