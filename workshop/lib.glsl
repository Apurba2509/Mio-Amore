#version 300 es
precision highp float;
precision highp int;
// ---------------------------------------------------------------------------
// The workshop's common tools: randomness, noise, shapes.
// Everything in the app's world is sculpted from these, with no 3D models.
// ---------------------------------------------------------------------------
uniform vec2 uRes;        // size of the whole picture in pixels
uniform vec4 uTile;       // x, y, w, h of the tile being drawn
uniform int uFrame;       // sample number
uniform vec4 uView;       // centre x, centre y, half height, pitch (radians)
uniform float uYaw;
uniform float uFov;       // 0 = flat (orthographic)
uniform int uPart;        // which part of the piece to draw
uniform vec4 uK;          // knobs for the piece
uniform vec4 uK2;
uniform float uScale;     // world size of the finest texture detail
layout(location = 0) out vec4 oA;   // amb, left, right, coverage
layout(location = 1) out vec4 oB;   // colour or masks, coverage
layout(location = 2) out vec4 oC;   // rim, gloss, glow, coverage

const float PI = 3.14159265;
uint gSeed;
uint pcg(uint v) { uint s = v * 747796405u + 2891336453u; uint w = ((s >> ((s >> 28u) + 4u)) ^ s) * 277803737u; return (w >> 22u) ^ w; }
float rnd() { gSeed = pcg(gSeed); return float(gSeed) / 4294967295.0; }
vec2 rnd2() { return vec2(rnd(), rnd()); }

vec3 hash3(vec3 p) {
  uvec3 q = uvec3(ivec3(floor(p)) + 32768);
  uint h = pcg(q.x + pcg(q.y + pcg(q.z)));
  uint g = pcg(h); uint k = pcg(g);
  return vec3(float(h), float(g), float(k)) / 4294967295.0;
}
float hash1(vec3 p) { return hash3(p).x; }
float vnoise(vec3 p) {
  vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hash1(i), hash1(i + vec3(1,0,0)), f.x), mix(hash1(i + vec3(0,1,0)), hash1(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(hash1(i + vec3(0,0,1)), hash1(i + vec3(1,0,1)), f.x), mix(hash1(i + vec3(0,1,1)), hash1(i + vec3(1,1,1)), f.x), f.y), f.z);
}
float fbm(vec3 p) { float a = 0.0, w = 0.5; for (int i = 0; i < 4; i++) { a += w * vnoise(p); p = p * 2.03 + 11.7; w *= 0.5; } return a; }
vec3 vnoise3(vec3 p) { return vec3(vnoise(p), vnoise(p + 31.4), vnoise(p + 73.1)) - 0.5; }

// ---- shapes
float smin(float a, float b, float k) { float h = max(k - abs(a - b), 0.0) / k; return min(a, b) - h * h * k * 0.25; }
float smax(float a, float b, float k) { return -smin(-a, -b, k); }
mat2 rot(float a) { float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }
float sdEll(vec3 p, vec3 r) { float k0 = length(p / r), k1 = length(p / (r * r)); return k0 * (k0 - 1.0) / max(k1, 1e-4); }
float sdCap(vec3 p, vec3 a, vec3 b, float r) { vec3 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0); return length(pa - ba * h) - r; }
float sdCone(vec3 p, vec3 a, vec3 b, float ra, float rb) { vec3 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0); return length(pa - ba * h) - mix(ra, rb, h); }
float sdBox(vec3 p, vec3 b, float r) { vec3 q = abs(p) - b + r; return length(max(q, 0.0)) + min(max(q.x, max(q.y, q.z)), 0.0) - r; }
float sdCyl(vec3 p, float h, float r, float e) { vec2 d = abs(vec2(length(p.xz), p.y)) - vec2(r, h) + e; return min(max(d.x, d.y), 0.0) + length(max(d, 0.0)) - e; }
float sdTorus(vec3 p, float R, float r) { return length(vec2(length(p.xy) - R, p.z)) - r; }
// A tube along a parabola: arms, stitches, smiles.
float sdBez(vec3 p, vec3 a, vec3 b, vec3 c, float r) {
  float d = 1e5; vec3 q = a;
  for (int i = 1; i <= 10; i++) { float t = float(i) / 10.0; vec3 n = mix(mix(a, b, t), mix(b, c, t), t); d = min(d, sdCap(p, q, n, r)); q = n; }
  return d;
}
float heart2(vec2 p) {
  p.x = abs(p.x);
  if (p.y + p.x > 1.0) return sqrt(dot(p - vec2(0.25, 0.75), p - vec2(0.25, 0.75))) - sqrt(2.0) / 4.0;
  vec2 a = p - vec2(0.0, 1.0); vec2 b = p - 0.5 * max(p.x + p.y, 0.0);
  return sqrt(min(dot(a, a), dot(b, b))) * sign(p.x - p.y);
}

// ---- what a surface is made of
struct Mat {
  vec3 col;      // colour, or masks (fur, cream, pink) for things that are re-coloured later
  float fuzz;    // 0 smooth .. 1 wool
  float gloss;   // sharp highlight strength
  float glow;    // lit from inside
  float thin;    // lets light through (ears, petals, paper)
};
