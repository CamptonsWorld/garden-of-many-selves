// Dye only the green cloth in the original paint, below the neckline.
// Neutral silver hair, warm skin, lantern and gold embroidery retain their own colors.
const colours = {
  self: [.34,1.28,.69], grove: [1,1.15,.40], water: [.30,1.68,1.88],
  oracle: [1.28,.51,1.38], intuition: [.33,.63,1.64], sun: [2.15,1.25,.36],
  moon: [1.42,1.08,2.00], pool: [.79,1.32,1.83], library: [1.51,.46,.60],
  labyrinth: [1.98,.84,.34], crypt: [.64,.34,.91], atlas: [.18,1.05,1.53]
};
export function robeTint(){
  const filename=location.pathname.split('/').pop().split('.')[0];
  const scene=filename==='map'?document.body.dataset.placeId:
    filename==='wardrobe'?location.hash.slice(1):
    filename==='observatory'?'intuition':filename==='services'?'water':
    filename==='intentions'?'self':filename==='character'?'atlas':
    filename==='explore'?({reading:'oracle',daily:'self',meditation:'grove'}[location.hash.slice(1)]||location.hash.slice(1)):filename;
  return new Float32Array(Object.hasOwn(colours,scene)?colours[scene]:[0,0,0]);
}
export const fabric = /* glsl */ `
  if (uCloth.g > 0.0 && vClothPos.y < 1.52) {
    float green = smoothstep(.003,.027,base.g - base.b) * smoothstep(-.035,.0,base.g - base.r);
    float matte = 1.0 - smoothstep(.28, .58, max(base.r,max(base.g,base.b)));
    float mask = matte * green * (1.0 - smoothstep(1.40,1.52,vClothPos.y));
    float value = dot(base,vec3(.23,.67,.10));
    vec3 dye = uCloth * value * 1.48;
    float hem = abs(vClothPos.y - .202 - .012*sin(vClothPos.x * 27.0));
    float thread = 1.0 - smoothstep(.001,.005,min(hem,abs(hem-.013)));
    dye = mix(dye,vec3(.85,.52,.16) * (.25 + value),thread);
    base = mix(base,dye,mask * .93);
  }
`;
