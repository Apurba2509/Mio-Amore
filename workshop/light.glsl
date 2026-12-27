// ---------------------------------------------------------------------------
// Photographing the set. Each lamp is recorded on its own, so the app can turn
// them up and down later and light the same miniature at any hour.
// ---------------------------------------------------------------------------
vec2 field(vec3 p);          // the piece: distance to its smooth shape, and fibre length here (0 = none)
Mat matter(vec3 p, vec3 n, out float gate);  // material, and 1 = part of this picture, 0 = only casts shadow

int ZERO() { return min(uFrame, 0); }
// Four samples in a loop, so the sculpture is compiled once and not four times.
vec3 grad(vec3 p, float e) {
  vec3 n = vec3(0.0);
  for (int i = ZERO(); i < 4; i++) { vec3 k = 0.5773 * (2.0 * vec3((((i + 3) >> 1) & 1), ((i >> 1) & 1), (i & 1)) - 1.0); n += k * field(p + k * e).x; }
  return normalize(n);
}

// Wool. Every cell of a fine grid on the surface grows one fibre that leans with
// a slow flow, so it lies in soft whorls the way combed felt does.
float fibre(vec3 p, vec3 n, float d, float len, float freq, float thick, vec3 flow, out float rootId) {
  float t = clamp(d / len, 0.0, 1.0);
  vec3 q = (p - n * d - flow * d * (0.75 + 1.6 * t)) * freq;
  vec3 c = floor(q); float best = 9.0; rootId = 0.0;
  for (int i = ZERO(); i < 27; i++) {
    vec3 g = c + vec3(i % 3, (i / 3) % 3, i / 9) - 1.0; vec3 h = hash3(g);
    vec3 r = g + h - q; r -= n * dot(r, n) * 0.94;
    float reach = 0.35 + 0.65 * h.z;
    if (t > reach) continue;
    float m = length(r) - thick * (1.0 - t / reach);
    if (m < best) { best = m; rootId = h.x; }
  }
  return best / freq;
}

struct Hit { bool ok; vec3 p; vec3 n; float up; float id; };

Hit march(vec3 ro, vec3 rd, float tmax) {
  Hit h; h.ok = false; h.up = 0.0; h.id = 0.5; h.n = vec3(0, 1, 0); h.p = ro;
  float t = 0.0; bool shell = false;
  for (int i = ZERO(); i < 170; i++) {
    vec3 p = ro + rd * t; vec2 f = field(p); float d = f.x;
    if (d < 0.0007) { h.ok = true; h.p = p; h.up = 0.0; break; }
    if (f.y > 0.0 && d < f.y) {
      vec3 n = grad(p, 0.004); float a = 9.0, id = 0.5;
      vec3 flow = vnoise3(p * 2.3) * 1.5 + vnoise3(p * 9.0) * 0.9; flow -= n * dot(flow, n);
      for (int k = ZERO(); k < 2; k++) {
        float one; float len = k == 0 ? f.y * 0.55 : f.y; if (d > len) continue;
        float v = fibre(p, n, d, len, uScale * (k == 0 ? 1.5 : 0.7), k == 0 ? 0.34 : 0.17, flow, one); if (v < a) { a = v; id = one; }
      }
      if (a < 0.0007) { h.ok = true; h.p = p; h.up = clamp(d / f.y, 0.0, 1.0); h.id = id; shell = true; break; }
      t += clamp(a * 0.6, 0.0014, 0.006);
    } else t += max((d - f.y) * 0.85, 0.0014);
    if (t > tmax) break;
  }
  if (h.ok) { h.n = grad(h.p, shell ? 0.004 : 0.0016); if (shell) h.n = normalize(h.n + (hash3(h.p * 311.0) - 0.5) * 0.55); }
  return h;
}
float clearTo(vec3 ro, vec3 rd, float far) {
  float t = 0.012;
#ifdef HAS_GLASS
  gThrough = true;
#endif
  for (int i = ZERO(); i < 48; i++) { float d = field(ro + rd * t).x; if (d < 0.0012) { t = -1.0; break; } t += max(d * 0.9, 0.008); if (t > far) break; }
#ifdef HAS_GLASS
  gThrough = false;
#endif
  return t < 0.0 ? 0.0 : 1.0;
}
void frame(vec3 n, out vec3 a, out vec3 b) { a = normalize(abs(n.y) < 0.9 ? cross(n, vec3(0,1,0)) : cross(n, vec3(1,0,0))); b = cross(n, a); }

void main() {
  ivec2 px = ivec2(gl_FragCoord.xy);
  gSeed = pcg(uint(px.x) + pcg(uint(px.y) + pcg(uint(uFrame) * 7919u)));
  vec2 uv = ((gl_FragCoord.xy + rnd2() - 0.5) * 2.0 - uRes) / uRes.y * uView.z;
  float cp = cos(uView.w), sp = sin(uView.w), cy = cos(uYaw), sy = sin(uYaw);
  vec3 fw = vec3(-sy * cp, -sp, -cy * cp), rt = vec3(cy, 0.0, -sy), up = cross(rt, fw);
  vec3 at = rt * uView.x + vec3(0, uView.y, 0); vec3 ro, rd;
  if (uFov <= 0.0) { ro = at + rt * uv.x + up * uv.y - fw * 12.0; rd = fw; }
  else { float dist = uView.z / tan(uFov * 0.5); ro = at - fw * dist; rd = normalize(fw * dist + rt * uv.x + up * uv.y); ro += rd * (dist - 12.0); }

  oA = vec4(0); oB = vec4(0); oC = vec4(0);
  Hit h; float g; Mat m; vec3 at0 = ro;
  // Glass lets most rays by, more of them where we look straight through it.
  for (int k = ZERO(); k < 5; k++) {
    h = march(at0, rd, 26.0); if (!h.ok) return;
    m = matter(h.p, h.n, g); if (m.thin < 1.5) break;
    float edge = pow(1.0 - abs(dot(h.n, rd)), 2.0); if (k == 4 || rnd() < 0.13 + 0.75 * edge) { m.thin = 0.5; break; }
    at0 = h.p + rd * 0.03;
  }
  if (g <= 0.0) return;
  vec3 v = -rd; vec4 got = vec4(0.0); float shine = 0.0;
  float wrap = 0.42 * m.fuzz + 0.18 * m.thin; float deep = mix(1.0, 0.62 + 0.5 * h.up, m.fuzz);
  vec3 a, b;
  // 0 the whole sky, 1 left lamp, 2 right lamp, 3 low sun from behind
  for (int i = ZERO(); i < 4; i++) {
    vec3 l; vec2 r = rnd2(); float f = r.y * 2.0 * PI, s = sqrt(r.x);
    if (i == 0) { frame(h.n, a, b); l = normalize(a * cos(f) * s + b * sin(f) * s + h.n * sqrt(1.0 - r.x)); }
    else { vec3 L = normalize(i == 1 ? vec3(-0.78, 0.72, 0.62) : i == 2 ? vec3(0.78, 0.72, 0.62) : vec3(0.12, 0.62, -0.95)); frame(L, a, b); s *= i == 3 ? 0.30 : 0.22; l = normalize(L + a * cos(f) * s + b * sin(f) * s); }
    float nl = dot(h.n, l); float lit = i == 0 ? 1.0 : max((nl + wrap) / (1.0 + wrap), 0.0);
    float through = i == 0 ? 0.0 : m.thin * (pow(max(dot(-v, l), 0.0), 3.0) * 0.6 + max(-nl, 0.0) * 0.5);
    if (lit + through <= 0.0) continue;
    float vis = clearTo(h.p + h.n * 0.016, l, i == 0 ? 2.4 : 6.0);
    if (i == 0) got.x = vis * (0.62 + 0.38 * l.y) * mix(1.0, 0.7 + 0.42 * h.up, m.fuzz);
    else {
      got[i] = (lit * vis + through * mix(vis, 1.0, 0.6)) * deep;
      if (i < 3 && m.gloss > 0.0) shine += 0.5 * vis * m.gloss * pow(max(dot(h.n, normalize(l + v)), 0.0), mix(24.0, 420.0, m.gloss));
    }
  }
  // Light caught in the halo of loose fibres.
  got.w += m.fuzz * pow(1.0 - max(dot(h.n, v), 0.0), 3.0) * (0.25 + 0.75 * h.up) * 0.85;
  vec3 hv = normalize(normalize(vec3(-0.3, 0.85, 0.75)) + v);
  shine += m.gloss * (0.65 * pow(max(dot(h.n, hv), 0.0), 260.0) + 0.05 * pow(1.0 - max(dot(h.n, v), 0.0), 4.0));
  float tone = mix(1.0, 0.86 + 0.28 * h.id, m.fuzz);
  oA = vec4(got.xyz * g, g);
  oB = vec4(m.col * tone * g, g);
  oC = vec4(vec3(got.w, shine, m.glow) * g, g);
}
