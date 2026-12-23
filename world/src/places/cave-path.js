// Metres in the horizontal plane. The path, camera and stonework share the same measurements.
export const hearts = [
  { name: 'Lantern', id: 'gentleness', x: -2.03, z: 2.14, base: .43, size: .94, angle: .44,
    seat: [-1.19, 3.71], side: 1, words: 'Gentleness toward yourself' },
  { name: 'Stillwater', id: 'room', x: .26, z: -3.38, base: .5, size: 1.28, angle: -.02,
    seat: [.22, -1.45], side: -1, words: 'Giving a feeling some room' },
  { name: 'Cascade', id: 'receive', x: 2.05, z: 2.18, base: .46, size: 1, angle: -.46,
    seat: [1.13, 3.74], side: -1, words: 'Receiving care' },
];
export const waterRadius = (x,z) => Math.hypot(x / 3, (z + .39) / 2.72);
// A short causeway from the left bank ends on a low island before Stillwater.
export const steps = [[-3.01,-1.62],[-2.44,-1.96],[-1.82,-2.04],[-1.19,-1.9],[-.57,-1.63],[.1,-1.48],[.7,-1.42]];
export function dry(x, z) {
  if (Math.hypot(x / 4.32, (z - .12) / 5.38) > 1 &&
      !(z >= 4 && z <= 7.78 && Math.abs(x) < 1.78 - .21 * (z - 4))) return false;
  if (hearts.some(h => Math.hypot(h.x - x, h.z - z) < h.size * .61 + .2)) return false;
  if (Math.hypot(x + 2.92, z - 1.78) < .51) return false;
  if (x > 2.17 && z > -2.42 && z < .02) return false; // the waterfall
  return waterRadius(x, z) >= 1.065 || steps.some(([u,v]) => Math.hypot(x-u,z-v) < .45);
}
const distance = (a,b) => Math.hypot(a[0]-b[0],a[1]-b[1]);
function visible(a,b) {
  const n = Math.ceil(distance(a,b)/.045);
  for (let i=1; i<n; ++i) {
    const k = i/n;
    if (!dry(a[0]+(b[0]-a[0])*k,a[1]+(b[1]-a[1])*k)) return false;
  }
  return true;
}
// Walks use the same boundaries as free movement. Visibility edges avoid cutting across open water.
const waypoints = [...steps, ...hearts.map(h=>h.seat), [0,4.53],[0,2.96],[-.97,2.84],[.97,2.84],
  [-2.3,3.4],[-2.83,3.2],[-3.56,2.62],[-3.6,1.5],[-3.54,.34],[-3.51,-1.17],
  [-2.89,-2.25],[-2.22,-3.08],[-1.59,-3.8],[-.98,-4.22],[.26,-4.61],[1.51,-4.15],
  [2.23,-3.53],[2.86,-2.61],[2.86,3.15],[3.48,2.26],[3.64,1.41],[3.51,.33]].filter(p => dry(...p));
const graph = waypoints.map(a => waypoints.map(b => visible(a,b) ? distance(a,b) : Infinity));
export function path(start,goal) {
  if (!dry(...goal)) return null;
  if (visible(start,goal)) return [goal];
  const nodes = [...waypoints,start,goal], n = nodes.length, d = Array(n).fill(Infinity);
  const done = new Set(), prev = [];
  d[n-2]=0;
  while (done.size<n) {
    let at=-1, cost=Infinity;
    for (let i=0;i<n;i++) if (!done.has(i) && d[i]<cost) {at=i; cost=d[i];}
    if (at===-1) break;
    if (at===n-1) {
      const route=[];
      for (let j=at; j!==n-2; j=prev[j]) route.unshift(nodes[j]);
      return route;
    }
    done.add(at);
    for (let j=0;j<n;j++) {
      if (done.has(j)) continue;
      const edge = graph[at]?.[j] ?? (visible(nodes[at],nodes[j]) ? distance(nodes[at],nodes[j]) : Infinity);
      if (cost+edge<d[j]) { d[j]=cost+edge; prev[j]=at; }
    }
  }
  return null;
}
