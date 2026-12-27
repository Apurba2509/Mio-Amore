// node workshop/pack.mjs   .sprites/*.png -> assets/world/*.webp + src/scene/sprites.ts
// Trims empty edges, keeps a gap between the three panels so they never bleed
// into each other, and feathers the little face windows so they melt in.
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import sharp from 'sharp';

const IN = '.sprites', OUT = 'assets/world', GAP = 4; mkdirSync(OUT, { recursive: true });
const jobs = JSON.parse(readFileSync('.sprites/jobs.json', 'utf8')); const byName = new Map(jobs.map((j) => [j.name, j]));
const entries = []; let bytes = 0;
// Pictures that have not changed since last time are not packed again.
const MEMO = '.sprites/memo.json'; const memo = existsSync(MEMO) ? JSON.parse(readFileSync(MEMO, 'utf8')) : {};

// Keepsakes also lie on paper as ordinary pictures, by day and by candlelight.
const ROOM = { day: { amb: [0.70, 0.67, 0.64], left: [1.22, 1.08, 0.90], right: [0.22, 0.22, 0.24], back: [0.22, 0.2, 0.18], glow: 0.12, shadow: 0.30 }, night: { amb: [0.30, 0.25, 0.23], left: [1.34, 0.86, 0.47], right: [0.12, 0.13, 0.17], back: [0.46, 0.30, 0.17], glow: 0.55, shadow: 0.55 } };
const KEEP = 'assets/keep'; mkdirSync(KEEP, { recursive: true });
async function bake(name, data, info, W, H) {
  const sq = (v) => (v / 255) ** 2; const P = 34, w = W + P * 2, h = H + P * 2;
  for (const [room, L] of Object.entries(ROOM)) {
    const pic = new Float32Array(w * h * 4);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const at = (k) => ((y * info.width + x + k * W) * 4); const a = data[at(0) + 3] / 255; if (!a) continue; const i = ((y + P) * w + x + P) * 4;
      const l = [0, 1, 2].map((c) => sq(data[at(0) + c]) * 1.6), own = [0, 1, 2].map((c) => sq(data[at(1) + c]) * 1.25), e = [0, 1, 2].map((c) => sq(data[at(2) + c]) * 1.6);
      for (let c = 0; c < 3; c++) { let v = own[c] * (L.amb[c] * l[0] + L.left[c] * l[1] + L.right[c] * l[2] + L.back[c] * e[0] * 0.9) + e[1] * (L.amb[c] * 0.55 + L.left[c] * 0.5) + e[2] * L.glow * [1.6, 0.95, 0.42][c]; v /= 1 + v * 0.2; pic[i + c] = Math.min(1, v) ** 0.4545; } pic[i + 3] = a;
    }
    // The shadow falls down and to the right, softer the further it goes.
    const alpha = Buffer.alloc(w * h); for (let i = 0; i < w * h; i++) alpha[i] = Math.round(pic[i * 4 + 3] * 255);
    const soft = await sharp(alpha, { raw: { width: w, height: h, channels: 1 } }).affine([1, 0, 0, 1], { odx: 0, ody: 0 }).blur(9).toColourspace('b-w').raw().toBuffer(); const near = await sharp(alpha, { raw: { width: w, height: h, channels: 1 } }).blur(3).toColourspace('b-w').raw().toBuffer();
    const out = Buffer.alloc(w * h * 4);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4; const s1 = (soft[Math.max(0, y - 13) * w + Math.max(0, x - 6)] ?? 0) / 255, s2 = (near[Math.max(0, y - 4) * w + Math.max(0, x - 2)] ?? 0) / 255; const sh = Math.min(1, s1 * L.shadow + s2 * L.shadow * 0.5); const a = pic[i + 3], t = a + sh * (1 - a);
      const dark = room === 'day' ? [0.24, 0.11, 0.08] : [0.03, 0.015, 0.015];
      for (let c = 0; c < 3; c++) out[i + c] = t ? Math.round(((pic[i + c] * a + dark[c] * sh * (1 - a)) / t) * 255) : 0; out[i + 3] = Math.round(t * 255);
    }
    const f = `${KEEP}/${name.replace('keep_', '')}_${room}.webp`; await sharp(out, { raw: { width: w, height: h, channels: 4 } }).webp({ quality: 90, alphaQuality: 92, effort: 5 }).toFile(f); bytes += statSync(f).size;
  }
}
for (const f of readdirSync(IN).filter((x) => x.endsWith('.png')).sort()) {
  const name = f.slice(0, -4); const job = byName.get(name); if (!job) continue;
  const stamp = `${statSync(`${IN}/${f}`).mtimeMs}:${JSON.stringify(job.crop ?? '')}`; if (memo[name]?.stamp === stamp && existsSync(`${OUT}/${name}.webp`)) { entries.push(memo[name].entry); bytes += statSync(`${OUT}/${name}.webp`).size; continue; }
  const { data, info } = await sharp(`${IN}/${f}`).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const W = info.width / 3, H = info.height; if (name.startsWith('keep_')) await bake(name, data, info, W, H); let x0 = W, y0 = H, x1 = 0, y1 = 0;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (data[(y * info.width + x) * 4 + 3] > 2) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  if (x1 < x0) { console.warn('empty', name); continue; }
  // Moving frames and face windows keep the same edges, so they line up exactly.
  if (job.crop && /_(arm\d|eyes|mouth)/.test(name)) { const [a, b, c, d] = job.crop; x0 = a; x1 = c - 1; y0 = H - d; y1 = H - b - 1; }
  const patch = /_(eyes|mouth)_/.test(name); const w = x1 - x0 + 1, h = y1 - y0 + 1, tw = w * 3 + GAP * 2; const out = Buffer.alloc(tw * h * 4);
  for (let k = 0; k < 3; k++) for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = ((y + y0) * info.width + x + x0 + k * W) * 4, o = (y * tw + x + k * (w + GAP)) * 4; let a = data[i + 3];
    if (patch) { const e = Math.min(x, y, w - 1 - x, h - 1 - y) / 18; a *= Math.min(1, e) ** 2 * (3 - 2 * Math.min(1, e)); }
    out[o] = data[i]; out[o + 1] = data[i + 1]; out[o + 2] = data[i + 2]; out[o + 3] = Math.round(a);
  }
  const file = `${OUT}/${name}.webp`;
  await sharp(out, { raw: { width: tw, height: h, channels: 4 } }).webp({ lossless: true, effort: 4, exact: true }).toFile(file); bytes += statSync(file).size;
  // Hats are photographed in a taller frame. Their place is counted from the otter's own corner.
  const lift = name.startsWith('otter_') ? H - 620 : 0;
  const entry = (`  ${name}: { src: require('#/${file}'), w: ${w}, h: ${h}, x: ${x0}, y: ${y0 - lift}, fw: ${W}, fh: ${H}, pan: ${w + GAP}, unit: ${(H / (2 * job.half)).toFixed(2)}, gx: ${(W / 2 - (job.x ?? 0) * (H / (2 * job.half))).toFixed(1)}, gy: ${(H / 2 + (job.y ?? 0) * Math.cos(job.pitch ?? 0) * (H / (2 * job.half))).toFixed(1)} },`);
  entries.push(entry); memo[name] = { stamp, entry };
}
writeFileSync(MEMO, JSON.stringify(memo));
writeFileSync('src/scene/sprites.ts', `/* Generated by workshop/pack.mjs. Do not edit. */
/**
 * w, h: trimmed size. x, y: where that sits in the full picture (fw x fh).
 * pan: distance between the light, colour and extras panels. unit: pixels per
 * workshop unit. gx, gy: where the ground point (0,0,0) lands in the full picture.
 */
export interface Sprite { src: number; w: number; h: number; x: number; y: number; fw: number; fh: number; pan: number; unit: number; gx: number; gy: number }
export const SPRITES = {
${entries.join('\n')}
} satisfies Record<string, Sprite>;
export type SpriteName = keyof typeof SPRITES;
`);
console.log(`${entries.length} sprites, ${(bytes / 1048576).toFixed(1)} MB`);
