// ---------------------------------------------------------------------------
// The otter. Needle-felted wool, glass bead eyes, a leather nose, stitched mouth.
// Floating on its back in water at y = 0, looking at you.
//
// EYES, MOUTH, BROW, WEAR are chosen before compiling. uK = blush, arm reach 0..1
// Colours are masks here: red = coat, green = cream, blue = pink. The app dyes
// the wool later, so one sculpture gives every coat.
// ---------------------------------------------------------------------------
#ifndef EYES
#define EYES 0
#endif
#ifndef MOUTH
#define MOUTH 0
#endif
#ifndef BROW
#define BROW 0
#endif
#ifndef WEAR
#define WEAR 0
#endif
const vec3 HC = vec3(0.0, 1.46, 0.0);

float skull(vec3 h) {
  vec3 a = vec3(abs(h.x), h.yz);
  // Wide and a little flat on top: an otter, not a bear.
  float d = sdEll(h, vec3(1.17, 0.84, 0.95));
  d = smin(d, sdEll(a - vec3(0.52, -0.26, 0.26), vec3(0.67, 0.50, 0.62)), 0.34);
  // The snout, and on it two puffy whisker pads with a crease between them.
  d = smin(d, sdEll(h - vec3(0.0, -0.22, 0.84), vec3(0.44, 0.31, 0.32)), 0.17);
  d = smin(d, sdEll(a - vec3(0.205, -0.285, 1.045), vec3(0.245, 0.205, 0.195)), 0.045);
  d = smin(d, sdEll(h - vec3(0.0, -0.50, 0.90), vec3(0.20, 0.13, 0.17)), 0.09);
  // Small round ears, low on the sides.
  float ear = sdEll(a - vec3(1.045, 0.285, -0.10), vec3(0.205, 0.215, 0.14));
  ear = smax(ear, -sdEll(a - vec3(1.10, 0.285, 0.05), vec3(0.125, 0.135, 0.085)), 0.04);
  d = smin(d, ear, 0.08);
  // A cowlick, because nobody's hair behaves.
  float curl = min(sdBez(h, vec3(0.02, 0.76, 0.16), vec3(-0.07, 1.02, 0.20), vec3(0.12, 1.06, 0.24), 0.050),
                   sdBez(h, vec3(0.05, 0.76, 0.10), vec3(0.12, 0.97, 0.10), vec3(0.24, 0.95, 0.16), 0.040));
  return smin(d, curl, 0.08);
}
// Six fine whiskers, each with its own idea of where to go.
float whiskers(vec3 h) {
  vec3 a = vec3(abs(h.x), h.yz); float k = h.x > 0.0 ? 1.0 : -1.0; float d = 9.0;
  for (int i = 0; i < 3; i++) { float f = float(i) - 1.0;
    d = min(d, sdBez(a, vec3(0.33, -0.27 - f * 0.055, 1.16), vec3(0.78, -0.17 - f * 0.13 + 0.02 * k, 1.22), vec3(1.22, -0.27 - f * 0.20 + 0.035 * k * f, 1.02), 0.0075)); }
  return d;
}
float nose(vec3 h) {
  vec3 q = h - vec3(0.0, -0.085, 1.185);
  float d = sdEll(q, vec3(0.205, 0.125, 0.12));
  d = smin(d, sdEll(q - vec3(0.0, -0.075, 0.0), vec3(0.075, 0.075, 0.08)), 0.09);
  vec3 a = vec3(abs(q.x), q.yz);
  return smax(d, -sdEll(a - vec3(0.085, -0.045, 0.095), vec3(0.030, 0.022, 0.05)), 0.02);
}
// Curves drawn on the face, then lifted off it as thread.
float seg2(vec2 p, vec2 a, vec2 b) { vec2 pa = p - a, ba = b - a; return length(pa - ba * clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0)); }
float arc2(vec2 p, vec2 a, vec2 b, vec2 c) { float d = 9.0; vec2 q = a; for (int i = 1; i <= 9; i++) { float t = float(i) / 9.0; vec2 n = mix(mix(a, b, t), mix(b, c, t), t); d = min(d, seg2(p, q, n)); q = n; } return d; }
float thread(vec3 h, float d2, float r, float s) { return length(vec2(d2, s - 0.012)) - r * (1.0 + 0.16 * sin((h.x + h.y * 0.7) * 150.0)); }

const float EX = 0.445, EY = 0.105;
float eyesD(vec3 h, float s, out float kind) {
  vec3 a = vec3(abs(h.x), h.yz); vec2 q = vec2(a.x - EX, a.y - EY);
  kind = 0.0; // 0 bead, 1 thread, 2 felt heart, 3 white bead, 4 water
  if (h.z < 0.2) return 9.0;
  float bead = length(a - vec3(EX, EY, 0.845)) - 0.146;
#if EYES == 1
   kind = 1.0; return thread(h, arc2(q, vec2(-0.15, -0.055), vec2(0.0, 0.17), vec2(0.15, -0.055)), 0.026, s); 
#endif
#if EYES == 2
   kind = 1.0; return thread(h, arc2(q, vec2(-0.15, 0.03), vec2(0.0, -0.13), vec2(0.15, 0.03)), 0.026, s); 
#endif
#if EYES == 3
   kind = 2.0; vec2 u = q * mat2(0.99, 0.12, -0.12, 0.99); return max(heart2(vec2(u.x, u.y + 0.16) / 0.30) * 0.30, abs(s - 0.02) - 0.055) - 0.012; 
#endif
#if EYES == 4
  return length((a - vec3(EX, EY, 0.815)) * vec3(1.0, 0.92, 1.0)) - 0.190;
#endif
#if EYES == 5
   float big = length((a - vec3(EX, EY, 0.822)) * vec3(1.0, 0.94, 1.0)) - 0.176; float w = max(sdEll(a - vec3(EX, EY - 0.128, 0.915), vec3(0.148, 0.060, 0.092)), -9.0); if (w < big) { kind = 4.0; return w; } return big; 
#endif
#if EYES == 6
  return length(vec3(abs(h.x - 0.055), h.yz) - vec3(EX, EY - 0.012, 0.845)) - 0.140;
#endif
#if EYES == 7
   if (h.x > 0.0) { kind = 1.0; return thread(h, arc2(q, vec2(-0.15, -0.055), vec2(0.0, 0.17), vec2(0.15, -0.055)), 0.026, s); } return bead; 
#endif
#if EYES == 8
   kind = 1.0; vec2 u = q; float r = length(u), f = atan(u.y, u.x); float sp = abs(mod(r - f * 0.0085 * 1.0 - 0.027, 0.054) - 0.027); return thread(h, max(sp, r - 0.135), 0.013, s); 
#endif
#if EYES == 9
   float lid = q.y - 0.018; return smax(bead, lid, 0.012); 
#endif
#if EYES == 10
   float ball = length(a - vec3(EX, EY + 0.01, 0.775)) - 0.215; float pup = length(a - vec3(EX, EY + 0.005, 0.945)) - 0.075; if (pup < ball) return pup; kind = 3.0; return ball; 
#endif
  return bead;
}
float browsD(vec3 h, float s) {
  if (BROW == 0 || h.z < 0.2) return 9.0; vec2 q = vec2(abs(h.x) - EX, h.y - EY);
#if BROW == 1
  return thread(h, arc2(q, vec2(0.17, 0.205), vec2(0.03, 0.29), vec2(-0.13, 0.33)), 0.024, s);
#elif BROW == 2
  return thread(h, seg2(q, vec2(0.18, 0.33), vec2(-0.16, 0.20)), 0.030, s);
#else
  return thread(h, arc2(q, vec2(0.15, 0.27), vec2(0.0, 0.40), vec2(-0.15, 0.29)), 0.022, s);
#endif
}
float mouthD(vec3 h, float s, out float kind) {
  vec2 p = h.xy; vec2 a = vec2(abs(p.x), p.y); kind = 1.0; // 1 thread, 5 inside, 6 tongue, 7 teeth
  if (h.z < 0.4) return 9.0;
  float stem = seg2(p, vec2(0.0, -0.205), vec2(0.0, -0.335));
  float w = min(stem, arc2(a, vec2(0.0, -0.335), vec2(0.12, -0.500), vec2(0.27, -0.375)));
#if MOUTH == 1
  return thread(h, min(stem, arc2(a, vec2(0.0, -0.44), vec2(0.17, -0.44), vec2(0.25, -0.30))), 0.021, s);
#endif
#if MOUTH == 2
  {
    float o = length(max(abs(p - vec2(0.0, -0.395)) - vec2(0.105, 0.03), 0.0)) - 0.085; o = max(o, p.y + 0.325 - 0.12 * p.x * p.x);
    float in_ = max(o, abs(s) - 0.028); float t = sdEll(h - vec3(0.0, -0.475, h.z - s + 0.03), vec3(0.10, 0.055, 0.05)); t = max(length((p - vec2(0.0, -0.478)) / vec2(0.105, 0.05)) - 1.0, 0.0) * 0.05 + abs(s - 0.030) - 0.012; t = max(t, o + 0.012);
    float rim = thread(h, min(stem, abs(o)), 0.017, s);
    if (rim < in_ && rim < t) return rim; if (t < in_) { kind = 6.0; return t; } kind = 5.0; return in_;
  }
#endif
#if MOUTH == 3
  return thread(h, min(stem, arc2(a, vec2(0.0, -0.345), vec2(0.10, -0.345), vec2(0.17, -0.435))), 0.021, s);
#endif
#if MOUTH == 4
  return thread(h, min(stem, max(abs(p.y + 0.375 - 0.028 * sin(p.x * 28.0)), abs(p.x) - 0.17)), 0.020, s);
#endif
#if MOUTH == 5
   float o = length((p - vec2(0.0, -0.40)) / vec2(0.062, 0.078)) - 1.0; o *= 0.062; float rim = thread(h, abs(o), 0.016, s); float in_ = max(o, abs(s) - 0.026); if (rim < in_) return rim; kind = 5.0; return in_; 
#endif
#if MOUTH == 6
   float t = length(max(abs(p - vec2(0.055, -0.435)) - vec2(0.012, 0.035), 0.0)) - 0.062; t = max(t, p.y + 0.355); float tg = max(t, abs(s - 0.02) - 0.03) - 0.008; float th = thread(h, w, 0.021, s); if (tg < th) { kind = 6.0; return tg; } return th; 
#endif
#if MOUTH == 7
  return thread(h, min(arc2(p, vec2(-0.02, -0.300), vec2(0.075, -0.330), vec2(0.0, -0.375)), arc2(p, vec2(0.0, -0.375), vec2(0.085, -0.410), vec2(-0.02, -0.455))), 0.021, s);
#endif
#if MOUTH == 8
  return thread(h, min(stem, arc2(a, vec2(0.0, -0.365), vec2(0.07, -0.365), vec2(0.125, -0.405))), 0.022, s);
#endif
#if MOUTH == 9
   float o = length(max(abs(p - vec2(0.0, -0.385)) - vec2(0.13, 0.012), 0.0)) - 0.055; float g = min(min(abs(p.x), abs(a.x - 0.085)), 9.0); float rim = thread(h, min(abs(o), max(g, o)), 0.013, s); float tt = max(o, abs(s) - 0.028); if (rim < tt) return rim; kind = 7.0; return tt; 
#endif
  return thread(h, w, 0.021, s);
}

float torso(vec3 p) {
  float d = sdEll(p - vec3(0.0, 0.62, 0.30), vec3(0.80, 0.66, 0.62));
  d = smin(d, sdEll(p - vec3(0.0, 0.17, 1.02), vec3(0.84, 0.53, 0.98)), 0.42);
  vec3 a = vec3(abs(p.x), p.yz);
  return smin(d, sdCone(a, vec3(0.40, -0.04, 1.45), vec3(0.52, 0.10, 1.92), 0.27, 0.20), 0.16);
}
vec3 footP(vec3 p) { vec3 q = vec3(abs(p.x), p.yz) - vec3(0.55, 0.24, 2.05); q.yz *= rot(-0.42); q.xy *= rot(-0.20); return q; }
float foot(vec3 q) {
  float d = sdEll(q, vec3(0.25, 0.32, 0.15));
  for (int i = 0; i < 3; i++) { float x = (float(i) - 1.0) * 0.145; d = smin(d, sdEll(q - vec3(x, 0.245 - abs(x) * 0.36, 0.02), vec3(0.105, 0.115, 0.10)), 0.06); }
  return d;
}
float pads(vec3 q) {
  float d = sdEll(q - vec3(0.0, -0.055, 0.135), vec3(0.135, 0.115, 0.045));
  for (int i = 0; i < 3; i++) { float x = (float(i) - 1.0) * 0.145; d = min(d, sdEll(q - vec3(x, 0.232 - abs(x) * 0.36, 0.105), vec3(0.055, 0.060, 0.035))); }
  return d;
}
void armPts(float t, out vec3 a, out vec3 b, out vec3 c) {
  a = vec3(0.70, 0.66, 0.42);
  // At full reach the paw stops where the other one's paw will be.
  c = mix(vec3(0.27, 0.80, 1.16), vec3(1.45, 0.47, 1.00), t) + vec3(0.05, 0.34, 0.22) * sin(PI * t);
  b = mix(vec3(0.98, 0.40, 1.06), vec3(1.14, 0.42, 0.72), t);
}
float armD(vec3 p, float t, out float along) {
  vec3 a, b, c; armPts(t, a, b, c); float d = 9.0; vec3 q = a; along = 0.0;
  for (int i = 1; i <= 8; i++) { float u = float(i) / 8.0; vec3 n = mix(mix(a, b, u), mix(b, c, u), u); float e = sdCone(p, q, n, 0.225 - 0.045 * (u - 0.125), 0.225 - 0.045 * u); if (e < d) { d = e; along = u; } q = n; }
  float paw = length((p - c) * vec3(1.0, 1.06, 1.0)) - 0.205; if (paw < d) along = 1.0;
  return smin(d, paw, 0.08);
}

// ---- things to wear (uK2.y)
vec3 bowP(vec3 h) { vec3 q = h - vec3(0.56, 0.80, 0.36); q.xz *= rot(-0.45); q.xy *= rot(0.42); return q; }
float wearD(vec3 h, float s, out vec3 mask, out float gl, out float fz) {
  mask = vec3(1, 0, 0); gl = 0.0; fz = 0.0; float d = 9.0;
#if WEAR == 1
 // satin bow
    vec3 q = bowP(h); vec3 a = vec3(abs(q.x), q.yz); a.xy *= rot(-0.18);
    float lobe = sdEll(a - vec3(0.30, 0.02, 0.0), vec3(0.29, 0.215, 0.13));
    lobe = smax(lobe, -sdEll(a - vec3(0.43, 0.02, 0.085), vec3(0.20, 0.115, 0.10)), 0.05);
    lobe += 0.012 * sin(atan(a.y - 0.02, a.x) * 13.0) * smoothstep(0.5, 0.05, a.x);
    vec3 t = vec3(abs(q.x), q.yz); t.xy *= rot(0.62); float tail = sdBox(t - vec3(0.13, -0.24, -0.02), vec3(0.078, 0.20, 0.018), 0.015); tail = max(tail, -(t.y + 0.36 + abs(t.x - 0.13) * 0.9));
    float knot = sdEll(q, vec3(0.095, 0.115, 0.115)) + 0.006 * sin(q.x * 90.0);
    d = min(lobe, min(tail, knot)); mask = knot < lobe && knot < tail ? vec3(0.82, 0, 0) : (tail < lobe ? vec3(0.86, 0, 0) : vec3(1, 0, 0)); gl = 0.32;
#elif WEAR == 2
 // felt flower behind the ear
    vec3 q = h - vec3(0.80, 0.70, 0.38); q.xz *= rot(-0.62); q.yz *= rot(-0.30); float f = 9.0;
    for (int i = 0; i < 5; i++) { float an = float(i) * 1.2566 + 0.3; vec3 u = q; u.xy *= rot(-an); u.z += 0.22 * u.x * u.x; f = min(f, sdEll(u - vec3(0.17, 0.0, 0.0), vec3(0.165, 0.125, 0.045))); }
    vec3 l = q - vec3(0.26, -0.20, -0.06); l.xy *= rot(0.75); float leaf = sdEll(l, vec3(0.20, 0.085, 0.022));
    float c = sdEll(q - vec3(0, 0, 0.035), vec3(0.085, 0.085, 0.06)); d = min(f, min(leaf, c)); mask = c < f && c < leaf ? vec3(0, 1, 0) : (leaf < f ? vec3(0, 0, 1) : vec3(1, 0, 0)); fz = 0.6;
#elif WEAR == 3
 // daisy crown
    float an = atan(h.x, h.z + 0.25); float k = 0.36; float id = clamp(floor(an / k + 0.5), -4.0, 4.0); float c = id * k;
    vec3 dir = vec3(sin(c), 0.0, cos(c)); vec3 o = vec3(dir.x * 1.03, 0.60 + 0.05 * sin(id * 2.4), dir.z * 0.96 - 0.20); vec3 q = h - o; q.xz *= rot(c); q.yz *= rot(0.55);
    float f = 9.0; for (int i = 0; i < 8; i++) { vec3 u = q; u.xy *= rot(-float(i) * 0.7854); f = min(f, sdEll(u - vec3(0.10, 0.0, 0.02), vec3(0.092, 0.042, 0.020))); }
    float ct = sdEll(q - vec3(0, 0, 0.04), vec3(0.052, 0.052, 0.036)); float ring = abs(length(vec2(length((h.xz + vec2(0.0, 0.22)) * vec2(0.94, 1.0)) - 0.95, h.y - 0.60))) - 0.035;
    d = min(f, min(ct, ring)); mask = ct < f && ct < ring ? vec3(0, 0.0, 1) : (ring < f ? vec3(0.0, 0.0, 0.42) : vec3(0, 1, 0)); fz = 0.35;
#elif WEAR == 4
 // straw hat
    vec3 q = h - vec3(0.0, 0.62, -0.10); q.yz *= rot(0.26); float r = length(q.xz);
    float brim = max(abs(q.y + 0.10 * r * r - 0.05 - 0.02 * sin(atan(q.x, q.z) * 5.0)) - 0.022, r - 1.52); float crown = sdEll(q - vec3(0, 0.10, 0), vec3(0.83, 0.56, 0.80)); crown = max(crown, -q.y); float band = max(max(crown - 0.018, q.y - 0.20), -q.y + 0.02);
    float weave = 0.007 * sin(r * 95.0) + 0.005 * sin(atan(q.x, q.z) * 120.0); d = min(brim, crown) + weave; mask = vec3(0, 1, 0); if (band < d) { d = band; mask = vec3(1, 0, 0); gl = 0.25; }
#elif WEAR == 5
 // wool beret
    vec3 q = h - vec3(-0.12, 0.80, 0.02); q.xy *= rot(-0.24); q.yz *= rot(0.16); float b = sdEll(q, vec3(0.92, 0.27, 0.90)); float stem = sdCap(q, vec3(0, 0.24, 0), vec3(0.03, 0.40, 0.02), 0.035); d = smin(b, stem, 0.05); fz = 1.0;
#elif WEAR == 6
 // sailor cap
    vec3 q = h - vec3(0.10, 0.80, 0.06); q.xy *= rot(0.16); q.yz *= rot(0.10); float r = length(q.xz * vec2(1.0, 1.05)); float brim = sdBox(vec3(r - 0.66, q.y - 0.03 - 0.12 * smoothstep(0.55, 0.75, r), 0.0), vec3(0.045, 0.145, 1.0), 0.04); float top = sdEll(q - vec3(0, 0.13, 0), vec3(0.62, 0.25, 0.60)); d = min(brim, top); mask = vec3(0, 1, 0); if (brim < top && abs(q.y - 0.05) < 0.030) mask = vec3(1, 0, 0); fz = 0.12;
#elif WEAR == 7 || WEAR == 8
 // glasses: hearts, or round
    vec3 a = vec3(abs(h.x), h.yz); vec3 q = a - vec3(0.435, 0.06, 1.06); q.xz *= rot(-0.30); float ring;
#if WEAR == 7
    { float hh = heart2(vec2(q.x, q.y + 0.27) / 0.50) * 0.50; ring = max(abs(hh) - 0.026, abs(q.z) - 0.028) - 0.012; float lens = max(hh, abs(q.z) - 0.008); d = min(ring, lens); mask = ring < lens ? vec3(0.8, 0, 0) : vec3(1, 0, 0); gl = 0.8; }
#else
    { d = sdTorus(q, 0.245, 0.024); mask = vec3(1, 0, 0); gl = 0.7; }
#endif
    float bridge = sdBez(a, vec3(0.0, 0.13, 1.215), vec3(0.10, 0.135, 1.20), vec3(0.205, 0.075, 1.145), 0.021); float arm_ = sdCap(a, vec3(0.67, 0.12, 0.955), vec3(1.10, 0.20, 0.10), 0.020); d = min(d, min(bridge, arm_));
#elif WEAR == 9
 // headphones
    vec3 a = vec3(abs(h.x), h.yz); float band = length(vec2(length(vec2(h.x * 0.94, h.y - 0.02)) - 1.11, max(abs(h.z + 0.02) - 0.075, 0.0))) - 0.040; band = max(band, -h.y + 0.12); vec3 q = a - vec3(1.12, 0.05, 0.05); q.xy *= rot(0.05); float cup = sdEll(q, vec3(0.145, 0.30, 0.30)); float cush = sdTorus((q + vec3(0.075, 0, 0)).yzx, 0.205, 0.095); d = min(band, min(cup, cush)); mask = cush < cup && cush < band ? vec3(0, 1, 0) : vec3(1, 0, 0); gl = cush < cup ? 0.0 : 0.55; fz = cush < cup && cush < band ? 0.5 : 0.0;
#elif WEAR == 11
 // someone dropped their gelato
    vec3 q = h - vec3(0.10, 0.93, 0.18); q.xy *= rot(0.24); float sc = sdEll(q - vec3(0, 0.05, 0), vec3(0.40, 0.27, 0.38)) + 0.035 * vnoise(q * 9.0); sc = smin(sc, length(q - vec3(0.27, -0.08, 0.20)) - 0.115, 0.10); sc = smin(sc, length(q - vec3(-0.24, -0.09, 0.24)) - 0.10, 0.10);
    vec3 c = q - vec3(0, 0.26, 0); float cone = max(sdCone(c, vec3(0), vec3(0, 0.62, 0), 0.25, 0.015), -c.y); cone += 0.012 * smoothstep(0.85, 1.0, abs(sin((atan(c.x, c.z) * 3.0 + c.y * 9.0)))) + 0.012 * smoothstep(0.85, 1.0, abs(sin((atan(c.x, c.z) * 3.0 - c.y * 9.0)))); d = min(sc, cone); mask = cone < sc ? vec3(0, 0, 1) : vec3(1, 0, 0); gl = cone < sc ? 0.0 : 0.28;
#endif
  return d;
}
float scarfD(vec3 p, out vec3 mask) { // hand-knitted, wrapped once, one end loose
  vec3 q = p - vec3(0.0, 0.74, 0.42); q.yz *= rot(0.62); float an = atan(q.x, q.z); float ring = length(vec2(length(q.xz * vec2(0.98, 1.06)) - 0.90, q.y * 0.86 - 0.03 * sin(an * 2.0))) - 0.215;
  vec3 t = p - vec3(0.40, 0.60, 1.36); t.yz *= rot(1.10); t.xy *= rot(0.20); float end = sdBox(t - vec3(0, -0.26, 0.06), vec3(0.19, 0.38, 0.070), 0.05); float fr = max(sdBox(t - vec3(0, -0.70, 0.06), vec3(0.175, 0.10, 0.024), 0.01), abs(mod(t.x, 0.056) - 0.028) - 0.015);
  bool onRing = ring < end; float d = min(ring, end); float u = onRing ? an * 12.0 : t.x * 26.0, v = onRing ? q.y * 24.0 : t.y * 24.0; d += 0.020 * (abs(sin(u + sin(v) * 0.7)) - 0.5);
  float stripe = onRing ? step(0.62, fract(an * 1.6)) : step(0.62, fract(t.y * 4.0)); mask = mix(vec3(1, 0, 0), vec3(0, 1, 0), stripe * 0.92); if (fr < d) { d = fr; mask = vec3(1, 0, 0); } return d;
}

// ---- which piece is nearest
const int G_HEAD = 1, G_FACE = 2, G_BODY = 3, G_ARM = 4, G_OUTER = 5, G_FOOT = 6, G_PAD = 7, G_WEAR = 8, G_SCARF = 9;
float gKind, gAlong; vec3 gMask; float gGl, gFz;
float nearest(vec3 p, out int g) {
  vec3 h = p - HC; float d = skull(h); float s = d; g = G_HEAD; float e;
  if (length((h - vec3(0, -0.1, 0.95)) * vec3(0.72, 1.0, 1.0)) < 0.98) {
    float k; e = eyesD(h, s, k); if (WEAR == 7) e = 9.0; if (e < d) { d = e; g = G_FACE; gKind = k; }
    e = browsD(h, s); if (e < d) { d = e; g = G_FACE; gKind = 1.0; }
    e = mouthD(h, s, k); if (e < d) { d = e; g = G_FACE; gKind = k; }
    e = nose(h); if (e < d) { d = e; g = G_FACE; gKind = 8.0; }
    e = whiskers(h); if (e < d) { d = e; g = G_FACE; gKind = 9.0; }
  }
#if WEAR == 10
  { vec3 m; e = scarfD(p, m); if (e < d) { d = e; g = G_SCARF; gMask = m; gGl = 0.0; gFz = 0.8; } }
#elif WEAR > 0
  { vec3 m; float gl, fz; e = wearD(h, s, m, gl, fz); if (e < d) { d = e; g = G_WEAR; gMask = m; gGl = gl; gFz = fz; } }
#endif
  if (p.y < 1.75) {
    e = torso(p); if (e < d) { d = e; g = G_BODY; }
    float al;
#ifndef NOINNER
    e = armD(p, uK.y, al); if (e < d) { d = e; g = G_ARM; gAlong = al; }
#endif
#ifndef NOOUTER
    e = armD(vec3(-p.x, p.yz), 0.0, al); if (e < d) { d = e; g = G_OUTER; gAlong = al; }
#endif
    vec3 q = footP(p); e = foot(q); if (e < d) { d = e; g = G_FOOT; } e = pads(q); if (e < d) { d = e; g = G_PAD; }
  }
  return d;
}

// The cream of the face is a soft heart. It always was.
float creamFace(vec3 h) {
  if (h.z < -0.1) return 0.0; vec2 a = vec2(abs(h.x), h.y);
  float d = length((a - vec2(0.40, 0.10)) / vec2(0.455, 0.405)) - 1.0; d = smin(d, length((h.xy - vec2(0.0, -0.35)) / vec2(0.84, 0.47)) - 1.0, 0.30);
  return smoothstep(0.045, -0.045, d + 0.10 * (vnoise(h * 22.0) - 0.5));
}
float fuzzLen(vec3 p, int g) {
  vec3 h = p - HC;
  if (g == G_HEAD) { float m = smoothstep(0.20, 0.62, length((h - vec3(0.0, -0.25, 1.02)) * vec3(0.95, 1.12, 1.0))); float ear = smoothstep(0.34, 0.20, length(vec3(abs(h.x), h.yz) - vec3(1.06, 0.285, -0.08))); return mix(0.022, 0.078, m) * mix(1.0, 0.55, ear); }
  if (g == G_BODY) return 0.072;
  if (g == G_ARM || g == G_OUTER) return mix(0.062, 0.036, smoothstep(0.7, 1.0, gAlong));
  if (g == G_FOOT) return 0.030; if (g == G_PAD) return 0.012; if (g == G_SCARF) return 0.030; if (g == G_WEAR) return 0.045 * gFz;
  return 0.0;
}
vec2 field(vec3 p) { int g; float d = nearest(p, g); return vec2(d, d < 0.2 ? fuzzLen(p, g) : 0.0); }
float gateOf(vec3 p, int g);
Mat matter(vec3 p, vec3 n, out float show) {
  int g; nearest(p, g); show = gateOf(p, g); vec3 h = p - HC; Mat m; m.fuzz = 1.0; m.gloss = 0.0; m.glow = 0.0; m.thin = 0.0; m.col = vec3(1, 0, 0);
  if (g == G_HEAD) {
    float c = creamFace(h); vec3 a = vec3(abs(h.x), h.yz); float inner = smoothstep(0.145, 0.09, length((a - vec3(1.10, 0.285, 0.02)) * vec3(1.0, 1.0, 0.8))) * step(-0.02, h.z);
    m.col = mix(vec3(1, 0, 0), vec3(0, 1, 0), c); m.col = mix(m.col, vec3(0, 0, 0.95), inner * 0.9); m.thin = 0.35 * smoothstep(0.75, 0.95, a.x) * step(0.1, h.y);
    float bl = uK.x; if (bl > 0.0) { float r = length((a.xy - vec2(0.72, -0.20)) / (bl > 1.5 ? vec2(0.225, 0.150) : vec2(0.185, 0.120))); m.col = mix(m.col, vec3(0, 0.18, 0.92), smoothstep(1.15, 0.2, r) * (bl > 1.5 ? 0.85 : 0.52) * step(0.0, h.z)); }
  } else if (g == G_FACE) {
    m.fuzz = 0.0; m.col = vec3(0.0); if (gKind == 0.0) m.gloss = 1.0; else if (gKind == 1.0) { m.gloss = 0.10; m.col = vec3(0.03, 0, 0); } else if (gKind == 2.0) { m.col = vec3(0, 0, 1.0); m.fuzz = 0.5; } else if (gKind == 3.0) { m.col = vec3(0, 1, 0); m.gloss = 0.7; } else if (gKind == 4.0) { m.col = vec3(0.0, 0.62, 0.0); m.gloss = 1.0; }
    else if (gKind == 5.0) m.col = vec3(0.10, 0, 0.16); else if (gKind == 6.0) { m.col = vec3(0, 0, 1.0); m.gloss = 0.12; } else if (gKind == 7.0) { m.col = vec3(0, 1, 0); m.gloss = 0.3; } else if (gKind == 9.0) { m.col = vec3(0.30, 0.16, 0.0); m.gloss = 0.2; m.thin = 0.5; } else { m.gloss = 0.42; m.col = vec3(0.05, 0.0, 0.02); }
  } else if (g == G_BODY) { float d = length((p.xz - vec2(0.0, 1.02)) / vec2(0.56, 0.80)) - 1.0; float b = smoothstep(0.06, -0.06, d + 0.12 * (vnoise(p * 20.0) - 0.5)) * step(0.2, n.y + 0.4); m.col = mix(vec3(1, 0, 0), vec3(0, 1, 0), b); }
  else if (g == G_ARM || g == G_OUTER) m.col = vec3(mix(1.0, 0.74, smoothstep(0.80, 1.0, gAlong)), 0, 0);
  else if (g == G_FOOT) m.col = vec3(0.76, 0, 0); else if (g == G_PAD) m.col = vec3(0, 0, 0.96);
  else { m.col = gMask; m.gloss = gGl * 0.7; m.fuzz = gFz; m.thin = 0.12; }
  return m;
}
float gateOf(vec3 p, int g) {
  float w = smoothstep(0.02, 0.34, p.y + 0.05 * sin(p.x * 5.0) * sin(p.z * 3.0));
  bool face = g == G_HEAD || g == G_FACE; bool body = g == G_BODY || g == G_OUTER || g == G_FOOT || g == G_PAD;
  if (uPart == 0) return body ? w : 0.0;
  if (uPart == 1) return face ? 1.0 : 0.0;
  if (uPart == 2) return g == G_ARM ? w : 0.0;
  if (uPart == 3) return g == G_WEAR || g == G_SCARF ? 1.0 : 0.0;
  if (uPart == 4) return face || g == G_WEAR ? 1.0 : 0.0;
  return face || g == G_WEAR || g == G_SCARF ? 1.0 : w;
}
