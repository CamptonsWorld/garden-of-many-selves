(function(root){
  const steps={up:[0,-1],left:[-1,0],down:[0,1],right:[1,0]};
  const width=13,height=13,start=162,goal=84;
  const xy=i=>[i%width,Math.floor(i/width)];
  function seeded(s){return ()=>((s=Math.imul(1664525,s)+1013904223>>>0)/4294967296);}
  function build(seed){
    const random=seeded(seed), links=Array.from({length:width*height},()=>[]);
    const seen=new Set([start]), stack=[start];
    while(stack.length){
      const cur=stack.at(-1),[x,y]=xy(cur);
      const next=Object.values(steps).map(([dx,dy])=>[x+dx,y+dy]).filter(([a,b])=>a>=0&&a<width&&b>=0&&b<height&&!seen.has(b*width+a));
      if(!next.length){stack.pop();continue}
      const [a,b]=next[Math.floor(random()*next.length)],i=b*width+a;
      links[cur].push(i);links[i].push(cur);seen.add(i);stack.push(i);
    }
    return links;
  }
  function route(links,from,to){
    const queue=[from],prev=new Map([[from,null]]);
    for(const a of queue){
      if(a===to){const out=[];for(let i=a;i!==null;i=prev.get(i))out.push(i);return out.reverse()}
      for(const b of links[a]) if(!prev.has(b)){prev.set(b,a);queue.push(b)}
    }
    return [];
  }
  function makeMaze(){
    const links=build(25), path=route(links,start,goal);
    const offPath=links.map((a,i)=>i).filter(i=>!path.includes(i)&&links[i].length===1);
    const used=new Set();
    function side(f){
      const anchor=path[Math.round((path.length-1)*f)];
      const options=offPath.filter(i=>!used.has(i)&&route(links,anchor,i).length>=5);
      options.sort((a,b)=>route(links,anchor,a).length-route(links,anchor,b).length);
      const i=options[0]??anchor;used.add(i);return i;
    }
    return {links,path,stops:[
      {id:'color',at:path[12],icon:'◈',name:'Prism Well',text:'A little light pools inside the stone. Lift a color from the water, then see what the prism reveals.',game:'color-game',artifact:'Prism Shard'},
      {id:'bench',at:side(.34),icon:'❧',name:'Fern Bench',text:'This side path ends at a bench tucked beneath the ferns. Stay for a breath, or turn back when you’re ready.',artifact:'Fern Token'},
      {id:'shape',at:path[Math.floor(path.length*.62)],icon:'◇',name:'Shape Reliquary',text:'Four carvings circle a sealed tile. Which shape comes to mind before you lift it?',game:'shape-game',artifact:'Carved Moonstone'},
      {id:'arch',at:side(.75),icon:'♧',name:'Ivy Arch',text:'The ivy grows around an old brass bell. A small clasp has slipped loose into the moss.',artifact:'Ivy Clasp'},
      {id:'finish',at:goal,icon:'✿',name:'Moonflower Court',text:'The hedge opens to a quiet court. You found the moonflower. You can still retrace your steps and visit any side paths you missed.',artifact:'Moonflower Cameo'}
    ]};
  }
  function neighbor(links,from,dir){
    const pair=steps[dir];if(!pair)return null;
    const [x,y]=xy(from),[a,b]=[x+pair[0],y+pair[1]];
    if(a<0||a>=width||b<0||b>=height)return null;
    const i=b*width+a;return links[from].includes(i)?i:null;
  }
  const api={width,height,start,goal,xy,steps,makeMaze,route,neighbor,seeded};
  if(typeof module!=='undefined')module.exports=api;else root.LabyrinthModel=api;
})(globalThis);
