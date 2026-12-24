import fs from "node:fs";
import vm from "node:vm";
import assert from "node:assert/strict";
const run=(stored,session)=>{
 const handlers={},events={},fox={hidden:true,addEventListener:(n,f)=>handlers[n]=f,focus(){}},anchor={focus(){}},dlg={open:false,showModal(){this.open=true},close(){this.open=false},querySelector(){return anchor},addEventListener(){}},close={addEventListener:(n,f)=>handlers.close=f};
 const map=new Map(stored?[["garden-welcome-v1","1"]]:[]);
 const ctx={localStorage:{getItem:k=>map.get(k)||null},sessionStorage:{getItem:k=>session?"1":null},document:{readyState:"complete",getElementById:n=>({"fox":fox,"fox-paths":dlg,"fox-paths-close":close}[n])},addEventListener:(n,f)=>events[n]=f};
 vm.runInNewContext(fs.readFileSync(new URL("../ui/threshold-fox.js",import.meta.url),"utf8"),ctx);
 return {fox,dlg,handlers,events,map};
};
let first=run(false,false);assert.equal(first.fox.hidden,true);first.handlers.click();assert.equal(first.dlg.open,false);
first.map.set("garden-welcome-v1","1");first.events.pageshow({persisted:false});assert.equal(first.fox.hidden,true);first.events.pageshow({persisted:true});assert.equal(first.fox.hidden,false);
for(const [stored,session] of [[true,false],[false,true]]){const x=run(stored,session);assert.equal(x.fox.hidden,false);x.handlers.click();assert.equal(x.dlg.open,true);x.handlers.close();assert.equal(x.dlg.open,false)}
console.log("PASS first visit, browser return, session fallback, modal open and close");
