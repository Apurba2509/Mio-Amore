// ---------------------------------------------------------------------------
// Keepsakes: the small things you send, open and press. Each one sits around
// the origin, about two units wide.
// ---------------------------------------------------------------------------
#ifndef THING
#define THING 0
#endif
#ifndef SEED
#define SEED 1.0
#endif
float gD; Mat gM;
// Light passes through glass on its way to other things.
bool gThrough = false;
#define HAS_GLASS 1
void take(float d, vec3 col, float fuzz, float gloss, float glow, float thin) { if (gThrough && thin > 1.5) return; if (d < gD) { gD = d; gM.col = col; gM.fuzz = fuzz; gM.gloss = gloss; gM.glow = glow; gM.thin = thin; } }
void put(float d, vec3 col) { take(d, col, 0.0, 0.0, 0.0, 0.0); }
vec3 lin(float r, float g, float b) { return pow(vec3(r, g, b) / 255.0, vec3(2.2)); }
int ZERO_() { return min(uFrame, 0); }
float h11(float x) { return hash1(vec3(x, SEED * 7.3, 3.1)); }
// Paint, as a person puts it on: streaky, thinner at the edges.
vec3 painted(vec3 c, vec3 p, float amount) { float n = fbm(p * vec3(5.0, 14.0, 5.0) + SEED * 9.0); float m = vnoise(p * vec3(26.0, 60.0, 26.0)); return c * (1.0 + amount * ((n - 0.5) * 1.3 + (m - 0.5) * 0.45)); }


const float GLASS = 2.0;
float arc3(vec2 p, vec2 a, vec2 b, vec2 c) { float d = 9.0; vec2 q = a; for (int i = 1; i <= 9; i++) { float t = float(i) / 9.0; vec2 n = mix(mix(a, b, t), mix(b, c, t), t); vec2 pa = p - q, ba = n - q; d = min(d, length(pa - ba * clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0))); q = n; } return d; }
float stitch(vec3 p, float d2, float r, float s) { return length(vec2(d2, s - 0.012)) - r * (1.0 + 0.16 * sin((p.x + p.y * 0.7) * 95.0)); }
float plump(vec3 p) { vec3 a = vec3(abs(p.x), p.yz); vec3 q = a - vec3(0.25, 0.10, 0.0); q.xy *= rot(0.70); float d = sdEll(q, vec3(0.42, 0.72, 0.40)); vec3 r = vec3(-a.x, a.yz) - vec3(0.25, 0.10, 0.0); r.xy *= rot(0.70); return smin(d, sdEll(r, vec3(0.45, 0.72, 0.40)), 0.10); }
float star5(vec2 p, float r) { float an = atan(p.x, p.y); float k = 6.2832 / 5.0; an = mod(an + k * 0.5, k) - k * 0.5; vec2 q = length(p) * vec2(cos(an), abs(sin(an))); vec2 a = vec2(r, 0.0), b = vec2(cos(k * 0.5), sin(k * 0.5)) * r * 0.46; vec2 e = b - a; vec2 w = q - a; float s = e.x * w.y - e.y * w.x; float d = length(w - e * clamp(dot(w, e) / dot(e, e), 0.0, 1.0)); return s > 0.0 ? -d : d; }

#if THING == 1 // ------------------------------------------- a felt kiss
float fuzzOf(vec3 p) { return 0.040; }
void build(vec3 p) {
  p.y += 0.02; vec3 a = vec3(abs(p.x), p.yz); vec3 u = a - vec3(0.31, 0.20, 0.0); u.xy *= rot(0.42); float up = sdEll(u, vec3(0.45, 0.235, 0.26)); vec3 u2 = vec3(-a.x, a.yz) - vec3(0.31, 0.20, 0.0); u2.xy *= rot(0.42); up = smin(up, sdEll(u2, vec3(0.45, 0.235, 0.26)), 0.07);
  float lo = sdEll(p - vec3(0, -0.235, 0.04), vec3(0.56, 0.30, 0.31)); lo = smin(lo, sdCone(a, vec3(0.44, -0.08, 0.0), vec3(0.74, 0.075, -0.04), 0.17, 0.060), 0.18); vec3 c = mix(lin(190.0, 32.0, 54.0), lin(214.0, 60.0, 78.0), fbm(p * 4.0)); take(up, c, 1.0, 0.0, 0.0, 0.0); take(lo, c * 1.06, 1.0, 0.0, 0.0, 0.0);
  take(length(vec2(max(abs(p.x) - 0.60, 0.0) + abs(p.y - 0.035 + 0.055 * cos(p.x * 5.2)), p.z - 0.175 + 0.20 * p.x * p.x)) - 0.030, lin(92.0, 14.0, 30.0), 0.0, 0.05, 0.0, 0.0);
}
#elif THING == 2 // ----------------------------------------- a heart that hugs
float fuzzOf(vec3 p) { return 0.055; }
void build(vec3 p) {
  float d = plump(p - vec3(0, 0.06, 0)); vec3 red = lin(208.0, 62.0, 78.0); vec3 a = vec3(abs(p.x), p.yz); float bl = smoothstep(0.17, 0.03, length((a.xy - vec2(0.40, 0.13)) * vec2(0.8, 1.25))) * step(0.0, p.z); take(d, mix(red, lin(236.0, 128.0, 128.0), bl * 0.8), 1.0, 0.0, 0.0, 0.0);
  float s = d; if (p.z > 0.0) { take(stitch(p, arc3(a.xy - vec2(0.235, 0.235), vec2(-0.085, -0.03), vec2(0.0, 0.095), vec2(0.085, -0.03)), 0.022, s), lin(52.0, 22.0, 26.0), 0.0, 0.1, 0.0, 0.0); take(stitch(p, arc3(a.xy - vec2(0.0, 0.10), vec2(0.0, -0.035), vec2(0.075, -0.035), vec2(0.115, 0.03)), 0.020, s), lin(52.0, 22.0, 26.0), 0.0, 0.1, 0.0, 0.0); }
  float arm = sdBez(a, vec3(0.66, 0.02, 0.10), vec3(0.74, -0.36, 0.52), vec3(0.17, -0.20, 0.60), 0.115); arm = smin(arm, length(a - vec3(0.17, -0.20, 0.60)) - 0.135, 0.05); take(arm, red * 0.88, 1.0, 0.0, 0.0, 0.0);
}
#elif THING == 3 // ----------------------------------------- a boat folded from a letter
float fuzzOf(vec3 p) { return 0.0; }
void build(vec3 p) {
  vec3 a = vec3(abs(p.x), p.y, abs(p.z)); float h = clamp((p.y + 0.52) / 0.56, 0.0, 1.0); float L = 0.46 + 0.52 * h, W = 0.06 + 0.34 * h; float out_ = (a.x / L + a.z / W - 1.0) * W * 0.80; float hull = max(out_, abs(p.y + 0.24) - 0.28); float in_ = (a.x / (L - 0.035) + a.z / (W - 0.026) - 1.0) * W * 0.80; hull = max(hull, -max(in_, -p.y - 0.46));
  float k = clamp((0.74 - p.y) / 1.16, 0.0, 1.0); float sail = max(max(a.x - 0.50 * k, a.z - 0.17 * k - 0.004) * 0.82, max(p.y - 0.74, -p.y - 0.44)); float d = min(hull, sail); vec3 c = lin(250.0, 244.0, 232.0) * (0.95 + 0.07 * fbm(p * 14.0));
  float ln = smoothstep(0.010, 0.004, abs(fract(p.y * 11.0 + 0.1 * p.x) - 0.5) / 11.0) * step(0.30, fract(p.x * 3.7 + floor(p.y * 11.0) * 0.37)) * step(0.28, vnoise(vec3(p.x * 34.0, floor(p.y * 11.0), 2.0))); c = mix(c, lin(70.0, 98.0, 132.0), ln * 0.62); float crease = smoothstep(0.010, 0.0, abs(p.x)) * step(sail, hull); c *= 1.0 - crease * 0.16; if (sail < hull && p.z > 0.0) { vec2 hp = (p.xy - vec2(0.0, -0.005)) / 0.17; if (heart2(hp) < 0.0) c = lin(198.0, 42.0, 62.0); } take(d, c, 0.0, 0.0, 0.0, 0.45);
}
#elif THING == 4 // ----------------------------------------- a rosette: I am proud of you
float fuzzOf(vec3 p) { return 0.0; }
void build(vec3 p) {
  vec3 q = p - vec3(0, 0.22, 0); float r = length(q.xy), an = atan(q.y, q.x); vec3 ch = lin(196.0, 42.0, 64.0), cr = lin(252.0, 243.0, 226.0); for (int i = 0; i < 2; i++) { float R = i == 0 ? 0.70 : 0.53, z0 = i == 0 ? -0.05 : 0.055; float pl = sin(an * (i == 0 ? 22.0 : 18.0)); float z = q.z - z0 - 0.045 * pl * smoothstep(0.12, R, r) - 0.10 * (1.0 - r / R); float d = max(abs(z) - 0.012, r - R - 0.012 * pl) * 0.55; take(d, i == 0 ? ch : cr, 0.0, i == 0 ? 0.30 : 0.18, 0.0, 0.25); }
  vec3 b = q - vec3(0, 0, 0.17); take(sdEll(b, vec3(0.30, 0.30, 0.085)), ch, 0.0, 0.34, 0.0, 0.0); float st = star5(b.xy, 0.205); take(max(st, abs(b.z - 0.085) - 0.030 - 0.10 * clamp(-st, 0.0, 0.10)) * 0.8, lin(238.0, 186.0, 82.0), 0.0, 0.92, 0.0, 0.0); take(max(abs(length(b.xy) - 0.285) - 0.012, abs(b.z - 0.035) - 0.02), lin(238.0, 186.0, 82.0), 0.0, 0.9, 0.0, 0.0);
  for (int i = 0; i < 2; i++) { vec3 t = p - vec3(i == 0 ? -0.10 : 0.10, -0.30, -0.10); t.xy *= rot(i == 0 ? -0.30 : 0.30); t.z += 0.05 * sin(t.y * 7.0 + float(i)); float d = sdBox(t - vec3(0, -0.25, 0), vec3(0.145, 0.40, 0.010), 0.004); d = max(d, -(t.y + 0.56 + abs(t.x) * 0.9)); take(d * 0.8, mix(ch, cr, step(abs(abs(t.x) - 0.075), 0.022)), 0.0, 0.30, 0.0, 0.25); }
}
#elif THING == 5 // ----------------------------------------- a paw, asking for attention
float fuzzOf(vec3 p) { return length(p.xy - vec2(0, 0.12)) < 0.42 && p.z > 0.12 ? 0.028 : 0.062; }
void build(vec3 p) {
  vec3 co = lin(150.0, 98.0, 66.0); float arm = sdCone(p, vec3(0.05, -1.25, -0.10), vec3(0, -0.15, 0), 0.34, 0.33); float d = smin(arm, sdEll(p - vec3(0, 0.08, 0), vec3(0.50, 0.44, 0.27)), 0.14); for (int i = 0; i < 4; i++) { float f = float(i) - 1.5; d = smin(d, sdEll(p - vec3(f * 0.265, 0.47 - abs(f) * abs(f) * 0.085, 0.02), vec3(0.155, 0.185, 0.18)), 0.07); } take(d, co, 1.0, 0.0, 0.0, 0.0);
  vec3 pk = lin(232.0, 132.0, 126.0); float pd = sdEll(p - vec3(0, 0.02, 0.235), vec3(0.235, 0.19, 0.085)); pd = smin(pd, sdEll(vec3(abs(p.x), p.yz) - vec3(0.135, -0.085, 0.225), vec3(0.115, 0.10, 0.075)), 0.06); for (int i = 0; i < 4; i++) { float f = float(i) - 1.5; pd = min(pd, sdEll(p - vec3(f * 0.255, 0.445 - abs(f) * abs(f) * 0.085, 0.175), vec3(0.082, 0.098, 0.060))); } take(pd, pk, 0.7, 0.0, 0.0, 0.2);
}
#elif THING == 6 // ----------------------------------------- the moon, tucked in
float fuzzOf(vec3 p) { return 0.040; }
void build(vec3 p) {
  vec3 q = p; float d = length(q.xy) - 0.80; float cut = length(q.xy - vec2(0.42, 0.10)) - 0.66; float fl = smax(d, -cut, 0.05); float th = 0.27 * sqrt(clamp(-fl * 3.6, 0.0, 1.0)) + 0.02; float m = smax(fl, abs(q.z) - th, 0.10) * 0.8; vec2 f = q.xy - vec2(-0.40, -0.02); float bl = smoothstep(0.13, 0.02, length((f - vec2(-0.05, -0.16)) * vec2(0.8, 1.2))) * step(0.0, p.z); take(m, mix(lin(246.0, 210.0, 122.0), lin(236.0, 146.0, 112.0), bl * 0.7), 1.0, 0.0, 0.18, 0.0);
  if (p.z > 0.0) { vec3 dk = lin(70.0, 38.0, 30.0); take(stitch(p, arc3(f, vec2(-0.13, 0.055), vec2(-0.02, -0.055), vec2(0.09, 0.055)), 0.022, m), dk, 0.0, 0.1, 0.0, 0.0); take(stitch(p, arc3(f, vec2(0.00, -0.20), vec2(0.075, -0.265), vec2(0.13, -0.18)), 0.020, m), dk, 0.0, 0.1, 0.0, 0.0); }
  vec3 c = p - vec3(-0.10, 0.70, 0.0); c.xy *= rot(-0.52); float cap = sdBez(c, vec3(-0.06, -0.06, 0), vec3(0.16, 0.42, 0), vec3(0.64, 0.20, 0.02), 0.045); float t = clamp((c.x + 0.10) / 0.74, 0.0, 1.0); cap = sdCone(c, vec3(-0.04, -0.02, 0), vec3(0.22, 0.27, 0), 0.31, 0.17); cap = smin(cap, sdCone(c, vec3(0.22, 0.27, 0), vec3(0.58, 0.16, 0.03), 0.17, 0.05), 0.12); vec3 cc = mix(lin(70.0, 118.0, 150.0), lin(250.0, 240.0, 224.0), step(0.55, fract((c.x * 0.7 + c.y) * 5.0))); take(cap, cc, 0.6, 0.0, 0.0, 0.0); take(sdTorus((c - vec3(-0.06, -0.12, 0)).xzy, 0.29, 0.085), lin(250.0, 240.0, 224.0), 1.0, 0.0, 0.0, 0.0); take(length(c - vec3(0.64, 0.10, 0.04)) - 0.115, lin(250.0, 240.0, 224.0), 1.0, 0.0, 0.0, 0.0);
}
#elif THING == 7 // ----------------------------------------- a letter, sealed
float fuzzOf(vec3 p) { return 0.0; }
void build(vec3 p) {
  vec3 q = p; q.z += 0.05 * q.x * q.x; float e = sdBox(q, vec3(0.98, 0.66, 0.035), 0.02); float an = q.y - 0.66 + (0.80 - 0.0) * (1.0 - abs(q.x) / 0.98) * 1.0; float fl = max(max(-(q.y - 0.66 + 0.84 * (1.0 - abs(q.x) / 0.98)), q.y - 0.655) * 0.75, abs(q.z - 0.046) - 0.012); fl = max(fl, abs(q.x) - 0.97); float side = max((q.y + 0.66 - 0.92 * (1.0 - abs(abs(q.x) - 0.98 * 0.5 - 0.49) / 0.98 * 1.0)) * 0.2, 0.0);
  vec3 pa = lin(244.0, 226.0, 200.0) * (0.94 + 0.10 * fbm(p * vec3(9.0, 40.0, 9.0))); float fold = smoothstep(0.014, 0.0, abs(q.y + 0.66 - 0.78 * abs(q.x) / 0.98 - 0.0)) * step(q.y, 0.05); put(e, pa * (1.0 - 0.14 * fold)); put(fl, pa * 1.05);
  vec3 w = q - vec3(0, -0.13, 0.085); float r = length(w.xy) - 0.225 - 0.028 * sin(atan(w.y, w.x) * 5.0 + 1.0) - 0.014 * sin(atan(w.y, w.x) * 11.0); float wax = smax(r, abs(w.z) - 0.052, 0.045); float ring = abs(length(w.xy) - 0.168) - 0.012; wax += 0.016 * smoothstep(0.012, -0.012, ring); vec2 hp = (w.xy + vec2(0, 0.075)) / 0.155; wax -= 0.020 * smoothstep(0.05, -0.08, heart2(hp)); take(wax * 0.8, lin(168.0, 26.0, 44.0), 0.0, 0.52, 0.0, 0.10);
}
#elif THING == 8 // ----------------------------------------- a question in a bottle
float fuzzOf(vec3 p) { return 0.0; }
void build(vec3 p) {
  vec3 q = p; q.xy *= rot(-1.02); float r = length(q.xz); float body = sdCyl(q - vec3(0, -0.28, 0), 0.62, 0.36, 0.12); float neck = sdCyl(q - vec3(0, 0.62, 0), 0.30, 0.130, 0.02); float g = smin(body, neck, 0.26); g = min(g, sdTorus((q - vec3(0, 0.88, 0)).xzy, 0.125, 0.035)); float shell = max(g, -(g + 0.040)); take(shell, lin(150.0, 196.0, 176.0), 0.0, 0.96, 0.0, GLASS);
  put(sdCyl(q - vec3(0, 0.95, 0), 0.115, 0.108, 0.02) + 0.006 * vnoise(p * 40.0), lin(206.0, 158.0, 106.0) * (0.85 + 0.3 * vnoise(p * 30.0)));
  vec3 s = q - vec3(0.02, -0.24, 0.02); s.xy *= rot(0.12); float sr = length(s.xz); float roll = max(abs(sr - 0.185) - 0.012, abs(s.y) - 0.46); float an = atan(s.z, s.x); roll = min(roll, max(abs(sr - 0.120 - 0.006 * an) - 0.011, abs(s.y) - 0.455)); put(roll, lin(250.0, 238.0, 212.0) * (0.93 + 0.12 * fbm(p * 12.0))); take(sdTorus(s.xzy, 0.196, 0.024), lin(196.0, 42.0, 64.0), 0.0, 0.3, 0.0, 0.0); vec3 bw = s - vec3(0, 0, 0.215); vec3 ba = vec3(abs(bw.x), bw.yz); take(min(sdTorus((ba - vec3(0.085, 0.01, 0.0)) * vec3(0.75, 1.1, 1.0), 0.045, 0.016), length(bw) - 0.030), lin(196.0, 42.0, 64.0), 0.0, 0.3, 0.0, 0.0);
}
#elif THING == 9 // ----------------------------------------- two tins and a string
float fuzzOf(vec3 p) { return 0.0; }
void can(vec3 q, vec3 label) { float r = length(q.xz); float d = sdCyl(q, 0.33, 0.27, 0.015); d = max(d, -sdCyl(q - vec3(0, 0.05, 0), 0.32, 0.245, 0.01)); d += 0.007 * sin(q.y * 62.0) * step(0.20, abs(q.y)); bool lb = abs(q.y) < 0.195; vec3 c = lb ? label : lin(206.0, 208.0, 210.0); if (lb) { vec2 hp = vec2(atan(q.x, q.z) * 0.27, q.y + 0.07) / 0.17; if (heart2(hp) < 0.0) c = lin(252.0, 243.0, 226.0); if (abs(abs(q.y) - 0.165) < 0.014) c = lin(252.0, 243.0, 226.0); } take(d, painted(c, q, 0.06), 0.0, lb ? 0.18 : 0.82, 0.0, 0.0); take(sdTorus((q - vec3(0, 0.33, 0)).xzy, 0.262, 0.018), lin(212.0, 214.0, 216.0), 0.0, 0.85, 0.0, 0.0); }
void build(vec3 p) {
  vec3 a = p - vec3(-0.52, 0.17, 0.06); a.xy *= rot(-0.92); a.yz *= rot(0.42); can(a, lin(196.0, 42.0, 64.0)); vec3 b = p - vec3(0.52, -0.17, 0.06); b.xy *= rot(0.84); b.yz *= rot(0.42); can(b, lin(66.0, 124.0, 160.0));
  float st = min(sdBez(p, vec3(-0.24, -0.02, -0.06), vec3(-0.02, -0.98, 0.10), vec3(0.02, -0.10, 0.12), 0.017), sdBez(p, vec3(0.02, -0.10, 0.12), vec3(0.06, 0.62, 0.10), vec3(0.28, 0.02, -0.02), 0.017)); st += 0.003 * sin((p.x + p.y) * 160.0); put(st, lin(232.0, 206.0, 164.0));
}
#elif THING == 10 // ---------------------------------------- the camera
float fuzzOf(vec3 p) { return 0.0; }
void build(vec3 p) {
  vec3 q = p - vec3(0, 0.14, 0); float b = sdBox(q, vec3(0.74, 0.46, 0.25), 0.11); b = smin(b, sdBox(q - vec3(0, -0.34, 0.09), vec3(0.76, 0.15, 0.31), 0.08), 0.05); vec3 c = lin(250.0, 240.0, 222.0); float sx = abs(q.x); if (sx < 0.095 && q.z > 0.0) c = sx < 0.032 ? lin(238.0, 178.0, 74.0) : sx < 0.064 ? lin(206.0, 74.0, 62.0) : lin(70.0, 126.0, 150.0); take(b, painted(c, p, 0.04), 0.0, 0.26, 0.0, 0.0);
  vec3 l = q - vec3(0, 0.02, 0.27); float lr = length(l.xy); take(max(lr - 0.325, abs(l.z) - 0.075) , lin(52.0, 46.0, 48.0), 0.0, 0.42, 0.0, 0.0); take(max(abs(lr - 0.275) - 0.022, abs(l.z - 0.075) - 0.022), lin(206.0, 200.0, 190.0), 0.0, 0.8, 0.0, 0.0); take(sdEll(l - vec3(0, 0, 0.055), vec3(0.205, 0.205, 0.085)), mix(lin(24.0, 44.0, 62.0), lin(74.0, 128.0, 150.0), smoothstep(0.22, 0.0, length(l.xy - vec2(-0.05, 0.07)))), 0.0, 1.0, 0.0, 0.0);
  take(sdBox(q - vec3(-0.50, 0.27, 0.25), vec3(0.145, 0.095, 0.03), 0.02), lin(246.0, 240.0, 220.0) * (0.86 + 0.14 * step(0.5, fract(q.x * 26.0))), 0.0, 0.7, 0.25, 0.0); take(sdBox(q - vec3(0.52, 0.27, 0.25), vec3(0.085, 0.070, 0.03), 0.015), lin(36.0, 40.0, 46.0), 0.0, 0.9, 0.0, 0.0); take(sdCyl(q - vec3(0.50, 0.475, 0.02), 0.035, 0.085, 0.015), lin(206.0, 46.0, 58.0), 0.0, 0.5, 0.0, 0.0);
  vec3 f = p - vec3(0.02, -0.56, 0.32); f.yz *= rot(-0.16); f.xy *= rot(0.035); float ph = sdBox(f, vec3(0.45, 0.34, 0.010), 0.004); vec3 pc = lin(252.0, 249.0, 242.0); if (abs(f.x) < 0.385 && f.y > -0.20 && f.y < 0.31) { float h = (f.y + 0.20) / 0.51; pc = mix(lin(74.0, 146.0, 160.0), lin(248.0, 196.0, 128.0), smoothstep(0.30, 0.52, h)); pc = mix(pc, lin(240.0, 142.0, 104.0), smoothstep(0.55, 1.0, h)); if (length(vec2(f.x, f.y - 0.075)) < 0.10 && h > 0.42) pc = lin(255.0, 240.0, 196.0); if (heart2((f.xy - vec2(-0.02, -0.165)) / 0.12) < 0.0) pc = lin(196.0, 42.0, 64.0); } take(ph, pc, 0.0, 0.22, 0.0, 0.0);
}
#elif THING == 11 // ---------------------------------------- one cup, two spoons
float fuzzOf(vec3 p) { return 0.0; }
void build(vec3 p) {
  vec3 q = p - vec3(0, -0.42, 0); float r = length(q.xz), an = atan(q.z, q.x); float cone = mix(0.40, 0.56, clamp((q.y + 0.36) / 0.72, 0.0, 1.0)); float cup = max(r - cone, abs(q.y) - 0.36) * 0.95; cup = max(cup, -max(r - cone + 0.03, -q.y - 0.28)); float st = step(0.5, fract(an * 12.0 / 6.2832)); take(cup, painted(mix(lin(252.0, 243.0, 226.0), lin(206.0, 48.0, 66.0), st), p, 0.05), 0.0, 0.10, 0.0, 0.25); put(sdTorus((q - vec3(0, 0.36, 0)).xzy, 0.56, 0.026), lin(252.0, 243.0, 226.0));
  for (int i = 0; i < 3; i++) { vec3 c = i == 0 ? vec3(-0.25, 0.14, 0.10) : i == 1 ? vec3(0.26, 0.12, 0.12) : vec3(0.0, 0.44, -0.02); vec3 g = p - c; float d = length(g * vec3(1.0, 1.08, 1.0)) - 0.315; d = smin(d, max(length(vec2(length(g.xz) - 0.29, g.y + 0.10)) - 0.055 - 0.018 * sin(atan(g.z, g.x) * 9.0), 0.0), 0.05) + 0.020 * (fbm(g * 8.0) - 0.5) + 0.006 * sin(g.y * 60.0 + 4.0 * vnoise(g * 5.0)); vec3 col = i == 0 ? lin(182.0, 200.0, 124.0) : i == 1 ? lin(250.0, 226.0, 164.0) : lin(236.0, 128.0, 138.0); if (i == 0) col = mix(col, lin(96.0, 66.0, 44.0), step(0.80, vnoise(g * 26.0))); take(d, col, 0.0, 0.20, 0.0, 0.30); }
  for (int i = 0; i < 2; i++) { vec3 s = p - (i == 0 ? vec3(0.42, 0.30, 0.10) : vec3(-0.44, 0.30, 0.02)); s.xy *= rot(i == 0 ? 0.42 : -0.48); s.yz *= rot(0.12); float d = sdCap(s, vec3(0, -0.2, 0), vec3(0, 0.62, 0), 0.032); d = smin(d, sdEll(s - vec3(0, 0.66, 0), vec3(0.075, 0.12, 0.024)), 0.05); take(d, i == 0 ? lin(70.0, 126.0, 160.0) : lin(238.0, 178.0, 74.0), 0.0, 0.62, 0.0, 0.2); } take(length(p - vec3(0.02, 0.80, 0.06)) - 0.085, lin(176.0, 20.0, 40.0), 0.0, 0.92, 0.0, 0.0); put(sdBez(p, vec3(0.02, 0.86, 0.06), vec3(0.04, 1.02, 0.06), vec3(0.16, 1.05, 0.04), 0.011), lin(96.0, 118.0, 62.0));
}
#elif THING == 12 // ---------------------------------------- the fountain in the square
float fuzzOf(vec3 p) { return 0.0; }
void build(vec3 p) {
  vec3 st = lin(236.0, 222.0, 198.0) * (0.84 + 0.26 * fbm(p * 7.0)); vec3 q = p - vec3(0, -0.62, 0); float r = length(q.xz), an = atan(q.z, q.x); float bs = max(r - 0.90 - 0.018 * cos(an * 8.0), abs(q.y) - 0.17); bs = max(bs, -max(r - 0.78, -q.y - 0.06)); bs = min(bs, sdTorus((q - vec3(0, 0.17, 0)).xzy, 0.85, 0.055)); bs = min(bs, max(r - 0.97, abs(q.y + 0.19) - 0.05)); put(bs, st); put(max(r - mix(0.15, 0.09, clamp(q.y / 0.9, 0.0, 1.0)) - 0.020 * sin(q.y * 16.0), abs(q.y - 0.40) - 0.46), st);
  vec3 u = p - vec3(0, 0.12, 0); float ur = length(u.xz); float bowl = max(abs(length(vec3(u.x, (u.y - 0.12) * 1.9, u.z)) - 0.50) - 0.030, u.y - 0.12) * 0.6; put(bowl, st); put(sdTorus((u - vec3(0, 0.125, 0)).xzy, 0.50, 0.034), st); take(max(ur - 0.48, abs(u.y - 0.085) - 0.010), lin(120.0, 184.0, 196.0), 0.0, 0.95, 0.0, 0.0); take(max(r - 0.80, abs(q.y - 0.085 - 0.010 * sin(r * 40.0)) - 0.012), lin(96.0, 170.0, 186.0), 0.0, 0.95, 0.0, 0.0);
  put(max(ur - 0.055, abs(u.y - 0.30) - 0.20), st); vec3 h = p - vec3(0, 0.74, 0); take(plump(h / 0.27) * 0.27, lin(206.0, 46.0, 62.0), 0.0, 0.62, 0.0, 0.0);
  for (int i = 0; i < 6; i++) { float f = float(i) * 1.0472 + 0.3; vec3 o = vec3(cos(f), 0, sin(f)); float d = sdBez(p, vec3(0, 0.52, 0) + o * 0.10, vec3(0, 0.62, 0) + o * 0.42, vec3(0, -0.50, 0) + o * 0.63, 0.018); take(d + 0.004 * sin(p.y * 70.0), lin(214.0, 238.0, 242.0), 0.0, 0.95, 0.0, GLASS); }
}
#elif THING == 13 // ---------------------------------------- just a heart
float fuzzOf(vec3 p) { return 0.050; }
void build(vec3 p) { take(plump(p), mix(lin(196.0, 40.0, 60.0), lin(216.0, 66.0, 80.0), fbm(p * 4.0)), 1.0, 0.0, 0.0, 0.0); }
#endif

vec2 field(vec3 p) { gD = 9.0; build(p); return vec2(gD * 0.86, gM.fuzz > 0.0 && gD < 0.25 ? fuzzOf(p) * gM.fuzz : 0.0); }
Mat matter(vec3 p, vec3 n, out float show) { gD = 9.0; build(p); show = 1.0; return gM; }
