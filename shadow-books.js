(()=>{
"use strict";
const books={
 "book-boundaries":{title:"The Book of Boundaries",preview:"Notice where a yes might be covering a no.",prompt:"Think of a small, recent moment when you agreed before checking what you wanted. What would a kind, honest no or not yet sound like?"},
 "book-old-rules":{title:"The Book of Old Rules",preview:"Revisit a rule you learned that may not fit anymore.",prompt:"Finish the sentence: ‘I learned I had to ___ to be accepted.’ You don’t have to tell the story behind it. What gentler rule would you choose today?"},
 "book-hidden-self":{title:"The Book of the Hidden Self",preview:"Make room for a part of you that stays out of sight.",prompt:"Choose a side of yourself you rarely show. What might it want you to notice? Name one low-pressure way to give it a little room."}
};
window.GardenShadowBooks=Object.freeze(books);
const select=document.getElementById("shadowTopic"), output=document.getElementById("shadowPrompt");
if(!select||!output)return;
for(const [key,data] of Object.entries(books)){
 const option=document.createElement("option");
 option.value=key;option.textContent=data.title;select.append(option);
}
select.addEventListener("change",()=>{if(Object.hasOwn(books,select.value))output.textContent=books[select.value].prompt;});
function fromRoute(){
 const m=location.hash.match(/^#crypt\/(book-[a-z-]+)$/);
 if(m&&Object.hasOwn(books,m[1])){select.value=m[1];output.textContent=books[m[1]].prompt;}
}
window.addEventListener("hashchange",fromRoute);fromRoute();
})();
