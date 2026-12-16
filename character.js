(()=>{
"use strict";
const KEY="garden-character-v1",signs=["Aries","Taurus","Gemini","Cancer","Leo","Virgo","Libra","Scorpio","Sagittarius","Capricorn","Aquarius","Pisces"];
const herbs=["English lavender","German chamomile","Peppermint","Rosemary","Lemon balm","Basil","Thyme","Violet"];
const tarot=["The Fool","The Magician","The High Priestess","The Empress","The Emperor","The Hierophant","The Lovers","The Chariot","Strength","The Hermit","Wheel of Fortune","Justice","The Hanged Man","Death","Temperance","The Devil","The Tower","The Star","The Moon","The Sun","Judgement","The World"];
const places=new Set(["pool","intuition","labyrinth","sun","grove","self","moon","library","water","oracle","crypt"]);
const txt=(v,n)=>typeof v==="string"?v.trim().slice(0,n):"";
const choice=(v,list)=>list.includes(v)?v:"";
function normalizeCharacter(v){
 return {name:txt(v?.name,38),chapter:txt(v?.chapter,65),guide:txt(v?.guide,38),sun:choice(v?.sun,signs),moon:choice(v?.moon,signs),rising:choice(v?.rising,signs),herb:choice(v?.herb,herbs),tarot:choice(v?.tarot,tarot)};
}
function earned({visits,flowers,personal,period}){
 const list=[];
 if(Array.isArray(visits)&&visits.some(x=>places.has(x)))list.push(["✦","First Footstep","Entered a Garden space."]);
 const kept=Array.isArray(flowers)?flowers.filter(x=>x&&typeof x.id==="string"&&Number.isFinite(Date.parse(x.date))):[];
 if(kept.length)list.push(["✿","A Moment Kept","Pressed a flower in the Herbarium."]);
 if(kept.some(x=>x.type==="rest"))list.push(["☾","Rest Matters","Kept a flower for slowing down."]);
 if(Array.isArray(personal)&&personal.some(x=>x?.kind==="Quest"&&x.status==="done"))list.push(["◇","A Quest of My Own","Marked a personal quest complete."]);
 if(period?.day?.done?.length)list.push(["☀","Daily Invitation","Marked a quest for today."]);
 if(period?.week?.done?.length)list.push(["◈","Weekly Invitation","Marked a quest for this week."]);
 return list;
}
if(typeof module!=="undefined"&&module.exports)module.exports={normalizeCharacter,earned};
if(typeof document==="undefined")return;
const $=id=>document.getElementById(id);
const fields=["name","chapter","guide","sun","moon","rising","herb","tarot"];
for(const [field,list] of [["sun",signs],["moon",signs],["rising",signs],["herb",herbs],["tarot",tarot]])for(const text of list){
 const option=document.createElement("option");option.value=text;option.textContent=text;$("field-"+field).append(option);
}
function read(key,fallback){
 try{const val=localStorage.getItem(key);return val===null?fallback:JSON.parse(val);}catch{return fallback;}
}
let model=normalizeCharacter(read(KEY,{})), hasProfile=!!read(KEY,null);
function setOptional(id,value){const node=$(id);node.hidden=!value;node.textContent=value;}
function renderProfile(){
 setOptional("display-name",model.name);
 setOptional("display-chapter",model.chapter);
 $("slot-astrology").textContent=[["Sun",model.sun],["Moon",model.moon],["Rising",model.rising]].filter(([,v])=>v).map(([a,b])=>a+" · "+b).join("\n")||"Not chosen";
 for(const key of ["guide","herb","tarot"])$("slot-"+key).textContent=model[key]||"Not chosen";
 for(const key of fields)$("field-"+key).value=model[key];
 $("clear-character").hidden=!hasProfile;
 $("character-edit-link").textContent=hasProfile?"Edit my page":"Make my page";
}
function node(tag,text,cls){const n=document.createElement(tag);n.textContent=text;if(cls)n.className=cls;return n;}
function renderBadges(){
 const q=window.GardenQuestModel;
 const state={visits:read("garden-visited-places-v1",[]),flowers:read("garden-flower-keepsakes-v1",[]),personal:read("garden-personal-quests-v1",[]),period:q?.normalize(read("garden-invitations-v1",{}),q.rotation(new Date()))};
 const badges=earned(state);$("no-badges").hidden=!!badges.length;
 const ul=$("badges");ul.replaceChildren();
 for(const [symbol,name,why] of badges){const li=node("li",""),icon=node("span",symbol,"badge-symbol");icon.setAttribute("aria-hidden","true");li.append(icon,node("strong",name),node("p",why));ul.append(li);}
}
$("character-edit-link").addEventListener("click",()=>{$("edit-profile").open=true;$("edit-profile").querySelector("summary").focus({preventScroll:true});});
if(location.hash==="#edit-profile")$("edit-profile").open=true;
$("character-form").addEventListener("submit",event=>{
 event.preventDefault();const next=normalizeCharacter(Object.fromEntries(new FormData(event.currentTarget)));
 try{localStorage.setItem(KEY,JSON.stringify(next));}catch{$("character-status").textContent="This browser couldn’t save your page. The fields are still here.";return;}
 hasProfile=true;model=next;renderProfile();$("character-status").textContent="Character page saved in this browser.";
});
$("clear-character").onclick=()=>{
 if(!confirm("Clear the character choices in this browser? Your quests, journal, flowers, and badges will stay."))return;
 try{localStorage.removeItem(KEY);}catch{$("character-status").textContent="This browser couldn’t clear your page.";return;}
 hasProfile=false;model=normalizeCharacter({});renderProfile();$("character-status").textContent="Character choices cleared. Your other Garden saves were not changed.";$("field-name").focus();
};
const refresh=()=>{model=normalizeCharacter(read(KEY,{}));hasProfile=!!read(KEY,null);renderProfile();renderBadges();};
window.addEventListener("pageshow",()=>{renderBadges();});
window.addEventListener("storage",event=>{if(event.key===KEY||event.key===null)refresh();else renderBadges();});
document.addEventListener("visibilitychange",()=>{if(!document.hidden)renderBadges();});
renderProfile();renderBadges();
})();
