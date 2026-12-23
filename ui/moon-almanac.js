// Garden reflections are optional. The sky data comes from the existing Astronomy Engine.
(() => {
  'use strict';
  const el = id => document.getElementById(id);
  const phases = [
    ['A seed in the dark','The Moon is close to the Sun in our sky. Its bright side faces mostly away from Earth, so even a clear sky can look empty.','Choose one beginning small enough to keep private. It can be a question.','Write a single word on a slip of paper. Fold it like a seed and decide when to look again.','Picture a seed in cool soil. Give it one word to grow toward. Let the soil settle over it.'],
    ['The first green thread','A thin curve of light appears low in the west after sunset. Sometimes the dim part glows too, lit by sunlight reflected from Earth.','An idea is often easiest to protect while it is small. What would make the first attempt easier?','Put one tool where you will see it tomorrow. A pencil beside your cup can be enough.','Imagine a pale sprout finding a gap between two stones. Follow it toward the light for just one breath.'],
    ['A choice at the fork','Around first quarter, half the visible disc is bright. The Moon has travelled about a quarter of its cycle and is often high around sunset.','Two good paths can ask for the same hour. Choose the one you want to give that hour to today.','Draw a fork in a path. Name both directions and circle one reversible step.','Feel the ground under both feet. Imagine a path dividing. You can stand here for as long as you like.'],
    ['Tending the almost-ready','More than half the disc is lit. Look for the Moon in the afternoon or evening. The curve of shadow grows narrower as fullness approaches.','What needs one last adjustment? Look for a change that would make the work kinder to use or easier to share.','Spend five minutes improving one detail. Stop when those minutes are up and notice what already works.','Picture a branch bending under fruit. Imagine slipping a support beneath it and letting the weight rest there.'],
    ['In the circle of light','Earth sits roughly between the Sun and Moon. Around full Moon, look east near sunset. The Moon can appear round for several nights around the exact moment.','Bring one thing into view that is easy to overlook, especially the people and small acts that helped you get here.','Name something that has grown since the last new Moon. Write a thank-you or simply say it aloud.','Imagine moonlight falling across a familiar room. Let it find one ordinary object you are grateful to have. Stay with its shape.'],
    ['What you can share','The lit area is shrinking, though most of the disc still shines. Look later in the evening or in the western sky after sunrise.','A finished experience can still feed the next one. What did someone teach you that you could pass along?','Write down one lesson in words a friend could use. Offer it only if they would like to hear it.','Imagine pouring water from a full pitcher into a small cup. Notice how much you want to keep for yourself.'],
    ['Room to set something down','At last quarter the disc looks half lit again. This time the light is shrinking. Look around dawn, when the Moon is often high.','Which commitment has quietly outlived its purpose? You can change its shape before deciding whether to put it down.','Choose one item on your list. Shorten it, ask for help, or make a conscious decision to leave it for another day.','Picture a basket on your arm. Place one thing from it on the path. Feel what it is like to carry a little less.'],
    ['A quiet ending','A slender crescent rises before the Sun. Look east before dawn. As the Moon moves closer to the Sun in the sky, the crescent becomes harder to see.','Leave a space between finishing one thing and beginning the next. What do you want to remember from this cycle?','Write one line that begins “I’m taking this with me…” and leave the rest of the page blank.','Imagine the last light in a garden window. Let it soften. Rest here without deciding what comes next.']
  ];
  const signs = ['courage to begin','comfort in the senses','a question worth asking','what helps you feel at home','the joy of making something','a small act of care','balance in a relationship','a feeling beneath the surface','a wider view','a commitment you can sustain','your place in a community','the language of dreams'];
  const seasons = [
    ['spring','Daylight is growing. Look for the first change in a familiar place, even if the ground still looks bare.','What would you like to give a little more room to grow?'],
    ['summer','The longest day marks the start of this season. From here, daylight gradually shortens.','What can you enjoy while it is here?'],
    ['autumn','The nights are lengthening. Notice what is ripening, changing colour or returning to the ground.','What is worth carrying into the quieter months?'],
    ['winter','The shortest day opens this season. Daylight begins its slow return, even while the weather may stay cold.','What would you like to shelter while it takes its time?']
  ];
  const solar = [
    ['mar_equinox','March equinox'],['jun_solstice','June solstice'],['sep_equinox','September equinox'],['dec_solstice','December solstice']
  ];
  const gatherings = [
    ['Spring equinox','Plant a seed or sketch the first leaf you notice. Come back to it at the next quarter Moon.'],
    ['Summer solstice','Trace a shadow at midday and again later. Invite someone to share a long, unhurried evening.'],
    ['Autumn equinox','Share something from your harvest. A story, a recipe or a little time all count.'],
    ['Winter solstice','Set a lantern in a window and remember one bright moment from the year.']
  ];
  const festivals = [
    [1,'Imbolc','A festival of early spring. Look for a tiny sign of returning life.'],
    [4,'Beltane','A welcome to the growing season. Bring a splash of blossom colour to your table.'],
    [7,'Lughnasadh','An early harvest festival. Share some bread and remember who helped make it.'],
    [10,'Samhain','A turning toward winter and remembrance. Write down a story you want to keep.']
  ];
  let calendar;
  try {
    const fmt = new Intl.DateTimeFormat('en-u-ca-chinese-nu-latn',{month:'numeric',day:'numeric',timeZone:'Asia/Shanghai'});
    if(fmt.resolvedOptions().calendar==='chinese') calendar=fmt;
  } catch {}
  const years = new Map();
  function wheel(year) {
    if(years.has(year))return years.get(year);
    const turns=Astronomy.Seasons(year);
    const rows=solar.map(([key,title],i)=>({date:turns[key].date,title,i,type:'Sun'}));
    for(const [month,title,note] of festivals)rows.push({date:new Date(year,month,1,12),title,note,type:'Wheel of the Year'});
    // Compare civil dates, not a calculated full Moon. Skip intercalary months.
    if(calendar)for(const [month,day,title,note] of [
      [1,15,'Lantern Festival','In China, lantern displays and riddles mark the close of the New Year festivities. Try writing a riddle about a light you know well.'],
      [8,15,'Mid-Autumn Festival','Moon viewing and sharing mooncakes are Chinese traditions of reunion. Think of someone far away who looks up at the same Moon.']
    ]){
      const start=month===1?1:8;
      for(let i=1;i<=40;i++){
        const d=new Date(Date.UTC(year,start,i,4));
        const parts=Object.fromEntries(calendar.formatToParts(d).map(x=>[x.type,x.value]));
        if(parts.month===String(month)&&parts.day===String(day)){
          // Intl identifies the month. Near midnight its estimated new Moon can
          // put day one a day late (February 2027). Count from conjunction in UTC+8.
          const conjunction=Astronomy.SearchMoonPhase(0,new Date(+d-17*86400000),7);
          if(conjunction){
            const china=new Date(+conjunction.date+8*3600000);
            const festival=new Date(china.getUTCFullYear(),china.getUTCMonth(),china.getUTCDate()+day-1,12);
            rows.push({date:festival,title,note,type:'Chinese lunisolar calendar'});
          }
          break;
        }
      }
    }
    rows.sort((a,b)=>a.date-b.date);
    years.set(year,rows);return rows;
  }
  const civil=d=>Date.UTC(d.getFullYear(),d.getMonth(),d.getDate());
  const same=(a,b)=>civil(a)===civil(b);
  const stamp=d=>d.toLocaleDateString(undefined,{month:'short',day:'numeric',year:'numeric'});
  const clock=d=>d.toLocaleTimeString(undefined,{hour:'numeric',minute:'2-digit',timeZoneName:'short'});
  let last='', current, go;
  function render(date,m,visit){
    current=[date,m,visit];go=visit;
    const offset=Number(el('moon-half').value);
    const key=[civil(date),m.index,m.sign,offset,date.getTimezoneOffset()].join('/');
    const year=date.getFullYear();
    const rows=[...wheel(year-1),...wheel(year),...wheel(year+1)];
    const marker=rows.filter(r=>r.type==='Sun'&&r.date<=date).pop();
    const nextDay=new Date(date);
    nextDay.setDate(nextDay.getDate()+1);
    const tomorrow=GardenMoon.at(Astronomy,nextDay);
    const change=tomorrow.percent-m.percent;
    el('moon-tomorrow').textContent='By this time tomorrow, '+tomorrow.percent.toFixed(1)+'% of the Moon’s visible face will be lit. '+(Math.abs(change)<0.1?'That’s almost the same amount of light as today.':'That’s '+Math.abs(change).toFixed(1)+' percentage points '+(change>0?'more':'less')+' than at the selected time.');
    if(last===key+marker.title)return;
    last=key+marker.title;
    const [name,sky,meaning,tryIt,visual]=phases[m.index];
    const [season,light,question]=seasons[(marker.i+offset)%4];
    const put=(id,value)=>{el(id).textContent=value};
    put('moon-title',name);
    put('moon-caption',stamp(date)+'  ·  '+m.phase+'  ·  '+season);
    put('moon-look',sky);
    put('moon-meaning',meaning);
    put('moon-action',tryIt);
    put('moon-symbol','A symbolic lens for the Moon in '+GardenStarChart.signs[m.sign]+' is '+signs[m.sign]+'.');
    put('moon-season',season[0].toUpperCase()+season.slice(1)+' in the Garden');
    put('moon-light',light);
    put('moon-question',question);
    put('moon-sit',visual);
    put('moon-meditation-title','A quiet minute · '+m.phase);
    const start=new Date(year,date.getMonth(),date.getDate());
    const lunations=[0,180].map(angle=>{
      const time=Astronomy.SearchMoonPhase(angle,start,35).date;
      return {date:time,title:angle?'Full Moon gathering':'New Moon gathering',type:'Garden practice',
        note:angle?'Take turns naming a small joy. Leave room for anyone who prefers to listen.':'Choose a shared intention. Give it one small action to try before the first quarter.'};
    });
    const upcoming=rows.filter(r=>civil(r.date)>=civil(date)&&civil(r.date)<Date.UTC(year+1,date.getMonth(),date.getDate()));
    const list=el('moon-dates');list.replaceChildren();
    const ordered=[...upcoming,...lunations].sort((a,b)=>a.date-b.date);
    for(const event of ordered){
      const {title,note,type,date:when,i}=event;
      const solarEvent=type==='Sun', timed=solarEvent||type==='Garden practice';
      const [festival,practice]=solarEvent?gatherings[(i+offset)%4]:[title,note];
      const item=document.createElement('li'), button=document.createElement('button');
      const time=document.createElement('time'), head=document.createElement('strong'), sub=document.createElement('span');
      time.dateTime=timed?when.toISOString():new Date(civil(when)).toISOString().slice(0,10);
      time.textContent=(same(when,date)?'Selected day · ':'')+stamp(when)+(timed?' · '+clock(when):'');
      head.textContent=festival;
      sub.textContent=(solarEvent?title:type)+' · '+practice;
      button.append(time,head,sub);
      button.onclick=()=>{go(when);el('phase').focus({preventScroll:true});el('lanes').scrollIntoView({block:'start'})};
      item.append(button);list.append(item);
    }
    put('moon-next',list.querySelector('strong').textContent+' · '+stamp(ordered[0].date));
    el('moon-more').hidden=list.children.length<=3;
    el('chinese-note').hidden=!!calendar;
  }
  el('moon-half').onchange=()=>{if(current)render(...current)};
  el('moon-more').onclick=()=>{
    const more=el('moon-dates').classList.toggle('all');
    el('moon-more').setAttribute('aria-expanded',String(more));
    el('moon-more').textContent=more?'Show three dates':'See the year ahead';
    if(more)el('moon-dates').children[3]?.querySelector('button').focus();
  };
  el('moon-open').onclick=()=>{el('moon-title').focus({preventScroll:true});el('moon-almanac').scrollIntoView({block:'start'})};
  el('moon-up').onclick=()=>{el('phase').focus({preventScroll:true});el('lanes').scrollIntoView({block:'start'})};
  // Only set a local path once Dani supplies the audio. No placeholder requests.
  const recording='';
  if(recording){
    const player=el('moon-recording');player.src=recording;player.hidden=false;
    const stop=()=>player.pause();
    player.onplay=()=>Garden.sound.speech(true);
    player.onpause=()=>Garden.sound.speech(false);
    addEventListener('hashchange',stop);addEventListener('pagehide',stop);
    document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()});
  }
  window.GardenAlmanac={render};
})();
