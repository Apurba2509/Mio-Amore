/**
 * Fireworks over the harbour, sewn instead of burnt: every spark is a stitch that flies. They belong
 * to the scene. The houses stand in front of them, the water carries their light, and for a moment
 * the two of you are lit up as well.
 *
 * Nothing is kept per spark. Where one is follows from its number and the time, so a rocket is seven
 * numbers, and on the other phone the same seven numbers make the same picture.
 */
import { BlendMode, createPicture, PaintStyle, Picture, type SkCanvas, type SkColor, Skia, type SkPaint, type SkPicture, type SkShader, StrokeCap } from '@shopify/react-native-skia';
import { type SharedValue, useDerivedValue } from 'react-native-reanimated';

/** Ball, heart, ring, willow. */
export const SHAPES = 4;
export const [BALL, HEART, RING, WILLOW] = [0, 1, 2, 3];
export interface Rocket {
  /** When it was lit, in milliseconds, by the clock of this phone. */
  t0: number;
  /** Where it opens: across the width, and from the top down to the water. Both 0 to 1. */
  x: number;
  y: number;
  shape: number;
  /** One of COLOURS. */
  c: number;
  seed: number;
  /** 1 is an ordinary one. */
  big: number;
}

/** Seconds from the water to where it opens. */
export const RISE = 0.92;
const LIVES = [2, 2.7, 2.1, 3.2];
/** How long there is anything to see of one, in milliseconds. */
export const lasts = (r: Rocket) => (RISE + LIVES[r.shape]) * 1000;

/** Wool that glows: the six dyes in their order, and gold. */
const NIGHT = ['#F25C70', '#FFBDB4', '#FFD36B', '#B4DB98', '#8CC4F0', '#FFF1DA', '#FFDF9A'];
/** Against a bright sky it has to be the wool itself. */
const DAY = ['#C62A44', '#E2817E', '#D9A233', '#5E8558', '#2F6A94', '#FFF9EE', '#C8892B'];
export const GOLD = 6;

const rgb = (hex: string, a: number) => `rgba(${[1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(',')},${a})`;
/** A soft light of radius 1, to be made larger. */
const shine = (hex: string) => Skia.Shader.MakeRadialGradient({ x: 0, y: 0 }, 1, [Skia.Color(rgb(hex, 0.95)), Skia.Color(rgb(hex, 0.3)), Skia.Color(rgb(hex, 0))], [0, 0.38, 1], 0);

const chance = (n: number) => {
  'worklet';
  const s = Math.sin(n * 127.1 + 11.7) * 43758.5453;
  return s - Math.floor(s);
};
const heartX = (a: number) => {
  'worklet';
  return Math.sin(a) ** 3;
};
const heartY = (a: number) => {
  'worklet';
  return -(0.8125 * Math.cos(a) - 0.3125 * Math.cos(2 * a) - 0.125 * Math.cos(3 * a) - 0.0625 * Math.cos(4 * a));
};

/** The way up: a few stitches of gold, one behind the other. */
function rises(c: SkCanvas, p: SkPaint, r: Rocket, a: number, x: number, y: number, from: number, w: number, gold: SkColor) {
  'worklet';
  const x0 = x + (r.x < 0.5 ? -1 : 1) * w * 0.05;
  p.setColor(gold);
  p.setStrokeWidth(w * 0.0075);
  for (let j = 0; j < 5; j++) {
    const u1 = a / RISE - j * 0.075;
    const u0 = u1 - 0.045;
    if (u0 <= 0) break;
    const q1 = 1 - (1 - u1) ** 2;
    const q0 = 1 - (1 - u0) ** 2;
    p.setAlphaf((1 - j * 0.19) * Math.min(1, (1 - a / RISE) * 6 + 0.25));
    c.drawLine(x0 + (x - x0) * q1, from + (y - from) * q1, x0 + (x - x0) * q0, from + (y - from) * q0, p);
  }
}

/**
 * An outline, sewn stitch by stitch. `dim` above 0 lets some of them go out, and `beat` says which.
 *
 * This and `opens` run for every rocket and every picture, up to thirteen at once. So they are written
 * plainly, and what has the same colour is drawn in one go: half the work for the phone.
 */
function outline(c: SkCanvas, p: SkPaint, heart: boolean, x: number, y: number, f: number, co: number, si: number, dim: number, beat: number, k: number) {
  'worklet';
  const n = heart ? 30 : 26;
  const step = (Math.PI * 2) / n;
  for (let i = 0; i < n; i++) {
    if (dim > 0 && chance((i + k) * 3.1 + beat) < dim) continue;
    const a0 = i * step;
    const a1 = a0 + 0.56 * step;
    const px = (heart ? heartX(a0) : Math.cos(a0)) * f;
    const py = (heart ? heartY(a0) : Math.sin(a0) * 0.42) * f;
    const qx = (heart ? heartX(a1) : Math.cos(a1)) * f;
    const qy = (heart ? heartY(a1) : Math.sin(a1) * 0.42) * f;
    c.drawLine(x + px * co - py * si, y + px * si + py * co, x + qx * co - qy * si, y + qx * si + qy * co, p);
  }
}

/** One that has opened `b` seconds ago. */
function opens(c: SkCanvas, p: SkPaint, r: Rocket, b: number, x: number, y: number, R: number, w: number, main: SkColor, pale: SkColor) {
  'worklet';
  const { shape, seed } = r;
  const u = b / LIVES[shape];
  const fade = u < 0.42 ? 1 : Math.max(0, 1 - (u - 0.42) / 0.58);
  // Towards the end they do not get weaker only, they go out here and there.
  const dim = u > 0.5 ? (u - 0.5) * 1.5 : 0;
  const beat = seed + Math.floor(b * 13);
  const thick = w * 0.0088 * r.big ** 0.5 * (1 - 0.35 * u);
  if (shape === HEART || shape === RING) {
    const heart = shape === HEART;
    const f = R * (1 - Math.exp(-4.4 * b)) * (heart ? 0.98 : 1);
    const lean = (chance(seed) - 0.5) * (heart ? 0.36 : 1.3);
    const co = Math.cos(lean);
    const si = Math.sin(lean);
    const low = y + 0.1 * b * b * R;
    p.setColor(main);
    p.setStrokeWidth(thick * 1.25);
    p.setAlphaf(fade);
    outline(c, p, heart, x, low, f, co, si, dim, beat, 90);
    p.setColor(pale);
    p.setStrokeWidth(thick);
    p.setAlphaf(fade * 0.85);
    outline(c, p, heart, x, low, f * 0.62, co, si, dim, beat, 56);
    if (heart) return;
  }
  // Sparks that fly straight out, and draw a running stitch behind them.
  const willow = shape === WILLOW;
  const ball = shape === BALL;
  const n = shape === RING ? 12 : willow ? 22 : 34;
  const reach = shape === RING ? 0.5 : 1;
  const slow = willow ? 2 : 3.7;
  const falls = (willow ? 0.34 : 0.15) * R;
  const trail = willow ? 5 : 3;
  // Where each of them flies to.
  const dx: number[] = [];
  const dy: number[] = [];
  for (let i = 0; i < n; i++) {
    const a = ((i + chance(i + seed) * 0.7) / n) * Math.PI * 2;
    // Every third one stays closer, and is paler: that makes it round and not flat.
    const far = reach * (ball && i % 3 === 0 ? 0.56 : 0.84 + 0.18 * chance(i * 7.7 + seed));
    dx.push(Math.cos(a) * far);
    dy.push(Math.sin(a) * far * (willow ? 0.8 : 1));
  }
  for (let j = trail - 1; j >= 0; j--) {
    const t1 = b - j * 0.125;
    if (t1 <= 0) continue;
    const t0 = Math.max(0, t1 - (willow ? 0.09 : 0.075));
    const q1 = R * (1 - Math.exp(-slow * t1));
    const q0 = R * (1 - Math.exp(-slow * t0));
    const y1 = y + falls * t1 * t1;
    const y0 = y + falls * t0 * t0;
    const alpha = fade * (1 - j / (trail + 0.6));
    p.setStrokeWidth(thick * (1 - j * 0.12));
    p.setColor(main);
    p.setAlphaf(alpha);
    for (let i = 0; i < n; i++) {
      if ((ball && i % 3 === 0) || (dim > 0 && chance((i + j * 40) * 3.1 + beat) < dim)) continue;
      c.drawLine(x + dx[i] * q1, y1 + dy[i] * q1, x + dx[i] * q0, y0 + dy[i] * q0, p);
    }
    if (!ball) continue;
    p.setColor(pale);
    p.setAlphaf(alpha);
    for (let i = 0; i < n; i += 3) {
      if (dim > 0 && chance((i + j * 40) * 3.1 + beat) < dim) continue;
      c.drawLine(x + dx[i] * q1, y1 + dy[i] * q1, x + dx[i] * q0, y0 + dy[i] * q0, p);
    }
  }
}

function glow(c: SkCanvas, p: SkPaint, s: SkShader, x: number, y: number, rx: number, ry: number, a: number) {
  'worklet';
  if (a < 0.012) return;
  p.setShader(s);
  p.setAlphaf(Math.min(1, a));
  c.save();
  c.translate(x, y);
  c.scale(rx, ry);
  c.drawCircle(0, 0, 1, p);
  c.restore();
}

const EMPTY = (): SkPicture => createPicture(() => {});
const [PLUS, OVER, LINE, FILL, ROUND] = [BlendMode.Plus, BlendMode.SrcOver, PaintStyle.Stroke, PaintStyle.Fill, StrokeCap.Round];

interface Sky {
  rockets: SharedValue<Rocket[]>;
  time: SharedValue<number>;
  width: number;
  /** Where the water begins. */
  waterY: number;
  night: boolean;
}
interface Ready {
  colours: SkColor[];
  shaders: SkShader[];
  empty: SkPicture;
}
const made: Record<string, Ready> = {};
const ready = (night: boolean): Ready => (made[String(night)] ??= { colours: (night ? NIGHT : DAY).map((c) => Skia.Color(c)), shaders: (night ? NIGHT : DAY).map(shine), empty: EMPTY() });

/** Behind the houses. */
export function FireInTheSky({ rockets, time, width: w, waterY, night }: Sky) {
  const { colours, shaders, empty } = ready(night);
  const picture = useDerivedValue(() => {
    time.get();
    const all = rockets.get();
    if (!all.length) return empty;
    const now = Date.now();
    return createPicture((c) => {
      const line = Skia.Paint();
      line.setAntiAlias(true);
      line.setStyle(LINE);
      line.setStrokeCap(ROUND);
      line.setBlendMode(OVER);
      const light = Skia.Paint();
      light.setAntiAlias(true);
      light.setStyle(FILL);
      light.setBlendMode(night ? PLUS : OVER);
      for (const r of all) {
        const a = (now - r.t0) / 1000;
        if (a < 0) continue;
        const x = r.x * w;
        const y = r.y * waterY;
        const R = w * 0.205 * r.big;
        if (a < RISE) {
          rises(c, line, r, a, x, y, waterY, w, colours[GOLD]);
          continue;
        }
        const b = a - RISE;
        const life = LIVES[r.shape];
        if (b > life) continue;
        if (night) glow(c, light, shaders[r.c], x, y, R * 1.7, R * 1.7, 0.75 * Math.exp(-3.4 * b) + 0.2 * Math.max(0, 1 - b / life));
        opens(c, line, r, b, x, y, R, w, colours[r.c], colours[r.shape === WILLOW ? GOLD : night ? 5 : 2]);
      }
    });
  });
  return <Picture picture={picture} />;
}

/** On the water, in front of the houses: a light that is broken into pieces, as by a lamp on a pier. */
export function FireOnTheWater({ rockets, time, width: w, waterY, night, height }: Sky & { height: number }) {
  const { colours, shaders, empty } = ready(night);
  const deep = height - waterY;
  const picture = useDerivedValue(() => {
    const t = time.get();
    const all = rockets.get();
    if (!all.length) return empty;
    const now = Date.now();
    return createPicture((c) => {
      const line = Skia.Paint();
      line.setAntiAlias(true);
      line.setStyle(LINE);
      line.setStrokeCap(ROUND);
      const light = Skia.Paint();
      light.setAntiAlias(true);
      light.setBlendMode(PLUS);
      for (const r of all) {
        const b = (now - r.t0) / 1000 - RISE;
        const life = LIVES[r.shape];
        if (b < 0 || b > life) continue;
        const fade = Math.min(1, b * 9) * Math.max(0, 1 - b / life) ** 1.3;
        const x = r.x * w;
        if (night) glow(c, light, shaders[r.c], x, waterY + deep * 0.2, w * 0.2 * r.big, deep * 0.42, 0.34 * fade);
        line.setColor(colours[r.c]);
        for (let j = 0; j < 11; j++) {
          const d = (j + 0.6) / 11;
          const half = w * (0.012 + 0.05 * d) * r.big * (0.35 + 0.65 * Math.abs(Math.sin(t * 2.6 + j * 2.4 + r.seed)));
          const mid = x + Math.sin(t * 1.9 + j * 1.7) * w * 0.022 * (0.4 + d) + (chance(j + r.seed) - 0.5) * w * 0.05;
          line.setStrokeWidth(1.4 + d * 2.2);
          line.setAlphaf((night ? 0.5 : 0.36) * fade * (1 - d * 0.62));
          c.drawLine(mid - half, waterY + 5 + deep * 0.72 * d ** 1.35, mid + half, waterY + 5 + deep * 0.72 * d ** 1.35, line);
        }
      }
    });
  });
  return <Picture picture={picture} />;
}

/** Over everything, for the blink of an eye: walls, boats and fur catch the light. */
export function FireLight({ rockets, time, width: w, waterY, night }: Sky) {
  const { shaders, empty } = ready(night);
  const picture = useDerivedValue(() => {
    time.get();
    const all = rockets.get();
    if (!night || !all.length) return empty;
    const now = Date.now();
    return createPicture((c) => {
      const light = Skia.Paint();
      light.setBlendMode(PLUS);
      for (const r of all) {
        const b = (now - r.t0) / 1000 - RISE;
        if (b < 0 || b > 1.4) continue;
        glow(c, light, shaders[r.c], r.x * w, waterY, w * 0.95, w * 0.8, 0.2 * r.big * Math.exp(-3.6 * b));
      }
    });
  });
  return <Picture picture={picture} />;
}
