// The ship's wheel: a stand with a compass under glass, and a wheel to turn. Whoever steers stands on its +z side.
import { dark, mix, TAU, THREE } from '../den/build.js';
import { around, GOLD } from '../den/parts.js';

export function wheel(b) {
  b.lathe('wood', [[0.46, 0], [0.5, 0.05], [0.42, 0.12], [0.2, 0.22], [0.15, 0.5], [0.2, 0.86], [0.26, 0.98], [0.1, 1.02]], b.a, null, null, 1, 24, 3);
  for (const y of [0.16, 0.94]) b.ring('metal', y < 0.5 ? 0.32 : 0.25, 0.018, GOLD, [0, y, 0], [Math.PI / 2, 0, 0]);
  // the compass, and the light under it
  b.lathe('metal', [[0, 1.0], [0.2, 1.02], [0.24, 1.1], [0.23, 1.16], [0, 1.16]], GOLD, [0, 0, -0.06], null, 1, 24, 1);
  b.add('glow', new THREE.CircleGeometry(0.19, 26).rotateX(-Math.PI / 2), '#fff0c8', [0, 1.165, -0.06], null, 1, { foot: false, vary: 0 });
  b.star('metal', 0.17, dark(b.a, 0.4), [0, 1.175, -0.06], [-Math.PI / 2, 0, 0], 0.006, 4); b.star('metal', 0.09, '#a02c4d', [0, 1.18, -0.06], [-Math.PI / 2, 0, Math.PI / 4], 0.006, 4);
  b.ball('glass', 0.2, '#dff0f2', [0, 1.165, -0.06], [1, 0.6, 1], 12); b.light([0, 1.3, -0.06], '#ffe2a0', 1.2, 3.4, 0.5);
  // the wheel
  b.rod('metal', 0.05, 0.3, GOLD, [0, 1.06, 0.02], [Math.PI / 2, 0, 0]);
  b.move('sway', [0, 1.06, 0.34], { amp: 0, speed: 0.4 }, (still) => still.move('spin', [0, 0, 0], { axis: 'z', speed: 0.12 }, (m) => {
    m.ring('wood', 0.42, 0.04, b.a, [0, 0, 0]); m.ring('metal', 0.42, 0.016, GOLD, [0, 0, 0.04]); m.ring('metal', 0.13, 0.03, GOLD, [0, 0, 0]); m.star('metal', 0.14, b.b, [0, 0, 0.05], null, 0.02, 8);
    around(8, (x, y) => { m.tube('wood', [[x * 0.12, y * 0.12, 0], [x * 0.42, y * 0.42, 0], [x * 0.49, y * 0.49, 0], [x * 0.61, y * 0.61, 0]], [0.018, 0.026, 0.02, 0.034], mix(b.a, '#fff0d0', 0.12), { seg: 10, round: 8 }); m.ball('metal', 0.036, GOLD, [x * 0.62, y * 0.62, 0], 1, 8); });
  }));
}
