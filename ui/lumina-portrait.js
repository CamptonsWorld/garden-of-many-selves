// Lumina's painted portrait, alive: for her welcome on the home page. The painting (ui/lumina-portrait.webp) is
// drawn through a small shader that moves parts of it a few pixels at a time: her head sways a little and turns
// toward your pointer, her hair drifts in a slow wind, her shawl rises as she breathes, she blinks now and then,
// the light at her throat pulses, and her lips part with her voice (how far, frame by frame, comes from
// ui/voice/mouth.json, which tools/lumina-voice/voice_site.py writes from each clip's loudness).
//
//   const p = await livePortrait(canvas, img, { mouth: () => 0.4 });   // mouth(): 0 closed .. 1 open
//   p.dispose();
//
// Where things are in the painting (0..1 across and down), measured on the 1254 px original:
const FACE = {
  eyes: [[0.4386, 0.3006], [0.5758, 0.2967]], // centres of her eyes
  seam: [0.5144, 0.4346, 0.056], // where her lips meet: centre x, y, half its width
  oval: [0.512, 0.40, 0.135, 0.215], // her face, for keeping the wind out of it
  neck: [0.51, 0.66], // her head turns about this point
  light: [0.51, 0.785], // the light at her throat
};

const VERT = `
attribute vec2 p;
varying vec2 vUv;
void main() { vUv = vec2(p.x * 0.5 + 0.5, 0.5 - p.y * 0.5); gl_Position = vec4(p, 0.0, 1.0); }`;

const FRAG = `
precision highp float;
uniform sampler2D uTex;
uniform float uTime, uOpen, uBlink, uBreath;
uniform vec2 uLook;
uniform vec2 uEyeL, uEyeR, uNeck, uLight;
uniform vec3 uSeam;
uniform vec4 uOval;
varying vec2 vUv;

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}

void main() {
  vec2 uv = vUv;
  vec2 off = vec2(0.0);

  // her head, turning a little about her neck (and toward the pointer); the further from her head, the less
  float head = (1.0 - smoothstep(uNeck.y - 0.16, uNeck.y, uv.y));
  head *= 1.0 - smoothstep(0.75, 1.2, length((uv - vec2(uNeck.x, 0.36)) / vec2(0.36, 0.40)));
  float ang = (0.010 * sin(uTime * 0.43) + 0.006 * sin(uTime * 0.71 + 1.3) - uLook.x * 0.014) * head;
  vec2 d = uv - uNeck;
  off += vec2(cos(ang) * d.x - sin(ang) * d.y, sin(ang) * d.x + cos(ang) * d.y) + uNeck - uv;
  off.y += head * (0.0025 * sin(uTime * 0.37) - uLook.y * 0.004);

  // her shawl rising as she breathes
  off.y += smoothstep(0.58, 0.95, uv.y) * uBreath * 0.005;

  // her hair in a slow wind: outside her face, more toward the tips
  float face = length((uv - uOval.xy) / uOval.zw);
  float hair = smoothstep(0.95, 1.4, face) * (1.0 - smoothstep(0.6, 0.92, uv.y));
  float far = clamp(length((uv - vec2(0.51, 0.38)) / 0.45), 0.0, 1.0);
  vec2 q = uv * vec2(4.0, 3.0);
  vec2 wind = vec2(noise(q + vec2(uTime * 0.25, 0.0)), noise(q + vec2(7.3, uTime * 0.2))) - 0.5;
  off += hair * far * wind * 0.014;

  // her lips parting: below the seam everything slides down a little, most at the middle of her mouth and not
  // at all at its corners or her chin, and the gap that opens is the dark of her mouth
  float across = 1.0 - smoothstep(0.55, 1.0, abs(uv.x - uSeam.x) / uSeam.z);
  float below = smoothstep(uSeam.y - 0.002, uSeam.y + 0.002, uv.y) * (1.0 - smoothstep(uSeam.y, uSeam.y + 0.1, uv.y));
  float gap = uOpen * 0.0085 * across;
  off.y -= gap * below;

  // blinking: her upper lids come down over her eyes, in the colour of the skin around each eye, with her lashes
  // in a soft curve where the lids meet
  for (int i = 0; i < 2; i++) {
    vec2 c = i == 0 ? uEyeL : uEyeR;
    float w = 1.0 - smoothstep(0.5, 1.0, length((uv - c) / vec2(0.044, 0.021)));
    off.y -= uBlink * w * 0.01;
  }

  vec4 col = texture2D(uTex, uv + off);
  if (uBlink > 0.0) {
    for (int i = 0; i < 2; i++) {
      vec2 c = i == 0 ? uEyeL : uEyeR;
      vec2 e = (uv - c) / vec2(0.044, 0.021);
      float w = 1.0 - smoothstep(0.5, 1.0, length(e));
      if (w <= 0.0) continue;
      vec3 skin = (texture2D(uTex, c + vec2(-0.03, -0.021)).rgb + texture2D(uTex, c + vec2(0.0, -0.024)).rgb +
                   texture2D(uTex, c + vec2(0.03, -0.021)).rgb + texture2D(uTex, c + vec2(-0.05, 0.002)).rgb +
                   texture2D(uTex, c + vec2(0.05, 0.002)).rgb) / 5.0;
      // the lid is lit from above and shaded toward the lash line
      vec3 lid = skin * (1.02 - 0.12 * smoothstep(-0.8, 0.4, e.y));
      col.rgb = mix(col.rgb, lid, w * smoothstep(0.15, 0.9, uBlink) * 0.95);
      float curve = c.y + 0.005 - 0.006 * e.x * e.x;
      float lash = (1.0 - smoothstep(0.0012, 0.0032, abs(uv.y - curve))) * (1.0 - smoothstep(0.55, 0.95, abs(e.x)));
      col.rgb = mix(col.rgb, vec3(0.22, 0.15, 0.18), lash * smoothstep(0.6, 1.0, uBlink) * 0.7);
    }
  }

  // the inside of her mouth, in the gap
  float inMouth = smoothstep(uSeam.y, uSeam.y + 0.0015, uv.y) * (1.0 - smoothstep(uSeam.y + gap * 0.55, uSeam.y + gap, uv.y));
  col.rgb = mix(col.rgb, vec3(0.26, 0.1, 0.12), 0.62 * inMouth * step(0.0005, gap));

  // the light at her throat, breathing
  float g = exp(-dot((uv - uLight) / vec2(0.07, 0.06), (uv - uLight) / vec2(0.07, 0.06)));
  col.rgb += vec3(1.0, 0.78, 0.42) * g * (0.16 + 0.12 * sin(uTime * 2.2));
  // a shimmer running along her bright hair
  float lum = dot(col.rgb, vec3(0.299, 0.587, 0.114));
  col.rgb += hair * smoothstep(0.6, 0.95, lum) * 0.07 * (0.5 + 0.5 * sin(uTime * 1.3 + uv.x * 20.0 - uv.y * 12.0));
  gl_FragColor = vec4(col.rgb, 1.0);
}`;

export async function livePortrait(canvas, img, { mouth = () => 0 } = {}) {
  if (!img.complete || !img.naturalWidth) await img.decode();
  const gl = canvas.getContext('webgl', { alpha: false, antialias: false, powerPreference: 'low-power' });
  if (!gl) throw new Error('no WebGL');
  const sh = (type, src) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  };
  const prog = gl.createProgram();
  gl.attachShader(prog, sh(gl.VERTEX_SHADER, VERT));
  gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FRAG));
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
  gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, 'p');
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, img);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  const u = (n) => gl.getUniformLocation(prog, n);
  const U = { time: u('uTime'), open: u('uOpen'), blink: u('uBlink'), breath: u('uBreath'), look: u('uLook') };
  gl.uniform2f(u('uEyeL'), ...FACE.eyes[0]);
  gl.uniform2f(u('uEyeR'), ...FACE.eyes[1]);
  gl.uniform3f(u('uSeam'), ...FACE.seam);
  gl.uniform4f(u('uOval'), ...FACE.oval);
  gl.uniform2f(u('uNeck'), ...FACE.neck);
  gl.uniform2f(u('uLight'), ...FACE.light);

  let raf = 0, last = performance.now(), t = 0, open = 0, blink = 0, nextBlink = 1.8, look = [0, 0], aim = [0, 0];
  const onMove = (e) => {
    const r = canvas.getBoundingClientRect();
    aim = [Math.max(-1, Math.min(1, (e.clientX - r.left - r.width / 2) / (innerWidth / 2))),
      Math.max(-1, Math.min(1, (e.clientY - r.top - r.height * 0.4) / (innerHeight / 2)))];
  };
  addEventListener('pointermove', onMove, { passive: true });
  function size() {
    const r = canvas.getBoundingClientRect();
    // sharp, but not more pixels than the painting has
    const k = Math.min(devicePixelRatio || 1, 2, img.naturalWidth / Math.max(1, r.width)) || 1;
    const w = Math.max(1, Math.round(r.width * k)), h = Math.max(1, Math.round(r.height * k));
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; gl.viewport(0, 0, w, h); }
  }
  function frame(now) {
    raf = requestAnimationFrame(frame);
    if (!canvas.isConnected) { dispose(); return; }
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    t += dt;
    size();
    const m = Math.max(0, Math.min(1, +mouth() || 0));
    open += (m - open) * Math.min(1, dt * (m > open ? 30 : 16));
    nextBlink -= dt;
    if (nextBlink <= 0) { blink = 0.0001; nextBlink = 2.4 + Math.random() * 4.2; }
    if (blink > 0) { blink += dt / 0.16; if (blink >= 1) blink = 0; }
    look = look.map((v, i) => v + (aim[i] - v) * Math.min(1, dt * 2.5));
    gl.uniform1f(U.time, t);
    gl.uniform1f(U.open, open);
    gl.uniform1f(U.blink, blink > 0 ? Math.sin(Math.PI * blink) : 0);
    gl.uniform1f(U.breath, Math.sin((t * Math.PI * 2) / 5.5));
    gl.uniform2f(U.look, look[0], look[1]);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  function dispose() {
    cancelAnimationFrame(raf);
    removeEventListener('pointermove', onMove);
    gl.getExtension('WEBGL_lose_context')?.loseContext();
  }
  size();
  frame(performance.now());
  return { dispose };
}
