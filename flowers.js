(()=>{
"use strict";
const lib=window.GardenFlowers,botany=window.GardenBotany;if(!lib)return;
const KEY="garden-flower-keepsakes-v1", DRAFT="garden-flower-draft-v1", el=id=>document.getElementById(id);
const legacy={rest:"moon-aster",tending:"golden-primrose",reflection:"wild-violet",insight:"lantern-lily"};
const kindNames={rest:"A moment of rest",tending:"Something I tended",reflection:"A reflection",insight:"An insight",dream:"A dream",any:"A moment worth keeping"};
const dateFormat=new Intl.DateTimeFormat(undefined,{dateStyle:"medium"});
function load(){const data=JSON.parse(localStorage.getItem(KEY)||"[]");if(!Array.isArray(data))throw Error("Unexpected flower data");return data.filter(a=>a&&typeof a.id==="string"&&Number.isFinite(Date.parse(a.date))&&(a.flower||legacy[a.type]));}
function persist(rows){localStorage.setItem(KEY,JSON.stringify(rows));}
function keep(flower,kind,title="",note=""){if(!lib.byId[flower])throw Error("Unknown flower");const rows=load();rows.unshift({id:crypto.randomUUID(),flower,type:kind,title:title.slice(0,90),note:note.slice(0,480),date:new Date().toISOString()});persist(rows);}
function artwork(target,id){target.insertAdjacentHTML("afterbegin",botany?.art(id)||lib.svg(id));}
const rest=el("keep-rest");
if(rest)rest.addEventListener("click",()=>{
 if(rest.getAttribute("aria-disabled")==="true")return;
 try{keep(legacy.rest,"rest");rest.textContent="Moon Aster kept";rest.setAttribute("aria-disabled","true");el("rest-save-status").textContent="Your Moon Aster is in this browser’s Herbarium. You can add a memory there.";}
 catch{el("rest-save-status").textContent="This browser couldn’t save the flower.";}
});
const shelf=el("flower-shelf"),form=el("flower-form"),pool=el("pool-flower");
if(pool)pool.addEventListener("click",()=>{try{sessionStorage.setItem(DRAFT,JSON.stringify({kind:"reflection",note:el("poolNote")?.value?.slice(0,480)||""}));}catch{}});
if(!form||!shelf)return;
const status=el("flower-status"),pick=el("flower-choice"),kind=el("flower-kind"),search=el("flower-search"),gallery=el("flower-catalog"),picked=el("flower-picked"),count=el("flower-count"),nameInput=el("flower-title"),noteInput=el("flower-note");
const params=new URLSearchParams(location.search),view=params.get("view");
if(kindNames[view])kind.value=view;
if(view==="rest")pick.value=legacy.rest;
let page=0,savedLimit=12;
function jump(target){
 target.tabIndex=-1;target.focus({preventScroll:true});target.scrollIntoView({block:"start"});
}
for(const link of document.querySelectorAll("[data-shelf]")){
 link.onclick=()=>jump(el(link.dataset.shelf));
}
const savedId=location.hash.startsWith("#flowers/")?location.hash.slice(9):null;
function node(tag,content="",cls=""){const x=document.createElement(tag);if(cls)x.className=cls;if(content)x.textContent=content;return x;}
function button(text,handler){const b=node("button",text,"secondary");b.type="button";b.onclick=handler;return b;}
function renderBotany(){
 const host=el("plant-notes");if(!host||!botany)return;
 for(const [id,f] of Object.entries(botany.plants)){
  const card=node("article","","plant-note"), latin=node("em",f.latin), facts=node("dl");
  artwork(card,id);card.append(node("h3",f.name),latin);
  for(const [label,value] of [["Look for",f.shape],["Tradition",f.tradition],["What research says",f.evidence],["Safety",f.caution],["In the Garden",f.meaning]])facts.append(node("dt",label),node("dd",value));
  const refs=node("div","","plant-sources");
  for(const [label,href] of [["Plant guide",f.plant],["NIH research",f.health],...(f.safety?[["NIH safety notes",f.safety]]:[])]){
   const a=node("a",label);a.href=href;refs.append(a);
  }
  const choose=button("Choose for a keepsake",()=>{
   search.value=f.name;page=0;pick.value=id;renderGallery();nameInput.focus({preventScroll:true});el("press-a-flower").scrollIntoView({block:"start"});
  });
  card.append(facts,refs,choose);host.append(card);
 }
}
renderBotany();
function renderShelf(){
 el("kept-flowers").hidden=false;
 let rows;const alreadyOpen=new Set([...shelf.querySelectorAll("details[open]")].map(x=>x.id)); shelf.replaceChildren();
 try{rows=load();}catch{shelf.append(node("p","This browser couldn’t open your saved flowers."));return;}
 el("kept-flowers").hidden=!rows.length;
 document.querySelector('[data-shelf="kept-flowers"]').hidden=!rows.length;
 if(savedId)savedLimit=Math.max(savedLimit,rows.findIndex(x=>encodeURIComponent(x.id)===savedId)+1);
 count.textContent=rows.length?rows.length+" saved "+(rows.length===1?"flower":"flowers"):"";
 el("flower-more").hidden=rows.length<=savedLimit;
 if(!rows.length)return;
 for(const item of rows.slice(0,savedLimit)){
  const id=item.flower||legacy[item.type],flower=lib.byId[id];if(!flower)continue;
  const card=node("article","","pressed-flower"),fold=node("details"),summary=node("summary"),flowerLabel=node("strong",flower.name),time=node("time",dateFormat.format(new Date(item.date)));
  time.dateTime=item.date;artwork(summary,id);
  summary.append(flowerLabel,time,node("span",item.title||kindNames[item.type]||"A moment worth keeping"),node("small","Open memory","read-memory"));
  card.append(fold);fold.append(summary,node("p",flower.meaning,"muted"));
  if(botany?.plants[id]){const a=node("a","Read the plant notes");a.href="#botanical-notes";a.onclick=e=>{e.preventDefault();const details=el("botanical-notes");details.open=true;details.querySelector("summary").focus({preventScroll:true});details.scrollIntoView({block:"start"});};fold.append(a);}
  if(item.note)fold.append(node("p",item.note,"memory-note"));
  const edit=button("Edit memory",()=>{input.hidden=false;edit.hidden=true;input.querySelector("input").focus();});
  const input=node("form","","memory-edit");input.hidden=true;
  const l1=node("label","Name this moment"),t1=node("input");t1.maxLength=90;t1.value=item.title||"";l1.append(t1);
  const l2=node("label","Memory note (optional)"),t2=node("textarea");t2.maxLength=480;t2.rows=3;t2.value=item.note||"";l2.append(t2);
  const apply=node("button","Save memory");apply.type="submit";
  input.append(l1,l2,apply,button("Cancel",()=>{input.hidden=true;edit.hidden=false;edit.focus();}));
  input.onsubmit=e=>{e.preventDefault();try{persist(load().map(x=>x.id===item.id?{...x,title:t1.value.trim(),note:t2.value.trim()}:x));renderShelf();const f=document.getElementById("memory-"+item.id);if(f){f.open=true;f.querySelector("summary").focus();}status.textContent="Memory saved.";}catch{status.textContent="Could not save this memory.";}};fold.id="memory-"+item.id;
  fold.append(edit,input,button("Remove flower",()=>{if(!confirm("Remove this flower and its note from this browser?"))return;try{persist(load().filter(x=>x.id!==item.id));renderShelf();status.textContent="Flower removed.";gallery.querySelector("button")?.focus();}catch{status.textContent="Could not remove this flower.";}}));
  shelf.append(card);if(alreadyOpen.has(fold.id)||(savedId?encodeURIComponent(item.id)===savedId:view==="saved"&&rows[0]?.id===item.id))fold.open=true;
 }
}
function renderPick(){
 const flower=lib.byId[pick.value];
 picked.replaceChildren();
 if(!flower){picked.textContent="Choose a flower to see its meaning.";return}
 artwork(picked,flower.id);
 picked.append(node("strong",flower.name),node("span",flower.meaning+" · "+flower.moment));
 picked.append(button("Choose another flower",()=>jump(search)));
}
function renderGallery(){
 const q=search.value.trim().toLowerCase();
 const suggestions=lib.forMoment?.(kind.value==="dream"?"memory":kind.value)||[],scores=new Map(suggestions.map((f,i)=>[typeof f==="string"?f:f.id,i]));
 const fallback=legacy[kind.value],ordered=[...lib.catalog].sort((a,b)=> (a.id===fallback?-1000:(scores.get(a.id)??999))-(b.id===fallback?-1000:(scores.get(b.id)??999)));
 const matches=ordered.filter(f=>!q||[f.name,f.meaning,f.moment,botany?.plants[f.id]?.latin].some(v=>String(v).toLowerCase().includes(q)));
 const pageCount=Math.max(1,Math.ceil(matches.length/12));page=Math.min(page,pageCount-1);
 gallery.replaceChildren();el("flower-catalog-count").textContent=matches.length?matches.length+" flowers · Page "+(page+1)+" of "+pageCount:"No matching flowers.";
 el("flower-prev").disabled=page===0;el("flower-next").disabled=page+1>=pageCount;
 for(const f of matches.slice(page*12,page*12+12)){
  const tile=button("",()=>{pick.value=f.id;for(const b of gallery.querySelectorAll("button"))b.setAttribute("aria-pressed",String(b.dataset.id===f.id));renderPick();jump(picked);});tile.className="flower-sample qk";tile.dataset.id=f.id;tile.setAttribute("aria-pressed",String(pick.value===f.id));artwork(tile,f.id);
  tile.append(node("strong",f.name),node("small",f.meaning));gallery.append(tile);
 }
 renderPick();
}
function takeDraft(){
 if(location.hash!=="#flowers")return;
 try{const d=JSON.parse(sessionStorage.getItem(DRAFT)||"null");if(!d)return;sessionStorage.removeItem(DRAFT);kind.value=d.kind;noteInput.value=d.note||"";pick.value=legacy[d.kind]||"";page=0;renderGallery();}catch{}
}
el("flower-more").onclick=()=>{savedLimit+=12;renderShelf();};
el("flower-prev").onclick=()=>{page--;renderGallery();};el("flower-next").onclick=()=>{page++;renderGallery();};
search.oninput=()=>{page=0;renderGallery();};
kind.onchange=()=>{pick.value=legacy[kind.value]||"";page=0;renderGallery();};
form.onsubmit=e=>{e.preventDefault();if(!lib.byId[pick.value]){status.textContent="Choose a flower before saving.";gallery.querySelector("button")?.focus();return;}
 try{const f=lib.byId[pick.value];keep(f.id,kind.value,nameInput.value.trim(),noteInput.value.trim());nameInput.value="";noteInput.value="";renderShelf();status.textContent=f.name+" kept. Find this moment in Your pressed flowers above.";}
 catch{status.textContent="This browser couldn’t save the flower.";}}
window.addEventListener("storage",e=>{if(e.key===KEY||e.key===null)renderShelf();});
window.addEventListener("hashchange",()=>{takeDraft();renderShelf();});window.addEventListener("pageshow",renderShelf);
renderShelf();renderGallery();takeDraft();
if((location.hash==="#flowers"&&view==="saved")||savedId)requestAnimationFrame(()=>{
 const memory=shelf.querySelector("details[open]");
 if(memory)jump(memory.querySelector("summary"));
});
if(view==="rest"||view==="dream")requestAnimationFrame(()=>el("press-a-flower").scrollIntoView({block:"start"}));
})();
