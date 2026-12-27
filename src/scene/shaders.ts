/** The scene's shaders. All light maths is done in linear space. */

/** Lights one photographed miniature with the lamps of the hour. */
export const RELIT = `
uniform shader img;
uniform float pan;
uniform float3 amb; uniform float3 left; uniform float3 right; uniform float3 back;
uniform float3 dyeA; uniform float3 dyeB; uniform float3 dyeC; uniform float3 dyeD;
uniform float dyed;
uniform float flip;
uniform float glow;
uniform float4 haze;
half4 main(float2 p) {
  half4 a = img.eval(p);
  if (a.a < 0.004) return half4(0.0);
  float3 l = a.rgb / a.a; l = l * l * 1.6;
  float3 b = img.eval(p + float2(pan, 0.0)).rgb / a.a; b = b * b * 1.25;
  float3 c = img.eval(p + float2(pan * 2.0, 0.0)).rgb / a.a; c = c * c * 1.6;
  if (flip > 0.5) l = l.xzy;
  float rest = 1.0 - min(1.0, b.r + b.g + b.b);
  float3 own = dyed > 0.5 ? b.r * dyeA + b.g * dyeB + b.b * dyeC + rest * dyeD : b;
  float3 v = own * (amb * l.x + left * l.y + right * l.z + back * c.x * 0.9);
  v += c.y * (amb * 0.55 + left * 0.42 + right * 0.42 + back * 0.15);
  v += c.z * glow * (0.35 + own) * float3(1.75, 0.98, 0.42);
  v = v / (1.0 + v * 0.26);
  v = mix(v, haze.rgb * haze.rgb, haze.a);
  return half4(half3(pow(max(v, float3(0.0)), float3(0.4545))) * a.a, a.a);
}`;

/** A painted backdrop: three colours, visible brushwork, a sun with weight. */
export const SKY = `
uniform float2 res; uniform float t;
uniform float3 c0; uniform float3 c1; uniform float3 c2;
uniform float2 sun; uniform float3 sunC; uniform float disc; uniform float size;
uniform float stars; uniform float2 tilt;
float hash(float2 p) { p = fract(p * float2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(float2 p) { float2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + float2(1, 0)), f.x), mix(hash(i + float2(0, 1)), hash(i + float2(1, 1)), f.x), f.y); }
half4 main(float2 p) {
  float2 u = p / res; float k = res.x;
  // Broad horizontal strokes from a flat brush, then the weave of the canvas.
  float s = noise(float2(p.x / k * 3.0 + 2.0, p.y / k * 26.0)) * 0.6 + noise(float2(p.x / k * 9.0, p.y / k * 70.0)) * 0.4;
  float y = clamp(u.y + (s - 0.5) * 0.10, 0.0, 1.0);
  float3 c = y < 0.58 ? mix(c0, c1, smoothstep(0.0, 0.58, y)) : mix(c1, c2, smoothstep(0.58, 1.0, y));
  c *= 0.985 + 0.03 * s;
  float2 d = (p - sun * res) / k; float r = length(d);
  c += sunC * disc * (0.30 * exp(-r * 5.5) + 0.20 * exp(-r * 15.0));
  if (stars > 0.01) {
    float2 g = (p + tilt * 6.0) / k * 17.0; float2 i = floor(g); float2 f = fract(g) - 0.5; float h = hash(i + 3.1);
    if (h > 0.80) { float2 o = (float2(hash(i + 7.7), hash(i + 1.3)) - 0.5) * 0.7; float q = length(f - o); float tw = 0.62 + 0.38 * sin(t * (0.7 + h) + h * 60.0); float m = (h - 0.80) * 5.0;
      c += float3(1.0, 0.92, 0.76) * stars * tw * (smoothstep(0.075 * (0.5 + m), 0.0, q) + 0.16 * m * exp(-q * 9.0)) * smoothstep(0.95, 0.35, u.y); }
  }
  float weave = (sin(p.x * 1.9) * sin(p.y * 1.9)) * 0.006 + (hash(floor(p)) - 0.5) * 0.012;
  return half4(half3(clamp(c + weave, 0.0, 1.0)), 1.0);
}`;

/**
 * The sea. It really reflects what stands on the shore: the village picture is
 * looked up upside down, pushed around by the waves.
 */
export const WATER = `
uniform shader shoreImg;
uniform float2 res; uniform float t; uniform float top;
uniform float quay;
uniform float3 deep; uniform float3 near; uniform float3 hor; uniform float3 mid;
uniform float3 glint; uniform float sunX; uniform float path; uniform float lamps;
uniform float4 pokes[4];
uniform float4 pair; uniform float sizeO;
uniform float2 tilt;
float hash(float2 p) { p = fract(p * float2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(float2 p) { float2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + float2(1, 0)), f.x), mix(hash(i + float2(0, 1)), hash(i + float2(1, 1)), f.x), f.y); }
float swell(float2 q) { return noise(float2(q.x * 0.9 + t * 0.10, q.y * 1.7 - t * 0.30)) * 0.55 + noise(float2(q.x * 2.3 - t * 0.16, q.y * 4.3 - t * 0.44)) * 0.30 + noise(float2(q.x * 5.6 + t * 0.2, q.y * 9.5 - t * 0.7)) * 0.15; }
half4 main(float2 p) {
  float d = (p.y - top) / (res.y - top); if (d < 0.0) return half4(0.0);
  float k = res.x; float z = 1.0 / (d * 2.9 + 0.13);
  float2 q = float2((p.x - k * 0.5) / k * z * 5.2 + tilt.x * 0.12 * z, z * 3.1);
  float rings = 0.0;
  for (int i = 0; i < 4; i++) { float4 e = pokes[i]; float2 o = float2(p.x - e.x, (p.y - e.y) * 2.6) / k; float r = length(o); rings += e.w * sin(r * 95.0 - e.z * 10.0) * exp(-abs(r - e.z * 0.22) * 13.0) * exp(-e.z * 1.25); }
  // Soft rings that breathe out from the two of them.
  for (int i = 0; i < 2; i++) { float2 c = i == 0 ? pair.xy : pair.zw; float2 o = float2(p.x - c.x, (p.y - c.y) * 3.2) / sizeO; float r = length(o); rings += 0.30 * sin(r * 15.0 - t * 1.9 - float(i)) * smoothstep(1.35, 0.55, r) * smoothstep(0.34, 0.50, r); }
  float h = swell(q); float hx = swell(q + float2(0.09, 0.0)) - h; float hy = swell(q + float2(0.0, 0.09)) - h;
  float bend = (h - 0.5) * 2.0;
  // Looking across water, reflections stretch towards you.
  float2 m = float2(p.x + (hx * 210.0 + rings * 9.0) * (0.25 + d * 1.5) * k / 390.0, quay - (p.y - top) * (0.80 + 0.12 * bend) - rings * 5.0 - hy * 90.0 * (0.2 + d));
  half4 s = shoreImg.eval(m); float up = clamp((quay - m.y) / (quay * 0.92), 0.0, 1.0);
  float3 skyR = mix(hor, mid, smoothstep(0.0, 0.75, up + bend * 0.10));
  float3 refl = mix(skyR, s.rgb / max(s.a, 0.001), s.a);
  float3 body = mix(near, deep, smoothstep(0.0, 0.62, d + bend * 0.05));
  float fres = mix(0.74, 0.20, smoothstep(0.0, 0.85, d)) * (0.86 + 0.42 * bend * 0.5);
  float3 c = mix(body, refl, clamp(fres, 0.0, 0.92));
  // Facets: the tops of ripples catch the sky, the backs of them do not.
  c += (skyR - body) * clamp(hy * 5.0 + rings * 0.35, -0.16, 0.34);
  // The path of the sun, broken into dashes.
  float w = 0.045 + d * 0.15; float lane = exp(-pow((p.x / k - sunX - tilt.x * 0.02 + (h - 0.5) * 0.05) / w, 2.0));
  float dash = smoothstep(0.555, 0.66, noise(float2(q.x * 3.6, q.y * 11.0 - t * 0.95)) * 0.72 + h * 0.38 + rings * 0.10);
  c += glint * lane * dash * path * (1.0 - d * 0.45);
  // Scattered sparks everywhere else.
  float2 g = float2(q.x * 9.0, q.y * 20.0 - t * 0.5); float sp = hash(floor(g)); float tw = 0.5 + 0.5 * sin(t * 2.2 + sp * 90.0);
  c += glint * smoothstep(0.955, 1.0, sp) * tw * tw * (0.20 + 0.25 * path) * smoothstep(0.5, 0.2, length(fract(g) - 0.5));
  c += glint * max(rings, 0.0) * 0.10;
  // A line of foam where the water meets the stone.
  c = mix(c, float3(1.0, 0.985, 0.95) * (0.35 + 0.65 * max(max(hor.r, hor.g), hor.b)), smoothstep(0.016 + 0.010 * bend, 0.0, d) * 0.55);
  return half4(half3(clamp(c, 0.0, 1.0)), 1.0);
}`;
