// ---------------------------------------------------------------------------
// The harbour, piece by piece. One unit is about the width of a house, and
// everything stands on y = 0. THING picks what to build; houses are described
// by the H_ settings, so no two of them need to match.
// ---------------------------------------------------------------------------
#ifndef THING
#define THING 0
#endif
#ifndef SEED
#define SEED 1.0
#endif
float gD; Mat gM;
void take(float d, vec3 col, float fuzz, float gloss, float glow, float thin) { if (d < gD) { gD = d; gM.col = col; gM.fuzz = fuzz; gM.gloss = gloss; gM.glow = glow; gM.thin = thin; } }
void put(float d, vec3 col) { take(d, col, 0.0, 0.0, 0.0, 0.0); }
vec3 lin(float r, float g, float b) { return pow(vec3(r, g, b) / 255.0, vec3(2.2)); }
int ZERO_() { return min(uFrame, 0); }
float h11(float x) { return hash1(vec3(x, SEED * 7.3, 3.1)); }
// Paint, as a person puts it on: streaky, thinner at the edges.
vec3 painted(vec3 c, vec3 p, float amount) { float n = fbm(p * vec3(5.0, 14.0, 5.0) + SEED * 9.0); float m = vnoise(p * vec3(26.0, 60.0, 26.0)); return c * (1.0 + amount * ((n - 0.5) * 1.3 + (m - 0.5) * 0.45)); }

void flowers(vec3 p, vec3 b, float w) { // a window box, overflowing
  vec3 q = p - b; float box = sdBox(q, vec3(w, 0.028, 0.038), 0.01); put(box, lin(154.0, 92.0, 66.0));
  if (box > 0.25) { if (box - 0.08 < gD) gD = min(gD, box - 0.08); return; }
  float g = 9.0; for (int i = 0; i < 6; i++) { float f = float(i); vec3 c = vec3((f / 5.0 - 0.5) * w * 1.9, 0.045 + 0.022 * h11(f + b.y * 9.0), 0.015 * sin(f * 3.0)); g = min(g, length(q - c) - 0.036); }
  put(g + 0.010 * sin(q.x * 160.0) * sin(q.y * 150.0), lin(104.0, 142.0, 76.0));
  for (int i = 0; i < 7; i++) { float f = float(i); vec3 c = vec3((f / 6.0 - 0.5) * w * 2.0, 0.062 + 0.040 * h11(f * 2.0 + b.x * 5.0), 0.036 + 0.012 * cos(f * 2.0)); float k = h11(f * 5.1 + b.y); put(length(q - c) - 0.019, k < 0.5 ? lin(224.0, 62.0, 92.0) : k < 0.8 ? lin(250.0, 176.0, 184.0) : lin(252.0, 214.0, 110.0)); }
}

#if THING == 1 // ------------------------------------------------- a house
#ifndef H_SIZE
#define H_SIZE vec3(1.0, 1.7, 0.8)
#endif
#ifndef H_WALL
#define H_WALL vec3(240.0, 160.0, 160.0)
#endif
#ifndef H_TRIM
#define H_TRIM vec3(80.0, 130.0, 110.0)
#endif
#ifndef H_ROOF
#define H_ROOF 0
#endif
#ifndef H_COLS
#define H_COLS 2
#endif
#ifndef H_ROWS
#define H_ROWS 3
#endif
#ifndef H_SHOP
#define H_SHOP 0
#endif
#ifndef H_SHOPC
#define H_SHOPC vec3(200.0, 52.0, 70.0)
#endif
#ifndef H_EXTRA
#define H_EXTRA 0
#endif
void window(vec3 p, vec3 c, float id, bool open) {
  vec3 q = p - c; float b = sdBox(q, vec3(0.30, 0.24, 0.12), 0.0); if (b > 0.12) { gD = min(gD, b); return; }
  vec3 trim = lin(H_TRIM.x, H_TRIM.y, H_TRIM.z);
  float hole = max(sdBox(q - vec3(0, -0.02, 0), vec3(0.085, 0.125, 0.05), 0.004), 0.0); vec2 a = vec2(q.x, q.y - 0.10); float arch = max(length(a) - 0.085, abs(q.z) - 0.05);
  float glass = min(sdBox(q - vec3(0, -0.02, -0.035), vec3(0.082, 0.122, 0.006), 0.0), max(length(a) - 0.082, abs(q.z + 0.035) - 0.006));
  float lit = h11(id * 3.7) < 0.72 ? 0.45 + 0.55 * h11(id * 9.1) : 0.0; float curtain = smoothstep(0.02, 0.07, abs(q.x) + 0.02 * sin(q.y * 60.0));
  take(glass, mix(lin(66.0, 88.0, 104.0), lin(236.0, 224.0, 206.0), curtain * 0.75), 0.0, 0.55, lit * (0.75 + 0.25 * curtain), 0.0);
  float fr = max(abs(max(abs(q.x) - 0.088, abs(q.y + 0.02) - 0.128)) - 0.010, abs(q.z + 0.006) - 0.018); fr = min(fr, max(abs(length(a) - 0.088) - 0.010, max(abs(q.z + 0.006) - 0.018, -a.y))); fr = min(fr, max(min(abs(q.x), abs(q.y - 0.0)) - 0.0065, max(max(abs(q.x) - 0.085, abs(q.y + 0.02) - 0.125), abs(q.z + 0.022) - 0.008)));
  put(fr, lin(250.0, 243.0, 230.0));
  vec3 s = vec3(abs(q.x), q.yz) - vec3(0.150, -0.005, 0.022); s.xz *= rot(open ? 0.30 : 0.10); float sh = sdBox(s, vec3(0.050, 0.140, 0.011), 0.004); sh += 0.004 * abs(sin(q.y * 105.0)) * step(abs(s.x), 0.036) * step(abs(s.y), 0.122);
  put(sh, painted(trim, p, 0.22)); put(sdBox(q - vec3(0, -0.158, 0.014), vec3(0.118, 0.013, 0.032), 0.005), lin(244.0, 232.0, 214.0));
}
void build(vec3 p) {
  vec3 S = H_SIZE; vec3 half_ = S * 0.5; vec3 w = p + 0.018 * vnoise3(p * 2.6 + SEED) + 0.006 * vnoise3(p * 11.0); vec3 wallc = lin(H_WALL.x, H_WALL.y, H_WALL.z);
  vec3 q = w - vec3(0, half_.y, 0); float wall = sdBox(q, half_, 0.022) + 0.0035 * fbm(p * 34.0);
  float zf = half_.z; float ground = H_SHOP == 1 ? 0.62 : 0.52; float stepY = (S.y - ground - 0.10) / float(H_ROWS);
  // Cut the windows and the door out of the wall before anything is placed in them.
  float cx = S.x / float(H_COLS); float ix = clamp(floor(w.x / cx + (H_COLS % 2 == 0 ? 0.0 : 0.5)) + (H_COLS % 2 == 0 ? 0.5 : 0.0), -float(H_COLS - 1) * 0.5, float(H_COLS - 1) * 0.5); float iy = clamp(floor((w.y - ground) / stepY), 0.0, float(H_ROWS - 1));
  vec3 wc = vec3(ix * cx * 0.86, ground + (iy + 0.5) * stepY + 0.02, zf); vec3 k = w - wc; float hole = min(sdBox(k - vec3(0, -0.02, 0), vec3(0.085, 0.125, 0.045), 0.0), max(length(k.xy - vec2(0, 0.10)) - 0.085, abs(k.z) - 0.045));
  float dx = H_SHOP == 1 ? 0.0 : -S.x * 0.20; vec3 dq = w - vec3(dx, 0.0, zf);
#if H_SHOP == 1
  hole = min(hole, sdBox(dq - vec3(0, 0.23, 0), vec3(S.x * 0.40, 0.21, 0.08), 0.01));
#else
  hole = min(hole, min(sdBox(dq - vec3(0, 0.15, 0), vec3(0.10, 0.17, 0.05), 0.0), max(length(dq.xy - vec2(0, 0.31)) - 0.10, abs(dq.z) - 0.05)));
#endif
  wall = smax(wall, -hole, 0.012); float damp = smoothstep(0.35, 0.0, p.y + 0.12 * fbm(p * 5.0)); float worn = smoothstep(0.60, 0.72, fbm(p * 4.0 + SEED * 3.0)); vec3 wcol = painted(wallc, p, 0.16); wcol = mix(wcol, wcol * vec3(0.74, 0.70, 0.68), damp * 0.55); wcol = mix(wcol, lin(236.0, 214.0, 190.0), worn * 0.30);
  put(wall, wcol);
  window(w, wc, ix * 3.0 + iy * 7.0 + SEED, h11(ix + iy * 2.0) > 0.4); if (int(iy + ix + SEED) % 2 == 0) flowers(w, wc + vec3(0, -0.150, 0.062), 0.10);
#if H_SHOP == 1
  { vec3 g = dq - vec3(0, 0.23, -0.06); take(sdBox(g, vec3(S.x * 0.40, 0.21, 0.01), 0.0), lin(255.0, 232.0, 190.0), 0.0, 0.3, 0.95, 0.0); put(max(abs(mod(g.x + S.x * 0.40, S.x * 0.267) - 0.0) - 0.014, max(max(abs(g.y) - 0.21, abs(g.x) - S.x * 0.40), abs(g.z - 0.03) - 0.02)), lin(250.0, 240.0, 226.0));
    for (int i = 0; i < 5; i++) { float f = float(i); vec3 lp = g - vec3((f - 2.0) * S.x * 0.15, -0.125 + 0.02 * mod(f, 2.0), 0.045); take(sdEll(lp, vec3(0.056, 0.034, 0.030)) + 0.004 * sin(lp.x * 90.0), mod(f, 2.0) < 1.0 ? lin(206.0, 130.0, 70.0) : lin(232.0, 172.0, 104.0), 0.0, 0.1, 0.42, 0.0); }
    vec3 a = w - vec3(0, 0.52, zf); float sl = a.y + a.z * 0.62; float aw = max(abs(sl) - 0.012, max(abs(a.x) - S.x * 0.48, max(-a.z, a.z - 0.24))); float fr = max(abs(a.y + 0.185 + 0.018 * abs(sin(a.x * 3.14159 / (S.x * 0.08)))) - 0.030, max(abs(a.x) - S.x * 0.48, abs(a.z - 0.236) - 0.008)); float st = step(0.5, fract(a.x / (S.x * 0.16) + 0.25)); take(min(aw, fr), mix(lin(252.0, 244.0, 232.0), lin(H_SHOPC.x, H_SHOPC.y, H_SHOPC.z), st), 0.0, 0.0, 0.0, 0.35); }
#else
  { vec3 d = dq - vec3(0, 0, -0.03); float dr = min(sdBox(d - vec3(0, 0.155, 0), vec3(0.092, 0.155, 0.014), 0.004), max(length(d.xy - vec2(0, 0.31)) - 0.092, abs(d.z) - 0.014)); dr += 0.004 * smoothstep(0.004, 0.0, abs(mod(d.x + 0.10, 0.046) - 0.023)); vec3 tc = lin(H_TRIM.x, H_TRIM.y, H_TRIM.z); put(dr, painted(mix(tc, lin(150.0, 60.0, 50.0), 0.35), p, 0.25)); take(length(d - vec3(0.055, 0.16, 0.024)) - 0.011, lin(236.0, 190.0, 96.0), 0.0, 0.9, 0.0, 0.0); put(sdBox(dq - vec3(0, 0.012, 0.07), vec3(0.15, 0.024, 0.07), 0.008), lin(214.0, 200.0, 184.0)); }
#endif
  // Roofs.
  float tr = 0.0;
#if H_ROOF == 0 // hipped, with curved clay tiles
  { vec3 r = w - vec3(0, S.y, 0); vec2 e = half_.xz + 0.075; float slope = max((abs(r.x) - e.x) * 0.62, (abs(r.z) - e.y) * 0.62) + r.y * 0.80; bool side = (abs(r.x) - e.x) > (abs(r.z) - e.y); float u = side ? r.z : r.x; float v = r.y; float t = abs(fract(u * 9.0) - 0.5); float rf = max(slope, -r.y - 0.025) - 0.026 * sqrt(max(0.0, 1.0 - 4.0 * t * t)) - 0.012 * fract(-v * 9.0); rf = max(rf * 0.72, r.y - 0.36); float hue = hash1(vec3(floor(u * 9.0), floor(v * 9.0), SEED)); put(rf, mix(lin(196.0, 98.0, 64.0), lin(226.0, 142.0, 98.0), hue) * (0.86 + 0.2 * vnoise(p * 40.0))); }
  tr = 0.24;
#elif H_ROOF == 1 // gable facing us
  { vec3 r = w - vec3(0, S.y, 0); float g = max(max(abs(r.x) * 0.60 + r.y - half_.x * 0.60, abs(r.z) - half_.z + 0.01), -r.y - 0.05); put(g * 0.85, wcol); float ro = max(abs(abs(r.x) * 0.60 + r.y - half_.x * 0.60 - 0.035) - 0.022, max(abs(r.z) - half_.z - 0.07, abs(r.x) - half_.x - 0.085)); float t = abs(fract(r.z * 9.0) - 0.5); ro = ro * 0.80 - 0.016 * sqrt(max(0.0, 1.0 - 4.0 * t * t)) - 0.010 * fract(abs(r.x) * 9.0); float hue = hash1(vec3(floor(r.z * 9.0), floor(r.x * 9.0), SEED)); put(ro, mix(lin(196.0, 98.0, 64.0), lin(226.0, 142.0, 98.0), hue) * (0.86 + 0.2 * vnoise(p * 40.0))); vec3 o = r - vec3(0, 0.11, half_.z); take(max(length(o.xy) - 0.058, abs(o.z) - 0.012), lin(66.0, 88.0, 104.0), 0.0, 0.5, 0.8, 0.0); put(max(abs(length(o.xy) - 0.062) - 0.012, abs(o.z) - 0.022), lin(250.0, 243.0, 230.0)); }
  tr = 0.40;
#else // flat, with a parapet and somebody's plants
  { vec3 r = w - vec3(0, S.y, 0); float pa = max(sdBox(r - vec3(0, 0.05, 0), vec3(half_.x + 0.035, 0.075, half_.z + 0.035), 0.016), -sdBox(r - vec3(0, 0.10, 0), vec3(half_.x - 0.05, 0.08, half_.z - 0.05), 0.0)); put(pa, painted(mix(wallc, vec3(1.0), 0.45), p, 0.10)); flowers(w, vec3(S.x * 0.22, S.y + 0.150, half_.z - 0.03), 0.14); vec3 c = r - vec3(-S.x * 0.24, 0.16, half_.z - 0.12); put(sdCone(c, vec3(0), vec3(0, 0.10, 0), 0.045, 0.06), lin(196.0, 98.0, 64.0)); float bu = length(c - vec3(0, 0.20, 0)) - 0.095; put(bu + 0.022 * vnoise(p * 34.0), lin(112.0, 142.0, 84.0)); }
  tr = 0.10;
#endif
#if H_ROOF != 2
  { vec3 c = w - vec3(S.x * 0.24, S.y + tr * 0.72, -0.06); put(sdBox(c, vec3(0.055, 0.17, 0.055), 0.01), wcol * 0.94); put(sdBox(c - vec3(0, 0.18, 0), vec3(0.072, 0.018, 0.072), 0.006), lin(206.0, 112.0, 76.0)); }
#endif
#if H_EXTRA == 1 // a balcony for two chairs
  { vec3 b = w - vec3(0, ground + stepY * float(H_ROWS - 1) + 0.03, zf + 0.10); put(sdBox(b, vec3(S.x * 0.42, 0.018, 0.10), 0.006), lin(240.0, 230.0, 216.0)); float rail = max(abs(length(vec2(b.y - 0.17, b.z - 0.085)) - 0.0) - 0.010, abs(b.x) - S.x * 0.42); float bars = max(length(vec2(mod(b.x + 0.022, 0.044) - 0.022, b.z - 0.085)) - 0.0055, max(abs(b.x) - S.x * 0.42, abs(b.y - 0.085) - 0.085)); take(min(rail, bars), lin(74.0, 66.0, 70.0), 0.0, 0.3, 0.0, 0.0); }
#elif H_EXTRA == 2 // washing day
  { float ly = ground + stepY * 1.02; vec3 b = w - vec3(0, ly - 0.03 * (1.0 - pow(p.x / (S.x * 0.46), 2.0)), zf + 0.10); put(max(length(b.yz) - 0.005, abs(b.x) - S.x * 0.46), lin(230.0, 222.0, 210.0)); for (int i = 0; i < 4; i++) { float f = float(i); vec3 c = b - vec3((f - 1.5) * S.x * 0.20, -0.075 - 0.012 * h11(f), 0.006 * sin(b.y * 40.0 + f)); vec3 cl = i == 0 ? lin(250.0, 248.0, 242.0) : i == 1 ? lin(226.0, 92.0, 104.0) : i == 2 ? lin(140.0, 178.0, 204.0) : lin(248.0, 208.0, 120.0); take(sdBox(c, vec3(0.050 + 0.016 * h11(f * 3.0), 0.070 + 0.02 * h11(f * 7.0), 0.004), 0.003), cl, 0.0, 0.0, 0.0, 0.5); } }
#endif
}
float fuzzOf(vec3 p) { return 0.0; }
#endif

#if THING == 2 // -------------------------------------------- a lemon tree in a pot
float fuzzOf(vec3 p) { return 0.0; }
void leaves(vec3 p, vec3 c, float r, vec3 a, vec3 b) { vec3 q = p - c; float d = length(q) - r; if (d > 0.18) { gD = min(gD, d - 0.06); return; } vec3 g = p * 17.0; vec3 id = floor(g); float l = 9.0; float t = 0.0; for (int i = ZERO_(); i < 27; i++) { vec3 k = id + vec3(i % 3, (i / 3) % 3, i / 9) - 1.0; vec3 h = hash3(k + SEED); vec3 o = (g - k - h) / 17.0; o.xy *= rot(h.x * 6.0); o.yz *= rot(h.y * 6.0); float e = sdEll(o, vec3(0.046, 0.021, 0.006)); if (e < l) { l = e; t = h.z; } } put(max(l, d - 0.03), mix(a, b, t)); put(d + 0.07, a * 0.45); }
void build(vec3 p) {
  float pot = max(sdCone(p, vec3(0, -0.02, 0), vec3(0, 0.24, 0), 0.125, 0.185), abs(p.y - 0.12) - 0.12); pot = min(pot, max(length(p.xz) - 0.205, abs(p.y - 0.225) - 0.028)); put(pot, painted(lin(198.0, 104.0, 70.0), p, 0.2)); put(max(length(p.xz) - 0.17, abs(p.y - 0.215) - 0.012), lin(92.0, 66.0, 52.0));
  put(sdBez(p, vec3(0, 0.2, 0), vec3(0.05, 0.45, 0.02), vec3(-0.02, 0.72, 0), 0.027), lin(136.0, 100.0, 74.0));
  vec3 a = lin(66.0, 104.0, 58.0), b = lin(140.0, 164.0, 84.0); leaves(p, vec3(-0.02, 0.92, 0), 0.30, a, b); leaves(p, vec3(-0.20, 0.80, 0.06), 0.19, a, b); leaves(p, vec3(0.19, 0.82, 0.04), 0.20, a, b);
  for (int i = 0; i < 11; i++) { float f = float(i) * 2.4; float y = 0.68 + 0.42 * h11(f); vec3 c = vec3(cos(f) * 0.30 * (1.1 - abs(y - 0.88)), y, abs(sin(f)) * 0.27 + 0.05); vec3 q = p - c; float l = sdEll(q, vec3(0.040, 0.050, 0.040)); l = smin(l, length(q + vec3(0, 0.052, 0)) - 0.010, 0.02); take(l, lin(252.0, 206.0, 62.0), 0.0, 0.32, 0.0, 0.25); }
}
#elif THING == 3 // ------------------------------------------- a little sailing boat
#ifndef HULL
#define HULL vec3(196.0, 48.0, 66.0)
#endif
float fuzzOf(vec3 p) { return 0.0; }
void build(vec3 p) {
  vec3 q = p; float k = q.x / 0.58; float w = 0.21 * sqrt(max(0.0, 1.0 - k * k * (k > 0.0 ? 1.0 : 0.82))); float sheer = 0.15 + 0.07 * k * k; float hull = length(vec2(q.z / max(w, 0.02) * 0.20, min(q.y - sheer, 0.0) / 1.25)) - 0.20; hull = max(hull * 0.62, q.y - sheer); hull = max(hull, -(length(vec2(q.z / max(w - 0.03, 0.02) * 0.18, min(q.y - sheer, 0.0) / 0.9)) - 0.18) * 0.6); hull = max(hull, abs(q.x) - 0.575); vec3 hc = lin(HULL.x, HULL.y, HULL.z); float band = step(sheer - 0.052, q.y); put(hull * 0.8, mix(painted(hc, p, 0.16), lin(252.0, 244.0, 230.0), band));
  float deck = max(abs(q.y - sheer + 0.055) - 0.008, abs(q.z) - w * 0.92); deck = max(deck, abs(q.x) - 0.5); deck += 0.004 * smoothstep(0.006, 0.0, abs(mod(q.z + 0.03, 0.06) - 0.03)); put(deck, lin(196.0, 146.0, 100.0));
  put(sdCap(q, vec3(0.03, 0.08, 0), vec3(0.03, 1.12, 0), 0.0135), lin(170.0, 122.0, 82.0)); put(sdCap(q, vec3(0.03, 0.30, 0), vec3(-0.44, 0.27, 0.02), 0.011), lin(170.0, 122.0, 82.0));
  vec2 s = vec2(-(q.x - 0.015), q.y - 0.31); float main_ = max(max(-s.x, -s.y - s.x * 0.04), (s.x / 0.45 + s.y / 0.77 - 1.0) * 0.36); float bulge = 0.085 * sin(clamp(s.x / 0.42, 0.0, 1.0) * PI) * clamp(1.0 - s.y / 0.8, 0.0, 1.0); take(max(main_, abs(q.z - bulge) - 0.006) * 0.75, mix(lin(252.0, 246.0, 234.0), lin(HULL.x, HULL.y, HULL.z), step(0.5, fract(s.y * 3.2)) * step(s.y, 0.62) * 0.9), 0.0, 0.0, 0.0, 0.6);
  vec2 j = vec2(q.x - 0.055, q.y - 0.27); float jib = max(max(-j.x, -j.y), (j.x / 0.40 + j.y / 0.72 - 1.0) * 0.33); float bj = 0.06 * sin(clamp(j.x / 0.38, 0.0, 1.0) * PI) * clamp(1.0 - j.y / 0.75, 0.0, 1.0); take(max(jib, abs(q.z - bj) - 0.006) * 0.75, lin(252.0, 246.0, 234.0), 0.0, 0.0, 0.0, 0.6);
  vec3 f = q - vec3(-0.035, 1.10, 0); take(max(abs(f.z - 0.012 * sin(f.x * 40.0)) - 0.004, max(abs(f.x + 0.03) - 0.055, abs(f.y) - 0.030 + 0.3 * max(0.0, -f.x - 0.02))), lin(224.0, 62.0, 80.0), 0.0, 0.0, 0.0, 0.5);
}
#elif THING == 4 // ------------------------------------------- the gelato cart
float fuzzOf(vec3 p) { return 0.0; }
void build(vec3 p) {
  vec3 q = p - vec3(0, 0.36, 0); float box = sdBox(q, vec3(0.50, 0.17, 0.20), 0.03); vec3 c = mix(lin(252.0, 240.0, 222.0), lin(236.0, 130.0, 140.0), step(abs(q.y + 0.03), 0.045)); put(box, painted(c, p, 0.10)); put(sdBox(q - vec3(0, 0.185, 0), vec3(0.53, 0.018, 0.23), 0.01), lin(250.0, 244.0, 232.0));
  for (int i = 0; i < 2; i++) { vec3 w = p - vec3(i == 0 ? -0.31 : 0.31, 0.15, 0.20); float r = length(w.xy); float an = atan(w.y, w.x); float wh = max(abs(r - 0.135) - 0.014, abs(w.z) - 0.018); wh = min(wh, max(max(r - 0.13, abs(sin(an * 4.0)) * r - 0.009), abs(w.z) - 0.008)); wh = min(wh, max(r - 0.028, abs(w.z) - 0.024)); take(wh, lin(196.0, 48.0, 66.0), 0.0, 0.25, 0.0, 0.0); }
  for (int i = 0; i < 5; i++) { float f = float(i); vec3 s = p - vec3((f - 2.0) * 0.185, 0.575, 0.06); vec3 gc = i == 0 ? lin(240.0, 138.0, 150.0) : i == 1 ? lin(178.0, 200.0, 126.0) : i == 2 ? lin(252.0, 226.0, 150.0) : i == 3 ? lin(120.0, 74.0, 56.0) : lin(150.0, 184.0, 214.0); float m = sdEll(s, vec3(0.082, 0.070, 0.090)) + 0.014 * sin(s.y * 90.0 + s.x * 26.0); take(m, gc, 0.0, 0.16, 0.0, 0.25); }
  for (int i = 0; i < 4; i++) put(sdCap(p, vec3(i % 2 == 0 ? -0.48 : 0.48, 0.5, i < 2 ? 0.17 : -0.17), vec3(i % 2 == 0 ? -0.48 : 0.48, 1.02, i < 2 ? 0.17 : -0.17), 0.012), lin(236.0, 190.0, 106.0));
  vec3 a = p - vec3(0, 1.12, 0); float top = abs(a.y + 0.30 * length(a.z) * 1.0 - 0.02) - 0.012; top = max(top, max(abs(a.x) - 0.56, abs(a.z) - 0.31)) * 0.85; float fr = max(abs(a.y + 0.108 + 0.024 * abs(sin(a.x * PI / 0.112))) - 0.030, max(abs(a.x) - 0.56, abs(abs(a.z) - 0.305) - 0.008)); float st = step(0.5, fract(a.x / 0.224 + 0.25)); take(min(top, fr), mix(lin(252.0, 244.0, 232.0), lin(206.0, 48.0, 66.0), st), 0.0, 0.0, 0.0, 0.4);
  put(sdCap(p, vec3(0, 1.08, 0), vec3(0, 1.20, 0), 0.010), lin(236.0, 190.0, 106.0)); vec3 g = p - vec3(0, 1.145, 0); float cone = max(sdCone(g, vec3(0, 0.0, 0), vec3(0, 0.20, 0), 0.015, 0.085), -g.y) + 0.006 * sin((g.x + g.y) * 90.0) * sin((g.x - g.y) * 90.0); put(cone, lin(222.0, 162.0, 92.0)); take(length(g - vec3(0, 0.265, 0)) - 0.105 + 0.008 * sin(g.y * 70.0), lin(240.0, 138.0, 150.0), 0.0, 0.2, 0.0, 0.2); take(length(g - vec3(0.02, 0.385, 0.02)) - 0.032, lin(196.0, 30.0, 48.0), 0.0, 0.8, 0.0, 0.0);
}
#elif THING == 5 // ------------------------------------------- the harbour cat
float fuzzOf(vec3 p) { return 0.022; }
void build(vec3 p) {
  float d = sdEll(p - vec3(0, 0.15, 0), vec3(0.115, 0.165, 0.13)); d = smin(d, sdEll(p - vec3(0.0, 0.07, 0.02), vec3(0.145, 0.085, 0.15)), 0.06); vec3 h = p - vec3(-0.01, 0.355, 0.045); d = smin(d, sdEll(h, vec3(0.108, 0.092, 0.092)), 0.04); vec3 a = vec3(abs(h.x), h.yz); d = smin(d, sdCone(a, vec3(0.062, 0.055, 0), vec3(0.082, 0.128, -0.005), 0.034, 0.006), 0.015);
  d = smin(d, sdBez(p, vec3(0.10, 0.03, -0.02), vec3(0.32, 0.0, 0.10), vec3(0.17, 0.045, 0.20), 0.026), 0.03); vec3 l = vec3(abs(p.x), p.yz); d = smin(d, sdCap(l, vec3(0.045, 0.16, 0.10), vec3(0.045, 0.02, 0.145), 0.027), 0.02); float bib = smoothstep(0.075, 0.045, length((p.xy - vec2(0, 0.215)) * vec2(1.0, 0.7))) * step(0.02, p.z); take(d, mix(lin(52.0, 44.0, 48.0), lin(246.0, 240.0, 230.0), bib), 1.0, 0.0, 0.0, 0.0);
  take(length(a - vec3(0.040, 0.008, 0.085)) - 0.0165, lin(206.0, 190.0, 74.0), 0.0, 1.0, 0.25, 0.0); take(length((a - vec3(0.040, 0.008, 0.096)) * vec3(2.2, 1.0, 1.0)) - 0.0125, vec3(0.004), 0.0, 1.0, 0.0, 0.0); take(length(h - vec3(0, -0.020, 0.094)) - 0.009, lin(222.0, 130.0, 130.0), 0.0, 0.3, 0.0, 0.0); take(sdTorus((p - vec3(0, 0.275, 0.02)).xzy, 0.082, 0.011), lin(206.0, 48.0, 66.0), 0.0, 0.2, 0.0, 0.0);
}
#elif THING == 6 // ------------------------------------------- the lighthouse
float fuzzOf(vec3 p) { return 0.0; }
void build(vec3 p) {
  vec3 q = p + 0.010 * vnoise3(p * 4.0); float r = length(q.xz); float taper = mix(0.30, 0.185, clamp(q.y / 1.75, 0.0, 1.0)); float body = max(r - taper, abs(q.y - 0.875) - 0.875) * 0.95; float st = smoothstep(0.48, 0.52, abs(fract(q.y / 0.70 + 0.12) - 0.5) * 2.0 * 0.98); put(body + 0.003 * fbm(p * 30.0), painted(mix(lin(250.0, 242.0, 228.0), lin(206.0, 56.0, 66.0), st), p, 0.16));
  put(max(r - 0.265, abs(q.y - 1.77) - 0.022), lin(74.0, 66.0, 70.0)); float an = atan(q.z, q.x); put(max(max(abs(r - 0.250) - 0.007, abs(q.y - 1.85) - 0.07), min(abs(q.y - 1.915) - 0.008, abs(sin(an * 8.0)) * r - 0.007)), lin(74.0, 66.0, 70.0));
  take(max(r - 0.105, abs(q.y - 1.95) - 0.13), lin(255.0, 236.0, 180.0), 0.0, 0.6, 1.0, 0.3); put(max(max(r - 0.125, abs(q.y - 1.95) - 0.13), abs(sin(an * 3.0)) * r - 0.010), lin(74.0, 66.0, 70.0)); put(max(sdCone(q, vec3(0, 2.06, 0), vec3(0, 2.26, 0), 0.17, 0.02), 2.075 - q.y), lin(206.0, 56.0, 66.0)); take(length(q - vec3(0, 2.29, 0)) - 0.028, lin(236.0, 190.0, 106.0), 0.0, 0.8, 0.0, 0.0);
  vec3 d = q - vec3(0, 0.14, 0.285); put(min(sdBox(d, vec3(0.062, 0.12, 0.02), 0.004), max(length(d.xy - vec2(0, 0.12)) - 0.062, abs(d.z) - 0.02)), lin(120.0, 78.0, 58.0)); for (int i = 0; i < 2; i++) { vec3 w = q - vec3(0.02, 0.72 + float(i) * 0.52, 0.262 - float(i) * 0.036); take(min(sdBox(w, vec3(0.030, 0.050, 0.012), 0.0), length((w - vec3(0, 0.05, 0)) * vec3(1, 1, 2)) - 0.030), lin(80.0, 96.0, 108.0), 0.0, 0.5, 0.85, 0.0); }
}
#elif THING == 7 // ------------------------------------------- the church with the late bell
float fuzzOf(vec3 p) { return 0.0; }
void build(vec3 p) {
  vec3 w = p + 0.014 * vnoise3(p * 2.6); vec3 cream = lin(246.0, 230.0, 200.0), warm = lin(236.0, 204.0, 158.0);
  vec3 n = w - vec3(-0.30, 0, 0.05); float nave = sdBox(n - vec3(0, 0.46, 0), vec3(0.46, 0.46, 0.42), 0.02); nave = min(nave, max(max(abs(n.x) * 0.62 + n.y - 1.205, abs(n.z) - 0.42), 0.86 - n.y) * 0.85); put(nave, painted(cream, p, 0.13)); float ro = max(abs(abs(n.x) * 0.62 + n.y - 1.235) - 0.020, max(abs(n.z) - 0.47, abs(n.x) - 0.54)); float t = abs(fract(n.z * 9.0) - 0.5); put(ro * 0.82 - 0.014 * sqrt(max(0.0, 1.0 - 4.0 * t * t)), mix(lin(196.0, 98.0, 64.0), lin(226.0, 142.0, 98.0), hash1(floor(n * 9.0))));
  vec3 d = n - vec3(0, 0.24, 0.42); float dr = min(sdBox(d, vec3(0.115, 0.22, 0.012), 0.0), max(length(d.xy - vec2(0, 0.22)) - 0.115, abs(d.z) - 0.012)); put(dr, painted(lin(132.0, 70.0, 52.0), p, 0.2)); float fr = max(abs(min(max(abs(d.x) - 0.13, abs(d.y) - 0.23), length(d.xy - vec2(0, 0.22)) - 0.13)) - 0.014, abs(d.z) - 0.026); put(fr, lin(252.0, 244.0, 230.0)); vec3 o = n - vec3(0, 0.80, 0.42); float ow = length(o.xy); take(max(ow - 0.098, abs(o.z) - 0.010), ow < 0.032 ? lin(230.0, 90.0, 90.0) : (fract(atan(o.y, o.x) * 0.955) < 0.5 ? lin(96.0, 150.0, 186.0) : lin(246.0, 190.0, 96.0)), 0.0, 0.5, 0.95, 0.0); put(max(abs(ow - 0.105) - 0.015, abs(o.z) - 0.024), lin(252.0, 244.0, 230.0));
  vec3 b = w - vec3(0.42, 0, -0.10); float tw = sdBox(b - vec3(0, 0.98, 0), vec3(0.215, 0.98, 0.215), 0.016); vec3 k = b - vec3(0, 1.62, 0); float arch = min(sdBox(k, vec3(0.105, 0.17, 0.40), 0.0), max(length(k.xy - vec2(0, 0.17)) - 0.105, abs(k.z) - 0.40)); float arch2 = min(sdBox(k, vec3(0.40, 0.17, 0.105), 0.0), max(length(k.zy - vec2(0, 0.17)) - 0.105, abs(k.x) - 0.40)); put(smax(tw, -min(arch, arch2), 0.01), painted(warm, p, 0.14)); put(sdBox(b - vec3(0, 1.36, 0), vec3(0.24, 0.022, 0.24), 0.008), lin(252.0, 244.0, 230.0)); put(sdBox(b - vec3(0, 1.965, 0), vec3(0.25, 0.026, 0.25), 0.008), lin(252.0, 244.0, 230.0));
  vec3 bl = k - vec3(0.012, 0.05, 0); float bell = max(sdCone(bl, vec3(0, -0.075, 0), vec3(0, 0.085, 0), 0.088, 0.042), -bl.y - 0.075); take(min(bell, length(bl + vec3(0, 0.088, 0)) - 0.020), lin(206.0, 152.0, 74.0), 0.0, 0.85, 0.0, 0.0); vec3 r = b - vec3(0, 1.99, 0); float py = max(max(abs(r.x), abs(r.z)) * 0.90 + r.y * 0.52 - 0.235, -r.y) * 0.8; put(py, mix(lin(196.0, 98.0, 64.0), lin(222.0, 134.0, 92.0), vnoise(p * 24.0))); vec3 c = r - vec3(0, 0.56, 0); take(min(sdCap(c, vec3(0, -0.12, 0), vec3(0, 0.10, 0), 0.010), sdCap(c, vec3(-0.05, 0.035, 0), vec3(0.05, 0.035, 0), 0.010)), lin(214.0, 170.0, 92.0), 0.0, 0.7, 0.0, 0.0);
}
#elif THING == 8 // ------------------------------------------- shade for two
float fuzzOf(vec3 p) { return 0.0; }
void build(vec3 p) {
  vec3 q = p; q.xy *= rot(0.14); put(sdCap(q, vec3(0), vec3(0, 0.80, 0), 0.013), lin(240.0, 224.0, 198.0)); vec3 u = q - vec3(0, 0.62, 0); float r = length(u.xz); float an = atan(u.z, u.x); float seg = abs(fract(an * 8.0 / 6.2832) - 0.5); float dome = abs(length(vec3(u.x, u.y * 1.75, u.z)) - 0.44 + 0.020 * (0.5 - seg) * smoothstep(0.1, 0.44, r)) - 0.009; dome = max(dome * 0.62, -u.y - 0.012 * abs(sin(an * 16.0)) + 0.004); float st = step(0.5, fract(an * 4.0 / 6.2832 + 0.12)); take(dome, mix(lin(252.0, 244.0, 230.0), lin(214.0, 62.0, 78.0), st), 0.0, 0.0, 0.0, 0.55); take(length(u - vec3(0, 0.275, 0)) - 0.024, lin(236.0, 190.0, 106.0), 0.0, 0.7, 0.0, 0.0);
  for (int i = 0; i < 2; i++) { vec3 c = p - vec3(i == 0 ? -0.25 : 0.27, 0.0, 0.20); c.xz *= rot(i == 0 ? 0.30 : -0.22); vec3 s = c - vec3(0, 0.15, 0); s.yz *= rot(-0.62); float cloth = max(abs(s.y + 0.045 * cos(s.z * 5.0)) - 0.006, max(abs(s.x) - 0.095, abs(s.z) - 0.21)); take(cloth * 0.9, mix(lin(252.0, 244.0, 230.0), i == 0 ? lin(98.0, 150.0, 184.0) : lin(236.0, 176.0, 84.0), step(0.5, fract(s.x * 16.0))), 0.0, 0.0, 0.0, 0.4); vec3 l = vec3(abs(c.x) - 0.105, c.yz); put(min(sdCap(l, vec3(0, 0.0, 0.16), vec3(0, 0.30, -0.16), 0.010), sdCap(l, vec3(0, 0.0, -0.13), vec3(0, 0.20, 0.13), 0.010)), lin(196.0, 146.0, 100.0)); }
}
#elif THING == 9 // ------------------------------------------- the Ferris wheel: 91 wheel, 92 stand, 93 cabin
#ifndef BIT
#define BIT 1
#endif
#ifndef CABIN
#define CABIN vec3(214.0, 62.0, 78.0)
#endif
float fuzzOf(vec3 p) { return 0.0; }
void build(vec3 p) {
#if BIT == 1
  vec3 q = p - vec3(0, 1.1, 0); float r = length(q.xy); float an = atan(q.y, q.x); float a = abs(q.z) - 0.075; float rim = min(length(vec2(r - 0.92, a)) - 0.016, length(vec2(r - 0.70, a)) - 0.011); float sp = max(length(vec2(abs(sin(an * 4.0)) * r * 0.25 * 1.0, a)) - 0.0105, r - 0.92); float zig = abs(fract(an * 16.0 / 6.2832) - 0.5) * 2.0; float lat = max(length(vec2((r - mix(0.70, 0.92, zig)) * 0.62, a)) - 0.008, abs(r - 0.81) - 0.11); put(min(rim, min(sp, lat)) * 0.85, lin(248.0, 236.0, 218.0)); take(max(r - 0.075, abs(q.z) - 0.11), lin(214.0, 62.0, 78.0), 0.0, 0.3, 0.0, 0.0);
  for (int i = 0; i < 16; i++) { float f = float(i) * 0.3927; take(length(q - vec3(cos(f) * 0.92, sin(f) * 0.92, 0.095)) - 0.022, lin(255.0, 226.0, 160.0), 0.0, 0.4, 1.0, 0.0); }
#elif BIT == 2
  vec3 a = vec3(p.xy, abs(p.z)); float d = min(sdCap(a, vec3(0, 1.1, 0.12), vec3(-0.50, 0, 0.24), 0.028), sdCap(a, vec3(0, 1.1, 0.12), vec3(0.50, 0, 0.24), 0.028)); d = min(d, sdCap(a, vec3(-0.27, 0.50, 0.18), vec3(0.27, 0.50, 0.18), 0.017)); put(d, painted(lin(196.0, 214.0, 214.0), p, 0.12)); put(sdBox(p - vec3(0, 0.03, 0), vec3(0.66, 0.04, 0.32), 0.012), lin(222.0, 202.0, 176.0));
#else
  vec3 q = p - vec3(0, 0.16, 0); vec3 c = lin(CABIN.x, CABIN.y, CABIN.z); float tub = max(sdEll(q - vec3(0, 0.02, 0), vec3(0.135, 0.13, 0.115)), q.y - 0.02); put(tub, painted(c, p, 0.12)); put(max(abs(length(q.xz * vec2(0.86, 1.0)) - 0.112) - 0.009, abs(q.y - 0.022) - 0.010), lin(252.0, 244.0, 230.0)); vec3 t = q - vec3(0, 0.165, 0); take(max(sdEll(t, vec3(0.150, 0.075, 0.13)), -t.y), mix(lin(252.0, 244.0, 230.0), c, step(0.5, fract(atan(t.z, t.x) * 1.273))), 0.0, 0.0, 0.0, 0.4); put(min(sdCap(vec3(abs(q.x), q.yz), vec3(0.105, 0.02, 0), vec3(0.105, 0.17, 0), 0.007), sdCap(q, vec3(0, 0.23, 0), vec3(0, 0.29, 0), 0.010)), lin(240.0, 224.0, 198.0)); take(sdEll(q - vec3(0, 0.03, 0), vec3(0.08, 0.02, 0.07)), lin(255.0, 220.0, 150.0), 0.0, 0.0, 0.9, 0.0);
#endif
}
#elif THING == 10 // ------------------------------------------ the hot-air balloon
float fuzzOf(vec3 p) { return 0.0; }
void build(vec3 p) {
  vec3 q = p - vec3(0, 1.02, 0); float an = atan(q.z, q.x); float r = length(q.xz); float seg = abs(fract(an * 12.0 / 6.2832) - 0.5); float d = sdEll(q, vec3(0.50, 0.54, 0.50)); d = smin(d, sdCone(q, vec3(0, -0.30, 0), vec3(0, -0.60, 0), 0.35, 0.13), 0.16); d += 0.018 * (0.5 - seg) * smoothstep(0.04, 0.3, r); d = max(d, -q.y - 0.60); d = max(d, -(d + 0.02)); float k = floor(an * 12.0 / 6.2832); vec3 c = mod(k, 2.0) < 1.0 ? lin(214.0, 62.0, 78.0) : lin(252.0, 242.0, 224.0); if (abs(q.y - 0.02) < 0.075) c = lin(246.0, 196.0, 100.0); vec2 hp = vec2(q.x, q.y + 0.10) / 0.24; if (q.z > 0.0 && heart2(hp) < 0.0) c = lin(252.0, 246.0, 234.0); if (q.z > 0.0 && heart2((hp - vec2(0, 0.09)) / 0.80) < 0.0) c = lin(196.0, 34.0, 56.0); take(d * 0.85, painted(c, p, 0.08), 0.0, 0.10, 0.32, 0.45);
  vec3 b = p - vec3(0, 0.16, 0); float bk = sdBox(b, vec3(0.095, 0.075, 0.085), 0.02) + 0.006 * sin(b.x * 130.0 + step(0.5, fract(b.y * 20.0)) * 3.14) * 1.0; put(max(bk, -sdBox(b - vec3(0, 0.05, 0), vec3(0.075, 0.075, 0.065), 0.01)), lin(188.0, 134.0, 84.0)); vec3 a = vec3(abs(b.x), b.y, abs(b.z)); put(sdCap(a, vec3(0.085, 0.07, 0.075), vec3(0.095, 0.29, 0.085), 0.0055), lin(120.0, 92.0, 72.0));
}
#elif THING == 11 // ------------------------------------------ a street lamp
float fuzzOf(vec3 p) { return 0.0; }
void build(vec3 p) {
  vec3 ir = lin(64.0, 58.0, 62.0); float r = length(p.xz); float d = max(r - mix(0.030, 0.017, clamp(p.y / 0.9, 0.0, 1.0)), abs(p.y - 0.46) - 0.46); d = min(d, max(r - 0.075 + p.y * 0.5, abs(p.y - 0.04) - 0.04)); d = min(d, sdTorus((p - vec3(0, 0.24, 0)).xzy, 0.022, 0.014)); take(d, ir, 0.0, 0.3, 0.0, 0.0); vec3 l = p - vec3(0, 1.03, 0); float w = mix(0.048, 0.080, clamp((l.y + 0.10) / 0.2, 0.0, 1.0)); take(max(max(abs(l.x), abs(l.z)) - w, abs(l.y) - 0.10), lin(255.0, 226.0, 160.0), 0.0, 0.4, 1.0, 0.3); vec3 al = vec3(abs(l.x), l.y, abs(l.z)); float fr = min(sdCap(al, vec3(0.050, -0.10, 0.050), vec3(0.082, 0.10, 0.082), 0.0075), max(max(abs(l.x), abs(l.z)) - 0.060, abs(l.y + 0.105) - 0.010)); take(fr, ir, 0.0, 0.3, 0.0, 0.0); vec3 t = l - vec3(0, 0.10, 0); take(max(max(abs(t.x), abs(t.z)) + t.y * 0.9 - 0.105, -t.y) * 0.75, ir, 0.0, 0.3, 0.0, 0.0); take(length(t - vec3(0, 0.125, 0)) - 0.016, ir, 0.0, 0.3, 0.0, 0.0);
}
#elif THING == 12 // ------------------------------------------ a cypress
float fuzzOf(vec3 p) { return 0.035; }
void build(vec3 p) { put(sdCap(p, vec3(0), vec3(0, 0.25, 0), 0.032), lin(118.0, 86.0, 66.0)); float y = clamp((p.y - 0.14) / 1.36, 0.0, 1.0); float w = 0.19 * pow(sin(pow(y, 0.62) * PI), 0.8) + 0.004; float an = atan(p.z, p.x); float d = (length(p.xz) - w * (1.0 + 0.10 * sin(an * 5.0 + p.y * 7.0))) * 0.72; d = max(d, max(0.12 - p.y, p.y - 1.52)); d -= 0.028 * fbm(p * vec3(18.0, 8.0, 18.0)); take(d, mix(lin(58.0, 86.0, 62.0), lin(116.0, 138.0, 80.0), fbm(p * vec3(12.0, 5.0, 12.0)) * 1.1), 1.0, 0.0, 0.0, 0.0); }
#elif THING == 13 // ------------------------------------------ hills, flocked like a model railway
#ifndef HILL
#define HILL 1
#endif
float fuzzOf(vec3 p) { return 0.028; }
float hillY(vec2 q) {
#if HILL == 1
  return 1.55 * exp(-pow((q.x + 2.6) / 1.35, 2.0) - pow((q.y + 0.6) / 1.3, 2.0)) + 1.10 * exp(-pow((q.x + 0.9) / 1.25, 2.0) - pow((q.y + 0.2) / 1.2, 2.0));
#elif HILL == 2
  return 1.62 * exp(-pow((q.x - 2.3) / 1.40, 2.0) - pow((q.y + 0.6) / 1.3, 2.0)) + 1.15 * exp(-pow((q.x - 0.4) / 1.30, 2.0) - pow((q.y + 0.2) / 1.2, 2.0));
#else
  return 1.15 * exp(-pow((q.x + 2.0) / 1.5, 2.0)) + 1.45 * exp(-pow((q.x - 2.4) / 1.7, 2.0)) + 0.70 * exp(-pow((q.x - 0.2) / 1.2, 2.0));
#endif
}
void build(vec3 p) {
  float H = hillY(p.xz) - 0.02; float step_ = 0.0;
#if HILL != 3
  float tr = 0.30; float k = H / tr; H = mix(H, (floor(k) + smoothstep(0.30, 0.95, fract(k))) * tr, 0.55);
#endif
  H += 0.035 * (fbm(p * 3.0) - 0.5); float d = (p.y - H) * 0.52; d = max(d, -p.y - 0.4); d = max(d, abs(p.z) - 1.8); vec3 g = mix(lin(116.0, 134.0, 78.0), lin(176.0, 178.0, 108.0), fbm(p * 2.2) * 1.15);
#if HILL == 3
  g = mix(lin(134.0, 156.0, 132.0), lin(170.0, 184.0, 156.0), fbm(p * 1.6));
#endif
  float path = smoothstep(0.075, 0.045, abs(p.x * 0.34 + 0.55 * sin(p.y * 4.2 + float(HILL) * 1.7) + (HILL == 1 ? 0.62 : -0.40))); g = mix(g, lin(222.0, 196.0, 154.0), path * (HILL == 3 ? 0.0 : 0.85)); take(d, g, path > 0.4 ? 0.2 : 1.0, 0.0, 0.0, 0.0);
#if HILL != 3
  vec3 c = floor(p * vec3(2.6, 0.0, 2.6)); for (int i = ZERO_(); i < 9; i++) { vec3 k2 = c + vec3(i % 3 - 1, 0, i / 3 - 1); vec3 h = hash3(k2 + 17.0); vec2 o = (k2.xz + h.xy) / 2.6; float r = 0.055 + 0.085 * h.z; if (h.z > 0.42) { float hy = hillY(o); if (hy > 0.22) take((length(p - vec3(o.x, hy + r * 0.4, o.y)) - r + 0.02 * vnoise(p * 22.0)) * 0.8, h.x < 0.22 ? mix(lin(206.0, 74.0, 118.0), lin(232.0, 130.0, 156.0), vnoise(p * 30.0)) : mix(lin(78.0, 106.0, 64.0), lin(136.0, 152.0, 84.0), h.y), 1.0, 0.0, 0.0, 0.0); } }
#endif
}
#elif THING == 14 // ------------------------------------------ the quay, block by block
float fuzzOf(vec3 p) { return 0.0; }
void build(vec3 p) {
  vec3 q = p + 0.01 * vnoise3(p * 5.0); float row = floor(q.y / 0.115); float sh = hash1(vec3(row, 5.0, 2.0)) * 0.4; float len = 0.34; float col = floor((q.x + sh) / len); vec3 h = hash3(vec3(row, col, 9.0)); vec2 cell = vec2(mod(q.x + sh, len) - len * 0.5, mod(q.y, 0.115) - 0.0575); vec3 b = vec3(cell, q.z + 0.5 - 0.012 * h.x); float d = sdBox(b, vec3(len * 0.5 - 0.007, 0.0515, 0.5), 0.014) + 0.005 * fbm(p * 26.0); d = max(d, q.y - 0.345); d = min(d, max(max(q.y - 0.338, q.z - 0.0), -q.z - 1.0) + 0.02); vec3 c = mix(lin(206.0, 180.0, 146.0), lin(176.0, 152.0, 128.0), h.y) * (0.86 + 0.24 * fbm(p * 16.0)); float moss = smoothstep(0.16, 0.0, q.y + 0.10 * fbm(p * 7.0) - 0.03); c = mix(c, lin(96.0, 112.0, 70.0), moss * 0.8); put(d * 0.8, c);
  float sl = 0.62; float sc = floor(q.x / sl); vec3 s = vec3(mod(q.x, sl) - sl * 0.5, q.y - 0.375, q.z + 0.46); put(sdBox(s, vec3(sl * 0.5 - 0.005, 0.034, 0.52), 0.012) + 0.003 * fbm(p * 30.0), mix(lin(236.0, 218.0, 190.0), lin(222.0, 198.0, 166.0), hash1(vec3(sc, 3.0, 1.0))) * (0.90 + 0.16 * fbm(p * 12.0))); vec3 m = vec3(mod(p.x + 0.8, 1.86) - 0.93, p.y - 0.20, p.z - 0.03); take(sdTorus(m, 0.042, 0.010), lin(92.0, 74.0, 66.0), 0.0, 0.4, 0.0, 0.0); vec3 bo = vec3(mod(p.x + 0.2, 2.48) - 1.24, p.y - 0.41, p.z + 0.12); take(smin(sdCyl(bo - vec3(0, 0.05, 0), 0.06, 0.036, 0.01), sdCyl(bo - vec3(0, 0.115, 0), 0.016, 0.054, 0.012), 0.02), lin(74.0, 66.0, 70.0), 0.0, 0.35, 0.0, 0.0);
}
#elif THING == 15 // ------------------------------------------ a cloud of carded wool
float fuzzOf(vec3 p) { return 0.17; }
void build(vec3 p) { float d = 9.0; for (int i = 0; i < 7; i++) { float f = float(i); vec3 c = vec3((f - 3.0) * 0.27 + 0.10 * (h11(f) - 0.5), 0.24 + 0.16 * h11(f * 3.0) * (1.0 - abs(f - 3.0) / 3.6), 0.14 * (h11(f * 5.0) - 0.5)); d = smin(d, length((p - c) * vec3(1.0, 1.12, 1.0)) - (0.15 + 0.13 * h11(f * 7.0)) * (1.15 - abs(f - 3.0) / 5.0), 0.16); } d = smax(d, -(p.y - 0.06), 0.10); d += 0.03 * (fbm(p * 7.0) - 0.5); take(d, vec3(0.93, 0.92, 0.91), 1.0, 0.0, 0.0, 0.55); }
#elif THING == 16 // ------------------------------------------ a felt moon with a stitched smile
float fuzzOf(vec3 p) { return 0.035; }
void build(vec3 p) { vec3 q = p - vec3(0, 0.6, 0); float d = length(q) - 0.56; float cut = length(q - vec3(0.34, 0.16, 0.0)) - 0.47; vec3 u = q; d = smax(max(d, abs(q.z) - 0.20), -cut, 0.06); d = smax(d, abs(q.z) - 0.17 + 0.12 * smoothstep(0.35, 0.58, length(q)), 0.06); take(d, mix(vec3(0.95, 0.83, 0.52), vec3(0.98, 0.90, 0.66), fbm(p * 5.0)), 1.0, 0.0, 0.55, 0.0); }
#elif THING == 17 // ------------------------------------------ a felt sun
float fuzzOf(vec3 p) { return 0.040; }
void build(vec3 p) { vec3 q = p - vec3(0, 0.6, 0); float d = sdEll(q, vec3(0.56, 0.56, 0.20)) + 0.012 * (fbm(p * 6.0) - 0.5); take(d, mix(vec3(0.98, 0.80, 0.38), vec3(1.0, 0.90, 0.58), fbm(p * 4.0)), 1.0, 0.0, 0.9, 0.0); }
#elif THING == 19 // ------------------------------------------ a striped mooring pole
float fuzzOf(vec3 p) { return 0.0; }
void build(vec3 p) { float r = length(p.xz); float d = max(r - 0.055, abs(p.y - 0.45) - 0.75); float s = step(0.5, fract(p.y * 2.6 + atan(p.z, p.x) / 6.2832)); vec3 c = mix(lin(250.0, 242.0, 228.0), lin(196.0, 48.0, 66.0), s); c = mix(c, lin(96.0, 112.0, 70.0), smoothstep(0.12, 0.0, p.y + 0.06 * fbm(p * 12.0)) * 0.75); put(d, painted(c, p, 0.18)); take(sdEll(p - vec3(0, 1.235, 0), vec3(0.068, 0.062, 0.068)), lin(236.0, 184.0, 92.0), 0.0, 0.75, 0.0, 0.0); put(max(r - 0.066, abs(p.y - 1.185) - 0.016), lin(236.0, 184.0, 92.0)); }
#elif THING == 20 // ------------------------------------------ the swim ring kept for someone
float fuzzOf(vec3 p) { return 0.0; }
void build(vec3 p) { vec3 q = p - vec3(0, 0.10, 0); float an = atan(q.z, q.x); float R = 0.86, r = 0.34; float d = length(vec2(length(q.xz) - R, q.y)) - r; float seam = abs(fract(an * 8.0 / 6.2832) - 0.5); d += 0.012 * smoothstep(0.04, 0.0, 0.5 - seam); float k = mod(floor(an * 8.0 / 6.2832), 2.0); take(d, k < 1.0 ? lin(250.0, 240.0, 226.0) : lin(222.0, 82.0, 96.0), 0.0, 0.55, 0.0, 0.25); vec3 v = q - vec3(-0.45, 0.30, 0.74); take(sdCap(v, vec3(0), vec3(-0.04, 0.10, 0.03), 0.030), lin(250.0, 240.0, 226.0), 0.0, 0.4, 0.0, 0.0); vec3 t = q - vec3(0.60, 0.06, 1.235); t.yz *= rot(-0.32); t.xy *= rot(-0.12); put(sdBox(t, vec3(0.17, 0.10, 0.008), 0.004) , lin(248.0, 236.0, 212.0)); vec2 hp = vec2(t.x, t.y + 0.045) / 0.095; put(max(heart2(hp) * 0.095, abs(t.z - 0.009) - 0.003), lin(196.0, 48.0, 66.0)); put(sdBez(q, vec3(0.62, 0.345, 0.70), vec3(0.62, 0.33, 1.14), vec3(0.60, 0.13, 1.215), 0.007), lin(170.0, 122.0, 82.0)); }
#endif

vec2 field(vec3 p) { gD = 9.0; build(p); return vec2(gD * 0.86, gM.fuzz > 0.0 && gD < 0.25 ? fuzzOf(p) : 0.0); }
Mat matter(vec3 p, vec3 n, out float show) { gD = 9.0; build(p); show = smoothstep(-0.30, -0.02, p.y); Mat m = gM; return m; }
