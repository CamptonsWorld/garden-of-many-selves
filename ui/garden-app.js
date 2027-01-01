/* The Garden on a phone: the bar at the bottom of every painted page, and keeping the Garden on the Home Screen.
   window.GardenApp = {
     state()   → 'installed' | 'prompt' (one tap installs it) | 'ios' | 'inapp' (inside another app's browser) | 'android' | 'desktop'
     open()    → the "on your Home Screen" panel: one tap where the phone allows it, otherwise the steps
   }
   "garden-install" is sent on window whenever state() may have changed.

   On an iPhone, an app on the Home Screen keeps its own storage: it starts empty, and only cookies are copied into it, once, when it
   is added (iOS 17.2 and later). So while the panel is open we put your name, friends and chats (and your pages too, when they fit)
   into cookies for the address carry/. The service worker answers that address itself (sw.js), so they are never sent to any server.
   The app reads them the first time it opens and clears them; in Safari they fade within the hour. */
(()=>{"use strict";
if(window.GardenApp||window.parent!==window)return;
const root=new URL("../",document.currentScript.src),asset=p=>new URL(p,root).href;
const page=(location.pathname.split("/").pop()||"index.html").replace(/\.html?$/,"")||"index";
const ua=navigator.userAgent,ios=/iP(hone|ad|od)/.test(ua)||(navigator.platform==="MacIntel"&&navigator.maxTouchPoints>1),android=/Android/i.test(ua);
const standalone=matchMedia("(display-mode: standalone)").matches||navigator.standalone===true;
const get=k=>{try{return localStorage.getItem(k)}catch{return null}},set=(k,v)=>{try{localStorage.setItem(k,v)}catch{}};
const me=()=>{try{const p=JSON.parse(get("garden-profile-v1"));return p&&typeof p.pub==="string"?p:null}catch{return null}};
const tell=()=>dispatchEvent(new CustomEvent("garden-install"));
const svg=d=>'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+d+'"/></svg>';
const I={map:"M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2zM9 4v14M15 6v14",atlas:"M12 6Q8 3 3 4.5v14q5-1.5 9 1 4-2.5 9-1v-14Q16 3 12 6v13.5",chat:"M20 11.5a7.5 7.5 0 0 1-11 6.6L4.5 19.5l1.3-4A7.5 7.5 0 1 1 20 11.5z",
 tend:"M2.5 18h19M5.5 15a6.5 6.5 0 0 1 13 0M12 3v3M4 7l2 2M20 7l-2 2",you:"M16 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM4.5 20.5a7.5 6.5 0 0 1 15 0",phone:"M8 2.5h8a2 2 0 0 1 2 2v15a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2v-15a2 2 0 0 1 2-2zM12 7v6M9 10.5l3 3 3-3M10.5 18.5h3",x:"M6 6l12 12M18 6L6 18"};

/* ---- the bar at the bottom -------------------------------------------------------------------------------------------------
   Map, Atlas, Chat, Tending and You, for a thumb. It takes the place of the same links in the top bar on a phone (ui/garden-app.css).
   The small story scenes and the 3D places keep their own controls down there, so they don't have it. */
function tabs(){
 if(!document.querySelector(".g-topbar,.t-top"))return;
 const nav=document.createElement("nav");nav.id="g-tabs";nav.setAttribute("aria-label","The Garden");
 for(const[id,label,href,d]of[["map","Map","map.html#map",I.map],["atlas","Atlas","atlas.html",I.atlas],["chat","Chat","chat.html",I.chat],["tending","Tending","tending.html",I.tend],["you","You","profile.html",I.you]]){
  const a=document.createElement("a");a.href=page===id&&id==="map"?"#map":asset(href);a.dataset.tab=id;a.innerHTML="<i>"+svg(d)+"</i><span>"+label+"</span>";nav.append(a)}
 const[,,chat,,you]=nav.children,chip=document.querySelector(".g-you,.g-join");
 chat.classList.add("g-chat-tab");chat.setAttribute("aria-label","Garden Chat");
 // (the last tab is you, as the top bar has you: your picture, or Join)
 const paint=()=>{const p=me();you.href=asset(p?"profile.html":"first-steps.html");you.lastChild.textContent=p?"You":"Join";
  const f=p&&chip?.querySelector(".g-you-face");you.firstChild.replaceChildren();if(f)you.firstChild.append(f.cloneNode(true));else you.firstChild.innerHTML=svg(I.you)};
 const here=()=>{const at=page==="forum"?"chat":page==="profile"||page==="first-steps"?"you":page==="map"&&location.hash&&location.hash!=="#map"?"":page;
  for(const a of nav.children)if(a.dataset.tab===at)a.setAttribute("aria-current","page");else a.removeAttribute("aria-current")};
 paint();here();addEventListener("hashchange",here);if(chip)new MutationObserver(paint).observe(chip,{childList:true});
 document.body.append(nav);document.documentElement.classList.add("g-has-tabs");
 // (the keyboard needs the room while someone writes)
 const typing=e=>e?.matches?.('textarea,[contenteditable="true"],input:not([type=checkbox],[type=radio],[type=range],[type=button],[type=submit],[type=file],[type=color])');
 /* the bar waits a moment before it comes back: a finger on "Post it" leaves the field first, and the bar mustn't slip in under that tap */
 let back,held=false;
 const bar=()=>{if(held)back=setTimeout(bar,120);else document.documentElement.classList.remove("g-typing")};
 addEventListener("pointerdown",()=>{held=true},true);for(const k of ["pointerup","pointercancel"])addEventListener(k,()=>{held=false},true);
 addEventListener("focusin",e=>{if(typing(e.target)){clearTimeout(back);document.documentElement.classList.add("g-typing")}});
 addEventListener("focusout",()=>{clearTimeout(back);back=setTimeout(bar,120)})}

/* ---- keeping it on the Home Screen ------------------------------------------------------------------------------------------- */
let deferred=null,just=false;
addEventListener("beforeinstallprompt",e=>{e.preventDefault();deferred=e;tell()});
addEventListener("appinstalled",()=>{deferred=null;just=true;tell()});
function state(){
 if(standalone||just)return"installed";
 if(deferred)return"prompt";
 if((ios||android)&&/Instagram|FBAN|FBAV|FB_IAB|Snapchat|musical_ly|BytedanceWebview|Line\/|; wv\)/.test(ua))return"inapp";
 return ios?"ios":android?"android":"desktop"}
async function open(){
 if(deferred){const e=deferred;deferred=null;e.prompt();const r=await e.userChoice.catch(()=>null);if(r?.outcome==="accepted")just=true;tell();return}
 const st=state();if(st==="installed")return;
 document.getElementById("g-app")?.remove();
 const d=document.createElement("dialog");d.id="g-app";d.setAttribute("aria-labelledby","g-app-t");
 const steps={
  ios:["Tap <b>Share</b>, the square with an arrow. If you don’t see it, tap <b>•••</b> beside the address first.","Scroll down and tap <b>Add to Home Screen</b>, then <b>Add</b>.","Open <b>Garden</b> from your Home Screen."],
  android:["Open your browser’s menu, <b>⋮</b>.","Tap <b>Add to Home screen</b> or <b>Install app</b>."],
  inapp:["You’re in another app’s browser, which can’t add to your Home Screen. Open its menu, <b>•••</b> or <b>⋮</b>.","Tap <b>Open in browser</b>"+(ios?" or <b>Open in Safari</b>":"")+".","Then choose <b>Keep the Garden on my phone</b> there."],
  desktop:["On your phone, open <b>gardenofmanyselves.com</b>.","Open the Menu and tap <b>Keep the Garden on my phone</b>."]}[st];
 d.innerHTML='<button type="button" class="g-app-x" aria-label="Close">'+svg(I.x)+'</button><img src="'+asset("ui/icon-192.png")+'" alt="" width="68" height="68"><h2 id="g-app-t">The Garden on your Home Screen</h2><p>One tap opens it, and your chats are right there.</p><ol>'+steps.map(s=>"<li><span>"+s+"</span></li>").join("")+'</ol><p class="g-app-with" role="status"></p><button type="button" class="button g-app-file" hidden>Save my Garden file</button>';
 d.querySelector(".g-app-x").onclick=()=>d.close();d.onclick=e=>{if(e.target===d)d.close()};d.onclose=()=>d.remove();
 document.body.append(d);d.showModal();
 if(st==="ios"&&me()){
  const all=await pack().catch(()=>null),say=d.querySelector(".g-app-with"),file=d.querySelector(".g-app-file");
  say.textContent=all===true?"Your name, chats and pages come with you the first time you open it."
   :all===false?"Your name, friends and chats come with you. Your journal is too big to carry this way, so save it to a file and open that in the app."
   :"The app starts fresh on this iPhone. Save your Garden to a file first, then open that file in the app.";
  file.hidden=all===true;file.onclick=async()=>(await profileCode())?.openKeep("save")}}

/* ---- handing your Garden to the app on an iPhone ------------------------------------------------------------------------------- */
const CARRY=new URL("carry/",root).pathname,PIECE=3600,MOST=12,HOUR=3600;
const CORE=["garden-profile-v1","garden-friends-v1","garden-chat-v1","garden-character-v1"];
const STAY=/^garden-(bell-v1|install|carried|last-saved|page-)/; // (what belongs to this browser alone: the Bell is turned on afresh in the app)
const profileCode=()=>new Promise(r=>{if(window.GardenProfile)return r(window.GardenProfile);const s=document.createElement("script");s.src=asset("ui/garden-profile.js");s.onload=()=>r(window.GardenProfile);s.onerror=()=>r(null);document.head.append(s)});
const squeeze=async(text)=>{const b=new Uint8Array(await new Response(new Blob([text]).stream().pipeThrough(new CompressionStream("gzip"))).arrayBuffer());let s="";for(const x of b)s+=String.fromCharCode(x);return btoa(s).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"")};
const unsqueeze=async(s)=>new Response(new Blob([Uint8Array.from(atob(s.replace(/-/g,"+").replace(/_/g,"/")),c=>c.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream("gzip"))).text();
/** Puts your Garden where the app can pick it up. true: all of it. false: your name, friends and chats only. null: this iPhone can't. */
async function pack(){
 const v=+(/OS (\d+)_(\d+)/.exec(ua)||[]).slice(1,3).join(".")||+(/Version\/(\d+\.\d+)/.exec(ua)||[])[1]||0;
 if(v<17.2||!window.CompressionStream||/CriOS|FxiOS|EdgiOS/.test(ua)||!("serviceWorker"in navigator))return null;
 const core={},rest={};
 for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(!/^(garden-|atlas-)/.test(k)||STAY.test(k))continue;(CORE.includes(k)?core:rest)[k]=localStorage.getItem(k)}
 // (friends' pictures come back by themselves when you meet them)
 try{const f=JSON.parse(core["garden-friends-v1"]);for(const x of Object.values(f.friends))delete x.pic;core["garden-friends-v1"]=JSON.stringify(f)}catch{}
 const cut=s=>s.match(new RegExp(".{1,"+PIECE+"}","g"))||[],a=cut(await squeeze(JSON.stringify(core))),b=Object.keys(rest).length?cut(await squeeze(JSON.stringify(rest))):[];
 if(a.length>MOST)return null;
 const all=a.length+b.length<=MOST,lay=(n,list,age=HOUR)=>list.forEach((p,i)=>{document.cookie="g"+n+i+"="+list.length+"."+p+";path="+CARRY+";max-age="+age+";samesite=strict"+(location.protocol==="https:"?";secure":"")});
 for(const n of"ab")lay(n,Array(MOST).fill(""),0);
 lay("a",a);if(all)lay("b",b);
 return all}
/** In the app, the first time: takes in what Safari handed over. */
async function arrive(){
 if(!ios||!standalone||me()||get("garden-carried-v1")||!("serviceWorker"in navigator)||!window.DecompressionStream)return;
 const reg=await navigator.serviceWorker.register(asset("sw.js"),{scope:root.pathname});await navigator.serviceWorker.ready;
 if(!reg.active)return;
 const f=document.createElement("iframe");f.hidden=true;f.src=CARRY;await new Promise((ok,no)=>{f.onload=ok;f.onerror=no;document.body.append(f)});
 const doc=f.contentDocument,jar=Object.fromEntries((doc?.cookie||"").split("; ").map(c=>{const i=c.indexOf("=");return[c.slice(0,i),c.slice(i+1)]}));
 const read=async n=>{const many=parseInt(jar["g"+n+"0"],10);if(!many)return{};let s="";for(let i=0;i<many;i++){const c=jar["g"+n+i];if(!c)return{};s+=c.slice(c.indexOf(".")+1)}return JSON.parse(await unsqueeze(s))};
 const core=await read("a").catch(()=>({})),rest=await read("b").catch(()=>({}));
 const done=()=>{for(const k of Object.keys(jar))doc.cookie=k+"=;path="+CARRY+";max-age=0";f.remove()};
 if(!core["garden-profile-v1"]||me()){done();return}
 const G=await profileCode();if(!G)return;
 await G.importData({data:{...rest,...core},id:""});done();
 set("garden-carried-v1",String(Date.now()));
 try{sessionStorage.setItem("garden-welcome-back","1")}catch{}
 location.reload()}

/* ---- where it's offered: the Menu (ui/garden-ui.js), the hearth, the first steps, and one quiet card ------------------------------ */
function offer(){
 const spot=document.querySelector("[data-g-install]");if(!spot)return;
 const paint=()=>{const st=state();if(st==="installed"||st==="desktop"||get("garden-install-later-v1")){spot.replaceChildren();return}
  spot.innerHTML='<div class="g-keep"><button type="button" class="g-keep-go">'+svg(I.phone)+"<span><b>Keep the Garden on my phone</b><small>It opens from your Home Screen, with your chats where you left them.</small></span></button>"+'<button type="button" class="g-keep-x" aria-label="Not now">'+svg(I.x)+"</button></div>";
  spot.querySelector(".g-keep-go").onclick=open;spot.querySelector(".g-keep-x").onclick=()=>{set("garden-install-later-v1","1");paint()}};
 paint();addEventListener("garden-install",paint)}

function start(){
 tabs();offer();
 if(standalone)navigator.storage?.persist?.().catch?.(()=>{}); // (asks the phone not to tidy the Garden away)
 try{if(sessionStorage.getItem("garden-welcome-back")){sessionStorage.removeItem("garden-welcome-back");window.Garden?.toast?.("Welcome back, "+(me()?.name||"friend")+". Your Garden came with you.")}}catch{}
 arrive().catch(()=>{})}
window.GardenApp={state,open};
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",start);else start();
})();
