(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const icon = (id, cls = 'icon') => `<svg class="${cls}" aria-hidden="true"><use href="#${id}"/></svg>`;
  const friends = [
    {
      name: 'Duckling', age: '4–6', minutes: 5, steps: 1, last: 'Quiet Grove',
      title: 'I spy sunshine',
      idea: 'Look away from the screen. Can you spot something yellow like Duckling? Trace its shape in the air with a finger.',
      together: 'Take turns pointing to a shape. Can someone else trace it too?'
    }, {
      name: 'Fawn', age: '7–9', minutes: 15, steps: 2, last: 'Reflection Pool',
      title: 'Fawn’s listening ears',
      idea: 'Hold up your hands like Fawn’s ears. Lift one finger for a sound close by. Lift another for a sound far away. You can look for movement instead.',
      together: 'Take turns making a tiny sound or motion for the group to copy.'
    }, {
      name: 'Fox', age: '10–12', minutes: 30, steps: 3, last: 'Moon Garden',
      title: 'Fox’s secret trail',
      idea: 'Make a trail with your eyes. Find something smooth, something bumpy and something soft. Travel back along your trail, one slow stop at a time.',
      together: 'Describe one stop without naming it. Invite a partner to find it.'
    }, {
      name: 'Owl', age: '13+', minutes: 60, steps: 4, last: 'Moonlit meditation',
      title: 'A minute with Owl',
      idea: 'Put the screen aside. Pick a patch of light or a nearby sound. Spend a minute noticing what changes. If your mind wanders, come back when you like.',
      together: 'Try it side by side. What did you notice at the end that you missed at first? You can keep it to yourself.'
    }
  ];
  // The Herbarium is a separate, one-room visit for every age.
  const takeHome = {"Duckling": {"name": "Duckling", "title": "A tiny hello", "idea": "Can you make a tiny wave? Try one finger or a little nod. Make your next hello as big or as small as you like. Show a grown-up your hello. Can they copy it? You get to decide when to stop. You can make a hello with just your eyes. One more wave or all done?", "voice": "card0"}, "Fawn": {"name": "Fawn", "title": "Pass the rhythm", "idea": "Pick two quiet moves, like a tap and a wave. Put them in any order. Show your partner and let them echo you. Trade places. Ask your partner to change one move. Can you follow their new rhythm? Try just one move, or use two soft sounds. Which version should we play again?", "voice": "card1"}, "Fox": {"name": "Fox", "title": "Room for one more", "idea": "Invent a game that uses one signal to start and another to stop. Try a round with a partner. How could someone join halfway? Let your partner change a rule so a new player can join without speaking. Test it together. You can plan a whole round in your head. What made it easier to join?", "voice": "card2"}, "Owl": {"name": "Owl", "title": "An unseen kindness", "idea": "Think of a small thing someone did that made your day easier. What did you notice? You can keep the details private. Choose a way to acknowledge it. Try a few words, a gesture or a small act of care. Decide whether to share it. A private thank-you counts, too. What would feel right to you?", "voice": "card3"}};
  const marigold = {
    label:'Marigold', image:'art/marigold.webp', cards:takeHome, welcome:'marigold-pick',
    alt:'Fairy Lumina floats beside a golden marigold with layers of curly petals.',
    id:'marigold', points:[[26,47], [39,38], [36,60]]
  };
  const flowerLines = {
    "chooseFlower": "Hello, I’m Fairy Lumina. Tap the purple lavender or the golden marigold. Then pick a friend! For animal adventures, tap the little faces below. Tap my face to hear me again.",
    "animalWelcome": "Who would you like to play with? Tap Duckling, Fawn, Fox, or Owl. You can also tap the flowers below to go back.",
  };
  for (const [key,text] of Object.entries(flowerLines)) {
    lanternVoice[key] = {text, audio:'herbarium-audio/game-'+key+'.mp3'};
  }
  const lavender = {
    id:'lavender', place:'Herbarium', label:'Lavender', welcome:'lavender-pick',
    image:'art/lavender-lanterns.webp', alt:'Fairy Lumina holds out her hand beside three purple lavender sprigs.',
    points:[[19,48], [32,34], [41,56]],
    cards:{
      "Duckling": {
        "name": "Duckling",
        "title": "A sprig in the breeze",
        "idea": "Let’s pretend one finger is a tall lavender stem. Here comes a little breeze. Which way will your stem bend? You lead the breeze. I’ll follow. You can point and I’ll do the bending. A tiny nod can be the whole breeze. Shall we sway again or go still?",
        "voice": "cardLavender0"
      },
      "Fawn": {
        "name": "Fawn",
        "title": "The garden code",
        "idea": "Lavender has long leaves and little clusters of flowers. Pick a sign for each. Maybe one finger for a leaf and a fist for flowers. Make a two-sign message. Let a partner echo it, then invite them to change one sign. Say “leaf” or “flower” instead of signing. Can you show what changed?",
        "voice": "cardLavender1"
      },
      "Fox": {
        "name": "Fox",
        "title": "A trail for two",
        "idea": "Imagine a lavender field. Plan a route from a tiny cutting to a tall stem to a bunch tied with string. Invent a motion for each stop. Guide a partner through it. Ask them to redesign one stop so someone can play seated. Try their version. Try a sound for each stop instead. Which change would you keep?",
        "voice": "cardLavender2"
      },
      "Owl": {
        "name": "Owl",
        "title": "Who tends this place?",
        "idea": "Picture a shared space you know. Think of one easily missed job that keeps it welcoming. What would you ask the person who does it? Choose a small way to help. Rehearse offering it to a trusted adult, or quietly plan it yourself. Ask what’s useful before acting. A thank-you can be your whole plan. What part would you like to own?",
        "voice": "cardLavender3"
      }
    }
  };
  const flowers = [lavender, marigold];
  // The narrated invitations come from the same deck as the Herbarium.
  for (const [index, card] of Object.values(lavender.cards).entries()) {
    lanternVoice[card.voice] = {text:card.title+'. '+card.idea, audio:'herbarium-audio/lavender'+index+'.mp3'};
  }
  // The picker, spoken prompts and visible prompts share the same game data.
  const games = {
    "lavender": {
      "Duckling": {
        "title": "Sway with Duckling",
        "badge": "Move and rest",
        "symbols": [
          "sprig",
          "wind",
          "moon"
        ],
        "words": [
          "Grow",
          "Sway",
          "Rest"
        ],
        "end": "Your turn to lead"
      },
      "Fawn": {
        "title": "Breeze code",
        "badge": "Make a code",
        "symbols": [
          "sprig",
          "wind",
          "moon"
        ],
        "words": [
          "Grow",
          "Sway",
          "Rest"
        ],
        "end": "Try your code"
      },
      "Fox": {
        "title": "A trail for busy days",
        "badge": "Use a sense",
        "symbols": [
          "eye",
          "ear",
          "wave"
        ],
        "words": [
          "Look",
          "Listen",
          "Touch"
        ],
        "end": "Your own trail"
      },
      "Owl": {
        "title": "A place to return to",
        "badge": "Quiet focus",
        "symbols": [
          "sprig",
          "wind",
          "moon"
        ],
        "words": [
          "Notice",
          "Return",
          "Carry"
        ],
        "quiet": "Rest your gaze on the lavender, or a spot nearby.",
        "end": "A pause you can take"
      }
    },
    "marigold": {
      "Duckling": {
        "title": "Peekaboo petals",
        "badge": "Open and close",
        "symbols": [
          "bud",
          "bloom",
          "wave"
        ],
        "words": [
          "Curl",
          "Open",
          "Wave"
        ],
        "end": "A little hello"
      },
      "Fawn": {
        "title": "Petal beats",
        "badge": "Build a rhythm",
        "symbols": [
          "tap",
          "wave",
          "moon"
        ],
        "words": [
          "Tap",
          "Wave",
          "Rest"
        ],
        "end": "Pass your beat"
      },
      "Fox": {
        "title": "When a turn gets missed",
        "badge": "Try a plan",
        "symbols": [
          "pause",
          "foot",
          "chat"
        ],
        "words": [
          "Pause",
          "Space",
          "Ask"
        ],
        "end": "Your next move"
      },
      "Owl": {
        "title": "Room for a feeling",
        "badge": "Feelings",
        "symbols": [
          "bloom",
          "heart",
          "sun"
        ],
        "words": [
          "Notice",
          "Name",
          "Choose"
        ],
        "quiet": "Follow the curl of a petal at your own pace.",
        "end": "A choice to carry"
      }
    }
  };
  const dewLines = {
    "lavender-duckling-0": "Tap a drop. Can one finger grow tall like lavender?",
    "lavender-duckling-1": "Here comes the breeze! Make your sprig sway. Tap another drop.",
    "lavender-duckling-2": "The breeze stops. Let your finger rest. Tap the last drop.",
    "lavender-duckling-end": "Show me a tiny sway or a big one. I’ll follow you. Tap the arrow for your card.",
    "lavender-fawn-0": "A sprig means grow tall, wind means sway, and the moon means rest. Tap one to start your code.",
    "lavender-fawn-1": "Copy your first move. Pick the next one. You can use the same drop again.",
    "lavender-fawn-2": "Pause. Can you remember your moves? Pick one more to finish your code.",
    "lavender-fawn-end": "Play your code and follow the signs. Can a partner follow your lead? Tap the arrow for your card.",
    "lavender-fox-0": "Imagine a busy room. Pick a way to focus. Try the eye, the ear or the hand.",
    "lavender-fox-1-0": "Find one shade of purple. Follow it with your eyes. Try a different drop or repeat this one.",
    "lavender-fox-2-0": "Find one shade of purple. Follow it with your eyes. Which would you try again? Tap your pick.",
    "lavender-fox-1-1": "Listen for one sound that was there all along. Try a different drop or repeat this one.",
    "lavender-fox-2-1": "Listen for one sound that was there all along. Which would you try again? Tap your pick.",
    "lavender-fox-1-2": "Notice what your hand is touching, or imagine a soft leaf. Try a different drop or repeat this one.",
    "lavender-fox-2-2": "Notice what your hand is touching, or imagine a soft leaf. Which would you try again? Tap your pick.",
    "lavender-owl-0": "Choose a purple detail to rest your eyes on. Tap any drop for ten quiet seconds. You can skip ahead.",
    "lavender-owl-1": "If your mind wandered, that’s part of the practice. Find your detail again, then tap another drop.",
    "lavender-owl-2": "Find a color nearby, beyond the screen. Tap the last drop when you’re ready.",
    "lavender-owl-end": "Where could you use a moment like that? Keep the answer to yourself. Tap the arrow for your card.",
    "marigold-duckling-0": "Tap a drop. Can your hand curl up like a little flower bud?",
    "marigold-duckling-1": "Peekaboo! Open your fingers like petals. Tap another drop.",
    "marigold-duckling-2": "Wave your petals hello, or imagine it. Tap the last drop.",
    "marigold-duckling-end": "Show me a tiny sway or a big one. I’ll follow you. Tap the arrow for your card.",
    "marigold-fawn-0": "A finger means tap your knee, a hand means wave, and a moon means rest. Pick a first beat.",
    "marigold-fawn-1": "Try your beat. Now add a beat or pick the same one again.",
    "marigold-fawn-2": "Leave a little space between beats. What comes last? Tap any drop.",
    "marigold-fawn-end": "Play your code and follow the signs. Can a partner follow your lead? Tap the arrow for your card.",
    "marigold-fox-0": "Imagine someone skipped your turn. Pick a pause, a little space, or words to try.",
    "marigold-fox-1-0": "Notice a feeling if you want. Let your hands rest for a moment. Try another way or repeat this one.",
    "marigold-fox-2-0": "Notice a feeling if you want. Let your hands rest for a moment. What would you choose next time? Tap a drop.",
    "marigold-fox-1-1": "Imagine stepping aside to look at a golden petal. Try another way or repeat this one.",
    "marigold-fox-2-1": "Imagine stepping aside to look at a golden petal. What would you choose next time? Tap a drop.",
    "marigold-fox-1-2": "Try saying, “I missed my turn. Can I go next?” Try another way or repeat this one.",
    "marigold-fox-2-2": "Try saying, “I missed my turn. Can I go next?” What would you choose next time? Tap a drop.",
    "marigold-owl-0": "Find a petal edge. Tap a drop for ten quiet seconds to trace it with your eyes. You can skip ahead.",
    "marigold-owl-1": "If a feeling shows up, name it privately or stay with the color. Tap another drop.",
    "marigold-owl-2": "What would help now? A pause, some company, or something else? Keep it private. Tap the last drop.",
    "marigold-owl-end": "Whatever you notice is welcome here. You decide whether to share it. Tap the arrow for your card.",
    "lavender-fox-end-0": "Find one shade of purple. Follow it with your eyes. You can change your focus anytime. Tap the arrow for your card.",
    "lavender-fox-end-1": "Listen for one sound that was there all along. You can change your focus anytime. Tap the arrow for your card.",
    "lavender-fox-end-2": "Notice what your hand is touching, or imagine a soft leaf. You can change your focus anytime. Tap the arrow for your card.",
    "lavender-pick": "Who will visit the lavender? Move with Duckling, make a code with Fawn, try your senses with Fox, or take a quiet pause with Owl. You can watch or pass, too.",
    "marigold-fox-end-0": "Notice a feeling if you want. Let your hands rest for a moment. You can ask a trusted grown-up for help. Tap the arrow for your card.",
    "marigold-fox-end-1": "Imagine stepping aside to look at a golden petal. You can ask a trusted grown-up for help. Tap the arrow for your card.",
    "marigold-fox-end-2": "Try saying, “I missed my turn. Can I go next?” You can ask a trusted grown-up for help. Tap the arrow for your card.",
    "marigold-pick": "Who will visit the marigold? Open your petals with Duckling, make a beat with Fawn, plan with Fox, or notice a feeling with Owl. You can watch or pass, too."
  };
  for (const [key,text] of Object.entries(dewLines)) {
    const clip = /^marigold-(duckling|fawn)-end$/.test(key) ? key.replace('marigold-', 'lavender-') : key;
    lanternVoice[key] = {text, audio:'lantern-dew/'+clip+'.mp3'};
  }
  const signs = {
    sprig:'M12 22V4m0 9Q3 13 5 6q6 1 7 7Zm0 5q9 0 8-7-7 0-8 7Zm0-10q-5-3 0-7 5 4 0 7Z',
    wind:'M3 9h10a3 3 0 1 0-3-3M2 13h17a3 3 0 1 0-3-3M5 17h8a3 3 0 1 1-3 3',
    moon:'M20 15A9 9 0 0 1 9 3a9.5 9.5 0 1 0 11 12ZM17 3v6m-3-3h6',
    bud:'M12 22v-7m0 5-5-3m5 2 5-4M5 6q7 1 7 9Q5 15 5 6Zm7 9q7 0 7-9-7 1-7 9ZM8 6l4-4 4 4',
    bloom:'M12 9a3 3 0 1 0 .01 6A3 3 0 0 0 12 9Zm-4-3a4 4 0 0 1 8 0 4 4 0 0 1 4 6 4 4 0 0 1-4 6 4 4 0 0 1-8 0 4 4 0 0 1-4-6 4 4 0 0 1 4-6Z',
    wave:'M8 13 6 6a1.4 1.4 0 0 1 2.7-.8l2 6L9 4a1.4 1.4 0 0 1 2.8-.6l1.8 7L13 5a1.4 1.4 0 0 1 2.8-.3l1.1 6 .2-3a1.4 1.4 0 0 1 2.8 0v6c0 8-8 11-13 4L3 12q-1-3 2-2l3 3M2 6l.8-3M21 3l1 2',
    tap:'M8 13V5a1.7 1.7 0 0 1 3.4 0v6l2-1 6 2v5l-2 5H9l-6-9q0-3 3-2l2 2M3 6a6.7 6.7 0 0 1 13.3 0',
    eye:'M1 12Q12-4 23 12 12 28 1 12Zm7 0a4 4 0 1 0 8 0 4 4 0 1 0-8 0Z',
    ear:'M5 9a7 7 0 1 1 13 4c-4 4-2 9-7 9q-4 0-4-4m2-9a3 3 0 1 1 6 1q0 2-3 4v2',
    pause:'M9 7v10m6-10v10m-13-5a10 10 0 1 0 20 0 10 10 0 1 0-20 0Z',
    foot:'M3 11q-2-9 3-9 5 2 3 9Zm1 3h5q-2 7-5 0Zm11 1q-2-9 3-9 5 0 3 9Zm0 3h5q-2 7-5 0Z',
    chat:'M3 5q0-2 3-2h12q3 0 3 3v9q0 2-3 2h-7l-6 5 1-5q-3 0-3-3Zm5 3h8m-8 4h5',
    heart:'M12 21C-7 8 6-3 12 6 18-3 31 8 12 21Z',
    sun:'M7 12a5 5 0 1 0 10 0 5 5 0 1 0-10 0M12 1v3m0 16v3M1 12h3m16 0h3M4 4l2 2m12 12 2 2M4 20l2-2M18 6l2-2'
  };
  function dewIcon(symbol) {
    return '<svg aria-hidden="true" class="icon" viewBox="0 0 24 24"><path d="'+signs[symbol]+'"/></svg>';
  }
  function prepareDew(room) {
    const name = visit.friend.name;
    visit.practice = games[room.id][name];
    visit.picks = [];
    visit.freeChoice = name === 'Fawn' || name === 'Fox';
    const g = visit.practice;
    document.body.dataset.practice = name;
    const scene = document.createElement('div');
    scene.id = 'petals';
    const illustration = bloom(room);
    illustration.alt = room.alt;
    scene.append(illustration);
    field.append(scene);
    room.points.forEach((point,i) => {
      const choice = visit.freeChoice;
      const label = choice ? g.words[i] : 'Tap dewdrop '+(i+1);
      const content = '<span class="drop"></span><span class="glint">'+icon('star','sprite')+'</span>'
        + (choice ? '<span class="sign">'+dewIcon(g.symbols[i])+'</span><span class="tag">'+label+'</span>' : '');
      const drop = target(scene, 'dew', point, label, content);
      drop.onclick = () => pickDew(drop, point, i);
    });
    describeDew();
  }
  function showPattern() {
    const {practice:g, picks, freeChoice, count} = visit;
    const items = g.words.map((_,slot) => {
      const i = freeChoice ? picks[slot] : slot;
      const state = slot < count ? 'filled' : slot === count ? 'current' : '';
      const label = i == null ? String(slot+1) : dewIcon(g.symbols[i])+g.words[i];
      return '<li class="'+state+'">'+label+'</li>';
    });
    $('pattern').innerHTML = items.join('');
    $('pattern').hidden = false;
  }
  function describeDew() {
    const {practice:g, friend, count, picks} = visit;
    const room = visit.route[0];
    const last = count === 3;
    const branch = friend.name === 'Fox' && count ? '-'+picks[count-1] : '';
    visit.dewKey = room.id+'-'+friend.name.toLowerCase()+'-'+(last ? 'end' : count)+branch;
    visit.done = last;
    $('place').textContent = room.label+' · '+friend.name;
    $('game').textContent = last ? g.end : g.title;
    $('cue').textContent = dewLines[visit.dewKey];
    $('petals').classList.remove('observing');
    $('dewTime').hidden = true;
    $('next').hidden = !last;
    $('echo').hidden = !last || friend.name !== 'Fawn';
    $('echo').textContent = room === lavender ? 'Play code' : 'Play beat';
    for (const b of field.querySelectorAll('button')) {
      b.removeAttribute('aria-disabled');
      if (last) b.disabled = true;
    }
    showPattern();
    if (last) {
      $('next').innerHTML = 'My card'+icon('right');
      ($('echo').hidden ? $('next') : $('echo')).focus({preventScroll:true});
    } else if (count && !visit.freeChoice) {
      field.querySelector('button:enabled').focus({preventScroll:true});
    }
  }
  function pickDew(btn, point, index) {
    if (btn.disabled || !visit || visit.waitUntil || !tick() || visit.done) return;
    stopVoice();
    visit.picks.push(index);
    visit.count++;
    if (!visit.freeChoice) btn.disabled = true;
    for (const b of field.querySelectorAll('button')) {
      b.classList.toggle('chosen', b === btn);
      b.setAttribute('aria-disabled','true');
    }
    showPattern();
    const quiet = visit.friend.name === 'Owl' && visit.count === 1;
    visit.waitUntil = visit.elapsed + (quiet ? 10000 : 620);
    if (quiet) {
      $('petals').classList.add('observing');
      $('cue').textContent = visit.practice.quiet;
      $('dewTime').value = 0;
      $('dewTime').hidden = false;
      $('next').hidden = false;
      $('next').innerHTML = 'Skip pause'+icon('right');
      $('next').focus({preventScroll:true});
      return;
    }
    if (visit.friend.name !== 'Fawn' || index !== 2) chime(visit.freeChoice ? index*2 : visit.count-1, visit.friend.name === 'Fawn' ? .58 : 1.2);
    sparkle(btn,point);
  }
  function sparkle(btn,point) {
      // Each drop leaves a fleck of light. The sparkle travels to Lumina's palm.
      if (!reduced.matches) {
        const [x,y] = point;
        const rect = $('petals').getBoundingClientRect();
        const dx = (49-x)*rect.width/100, dy = (35-y)*rect.height/100;
        const spark = btn.querySelector('.glint').cloneNode(true);
        btn.append(spark);
        spark.animate([
          {transform:'scale(.4)',opacity:0},
          {transform:`translate(${dx*.48}px,${dy*.5-rect.height*.12}px) scale(1.2)`,opacity:1},
          {transform:`translate(${dx}px,${dy}px) scale(.3)`,opacity:0}
        ],{duration:1500,easing:'ease-in-out'}).onfinish=()=>spark.remove();
      }
  }

  // Play the child's three choices back on the visit clock. A rest still
  // lights up. No note or spoken instruction is needed to follow the pattern.
  function lightBeat(slot) {
    const i = visit.picks[slot];
    Array.from($('pattern').children).forEach((el,n) => {
      el.classList.toggle('litBeat',n === slot);
      if (n === slot) el.setAttribute('aria-current','step');
      else el.removeAttribute('aria-current');
    });
    field.querySelectorAll('.dew').forEach((el,n) => el.classList.toggle('litBeat',n === i));
    if (slot < 0) {
      visit.beat = null;
      $('echo').removeAttribute('aria-disabled');
      $('echo').textContent = visit.route[0] === lavender ? 'Play code' : 'Play beat';
      return;
    }
    $('echo').textContent = (slot+1)+' · '+visit.practice.words[i];
    visit.beat = {slot, until:visit.elapsed+1150};
    if (i !== 2) chime(i*2, .8);
  }
  $('echo').onclick = () => {
    if (!visit?.done || visit.beat || !tick()) return;
    stopVoice();
    $('echo').setAttribute('aria-disabled','true');
    lightBeat(0);
  };
  function tickDew() {
    if (!$('dewTime').hidden) $('dewTime').value = 10000-(visit.waitUntil-visit.elapsed);
    if (visit.beat && visit.elapsed >= visit.beat.until) {
      lightBeat(visit.beat.slot === 2 ? -1 : visit.beat.slot+1);
    }
  }
  function clearDew() {
    delete document.body.dataset.practice;
    $('pattern').replaceChildren();
    $('pattern').hidden = $('dewTime').hidden = $('echo').hidden = true;
    $('echo').removeAttribute('aria-disabled');
    $('game').textContent = $('place').textContent = $('cue').textContent = '';
    delete $('again').dataset.cue;
  }

  const rooms = [
    {
      id: 'grove', place: 'Quiet Grove', title: 'Light the lantern',
      points: [[23,32], [51,65], [78,76]],
      prompts: [
        'Notice one easy breath. Tap a firefly to send it home.',
        'Watch the wings. Breathe out and tap another firefly.',
        'Let your hands go soft. Tap the last firefly when you’re ready.'
      ],
      done: 'The lantern glows', closing: 'Watch the light for one quiet breath.'
    }, {
      id: 'pool', place: 'Reflection Pool', title: 'Wake the water lilies',
      points: [[26,55], [48,40], [68,56]],
      prompts: [
        'Notice a sound close by, or a colour you like. Tap a lily and watch its ripple.',
        'Find a sound or a shape farther away. Tap another lily to open it.',
        'Feel where your feet or body rest. Let the last lily bloom with a tap.'
      ],
      done: 'A floating garden', closing: 'Let your eyes rest on the flower you like best.'
    }, {
      id: 'moon', place: 'Moon Garden', title: 'Stitch the stars',
      points: [[50,31], [72,12], [90,37], [50,91], [10,37], [28,12]],
      prompts: [
        'Think of someone you like spending time with. Tap the bright star to start a thread.',
        'Picture their smile or their voice. Follow the light and tap the next star.',
        'Imagine sending them a kind wish. Touch the new star when you’re ready.',
        'Now think of a kind wish for yourself. Let the next star carry it.',
        'Let your shoulders settle. Follow the thread to the next star.',
        'Notice one breath as it comes and goes. Tap the last light to join the ends.'
      ],
      done: 'A heart in the sky', closing: 'You can keep both wishes just for you.'
    }, {
      id: 'quiet', place: 'Moon Garden', title: 'Rest in the moonlight',
      cue: 'Pick a sound, the light or your breath. Tap the moon for 30 quiet seconds. If your thoughts wander, gently return to your choice.',
      done: 'Coming back', closing: 'Look around slowly. What catches your attention now?'
    }
  ];
  const art = f => 'art/sheets/fam-' + f.name.toLowerCase() + '.webp';
  const face = f => `<img src="${art(f)}" alt="">`;
  const label = f => `Ages ${f.age}`;
  const limit = f => f.name === 'Fox' ? '15 + 15 min' : `Up to ${f.minutes} min`;
  const bloom = flower => {
    const picture = new Image();
    picture.src = flower.image;
    picture.alt = '';
    return picture;
  };
  let selectedFlower = null;
  function picker(path) {
    const choosing = !path;
    selectedFlower = flowers.includes(path) ? path : null;
    $('pathways').hidden = !choosing;
    $('friends').hidden = $('chooseAgain').hidden = choosing;
    $('gate').classList.toggle('choosing',choosing);
    $('title').textContent = choosing ? 'Pick a flower' : 'Pick a friend';
    if (selectedFlower) $('title').prepend(bloom(selectedFlower));
    $('invitation').textContent = choosing ? 'Then pick a friend to play with the dewdrops.'
      : selectedFlower ? 'Who will visit the '+selectedFlower.label.toLowerCase()+'? Watch, join in or pass.'
      : 'Choose a friend for an animal adventure.';
    document.querySelectorAll('.friend .skill').forEach((node,i) => {
      node.textContent = selectedFlower ? games[selectedFlower.id][friends[i].name].badge : '';
      node.hidden = !selectedFlower;
    });
    show('gate');
  }
  function switchPath(path) {
    picker(path);
    speak();
  }
  for (const flower of flowers) {
    $(flower.id+'Visit').onclick = () => switchPath(flower);
    $('chooseAgain').querySelector('.minis').append(bloom(flower));
  }
  $('animalVisit').querySelector('.minis').innerHTML = friends.map(face).join('');
  $('animalVisit').onclick = () => switchPath('animals');
  $('chooseAgain').onclick = () => switchPath(null);
  $('marigoldPaper').querySelector('header').prepend(bloom(marigold));
  friends.forEach(f => {
    const btn = document.createElement('button');
    btn.className = 'friend';
    btn.innerHTML = `<span class="inner">${face(f)}<span class="skill" hidden></span><strong>${f.name}</strong>
      <span class="detail"><span>${label(f)}</span><i></i><span>${limit(f)}</span></span><span class="go">${icon('right')}</span></span>`;
    btn.onclick = () => start(f);
    $('friends').append(btn);
    $('durations').insertAdjacentHTML('beforeend', `<li>${face(f)} <div>${f.name} · ${f.age}<small>${['One game','Two games','Three games','Three games and meditation'][f.steps-1]}</small></div><span>${limit(f)}</span></li>`);
  });
  $('paper').innerHTML = `<h1>Little Lanterns <span>·</span> Away from the screen</h1>
    <p class="intro">Cut along the dotted lines. Pick a friend and read the game aloud. Try it wherever you are. Anyone can point, watch or pass. Each game works on its own, with no device or supplies.</p>
    <div id="pieces">${friends.map(f => `<article>
      <header>${face(f)}<div><strong>${f.name}</strong><small>${label(f)} · ${f.last}</small></div></header>
      <h2>${f.title}</h2><p>${f.idea}</p><p><b>Together</b> · ${f.together}</p>
    </article>`).join('')}</div>
    <p class="credit">Garden of Many Selves　 ·　 Little Lanterns　 ·　 Human-led, AI-assisted artwork</p>`;
  for (let i = 0; i < 44; i++) {
    const mote = document.createElement('i');
    const size = 1 + (i % 4);
    mote.style.cssText = `width:${size}px;height:${size}px;left:${(i*33.82)%100}%;top:${(i*i*2.08)%98}%;animation-delay:-${i*.93}s`;
    $('motes').append(mote);
  }

  // Sound is opt-in. The visual cues carry every instruction.
  let audio, sounding = false;
  function chime(n = 0, duration = 2) {
    if (!sounding || !audio) return;
    const t = audio.currentTime;
    [1, 2.005].forEach((partial, i) => {
      const note = audio.createOscillator(), gain = audio.createGain();
      note.frequency.value = [392, 440, 523.25, 587.33, 659.26, 784][n % 6] * partial;
      gain.gain.setValueAtTime(.0001, t);
      gain.gain.exponentialRampToValueAtTime(i ? .012 : .055, t + .06);
      gain.gain.exponentialRampToValueAtTime(.0001, t + duration);
      note.connect(gain).connect(audio.destination);
      note.start(t);
      note.stop(t + duration + .05);
    });
  }
  // A single audio element carries the child's original tap permission between
  // prompts. Only one line may play. Every clip is local, even with no network.
  const portrait = $('acorn').cloneNode();
  portrait.removeAttribute('id');
  $('face').append(portrait);
  const narrator = new Audio();
  narrator.preload = 'none';
  let generation = 0;
  function stopVoice() {
    generation++;
    narrator.pause();
    $('again').classList.remove('talking');
  }
  function lineForScreen() {
    if ($('interlude').open) return $('interlude').dataset.voice;
    if (visit?.paused) return 'pause';
    if (!visit) {
      if (!$('gate').hidden) return !$('pathways').hidden ? 'chooseFlower' : selectedFlower?.welcome || 'animalWelcome';
      return !$('away').hidden ? $('endFriend').dataset.name : null;
    }
    if (visit.practice) return visit.waitUntil || visit.beat ? null : visit.dewKey;
    const id = visit.route[visit.room].id;
    if (visit.done) return id + (visit.room + 1 === visit.route.length ? 'Last' : 'Done');
    if (visit.waitUntil) return id === 'quiet' ? 'quietWait' : null;
    return id + visit.count;
  }
  function speak() {
    stopVoice();
    if (!sounding || document.hidden || $('guide').open) return;
    const key = lineForScreen();
    if (!key) return;
    const number = generation;
    const entry = lanternVoice[key];
    $('again').dataset.cue = key;
    $('again').title = 'Hear Lumina again';
    narrator.src = entry.audio;
    narrator.play().then(() => {
      if (number === generation) $('again').classList.add('talking');
    }).catch(() => {
      // Browsers may require a new gesture after interruption. Leave the
      // picture available for a retry, with all text and targets intact.
      if (number === generation) $('again').title = 'Tap to hear Lumina';
    });
  }
  narrator.onended = () => $('again').classList.remove('talking');
  function audioControls(slot) {
    $(slot).append($('again'));
    const inPanel = ['pauseGuide', 'endGuide', 'visitGuide'].includes(slot);
    $(inPanel ? slot : 'top').append($('sound'));
  }
  function setSound(on) {
    sounding = on;
    if (on) {
      try {
        audio ??= new (window.AudioContext || window.webkitAudioContext)();
        audio.resume().catch(()=>{});
      } catch { audio = null; } // The voice works without chimes.
    } else {
      stopVoice();
      if (audio) audio.close();
      audio = null;
    }
    $('sound').setAttribute('aria-pressed', String(on));
    $('sound').title = on ? 'Mute Lumina and chimes' : 'Hear Lumina and chimes';
    $('soundIcon').setAttribute('href', on ? '#waves' : '#mute');
    if (on) speak();
  }
  $('sound').onclick = () => setSound(!sounding);
  $('again').onclick = () => {
    if (visit?.beat && !visit.paused && !visit.stop) lightBeat(-1);
    sounding ? speak() : setSound(true);
  };
  // From the Herbarium, ask for the same voice/quiet choice as the Acorn Door.
  // No sound starts on page load. A new visit returns to the full picker.
  const doorCopy = ['.door-copy .overline','#doorTitle','.invite'].map(s=>document.querySelector(s));
  const originalCopy = doorCopy.map(el=>el.innerHTML);
  // An existing flower bookmark keeps that choice for the first visit.
  let fromFlower = flowers.find(flower => location.hash === '#'+flower.id);
  if (fromFlower) {
    document.body.classList.add('flowerDoor');
    $('bloomArt').src = fromFlower.image;
    $('knock').hidden = true;
    doorCopy[0].textContent = 'Little Lanterns · Herbarium';
    doorCopy[1].textContent = fromFlower.label;
    doorCopy[2].innerHTML = fromFlower === lavender ? 'Three drops of dew and a breeze<br>in the lavender.' : 'Three drops of dew on<br>a golden marigold.';
  }
  function enter(guided) {
    if (fromFlower) {
      document.body.classList.remove('flowerDoor');
      doorCopy.forEach((el,i)=>el.innerHTML=originalCopy[i]);
    }
    picker(fromFlower);
    fromFlower = null;
    setSound(guided);
  }
  // Both the illustrated knob and the adjacent gold button open guided play.
  // Follow the painting's cover crop as the viewport changes shape.
  const picture = $('acorn');
  function positionKnob() {
    if (!picture.naturalWidth || !picture.clientWidth) return;
    const rect = picture.getBoundingClientRect();
    const scale = Math.max(rect.width / picture.naturalWidth, rect.height / picture.naturalHeight);
    const width = picture.naturalWidth * scale, height = picture.naturalHeight * scale;
    const [px,py] = getComputedStyle(picture).objectPosition.split(' ').map(s => parseFloat(s)/100);
    const x = rect.left + (rect.width-width)*px + width*.766;
    const y = rect.top + (rect.height-height)*py + height*.394;
    const copy = document.querySelector('.door-copy').getBoundingClientRect();
    $('knock').hidden = x > innerWidth-35 || y < 78 || y > innerHeight-36 ||
      (x < copy.right && y > copy.top-34);
    $('knock').style.left = x+'px';
    $('knock').style.top = y+'px';
  }
  picture.addEventListener('load',positionKnob);
  new ResizeObserver(positionKnob).observe(picture);
  document.fonts.ready.then(positionKnob);
  $('guided').onclick = $('knock').onclick = () => enter(true);
  $('quiet').onclick = () => enter(false);

  // Only the current visit is kept, in memory. Elapsed time comes from a
  // monotonic clock so delays in the browser never add extra playing time.
  const minute = 60000;
  let visit = null, interval, previousFocus, foxRestUntil = 0;
  const field = $('field');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  function show(screen) {
    stopVoice();
    if (screen === 'gate') audioControls('gateGuide');
    if (screen === 'play') audioControls('gameGuide');
    if (screen === 'away') audioControls('endGuide');
    for (const id of ['door', 'gate', 'play', 'away', 'rest']) $(id).hidden = id !== screen;
    $('controls').hidden = screen !== 'play';
    document.body.classList.toggle('playing', screen === 'play');
    document.body.dataset.place = screen;
    scrollTo(0, 0);
    if (screen !== 'play') $(screen).querySelector('h1,h2').focus({preventScroll:true});
  }
  function start(friend) {
    if (visit) return;
    const route = selectedFlower ? [selectedFlower] : rooms.slice(0,friend.steps);
    if (selectedFlower) $('bloomArt').src = selectedFlower.image;
    visit = {friend, route, room:0, elapsed:0, lastTick:performance.now(), paused:false,
      limit:friend.minutes*minute, nextOwl:20*minute};
    $('endFriend').src = art(friend);
    $('endFriend').dataset.name = selectedFlower?.cards[friend.name].voice || friend.name;
    show('play');
    enterRoom();
    tick();
    interval = setInterval(tick, 200);
    if (!(visit.practice && friend.name === 'Owl')) chime();
  }
  function tick() {
    if (!visit || visit.paused) return false;
    const now = performance.now();
    if (visit.stop === 'foxBreak' || visit.stop === 'foxReady') {
      if (visit.stop === 'foxBreak') {
        const seconds = Math.max(0, Math.ceil((foxRestUntil - now)/1000));
        $('countdown').textContent = Math.floor(seconds/60) + ':' + String(seconds%60).padStart(2,'0');
        if (seconds === 0) showStop('foxReady');
      }
      return false;
    }
    if (visit.inBackground) return false;
    visit.elapsed += now - visit.lastTick;
    visit.lastTick = now;
    // Never count the required rest or time waiting for consent as Fox play.
    const firstHalf = visit.friend.name === 'Fox' && !visit.extended;
    const left = (firstHalf ? 15*minute : visit.limit) - visit.elapsed;
    if (firstHalf && left <= 0) {
      visit.elapsed = 15*minute;
      foxRestUntil = now + 2*minute;
      $('countdown').textContent = '2:00';
      showStop('foxBreak');
      return false;
    }
    if (left <= 0) {
      finish(true);
      return false;
    }
    const min = Math.ceil(left / minute);
    if (min !== visit.minutesLeft) {
      visit.minutesLeft = min;
      const remaining = firstHalf ? min + ' min to rest' : min === 1 ? 'Last minute' : min + ' min left';
      $('timeLeft').innerHTML = icon('time') + '<b>' + remaining + '</b>';
    }
    if (visit.stop) {
      // A voluntary activity already in progress satisfies an optional reminder.
      if (visit.friend.name === 'Fawn' && visit.elapsed >= 7*minute) visit.offered = true;
      if (visit.friend.name === 'Owl' && visit.elapsed >= visit.nextOwl)
        visit.nextOwl = (Math.floor(visit.elapsed/(20*minute))+1)*20*minute;
      return false;
    }
    if (visit.friend.name === 'Fawn' && !visit.offered && visit.elapsed >= 7*minute) {
      visit.offered = true;
      startBreak(false);
      return false;
    }
    if (visit.friend.name === 'Owl' && visit.elapsed >= visit.nextOwl) {
      visit.nextOwl = (Math.floor(visit.elapsed/(20*minute))+1)*20*minute;
      showStop('owlBreak');
      return false;
    }
    if (visit.practice) tickDew();
    if (visit.waitUntil && visit.elapsed >= visit.waitUntil) {
      visit.waitUntil = 0;
      settle();
    }
    return true;
  }
  // A friend determines the activities. The preview uses the guide's choice
  // without creating a visit or starting a timer.
  const breakGames = {
    "Duckling": {
      "beaver": [
        "Tiny",
        "Big",
        "Pick a tiny ripple or a big one. Rest your paws like Beaver. Feel a breath, or just watch the water."
      ],
      "crane": [
        "Curl",
        "Zigzag",
        "Is your line curly or zigzaggy? Tap a shape, or draw with one finger. Can Crane follow your line in the air?"
      ],
      "squirrel": [
        "Wiggle",
        "Rest",
        "Wiggle your fingers like little paws. Now let them rest. You choose when to wiggle again. Pretending counts, too."
      ]
    },
    "Fawn": {
      "beaver": [
        "One ring",
        "Two rings",
        "Send one ring or two across the pond. Notice a breath as they fade. Can a partner copy your rings? Switch leaders."
      ],
      "crane": [
        "Curl",
        "Zigzag",
        "Give Crane a line to echo. Draw or tap a shape. Watch for its twin. Trace it in the air and change one part."
      ],
      "squirrel": [
        "Up",
        "Side",
        "Pick two stars, one at a time. Follow your pattern with a paw or your eyes. Can someone copy your moves?"
      ]
    },
    "Fox": {
      "beaver": [
        "Paws",
        "Pond",
        "Imagine a busy day. Notice one breath with your hands resting, or watch a ripple. Try both. Which would you use again?"
      ],
      "crane": [
        "Sharp",
        "Soft",
        "Imagine a feeling as a line. Draw it, or try sharp and soft shapes. Can you change one part? The feeling can stay private."
      ],
      "squirrel": [
        "Near",
        "Far",
        "Pick a near or far star. Reach only as far as feels comfortable, or just look. Would you change the distance next time?"
      ]
    },
    "Owl": {
      "beaver": [
        "Still water",
        "Ripple",
        "Choose still water or a ripple. Notice your breath as it is. If your thoughts wander, gently return to the water."
      ],
      "crane": [
        "Slow fade",
        "Clear now",
        "Give a thought a line, without words. Draw on the pond or in the air. Let the line fade or clear it now."
      ],
      "squirrel": [
        "Reach",
        "Release",
        "Notice where you feel supported. Choose a small reach or let your shoulders settle. Imagine either move. What do you notice now?"
      ]
    }
  };
  const breakKeys = ['beaver','crane','squirrel'];
  const breakFriend = () => visit?.friend || friends[$('sampleAge').selectedIndex];
  for (const f of friends) {
    $('sampleAge').add(new Option(f.name+' · '+label(f), f.name));
    for (const key of breakKeys) {
      const id = f.name.toLowerCase()+'-'+key;
      lanternVoice[id] = {text:breakGames[f.name][key][2],audio:'lantern-breaks/'+id+'.mp3'};
    }
  }
  const breakButtons = Array.from($('lineChoices').children);
  const panel = $('interlude');
  let starSteps = [];
  function resetBreakArt() {
    clearPond();
    starSteps = [];
    $('pawStars').replaceChildren();
    $('waterSigns').replaceChildren();
    $('breakResult').textContent = '';
    for (const b of breakButtons) b.classList.remove('picked');
  }
  function breakAction(index) {
    const key = panel.dataset.step;
    if (!breakKeys.includes(key) || !panel.open) return;
    if (visit) {
      tick();
      if (visit?.stop !== key) return;
    }
    const name = breakFriend().name;
    const choice = breakGames[name][key][index];
    for (const [i,b] of breakButtons.entries()) b.classList.toggle('picked', i === index);
    $('breakResult').textContent = choice;
    if (key === 'beaver') {
      const pool = $('waterSigns');
      pool.replaceChildren();
      if (name === 'Owl' && !index) {
        pool.classList.add('still');
        return;
      }
      pool.classList.remove('still');
      const paws = name === 'Fox' && !index;
      const wide = name === 'Duckling' && index;
      const twice = name === 'Fawn' && index;
      const slow = name === 'Owl';
      for (let n=0; n<=(twice ? 1 : 0); n++) {
        const ring = document.createElement('span');
        ring.className = paws ? 'pawLight' : 'pondRing';
        ring.style.width = (paws ? 23 : wide ? 84 : twice && n ? 30 : name === 'Duckling' ? 28 : 55)+'%';
        ring.style.animationDuration = (slow ? 8 : 4)+'s';
        if (n) ring.style.animationDelay = '.65s';
        pool.append(ring);
      }
    } else if (key === 'crane') {
      if (name === 'Owl') {
        if (index) clearPond();
        else if (!water.childElementCount) fade(ink(lines.curl));
        else for (const path of water.querySelectorAll('path')) fade(path);
      } else {
        const d = name === 'Fox' ? (index ? lines.wave : lines.zigzag) : (index ? lines.zigzag : lines.curl);
        fade(ink(d));
      }
    } else {
      const places = {
        Duckling:[[18,30],[18,75]], Fawn:[[16,16],[83,54]],
        Fox:[[19,39],[84,15]], Owl:[[81,16],[81,78]]
      };
      const lead = name === 'Fawn';
      if (!lead || starSteps.length === 2) {
        starSteps = [];
        $('pawStars').replaceChildren();
      }
      const [x,y] = places[name][index];
      const mark = document.createElement('span');
      mark.className = 'pawStar';
      if (name === 'Duckling' && !index) mark.classList.add('wiggle');
      if (name === 'Owl' && index) mark.classList.add('settleStar');
      mark.style.left = (starSteps[0] === index ? 100-x : x)+'%';
      mark.style.top = y+'%';
      mark.innerHTML = icon('star','sprite');
      starSteps.push(index);
      if (lead) {
        mark.insertAdjacentHTML('beforeend','<b>'+starSteps.length+'</b>');
        $('breakResult').textContent = starSteps.map(i=>breakGames.Fawn.squirrel[i]).join(' · ');
      }
      $('pawStars').append(mark);
      if (lead) chime(index*2+1,.65);
    }
  }
  breakButtons.forEach((b,index)=> b.onclick = ()=>breakAction(index));
  function startBreak(manual) {
    if (manual && !tick()) return;
    if (visit) visit.breakReason = manual ? '' : '7 minutes';
    showStop('chooseBreak');
  }
  $('takeBreak').onclick = () => startBreak(true);
  $('otherBreak').onclick = () => {
    if (!visit || !breakKeys.includes(visit.stop)) return;
    const previous = visit.stop;
    tick();
    if (visit?.stop === previous) showStop('chooseBreak');
  };

  const stops = {
    chooseBreak: ['', 'A little time for you', 'Breathe with Beaver, draw with Crane or stretch with Squirrel. You can just watch, too.', 'Keep playing'],
    beaver: ['', 'Breathing with Beaver', '', 'Back to play'],
    crane: ['', 'Creative Thoughts with Crane', '', 'Back to play'],
    squirrel: ['', 'Stretch with Squirrel', '', 'Back to play'],
    foxBreak: ['Fox · 15 minutes', 'Two minutes to stretch', 'Let’s put the screen down. Look around, wiggle your toes or rest. You can finish here, too.', ''],
    foxReady: ['Fox · Break complete', 'Ready to come back?', 'You can finish with a game off screen or choose up to 15 more minutes with Fox.', '15 more minutes'],
    owlBreak: ['Owl · A moment to rest', 'Time for a stretch?', 'Look away for a little while. Join a friend if you like, or return when you’re ready.', 'Keep playing']
  };
  function showStop(step) {
    const [place, title, prompt, action] = stops[step];
    const choosing = step === 'chooseBreak' || step === 'owlBreak';
    const friend = breakFriend();
    const activity = breakGames[friend.name][step];
    if (visit) {
      if (!visit.stop) {
        visit.stoppedAt = visit.elapsed;
        for (const a of field.getAnimations({subtree:true})) a.pause();
      }
      visit.stop = step;
    }
    resetBreakArt();
    panel.dataset.step = step;
    panel.dataset.friend = friend.name;
    panel.dataset.voice = activity ? friend.name.toLowerCase()+'-'+step : step;
    const ageLabel = friend.name+' · '+label(friend);
    $('pauseLabel').textContent = activity ? ageLabel : step === 'chooseBreak'
      ? (visit?.breakReason ? friend.name+' · '+visit.breakReason : ageLabel + (visit ? '' : ' · Preview')) : place;
    $('pauseName').textContent = title;
    $('pauseIdea').textContent = activity ? activity[2] : prompt;
    $('breakFriends').hidden = !choosing;
    $('beaverBank').hidden = step !== 'beaver';
    $('cranePool').hidden = step !== 'crane';
    $('stretchGrove').hidden = step !== 'squirrel';
    $('lineChoices').hidden = !activity;
    $('waterSigns').classList.remove('still');
    if (activity) breakButtons.forEach((b,i)=>{
      const symbol = step === 'beaver' ? ['ring','rings'] : step === 'crane'
        ? (friend.name === 'Owl' ? ['fade','clear'] : friend.name === 'Fox' ? ['zigzag','wave'] : ['curl','zigzag'])
        : ({Duckling:['wiggle','rest'],Fawn:['up','right'],Fox:['near','far'],Owl:['up','down']})[friend.name];
      if (step === 'beaver' && friend.name === 'Fox') symbol[0]='hand';
      if (step === 'beaver' && friend.name === 'Owl') { symbol[0]='water'; symbol[1]='ring'; }
      b.innerHTML = breakSymbol(symbol[i])+activity[i];
    });
    $('otherBreak').hidden = !activity || !visit;
    $('stopVisit').hidden = !visit;
    $('continueVisit').hidden = !action;
    $('continueVisit').querySelector('span').textContent = visit ? action : choosing ? 'Back to guide' : 'Other friends';
    $('countdown').hidden = step !== 'foxBreak';
    audioControls('visitGuide');
    if (!panel.open) panel.showModal();
    $('pauseName').focus({preventScroll:true});
    panel.scrollTop = 0;
    speak();
  }
  function breakSymbol(name) {
    const paths = {
      ring:'M3 12a9 5 0 1 0 18 0 9 5 0 1 0-18 0Z',
      rings:'M2 12a10 7 0 1 0 20 0 10 7 0 1 0-20 0Zm5 0a5 3 0 1 0 10 0 5 3 0 1 0-10 0Z',
      fade:signs.wind, clear:'M6 6l12 12M6 18 18 6',
      curl:'M2 17C2 1 22 1 22 12S7 22 7 14q0-6 7-4 4 2 0 5',
      zigzag:'M2 17 7 7l5 10 5-10 5 10',
      wave:'M1 13q5-12 11 0t11 0',water:'M2 11h20M6 16h12',
      hand:signs.wave,wiggle:signs.wave,rest:signs.moon,up:'M12 21V3m-7 7 7-7 7 7',
      right:'M3 12h18m-7-7 7 7-7 7',down:'M12 3v18m-7-7 7 7 7-7',
      near:'M2 12h12m-5-5 5 5-5 5M20 5v14',far:'M2 12h20m-7-7 7 7-7 7'
    };
    return '<svg aria-hidden="true" class="icon" viewBox="0 0 24 24"><path d="'+paths[name]+'"/></svg>';
  }
  function backToVisit() {
    if (!$('interlude').open || document.hidden) return;
    if (!visit) {
      if ($('interlude').dataset.step !== 'chooseBreak') return showStop('chooseBreak');
      stopVoice();
      $('interlude').close();
      audioControls($('gate').hidden ? 'gameGuide' : 'gateGuide');
      $('guide').showModal();
      $('tryBreaks').focus();
      return;
    }
    const step = visit.stop;
    if (step === 'foxBreak') return;
    tick();
    if (!visit || visit.stop !== step) return;
    if (step === 'foxReady') {
      visit.extended = true;
      visit.lastTick = performance.now();
      visit.minutesLeft = null;
    }
    // Keep the visit limit running while holding the child's exact place.
    const away = visit.elapsed - visit.stoppedAt;
    if (visit.waitUntil) visit.waitUntil += away;
    if (visit.beat) visit.beat.until += away;
    for (const a of field.getAnimations({subtree:true})) if (a.playState === 'paused') a.play();
    visit.stop = null;
    visit.breakReason = '';
    $('interlude').close();
    audioControls('gameGuide');
    if (tick()) speak();
  }
  for (const name of ['Beaver','Crane','Squirrel']) {
    $('join'+name).onclick = () => {
      if (visit) {
        tick();
        if (!['chooseBreak','owlBreak'].includes(visit?.stop)) return;
      }
      showStop(name.toLowerCase());
    };
  }
  $('continueVisit').onclick = backToVisit;
  $('stopVisit').onclick = () => { tick(); finish(); };
  $('interlude').oncancel = e => {
    e.preventDefault();
    // The second half of Fox's visit always requires a deliberate choice.
    if (visit?.stop !== 'foxReady') backToVisit();
  };
  $('tryBreaks').onclick = () => { $('guide').close(); showStop('chooseBreak'); };

  // Crane's marks only live on the visible pond. Even a single tap makes a ripple.
  const pond = $('pond'), water = pond.querySelector('svg');
  $('cranePool').prepend($('joinCrane').querySelector('img').cloneNode());
  $('stretchGrove').append($('joinSquirrel').querySelector('img').cloneNode());
  const lines = {
    curl: 'M45 195 C75 35 285 38 260 160 C250 224 124 189 157 132 C178 95 225 116 207 145',
    wave: 'M25 148 Q76 33 132 135 T252 128 Q282 68 308 104',
    zigzag: 'M44 177 L113 76 L169 176 L240 74 L289 169'
  };
  let stroke = null;
  function clearPond() {
    stroke = null;
    for (const path of water.children) clearTimeout(path.removeTimer);
    water.replaceChildren();
  }
  function ink(d) {
    const path = document.createElementNS(water.namespaceURI, 'path');
    path.setAttribute('d', d);
    water.append(path);
    return path;
  }
  function fade(path) {
    const name = panel.dataset.friend;
    const slow = name === 'Owl';
    const echo = name === 'Fawn' && !path.classList.contains('echo');
    const hold = slow ? 4500 : 1400, duration = slow ? 5500 : 2700;
    clearTimeout(path.removeTimer);
    for (const a of path.getAnimations()) a.cancel();
    if (!reduced.matches) path.animate([{opacity:1},{opacity:0}],{delay:hold,duration,fill:'forwards'});
    path.removeTimer = setTimeout(()=>path.remove(),hold+duration);
    if (echo) {
      const twin = ink(path.getAttribute('d'));
      twin.classList.add('echo');
      twin.setAttribute('transform','translate(20,24) scale(.87)');
      fade(twin);
    }
  }
  function ripple(x,y) {
    fade(ink('M'+(x-26)+' '+y+'a26 12 0 1 0 52 0a26 12 0 1 0 -52 0'));
  }
  function onPond(event) {
    const box = pond.getBoundingClientRect();
    return [Math.round(460*(event.clientX-box.left)/box.width), Math.round(260*(event.clientY-box.top)/box.height)];
  }
  pond.onpointerdown = event => {
    if (!event.isPrimary || event.button !== 0) return;
    pond.setPointerCapture(event.pointerId);
    const [x,y] = onPond(event);
    stroke = {x,y,path:ink('M'+x+' '+y),pointer:event.pointerId,moved:false};
  };
  pond.onpointermove = event => {
    if (event.pointerId !== stroke?.pointer) return;
    const [x,y] = onPond(event);
    if (Math.hypot(x-stroke.x,y-stroke.y) < 3) return;
    stroke.moved = true;
    stroke.x=x;
    stroke.y=y;
    const path = stroke.path;
    path.setAttribute('d',path.getAttribute('d')+'L'+x+' '+y);
  };
  pond.onlostpointercapture = event => {
    if (event.pointerId !== stroke?.pointer) return;
    if (!stroke.moved) {
      stroke.path.remove();
      ripple(stroke.x,stroke.y);
    } else fade(stroke.path);
    stroke = null;
  };
  pond.onclick = e => { if (!e.detail) ripple(166,164); };
  $('interlude').addEventListener('close', () => { if (!panel.open) resetBreakArt(); });
  function pause() {
    if ($('interlude').open) return;
    if (!tick()) return;
    visit.paused = true;
    previousFocus = document.activeElement;
    document.body.classList.add('paused');
    for (const anim of field.getAnimations({subtree:true})) anim.pause();
    audioControls('pauseGuide');
    $('pauseText').textContent = `${visit.friend.name} will wait here. The timer is resting too.`;
    $('break').showModal();
    speak();
  }
  function resume() {
    if (!visit?.paused || document.hidden) return;
    visit.paused = false;
    visit.lastTick = performance.now();
    $('break').close();
    document.body.classList.remove('paused');
    for (const anim of field.getAnimations({subtree:true})) if (anim.playState === 'paused') anim.play();
    audioControls('gameGuide');
    if (visit.waitUntil && visit.route[visit.room].id === 'quiet') stopVoice();
    else speak();
    previousFocus?.focus({preventScroll:true});
  }
  function finish(expired = false) {
    if (!visit) return;
    const f = visit.friend;
    const activity = visit.route[0].cards?.[f.name] || f;
    clearInterval(interval);
    if (visit.practice) clearDew();
    visit = null;
    $('interlude').close();
    $('break').close();
    document.body.classList.remove('paused');
    field.replaceChildren();
    $('why').textContent = expired ? `${f.minutes} minutes · Time for a break` : `Little Lanterns · ${activity.name}`;
    $('ending').textContent = activity.title;
    $('idea').textContent = activity.idea;
    show('away');
    speak();
  }
  $('pause').onclick = pause;
  $('finish').onclick = $('leave').onclick = () => finish();
  $('break').oncancel = e => { e.preventDefault(); resume(); };
  $('resume').onclick = resume;
  $('sleep').onclick = () => {
    setSound(false);
    show('rest');
    const left = foxRestUntil - performance.now();
    if (left > 0) {
      $('wake').disabled = true;
      setTimeout(() => { $('wake').disabled = false; }, Math.ceil(left));
    }
  };
  $('wake').onclick = () => show('door');
  const openGrownGuide = () => { stopVoice(); $('guide').showModal(); };
  $('grown').onclick = $('rest-grown').onclick = openGrownGuide;
  if (new URLSearchParams(location.search).get('from') === 'fairy-house') {
    $('grown-return').href = 'fairy-house.html';
    $('grown-return').textContent = 'Return to the Fairy House with a grown-up';
  }
  $('close').onclick = () => $('guide').close();
  $('breakPaper').querySelectorAll('article').forEach((card,index)=>{
    card.prepend($('breakFriends').querySelectorAll('img')[index].cloneNode());
  });
  function printPage(kind) {
    document.body.classList.toggle('printBloom', kind === 'flower');
    document.body.classList.toggle('printBreaks', kind === 'breaks');
    $('guide').close();
    window.print();
  }
  $('print').onclick = () => printPage('friends');
  $('printFlower').onclick = () => printPage('flower');
  // Short, screen-free versions of the same choices for each age group.
  const paperBreaks = {
    Duckling: [
      ['Rest your paws like Beaver. Would you like a tiny ripple or a big one?', 'Make a circle with a finger. Feel a breath, or just watch the circle.'],
      ['Trace a curl or a zigzag in the air. Can a grown-up copy your line?', 'Try a teeny line or a giant one. You get to lead.'],
      ['Wiggle your fingers like little paws. Now let them rest.', 'You decide when to wiggle again. You can pretend, too.']
    ],
    Fawn: [
      ['Draw one ring or two in the air. Notice a breath as you imagine the rings fading.', 'Can a partner copy your rings? Trade places, or try a new pattern on your own.'],
      ['Draw a line in the air or on your palm. Trace it a second time, like an echo.', 'Change one part. Can a partner follow your new line?'],
      ['Picture a star above you and one to the side. Pick two moves. Repeats count.', 'Follow your pattern with a paw or your eyes. Can someone copy your moves?']
    ],
    Fox: [
      ['Imagine a busy day. Notice a breath with your hands resting, or picture a ripple crossing a pond.', 'Try both if you like. Which would you use again?'],
      ['Imagine a feeling as a line. Trace sharp corners or soft curves in the air.', 'Change one part. What do you notice? You can keep the feeling private.'],
      ['Choose a spot nearby or farther away. Follow it with your eyes or reach a comfortable distance.', 'Let your hands rest. Would you change the distance next time?']
    ],
    Owl: [
      ['Picture still water or a spreading ripple. Notice your breath as it is.', 'If your thoughts wander, gently return to the water. Finish when you like.'],
      ['Give a thought a line, without words. Draw on your palm or in the air.', 'Imagine it fading slowly or let it go all at once. No explanation needed.'],
      ['Notice where you feel supported. Choose a small reach or let your shoulders settle.', 'You can imagine either move. What do you notice now?']
    ]
  };
  $('printBreaks').onclick = () => {
    const f = breakFriend();
    $('breakPaper').querySelector('h1').textContent = f.name+' · Three ways to take a break';
    $('breakPaper').querySelector('p').textContent = label(f)+' · Pick a friend. Point, imagine, try or pass. A partner can follow your lead.';
    $('breakPaper').querySelectorAll('article').forEach((card,i)=>{
      card.querySelectorAll('p').forEach((line,n)=>line.textContent = paperBreaks[f.name][i][n]);
    });
    printPage('breaks');
  };
  window.addEventListener('afterprint', () => document.body.classList.remove('printBloom','printBreaks'));
  function leavePage() {
    if (visit && !visit.paused) pause();
    if (visit?.stop) visit.inBackground = true;
    stopVoice();
    if (audio) audio.suspend().catch(()=>{});
  }
  function returnPage() {
    if (!document.hidden && visit?.inBackground) {
      visit.inBackground = false;
      visit.lastTick = performance.now();
      tick();
    }
  }
  document.addEventListener('visibilitychange', () => { if (document.hidden) leavePage(); else returnPage(); });
  window.addEventListener('pagehide', leavePage);
  window.addEventListener('pageshow', returnPage);
  document.addEventListener('pointerdown', () => {
    if (audio?.state === 'suspended') audio.resume().catch(()=>{});
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && visit && !visit.paused && !panel.open) { e.preventDefault(); pause(); }
  });

  function enterRoom() {
    const room = visit.route[visit.room];
    Object.assign(visit, {count:0, waitUntil:0, done:false, thread:[]});
    document.body.dataset.place = room.id;
    if (room.cards) {
      field.replaceChildren();
      prepareDew(room);
      $('game').focus({preventScroll:true});
      speak();
      return;
    }
    $('place').textContent = room.place + ' · ' + (room.label || visit.friend.name);
    $('game').textContent = room.title;
    $('cue').textContent = room.cue || room.prompts[0];
    $('next').hidden = true;
    field.replaceChildren();
    if (room.id === 'moon') {
      field.innerHTML = '<div id="sky"><svg class="lines" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><polyline vector-effect="non-scaling-stroke"/></svg></div>';
      addStar();
    } else if (room.id === 'quiet') {
      const moon = target(field, 'moon', [50,46], 'Begin a quiet half minute', 'Begin');
      moon.onclick = () => {
        if (!tick() || visit.waitUntil || visit.done) return;
        stopVoice();
        visit.waitUntil = visit.elapsed + 30000;
        moon.disabled = true;
        moon.classList.add('waiting');
        moon.textContent = '';
        $('cue').textContent = 'Let your attention rest here. The moon will let you know when the quiet time is over.';
        $('next').hidden = false;
        $('next').innerHTML = 'End quiet time' + icon('right');
        $('next').focus({preventScroll:true});
        chime(1);
      };
    } else {
      const grove = room.id === 'grove';
      if (grove) field.innerHTML = '<div class="lamp" aria-hidden="true"></div>';
      room.points.forEach((point, i) => {
        const item = target(field, grove ? 'bug' : 'flower', point,
          (grove ? 'Send firefly ' : 'Open lily ') + (i+1) + (grove ? ' home' : ''), icon(grove ? 'firefly' : 'lily', 'sprite'));
        item.onclick = () => choose(item);
      });
    }
    $('game').focus({preventScroll:true});
    speak();
  }
  function target(parent, cls, [x,y], label, content) {
    const btn = document.createElement('button');
    btn.className = cls;
    btn.setAttribute('aria-describedby', 'cue');
    btn.setAttribute('aria-label', label);
    btn.style.left = x + '%';
    btn.style.top = y + '%';
    btn.innerHTML = content;
    parent.append(btn);
    return btn;
  }
  function addStar() {
    const point = visit.route[visit.room].points[visit.count];
    const star = target($('sky'), 'point', point, 'Join star ' + (visit.count+1), icon('star', 'sprite'));
    star.onclick = () => choose(star);
  }
  function choose(btn) {
    if (btn.disabled || visit?.waitUntil || !tick() || visit.done) return;
    const room = visit.route[visit.room];
    stopVoice();
    visit.count++;
    chime(visit.count - 1);
    btn.disabled = true;
    visit.waitUntil = visit.elapsed + (room.id === 'pool' ? 2200 : 1600);
    if (room.id === 'grove') {
      const from = btn.getBoundingClientRect(), lamp = field.querySelector('.lamp'), dest = lamp.getBoundingClientRect();
      lamp.style.opacity = visit.count / room.points.length;
      if (!reduced.matches) {
        const x = dest.x + dest.width/2 - from.x - from.width/2;
        const y = dest.y + dest.height/2 - from.y - from.height/2;
        btn.animate([
          {transform:'none'}, {transform:`translate(${x*.48}px,${y*.45-38}px) scale(.86)`},
          {transform:`translate(${x}px,${y}px) scale(.2)`, opacity:0}
        ], {duration:1550, fill:'forwards', easing:'ease-in-out'});
      } else btn.hidden = true;
    } else if (room.id === 'pool') {
      btn.classList.add('open');
    } else {
      btn.classList.add('lit');
      visit.thread.push(room.points[visit.count - 1]);
      if (visit.count === room.points.length) visit.thread.push(room.points[0]);
      $('sky').querySelector('polyline').setAttribute('points', visit.thread.join(' '));
    }
    field.querySelectorAll('button:enabled').forEach(b => b.setAttribute('aria-disabled','true'));
  }
  function settle() {
    if (visit.practice) {
      describeDew();
      speak();
      return;
    }
    const room = visit.route[visit.room];
    if (!room.points || visit.count === room.points.length) {
      visit.done = true;
      if (room.id === 'quiet') {
        field.replaceChildren();
        chime(4);
      }
      $('game').textContent = room.done;
      $('cue').textContent = room.closing;
      const next = visit.room + 1;
      $('next').textContent = next >= visit.route.length ? 'Off-screen game'
        : visit.route[next].id === 'quiet' ? 'Quiet time' : visit.route[next].place;
      $('next').insertAdjacentHTML('beforeend', icon('right'));
      $('next').hidden = false;
      $('next').focus({preventScroll:true});
      speak();
      return;
    }
    if (room.id === 'moon') addStar();
    $('cue').textContent = room.prompts[visit.count];
    speak();
    field.querySelectorAll('button').forEach(b => b.removeAttribute('aria-disabled'));
    field.querySelector('button:enabled')?.focus({preventScroll:true});
  }
  $('next').onclick = () => {
    if (!tick()) return;
    if (visit.practice && !visit.done && $('dewTime').hidden) return;
    if (!visit.done) {
      visit.waitUntil = 0;
      settle();
    } else if (++visit.room < visit.route.length) enterRoom();
    else finish();
  };

  for (const id of ['knock','guided','quiet','grown','sound']) $(id).disabled = false;
})();
