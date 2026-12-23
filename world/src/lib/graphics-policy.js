// Keep the display resolution independent of the HTML overlay and input coordinates.
export const modes = {
  auto: ['Let the Garden Decide', 'Adjusts as you walk, with room to recover when the view gets simpler.'],
  gentle: ['Gentle Breeze', 'Still clouds and lighter foliage for phones or older devices.'],
  natural: ['Natural Balance', 'Soft light, a painted sky and moderate detail.'],
  bloom: ['Full Bloom', 'Richer planting and a sharper view.'],
  enchanted: ['Enchanted', 'The richest sky, foliage and light for powerful devices.']
};
export const profiles = {
  gentle:    {dpr:1,    pixels:1000000, density:0.45, cards:0.6, clouds:512,  steps:120, backdrop:4096,  samples:0, glow:2, paint:0, seeds:0,   warm:4},
  natural:   {dpr:1.15, pixels:1800000, density:0.68, cards:0.8, clouds:768,  steps:155, backdrop:4096,  samples:0, glow:3, paint:1, seeds:140, warm:8},
  bloom:     {dpr:1.4,  pixels:2800000, density:0.86, cards:0.9, clouds:1024, steps:195, backdrop:8192,  samples:2, glow:4, paint:2, seeds:220, warm:12},
  enchanted: {dpr:1.6,  pixels:4300000, density:1,    cards:1,   clouds:2048, steps:240, backdrop:12288, samples:4, glow:5, paint:2, seeds:320, warm:15}
};
export function choice(query, saved) {
  const alias = new Map([['low','gentle'], ['medium','natural'], ['high','enchanted']]);
  const requested = query.get('quality');
  return alias.get(requested) || (Object.hasOwn(modes,requested) ? requested :
    (Object.hasOwn(modes,saved) ? saved : 'auto'));
}
export function policy(mode, compact, forcedDpr=0) {
  const adaptive = mode === 'auto' && !(forcedDpr > 0);
  const base = mode === 'auto' ? compact ? 'gentle' : 'natural' : mode;
  const profile = profiles[base];
  let scale = 1, elapsed = 0, frames = 0, slow = 0, good = 0, cooldown = 0;
  const ceiling = compact ? 1 : 1.16;
  const floor = 0.50;
  function reset() { elapsed = frames = slow = good = cooldown = 0; }
  return {
    base, profile, adaptive, reset,
    get scale(){return scale},
    get lean(){return base==='gentle'||scale<0.84},
    ratio(dpr,w,h){
      if(forcedDpr > 0) return Math.min(dpr,forcedDpr,2);
      return Math.min(dpr,profile.dpr*scale,Math.sqrt(profile.pixels/Math.max(1,w*h))*scale,
        dpr*Math.min(1,scale));
    },
    sample(ms) {
      if(!adaptive || !Number.isFinite(ms) || ms<=0) return false;
      if(cooldown>0){cooldown-=ms;return false;}
      elapsed+=Math.min(ms,250); frames++;
      if(elapsed<1200 || frames<5)return false;
      const mean = elapsed/frames;
      elapsed = frames = 0;
      slow = mean > (compact?35:24) ? slow+1 : 0;
      good = mean < (compact?24:18) ? good+1 : 0;
      let next = scale;
      if(slow>=2 || mean>50) next = Math.max(floor,scale-0.14);
      else if(good>=4) next = Math.min(ceiling,scale+0.12);
      if(Math.abs(next-scale)<0.001) return false;
      scale=Number(next.toFixed(2)); reset(); cooldown = 2600;
      return true;
    }
  };
}
