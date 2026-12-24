(()=>{
"use strict";
let lastCard=-1;
const tarot=[
["The Fool","Where could you begin without needing to be good at it?"],
["The Magician","What is already within reach that could help you begin?"],
["The High Priestess","What do you notice when you stop reaching for an immediate answer?"],
["The Empress","What would feel nourishing, even in the smallest amount?"],
["The Emperor","What simple boundary would make the day steadier?"],
["The Hierophant","Which tradition would you keep, and which would you adjust?"],
["The Lovers","What choice would honor the values you want to live by?"],
["The Chariot","What would give your energy a clearer direction?"],
["Strength","Where might being gentle take more courage than pushing through?"],
["The Hermit","What question would you take on a quiet walk?"],
["Wheel of Fortune","Amid the things changing around you, what can you still choose?"],
["Justice","What would feel fair if your needs counted too?"],
["The Hanged Man","What could become clearer if you let the decision wait?"],
["Death","What season is closing, and what are you ready to let go of?"],
["Temperance","What two needs could you make a little room for today?"],
["The Devil","What habit feels like a requirement, and where might you have a choice?"],
["The Tower","What small thing could help you feel steadier when a plan changes?"],
["The Star","What quiet source of hope would you like to return to?"],
["The Moon","What can you leave gently unanswered for now?"],
["The Sun","Where do you feel free to enjoy something just because?"],
["Judgement","Is there a story about yourself you would tell differently now?"],
["The World","What have you finished that you haven’t stopped to acknowledge?"]
];
const $=id=>document.getElementById(id);
$("pull-card").onclick=()=>{let i=Math.floor(Math.random()*(tarot.length-(lastCard<0?0:1)));if(lastCard>=0&&i>=lastCard)i++;lastCard=i;$("one-card-title").textContent=tarot[i][0];$("one-card-prompt").textContent=tarot[i][1];$("card-sigil").innerHTML=String(i).padStart(2,"0")+(window.GardenIcons?window.GardenIcons.svg("sparkle"):"");$("pull-card").textContent="Pull another card"};
})();
