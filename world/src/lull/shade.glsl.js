// The looks of Lull: how its leaves, ground, water, glass and sky take the light.
// Everything is in the axes of the rules: X ahead, Y right, Z up, metres, the middle of the planet at 0, 0, -160.
import { SKY } from './sky.glsl.js';
const HEAD = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D; precision highp usampler2D; precision highp sampler2DShadow;
`;
const ALL = `
const vec3 SUN = vec3(0.73881, -0.6049, 0.29706), MIDDLE = vec3(0.0, 0.0, -160.0);
uniform vec3 uEye; uniform float uT;
vec3 lin(vec3 c) { return mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(0.04045, c)); }
vec3 spun(vec4 q, vec3 v) { vec3 t = 2.0 * cross(q.xyz, v); return v + q.w * t + cross(q.xyz, t); }
`;
const LIGHT = `
uniform vec3 uSun, uAir, uGround, uHazeCool, uHazeWarm; uniform float uSky, uBright, uWarm; uniform mat4 uNear, uFar, uMoves; uniform sampler2DShadow sNear, sFar, sMoves; uniform vec3 uGalaxy[6];
float one(sampler2DShadow s, vec4 p, out float in_) { vec3 q = p.xyz * 0.5 + 0.5; vec2 e = abs(p.xy); in_ = max(e.x, e.y) < 0.985 && q.z < 1.0 && q.z > 0.0 ? 1.0 : 0.0; return in_ > 0.0 ? texture(s, q) : 1.0; }
float shade(vec3 p, vec3 n) {
  float far_ = distance(p, uEye), i, j, k; float a = one(sNear, uNear * vec4(p + n * 0.035 + SUN * 0.03, 1.0), i); if (i < 0.5) a = one(sFar, uFar * vec4(p + n * 0.16 + SUN * 0.10, 1.0), j);
  return min(a, one(sMoves, uMoves * vec4(p + n * 0.02 + SUN * 0.02, 1.0), k));
}
vec3 galaxy(vec3 n) { vec3 s = n * n; return s.x * uGalaxy[n.x > 0.0 ? 0 : 1] + s.y * uGalaxy[n.y > 0.0 ? 2 : 3] + s.z * uGalaxy[n.z > 0.0 ? 4 : 5]; }
vec3 above(vec3 n, vec3 up) { float h = dot(n, up); return mix(uGround, uAir, 0.5 + 0.5 * h) + galaxy(n) * (uSky * clamp(0.55 + 0.5 * h, 0.0, 1.0)); }
vec4 haze(float depth, vec3 d) { float n = clamp((dot(d, SUN) - 0.45) / 0.5, 0.0, 1.0) * uWarm; return vec4(mix(uHazeCool, uHazeWarm, n), clamp((depth - 45.0) / 375.0, 0.0, 1.0) * 0.55); }
vec3 shown(vec3 c) { c = max(c * uBright, 0.0); float m = max(c.r, max(c.g, c.b)); if (m > 1.0) c /= m; return mix(c * 12.92, 1.055 * pow(max(c, 1e-6), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)); }
// base: its colour, sub: what shines through a leaf, lamps: light of the lamps near it, glow: its own light. look: roughness, metal, open sky
vec3 lit(vec3 p, vec3 n, vec3 base, vec3 sub, vec3 lamps, vec3 glow, vec3 look, float dull) {
  vec3 v = p - uEye, d = normalize(v), up = normalize(p - MIDDLE); float nl = dot(n, SUN), s = nl > 0.0 || sub.g > 0.0 ? shade(p, sub.g > 0.0 ? SUN : n) : 0.0; vec3 sun = uSun * s, plain = base * (1.0 - look.y);
  vec3 c = plain * (sun * max(nl, 0.0) + above(n, up) * look.z + lamps);
  if (sub.g > 0.0) { float w = clamp((0.5 - nl) / 2.25, 0.0, 1.0), x = clamp(dot(d, SUN), 0.0, 1.0), g = 1.0 - 0.64 * x * x; c += sub * (sun * w * 0.36 / (g * g) + 0.5 * above(-n, up) * look.z); }
  vec3 h = normalize(SUN - d), f0 = mix(vec3(0.08 * dull), base, look.y); float a = max(look.x * look.x, 0.03), nh = clamp(dot(n, h), 0.0, 1.0), q = nh * nh * (a * a - 1.0) + 1.0, nv = clamp(-dot(n, d), 0.02, 1.0); vec3 f = f0 + (1.0 - f0) * pow(1.0 - clamp(dot(-d, h), 0.0, 1.0), 5.0) * (look.y > 0.1 ? 1.0 : 12.0 * dull * 0.08);
  c += sun * max(nl, 0.0) * f * (a * a / (q * q)) * 0.25 / max(mix(nv, 1.0, a) * mix(max(nl, 0.02), 1.0, a), 0.05); c += f0 * look.y * above(reflect(d, n), up) * look.z * 1.3;
  vec4 z = haze(length(v), d); return shown((c + glow) * (1.0 - z.w) + z.rgb * z.w);
}
`;
const LAMPS = `
uniform sampler2D tLamps;
vec3 lampsAt(vec3 p, vec3 n, vec4 a, vec4 b, float leaf) { vec3 c = vec3(0.0); for (int i = 0; i < 8; ++i) { float k = i < 4 ? a[i] : b[i - 4]; if (k < 0.0) break; ivec2 at = ivec2(2 * (int(k) % 512), int(k) / 512); vec4 l = texelFetch(tLamps, at, 0); vec3 v = l.xyz - p; float d2 = dot(v, v), w = clamp(1.0 - d2 * d2 / (l.w * l.w * l.w * l.w), 0.0, 1.0); if (w <= 0.0) continue; float d = sqrt(d2), nl = dot(n, v) / max(d, 0.01); c += texelFetch(tLamps, at + ivec2(1, 0), 0).rgb * (w * w * max(mix(nl, 0.35 + 0.65 * abs(nl), leaf), 0.0) / (d2 + 0.04)); } return c; }
`;
const PIECE = `
layout(location = 0) in uvec4 a0; layout(location = 1) in vec3 a1; layout(location = 2) in float a2; layout(location = 3) in vec4 a3;
uniform sampler2D tPieces, tDraws; uniform usampler2D tList; uniform mat4 uSee; uniform vec4 uFeet; uniform int uStep; // uStep: without multi draw the number of the draw
vec3 wind(vec3 p, float h) {
  vec3 u = normalize(p - MIDDLE), side = normalize(cross(u, vec3(0.31, 0.12, 0.94))), along = cross(side, u); float gust = 0.5 + 0.5 * sin(dot(p, side) * 0.21 - uT * 1.15 + 1.7 * sin(dot(p, along) * 0.13 + uT * 0.31)), stands = 0.030 * clamp(h / 0.45, 0.0, 1.0) + 0.010 * max(h - 0.45, 0.0), own = dot(p, vec3(3.1, 2.3, 4.7));
  vec3 way = side * (stands * (0.5 + 2.2 * gust * gust) * (0.75 + 0.25 * sin(uT * 2.6 + own))) + along * (stands * 0.8 * sin(uT * 1.9 + own * 1.3)), off = p - uFeet.xyz; off -= u * dot(off, u); float d = max(length(off), 0.05);
  float bend = clamp(1.0 - d / 0.95, 0.0, 1.0) * 0.34 * clamp(h / 0.40, 0.0, 1.0), blow = uFeet.w * clamp(1.0 - d / 6.5, 0.0, 1.0) * clamp(h / 0.30, 0.0, 1.0) * (0.16 + 0.06 * sin(uT * 19.0 - d * 3.0 + own)), low = min(bend + blow, 0.42 * h + 0.02); return way + off / d * low - u * (low * 0.55);
}
struct Piece { vec3 at, size; vec4 turn, edge, la, lb; int flags; float dice; };
Piece piece(int draw, out vec3 own) {
  vec4 a = texelFetch(tDraws, ivec2(draw * 2 % 1024, draw * 2 / 1024), 0), b = texelFetch(tDraws, ivec2(draw * 2 % 1024 + 1, draw * 2 / 1024), 0); own = a.xyz + vec3(a0.xyz) * a.w; int k = int(b.x) + gl_InstanceID; int i = int(texelFetch(tList, ivec2(k & 1023, k >> 10), 0).r); ivec2 t = ivec2(6 * (i % 340), i / 340);
  vec4 p = texelFetch(tPieces, t, 0), s = texelFetch(tPieces, t + ivec2(2, 0), 0); Piece o; o.at = p.xyz; o.flags = int(p.w); o.turn = texelFetch(tPieces, t + ivec2(1, 0), 0); o.size = s.xyz; o.dice = s.w; o.edge = texelFetch(tPieces, t + ivec2(3, 0), 0); o.la = texelFetch(tPieces, t + ivec2(4, 0), 0); o.lb = texelFetch(tPieces, t + ivec2(5, 0), 0); return o;
}
bool keeps(Piece q) { if ((q.flags & 2) == 0) return true; float u = clamp(a3.x, 0.0, 1.0), v = clamp(a3.y, 0.0, 1.0); return mix(mix(q.edge.x, q.edge.y, v), mix(q.edge.z, q.edge.w, v), u) > (a3.z - 0.5) * 26.0; }
vec3 stands(Piece q, vec3 own) { vec3 p = q.at + spun(q.turn, own * q.size); if ((q.flags & 1) != 0) p += wind(floor(p * 4.0 + 0.5) / 4.0, max(own.z, 0.0) * q.size.z); return p; }
`;
const MANY = `#extension GL_ANGLE_multi_draw : require
#define DRAW (gl_DrawID + uStep)
`, FEW = '#define DRAW uStep\n';
export const pieceV = (many) => HEAD.replace('es\n', 'es\n' + (many ? MANY : FEW)) + ALL + LAMPS + PIECE + `
uniform sampler2D tColour, tGlow, tSurface; flat out vec3 vN, vBase, vSub, vGlow; flat out vec4 vLook; out vec3 vP, vLamps; out float vOpen;
void main() {
  vec3 own; Piece q = piece(DRAW, own); if (!keeps(q)) { gl_Position = vec4(0.0, 0.0, 2.0, 1.0); return; } vec3 p = stands(q, own); ivec2 c = ivec2(int(a0.w) & 255, int(a0.w) >> 8); vec3 raw = texelFetch(tColour, c, 0).rgb, sur = texelFetch(tSurface, c, 0).rgb; vBase = lin(raw); vGlow = lin(texelFetch(tGlow, c, 0).rgb) * 4.0;
  bool leaf = raw.g > 1.12 * max(raw.r, raw.b) && sur.b < 0.1 && vGlow.g < 0.02; vSub = leaf ? vBase * vec3(0.68, 0.67, 0.34) : vec3(0.0); if ((q.flags & 16) != 0) vGlow += vBase * 0.34; if ((q.flags & 32) != 0) vGlow *= 0.05; vLook = vec4(sur.g, sur.b, sur.b > 0.1 ? 0.5 : leaf ? 0.04 : 0.20, 0.0);
  vN = normalize(spun(q.turn, a1 / q.size)); vP = p; vOpen = a2; vLamps = lampsAt(p, vN, q.la, q.lb, leaf ? 1.0 : 0.0); gl_Position = uSee * vec4(p, 1.0);
}`;
export const pieceF = HEAD + ALL + LIGHT + `
flat in vec3 vN, vBase, vSub, vGlow; flat in vec4 vLook; in vec3 vP, vLamps; in float vOpen; out vec4 o;
void main() { vec3 n = vN; if (dot(n, vP - uEye) > 0.0 && vSub.g > 0.0) n = -n; o = vec4(lit(vP, n, vBase, vSub, vLamps, vGlow, vec3(vLook.xy, vOpen), vLook.z), 1.0); }`;
export const darkV = (many) => HEAD.replace('es\n', 'es\n' + (many ? MANY : FEW)) + ALL + PIECE + 'void main() { vec3 own; Piece q = piece(DRAW, own); if (!keeps(q)) { gl_Position = vec4(0.0, 0.0, 2.0, 1.0); return; } gl_Position = uSee * vec4(stands(q, own), 1.0); }';
export const darkF = HEAD + 'void main() {}';

// the ground from afar: a map of everything that grows and lies on the planet
export const landF = HEAD + ALL + LIGHT + `
flat in vec3 vN, vBase, vSub, vGlow; flat in vec4 vLook; in vec3 vP, vLamps; in float vOpen; uniform sampler2D tEarth, tTones; uniform float uZoom; out vec4 o;
vec3 tone(vec2 q, int side, int small_) { int n = 1024 >> small_; ivec2 t = min(ivec2(q * float(n)), n - 1) + ivec2(4096 - (4096 >> small_) + (side & 3) * n, 2048 - (2048 >> small_) + (side >> 2) * n); int k = int(texelFetch(tEarth, t, 0).r * 255.0 + 0.5); return texelFetch(tTones, ivec2(k & 15, k >> 4), 0).rgb; }
vec3 earth(vec3 p, float wide) { vec3 a = abs(p); int side; vec2 q; if (a.x >= a.y && a.x >= a.z) { side = p.x > 0.0 ? 0 : 1; q = p.yz / a.x; } else if (a.y >= a.z) { side = p.y > 0.0 ? 2 : 3; q = p.xz / a.y; } else { side = p.z > 0.0 ? 4 : 5; q = p.xy / a.z; } q = atan(q) * 0.63661977 + 0.5; float l = clamp(log2(max(wide / 0.2454, 1.0)), 0.0, 3.0); int f = min(int(l), 2); return mix(tone(q, side, f), tone(q, side, f + 1), smoothstep(0.15, 0.85, l - float(f))); }
void main() { vec3 p = vP - MIDDLE, d = vP - uEye; float z = length(d); d /= z; vec3 c = lin(earth(p, z / (uZoom * sqrt(max(0.05, abs(dot(d, normalize(p))))))));
  vec3 n = vN, sub = vec3(0.0); if (c.g > 1.12 * max(c.r, c.b)) { float w = clamp(z / uZoom * 1.6, 0.10, 2.0); w = exp2(ceil(log2(w))); vec3 k = floor(p / w); vec3 r = fract(sin(vec3(dot(k, vec3(12.99, 78.23, 37.72)), dot(k, vec3(39.35, 11.14, 83.16)), dot(k, vec3(73.16, 52.24, 9.15)))) * 43758.55) - 0.5; vec3 up = normalize(p); r -= up * dot(r, up); n = normalize(up * 0.45 + r * 1.9); sub = c * vec3(0.68, 0.67, 0.34); }
  o = vec4(lit(vP, n, c, sub, vec3(0.0), vec3(0.0), vec3(0.95, 0.0, 0.92), 0.04), 1.0); }`;

export const fullV = HEAD + 'uniform float uDeep; out vec2 vUv; void main() { vec2 p = vec2(gl_VertexID == 1 ? 3.0 : -1.0, gl_VertexID == 2 ? 3.0 : -1.0); vUv = p * 0.5 + 0.5; gl_Position = vec4(p, uDeep, 1.0); }';
const SKIES = HEAD + ALL + LIGHT + SKY + 'uniform sampler2D tParts, tArms; uniform vec4 uUp;\nvec3 heaven(vec3 d, vec3 up, float high) { vec3 c = view(tParts, tArms, d, up, high, uT, 0.0); return clamp(c / 255.0, 0.0, 1.0); }\n';
export const skyF = SKIES + 'in vec2 vUv; uniform vec3 uAhead, uSide, uTop; out vec4 o; void main() { vec3 d = normalize(uAhead + uSide * (vUv.x * 2.0 - 1.0) + uTop * (vUv.y * 2.0 - 1.0)); o = vec4(heaven(d, uUp.xyz, uUp.w), 1.0); }';
export const waterV = HEAD + ALL + 'layout(location = 0) in uvec4 a0; uniform mat4 uSee; uniform vec4 uLo, uTurn; uniform vec3 uAt; flat out vec3 vN; out vec3 vP; void main() { vP = uAt + spun(uTurn, uLo.xyz + vec3(a0.xyz) * uLo.w); vN = vec3(0.0); gl_Position = uSee * vec4(vP, 1.0); }';
export const waterF = SKIES + `
flat in vec3 vN; in vec3 vP; uniform sampler2D tPicture, tDepth; uniform mat4 uSee; uniform vec2 uPlanes; uniform vec3 uDeepC; uniform vec4 uRings[8]; out vec4 o;
float metres(vec2 uv) { float z = textureLod(tDepth, uv, 0.0).r * 2.0 - 1.0; return 2.0 * uPlanes.x * uPlanes.y / (uPlanes.y + uPlanes.x - z * (uPlanes.y - uPlanes.x)); }
vec3 light(vec2 uv) { return lin(textureLod(tPicture, uv, 0.0).rgb) / uBright; }
void main() {
  vec4 here = uSee * vec4(vP, 1.0); vec2 uv = here.xy / here.w * 0.5 + 0.5; float deep = here.w; vec3 rel = vP - uEye; float far_ = length(rel); vec3 d = rel / far_, p = vP, up = normalize(p - MIDDLE), q = p; float a = 0.0022 / max(1.0, far_ * 0.03);
  vec3 n = up + (vec3(sin(q.x * 1.7 + q.y * 0.8 + uT * 1.1), sin(q.y * 2.1 - q.x * 0.6 - uT * 0.9), 0.0) + vec3(sin(q.x * 5.1 - uT * 1.7), sin(q.y * 4.7 + q.x * 1.3 + uT * 1.5), 0.0) * 0.5) * a;
  for (int i = 0; i < 8; ++i) { if (uRings[i].w <= 0.0) continue; float loud = floor(uRings[i].w) / 10.0, age = fract(uRings[i].w) * 10.0; vec3 w = p - uRings[i].xyz; float off = length(w), run = (0.30 + 1.5 * age - off) / 0.46; if (run > 0.0 && run < 3.0 && off > 0.05) n += w * (sin(6.2831853 * run) * 0.17 * loud * clamp(1.0 - age / 3.4, 0.0, 1.0) * (1.0 - run / 3.0) / (off * (1.0 + 0.25 * off))); }
  n = normalize(n); float in_ = clamp(-dot(d, n), 0.0, 1.0); vec3 r = normalize(d + n * (2.0 * in_)), seen = lin(heaven(r, up, 0.1)) / uBright; float step_ = 0.60, way = 0.25; bool hit = false; vec2 at = uv;
  for (int j = 0; j < 22 && !hit; ++j) { way += step_; step_ *= 1.22; vec4 c = uSee * vec4(vP + r * way, 1.0); if (c.w < 0.1) break; vec2 k = c.xy / c.w; if (abs(k.x) > 0.99 || abs(k.y) > 0.99) break; vec2 there = k * 0.5 + 0.5; float z = metres(there); if (z < c.w && z > c.w - max(step_ * 1.6, 1.2) && z > deep + 0.05) { hit = true; at = there; } }
  if (hit) { vec2 rim = clamp((0.5 - abs(at - 0.5)) * 12.0, 0.0, 1.0); seen = mix(seen, light(at), min(rim.x, rim.y)); }
  float thick = max(0.0, metres(uv) - deep) * far_ / max(deep, 0.01); vec3 under = light(uv) * vec3(0.45, 0.75, 0.80); float f = 0.30 + 0.70 * pow(1.0 - in_, 3.0); vec3 c = mix(mix(uDeepC, under, exp(-1.2 * thick)), seen, f); vec4 h = haze(deep, d); o = vec4(shown(mix(c, h.rgb, h.w)), 1.0);
}`;
export const glassF = SKIES + `
flat in vec3 vN; in vec3 vP; out vec4 o;
void main() { vec3 up = normalize(vP - MIDDLE), d = normalize(vP - uEye), n = dot(vN, d) > 0.0 ? -vN : vN; float in_ = clamp(-dot(d, n), 0.0, 1.0); vec3 r = d + n * (2.0 * in_), seen = mix(vec3(0.006, 0.010, 0.010), vec3(0.05, 0.09, 0.03), clamp((dot(up, SUN) + 0.2) / 0.6, 0.0, 1.0)); if (dot(r, up) > 0.0) seen = lin(heaven(r, up, 1.0)); o = vec4(shown(seen), 0.10 + 0.90 * (0.05 + 0.65 * pow(1.0 - in_, 4.0))); }`;
// the last step: more contrast between neighbours, only as much as there is room for
export const lastF = HEAD + `in vec2 vUv; uniform sampler2D tPicture; uniform vec2 uDot; uniform float uSharp; out vec4 o;
void main() { vec3 f[5]; float low = 1.0, high = 0.0; for (int i = 0; i < 5; ++i) { vec2 w = vec2(i == 3 ? -1.0 : i == 4 ? 1.0 : 0.0, i == 1 ? -1.0 : i == 2 ? 1.0 : 0.0); f[i] = textureLod(tPicture, vUv + w * uDot, 0.0).rgb; float l = dot(f[i], vec3(0.25, 0.5, 0.25)); low = min(low, l); high = max(high, l); } float pull = -0.2 * uSharp * sqrt(clamp(min(low, 1.0 - high) / max(high, 1e-4), 0.0, 1.0)); o = vec4(clamp((f[0] + pull * (f[1] + f[2] + f[3] + f[4])) / (1.0 + 4.0 * pull), 0.0, 1.0), 1.0); }`;
