((root)=>{
"use strict";
const species=Object.freeze({
 violet:{name:"Wild Violet",meaning:"Tenderness & self-kindness",stages:["Seed","Sprout","New leaves","In bloom"]},
 calendula:{name:"Calendula",meaning:"Courage & warmth",stages:["Seed","Sprout","New leaves","In bloom"]},
 fern:{name:"Silver Fern",meaning:"Rest & steady roots",stages:["Seed","Fiddlehead","Unfurling","Full fronds"]}
});
const KEY="garden-intention-plots-v1", total=3, limit=60;
const clean=()=>({beds:Array(total).fill(null),basket:[]});
const nameOf=x=>typeof x==="string"?x.trim().slice(0,160):"";
const valid=x=>x&&Object.hasOwn(species,x.type)&&nameOf(x.name)&&Number.isInteger(x.stage)&&x.stage>=0&&x.stage<=3;
const plantOf=x=>({name:nameOf(x.name),type:x.type,stage:x.stage});
function load(storage){
 try{
  const raw=storage.getItem(KEY);
  if(!raw)return clean();
  const s=JSON.parse(raw);
  return {
   beds:Array.from({length:total},(_,i)=>valid(s?.beds?.[i])?plantOf(s.beds[i]):null),
   basket:Array.isArray(s?.basket)?s.basket.filter(x=>valid(x)&&Number.isFinite(x.at)).slice(0,limit).map(x=>({...plantOf(x),at:x.at})):[]
  };
 }catch{return clean();}
}
function update(s,a){
 if(a.kind==="forget"){
  if(!Number.isInteger(a.index)||!s.basket[a.index])return s;
  return {...s,basket:s.basket.filter((_,i)=>i!==a.index)};
 }
 if(!Number.isInteger(a.bed)||a.bed<0||a.bed>=total)return s;
 const old=s.beds[a.bed],set=(plant,basket=s.basket)=>({beds:s.beds.map((v,i)=>i===a.bed?plant:v),basket});
 if(a.kind==="plant"&&!old&&Object.hasOwn(species,a.type)&&nameOf(a.name))return set({name:nameOf(a.name),type:a.type,stage:0});
 if(!old)return s;
 if(a.kind==="tend"&&old.stage<3)return set({...old,stage:old.stage+1});
 if(a.kind==="rename"&&nameOf(a.name))return set({...old,name:nameOf(a.name)});
 if(a.kind==="release")return set(null);
 if(a.kind==="harvest"){
  if(a.keep&&(s.basket.length>=limit||!Number.isFinite(a.at)))return s;
  return set(null,a.keep?[{...old,at:a.at},...s.basket]:s.basket);
 }
 return s;
}
const api={KEY,total,limit,species,load,update,clean};
if(typeof module==="object"&&module.exports)module.exports=api;else root.GardenIntentionModel=api;
})(typeof window==="object"?window:null);
