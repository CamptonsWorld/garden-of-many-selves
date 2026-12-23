(()=>{
 const key="atlas-reflection-pool-v1";
 function read(){
  try{const rows=JSON.parse(localStorage.getItem(key)||"[]");if(Array.isArray(rows))return rows}catch{}
  return [];
 }
 function review(m,refresh){
  const d=document.createElement("dialog");
  d.style.cssText="width:min(90vw,420px);box-sizing:border-box;padding:25px;background:#112b27;color:#fff1cf;border:1px solid #ebc980;border-radius:22px;font:18px/1.5 Georgia;overflow-wrap:anywhere";
  d.innerHTML='<small></small><h2></h2><p style="white-space:pre-wrap"></p><button>Keep reflection</button> <button>Discard</button><div role="status"></div>';
  d.querySelector("small").textContent=m.date;
  d.querySelector("h2").textContent=m.title;
  d.querySelector("p").textContent=m.note||"A moment remembered.";
  const [keep,discard]=d.querySelectorAll("button");
  for(const b of [keep,discard])b.style.cssText="background:#ffe2ab;color:#10241b;border-radius:24px;padding:12px 16px;min-height:44px;font:16px Georgia;cursor:pointer";
  keep.onclick=()=>d.close();
  discard.onclick=()=>{
   if(!confirm("Discard this reflection and its flower from this browser?"))return;
   const rows=read(),matches=rows.filter(r=>r&&r.id===m.id);
   try{
    if(!m.id||matches.length!==1||JSON.stringify(matches[0])!==JSON.stringify(m))throw Error();
    rows.splice(rows.indexOf(matches[0]),1);
    localStorage.setItem(key,JSON.stringify(rows));
   }catch{d.lastElementChild.textContent="Couldn’t remove this reflection. Reopen the Pool to try again.";return}
   d.close();refresh();
  };
  d.onkeydown=e=>e.stopPropagation();
  d.onclose=()=>d.remove();document.body.append(d);d.showModal();
 }
 function flower(i){
  const hue=[0,-36,24,-70,195,315][i%6];
  return '<img src="art/pool-lotus.webp" alt="" style="width:100%;height:100%;object-fit:contain;filter:hue-rotate('+hue+'deg);transform:scale('+(1-(i%3)*.07)+')">';
 }
 function paint(){
  const host=document.getElementById("room-hotspots"),lotus=host?.querySelector('[data-room-object="The water"]');
  if(!lotus||location.hash!=="#room-pool")return;
  if(lotus.firstElementChild.tagName!=="IMG")lotus.firstElementChild.outerHTML=flower(0);
  lotus.style.cssText+=";background:transparent;border:none;width:72px;height:58px;filter:drop-shadow(0 0 8px #ffce79)";
  host.querySelectorAll(".memory-flower").forEach(b=>b.remove());
  const rows=read().filter(m=>m?.id&&m.title&&m.date).reverse();
  const positions=[[35,40],[56,33],[26,51],[55,65],[43,31],[17,44],[34,60],[69,32]];
  rows.slice(0,positions.length).forEach((m,i)=>{
   const b=document.createElement("button"),[x,y]=positions[i];
   b.className="memory-flower";b.type="button";
   b.style.cssText="position:absolute;pointer-events:auto;cursor:pointer;background:none;border:0;padding:2px;width:44px;height:44px;transform:translate(-50%,-50%);filter:drop-shadow(0 2px 5px #663947);left:"+x+"%;top:"+y+"%";
   b.innerHTML=flower([...String(m.id)].reduce((n,c)=>n+c.charCodeAt(0),0));
   b.setAttribute("aria-label","Review reflection "+(i+1)+" · "+m.date);
   b.onclick=()=>review(m,paint);host.append(b);
  });
  const list=document.getElementById("room-key");
  list.querySelector(".all-blooms")?.remove();
  if(rows.length){
   const b=document.createElement("button");b.className="w-obj all-blooms";b.textContent="Review all reflections ("+rows.length+")";
   b.onclick=()=>{const menu=document.createElement("dialog");menu.style.cssText="padding:24px;background:#122821;color:#ffe1ac;max-height:75vh;overflow:auto;border-radius:22px";const done=document.createElement("button");done.className="w-obj";done.textContent="Back to Pool";done.onclick=()=>menu.close();menu.append(done);rows.forEach((m,i)=>{const item=document.createElement("button");item.className="w-obj";item.textContent=(i+1)+" · "+m.date+" · "+m.title;item.onclick=()=>{menu.close();review(m,paint)};menu.append(item)});menu.onclose=()=>menu.remove();menu.onkeydown=e=>e.stopPropagation();document.body.append(menu);menu.showModal()};list.append(b);
  }
 }
 window.PoolBlooms={review,paint};
 addEventListener("storage",e=>{if(e.key===key)paint()});
})();
