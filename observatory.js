(()=>{"use strict";
const signs=[
["Aries","M12 21V9C12 4 9 3 7 3S3 5 4 8M12 9c0-5 3-6 5-6s4 2 3 5","Initiative","Where could you take a first step without needing to have the whole path figured out?","Where would a little less urgency help you act with more care?"],
["Taurus","M5 3c1 4 4 5 7 5s6-1 7-5M18 14.5a6 6 0 1 1-12 0 6 6 0 0 1 12 0","Steadiness","What familiar thing helps you feel at home in your day?","Where are you holding on because something is familiar, rather than because it still fits?"],
["Gemini","M5 3c4 2 10 2 14 0M5 21c4-2 10-2 14 0M9 4.5v15M15 4.5v15","Curiosity","What question would open up a conversation you’ve been avoiding?","What might you notice if you let two different explanations sit beside each other for a while?"],
["Cancer","M10 10a3 3 0 1 1-6 0 3 3 0 0 1 6 0M4 10C5 4 15 3 20 6M20 14a3 3 0 1 1-6 0 3 3 0 0 1 6 0M20 14C19 20 9 21 4 18","Care","What makes a place or relationship feel like somewhere you can exhale?","Where could you offer yourself the kind of care you give other people?"],
["Leo","M10 14a3 3 0 1 1-6 0 3 3 0 0 1 6 0M9 12C4 6 8 3 12 3s7 4 4 9-3 9 4 8","Expression","What would you make just for the pleasure of making it?","When do you feel seen without having to perform?"],
["Virgo","M3 5c2 0 2 2 2 3v9M5 8c0-4 5-4 5 0v9M10 8c0-4 5-4 5 0v9c0 2 2 4 4 4M15 11c3-4 6 0 4 3s-5 5-7 6","Discernment","What small adjustment would make tomorrow a little easier?","Where is good enough genuinely enough right now?"],
["Libra","M3 20h18M3 16h6c-3-2-4-5-2-8s8-3 10 0 1 6-2 8h6","Reciprocity","What would a fair exchange of attention or effort look like this week?","Whose preferences are you weighing, and is yours among them?"],
["Scorpio","M3 5c2 0 2 2 2 3v9M5 8c0-4 5-4 5 0v9M10 8c0-4 5-4 5 0v8c0 3 2 4 5 3M18 16l3 3-3 3","Depth","What are you ready to name honestly, even if you don’t know what comes next?","What could you set down without pretending it never mattered?"],
["Sagittarius","M4 20L20 4M11 4h9v9M6 11l7 7","Perspective","What belief would you like to explore with more curiosity than certainty?","Where might one small change of scenery give you a fresh perspective?"],
["Capricorn","M3 5c3 0 3 3 3 5v6M6 9c0-5 6-5 6 0v7c0 3-1 5-3 5M12 15a3.5 3.5 0 1 1 3.5 3.5c-2 0-3.5-1.5-3.5-3.5","Commitment","What are you building that’s worth tending slowly?","Which responsibility could be shared instead of carried alone?"],
["Aquarius","M3 10l4-3 3 3 4-3 3 3 4-3M3 17l4-3 3 3 4-3 3 3 4-3","Possibility","What would you try if the usual way were only one option?","Where can you belong without sanding down what makes you different?"],
["Pisces","M6 3c4 5 4 13 0 18M18 3c-4 5-4 13 0 18M4 12h16","Imagination","What image would you use to describe how you feel today?","Where could a little quiet help you tell imagination and obligation apart?"]
];
window.GardenZodiacPrompts=Object.freeze(signs);
if(!document.getElementById("signs"))return; // (the 3D observatory uses the prompts and draws its own wheel)
const get=id=>document.getElementById(id),group=get("signs"),sel=get("sign-select"),next=get("another-prompt"),prompt=get("reflection-prompt");
let active=-1,alternate=false;
const btns=signs.map(([name,symbol],i)=>{
 const t=document.createElement("button");t.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+symbol+'"/></svg>';t.type="button";t.title=name;t.setAttribute("aria-label",name);t.setAttribute("aria-pressed","false");let a=(i/12)*Math.PI*2-Math.PI/2;
 t.style.setProperty("--x",(50+39*Math.cos(a))+"%");t.style.setProperty("--y",(50+39*Math.sin(a))+"%");t.addEventListener("click",()=>choose(i));group.append(t);
 const o=document.createElement("option");o.value=String(i);o.textContent=name;sel.append(o);return t;
});
function choose(i){if(i<0||i>=signs.length||!Number.isInteger(i))return;active=i;alternate=false;const [name,,theme]=signs[i];get("sign-label").textContent="A symbolic reflection · "+name;get("reflection-title").textContent=name;get("reflection-theme").textContent=theme;sel.value=String(i);btns.forEach((b,n)=>b.setAttribute("aria-pressed",String(n===i)));prompt.hidden=false;next.hidden=false;get("wheel-to-notes").hidden=false;show();}
function show(){prompt.textContent=signs[active][alternate?4:3];}
sel.addEventListener("change",()=>{if(sel.value!=="")choose(Number(sel.value));else if(active>=0)sel.value=String(active);});
next.addEventListener("click",()=>{if(active>=0){alternate=!alternate;show();}});
get("wheel-to-notes").addEventListener("click",()=>{if(active>=0)window.GardenObservations?.choosePrompt(signs[active][0],prompt.textContent);});
})();
