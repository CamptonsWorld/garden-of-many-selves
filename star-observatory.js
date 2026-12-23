(()=>{
"use strict";
const $=id=>document.getElementById(id),model=window.GardenStarChart,astro=window.Astronomy;
const normal=s=>String(s).normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().trim();
const notesKey="garden-star-observations-v1";
const search=$("place-search"),select=$("place-match"),status=$("chart-status"),panel=$("chart-results");
const fields=["birth-date","birth-time","birth-latitude","birth-longitude","birth-zone"];
let cache=null, pending=null, searchRequest=0, display=[], draftPrompt="";
const make=(tag,txt,css)=>{const n=document.createElement(tag);if(txt)n.textContent=txt;if(css)n.className=css;return n;};
const option=(value,label)=>{const o=make("option",label);o.value=value;return o;};
if(typeof Intl.supportedValuesOf==="function")for(const zone of Intl.supportedValuesOf("timeZone"))$("birth-zones").append(option(zone,zone));
$("birth-zones").append(option("UTC","UTC"));
$("birth-date").max=new Date().toISOString().slice(0,10);
async function cityIndex(){
 if(cache)return cache;
 if(!pending)pending=fetch("vendor/geonames-places.json",{credentials:"same-origin"}).then(r=>{
  if(!r.ok)throw Error("City list unavailable.");
  return r.json();
 }).then(rows=>cache=rows.map(row=>({row,n:normal(row[0]),full:normal(row[0]+" "+row[1]+" "+row[2]+" "+row[6])}))).catch(e=>{pending=null;throw e;});
 return pending;
}
function resetFold(){
 $("clock-choice-wrap").hidden=true;
 $("clock-choice").replaceChildren(option("","Choose the recorded offset"));
 panel.hidden=true;status.textContent="";
}
search.addEventListener("input",async()=>{
 const generation=++searchRequest,q=normal(search.value);
 display=[];select.replaceChildren(option("","Choose a place"));resetFold();
 if(q.length<2){$("place-status").textContent=q?"Enter at least two letters.":"";return;}
 $("place-status").textContent="Finding places in the local city list…";
 try{
  const cities=await cityIndex();
  if(generation!==searchRequest)return;
  const terms=q.split(/\s+|,/).filter(Boolean),found=cities.filter(city=>terms.every(term=>city.full.includes(term))).sort((a,b)=>Number(b.n===q)-Number(a.n===q)||Number(b.n.startsWith(q))-Number(a.n.startsWith(q)));
  display=found.slice(0,16).map(c=>c.row);
  display.forEach((row,i)=>select.append(option(String(i),[row[0],row[1],row[2]].filter(Boolean).join(", "))));
  $("place-status").textContent=display.length?(found.length>display.length?"Showing the first 16 matches. Add a region to narrow down.":"Choose the city and region that match."):
   "No match. Try a nearby city in the same time zone or enter the coordinates below.";
 }catch{
  if(generation===searchRequest)$("place-status").textContent="The city list couldn’t open. You can still enter coordinates and a time zone below.";
 }
});
select.addEventListener("change",resetFold);
for(const id of fields)$(id).addEventListener("input",resetFold);
$("time-unknown").addEventListener("change",()=>{$("birth-time").disabled=$("time-unknown").checked;resetFold();});
function birthplace(){
 const lat=$("birth-latitude").value,lon=$("birth-longitude").value,zone=$("birth-zone").value.trim();
 if(lat||lon||zone){
  if(!lat||!lon||!zone||!Number.isFinite(Number(lat))||!Number.isFinite(Number(lon))||Math.abs(Number(lat))>90||Math.abs(Number(lon))>180)throw RangeError("Enter all three manual fields: valid latitude, longitude, and a time zone.");
  return {lat:Number(lat),lon:Number(lon),zone};
 }
 const found=select.value!==""?display[Number(select.value)]:null;
 if(!found)throw RangeError("Choose the birthplace from the city results, or enter coordinates and a time zone.");
 return {lat:found[3],lon:found[4],zone:found[5]};
}
const roles={
 sun:["Sun","In astrology, a lens on identity and what helps you feel most like yourself."],
 moon:["Moon","A lens on comfort, feelings, and what helps you feel supported."],
 rising:["Rising","The part of the zodiac rising in the east; a lens on how you meet what’s new."]
};
function card(key,position,choices,roundedLocation){
 const [label,description]=roles[key],box=make("article","","placement-card");
 const signs=position?[position.sign]:choices||[];
 const shown=position?position.sign+" · "+position.degree.toFixed(1)+"°":signs.length?signs.join(" or "):"Not calculated";
 box.append(make("h3",label),make("p",shown,"place-sign"),make("p",description));
 for(const sign of signs){
  const entry=window.GardenZodiacPrompts?.find(x=>x[0]===sign);
  if(!entry)continue;
  const prompt=entry[key==="moon"?4:3];
  const line=make("p",prompt,"placement-prompt");box.append(line);
  const go=make("button","Take this question to Notes");go.type="button";
  go.addEventListener("click",()=>{setPrompt(label+" · "+sign,prompt);$("notes-title").focus({preventScroll:true});$("observation-notes").scrollIntoView({block:"start"});});
  box.append(go);
 }
 if(!signs.length)box.append(make("p",roundedLocation?"The eastern intersection is indeterminate at these inputs.":"A birth time is needed for a rising sign."));
 return box;
}
$("birth-form").addEventListener("submit",event=>{
 event.preventDefault();status.textContent="";panel.hidden=true;
 if(!model||!astro){status.textContent="The chart calculator didn’t load. You can still use the wheel and Notes.";return;}
 try{
  const date=$("birth-date").value,time=$("birth-time").value,unknown=$("time-unknown").checked,place=birthplace();
  if(!date||date>$("birth-date").max)throw RangeError("Enter a birth date between 1900 and today.");
  const target=$("result-placements");target.replaceChildren();
  if(unknown){
   const result=model.signsForLocalDay(astro,date,place.zone);
   target.append(card("sun",null,result.sun),card("moon",null,result.moon),card("rising",null,[]));
   $("result-explanation").textContent="Birth time unknown. These are the possible Sun and Moon signs for that local date; no rising sign or degrees are shown.";
  }else{
   if(!time)throw RangeError("Enter the local birth time, or select ‘I don’t know my birth time.’");
   const instants=model.wallTimeChoices(date,time,place.zone);
   if(!instants.length)throw RangeError("That local time did not occur in this time zone, usually because the clocks jumped. Check the recorded time or use the unknown-time option.");
   let selected=instants[0];
   if(instants.length>1){
    const wrap=$("clock-choice-wrap"),clock=$("clock-choice");
    if(wrap.hidden){
      clock.replaceChildren(option("","Choose the recorded offset"),...instants.map((v,i)=>option(String(i),model.offsetLabel(v.offset)+(i===0?" · first occurrence":" · second occurrence"))));wrap.hidden=false;
    }
    if(clock.value===""){status.textContent="Choose the recorded time-zone offset before calculating. If you don’t know it, you can request the date-only view.";clock.focus();return;}
    selected=instants[Number(clock.value)];
   }
   const result=model.calculate(astro,selected.stamp,place.lat,place.lon);
   target.append(card("sun",result.sun),card("moon",result.moon),card("rising",result.rising,[],!result.rising));
   $("result-explanation").textContent="The positions use the local time and place you selected ("+place.zone+", "+model.offsetLabel(selected.offset)+"). Pick a question that feels worth exploring.";
  }
  panel.hidden=false;$("chart-result-title").focus({preventScroll:true});panel.scrollIntoView({block:"start"}); 
 }catch(error){
  status.textContent=error instanceof RangeError?error.message:"The chart could not be calculated from those details. Check the date and place, or explore the wheel below.";
 }
});
$("clear-chart").addEventListener("click",()=>{
 $("birth-form").reset();$("birth-time").disabled=false;
 searchRequest++;display=[];select.replaceChildren(option("","Search first"));$("place-status").textContent="";
 resetFold();$("result-placements").replaceChildren();$("result-explanation").textContent="";status.textContent="Birth details cleared.";$("birth-date").focus();
});
function setPrompt(topic,prompt){
 draftPrompt=String(topic).slice(0,75);
 $("note-prompt").textContent=topic+": "+prompt;
 $("note-prompt").hidden=false;
}
window.GardenObservations={choosePrompt:setPrompt};
const notes=$("saved-notes"),noteText=$("note-text"),noteStatus=$("notes-status");
function loadNotes(){
 const rows=JSON.parse(localStorage.getItem(notesKey)||"[]");
 if(!Array.isArray(rows))throw Error("Invalid notes");
 return rows.filter(x=>typeof x?.id==="string"&&typeof x.text==="string"&&typeof x.date==="string"&&Number.isFinite(Date.parse(x.date))).slice(0,40);
}
function renderNotes(){
 notes.replaceChildren();
 let rows;try{rows=loadNotes();}catch{notes.append(make("li","This browser couldn’t open saved notes."));return;}
 for(const row of rows){
  const item=make("li",""),heading=make("strong",[row.topic,new Intl.DateTimeFormat(undefined,{dateStyle:"medium"}).format(new Date(row.date))].filter(Boolean).join(" · "));
  const remove=make("button","Remove note");remove.type="button";
  remove.onclick=()=>{
   if(!confirm("Remove this observation from this browser?"))return;
   try{localStorage.setItem(notesKey,JSON.stringify(loadNotes().filter(n=>n.id!==row.id)));renderNotes();noteStatus.textContent="Note removed.";noteText.focus();}
   catch{noteStatus.textContent="This browser couldn’t remove the note.";}
  };
  item.append(heading,make("p",row.text),remove);notes.append(item);
 }
}
$("notes-form").addEventListener("submit",event=>{
 event.preventDefault();
 const text=noteText.value.trim().slice(0,1200);
 if(!text){noteStatus.textContent="Write a few words first, or keep exploring.";noteText.focus();return;}
 try{
  const rows=loadNotes();
  if(rows.length>=40){noteStatus.textContent="This browser has 40 Observation Notes. Remove one before adding another.";return;}
  rows.unshift({id:crypto.randomUUID(),text,date:new Date().toISOString(),topic:draftPrompt});localStorage.setItem(notesKey,JSON.stringify(rows));noteText.value="";
  draftPrompt="";$("note-prompt").hidden=true;noteStatus.textContent="Observation saved on this browser only.";renderNotes();
 }catch{noteStatus.textContent="This browser couldn’t save the note. Your text is still here.";}
});
window.addEventListener("storage",e=>{if(e.key===notesKey||e.key===null)renderNotes();});
window.addEventListener("pageshow",event=>{if(event.persisted)$("clear-chart").click();});
function prepareAnchor(){if(location.hash==="#zodiac-wheel-section")$("zodiac-wheel-section").open=true;}
window.addEventListener("hashchange",prepareAnchor);prepareAnchor();renderNotes();
})();

if(new URLSearchParams(location.search).get("from")==="sky"){
 const skyReturn=document.getElementById("amanda-return");
 skyReturn.href="world/observatory.html";
 skyReturn.textContent="Return to the 3D Observatory";
}
if(new URLSearchParams(location.search).get("from")==="gate"){
 const gateReturn=document.getElementById("amanda-return");
 gateReturn.href="map.html#arrive-intuition";
 gateReturn.textContent="Back to the Midnight Gate";
}
