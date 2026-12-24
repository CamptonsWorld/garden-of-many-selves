/* Garden quest icons: small hand-drawn line pictures (24×24, stroke = currentColor).
   window.GardenIcons.svg(name) returns markup; GardenIcons.pick(text) chooses one for a label. */
(function(){
"use strict";
const face=(eyes,mouth,extra="")=>'<circle cx="12" cy="12" r="9"/>'+eyes+mouth+extra;
const dots='<circle cx="9" cy="10" r=".9" fill="currentColor"/><circle cx="15" cy="10" r=".9" fill="currentColor"/>';
const P={
 sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M5.3 18.7l1.6-1.6M17.1 6.9l1.6-1.6"/>',
 moon:'<path d="M19.5 14.6A8 8 0 1 1 9.4 4.5a6.4 6.4 0 0 0 10.1 10.1z"/><path d="M16 4.5l.5 1.2 1.2.5-1.2.5-.5 1.2-.5-1.2-1.2-.5 1.2-.5z"/>',
 cycle:'<circle cx="12" cy="12" r="8.5"/><path d="M12 3.5a8.5 8.5 0 0 1 0 17z" fill="currentColor" fill-opacity=".35"/><path d="M12 1.5v2M12 20.5v2"/>',
 calendar:'<rect x="3.5" y="5" width="17" height="15" rx="2.5"/><path d="M3.5 9.5h17M8 3v4M16 3v4"/><circle cx="12" cy="14.5" r="1.3"/>',
 spoon:'<path d="M12 2.6c-2.3 0-4 2.3-4 5 0 2.2 1.3 3.9 3 4.5v9a1 1 0 0 0 2 0v-9c1.7-.6 3-2.3 3-4.5 0-2.7-1.7-5-4-5z"/>',
 card:'<rect x="6" y="2.8" width="12" height="18.4" rx="2"/><path d="M12 7.5l1.2 3 3 1.2-3 1.2-1.2 3-1.2-3-3-1.2 3-1.2z"/><path d="M8.5 5.3h.01M15.5 18.7h.01"/>',
 cloud:'<path d="M7 18.5h10a4 4 0 0 0 .6-8 5.6 5.6 0 0 0-10.8-1A4.6 4.6 0 0 0 7 18.5z"/><path d="M15 3.5h2.6L15 6h2.6"/>',
 lotus:'<path d="M12 19.5c-4.2 0-8.1-2.2-9-6.3 3.2 0 6.6 1.3 9 6.3zm0 0c4.2 0 8.1-2.2 9-6.3-3.2 0-6.6 1.3-9 6.3zm0 0c-2.7-2.6-3.3-6.4 0-10.6 3.3 4.2 2.7 8 0 10.6z"/>',
 wind:'<path d="M3 8.5h11a3 3 0 1 0-3-3M3 12.5h15.5a2.8 2.8 0 1 1-2.8 2.8M3 16.5h8"/>',
 yoga:'<circle cx="12" cy="4.6" r="2"/><path d="M12 7.2v6.3M5 9.5l7 2 7-2M8.2 21l3.8-7.5L15.8 21"/>',
 flow:'<path d="M3 12c2.2-4.5 6.6-4.5 9 0s6.8 4.5 9 0"/><circle cx="7.5" cy="12" r="1"/><circle cx="16.5" cy="12" r="1"/>',
 heart:'<path d="M12 20s-7.5-4.6-7.5-10.3A4.2 4.2 0 0 1 12 7.2a4.2 4.2 0 0 1 7.5 2.5C19.5 15.4 12 20 12 20z"/>',
 feather:'<path d="M20 4C12 4 6.5 9.5 6.5 17.5L4 20M6.5 17.5C13 17.5 18.5 12 20 4M9.5 14.5h5.5M12.5 11.5h4"/>',
 bed:'<path d="M3 19v-8M21 19v-5H3M3 14h18M6 11V9.5a1.5 1.5 0 0 1 1.5-1.5H10a1.5 1.5 0 0 1 1.5 1.5V11"/><path d="M15 4h2.6L15 6.6h2.6"/>',
 sparkle:'<path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z"/><path d="M18.5 15.5l.6 1.4 1.4.6-1.4.6-.6 1.4-.6-1.4-1.4-.6 1.4-.6z"/>',
 hourglass:'<path d="M6.5 3h11M6.5 21h11M8 3c0 5 8 5 8 9s-8 4-8 9M16 3c0 5-8 5-8 9s8 4 8 9"/><path d="M10 18.5h4" />',
 orb:'<circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="9" stroke-dasharray="1.5 2.6"/>',
 trail:'<path d="M3 17.5c4 0 4.5-10 9-10s5 10 9 10"/><circle cx="12" cy="7.5" r="1.4" fill="currentColor"/>',
 lines:'<path d="M5 7h14M5 12h14M5 17h9"/>',
 wave:'<path d="M2.5 12c3-6 6.3 6 9.5 0s6.5 6 9.5 0"/>',
 ripple:'<path d="M2.5 12c1.5-4 3.2 4 4.7 0s3.2 4 4.8 0 3.2 4 4.7 0 3.2 4 4.8 0"/>',
 leaf:'<path d="M5 19C5 10.5 11 4.5 20 4.5c0 9-6 15-15 14.5zM5 19l8.5-8.5"/>',
 key:'<circle cx="8" cy="9" r="4.5"/><path d="M11.3 12.2L20 21M16.5 17.5l2.5-2.5M14.5 15.5l2-2"/>',
 person:'<circle cx="12" cy="8" r="3.6"/><path d="M4.5 20.5c.9-4.2 4-6.4 7.5-6.4s6.6 2.2 7.5 6.4"/>',
 compass:'<circle cx="12" cy="12" r="9"/><path d="M15.8 8.2l-2 5.6-5.6 2 2-5.6z"/>',
 voice:'<path d="M4 5h16v11.5H9.5L4 20.5z"/><path d="M8.5 9.5h7M8.5 12.5h4.5"/>',
 bolt:'<path d="M13 2.5L4.5 14h7l-1 7.5L19 10h-7z"/>',
 storm:'<path d="M7 15.5h10a4 4 0 0 0 .6-8 5.6 5.6 0 0 0-10.8-1A4.6 4.6 0 0 0 7 15.5z"/><path d="M11 18l-1.5 3M15 18l-1.5 3"/>',
 flame:'<path d="M12 21c-3.8 0-6-2.8-6-6 0-4 4-6 4-10.5 3 2 4.5 4.6 4.5 6.8 1-.8 1.7-2 1.9-3.2C18.2 10 18 12.6 18 15c0 3.2-2.2 6-6 6z"/>',
 drop:'<path d="M12 3s6.2 7 6.2 11.3a6.2 6.2 0 0 1-12.4 0C5.8 10 12 3 12 3z"/><path d="M9.3 14.5a2.8 2.8 0 0 0 2.7 2.7"/>',
 spiral:'<path d="M12.6 12.2a.9.9 0 1 1-1.2-1.1 2.8 2.8 0 1 1-.9 4.6 4.6 4.6 0 1 1 6.8-5.8A6.6 6.6 0 1 1 5.6 9"/>',
 eye:'<path d="M2 12s3.8-6.8 10-6.8S22 12 22 12s-3.8 6.8-10 6.8S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
 book:'<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15.5H6.5A2.5 2.5 0 0 0 4 21z"/><path d="M4 21V5.5M8.5 7.5h7"/>',
 flower:'<circle cx="12" cy="7" r="2.6"/><circle cx="16.8" cy="10.5" r="2.6"/><circle cx="15" cy="16" r="2.6"/><circle cx="9" cy="16" r="2.6"/><circle cx="7.2" cy="10.5" r="2.6"/><circle cx="12" cy="12" r="1.6" fill="currentColor"/>',
 sprout:'<path d="M12 21v-9M12 12c0-3.5-2.8-6-7-6 0 3.6 2.8 6 7 6zM12 14c0-3.2 2.5-5.6 6.5-5.6 0 3.3-2.6 5.6-6.5 5.6z"/><path d="M7 21h10"/>',
 seed:'<path d="M12 4c3.6 3 5 6.4 5 9.3A5 5 0 0 1 7 13.3C7 10.4 8.4 7 12 4z"/><path d="M12 8.5v8"/>',
 basket:'<path d="M3.5 10h17l-1.7 9.2a1.6 1.6 0 0 1-1.6 1.3H6.8a1.6 1.6 0 0 1-1.6-1.3z"/><path d="M7.5 10L11 4M16.5 10L13 4M8.5 14v3M12 14v3M15.5 14v3"/>',
 lantern:'<path d="M9 5h6M12 2.5V5M8 7.5h8l-.8 10H8.8z"/><path d="M7 20.5h10M12 11v3.5"/>',
 note:'<path d="M6 3h9l4 4v14H6z"/><path d="M15 3v4h4M9 12h7M9 15.5h5"/>',
 quest:'<path d="M5 21V4"/><path d="M5 4.5c3-2 6 2 9 0s4-.5 5 .5v8c-1-1-2-2.5-5-.5s-6-2-9 0"/>',
 download:'<path d="M12 4v11M7.5 10.5L12 15l4.5-4.5M5 19.5h14"/>',
 trash:'<path d="M4.5 7h15M9.5 7V4.5h5V7M6.5 7l1 13h9l1-13M10 11v5.5M14 11v5.5"/>',
 save:'<path d="M12 20.5s-7-4.3-7-9.6A3.9 3.9 0 0 1 12 8.6a3.9 3.9 0 0 1 7 2.3c0 5.3-7 9.6-7 9.6z"/><path d="M12 8.6V3M10 5l2-2 2 2"/>',
 back:'<path d="M15 5l-7 7 7 7"/>',
 next:'<path d="M9 5l7 7-7 7"/>',
 timer:'<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2.5M9.5 2.5h5"/>',
 star:'<path d="M12 3l2.6 5.6 6.1.7-4.5 4.2 1.2 6L12 16.6 6.6 19.5l1.2-6L3.3 9.3l6.1-.7z"/>',
 crystal:'<path d="M12 2.5l6 6.5-6 12.5L6 9z"/><path d="M6 9h12M12 2.5L9.5 9 12 21.5 14.5 9z"/>',
 mask:'<path d="M3.5 6.5c5.5-2 11.5-2 17 0 0 7-3.2 12-8.5 12S3.5 13.5 3.5 6.5z"/><path d="M7.5 10.5q1.5-1.2 3 0M13.5 10.5q1.5-1.2 3 0M9.5 14.5q2.5 1.5 5 0"/>',
 gate:'<path d="M4 21V10a8 8 0 0 1 16 0v11M4 21h16M8.5 21v-9a3.5 3.5 0 0 1 7 0v9"/>',
 stones:'<ellipse cx="7" cy="16.5" rx="4" ry="2.5"/><ellipse cx="16.5" cy="14" rx="4.5" ry="3"/><ellipse cx="12" cy="8" rx="3" ry="2"/>',
 paw:'<ellipse cx="12" cy="16.2" rx="4.6" ry="3.7"/><ellipse cx="5.2" cy="11" rx="1.7" ry="2.3"/><ellipse cx="9.4" cy="6.4" rx="1.7" ry="2.4"/><ellipse cx="14.6" cy="6.4" rx="1.7" ry="2.4"/><ellipse cx="18.8" cy="11" rx="1.7" ry="2.3"/>',
 animal:'<path d="M5 6l2.5 4M19 6l-2.5 4"/><path d="M6.5 10.5c0-1.5 2.4-3 5.5-3s5.5 1.5 5.5 3c0 4.8-2.5 9-5.5 9s-5.5-4.2-5.5-9z"/><circle cx="10" cy="12.5" r=".8" fill="currentColor"/><circle cx="14" cy="12.5" r=".8" fill="currentColor"/><path d="M11 16h2l-1 1z"/>',
 herb:'<path d="M12 21V8M12 12c-3 0-5.5-2-5.5-5 3 0 5.5 2 5.5 5zM12 15.5c3 0 5.5-2 5.5-5-3 0-5.5 2-5.5 5zM12 8c-1.6-1-2-3-1-5 1.8 1 2.2 3 1 5z"/>',
 clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.5 2"/>',
 pin:'<path d="M12 21s6.5-6.2 6.5-11a6.5 6.5 0 0 0-13 0c0 4.8 6.5 11 6.5 11z"/><circle cx="12" cy="10" r="2.4"/>',
 pen:'<path d="M4 20l1-4.5L16 4.5a2.1 2.1 0 0 1 3 3L8 18.5zM14 6.5l3 3"/>',
 /* faces for feelings */
 peaceful:face('<path d="M7.8 10.2q1.5 1.1 3 0M13.2 10.2q1.5 1.1 3 0"/>','<path d="M8.8 14.6q3.2 2.4 6.4 0"/>'),
 joyful:face(dots,'<path d="M7.8 13.3h8.4q-.9 4-4.2 4t-4.2-4z"/>'),
 hopeful:face(dots,'<path d="M9 14.8q3 2 6 0"/>','<path d="M18.6 3.2l.5 1.1 1.1.5-1.1.5-.5 1.1-.5-1.1-1.1-.5 1.1-.5z"/>'),
 neutral:face(dots,'<path d="M9 15.2h6"/>'),
 tired:face('<path d="M7.9 10.4h3M13.1 10.4h3"/>','<path d="M10.2 15.6q1.8-.9 3.6 0"/>','<path d="M17.5 2.8h2.4L17.5 5.2h2.4"/>'),
 anxious:face('<circle cx="9" cy="10" r="1.4"/><circle cx="15" cy="10" r="1.4"/>','<path d="M8.4 15.6q.9-1 1.8 0t1.8 0 1.8 0 1.8 0"/>'),
 sad:face(dots,'<path d="M9 16.3q3-2.6 6 0"/>','<path d="M15.6 12.3s.9 1.2.9 1.8a.9.9 0 0 1-1.8 0c0-.6.9-1.8.9-1.8z"/>'),
 overwhelmed:face('<path d="M7.9 9l2.2 2M10.1 9l-2.2 2M13.9 9l2.2 2M16.1 9l-2.2 2"/>','<circle cx="12" cy="15.4" r="1.6"/>'),
 frustrated:face(dots+'<path d="M7.8 7.8l2.8 1M16.2 7.8l-2.8 1"/>','<path d="M9 15.8q3-1.6 6 0"/>'),
 mixed:face(dots,'<path d="M8.7 15q1.65 1.4 3.3 0t3.3 0"/>'),
 unsure:face(dots,'<path d="M9.2 15.4q1.4-.8 2.8 0t2.8 0"/>'),
 skip:'<circle cx="12" cy="12" r="8.5" stroke-dasharray="2 2.6"/><path d="M9 12h6"/>'
};
const zodiac={aries:"♈",taurus:"♉",gemini:"♊",cancer:"♋",leo:"♌",virgo:"♍",libra:"♎",scorpio:"♏",sagittarius:"♐",capricorn:"♑",aquarius:"♒",pisces:"♓"};
/* first match wins: [pattern, icon] */
const RULES=[
 [/^(not chosen|choose|none|—)/i,"skip"],
 [/gentle even/i,"wave"],[/breathe out/i,"wind"],[/slower even/i,"ripple"],[/unpaced/i,"leaf"],
 [/morning\s*&|both|morning and evening/i,"cycle"],[/morning|dawn/i,"sun"],[/evening|dusk|night/i,"moon"],
 [/peace/i,"peaceful"],[/joy/i,"joyful"],[/hope/i,"hopeful"],[/neutral/i,"neutral"],[/tired/i,"tired"],[/anxi/i,"anxious"],
 [/\bsad\b/i,"sad"],[/overwhelm/i,"overwhelmed"],[/frustrat/i,"frustrated"],[/mixed|unsure/i,"mixed"],
 [/meditat/i,"lotus"],[/breath/i,"wind"],[/yoga/i,"yoga"],[/qigong/i,"flow"],[/affirm/i,"heart"],[/quiet reflection/i,"feather"],
 [/card|tarot|oracle/i,"card"],[/dream/i,"cloud"],[/shadow/i,"moon"],[/sun terrace|conscious/i,"sun"],[/intuition|symbol|hunch/i,"eye"],
 [/rest|pause/i,"bed"],
 [/^\s*\d+\s*min|minute/i,"hourglass"],[/glowing orb|orb/i,"orb"],[/glowing path|path/i,"trail"],[/text only/i,"lines"],
 [/standard/i,"wave"],[/shorter/i,"ripple"],
 [/emotion|feeling/i,"heart"],[/object/i,"key"],[/person|place/i,"person"],
 [/confiden/i,"sun"],[/purpose/i,"compass"],[/expression|voice/i,"voice"],
 [/conflict|disagree/i,"bolt"],[/fear|uncertain/i,"storm"],[/anger/i,"flame"],[/grief|loss/i,"drop"],[/repeating|pattern/i,"spiral"],
 [/everything|all moments/i,"sparkle"],[/journal/i,"book"],[/saved experiences|experience/i,"flower"],
 [/open quests|^quest$/i,"quest"],[/completed/i,"star"],[/notes?$/i,"note"],
 [/reflection|remembrance/i,"feather"],[/tended|began|growth/i,"sprout"],[/insight|change/i,"sparkle"],[/healing/i,"heart"],
 [/something else|other/i,"sparkle"]
];
function svg(name,cls){
 const body=P[name]||P.sparkle;
 return '<svg class="qk-ico'+(cls?" "+cls:"")+'" viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">'+body+'</svg>';
}
function pick(text){
 const t=String(text||"").trim();
 const z=zodiac[t.toLowerCase().split(/\s/)[0]];
 if(z)return {glyph:z+"\uFE0E"};
 for(const [re,name] of RULES)if(re.test(t))return {name};
 return {name:"sparkle"};
}
window.GardenIcons={svg,pick,has:n=>Object.hasOwn(P,n)};
})();
