(()=>{
 const el=id=>document.getElementById(id);
 const scenes={
  aerial:["The Cove · Wisteria path","The Cove","A wisteria-lined path ends at a low table by the water. There are flowers, tea, and one lantern.","A wisteria garden curls around a sheltered turquoise cove.",["Follow the wisteria","#path"]],
  path:["The lantern path","Through the wisteria","The trees part just enough for a glimpse of the sea. Can you find the lantern waiting at the end of the path?","A flower-lined path leads toward a circle of seats by the sea.",["Walk down to the water","#room"],["Look out over the Cove","#aerial"]],
  room:["Tea by the water","A seat for you","There is no need to speak when you arrive. Take a seat anywhere there is room.","A round stone table set for tea beneath a tree in bloom.",["Join the circle","#circle"],["Follow the path back","#path"]],
  circle:["The Cove Community","The quiet circle","Picture yourself here with kind company. This is a quiet moment of your own.","A ring of cushions and a lantern, seen from the branches above."]
 };
 const choices=[
  ["Settle by the water","You can watch the water before you say a word."],
  ["Pass the tea","Picture offering the next cup to someone in the circle."],
  ["Set an intention","What would you like to make room for this week? A quiet answer is enough."],
  ["Close the circle","Leave the lantern where it is. You can come back any time."]
 ];
 function show(focus){
  const hash=location.hash.slice(1),id=Object.hasOwn(scenes,hash)?hash:"aerial";
  const [chapter,name,invitation,alt,...paths]=scenes[id];
  el("water").src=id==="circle"?"art/cove-circle.webp":"art/cove-tea-"+id+".webp";el("water").alt=alt;
  for(const [key,value] of Object.entries({chapter,name,invitation,answer:""}))el(key).textContent=value;
  const steps=el("steps");steps.replaceChildren();
  if(id==="circle"){
   for(const [label,words] of choices){
    const b=document.createElement("button");b.type="button";b.textContent=label;b.setAttribute("aria-pressed","false");
    b.onclick=()=>{
     for(const btn of steps.querySelectorAll("button"))btn.setAttribute("aria-pressed",String(b===btn));
     el("answer").textContent=words;el("answer").scrollIntoView({block:"nearest"});
    };
    steps.append(b);
   }
   paths.push(["Return to the table","#room"]);
  }
  for(const [label,href] of paths){const a=document.createElement("a");a.href=href;a.textContent=label;steps.append(a)}
  if(focus){el("name").focus({preventScroll:true});scrollTo(0,0)}
 }
 addEventListener("hashchange",()=>show(true));show(false);
})();
