/* The fox is an optional returning-visitor path. Nothing beyond the welcome flag is saved. */
(()=>{
 const key="garden-welcome-v1";
 const hasMet=()=>{try{if(localStorage.getItem(key)==="1")return true}catch{}try{return sessionStorage.getItem(key)==="1"}catch{return false}};
 let returning=hasMet();
 const setup=()=>{
  const fox=document.getElementById("fox"),paths=document.getElementById("fox-paths");
  if(!fox||!paths)return;
  const refresh=()=>{fox.hidden=!returning};
  refresh();
  // A browser's Back cache is also a return, but the first welcome stays Lumina-only.
  addEventListener("pageshow",e=>{if(e.persisted){returning=hasMet();refresh()}});
  fox.addEventListener("click",()=>{
   if(!returning)return;
   if(typeof paths.showModal==="function")paths.showModal();else paths.setAttribute("open","");
   paths.querySelector("a").focus();
  });
  const close=()=>{if(typeof paths.close==="function")paths.close();else paths.removeAttribute("open");fox.focus()};
  document.getElementById("fox-paths-close").addEventListener("click",close);
  paths.addEventListener("close",()=>fox.focus());
  paths.addEventListener("click",e=>{if(e.target===paths){const b=paths.getBoundingClientRect();if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)close()}});
 };
 if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",setup);else setup();
})();
