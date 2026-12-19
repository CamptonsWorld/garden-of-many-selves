/* A single, circular route. Map numbers, the footpath and the wardrobe use the same order. */
window.GardenTrail = (() => {
  const names = Object.fromEntries(window.gardenPlaces.map(p => [p[0],p[1]]));
  const loop = ["self","grove","pool","intuition","sun","moon","labyrinth","oracle","water","crypt","library","atlas","cove"];
  const short = {self:"Tree",grove:"Grove",pool:"Pool",intuition:"Stars",sun:"Sun",moon:"Moon",labyrinth:"Maze",oracle:"Oracle",water:"Waters",crypt:"Crypt",library:"Library",atlas:"Atlas",cove:"Cove"};
  const invitation = {
    self:"Plant a seed in your garden plot", grove:"Rest on the bench or breathe with the light",
    pool:"Write a reflection by the water", intuition:"Read your birth sky", sun:"Try a small act of courage",
    moon:"Keep a dream or visit the campfire", labyrinth:"Walk the maze or play a game",
    oracle:"Choose a reading with Dani", water:"Meet Dani by the spring", crypt:"Unlock the Hidden Library",
    library:"Choose a free practice",atlas:"Revisit your journal and flowers",cove:"A weekly circle beside the sea"
  };
  const looks = {
    self:["roots",0,"Oak leaves & leather","She carries a pouch of seeds beneath an oak-leaf mantle. Which seed will you plant today?"],
    grove:["springs",2,"The fern cloak","Ferns follow the hem of her cloak. Two acorns hold it near the little light at her heart."],
    pool:["roots",1,"Violets in moonlight","Wild violets float across sheer layers of blue. A silver drop catches the light of the pool."],
    intuition:["skies",0,"The star chart","On a clear night, the stars embroidered on her cloak seem close enough to touch."],
    sun:["skies",1,"Cloth of sunlight","Warm gold catches the first light above the terrace."],
    moon:["skies",2,"The moonflower","Silver curls and soft lavender gleam in the evening garden."],
    labyrinth:["paths",0,"The copper thread","The single path of a labyrinth winds from her clasp to the hem of her gown."],
    oracle:["springs",1,"Velvet & starlight","Three tiny cards hang at her waist. Which one catches your eye?"],
    water:["springs",0,"The water lily","Gold ripples run across sea-glass silk. A white lily opens at her collar."],
    crypt:["paths",1,"The amethyst key","A dark mantle gathers around the glow of a single amethyst."],
    library:["roots",2,"The keeper of books","She keeps a little book at her side, tucked against wine-red brocade."],
    cove:["springs",0,"The water lily","Lumina follows the creek in the same sea-glass silk she wears at Healing Waters."],
    atlas:["paths",2,"The cartographer","A brass compass, a roll of parchment and a sky full of gold for finding the way home."]
  };
  function look(el,id) {
    const [sheet,n,title] = looks[id];
    el.style.setProperty('--painting','url("'+new URL('art/wardrobe/',document.baseURI).href+sheet+'.png")');
    el.style.setProperty('--panel',n*50+'%');
    el.setAttribute('aria-label','Lumina in '+names[id]+' · '+title);
  }
  function adjacent(id,step) { return loop[(loop.indexOf(id)+step+loop.length)%loop.length]; }
  return {loop,names,short,invitation,looks,look,adjacent};
})();
