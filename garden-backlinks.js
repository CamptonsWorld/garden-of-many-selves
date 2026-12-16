(()=>{
"use strict";
const from=new URLSearchParams(location.search),atlas="atlas.html#atlas-features";
if(from.get("from")==="atlas"){
 const plot=document.getElementById("intention-back");
 if(plot)plot.href=atlas;
 const quests=document.getElementById("quest-atlas-back");
 if(quests)quests.hidden=false;
 const grove=document.getElementById("back-action");
 if(grove){
  const back=document.createElement("a");back.id="grove-atlas-back";back.href=atlas;back.className="quiet-link";back.textContent="Back";grove.before(back);
  document.body.classList.add("grove-from-atlas");
 }
}
if(window.parent!==window&&from.get("embed")==="1")document.body.classList.add("inside-grove");
})();
