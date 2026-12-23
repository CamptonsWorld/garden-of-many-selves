window.gardenPlaces=[
["pool","Reflection Pool","Pool","Write or revisit a reflection.","Walk across the stepping stone toward the still water.","Sit at the water","Keep a reflection","pool",25,20],
["intuition","Star Observatory","Observatory","Make a birth chart or reflect on an astrology prompt.","Follow the steps to a room for looking up and looking inward.","Approach the telescope","Make a birth chart","intuition",52,12],
["sun","Sun Terrace","Sun Terrace","Reflect on how you show up in the world.","Pass between the columns to the open terrace.","Step onto the terrace","Explore a Sun Terrace prompt","sun",79,17],
["grove","Quiet Grove","Quiet Grove","A quiet seat beneath the trees.","The path leads to a bench beneath the trees.","Sit on the bench","Take a moment of rest","grove",15,43],
["self","Tree of Self","Tree of Self","Your garden plot is here, beside the little fairy house.","Follow the stone path under the oak to plant or tend a seed.","Explore the Tree of Self","Plant an intention","self",44,46],
["moon","Moon Garden","Moon Garden","Write down a dream or an image you remember.","Follow the stone steps down to the moon gate below the cliff.","Enter the moon gate","Open a dream prompt","moon",82,44],
["library","Wisdom Library","Library","Browse free prompts and grounding practices.","Follow the woodland path to the warmly lit library door.","Go to the reading table","Browse the free practices","library",19,69],
["water","Healing Waters","Healing Waters","Reflect by the spring or see Dani’s services.","Follow the path to the shrine, where a shallow pool spills into the creek.","Approach the water shrine","Explore Reiki","booking",66,73],
["oracle","Oracle Nook","Oracle Nook","Draw a card for a written reflection.","Follow the path into the sheltered nook for a written reflection.","Sit at the card table","Draw one card","reading",86,66],
["crypt","The Shadow Crypt","Shadow Crypt","Explore a pattern with a journal prompt.","Follow the stairs toward the light.","Descend the stairs","Choose a reflection prompt","crypt",44,72],
["labyrinth","The Labyrinth","Labyrinth","Play with first hunches, walk a maze, or try Hidden Symbols.","Follow the path between the lanterns into the yew hedges.","Enter the Labyrinth","Choose an intuition game","labyrinth",65,46],
["atlas","Personal Atlas","Atlas","A private manuscript for the practices and moments you choose to keep.","Step into the writing alcove and open the book on the desk.","Open the manuscript","Open the Personal Atlas","atlas",52,55],
["campfire","The Campfire","Campfire","Find a seat by the fire beside Moon Garden overlooking the sea.","Follow the light through the wisteria.","Step into the clearing","Sit by the fire","campfire",73,56],
["cove","The Cove Community","Cove","Come to the weekly table or sit by the tide.","Follow the creek from Healing Waters to the sea.","Step under the lanterns","Join the circle","cove",76,85]
];

// Keep offline file:// playback aligned to its existing embedded classic-map texture.
const classicPinPositions=window.gardenPlaces.map(p=>({id:p[0],x:p[8],y:p[9]}));
const coastalPins = {campfire:[91,48],atlas:[51.1,53.1],cove:[81,78],pool:[24.67,20.02],intuition:[50.72,12.89],sun:[81.05,15.14],grove:[16.28,42.77],self:[40.56,38.87],moon:[82.36,43.36],library:[20.05,63.77],water:[63.02,67.19],oracle:[84.96,62.60],crypt:[40.82,65.23],labyrinth:[63.15,44.14]};
window.gardenMap={
 campfire:{id:"campfire",x:location.protocol==="file:"?73:coastalPins.campfire[0],y:location.protocol==="file:"?56:coastalPins.campfire[1]},
 referenceImage:"art/world.webp",
 referencePlaces:classicPinPositions,
 image:location.protocol==="file:"?"art/world.webp":"art/world-coastal-map.webp",
 doorsteps:location.protocol==="file:"?null:{campfire:[89,51],atlas:[51,56],cove:[79,81],door:[47.98,92.09],pool:[23.50,31.74],intuition:[50.65,25.00],sun:[76.69,27.34],grove:[17.84,48.73],self:[42.19,51.66],moon:[82.94,51.86],library:[20.31,73.73],water:[60.22,75.98],oracle:[79.17,71.19],crypt:[40.17,75.88],labyrinth:[60.61,52.93]}
};
if(location.protocol!=="file:"){
 for (const place of window.gardenPlaces) {if(coastalPins[place[0]])[place[8],place[9]]=coastalPins[place[0]];}
}
