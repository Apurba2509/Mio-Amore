/**
 * Makes every icon of the app from the felt close-ups.
 *
 *   node workshop/jobs.mjs icon > .sprites/icon/jobs.json
 *   node workshop/run.mjs .sprites/icon/jobs.json .sprites/icon
 *   npm run icons
 *
 * The close-ups are lit here the same way the app lights its scene, so the
 * icon and the first screen are clearly the same two animals.
 */
import { mkdirSync, writeFileSync } from 'node:fs';

import sharp, { type Sharp } from 'sharp';

import { MARK } from '../src/paper/mark';
import { COATS, DARK, DYES, PINK, type RGB } from '../src/scene/light';

const DIR = '.sprites/icon';
const OUT = process.env.OUT ?? 'assets';
const W = 1440, H = 1488, Z = W / 600;
interface Pic { data: Buffer; w: number; h: number }
const raw = (p: Pic) => ({ raw: { width: p.w, height: p.h, channels: 4 as const } });
const pic = (s: Sharp) => s.ensureAlpha().raw().toBuffer({ resolveWithObject: true }).then(({ data, info }) => ({ data, w: info.width, h: info.height }) as Pic);

/** Soft daylight from the left, a warm window behind. */
const LAMP: Record<'amb' | 'left' | 'right' | 'back', RGB> = { amb: [0.70, 0.70, 0.74], left: [1.28, 1.12, 0.90], right: [0.52, 0.42, 0.34], back: [0.80, 0.58, 0.36] };

async function relit(name: string, dye: [readonly number[], readonly number[], readonly number[]], flip = false): Promise<Pic> {
  const src = await pic(sharp(`${DIR}/icon_${name}.png`));
  const w = src.w / 3, h = src.h, out = Buffer.alloc(w * h * 4);
  const L = flip ? LAMP.right : LAMP.left, R = flip ? LAMP.left : LAMP.right;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * src.w + x) * 4, a = src.data[i + 3], o = (y * w + x) * 4;
    if (!a) continue;
    const at = (k: number, c: number) => (src.data[i + k * w * 4 + c] / 255) ** 2;
    const l = [0, 1, 2].map((c) => at(0, c) * 1.6), b = [0, 1, 2].map((c) => at(1, c) * 1.25), e = [0, 1, 2].map((c) => at(2, c) * 1.6);
    const rest = 1 - Math.min(1, b[0] + b[1] + b[2]);
    for (let c = 0; c < 3; c++) {
      const own = b[0] * dye[0][c] + b[1] * dye[1][c] + b[2] * dye[2][c] + rest * DARK[c];
      let v = own * (LAMP.amb[c] * l[0] + L[c] * l[1] + R[c] * l[2] + LAMP.back[c] * e[0] * 0.9) + e[1] * (LAMP.amb[c] * 0.55 + (LAMP.left[c] + LAMP.right[c]) * 0.42 + LAMP.back[c] * 0.15);
      v /= 1 + v * 0.26;
      out[o + c] = Math.round(255 * Math.min(1, Math.max(0, v)) ** 0.4545);
    }
    out[o + 3] = a;
  }
  return { data: out, w, h };
}

const cheeks = (k: number) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><defs><radialGradient id="g"><stop offset="0" stop-color="#DE605C" stop-opacity="${k}"/><stop offset=".5" stop-color="#DE605C" stop-opacity="${k * 0.5}"/><stop offset="1" stop-color="#DE605C" stop-opacity="0"/></radialGradient></defs>${[178, 422].map((x) => `<circle cx="${x * Z}" cy="${318 * Z}" r="${42 * Z}" fill="url(#g)"/>`).join('')}</svg>`);

async function otter(coat: keyof typeof COATS, head: string, wear: 'bow' | 'scarf', dye: keyof typeof DYES, blush: number, flip: boolean): Promise<Pic> {
  const wool = [COATS[coat].coat, COATS[coat].cream, PINK] as [RGB, RGB, RGB];
  const cloth = [DYES[dye].main, DYES[dye].second, [0.74, 0.45, 0.17]] as [RGB, RGB, RGB];
  const [body, face, arm, extra] = await Promise.all([relit('body', wool, flip), relit(head, wool, flip), relit('arm', wool, flip), relit(wear, cloth, flip)]);
  const L = (p: Pic) => ({ input: p.data, ...raw(p) });
  const layers = wear === 'scarf' ? [L(extra), L(face), { input: cheeks(blush) }, L(arm)] : [L(face), { input: cheeks(blush) }, L(extra), L(arm)];
  const all = await pic(sharp(body.data, raw(body)).composite(layers));
  return flip ? pic(sharp(all.data, raw(all)).flop()) : all;
}

/** Turns a picture and lays its point (px, py) at (x, y) of a square of the given size. */
async function place(p: Pic, S: number, k: number, deg: number, [px, py]: number[], [x, y]: number[]): Promise<Pic> {
  const a = (deg * Math.PI) / 180, c = Math.cos(a) * k, s = Math.sin(a) * k;
  // Sharp's affine works on the whole picture and then crops, so pad first.
  const small = await pic(sharp(p.data, raw(p)).resize({ width: Math.round(p.w * k), kernel: 'lanczos3' }));
  const turned = await pic(sharp(small.data, raw(small)).rotate(deg, { background: { r: 0, g: 0, b: 0, alpha: 0 } }));
  const cx = small.w / 2, cy = small.h / 2;
  const qx = (px * k - cx) * (c / k) - (py * k - cy) * (s / k) + turned.w / 2, qy = (px * k - cx) * (s / k) + (py * k - cy) * (c / k) + turned.h / 2;
  const M = 1400; // room around the square, so nothing is cut early
  const big = await pic(sharp({ create: { width: S + 2 * M, height: S + 2 * M, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } }).composite([{ input: turned.data, ...raw(turned), left: Math.round(M + x - qx), top: Math.round(M + y - qy) }]));
  return pic(sharp(big.data, raw(big)).extract({ left: M, top: M, width: S, height: S }));
}

const alphaOf = (p: Pic, r: number, g: number, b: number, k: number) => {
  const d = Buffer.alloc(p.data.length);
  for (let i = 0; i < d.length; i += 4) { d[i] = r; d[i + 1] = g; d[i + 2] = b; d[i + 3] = p.data[i + 3] * k; }
  return { ...p, data: d };
};

/** The two of them, cheek to cheek, on nothing. */
export async function pair(S: number, zoom = 1): Promise<Pic> {
  const [one, two] = await Promise.all([otter('cocoa', 'head_dot', 'scarf', 'marina', 0.30, false), otter('honey', 'head_happy', 'bow', 'cherry', 0.55, false)]);
  const u = S / 1024, z = (v: number) => (512 + (v - 512) * zoom) * u;
  // Pose: the point between the eyes of each, and how far they lean.
  const back = await place(one, S, 0.68 * zoom * u, 10, [300 * Z, 236 * Z], [z(352), z(356)]);
  const front = await place(two, S, 0.70 * zoom * u, -9, [300 * Z, 236 * Z], [z(672), z(566)]);
  // The one in front rests on the other, and leaves a soft shadow there.
  const shade = alphaOf(front, 40, 16, 12, 0.62);
  const soft = await pic(sharp(shade.data, raw(shade)).blur(22 * u * zoom));
  const moved = await pic(sharp({ create: { width: S, height: S, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } }).composite([{ input: soft.data, ...raw(soft), left: 0, top: 0 }]));
  for (let i = 0; i < moved.data.length; i += 4) moved.data[i + 3] = (moved.data[i + 3] * back.data[i + 3]) / 255;
  return pic(sharp(back.data, raw(back)).composite([{ input: moved.data, ...raw(moved) }, { input: front.data, ...raw(front) }]));
}

/** The torn edge of the page, which is also where they rest their elbows. */
const edge = (S: number, zoom: number, paper: string, lip: string) => {
  const y = (x: number) => 868 + 9 * Math.sin(x * 0.0085 + 0.6) + 5 * Math.sin(x * 0.021 + 2) + 5.5 * Math.sin(x * 0.083) * Math.sin(x * 0.031 + 1) + 3.4 * Math.sin(x * 0.39 + Math.sin(x * 0.17) * 2) + 2 * Math.sin(x * 0.93);
  const line = (d: number) => `M-700 2400V${y(-700) + d}${Array.from({ length: 1209 }, (_, i) => `L${-700 + i * 2} ${(y(-700 + i * 2) + d).toFixed(1)}`).join('')}V2400Z`;
  return Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${S}" height="${S}" viewBox="0 0 1024 1024"><defs><filter id="b" x="-5%" y="-5%" width="110%" height="110%"><feGaussianBlur stdDeviation="${13 * zoom}"/></filter></defs><g transform="translate(512 512) scale(${zoom}) translate(-512 -512)"><path d="${line(-9)}" fill="#1c0b08" opacity=".5" filter="url(#b)"/><path d="${line(0)}" fill="${lip}"/><path d="${line(11)}" fill="${paper}"/></g></svg>`);
};

const backdrop = (S: number, zoom = 1) => {
  const r = 400 * zoom, c = 512;
  return Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${S}" height="${S}" viewBox="0 0 1024 1024"><defs>
  <linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1C5A68"/><stop offset=".55" stop-color="#2C7B84"/><stop offset="1" stop-color="#184652"/></linearGradient>
  <radialGradient id="h"><stop offset="0" stop-color="#FFD98A" stop-opacity=".85"/><stop offset=".62" stop-color="#FFC56E" stop-opacity=".28"/><stop offset="1" stop-color="#FFC56E" stop-opacity="0"/></radialGradient>
  <linearGradient id="d" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFE7A6"/><stop offset="1" stop-color="#F6B45E"/></linearGradient></defs>
  <rect width="1024" height="1024" fill="url(#s)"/><circle cx="${c}" cy="${c - 20 * zoom}" r="${r * 1.45}" fill="url(#h)"/><circle cx="${c}" cy="${c - 20 * zoom}" r="${r}" fill="url(#d)"/></svg>`);
};
const grain = async (S: number, k: number) => {
  const g = await pic(sharp('assets/paper/cotton@2x.png').resize({ width: Math.round(S / 2) }));
  const t = await pic(sharp({ create: { width: S, height: S, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } }).composite([{ input: g.data, ...raw(g), tile: true }]));
  for (let i = 3; i < t.data.length; i += 4) t.data[i] *= k;
  return t;
};

/* ----------------------------------------------------------- the little mark */
// One colour only: notifications, themed icons, wax seals.
const dots = (all: readonly (readonly number[])[]) => all.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}"/>`).join('');
const mark = (px: number, size = px) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${px}" height="${px}" viewBox="0 0 96 96"><defs><mask id="m"><rect width="96" height="96" fill="#fff"/>${dots(MARK.eyes)}<path d="${MARK.nose}"/><path d="${MARK.lines}" fill="none" stroke="#000" stroke-width="2.6" stroke-linecap="round"/></mask></defs><g fill="#fff" mask="url(#m)" transform="translate(48 48) scale(${size / px}) translate(-48 -49)">${dots(MARK.ears)}<path d="${MARK.heart}"/></g></svg>`);

async function main() {
  mkdirSync(OUT, { recursive: true });
  const S = 1024;
  const none = { r: 0, g: 0, b: 0, alpha: 0 };
  const save = async (name: string, s: Sharp | Promise<Sharp>) => writeFileSync(`${OUT}/${name}.png`, await (await s).png({ compressionLevel: 9 }).toBuffer());
  const g = await grain(S, 0.10), big = await pair(S, 1), inner = await pair(S, 0.70), small = await pair(S, 0.86);
  const L = (p: Pic, more = {}) => ({ input: p.data, ...raw(p), ...more });
  const paper = ['#F7EEE2', '#FFFDF8'] as const, album = ['#211718', '#5B4A46'] as const;
  const full = await sharp(backdrop(S)).composite([L(g, { blend: 'multiply' }), L(big), { input: edge(S, 1, ...paper) }]).removeAlpha().png().toBuffer();
  // On the splash they look over the edge of the screen's own paper, so below
  // the edge there is nothing but that colour.
  const splash = (c: readonly [string, string]) => sharp({ create: { width: S, height: S, channels: 4, background: none } }).composite([L(small), { input: edge(S, 0.86, ...c) }]);
  const corner = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96"><rect width="96" height="96" rx="22"/></svg>');
  await Promise.all([
    save('icon', sharp(full)),
    save('android-icon-background', sharp(backdrop(S, 0.70)).composite([L(g, { blend: 'multiply' })]).removeAlpha()),
    save('android-icon-foreground', sharp({ create: { width: S, height: S, channels: 4, background: none } }).composite([L(inner), { input: edge(S, 0.70, ...paper) }])),
    save('android-icon-monochrome', sharp(mark(S, S * 0.54))),
    save('splash-icon', splash(paper)),
    save('splash-icon-dark', splash(album)),
    save('notification-icon', sharp(mark(96))),
    save('favicon', sharp(full).resize(96, 96).composite([{ input: corner, blend: 'dest-in' }])),
  ]);
  console.log(`icons saved in ${OUT}/`);
}
if (process.argv[1]?.replace(/\\/g, '/').endsWith('workshop/icons.ts')) void main();
