(()=>{
"use strict";
const data=window.GardenCryptLibrary;
const $=id=>document.getElementById(id), list=$("book-list"), reader=$("book-reading");
const books=new Map(), buttons=new Map();
let active=null;
for(const [i,b] of data.entries()){
 const [id,title,summary]=b, button=document.createElement("button");
 button.type="button";button.className="shelf-book";button.dataset.book=id;
 button.style.setProperty("--book-hue",String([254,283,148,37,344,224,166,47,269,316][i]));
 button.setAttribute("aria-controls","book-reading");
 const name=document.createElement("strong"), note=document.createElement("span");
 name.textContent=title;note.textContent=summary;
 button.append(name,note);button.onclick=()=>{if(location.hash==="#"+id)render(true);else location.hash=id};
 list.append(button);books.set(id,b);buttons.set(id,button);
}
function render(focus=false){
 const id=location.hash.slice(1), book=books.get(id);
 active=book?id:null;
 for(const [key,b] of buttons)b.setAttribute("aria-expanded",String(key===active));
 reader.hidden=!book;
 if(!book){
  if(focus&&id==="support") $("support-title").focus();
  else if(focus&&id==="books-title") $("books-title").focus();
  return;
 }
 const [,title,summary,source,href,context,prompts]=book;
 $("book-title").textContent=title;$("book-description").textContent=summary;
 const details=prompts.map(([name,question])=>{
  const detail=document.createElement("details"),label=document.createElement("summary"),p=document.createElement("p");
  label.textContent=name;p.textContent=question;detail.append(label,p);
  detail.addEventListener("toggle",()=>{if(detail.open){for(const sibling of detail.parentElement?.children??[])if(sibling!==detail)sibling.open=false}});
  return detail;
 });
 $("book-prompts").replaceChildren(...details);
 $("book-research").open=false;$("book-context").textContent=context;
 $("book-source").href=href;$("book-source").textContent=source+" (opens in a new tab)";
 if(focus){$("book-title").focus({preventScroll:true});reader.scrollIntoView({block:"start"});}
}
$("close-book").onclick=()=>{
 const prior=buttons.get(active);
 history.replaceState(null,"","#books-title");render();
 if(prior){prior.focus({preventScroll:true});prior.scrollIntoView({block:"nearest"});}
};
reader.addEventListener("keydown",e=>{if(e.key==="Escape")$("close-book").click();});
window.addEventListener("hashchange",()=>render(true));render(location.hash==="#support"||books.has(location.hash.slice(1)));
})();
