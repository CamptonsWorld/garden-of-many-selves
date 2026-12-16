(()=>{
"use strict";
const plants={
 lavender:{
  name:"English lavender", latin:"Lavandula angustifolia", shape:"Narrow gray-green leaves and upright stalks topped with small violet flowers.",
  tradition:"Lavender’s fragrance has long been used in baths and perfumery.",
  evidence:"Whether lavender aromatherapy helps stress or sleep is still uncertain.",
  caution:"Lavender may interact with sedating medicines.", meaning:"A pause you chose to take.",
  plant:"https://plants.ces.ncsu.edu/plants/lavandula-angustifolia/", health:"https://www.nccih.nih.gov/health/lavender"
 },
 chamomile:{
  name:"German chamomile", latin:"Matricaria chamomilla", shape:"White rays around a raised yellow center, with fine, threadlike leaves.",
  tradition:"Chamomile tea has traditionally been part of bedtime rituals.",
  evidence:"Research has not established that chamomile helps insomnia.",
  caution:"People allergic to ragweed or related plants are more likely to react.", meaning:"An evening you let be enough.",
  plant:"https://plants.ces.ncsu.edu/plants/matricaria-chamomilla/", health:"https://www.nccih.nih.gov/health/sleep-disorders-and-complementary-health-approaches", safety:"https://www.nccih.nih.gov/health/chamomile"
 },
 peppermint:{
  name:"Peppermint", latin:"Mentha × piperita", shape:"Pairs of toothed leaves and small lavender flowers clustered near stem tips.",
  tradition:"The leaves flavor foods and teas. Peppermint has also been used traditionally for digestive discomfort.",
  evidence:"Studies suggesting benefit for adult IBS symptoms used specific coated peppermint-oil capsules, not leaves or tea.",
  caution:"Keep peppermint oil away from infants’ and young children’s faces; inhaled menthol can affect breathing.", meaning:"A fresh start, however small.",
  plant:"https://plants.ces.ncsu.edu/plants/mentha-x-piperita/", health:"https://www.nccih.nih.gov/health/peppermint-oil"
 }
};
const sprig='<path d="M49 111C49 84 47 46 59 20 M49 105C39 79 35 56 31 39 M50 101C66 71 75 60 78 48" fill="none" stroke="#8eaf92" stroke-width="1.6" stroke-linecap="round"/>';
const e=(x,y,rx,ry,c,other="")=>'<ellipse cx="'+x+'" cy="'+y+'" rx="'+rx+'" ry="'+ry+'" fill="'+c+'" '+other+'/>';
function lavender(){
 let s=sprig+'<path fill="#9db6a4" d="M47 87Q31 76 25 64Q39 72 47 87ZM47 81Q55 70 65 66Q57 77 47 81ZM43 73Q31 67 23 56Q37 60 43 73ZM58 84Q68 74 82 71Q76 80 58 84ZM69 65Q79 58 90 57Q81 64 69 65ZM38 63Q39 51 47 44Q44 56 38 63ZM51 54Q62 47 69 43Q61 53 51 54Z"/>';
 for(const [x,y,h] of [[58,19,6],[30,37,5],[78,46,4]])for(let i=0;i<h;i++){
  const v=y+i*3.7,u=x-i*.40,r=1.3+i*.36;
  s+=e(u-1.6,v,r,1.7,i%2?"#bda7e0":"#8c72b5")+e(u+2,v-.8,r,1.6,"#d3b8ed")+e(u+.4,v+1,1.2,1.5,"#9f8bc9");
 }
 return s;
}
function chamomile(){
 let s=sprig;
 for(const [x,y,flip] of [[44,89,-1],[48,76,1],[39,67,-1],[55,84,1],[64,70,1],[49,59,-1]]){
  let head='M'+x+' '+y+'q'+(flip*6)+' -10 '+(flip*14)+' -18';
  for(let i=1;i<5;i++){const u=x+flip*i*2.4,v=y-i*3.2;head+='M'+u+' '+v+'l'+(flip*4)+' -8M'+u+' '+v+'l'+(flip*8)+' -1';}
  s+='<path d="'+head+'" stroke="#a6bf89" stroke-width=".85" stroke-linecap="round" fill="none"/>';
 }
 for(const [x,y,scale] of [[58,20,1],[30,39,.73],[78,46,.66]]){
  s+='<g transform="translate('+x+' '+y+') scale('+scale+')">';
  for(let i=0;i<12;i++)s+=e(0,-9,2.05,5.6,i%2?"#fff5de":"#f1eddb",'transform="rotate('+i*30+')"');
  s+=e(0,0,6.2,5.3,"#c98e36")+e(-.5,-1.8,5.4,4.2,"#efd47b");
  for(const [a,b] of [[-3,-2],[-1,-3],[1,-2],[3,-1],[-2,0],[0,0],[2,1]])s+=e(a,b,.55,.5,"#ab7228");
  s+='</g>';
 }
 return s;
}
function mint(){
 let s='<path d="M50 111Q46 80 50 21" fill="none" stroke="#a6c591" stroke-width="2"/>';
 const leaf='M0 0C-7 0 -10 -5 -12 -5L-13 -7 -17 -8 -17 -10 -21 -11 -20 -13 -24 -16 -19 -17 -18 -19 -15 -17 -13 -18 -10 -15 -8 -15C-5 -11 -3 -5 0 0Z';
 for(const [y,k] of [[94,1.06],[78,1.23],[61,.97],[47,.67]]){
  for(const direction of [-1,1])s+='<g transform="translate(49 '+y+') scale('+k*direction+' '+k+')"><path d="'+leaf+'" fill="'+(direction===1?"#658e66":"#92ae79")+'" stroke="#aac692" stroke-width=".45"/><path d="M0 0Q-12 -9 -23 -16M-8 -6l-2 -6m-4 2l-2 -5m6 7l-6 -1" fill="none" stroke="#c6d8a4" stroke-width=".6"/></g>';
 }
 for(let i=0;i<5;i++){
  const y=22+i*4;
  s+=e(49,y,3.2+i*.55,1.7,"#bcc7a8")+e(45-i*.35,y-.25,1.9,1.4,"#c6a8d5")+e(52+i*.5,y+.6,1.8,1.45,"#a887c1")+e(49,y-1.5,1.5,1.1,"#d7bcdf");
 }
 return s;
}
const drawings={lavender,chamomile,peppermint:mint};
function art(id){
 if(!Object.hasOwn(drawings,id))return "";
 return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 120" role="img" aria-label="'+plants[id].name+' botanical illustration">'+
  '<circle cx="50" cy="53" r="39" fill="none" stroke="#c5b1e2" opacity=".18" stroke-dasharray="1.5 4"/>'+
  e(15,32,1.2,1.2,"#e8cea0")+e(85,73,1.15,1.15,"#e8cea0")+
  drawings[id]()+"</svg>";
}
window.GardenBotany=Object.freeze({plants,art});
})();
