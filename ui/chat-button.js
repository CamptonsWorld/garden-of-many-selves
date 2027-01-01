/* Garden Chat, the Garden's main chat, one tap from every page. It finds the chat button (.g-chat-btn, made by ui/garden-ui.js on the painted
   pages) or, in the 3D places, adds one to the corner row. The chat opens beside the page on a wide screen; on a phone a painted page goes to
   chat.html, and a 3D place opens it over the view, so nobody loses where they were standing.
   For people who have joined, a light says someone has written since they last looked: the room server is asked only when someone last wrote
   and how many are there, and is told nothing about who asks. */
(()=>{"use strict";
const src=document.currentScript.src,base=src.replace(/ui\/chat-button\.js.*$/,""),asset=p=>base+p,in3d=/\/world\/[^/]*$/.test(location.pathname);
const page=(location.pathname.split("/").pop()||"index.html").replace(/\.html?$/,"")||"index",SEEN="garden-chat-seen-v1",HELD="garden-chat-news";
if(window.parent!==window)return;
let dock=null,from=null,btn=null,news={here:0,at:0};
const get=k=>{try{return localStorage.getItem(k)}catch{return null}};
const joined=()=>{try{return typeof JSON.parse(get("garden-profile-v1"))?.pub==="string"}catch{return false}};
const beside=()=>in3d||innerWidth>=900&&innerHeight>=480&&page!=="chat"&&page!=="gather";
function paint(){
 const fresh=!dock&&page!=="chat"&&joined()&&news.at>(+get(SEEN)||0);
 for(const b of [btn,document.querySelector(".g-chat-tab")]){b?.classList.toggle("fresh",fresh);b?.setAttribute("aria-label","Garden Chat"+(fresh?", new messages":""))}
 if(beside())btn.setAttribute("aria-expanded",String(!!dock));else btn.removeAttribute("aria-expanded");
 btn.title=news.here?(news.here===1?"Someone is":news.here+" people are")+" by the fire in Garden Chat":"Garden Chat"}
async function look(){
 if(!joined()||document.hidden||page==="chat")return;
 try{const h=JSON.parse(sessionStorage.getItem(HELD));if(h&&Date.now()-h.t<60e3){news=h;paint();return}}catch{}
 try{const[{ROOMS},{roomsAddress}]=await Promise.all([import(asset("world/src/together/config.js")),import(asset("world/src/together/net.js"))]),r=await fetch(roomsAddress(ROOMS).replace(/^ws/,"http")+"/chat");
  if(!r.ok)return;const n=await r.json();news={here:+n.here||0,at:+n.at||0,t:Date.now()};try{sessionStorage.setItem(HELD,JSON.stringify(news))}catch{}paint()}catch{}}
function open(){
 from=document.activeElement;document.exitPointerLock?.();dock=document.createElement("aside");dock.id="g-chat";dock.setAttribute("aria-label","Garden Chat");
 dock.innerHTML='<div class="g-chat-bar"><b>Garden Chat</b><a class="g-chat-full" href="'+asset("chat.html")+'">Full page</a><button type="button" class="g-chat-x" aria-label="Close the chat"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div><iframe title="Garden Chat" src="'+asset("chat.html?embed=1")+'" allow="clipboard-write"></iframe>';
 dock.querySelector("button").onclick=close;for(const t of ["keydown","keyup","pointerdown","wheel"])dock.addEventListener(t,e=>{e.stopPropagation();if(e.type==="keydown"&&e.key==="Escape")close()});
 const f=dock.querySelector("iframe");f.onload=()=>{f.contentWindow.focus();f.contentDocument?.addEventListener("keydown",e=>{if(e.key==="Escape"&&!e.defaultPrevented&&!f.contentDocument.querySelector("dialog[open]"))close()})};
 document.body.append(dock);document.documentElement.classList.add("g-chatting");paint()}
function close(){if(!dock)return;dock.remove();dock=null;document.documentElement.classList.remove("g-chatting");paint();from?.focus?.({preventScroll:true})}
function start(){
 btn=document.querySelector(".g-chat-btn");
 if(!btn&&in3d){
  btn=document.createElement("a");btn.href=asset("chat.html");btn.className="gbtn quiet g-chat-btn in-3d";
  btn.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 11.5a7.5 7.5 0 0 1-11 6.6L4.5 19.5l1.3-4A7.5 7.5 0 1 1 20 11.5z"/></svg><span>Chat</span><i class="g-chat-dot" aria-hidden="true"></i>';
  const row=document.querySelector(".hud-actions,.wd-nav");if(row)row.prepend(btn);else{btn.classList.add("alone");document.body.append(btn)}}
 if(!btn)return;
 const css=document.createElement("link");css.rel="stylesheet";css.href=asset("ui/chat-button.css");document.head.append(css);
 btn.addEventListener("click",e=>{if(e.button||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey||!beside())return;e.preventDefault();e.stopPropagation();dock?close():open()});
 paint();setTimeout(look,1200);setInterval(look,120e3);addEventListener("resize",paint);document.addEventListener("visibilitychange",look);
 addEventListener("garden-profile",()=>{paint();look()});addEventListener("storage",e=>{if(!e.key||e.key===SEEN||e.key==="garden-profile-v1")paint()})}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",start);else start();
})();
