// Only non-personal decor choices, scoped to an ephemeral visit. Not a journal.
export const roomOptions=Object.freeze({
 lantern:{light:{label:'Golden lantern',color:'#ffd78a',icon:'✦',intensity:3.7},soft:{label:'Soft rose lantern',color:'#f5b6c7',icon:'☾',intensity:2.5},dim:{label:'Twilight lantern',color:'#a8a3d9',icon:'✧',intensity:1.1}},
 treat:{dew:{label:'Dewdrop tea',color:'#a5dbb2',icon:'☕'},cake:{label:'Moonberry cake',color:'#c5a8ff',icon:'✿'},biscuit:{label:'Acorn biscuit',color:'#efc37d',icon:'◇'}},
 window:{rose:{label:'Rose glass',color:'#f5a1ba',icon:'♥'},green:{label:'Leaf glass',color:'#a5dbb2',icon:'❧'},violet:{label:'Twilight glass',color:'#c5a8ff',icon:'✦'},gold:{label:'Sun glass',color:'#f2d499',icon:'☀'}}
});
export const roomDefaults=Object.freeze({lantern:'light',treat:'dew',window:'rose'});
export const sceneObjects=Object.freeze({door:['lantern'],clock:['clock'],table:['tea-table','heart-stone']});
export function roomState(params){
 return Object.fromEntries(Object.keys(roomDefaults).map(k=>{const v=params?.get?.(k);return [k,Object.hasOwn(roomOptions[k],v)?v:roomDefaults[k]];}));
}
export function roomLink(s,guest=false){
 const p=new URLSearchParams(guest?{seat:''}:{});
 for(const k of Object.keys(roomDefaults)) p.set(k,Object.hasOwn(roomOptions[k],s[k])?s[k]:roomDefaults[k]);
 return 'world/fairy.html?'+p.toString()+(guest?'#fairy-guest':'');
}
export const stories=Object.freeze({
 lantern:{light:'The acorn glows like a miniature sunrise. Find one thing near you that feels cozy.',soft:'A rose glow settles around the chair. Imagine a soft blanket, or wrap up in a real one.',dim:'The little lamp makes room for twilight. You can sit quietly, look out the door, or move around.'},
 clock:{listen:'Tick, tock. Notice one sound near you. No need to find the perfect one.',slow:'The clockmaker turns one little gear, then waits. Let your hands rest for one easy moment.',try:'Even tiny clocks need another try sometimes. Imagine what you would tell a friend whose tower fell over.'},
 treat:{dew:'Two cups of imaginary dewdrop tea. What would you like to share with a friend?',cake:'A tiny moonberry cake! Imagine offering a piece, or keeping one for yourself.',biscuit:'An acorn biscuit lands on the plate. Imagine a funny shape you could bake next.'},
 feeling:{happy:'A sunny feeling can be lovely. What would make it fun to share?',sad:'Cloudy feelings belong here too. Imagine a kind person sitting nearby, if you like.',angry:'Thunder feelings are welcome. You can imagine moving your feet, squeezing a cushion, or taking some space.',unsure:'Mist is allowed. You do not need to know the name of a feeling to be welcome.'}
});

// The painted friends are imaginative encounters, not additional 3D assets.
export const teaFriends=Object.freeze({
 fairy:{label:'Fairy Lumina',image:'art/lanterns-door.webp',alt:'Fairy Lumina opening the acorn door',position:'center 34%',model:true,message:'Fairy Lumina brings a sugar star. One wish or two?'},
 moth:{label:'Velvet moth',image:null,model:false,message:'The velvet moth rests beside the lamp. Imagine making a tiny napkin as soft as its wings.'},
 frog:{label:'Puddle frog',image:null,model:false,message:'The puddle frog asks for a cup of cloud, extra sprinkles! What kind of weather would make a funny tea?'},
 mouse:{label:'Pocket mouse',image:null,model:false,message:'The pocket mouse offers you a biscuit nearly as big as its ear. Imagine sharing half, or saving a piece for later.'},
 solo:{label:'Tea by myself',image:null,model:false,message:'A little cup for you. You can have a cozy tea party all on your own.'}
});
export function teaFriend(key){return Object.hasOwn(teaFriends,key)?teaFriends[key]:teaFriends.solo;}
export function friendLink(state,key){
 const friend=teaFriend(key);
 if(friend.model)return roomLink(state,true);
 const href=roomLink(state);
 return friend!==teaFriends.solo?href+'&friend='+key:href;
}
