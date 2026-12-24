(()=>{
 const key="atlas-reflection-pool-v1";
 function read(){
  try{const rows=JSON.parse(localStorage.getItem(key)||"[]");if(Array.isArray(rows))return rows}catch{}
  return [];
 }
 // both windows, here and in the 3D Pool, share one look and the buttons of ui/buttons.css
 const box="box-sizing:border-box;width:min(90vw,440px);max-height:80vh;overflow:auto;overflow-wrap:anywhere;padding:28px 30px 26px;border:0;border-radius:24px;background:linear-gradient(170deg,#1c4434,#0f2a20 60%);color:#fff1cf;font:500 1.15rem/1.5 'EB Garamond',Georgia,serif;box-shadow:0 34px 90px -20px #000";
 const nice=d=>{const t=new Date(d+"T12:00");return isNaN(t)?d:t.toLocaleDateString(undefined,{day:"numeric",month:"long",year:"numeric"})};
 const pill=tone=>"border:0;border-radius:999px;min-height:46px;padding:.6em 1.35em;cursor:pointer;text-shadow:none;font:var(--btn-font);color:var(--btn-"+tone+"-ink);background:var(--btn-"+tone+");box-shadow:var(--btn-rest)";
 function review(m,refresh){
  const d=document.createElement("dialog");
  d.style.cssText=box;
  d.innerHTML='<small style="font:500 1.05rem/1.2 \'EB Garamond\',Georgia,serif;color:#f3d99a"></small><h2 style="margin:.15em 0 .5em;padding:0;background:none;font:500 1.7rem/1.15 \'EB Garamond\',Georgia,serif;color:#ffe9b7"></h2><p style="margin:0 0 1.4em;white-space:pre-wrap"></p><div style="display:flex;flex-wrap:wrap;gap:12px"><button type="button">Keep reflection</button><button type="button">Discard</button></div><div role="status"></div>';
  d.querySelector("small").textContent=nice(m.date);
  d.querySelector("h2").textContent=m.title;
  d.querySelector("p").textContent=m.note||"A moment remembered.";
  const [keep,discard]=d.querySelectorAll("button");
  keep.style.cssText=pill("gold");discard.style.cssText=pill("green");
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
  lotus.style.cssText+=";background:transparent;box-shadow:none;width:72px;height:58px;filter:drop-shadow(0 0 8px #ffce79)";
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
   const b=document.createElement("button");b.type="button";b.className="w-obj all-blooms";
   b.innerHTML='<i aria-hidden="true">'+window.GardenIcons.svg("book")+"</i><span><b>Review all reflections</b><small>"+rows.length+" kept</small></span>";
   b.onclick=()=>{
    const menu=document.createElement("dialog"),done=document.createElement("button");menu.style.cssText=box;menu.setAttribute("aria-label","All reflections");
    rows.forEach((m,i)=>{
     const item=document.createElement("button");item.type="button";
     item.style.cssText="display:block;width:100%;margin:0 0 8px;padding:12px 16px;border:0;border-radius:16px;cursor:pointer;text-align:left;font:500 1.12rem/1.3 var(--btn-face);color:#fff1cf;background:rgba(255,241,207,.09)";
     item.textContent=m.title;item.append(Object.assign(document.createElement("small"),{textContent:nice(m.date),style:"display:block;margin-top:2px;font:inherit;font-size:1rem;color:#d9ceb0"}));item.onclick=()=>{menu.close();review(m,paint)};menu.append(item);
    });
    done.type="button";done.textContent="Back to Pool";done.style.cssText=pill("gold")+";margin-top:10px";done.onclick=()=>menu.close();menu.append(done);
    menu.onclose=()=>menu.remove();menu.onkeydown=e=>e.stopPropagation();document.body.append(menu);menu.showModal();
   };
   list.append(b);
  }
 }
 window.PoolBlooms={review,paint};
 addEventListener("storage",e=>{if(e.key===key)paint()});
})();
