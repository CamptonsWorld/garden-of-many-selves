"use strict";
const P = {
  "show-up": ["sun","Sun Terrace","Stand in a patch of sunlight","Try a small way to show up as yourself. No one has to see it.",["Pick a quality you want to bring into the day: curiosity, steadiness, humor, or one of your own.","Imagine one ordinary moment where that quality could show, like asking a question or wearing a color you love.","What version of that action would feel most like you, even if it’s very small?"]],
  "folio": ["library","Wisdom Library","Choose a practice for today","There’s no right length or sequence. Start with what would make the next few minutes feel more manageable.",["If you feel tired, choose something you can listen to while seated or lying down.","If you want to move, look for a gentle practice you can adapt or stop at any time.","More curious than restless? Choose one thing to read. You don’t have to turn it into homework."],["Explore free resources","explore.html?from=library#library"]],
  "growth": ["water","Healing Waters","One small sign of growth","Let the stream mark what shifted, without asking you to move any faster.",["What is one thing that feels a little easier, clearer, or kinder than it did before?","Who or what helped, including anything you did for yourself?","Is there one kind of support you’d like to keep nearby this week?"],["See Dani’s sessions","services.html?from=water"]],
  "reading-note": ["oracle","Oracle Nook","After the reading","Tarot is a symbolic reflection, not a prediction. You get to decide what fits.",["Which image, phrase, or card caught your attention?","If it fits your life, what did it help you notice? If it doesn’t, what would you leave behind?","What is something you can choose for yourself regardless of the reading?"],["Return to the cards","explore.html?from=oracle#reading"]],
  "pause": ["crypt","Shadow Crypt","You can put the book down","You don’t have to work through anything here. If a prompt feels like too much, skipping it is enough.",["Look around and name one ordinary thing you can see.","If it feels comfortable, notice the chair or floor supporting you.","Step away, or reach out to someone you trust or a qualified professional if you’d like more support."],["Mental health resources","explore.html#support"]]
};
const params = new URLSearchParams(location.search);
const name = params.get("practice");
if (Object.hasOwn(P,name)) {
  const [id,place,title,intro,steps,next] = P[name];
  const $=id=>document.getElementById(id);
  document.title=title+" · Garden of Many Selves";
  for(const [id,text] of Object.entries({place,title,intro})) $(id).textContent=text;
  for(const step of steps){const li=document.createElement("li");li.textContent=step;$("steps").append(li)}
  if(next){$("next").textContent=next[0];$("next").href=next[1];$("next").hidden=false}
  $("back").href="map.html#room-"+id;$("back").textContent="Back to "+place;
  if(params.get("embed")==="1") $("back").hidden=true;
}
