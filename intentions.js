(()=>{
"use strict";
const M=window.GardenIntentionModel,$=id=>document.getElementById(id),beds=$("plots"),editor=$("plot-editor"),status=$("plot-status"),warning=$("plot-storage-warning"),basket=$("harvest-list");
let storage;try{storage=window.localStorage;storage.getItem(M.KEY);}catch{storage=null;}
let state=M.load(storage),selected=null,mode="",forget=null;
warning.hidden=!!storage;
const node=(tag,text,attrs={})=>{
 const e=document.createElement(tag);
 if(text!=null)e.textContent=text;
 for(const [key,value] of Object.entries(attrs))e.setAttribute(key,value);
 return e;
};
const button=(text,fn,attrs={})=>{const e=node("button",text,{type:"button",...attrs});e.addEventListener("click",fn);return e;};
const announce=text=>{status.textContent=text;};
function save(action){
 const next=M.update(state,action);
 if(next===state)return false;
 state=next;
 try{storage.setItem(M.KEY,JSON.stringify(state));}catch{warning.hidden=false;}
 return true;
}
function art(p){
 let top="";
 const stage=p?.stage;
 if(stage===0)top='<ellipse cx="90" cy="84" rx="8" ry="4" fill="#f1c485"/><path d="M84 86q6-8 13-7" fill="none" stroke="#ffe4ae"/>';
 if(stage>=1){
  const fern=p.type==="fern";
  const end=stage===1?64:stage===2?42:25;
  top='<path d="M90 89 Q85 '+(end+22)+' 91 '+end+'" fill="none" stroke="'+(fern?"#adc5a9":"#97bc83")+'" stroke-width="3" stroke-linecap="round"/>';
  if(fern){
   top+='<path d="M91 '+end+'q10 -13 15 -3q2 7 -5 7q-5-1 -2-5" fill="none" stroke="#c4d0a9" stroke-width="2"/>';
   if(stage>=2)top+='<path d="M88 74Q72 49 54 45M89 79Q105 52 124 49" fill="none" stroke="#99b99b" stroke-width="2.6"/>';
   if(stage>=3)for(const [x,y,angle] of [[55,46,-50],[63,52,-36],[70,57,-28],[77,65,-14],[122,51,38],[113,56,29],[106,64,15],[99,72,12],[91,30,0],[90,40,0],[89,50,0],[88,59,0]]){
    top+='<g transform="translate('+x+' '+y+') rotate('+angle+')" fill="#c2d8b2"><path d="M0 6Q-11 2-10-5Q-3-6 0 6Q9-4 13-1Q10 5 0 6Z"/></g>';
   }
  }else{
   top+='<g fill="#8dab71" stroke="#bfd29c" stroke-width=".7"><path d="M88 79Q71 59 63 64Q68 77 88 79Z"/><path d="M89 75Q101 57 111 61Q109 72 89 75Z"/>';
   if(stage>=2)top+='<path d="M89 62Q75 43 67 45Q71 59 89 62Z"/><path d="M92 58Q107 41 116 44Q111 57 92 58Z"/>';
   top+='</g>';
   if(stage===3){
    const violet=p.type==="violet";
    const color=violet?"#c6a8ee":"#f4bc65",outline=violet?"#eecffd":"#ffe4a0",parts=violet?5:10;
    top+='<g transform="translate(91 24)" fill="'+color+'" stroke="'+outline+'" stroke-width=".7">';
    for(let i=0;i<parts;i++)top+='<ellipse transform="rotate('+(i*360/parts)+')" cx="0" cy="-9" rx="'+(violet?7:4)+'" ry="8"/>';
    top+='<circle r="5.2" fill="'+(violet?"#fce297":"#b9673d")+'" stroke="#f5d292"/></g>';
   }
  }
 }
 return '<svg aria-hidden="true" focusable="false" viewBox="0 0 180 124"><ellipse cx="90" cy="102" rx="72" ry="16" fill="#101b17" opacity=".58"/><path d="M21 88q7 16 69 19q62-3 69-19v12q-4 15-69 17q-65-2-69-17z" fill="#675e47" stroke="#a89a74"/><ellipse cx="90" cy="89" rx="69" ry="17" fill="#514234" stroke="#a9996e"/><ellipse cx="90" cy="87" rx="60" ry="12" fill="#463229"/><path d="M49 87q15-6 28-3m20 11q13 1 29-3m-78 4 13 1m61-12 13 1" fill="none" stroke="#a97d51" stroke-width="1.05" stroke-linecap="round"/><path d="M28 92l13 4m97-1 16-5m-88 15 12 2m23 1 14-3" fill="none" stroke="#91a373" stroke-width="2.5" stroke-linecap="round"/>'+top+'</svg>';
}
function renderBeds(){
 beds.replaceChildren();
 state.beds.forEach((p,i)=>{
  const n=i+1;
  const b=button(null,()=>open(i),{class:"plot-bed",id:"plot-"+n,"aria-expanded":String(i===selected),"aria-controls":"plot-editor",
   "aria-label":p?"Plot "+n+": "+p.name+", "+M.species[p.type].name+", "+M.species[p.type].stages[p.stage]:"Open plot "+n+"; plant an intention"});
  // Markup is assembled only from fixed drawing strings, never from visitor text.
  b.innerHTML=art(p);
  b.append(node("strong",p?p.name:"Open plot "+n),node("small",p?M.species[p.type].name+" · "+M.species[p.type].stages[p.stage]:"Choose a seed"));
  beds.append(b);
 });
}
function startEditor(title,sub){
 editor.hidden=false;
 editor.replaceChildren(node("p","Plot "+(selected+1),{class:"eyebrow"}),node("h3",title,{id:"plot-editor-title",tabindex:"-1"}));
 if(sub)editor.append(node("p",sub));
}
function focusEditor(){ $("plot-editor-title")?.focus(); }
function closeEditor(message){
 const last=selected;selected=null;mode="";editor.hidden=true;editor.replaceChildren();renderBeds();
 if(last!==null)$("plot-"+(last+1))?.focus();
 if(message)announce(message);
}
function open(i){
 selected=i;mode="";renderBeds();renderEditor();focusEditor();
}
function labelText(v){return v.trim();}
function inputForm(old){
 startEditor(old?"Edit your intention":"What will you plant here?",old?"Your plant and its growth stay as they are.":"Choose a name and a plant that feels right for what you want to tend.");
 const form=node("form"),name=node("input",null,{id:"intention-name",name:"name",type:"text",autocomplete:"off",maxlength:"160",required:"",placeholder:"Today I choose to…","aria-describedby":"plot-privacy"});
 if(old)name.value=old.name;
 name.addEventListener("input",()=>name.setCustomValidity(""));
 form.append(node("label","Your intention",{for:name.id}),name);
 if(!old){
  const group=node("fieldset"),row=node("div",null,{class:"seed-row"});
  group.append(node("legend","Choose a plant"));
  for(const [type,plant] of Object.entries(M.species)){
   const label=node("label",null,{class:"seed-option"}),radio=node("input",null,{type:"radio",name:"seed",value:type,required:""}),word=node("span",plant.name);
   word.append(node("small",plant.meaning));label.append(radio,word);row.append(label);
  }
  group.append(row);form.append(group);
 }
 const actions=node("div",null,{class:"actions"});
 actions.append(node("button",old?"Save intention name":"Plant this seed",{type:"submit",class:"button primary"}),button("Cancel",()=>{
  if(old){mode="";renderEditor();focusEditor();}else closeEditor();
 }));
 form.append(actions);
 form.addEventListener("submit",e=>{
  e.preventDefault();
  if(!labelText(name.value)){name.setCustomValidity("Put your intention into words first.");name.reportValidity();return;}
  const type=new FormData(form).get("seed");
  if(save({kind:old?"rename":"plant",name:name.value,type,bed:selected})){
   const p=state.beds[selected];mode="";renderBeds();renderEditor();focusEditor();
   announce(old?"Intention updated.":M.species[p.type].name+" planted. Return whenever you want to tend it.");
  }
 });
 editor.append(form);
}
function finish(p){
 const harvesting=mode==="harvest";
 startEditor(harvesting?"Harvest this intention?":"Release this intention?",harvesting?"Harvest marks what you’re ready to take forward. It opens this plot for another seed.":"You can let this intention go at any stage. The plot opens again and the Garden does not keep a record of it.");
 let keep=null;
 if(harvesting){
  const label=node("label",null,{class:"keep-harvest"});
  keep=node("input",null,{type:"checkbox"});
  if(state.basket.length>=M.limit)keep.disabled=true;
  label.append(keep,node("span",keep.disabled?"The basket is full. You can harvest without keeping a record.":"Keep its name and plant in my Harvest basket"));
  editor.append(label);
 }
 const actions=node("div",null,{class:"actions"});
 actions.append(button(harvesting?"Harvest and clear plot":"Release and clear plot",()=>{
  if(save({kind:harvesting?"harvest":"release",bed:selected,keep:!!keep?.checked,at:Date.now()})){
   renderBasket();
   if(keep?.checked)$("harvest-basket").open=true;
   closeEditor(harvesting?(keep?.checked?"Harvest kept in your basket. The plot is open.":"Harvested. The plot is open. No record was kept."):"Intention released. The plot is open.");
  }
 },harvesting?{class:"button primary"}:{"data-danger":""}),button("Keep growing",()=>{mode="";renderEditor();focusEditor();}));
 editor.append(actions);
}
function renderEditor(){
 const p=state.beds[selected];
 if(!p||mode==="edit"){inputForm(p);return;}
 if(mode==="release"||mode==="harvest"){finish(p);return;}
 const species=M.species[p.type];
 startEditor(p.name,species.name+" · "+species.stages[p.stage]);
 editor.append(node("p",p.stage===3?"Your plant is fully grown. Leave it here as long as you like, or choose what to do with it.":"Think of one way this intention has taken root. If it feels ready for a little growth, choose Tend this plant."));
 const actions=node("div",null,{class:"actions"});
 if(p.stage<3)actions.append(button("Tend this plant",()=>{
  if(save({kind:"tend",bed:selected})){
   renderBeds();renderEditor();
   const next=state.beds[selected];
   if(next.stage===3)focusEditor();else editor.querySelector(".primary")?.focus({preventScroll:true});
   announce(species.name+": "+species.stages[next.stage]+".");
  }
 },{class:"button primary"}));
 for(const [m,t] of [["edit","Edit intention"],["harvest","Harvest"],["release","Release"]])actions.append(button(t,()=>{mode=m;renderEditor();focusEditor();}));
 actions.append(button("Close",()=>closeEditor()));
 editor.append(actions);
}
function renderBasket(){
 basket.replaceChildren();$("basket-count").textContent="("+state.basket.length+")";
 if(!state.basket.length){basket.append(node("li","Your basket is empty."));return;}
 state.basket.forEach((p,i)=>{
  const li=node("li"),word=node("span"),d=new Date(p.at);
  word.append(node("strong",p.name),node("small",M.species[p.type].name+" · "+d.toLocaleDateString(undefined,{year:"numeric",month:"short",day:"numeric"})));
  li.append(word);
  if(forget===i)li.append(button("Delete this harvest",()=>{
   if(save({kind:"forget",index:i})){forget=null;renderBasket();$("basket-title").focus();announce("Harvest removed from this browser.");}
  },{"aria-label":"Confirm deletion of harvest: "+p.name}),button("Cancel",()=>{forget=null;renderBasket();basket.querySelector("button")?.focus();}));
  else li.append(button("Remove from basket",()=>{forget=i;renderBasket();basket.querySelector('button[aria-label^="Confirm deletion"]')?.focus();},{"aria-label":"Remove from basket: "+p.name}));
  basket.append(li);
 });
}
window.addEventListener("storage",e=>{if(e.key===M.KEY||e.key===null){state=M.load(storage);selected=null;mode="";forget=null;editor.hidden=true;editor.replaceChildren();renderBeds();renderBasket();announce("The plot was updated in another tab.");}});
renderBeds();renderBasket();
})();
