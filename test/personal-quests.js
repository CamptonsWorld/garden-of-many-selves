(()=>{"use strict";
const KEY="garden-personal-quests-v1",MAX=150;
const kinds=["Quest","Note"],moments=["Rest","Reflection","Growth","Healing","Something else"];
const allowedSource=/^explore\.html#(?:daily(?:\/\d{4}-\d{2}-\d{2}\/(?:dawn|dusk))?|moon|sun|crypt(?:\/book-(?:boundaries|old-rules|hidden-self))?|pool)$/;
function record(o){
 if(!o||typeof o!=="object"||!/^pq-[A-Za-z0-9-]{10,80}$/.test(o.id||""))return null;
 const t=(s,n)=>typeof s==="string"?s.trim().slice(0,n):"";
 const title=t(o.title,100);if(!title||!kinds.includes(o.kind))return null;
 const checked=["open","done"].includes(o.status)?o.status:"open";
 const src=o.source&&allowedSource.test(o.source.href||"")?{href:o.source.href,label:t(o.source.label,120)}:null;
 const date=(d)=>typeof d==="string"&&/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(d)?d:"";
 return {id:o.id,title,kind:o.kind,theme:moments.includes(o.theme)?o.theme:"Something else",note:t(o.note,2500),status:o.kind==="Note"?"open":checked,source:src,created:date(o.created),updated:date(o.updated),completed:o.kind==="Quest"&&checked==="done"?date(o.completed):""};
}
function parse(raw){
 if(raw===null)return [];
 const data=JSON.parse(raw);
 if(!Array.isArray(data)||data.length>MAX)throw Error("The local notebook could not be read.");
 const list=data.map(record);
 if(list.some(r=>!r)||new Set(list.map(r=>r.id)).size!==list.length)throw Error("The local notebook could not be read.");
 return list;
}
function mutate(list,action,o,now,idFactory){
 const old=list.find(r=>r.id===o?.id);
 if(action==="delete")return old?list.filter(r=>r.id!==old.id):list;
 if(action==="toggle"){
  if(!old||old.kind!=="Quest")return list;
  const done=old.status!=="done";
  return list.map(r=>r.id===old.id?{...r,status:done?"done":"open",updated:now,completed:done?now:""}:r);
 }
 if(action!=="save")return list;
 if(o.id&&!old)throw Error("This item has changed in another tab. Close the editor and reopen it.");
 if(!old&&list.length>=MAX)throw Error("Your notebook has 150 items. Remove one before adding another.");
 const id=old?.id??idFactory();
 const next=record({...o,id,created:old?.created??now,updated:now,status:old?.status??"open",completed:old?.completed??"",source:old?.source??o.source});
 if(!next)throw Error("Give the item a title and choose a valid type.");
 return old?list.map(r=>r.id===id?next:r):[next,...list];
}
if(typeof module!=="undefined"&&module.exports)module.exports={KEY,record,parse,mutate,allowedSource};
if(typeof document==="undefined")return;
const $=id=>document.getElementById(id),el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!=null)n.textContent=text;if(cls)n.className=cls;return n;};
const b=(txt,fn)=>{const n=el("button",txt,"pq-button");n.type="button";n.onclick=fn;return n;};
const a=(txt,href)=>{const n=el("a",txt,"pq-button");n.href=href;return n;};
const read=()=>parse(localStorage.getItem(KEY));
const newId=()=> "pq-"+(window.crypto?.randomUUID?.()??(Date.now().toString(36)+Math.random().toString(36).slice(2)));
const board=$("my-quests")??null,notice=el("p",null,"pq-live"),dialog=el("dialog",null,"pq-dialog");
notice.setAttribute("role","status");notice.classList.add("pq-global-status");notice.hidden=true;document.body.append(notice);
dialog.setAttribute("aria-labelledby","pq-editor-title");
dialog.innerHTML='<form class="pq-form"><h2 id="pq-editor-title"></h2><p class="pq-hint">This notebook stays in this browser. Nothing is sent to the Garden or copied from your journal.</p><label>Title <input name="title" required maxlength="100"></label><div class="pq-fields"><label>Type <select name="kind"><option>Quest</option><option>Note</option></select></label><label>Kind of moment <select name="theme"><option>Rest</option><option>Reflection</option><option>Growth</option><option>Healing</option><option>Something else</option></select></label></div><label>Optional note <textarea name="note" rows="4" maxlength="2500" placeholder="A small next step, something you noticed, or what you want to remember."></textarea></label><p class="pq-origin"></p><p class="pq-error" role="status"></p><div class="pq-actions"><button class="pq-button pq-primary" type="submit">Save on this device</button><button class="pq-button" type="button" data-pq-cancel>Cancel</button></div></form>';
document.body.append(dialog);
const form=dialog.querySelector("form"),error=dialog.querySelector(".pq-error"),origin=dialog.querySelector(".pq-origin"),field=k=>form.elements.namedItem(k);
let editing=null,selectedSource=null,trigger=null;
function open(e,{item=null,source=null,title="",theme="Reflection",kind="Quest"}={}){
 trigger=e?.currentTarget??document.activeElement;
 editing=item?.id??null;selectedSource=item?.source??source;
 form.reset();error.textContent="";$("pq-editor-title").textContent=item?"Edit your "+item.kind.toLowerCase():"A moment of your own";
 field("title").value=item?.title??title;field("theme").value=item?.theme??theme;field("kind").value=item?.kind??kind;field("note").value=item?.note??"";
 origin.textContent=selectedSource?"Linked from "+selectedSource.label+". Its text stays in your journal.":"";
 dialog.showModal();field("title").focus();
}
dialog.querySelector("[data-pq-cancel]").onclick=()=>dialog.close();
dialog.addEventListener("close",()=>{form.reset();editing=null;selectedSource=null;if(trigger?.isConnected)trigger.focus({preventScroll:true});});
function announce(txt,withLink=false){
 if(withLink&&trigger?.isConnected)trigger.parentElement.after(notice);
 notice.replaceChildren(document.createTextNode(txt));
 if(withLink)notice.append(document.createTextNode(" "),a("Open my quests and notes","quests.html#my-quests"));
 notice.hidden=false;
}
function write(action,o){
 const current=read(),next=mutate(current,action,o,new Date().toISOString(),newId);
 localStorage.setItem(KEY,JSON.stringify(next));return next;
}
form.addEventListener("submit",e=>{
 e.preventDefault();
 try{
  write("save",{...Object.fromEntries(new FormData(form)),id:editing,source:selectedSource});
  const name=field("kind").value;dialog.close();render();announce(name+" saved on this device.",!board);
 }catch(err){error.textContent=err instanceof Error&&err.message?err.message:"Your browser did not save this item.";}
});
let entries,filter;
if(board){
 board.innerHTML='<p class="pq-label">Personal notebook · optional</p><h2>My quests and notes</h2><p>Set a gentle next step or keep a note without making it a task. There are no deadlines, streaks or rewards. Rest and changing your mind count.</p><div class="pq-actions" id="pq-board-actions"></div><label class="pq-filter">Show <select><option value="all">Everything</option><option value="open">Open quests</option><option value="done">Completed quests</option><option value="note">Notes</option></select></label><div class="pq-records" aria-label="Your local quests and notes"></div><p class="pq-hint">Browser-only prototype: records don’t sync, aren’t encrypted, and may be lost if browser data is cleared. On a shared device, leave out details you don’t want others to see.</p>';
 const actions=$("pq-board-actions");
 actions.append(b("Create a quest",e=>open(e,{theme:"Something else"})),b("Add a note",e=>open(e,{kind:"Note",theme:"Something else"})));
 entries=board.querySelector(".pq-records");filter=board.querySelector("select");filter.onchange=render;board.after(notice);
}
function render(){
 if(!entries)return;
 entries.replaceChildren();
 try{
  const items=read().sort((x,y)=>y.updated.localeCompare(x.updated)).filter(r=>filter.value==="all"||(filter.value==="note"?r.kind==="Note":r.kind==="Quest"&&r.status===filter.value));
  if(!items.length){entries.append(el("p",filter.value==="all"?"Nothing saved yet. You can start here, or from a Garden journal prompt.":"No items in this view.","pq-empty"));return;}
  for(const r of items){
   const card=el("article",null,"pq-record");card.id=r.id;
   card.append(el("p",r.kind+" · "+r.theme+(r.status==="done"?" · Completed":""),"pq-label"),el("h3",r.title));
   if(r.note)card.append(el("p",r.note,"pq-text"));
   if(r.source?.label)card.append(a("Return to "+r.source.label,r.source.href));
   if(r.completed){const d=new Date(r.completed);if(!Number.isNaN(d.getTime()))card.append(el("p","Marked complete "+new Intl.DateTimeFormat(undefined,{dateStyle:"medium"}).format(d),"pq-hint"));}
   const actions=el("div",null,"pq-actions");
   if(r.kind==="Quest")actions.append(b(r.status==="done"?"Reopen":"Mark complete",()=>{try{write("toggle",r);render();document.getElementById(r.id)?.querySelector("button")?.focus();announce(r.status==="done"?"Quest reopened.":"Quest marked complete. No next step required.");}catch{announce("The change wasn’t saved.");}}));
   actions.append(b("Edit",e=>open(e,{item:r})),b("Delete",()=>{
    if(!confirm("Delete this "+r.kind.toLowerCase()+" from this browser? The linked journal or reflection will not change."))return;
    try{write("delete",r);render();$("pq-board-actions").querySelector("button").focus();announce(r.kind+" removed. Linked journal and reflection records are unchanged.");}catch{announce("The item couldn’t be removed.");}
   }));
   card.append(actions);entries.append(card);
  }
 }catch{entries.append(el("p","The notebook couldn’t be read. Nothing has been overwritten.","pq-empty"));}
}
function attach(anchor,label,sourceFn,title,theme){
 if(!anchor)return;
 const wrap=el("div",null,"pq-actions pq-source-actions");
 wrap.append(b(label,e=>open(e,{source:sourceFn(),title,theme})),b("Keep a note",e=>open(e,{source:sourceFn(),kind:"Note",theme})),a("My quests and notes","quests.html#my-quests"));
 anchor.after(wrap);
}
const source=(where,label)=>({href:"explore.html#"+where,label});
const daySource=()=>{
 const date=$("dailyDate")?.value,phase=$("daily")?.dataset.phase;
 return /^\d{4}-\d\d-\d\d$/.test(date||"")&&/^(dawn|dusk)$/.test(phase||"")?source("daily/"+date+"/"+phase,(phase==="dawn"?"Dawn":"Dusk")+" reflection · "+date):source("daily","Daily Tending");
};
attach($("dailyPrompt"),"Turn this prompt or reflection into a quest",daySource,"","Reflection");
attach($("dreamPrompt"),"Turn this prompt into a quest",()=>source("moon","Moon Garden"),"","Reflection");
attach($("sunPrompt"),"Turn this prompt into a quest",()=>source("sun","Sun Terrace"),"","Growth");
attach($("shadowPrompt"),"Turn this prompt into a quest",()=>{const key=$("shadowTopic")?.value,book=window.GardenShadowBooks?.[key];return book?source("crypt/"+key,book.title):source("crypt","The Shadow Crypt");},"","Growth");
attach($("poolSave"),"Make a quest from this moment",()=>source("pool","Reflection Pool"),"","Healing");
const pool=$("poolHistory");
if(pool){
 const rows=()=>{
  for(const row of pool.querySelectorAll(".pool-entry")){
   if(row.querySelector("[data-pq-linked]"))continue;
   const link=[...row.querySelectorAll("a[href]")].find(a=>/^#daily\/\d{4}-\d\d-\d\d\/(?:dawn|dusk)$/.test(a.getAttribute("href")||"")),head=row.querySelector("strong");
   const src=link?{href:"explore.html"+link.getAttribute("href"),label:(head?.textContent||"Daily Tending").slice(0,82)}:source("pool","Reflection Pool");
   const action=b("Make a quest from this moment",e=>open(e,{source:src,theme:"Healing"}));action.dataset.pqLinked="1";const actions=el("div",null,"pq-actions");actions.append(action,b("Keep a note about this moment",e=>open(e,{source:src,kind:"Note",theme:"Reflection"})));row.append(actions);
  }
 };
 rows();new MutationObserver(rows).observe(pool,{childList:true,subtree:true});
}
window.addEventListener("pageshow",render);window.addEventListener("storage",e=>{if(e.key===KEY||e.key===null)render();});render();
})();
