// Shared shortcuts. Nested 3D scenes go to the same map and the same browser notebook.
(() => {
  if (new URLSearchParams(location.search).get("embed")==="1" && parent!==window) return;
  const nested = /\/world\/[^/]*$/.test(location.pathname);
  const page = location.pathname.split("/").pop().replace(/\.html$/,"") || "index";
  // the not-found page can sit at any depth, so it loads this by an absolute path and its links are absolute too
  const root = (document.currentScript?.getAttribute("src")||"").startsWith("/") ? "/" : nested ? "../" : "";
  const links = [
    ["Map","map","M2 5l6-2 8 2 6-2v16l-6 2-8-2-6 2z M8 3v16M16 5v16"],
    ["Atlas","atlas","M12 6Q8 2 2 4v15q5-2 10 1 5-3 10-1V4q-6-2-10 2v14"],
    ["Daily Tending","daily","M2 18h20M5 15a7 7 0 0 1 14 0M12 2v3M3 6l2 2M21 6l-2 2M2 15h20"]
  ];
  function init(){
    const top=document.querySelector(".g-topbar,.t-top");
    const compass=document.createElement("div");compass.id="waylinks";
    compass.setAttribute("role","navigation");compass.setAttribute("aria-label","My Garden");
    for(const [label,id,d] of links){
      const a=document.createElement("a");
      const url=id==="daily"?"tending.html":id==="map"?"map.html#map":id+".html";
      a.href=(!nested&&page==="map"&&id==="map")?"#map":root+url;
      if((id===page||(id==="daily"&&page==="tending"))&&!nested && id!=="map")a.setAttribute("aria-current","page");
      a.setAttribute("aria-label",label);
      a.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+d+'"/></svg><span>'+(id==="daily"?'<span class="way-wide">Daily </span>Tending':label)+'</span>';
      compass.append(a);
    }
    if(nested){
      // (the island, world/index.html, tells of each place itself as someone comes to it: world/src/places/keep.js)
      const room=page==="meadow"?"self":page==="observatory"?"intuition":page;
      if(window.GardenTrail?.loop.includes(room)){
        try{
          sessionStorage.setItem("garden-map-here",room);
          const visited=JSON.parse(localStorage.getItem("garden-visited-places-v1")||"[]");
          if(Array.isArray(visited)&&!visited.includes(room))localStorage.setItem("garden-visited-places-v1",JSON.stringify([...visited,room]));
        }catch{}
      }
    }
    if(top){
      top.insertBefore(compass,top.querySelector(".g-tools,.t-nav"));
      top.classList.add("has-ways");
    }else{
      const hud=document.querySelector(".hud-top");
      compass.classList.add("way-extra");
      // a page with no top bar of its own (the small story scenes): the way to your place, or to joining, sits here too
      if(!nested){
        let me=null;try{me=JSON.parse(localStorage.getItem("garden-profile-v1"))}catch{}
        const joined=!!me&&typeof me.pub==="string",you=document.createElement("a");
        you.className="way-you";you.href=joined?"profile.html":"first-steps.html";
        you.textContent=joined?"You":"Join";
        you.setAttribute("aria-label",joined?"Your place in the Garden":"Join the Garden");
        const chat=document.createElement("a");chat.href="chat.html";chat.textContent="Chat";chat.setAttribute("aria-label","Garden Chat");
        compass.append(chat,you);
        // (and the way home, as the wordmark is on every other page; the Campfire's row has no room for it)
        if(page!=="campfire"){const home=document.createElement("a");home.className="way-home";home.href="index.html";home.setAttribute("aria-label","Garden of Many Selves, the front page");
          const mark=document.createElement("img");mark.src="ui/emblem.svg";mark.alt="";home.append(mark);compass.prepend(home)}
      }
      if(hud)hud.append(compass);
      else{
        document.body.dataset.stop=page;
        if(page==="campfire"){
          document.querySelector("#fireplace header .listen").before(compass);
        }
        else document.body.prepend(compass);
      }
    }
    function here(){
      if(!nested&&page==="map"){
        if(!location.hash||location.hash==="#map")compass.querySelector("a:not(.way-home)").setAttribute("aria-current","page");
        else compass.querySelector("a:not(.way-home)").removeAttribute("aria-current");
      }
    }
    here();addEventListener("hashchange",here);
    if(!nested&&page==="character"){
      const spot=document.getElementById(page+"-title");
      if(!spot)return;
      const strip=document.createElement("div");
      strip.id="my-journey";strip.setAttribute("role","navigation");strip.setAttribute("aria-label","Check in on my journey");
      spot.after(strip);
      const read=(key,def)=>{try{return JSON.parse(localStorage.getItem(key))||def}catch{return def}};
      function refresh(){
        const beds=read("garden-intention-plots-v1",{}).beds;
        const plots=Array.isArray(beds)?beds.slice(0,3).filter(Boolean).length:0;
        const notebook=read("garden-personal-quests-v1",[]);
        const open=Array.isArray(notebook)?notebook.filter(q=>q?.kind==="Quest"&&q.status==="open").length:0;
        const entries=read("garden-daily-tending-v1",{}).entries||{};
        const now=new Date(),date=[now.getFullYear(),String(now.getMonth()+1).padStart(2,"0"),String(now.getDate()).padStart(2,"0")].join("-");
        const dawn=entries[date+"|dawn"],dusk=entries[date+"|dusk"];
        const visits=read("garden-visited-places-v1",[]);
        const places=Array.isArray(visits)?new Set(visits.filter(id => id !== "atlas" && Object.hasOwn(window.Garden?.places || {},id))).size:0;
        let current;
        try{current=sessionStorage.getItem("garden-map-here")}catch{}
        const place=Object.hasOwn(window.Garden?.places||{},current)?Garden.places[current]:null;
        strip.replaceChildren();
        for(const [heading,caption,href] of [
          ["Daily Tending",dawn&&dusk?"Dawn & dusk saved":dawn?"Dawn saved":dusk?"Dusk saved":"Check in today","tending.html"],
          ["My garden plot",plots?plots+" of 3 beds planted":"Plant an intention","intentions.html#plots"],
          ["My goals",open?open+" open quest"+(open===1?"":"s"):"Set a quest","quests.html?from=atlas#my-quests"],
          [place?"Return to "+place.name:"Tree of Self",places?places+" of 13 places visited":"Start at the oak",place?"map.html#room-"+current:"map.html#room-self"]
        ]){
          const a=document.createElement("a"),b=document.createElement("b"),small=document.createElement("small");
          a.href=href;b.textContent=heading;small.textContent=caption;a.append(b,small);strip.append(a);
        }
      }
      refresh();addEventListener("pageshow",refresh);addEventListener("storage",refresh);
    }
  }
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init);
  else init();
})();
