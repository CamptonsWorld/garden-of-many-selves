(()=>{"use strict";
const back=document.getElementById("services-back"),from=new URLSearchParams(location.search).get("from");
if(!back)return;
if(from==="water")back.href="map.html#room-water";
if(from==="map")back.hidden=true;
})();
