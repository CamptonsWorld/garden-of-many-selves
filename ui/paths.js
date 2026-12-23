/* A single, circular route. Map numbers, the footpath and the wardrobe use the same order. */
window.GardenTrail = (() => {
  const names = Object.fromEntries(window.gardenPlaces.map(p => [p[0],p[1]]));
  const loop = ["self","grove","pool","intuition","sun","moon","labyrinth","oracle","water","crypt","library","campfire","cove"];
  const short = {self:"Tree",grove:"Grove",pool:"Pool",intuition:"Stars",sun:"Sun",moon:"Moon",labyrinth:"Maze",oracle:"Oracle",water:"Waters",crypt:"Crypt",library:"Library",campfire:"Fire",atlas:"Atlas",cove:"Cove"};
  const invitation = {
    self:"Plant a seed in your garden plot", grove:"Rest on the bench",
    pool:"Write a reflection by the water", intuition:"Read your birth sky", sun:"Try a small act of courage",
    moon:"Explore the Moon, a dream or the campfire", labyrinth:"Walk the maze or play a game",
    oracle:"Draw a card for reflection", water:"Meet Dani by the spring", crypt:"Unlock the Hidden Library",
    library:"Choose a free practice",campfire:"Find the fire beside Moon Garden overlooking the sea",atlas:"Revisit your journal and flowers",cove:"A weekly circle beside the sea"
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
    campfire:["skies",2,"Moonflowers by the fire","Lumina keeps her Moon Garden cloak on for the walk to the fire."],
    atlas:["paths",2,"The cartographer","A brass compass, a roll of parchment and a sky full of gold for finding the way home."]
  };
  function look(el,id) {
    const [sheet,n,title] = looks[id];
    el.style.setProperty('--painting','url("'+new URL('art/wardrobe/',document.baseURI).href+sheet+'.webp")');
    el.style.setProperty('--panel',n*50+'%');
    el.setAttribute('aria-label','Lumina in '+names[id]+' · '+title);
  }
  function adjacent(id,step) { return loop[(loop.indexOf(id)+step+loop.length)%loop.length]; }
  // One leg at a time, traced over the bends and forks of the coastal painting.
  // The map and the gallery use different projections of the same landmarks.
  const legs = {
    door:[[48,93],[48,86],[57,81],[60,77],[50,73],[53,65],[43,58],[43,52]],
    self:[[43,53],[39,54],[33,55],[26,54],[24,49],[18,50]],
    grove:[[18,50],[24,49],[28,39],[23,33],[24,28]],
    pool:[[23,32],[28,38],[24,49],[30,55],[42,54],[51,52],[50,47],[53,40],[47,33],[51,26]],
    intuition:[[51,26],[47,34],[53,40],[60,37],[63,31],[77,27]],
    sun:[[77,27],[74,34],[70,40],[74,47],[80,52],[83,50]],
    moon:[[83,51],[77,55],[74,59],[68,57],[61,54]],
    labyrinth:[[61,54],[68,57],[74,59],[73,68],[80,71]],
    oracle:[[80,71],[75,76],[72,81],[66,77],[58,78],[58,74]],
    water:[[58,75],[51,73],[53,66],[48,60],[43,62],[42,69]],
    crypt:[[40,74],[34,78],[29,79],[22,77],[19,74]],
    library:[[20,74],[29,71],[30,63],[37,59],[47,61],[53,60],[55,55],[61,54],[68,57],[74,61],[81,51],[84,50],[89,51]],
    campfire:[[89,51],[84,50],[81,51],[77,58],[74,61],[73,67],[80,71],[78,76],[79,81]],
    cove:[[79,81],[78,76],[71,81],[66,78],[58,78],[51,73],[53,65],[43,58],[43,52]]
  };
  function path(id,pin,project){
    if(!loop.includes(id))id="door";
    const pts=legs[id].map(([x,y])=>project(x,y));
    if(id!=="door")pts.unshift(pin(id));
    pts.push(pin(id==="door"?"self":adjacent(id,1)));
    const xy=p=>p.x.toFixed(1)+" "+p.y.toFixed(1);
    let d="M"+xy(pts[0]);
    for(let i=1;i<pts.length-1;i++){
      const a=pts[i],b=pts[i+1];
      d+=" Q"+xy(a)+" "+xy({x:(a.x+b.x)/2,y:(a.y+b.y)/2});
    }
    return d+" L"+xy(pts.at(-1));
  }
  return {loop,names,short,invitation,looks,look,adjacent,path};
})();
