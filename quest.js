(()=>{"use strict";
const storageKey="garden-invitations-v1";
const catalog=[
 ["rest","Rest","A moment that asks nothing","Find the bench in Quiet Grove or take a pause wherever you are. There’s no minimum time.","map.html?from=quest#room-grove","Visit Quiet Grove"],
 ["notice","Curiosity","Notice one detail","Follow the path to the Labyrinth. Choose a turn because it catches your attention, whether or not you follow it all the way.","map.html?from=quest#room-labyrinth","Walk the Labyrinth"],
 ["keep","Reflection","Name a moment worth keeping","Visit the Reflection Pool. Notice one detail you’d like to carry with you. You can leave it unnamed, or choose to keep it.","map.html?from=quest#room-pool","Visit Reflection Pool"],
 ["root","Intention","Give one thought a place to root","Ask what would support you today. If you like, visit the Tree of Self and put that intention into a few words.","map.html?from=quest#room-self","Visit the Tree of Self"],
 ["dream","Imagination","Follow a dream fragment","Recall one image, color, or mood from a dream or a daydream. Explore what it means to you, if anything.","map.html?from=quest#room-moon","Visit Moon Garden"],
 ["learn","Learning","Find a phrase to carry","Look around the Wisdom Library and choose a free practice or prompt that speaks to you today.","map.html?from=quest#room-library","Visit Wisdom Library"],
 ["wonder","Exploration","Let a hunch stay a hunch","Try the Labyrinth’s symbol table and notice what you chose. You do not need to keep score or decide what it means.","map.html?from=quest#room-labyrinth","Visit the symbol table"]
];
const ids=new Set(catalog.map(c=>c[0]));
function dayKey(d){return [d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-");}
function ordinal(d){return Math.floor(Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())/86400000);}
function monday(d){const m=new Date(d.getFullYear(),d.getMonth(),d.getDate(),12);m.setDate(m.getDate()-((m.getDay()+6)%7));return m;}
function rotation(d){
 const m=monday(d),w=Math.floor(ordinal(m)/7),mod=(i,len)=>((i%len)+len)%len,choice=catalog.slice(1);
 return {day:dayKey(d),week:dayKey(m),date:d,m,daily:catalog[mod(ordinal(d),catalog.length)],weekly:[catalog[0],choice[mod(w,choice.length)],choice[mod(w+2,choice.length)]]};
}
function normalize(raw,r){
 const valid=(p,k,allowed)=>p&&p.key===k&&Array.isArray(p.done)?[...new Set(p.done.filter(i=>ids.has(i)&&allowed.includes(i)))]:[];
 return {day:{key:r.day,done:valid(raw?.day,r.day,[r.daily[0],"rest"])},week:{key:r.week,done:valid(raw?.week,r.week,r.weekly.map(a=>a[0]))}};
}
function toggle(raw,r,scope,id){
 const fresh=normalize(raw,r);
 if(scope!=="day"&&scope!=="week")return fresh;
 const allowed=scope==="day"?[r.daily[0],"rest"]:r.weekly.map(a=>a[0]);
 if(!allowed.includes(id))return fresh;
 const set=new Set(fresh[scope].done);if(set.has(id))set.delete(id);else set.add(id);
 fresh[scope].done=[...set];return fresh;
}
if(typeof module!=="undefined"&&module.exports)module.exports={catalog,dayKey,ordinal,monday,rotation,normalize,toggle};
if(typeof window!=="undefined")window.GardenQuestModel=Object.freeze({rotation,normalize});
if(typeof document==="undefined"||!document.getElementById("quest-status"))return;
const $=id=>document.getElementById(id),e=(tag,label,cl)=>{const el=document.createElement(tag);if(label!=null)el.textContent=label;if(cl)el.className=cl;return el;};
const dateLabel=date=>new Intl.DateTimeFormat(undefined,{day:"numeric",month:"long"}).format(date);
let raw={},sessionOnly=false,last="";
function read(){
 try{return JSON.parse(localStorage.getItem(storageKey)||"{}");}
 catch{sessionOnly=true;return raw;}
}
raw=read();
function status(msg){$("quest-status").textContent=msg+(sessionOnly?(msg?" ":"")+"Marks are temporary in this browser session.":"");}
function makeCard(scope,task,data){
 const [id,kind,title,description,href,linkText]=task,done=data[scope].done.includes(id);
 const card=e("article",null,"quest-card "+(scope==="day"?"daily":""));card.dataset.done=String(done);
 const header=e("header");header.append(e("p",kind,"quest-kicker"),e("h3",title));card.append(header,e("p",description));
 const buttons=e("div",null,"quest-actions"),link=e("a",linkText,"quest-button primary");link.href=href;
 const mark=e("button",done?"Completed · Undo":"Mark complete","quest-button");mark.type="button";mark.id="quest-"+scope+"-"+id;mark.setAttribute("aria-pressed",String(done));mark.setAttribute("aria-label",(done?"Undo mark for ":"Mark this moment: ")+title);
 mark.onclick=()=>{
   const now=rotation(new Date()),periodChanged=scope==="day"?now.day!==data.day.key:now.week!==data.week.key;
   if(periodChanged){render();status("New invitations are ready.");return;}
   if(!sessionOnly)raw=read();
   raw=toggle(raw,now,scope,id);
   try{if(!sessionOnly)localStorage.setItem(storageKey,JSON.stringify(raw));}
   catch{sessionOnly=true;}
   const on=raw[scope].done.includes(id);render();
   $(mark.id)?.focus({preventScroll:true});
   status(on?(id==="rest"?"A moment of rest is marked.":"Moment marked. You can leave it there."): "Mark removed.");
 };
 buttons.append(link,mark);card.append(buttons);return card;
}
function render(){
 const r=rotation(new Date()),d=normalize(raw,r);last=r.day+":"+r.week;
 $("today-date").textContent=dateLabel(r.date);$("week-date").textContent="Week of "+dateLabel(r.m);
 $("daily-progress").textContent=d.day.done.length?"Daily quest complete":"Choose one way to complete it";
 $("weekly-progress").textContent=d.week.done.length?"Weekly quest complete":"Choose one way to complete it";
 $("daily-card").classList.add("quest-grid");
 $("daily-card").replaceChildren(makeCard("day",r.daily,d),...(r.daily[0]!=="rest"?[makeCard("day",catalog[0],d)]:[]));
 $("weekly-cards").replaceChildren(...r.weekly.map(t=>makeCard("week",t,d)));
}
function refresh(){
 const r=rotation(new Date());if(r.day+":"+r.week===last)return;
 if(!sessionOnly)raw=read();
 render();status("New invitations are ready.");
}
window.addEventListener("storage",evt=>{if(evt.key===storageKey||evt.key===null){raw=read();render();}});
window.addEventListener("pageshow",refresh);
document.addEventListener("visibilitychange",()=>{if(!document.hidden)refresh();});
window.setInterval(refresh,60000);render();if(sessionOnly)status("");
})();
