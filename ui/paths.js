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
  // where the way in is, on each place's painting seen from the path (% across and down)
  const spot = {campfire:[50,56],cove:[49,54],pool:[51,55],intuition:[58,48],sun:[51,51],grove:[57,56],self:[52,62],moon:[57,52],library:[56,51],water:[47,48],oracle:[54,55],crypt:[65,49],labyrinth:[50,54],atlas:[52,58]};
  // one small drawing for each place, used wherever the place is named
  const marks = {
    self:'<path d="M12 21v-8M12 17l3-2.500M12 13.500c-4.600 0-7.500-1.800-7.500-4.700 0-2 1.300-3.200 3-3.500C8.200 3.900 9.900 3 12 3s3.800.9 4.500 2.300c1.700.3 3 1.500 3 3.500 0 2.900-2.900 4.700-7.500 4.700zM8.500 21h7"/>',
    grove:'<path d="M5.500 18.500C4.500 10 10 4.500 19.500 4.500c.3 9.500-5 15-14 14zM4 20.500c2-5.300 5.200-8.700 10-11"/>',
    pool:'<path d="M12 3.500c2.900 3.400 4.300 5.700 4.300 7.500a4.300 4.300 0 0 1-8.600 0c0-1.800 1.400-4.100 4.300-7.500zM3.500 17.500c2.800 1.500 5.700 1.500 8.500 0s5.700-1.500 8.500 0M6.500 21c1.800.8 3.700.8 5.500 0s3.700-.8 5.500 0"/>',
    intuition:'<path d="M12 3c.9 5.300 3.300 8 9 9-5.700 1-8.100 3.700-9 9-.9-5.300-3.300-8-9-9 5.700-1 8.100-3.700 9-9zM19 3.500v3M17.500 5h3"/>',
    sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2.800v2.400M12 18.800v2.400M2.800 12h2.400M18.800 12h2.400M5.500 5.500l1.700 1.700M16.800 16.800l1.700 1.700M18.500 5.500l-1.700 1.700M7.200 16.800l-1.700 1.700"/>',
    moon:'<path d="M19.500 14.500A8 8 0 1 1 9.800 4.300a6.400 6.400 0 0 0 9.700 10.200zM17 4.200v2.600M15.700 5.500h2.600"/>',
    labyrinth:'<path d="M12 12.500v-2.300a2.300 2.300 0 1 0-2.300 2.300M12 12.500v3.300a5.600 5.600 0 1 1 5.600-5.600v.6M12 15.800v5M6.800 19.200a9 9 0 1 1 10.500 0"/>',
    oracle:'<rect x="8.200" y="4" width="10" height="14.500" rx="1.600" transform="rotate(8 13 11)"/><path d="M7.400 6.500l-2 .7a1.400 1.400 0 0 0-.9 1.800l3.500 10.300M13.100 8.200c.3 1.900 1.100 2.800 3 3.100-1.900.3-2.800 1.200-3 3.100-.3-1.900-1.100-2.800-3-3.100 1.900-.3 2.800-1.200 3-3.100z"/>',
    water:'<path d="M12 4.500c2 2.300 2.900 4.500 2.900 6.700S13.900 15.300 12 17c-1.900-1.700-2.900-3.600-2.900-5.800S10 6.800 12 4.500zM9.200 13.500C7.900 11 6 9.700 3.600 9.500c.3 4.300 3.200 7 8.400 7.500 5.200-.5 8.100-3.200 8.400-7.500-2.400.2-4.300 1.500-5.600 4M5 20.500c2.300-1.100 4.700-1.100 7 0s4.700 1.100 7 0"/>',
    crypt:'<path d="M7.500 4h9L21 9.500 12 21 3 9.500zM3 9.500h18M12 21L8.300 9.500 10.500 4M12 21l3.700-11.500L13.500 4"/>',
    library:'<path d="M12 6.500C9.700 4.900 6.700 4.400 3 4.700v13.600c3.700-.3 6.700.2 9 1.800 2.300-1.600 5.300-2.100 9-1.800V4.700c-3.700-.3-6.700.2-9 1.800zM12 6.500v13.600"/>',
    campfire:'<path d="M12.300 2.800c.3 3.300 4.900 5.200 4.900 9.700a5.200 5.200 0 0 1-10.400 0c0-2 .9-3.300 2-4.300.2 1.500.8 2.300 1.700 2.700-.4-3.300.2-6.100 1.800-8.100zM4.500 21l15-2.600M4.500 18.400l15 2.600"/>',
    cove:'<path d="M12 20.500l-2.600-1.300C5.600 17.300 3.200 14 3.200 10.300 4.900 6.700 8.100 4.500 12 4.500s7.100 2.200 8.800 5.800c0 3.700-2.400 7-6.200 8.900zM12 20.500v-16M12 20.500L7.300 6M12 20.500L16.700 6M12 20.500L3.500 11.500M12 20.500l8.500-9"/>',
    atlas:'<path d="M6 3.500h11.500a1 1 0 0 1 1 1V20H7a2 2 0 0 1-2-2V5.500a2 2 0 0 1 1-2zM5 18a2 2 0 0 1 2-2h11.500M12 6.500c.3 2 1.200 2.900 3.200 3.200-2 .3-2.900 1.200-3.200 3.200-.3-2-1.200-2.900-3.200-3.200 2-.3 2.900-1.200 3.200-3.200z"/>'
  };
  const icon = id => '<svg viewBox="0 0 24 24" aria-hidden="true">'+(marks[id]||marks.atlas)+'</svg>';
  return {loop,names,short,invitation,looks,look,adjacent,path,spot,icon};
})();
