(()=>{"use strict";
const signs=[
["Aries","♈","Initiative","Where could you take a first step without needing to have the whole path figured out?","Where would a little less urgency help you act with more care?"],
["Taurus","♉","Steadiness","What familiar thing helps you feel at home in your day?","Where are you holding on because something is familiar, rather than because it still fits?"],
["Gemini","♊","Curiosity","What question would open up a conversation you’ve been avoiding?","What might you notice if you let two different explanations sit beside each other for a while?"],
["Cancer","♋","Care","What makes a place or relationship feel like somewhere you can exhale?","Where could you offer yourself the kind of care you give other people?"],
["Leo","♌","Expression","What would you make just for the pleasure of making it?","When do you feel seen without having to perform?"],
["Virgo","♍","Discernment","What small adjustment would make tomorrow a little easier?","Where is good enough genuinely enough right now?"],
["Libra","♎","Reciprocity","What would a fair exchange of attention or effort look like this week?","Whose preferences are you weighing, and is yours among them?"],
["Scorpio","♏","Depth","What are you ready to name honestly, even if you don’t know what comes next?","What could you set down without pretending it never mattered?"],
["Sagittarius","♐","Perspective","What belief would you like to explore with more curiosity than certainty?","Where might one small change of scenery give you a fresh perspective?"],
["Capricorn","♑","Commitment","What are you building that’s worth tending slowly?","Which responsibility could be shared instead of carried alone?"],
["Aquarius","♒","Possibility","What would you try if the usual way were only one option?","Where can you belong without sanding down what makes you different?"],
["Pisces","♓","Imagination","What image would you use to describe how you feel today?","Where could a little quiet help you tell imagination and obligation apart?"]
];
window.GardenZodiacPrompts=Object.freeze(signs);
if(!document.getElementById("signs"))return; // (the 3D observatory uses the prompts and draws its own wheel)
const get=id=>document.getElementById(id),group=get("signs"),sel=get("sign-select"),next=get("another-prompt"),prompt=get("reflection-prompt");
let active=-1,alternate=false;
const btns=signs.map(([name,symbol],i)=>{
 const t=document.createElement("button");t.textContent=symbol;t.type="button";t.title=name;t.setAttribute("aria-label",name);t.setAttribute("aria-pressed","false");let a=(i/12)*Math.PI*2-Math.PI/2;
 t.style.setProperty("--x",(50+39*Math.cos(a))+"%");t.style.setProperty("--y",(50+39*Math.sin(a))+"%");t.addEventListener("click",()=>choose(i));group.append(t);
 const o=document.createElement("option");o.value=String(i);o.textContent=name;sel.append(o);return t;
});
function choose(i){if(i<0||i>=signs.length||!Number.isInteger(i))return;active=i;alternate=false;const [name,,theme]=signs[i];get("sign-label").textContent="A symbolic reflection · "+name;get("reflection-title").textContent=name;get("reflection-theme").textContent=theme;sel.value=String(i);btns.forEach((b,n)=>b.setAttribute("aria-pressed",String(n===i)));prompt.hidden=false;next.hidden=false;get("wheel-to-notes").hidden=false;show();}
function show(){prompt.textContent=signs[active][alternate?4:3];}
sel.addEventListener("change",()=>{if(sel.value!=="")choose(Number(sel.value));else if(active>=0)sel.value=String(active);});
next.addEventListener("click",()=>{if(active>=0){alternate=!alternate;show();}});
get("wheel-to-notes").addEventListener("click",()=>{if(active>=0)window.GardenObservations?.choosePrompt(signs[active][0],prompt.textContent);});
})();
