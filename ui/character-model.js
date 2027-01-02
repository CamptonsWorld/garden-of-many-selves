/* Garden of Many Selves · the character, in one place.
   Every page that shows or changes someone's character (the character sheet, the Atlas, the 3D places, the
   profile and the people you walk with) reads and writes it through window.GardenCharacter, so there is one
   shape and one key. It stays in this browser (localStorage "garden-character-v1") and is never sent.

   Shape (every field optional; the first eight are the original character page's and keep their names):
     name, chapter, guide (free text, the old "animal guide"), sun, moon, rising, herb, tarot,
     familiar { kind (one of FAMILIARS' ids, or "other"), name, color, nature (how it is with you),
       style (its look, from the dressing page: world/src/places/familiar-kinds.js says what each word means),
       looks (kept looks, up to 8 of { name, kind, style }) },
     look { skin, hair, hairStyle (HAIR_STYLES), cloak, scarf, glow, glasses (bool), flowers (bool) },
     element ("" or one of ELEMENTS' ids), gifts (up to 3 of GIFTS), updated (ISO time of the last save),
     avatar (the low-poly figure from the wardrobe, wardrobe.html: see world/src/places/avatar-kinds.js for its fields,
       which that file checks properly; here it is only kept tidy), or null before one is made,
     looks (up to 8 kept figures, each { name, avatar }), and
     walker ("self" to walk the 3D Garden as your own figure, otherwise "lumina")
*/
(()=>{
"use strict";
const KEY="garden-character-v1";
const SIGNS=["Aries","Taurus","Gemini","Cancer","Leo","Virgo","Libra","Scorpio","Sagittarius","Capricorn","Aquarius","Pisces"];
const GLYPHS=["\u2648\uFE0E","\u2649\uFE0E","\u264A\uFE0E","\u264B\uFE0E","\u264C\uFE0E","\u264D\uFE0E","\u264E\uFE0E","\u264F\uFE0E","\u2650\uFE0E","\u2651\uFE0E","\u2652\uFE0E","\u2653\uFE0E"];
const HERBS=["English lavender","German chamomile","Peppermint","Rosemary","Lemon balm","Basil","Thyme","Violet"];
const TAROT=["The Fool","The Magician","The High Priestess","The Empress","The Emperor","The Hierophant","The Lovers","The Chariot","Strength","The Hermit","Wheel of Fortune","Justice","The Hanged Man","Death","Temperance","The Devil","The Tower","The Star","The Moon","The Sun","Judgement","The World"];
/* familiars: each a painted medallion cut from the Garden's own paintings (art/sheets/fam-*.webp); body tells the 3D places how to build it */
const FAMILIARS=[
 {id:"fox",name:"Fox",line:"Clever, warm and quick to find the hidden gate.",body:"fox",color:"#e0823a"},
 {id:"owl",name:"Owl",line:"Keeps watch at night and sees what others miss.",body:"owl",color:"#b08a5e"},
 {id:"fawn",name:"Fawn",line:"Gentle and new, trusting the bluebell path.",body:"fawn",color:"#c78a52"},
 {id:"cat",name:"Black cat",line:"Moonlit company with a green ribbon.",body:"cat",color:"#2a2530"},
 {id:"hedgehog",name:"Hedgehog",line:"Small, bristly, and fond of tarts.",body:"hedgehog",color:"#a08566"},
 {id:"dragon",name:"Little gold dragon",line:"A spark of courage that glows in the dark.",body:"dragon",color:"#f2bf4a"},
 {id:"duckling",name:"Teacup duckling",line:"Cheerful, curious, always ready for tea.",body:"duckling",color:"#f5d35a"},
 {id:"butterfly",name:"Star butterfly",line:"Made of starlight; arrives when you need wonder.",body:"butterfly",color:"#ffe08a"},
 {id:"snail",name:"Snail",line:"Slow is a speed too. Carries home everywhere.",body:"snail",color:"#9a5a32"}
];
const ELEMENTS=[
 {id:"earth",name:"Earth",line:"Roots, patience, the body",color:"#8fa65a"},
 {id:"water",name:"Water",line:"Feeling, flow, intuition",color:"#6f9fc4"},
 {id:"fire",name:"Fire",line:"Courage, spark, will",color:"#e0874a"},
 {id:"air",name:"Air",line:"Thought, breath, words",color:"#c9d3e6"},
 {id:"spirit",name:"Spirit",line:"Wonder, the unseen",color:"#c3a3e8"}
];
const GIFTS=["Curiosity","Patience","Courage","Tenderness","Humor","Intuition","Steadiness","Wonder","Honesty","Rest","Creativity","Kindness","Resilience","Playfulness","Listening","Hope"];
const HAIR_STYLES=[["curls","Curls"],["waves","Long waves"],["straight","Long and straight"],["short","Short"],["braid","Braid"],["bun","Bun"]];
const PALETTE={
 skin:["#f6dcc6","#eec3a2","#dba37c","#c68a5e","#a26a45","#7c4c2f","#5a3622"],
 hair:["#f1ead9","#e5c27a","#c98a4b","#a35a2c","#6b3c22","#3b2518","#16110e","#9a8fb8","#7a4f8f","#4f7a6a"],
 cloak:["#4f6a35","#3f5a4a","#6b7a3a","#2f4a5e","#5a3a5e","#6e4a2c","#334034"],
 scarf:["#6e2a4c","#8a3a5a","#4a2a5e","#a0524a","#2e5a5a","#b08a3a","#ece2cf"],
 glow:["#f4c96b","#ffd9a0","#c3a3e8","#9fd0e8","#b6e0a0","#ffb3c8"]
};
const DEFAULT_LOOK={skin:"#eec3a2",hair:"#6b3c22",hairStyle:"waves",cloak:"#4f6a35",scarf:"#6e2a4c",glow:"#f4c96b",glasses:false,flowers:true};

const txt=(v,n)=>typeof v==="string"?v.replace(/[\u0000-\u001f]/g," ").trim().slice(0,n):"";
const choice=(v,list)=>list.includes(v)?v:"";
const hex=(v,fallback)=>typeof v==="string"&&/^#[0-9a-f]{6}$/i.test(v)?v.toLowerCase():fallback;
const famIds=FAMILIARS.map(f=>f.id);
/* the figure's fields (world/src/places/avatar-kinds.js knows what each may be; this only keeps the shape small and safe) */
const AVATAR_KEYS=["build","chest","skin","ears","face","eyes","eyeColor","brows","mouth","marks","beard","hair","hairColor","tips","flowers","glasses","outfit","main","second","trim","hat","held","back","scarf","glow","nose","lips","lipColor","earrings","pattern"];
function cleanAvatar(a){
 if(!a||typeof a!=="object"||Array.isArray(a))return null;
 const out={};
 for(const k of AVATAR_KEYS){const x=a[k];if(typeof x==="boolean"||(typeof x==="string"&&(/^[a-z][a-z-]{0,23}$/.test(x)||/^#[0-9a-f]{6}$/i.test(x)||x==="")))out[k]=typeof x==="string"?x.toLowerCase():x}
 return Object.keys(out).length?out:null;
}
const MAX_LOOKS=8;
/* a familiar's look: short words (which hat, which marks) and colours. What the words mean is familiar-kinds.js's to say. */
const FAM_COLOURS=["coat","pale","deep","accent","eyes","markColor"],FAM_KEYS=[...FAM_COLOURS,"mark","hat","hatColor","hatSecond","neck","neckColor","neckSecond","back","backColor","backSecond","aura","auraColor","auraSecond","trick","shine","size"];
function cleanStyle(s){
 if(!s||typeof s!=="object"||Array.isArray(s))return null;
 const out={};
 for(const k of FAM_KEYS){const x=s[k];if(typeof x==="string"&&(/^[a-z][a-z-]{0,23}$/.test(x)||/^#[0-9a-f]{6}$/i.test(x)))out[k]=x.toLowerCase()}
 return Object.keys(out).length?out:null;
}
const cleanFamLooks=v=>Array.isArray(v)?v.map(x=>x&&typeof x==="object"&&famIds.includes(x.kind)?{name:txt(x.name,30),kind:x.kind,style:cleanStyle(x.style)||{}}:null).filter(Boolean).slice(0,MAX_LOOKS):[];

function normalize(v){
 v=v&&typeof v==="object"&&!Array.isArray(v)?v:{};
 const f=v.familiar&&typeof v.familiar==="object"?v.familiar:{},l=v.look&&typeof v.look==="object"?v.look:{};
 const kind=famIds.includes(f.kind)||f.kind==="other"?f.kind:"";
 const out={
  name:txt(v.name,38),chapter:txt(v.chapter,65),guide:txt(v.guide,38),
  sun:choice(v.sun,SIGNS),moon:choice(v.moon,SIGNS),rising:choice(v.rising,SIGNS),herb:choice(v.herb,HERBS),tarot:choice(v.tarot,TAROT),
  familiar:{kind,name:txt(f.name,38),color:hex(f.color,""),...(cleanStyle(f.style)?{style:cleanStyle(f.style)}:{}),...(/^[a-z]{2,12}$/.test(f.nature||"")?{nature:f.nature}:{}),...(cleanFamLooks(f.looks).length?{looks:cleanFamLooks(f.looks)}:{})},
  look:{skin:hex(l.skin,DEFAULT_LOOK.skin),hair:hex(l.hair,DEFAULT_LOOK.hair),hairStyle:HAIR_STYLES.some(([id])=>id===l.hairStyle)?l.hairStyle:DEFAULT_LOOK.hairStyle,
   cloak:hex(l.cloak,DEFAULT_LOOK.cloak),scarf:hex(l.scarf,DEFAULT_LOOK.scarf),glow:hex(l.glow,DEFAULT_LOOK.glow),glasses:l.glasses===true,flowers:l.flowers===undefined?DEFAULT_LOOK.flowers:l.flowers===true},
  element:ELEMENTS.some(e=>e.id===v.element)?v.element:"",
  gifts:Array.isArray(v.gifts)?[...new Set(v.gifts.filter(g=>GIFTS.includes(g)))].slice(0,3):[],
  updated:typeof v.updated==="string"&&Number.isFinite(Date.parse(v.updated))?v.updated:"",
  avatar:cleanAvatar(v.avatar),
  looks:Array.isArray(v.looks)?v.looks.map(x=>x&&typeof x==="object"&&cleanAvatar(x.avatar)?{name:txt(x.name,30),avatar:cleanAvatar(x.avatar)}:null).filter(Boolean).slice(0,MAX_LOOKS):[]
 };
 out.walker=v.walker==="self"&&out.avatar?"self":"lumina";
 return out;
}
function readRaw(){try{const s=localStorage.getItem(KEY);return s===null?null:JSON.parse(s)}catch{return null}}
const read=()=>normalize(readRaw());
const exists=()=>readRaw()!==null;
/** Saves the character (merged over what is there). Returns the saved model, or null if this browser can't keep it. */
function write(next){
 const prev=read();
 next=next&&typeof next==="object"?{...next}:{};
 /* the painted look changed on its own (the sheet's dressing room, the Mirror Bower): the figure follows its colours */
 if(next.look&&typeof next.look==="object"&&!("avatar" in next)&&prev.avatar){
  const was=prev.look,now={...was,...next.look},av={...prev.avatar};let moved=false;
  for(const [l,a] of [["skin","skin"],["hair","hairColor"],["cloak","main"],["glow","glow"],["glasses","glasses"]])if(now[l]!==was[l]){av[a]=now[l];moved=true}
  if(now.scarf!==was.scarf&&av.scarf){av.scarf=now.scarf;moved=true}
  const HAIR_3D={curls:"curls",waves:"waves",straight:"long",short:"short",braid:"braid",bun:"bun"};
  if(now.hairStyle!==was.hairStyle&&HAIR_3D[now.hairStyle]){av.hair=HAIR_3D[now.hairStyle];moved=true}
  if(moved)next.avatar=av;
 }
 /* a part of the familiar changed: the rest of it stays. Another kind comes in its own colours, in the same clothes */
 if(next.familiar&&typeof next.familiar==="object"){
  const was=prev.familiar,f=next.familiar={...was,...next.familiar};
  if(f.kind!==was.kind&&f.style&&JSON.stringify(f.style)===JSON.stringify(was.style)){f.style={...f.style};for(const k of [...FAM_COLOURS,"mark"])delete f.style[k]}
 }
 const merged=normalize({...prev,...next,updated:new Date().toISOString()});
 try{localStorage.setItem(KEY,JSON.stringify(merged))}catch{return null}
 try{dispatchEvent(new CustomEvent("garden-character",{detail:merged}))}catch{}
 return merged;
}
/** A thing of the familiar's that is no longer theirs (traded away): it comes off, and the look is saved. id: fam-hat-acorn. */
function takeOff(id){
 const m=/^fam-([a-z]+)-([a-z]+)$/.exec(id||""),f=read().familiar;
 return m&&f.style?.[m[1]]===m[2]?write({familiar:{style:{...f.style,[m[1]]:"none"}}}):null;
}
function clear(){try{localStorage.removeItem(KEY);dispatchEvent(new CustomEvent("garden-character",{detail:null}));return true}catch{return false}}
const familiarOf=m=>FAMILIARS.find(f=>f.id===m?.familiar?.kind)||null;
const familiarName=m=>m?.familiar?.name||m?.guide||familiarOf(m)?.name||"";
const signGlyph=s=>GLYPHS[SIGNS.indexOf(s)]||"";

/* ------------------------------------------------------------------ drawing */
const esc=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function shade(h,k){const n=parseInt(h.slice(1),16);let r=n>>16,g=n>>8&255,b=n&255;const t=k<0?0:255,p=Math.abs(k);r=Math.round(r+(t-r)*p);g=Math.round(g+(t-g)*p);b=Math.round(b+(t-b)*p);return"#"+((1<<24)|(r<<16)|(g<<8)|b).toString(16).slice(1)}
let uid=0;
/** The character's cameo portrait, as an SVG string (viewBox 0 0 240 300). */
function portraitSVG(model,{label=true,frame=true}={}){
 const m=normalize(model),L=m.look,id="gp"+(++uid),skin=L.skin,sk2=shade(skin,-.18),hair=L.hair,h2=shade(hair,-.32),h3=shade(hair,.22),cl=L.cloak,cl2=shade(cl,-.35),cl3=shade(cl,.25),sc=L.scarf,sc2=shade(sc,-.3),gold="#e8c77a";
 const back={
  curls:()=>{let s="";const r=[[120,92,46],[80,104,30],[160,104,30],[70,140,28],[170,140,28],[74,176,26],[166,176,26],[94,72,28],[146,72,28],[120,62,26],[84,206,20],[156,206,20]];for(const [x,y,rr] of r)s+=`<circle cx="${x}" cy="${y}" r="${rr}" fill="${hair}"/><path d="M${x-rr*.6} ${y} a${rr*.6} ${rr*.6} 0 0 1 ${rr*1.1} -${rr*.3}" stroke="${h3}" stroke-width="2.4" fill="none" opacity=".55"/>`;return s},
  waves:()=>`<path d="M120 62C78 62 66 96 68 132c2 34-16 60-8 96 6 26 34 32 46 20l28 0c12 12 40 6 46-20 8-36-10-62-8-96 2-36-10-70-52-70Z" fill="${hair}"/><path d="M76 120c-6 30-18 52-10 84M164 120c6 30 18 52 10 84M84 150c-4 26-6 44 0 70M156 150c4 26 6 44 0 70" stroke="${h3}" stroke-width="2.4" fill="none" opacity=".45"/>`,
  straight:()=>`<path d="M120 64C84 64 72 90 72 124v108h96V124c0-34-12-60-48-60Z" fill="${hair}"/><path d="M82 120v104M158 120v104M92 150v80M148 150v80" stroke="${h3}" stroke-width="2" opacity=".4"/>`,
  short:()=>`<path d="M120 66c-34 0-48 24-46 56l6 14c2-24 10-38 40-40 30 2 38 16 40 40l6-14c2-32-12-56-46-56Z" fill="${hair}"/>`,
  braid:()=>{let s=`<path d="M120 64c-36 0-50 26-48 60 2 12 8 20 8 20l4-30c6-16 20-24 36-24s30 8 36 24l4 30s6-8 8-20c2-34-12-60-48-60Z" fill="${hair}"/>`;for(let i=0;i<6;i++)s+=`<ellipse cx="${166-i*2}" cy="${148+i*17}" rx="11" ry="10" fill="${i%2?hair:h2}"/><path d="M${157-i*2} ${146+i*17}q9 6 18 0" stroke="${h3}" stroke-width="1.6" fill="none" opacity=".6"/>`;return s+`<circle cx="154" cy="252" r="5" fill="${gold}"/>`},
  bun:()=>`<circle cx="120" cy="52" r="24" fill="${hair}"/><path d="M104 46q16-14 32 0" stroke="${h3}" stroke-width="2" fill="none" opacity=".5"/><path d="M120 66c-36 0-50 26-48 58l8 16c2-26 14-40 40-42 26 2 38 16 40 42l8-16c2-32-12-58-48-58Z" fill="${hair}"/>`
 };
 const front={
  curls:()=>`<circle cx="96" cy="86" r="14" fill="${hair}"/><circle cx="118" cy="80" r="15" fill="${hair}"/><circle cx="140" cy="84" r="14" fill="${hair}"/><circle cx="156" cy="96" r="10" fill="${hair}"/><circle cx="84" cy="98" r="10" fill="${hair}"/><path d="M108 82a8 8 0 0 1 14 -2M130 84a8 8 0 0 1 14 2" stroke="${h3}" stroke-width="2" fill="none" opacity=".6"/>`,
  waves:()=>`<path d="M80 112c4-30 22-42 44-42 22 0 38 12 40 34-14-14-30-18-46-14-14 4-26 12-38 22Z" fill="${hair}"/><path d="M96 92c10-8 24-12 40-10" stroke="${h3}" stroke-width="2" fill="none" opacity=".5"/>`,
  straight:()=>`<path d="M80 116c2-30 18-46 40-46s38 16 40 46c-8-18-24-28-40-30-16 2-32 12-40 30Z" fill="${hair}"/><path d="M120 70v16" stroke="${h2}" stroke-width="2"/>`,
  short:()=>`<path d="M80 110c2-26 18-40 40-40s38 14 40 40c-10-10-18-14-28-14l-8 8-6-8c-14 0-28 4-38 14Z" fill="${hair}"/>`,
  braid:()=>`<path d="M80 114c2-28 18-44 40-44s38 16 40 44c-8-16-24-26-40-28-16 2-32 12-40 28Z" fill="${hair}"/><path d="M120 70v14" stroke="${h2}" stroke-width="2"/>`,
  bun:()=>`<path d="M80 112c4-26 20-40 40-40s36 14 40 40c-10-14-24-22-40-22s-30 8-40 22Z" fill="${hair}"/><path d="M100 84q20-10 40 0" stroke="${h3}" stroke-width="2" fill="none" opacity=".5"/>`
 };
 const glasses=L.glasses?`<g fill="none" stroke="${gold}" stroke-width="2.2"><rect x="91" y="117" width="25" height="19" rx="8"/><rect x="124" y="117" width="25" height="19" rx="8"/><path d="M116 124q4-3 8 0M91 123l-10-3M149 123l10-3"/></g><path d="M95 121l8 0" stroke="#fff" stroke-width="1.2" opacity=".5"/>`:"";
 const flowers=L.flowers?`<g transform="translate(150 86)">${[0,72,144,216,288].map(a=>`<ellipse rx="5.5" ry="9" transform="rotate(${a}) translate(0 -7)" fill="#a77bd0" stroke="#7c55a8" stroke-width=".8"/>`).join("")}<circle r="3.4" fill="#f4d36b"/></g><g transform="translate(162 104) scale(.72)">${[0,72,144,216,288].map(a=>`<ellipse rx="5.5" ry="9" transform="rotate(${a}) translate(0 -7)" fill="#c6a2e6"/>`).join("")}<circle r="3.4" fill="#f4d36b"/></g><path d="M140 96q-8 6-12 2" stroke="#6e8a3a" stroke-width="2" fill="none"/>`:"";
 const leaves=(s)=>[0,1,2].map(i=>`<path d="M${120+s*(40+i*20)} ${220+i*6}c${s*18} -14 ${s*42} -12 ${s*58} 6c${-s*16} 16 ${-s*42} 16 ${-s*58} -6Z" fill="${i%2?cl3:cl}" stroke="${gold}" stroke-width="1.3"/><path d="M${120+s*(44+i*20)} ${221+i*6}q${s*26} -6 ${s*50} 4" stroke="${gold}" stroke-width="1" fill="none" opacity=".8"/>`).join("");
 return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 300"${label?` role="img" aria-label="${esc((m.name||"My character")+"’s portrait")}"`:` aria-hidden="true"`}>
<defs><radialGradient id="${id}g" cx="50%" cy="38%" r="62%"><stop offset="0" stop-color="${L.glow}" stop-opacity=".95"/><stop offset=".45" stop-color="${shade(L.glow,-.45)}" stop-opacity=".55"/><stop offset="1" stop-color="#0b1712"/></radialGradient>
<radialGradient id="${id}s" cx="45%" cy="40%" r="60%"><stop offset="0" stop-color="${shade(skin,.1)}"/><stop offset="1" stop-color="${skin}"/></radialGradient>
<clipPath id="${id}c"><ellipse cx="120" cy="150" rx="116" ry="146"/></clipPath></defs>
<g clip-path="url(#${id}c)"><rect width="240" height="300" fill="url(#${id}g)"/>
${[[30,40],[206,60],[44,210],[200,190],[60,120],[184,124]].map(([x,y],i)=>`<circle cx="${x}" cy="${y}" r="${1.4+i%3}" fill="#fff6d8" opacity=".7"/>`).join("")}
${back[L.hairStyle]()}
<path d="M104 166h32v44h-32Z" fill="${sk2}"/>
<path d="M14 300c4-50 26-80 60-90 14-4 30-4 46 10 16-14 32-14 46-10 34 10 56 40 60 90Z" fill="${cl}"/>
<path d="M14 300c4-50 26-80 60-90 10 30 8 60-6 90Z M226 300c-4-50-26-80-60-90-10 30-8 60 6 90Z" fill="${cl2}" opacity=".55"/>
<path d="M92 200c10 18 18 26 28 30 10-4 18-12 28-30l10 16c-10 20-24 34-38 40-14-6-28-20-38-40Z" fill="${sc}"/><path d="M98 210c8 12 14 18 22 22 8-4 14-10 22-22" stroke="${sc2}" stroke-width="2" fill="none"/>
${leaves(-1)}${leaves(1)}
<path d="M50 268q20-8 34 4M190 268q-20-8-34 4M40 290q24-10 40 2M200 290q-24-10-40 2" stroke="${gold}" stroke-width="1.4" fill="none" opacity=".75"/>
<g transform="translate(120 244)"><circle r="13" fill="${gold}" stroke="#8a6a2a" stroke-width="1.5"/><circle r="9.5" fill="#3a5a30"/><path d="M0 7v-6M0 1l-5-5M0 1l5-5M0-2v-5M-5-4l-2-3M5-4l2-3M-4 7h8" stroke="${gold}" stroke-width="1.4" fill="none" stroke-linecap="round"/></g>
<ellipse cx="80" cy="130" rx="7" ry="11" fill="${sk2}"/><ellipse cx="160" cy="130" rx="7" ry="11" fill="${sk2}"/>
<path d="M80 122C80 92 98 78 120 78s40 14 40 44c0 30-14 56-40 60-26-4-40-30-40-60Z" fill="url(#${id}s)"/>
<ellipse cx="98" cy="148" rx="9" ry="5" fill="#e88a8a" opacity=".28"/><ellipse cx="142" cy="148" rx="9" ry="5" fill="#e88a8a" opacity=".28"/>
<path d="M94 116q10-6 19-1M127 115q9-5 19 1" stroke="${h2}" stroke-width="2.6" fill="none" stroke-linecap="round"/>
<path d="M96 129q8 6 16 0M128 129q8 6 16 0" stroke="#3a2418" stroke-width="2.2" fill="none" stroke-linecap="round"/>
<path d="M97 130l-3 3M143 130l3 3" stroke="#3a2418" stroke-width="1.4" stroke-linecap="round"/>
<path d="M120 132q-3 12 1 17q3 1 5-1" stroke="${sk2}" stroke-width="2" fill="none" stroke-linecap="round"/>
<path d="M109 161q11 8 22 0" stroke="#9a4a42" stroke-width="2.6" fill="none" stroke-linecap="round"/>
${front[L.hairStyle]()}${glasses}${flowers}
</g>${frame?`<ellipse cx="120" cy="150" rx="116" ry="146" fill="none" stroke="${gold}" stroke-width="3"/><ellipse cx="120" cy="150" rx="110" ry="140" fill="none" stroke="${gold}" stroke-width="1" opacity=".55"/>`:""}</svg>`;
}

/* herb sprigs, drawn in the same hand as the rest of the sheet */
const HERB_ART={
 "English lavender":{leaf:"#8fa08a",flower:"#9a7bd0",kind:"spike",narrow:true},
 "German chamomile":{leaf:"#8fa858",flower:"#fbf6e8",kind:"daisy",narrow:true},
 "Peppermint":{leaf:"#5f9a4a",flower:"#d9b6e6",kind:"whorl"},
 "Rosemary":{leaf:"#5d7d5a",flower:"#a9b8e8",kind:"needle",narrow:true},
 "Lemon balm":{leaf:"#9cbf4a",flower:"#f6f2d8",kind:"none"},
 "Basil":{leaf:"#4f9a3a",flower:"#f2eef4",kind:"tip"},
 "Thyme":{leaf:"#7f9a5a",flower:"#e3b8d6",kind:"tiny",narrow:true},
 "Violet":{leaf:"#5f8a42",flower:"#7a55b8",kind:"violet"}
};
function herbSVG(name){
 const a=HERB_ART[name];if(!a)return"";const sw=a.narrow?3.2:7.5,sl=a.narrow?13:14;let s="";
 const stem=`<path d="M50 116C48 90 52 60 50 24" stroke="#6b7a3e" stroke-width="2.2" fill="none" stroke-linecap="round"/>`;
 if(a.kind==="violet"){s+=`<path d="M50 116c-2-20 0-34 2-48" stroke="#6b7a3e" stroke-width="2" fill="none"/>`;for(const [x,y,r] of [[30,92,13],[68,96,12],[42,104,11]])s+=`<path d="M${x} ${y}c-${r} -${r*.2} -${r} -${r*1.6} 0 -${r*1.4}c${r} -${r*.2} ${r} ${r*1.2} 0 ${r*1.4}Z" fill="${a.leaf}" stroke="#46602e" stroke-width="1"/>`;s+=`<g transform="translate(52 50)">${[[-11,-8,-30],[11,-8,30],[-12,6,-100],[12,6,100],[0,12,180]].map(([x,y,r],i)=>`<ellipse cx="${x}" cy="${y}" rx="9" ry="12" transform="rotate(${r} ${x} ${y})" fill="${i===4?shade(a.flower,.25):a.flower}" stroke="${shade(a.flower,-.3)}" stroke-width="1"/>`).join("")}<circle r="3.5" fill="#f4d36b"/></g>`;return wrapHerb(name,s)}
 s+=stem;
 for(let i=0;i<6;i++){const y=104-i*14,d=i%2?1:-1,k=1-i*.09;if(a.kind==="needle"){for(const dd of[-1,1])s+=`<path d="M50 ${y}l${dd*16*k} -${8*k}" stroke="${a.leaf}" stroke-width="2.6" stroke-linecap="round"/>`;continue}
  for(const dd of a.kind==="tiny"?[-1,1]:[d,-d*(a.kind==="whorl"?1:0)].filter(Boolean))s+=`<ellipse cx="${50+dd*sl*k*.8}" cy="${y-4}" rx="${sl*k*.7}" ry="${sw*k*(a.kind==="tiny"?.5:1)}" transform="rotate(${dd*-28} ${50+dd*sl*k*.8} ${y-4})" fill="${a.leaf}" stroke="${shade(a.leaf,-.3)}" stroke-width=".8"/><path d="M50 ${y}l${dd*sl*k*1.3} -${7*k}" stroke="${shade(a.leaf,-.35)}" stroke-width=".7" opacity=".7"/>`}
 if(a.kind==="spike")for(let i=0;i<9;i++)s+=`<ellipse cx="${50+(i%2?3:-3)}" cy="${30-i*3.2}" rx="3.6" ry="2.8" fill="${i%3?a.flower:shade(a.flower,.2)}"/>`;
 if(a.kind==="daisy")for(const [x,y,r] of [[50,22,10],[34,36,7],[66,40,7]]){s+=`<path d="M50 40L${x} ${y}" stroke="#6b7a3e" stroke-width="1.4"/>`;for(let p=0;p<12;p++){const an=p*30;s+=`<ellipse cx="${x}" cy="${y-r*.7}" rx="${r*.22}" ry="${r*.55}" transform="rotate(${an} ${x} ${y})" fill="${a.flower}" stroke="#d8d0b8" stroke-width=".5"/>`}s+=`<circle cx="${x}" cy="${y}" r="${r*.38}" fill="#f2c043"/>`}
 if(a.kind==="whorl")for(const y of[22,30,38])s+=`<ellipse cx="50" cy="${y}" rx="7" ry="3.2" fill="${a.flower}"/>`;
 if(a.kind==="tip")s+=`<path d="M50 24l-4-10 4 4 4-4Z" fill="${a.flower}"/>`;
 if(a.kind==="tiny")for(let i=0;i<7;i++)s+=`<circle cx="${50+((i*7)%5-2)*2.4}" cy="${22-i*.6+(i%3)*3}" r="2.6" fill="${a.flower}"/>`;
 if(a.kind==="needle")for(const [x,y] of[[44,30],[56,40],[46,52]])s+=`<circle cx="${x}" cy="${y}" r="3" fill="${a.flower}"/>`;
 return wrapHerb(name,s);
}
const wrapHerb=(name,s)=>`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 124" role="img" aria-label="${esc(name)}"><circle cx="50" cy="66" r="44" fill="none" stroke="#c5b1e2" opacity=".2" stroke-dasharray="1.5 4"/>${s}<path d="M42 116q8 4 16 0" stroke="#6b7a3e" stroke-width="2" fill="none"/></svg>`;

/* a tarot card face: numeral, a gilded motif and the card's name */
const ROMAN=["0","I","II","III","IV","V","VI","VII","VIII","IX","X","XI","XII","XIII","XIV","XV","XVI","XVII","XVIII","XIX","XX","XXI"];
const MOTIF=[
 "M40 70q20-30 40 0M60 40l6 10-6 10-6-10Z", "M44 60c0-12 14-12 16 0 2 12 16 12 16 0s-14-12-16 0c-2 12-16 12-16 0Z", "M60 34a22 22 0 1 0 0 52a17 17 0 1 1 0-52Z",
 "M60 40l6 14 15 1-12 9 4 15-13-8-13 8 4-15-12-9 15-1Z", "M42 78V48l9 9 9-15 9 15 9-9v30Z", "M60 34v52M48 46h24M50 58h20", "M60 82C40 66 36 50 48 44c6-3 12 1 12 7 0-6 6-10 12-7 12 6 8 22-12 38Z",
 "M38 74h44M44 74l6-26h20l6 26M50 48l10-10 10 10", "M40 60c0-14 10-22 20-22s20 8 20 22-10 20-20 20-20-6-20-20ZM50 58q10 8 20 0", "M60 34v8M50 46h20l-4 30H54ZM60 52v14", "M60 38a22 22 0 1 0 .1 0ZM60 38v44M38 60h44M45 45l30 30M75 45 45 75",
 "M60 34v48M40 46h40M40 46l-6 16h12ZM80 46l-6 16h12Z", "M60 36v24M48 40h24M60 60l-8 22M60 60l8 22", "M40 80q20-50 40 0M48 52h24", "M42 50h36M60 50v32M44 50q16 20 32 0", "M44 82l16-44 16 44M50 66h20",
 "M48 82V42h24v40M48 42l12-8 12 8M56 54h8v8h-8Z", "M60 36l5 16h17l-14 10 5 17-13-10-13 10 5-17-14-10h17Z", "M66 34a24 24 0 1 0 0 52a19 19 0 1 1 0-52Z", "M60 46a14 14 0 1 0 .1 0ZM60 34v6M60 80v6M36 60h6M78 60h6M43 43l4 4M73 73l4 4M77 43l-4 4M47 73l-4 4",
 "M44 50l16-12 16 12M60 38v44M48 66h24", "M60 36c14 0 24 10 24 24s-10 24-24 24-24-10-24-24 10-24 24-24ZM60 44l3 9h9l-7 6 3 9-8-5-8 5 3-9-7-6h9Z"
];
function tarotSVG(name){
 const i=TAROT.indexOf(name);if(i<0)return"";
 return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 190" role="img" aria-label="${esc(name)} tarot card"><defs><linearGradient id="tc${i}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3a2350"/><stop offset="1" stop-color="#1c1430"/></linearGradient></defs>
<rect x="2" y="2" width="116" height="186" rx="10" fill="url(#tc${i})" stroke="#e8c77a" stroke-width="2"/><rect x="9" y="9" width="102" height="172" rx="6" fill="none" stroke="#e8c77a" stroke-width=".8" opacity=".7"/>
<text x="60" y="30" text-anchor="middle" font-family="Cinzel,Georgia,serif" font-size="13" fill="#f3dca0" letter-spacing="2">${ROMAN[i]}</text>
<circle cx="60" cy="96" r="38" fill="none" stroke="#e8c77a" stroke-width=".8" opacity=".5"/>
${[0,1,2,3,4,5,6,7].map(k=>`<circle cx="${60+Math.cos(k*.785)*46}" cy="${96+Math.sin(k*.785)*46}" r="1.3" fill="#f3dca0" opacity=".8"/>`).join("")}
<g transform="translate(0 36)"><path d="${MOTIF[i]}" fill="none" stroke="#f3dca0" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round"/></g>
<text x="60" y="170" text-anchor="middle" font-family="Cinzel,Georgia,serif" font-size="${name.length>15?8:9.5}" fill="#f3dca0" letter-spacing="1">${esc(name.toUpperCase())}</text></svg>`;
}

/* the three signs on a wheel */
function wheelSVG(m){
 m=normalize(m);const mark={sun:["#f4c96b","Sun"],moon:["#d9dff0","Moon"],rising:["#c3a3e8","Rising"]};let s="";
 for(let i=0;i<12;i++){const a=(i/12)*Math.PI*2-Math.PI/2,a2=a+Math.PI/12,x=100+Math.cos(a2)*78,y=100+Math.sin(a2)*78,on=[m.sun,m.moon,m.rising].includes(SIGNS[i]);
  s+=`<path d="M100 100L${100+Math.cos(a)*92} ${100+Math.sin(a)*92}" stroke="#e8c77a" stroke-width=".6" opacity=".4"/><text x="${x}" y="${y+5}" text-anchor="middle" font-size="15" fill="${on?"#fff3cc":"#cdb98a"}" opacity="${on?1:.55}" font-family="'Segoe UI Symbol','Noto Sans Symbols 2','DejaVu Sans',serif">${GLYPHS[i]}</text>`}
 let ring=0;for(const k of ["sun","moon","rising"]){const v=m[k];if(!v)continue;const i=SIGNS.indexOf(v),a=((i+.5)/12)*Math.PI*2-Math.PI/2,r=56-ring*14;ring++;
  s+=`<path d="M100 100L${100+Math.cos(a)*r} ${100+Math.sin(a)*r}" stroke="${mark[k][0]}" stroke-width="1.2" opacity=".6"/><circle cx="${100+Math.cos(a)*r}" cy="${100+Math.sin(a)*r}" r="8" fill="${mark[k][0]}" opacity=".25"/><circle cx="${100+Math.cos(a)*r}" cy="${100+Math.sin(a)*r}" r="4.2" fill="${mark[k][0]}"><title>${mark[k][1]} in ${v}</title></circle>`}
 return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" role="img" aria-label="${esc([["Sun",m.sun],["Moon",m.moon],["Rising",m.rising]].filter(([,v])=>v).map(([a,b])=>a+" in "+b).join(", ")||"A zodiac wheel with no signs chosen yet")}"><circle cx="100" cy="100" r="96" fill="#0e1a24" stroke="#e8c77a" stroke-width="1.6"/><circle cx="100" cy="100" r="92" fill="none" stroke="#e8c77a" stroke-width=".6" opacity=".6"/><circle cx="100" cy="100" r="64" fill="#101f2c" stroke="#e8c77a" stroke-width=".8" opacity=".9"/>${s}<circle cx="100" cy="100" r="6" fill="#e8c77a"/></svg>`;
}

const api={KEY,AVATAR_KEYS,MAX_LOOKS,SIGNS,GLYPHS,HERBS,TAROT,FAMILIARS,ELEMENTS,GIFTS,HAIR_STYLES,PALETTE,DEFAULT_LOOK,
 normalize,read,write,takeOff,clear,exists,familiarOf,familiarName,signGlyph,portraitSVG,herbSVG,tarotSVG,wheelSVG,shade,
 familiarArt:(id,base="")=>FAMILIARS.some(f=>f.id===id)?base+"art/sheets/fam-"+id+".webp":""};
if(typeof module!=="undefined"&&module.exports)module.exports=api;
if(typeof window!=="undefined")window.GardenCharacter=Object.freeze(api);
})();
