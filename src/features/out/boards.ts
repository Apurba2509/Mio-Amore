/** The game you are in the middle of, painted for the home screen: the board as it lies there, and whose turn it is. */
import { ClipOp, Skia, TileMode } from '@shopify/react-native-skia';

import { gameOf } from '@/content/games';
import type { Look } from '@/data/look';
import type { Drawing } from '@/data/types';
import { FACES } from '@/features/home/casting';
import { COLS, Four, LYING, marksOf, Pairs, PAIRS, Quilt, QUILT, ROWS } from '@/games/rules';
import { FLUFF, HEART } from '@/games/shapes';
import type { Cast } from '@/scene/FeltOtter';

import { CARD, fill, fitted, grain, type Letters, loadLetters, otter, paint, picture, sheet, type SkCanvas, stroke, TONES, wool, words } from './box';
import { isWide, WORDY } from './paint';
import { boats, carrom, cricket, folded, ludo, type More, tug } from './tables';

export type Board =
  | { kind: 'quilt'; q: Quilt }
  | { kind: 'four'; f: Four }
  | { kind: 'pairs'; g: Pairs; looks: [Look, Look] }
  /** Somebody has drawn something, and it waits for a guess. Without ink they are still looking for the wool. */
  | { kind: 'draw'; ink?: Drawing }
  | { kind: 'know' }
  /** How high each of us has got. */
  | { kind: 'gelato'; mine: number; theirs: number }
  /** My tries at the word they hid. Without a word they have not hidden one yet. */
  | { kind: 'word'; word?: string; tries: string[] }
  | More;

type Colours = Record<string, string>;
type Tooth = Awaited<ReturnType<typeof picture>>;

const path = (d: string) => Skia.Path.MakeFromSVGString(d);
const fluff = path(FLUFF)!;
const heart = path(HEART)!;

export function tuft(c: SkCanvas, x: number, y: number, size: number, color: string) {
  c.save();
  c.translate(x, y);
  c.scale(size / 44, size / 44);
  c.drawPath(fluff, stroke(color, 3.4));
  c.drawCircle(0, 0, 17, fill(color));
  const shade = fill('#000000');
  shade.setShader(Skia.Shader.MakeRadialGradient({ x: -4.4, y: -7.6 }, 28, [Skia.Color('rgba(255,255,255,0.42)'), Skia.Color('rgba(255,255,255,0)'), Skia.Color('rgba(26,10,8,0.36)')], [0, 0.55, 1], TileMode.Clamp));
  c.drawCircle(0, 0, 18.6, shade);
  c.restore();
}

/** All boards fill a square of 1000 by 1000. */
function quilt(c: SkCanvas, tooth: Tooth, q: Quilt, colours: Colours) {
  sheet(c, tooth, 0, 0, 1000, 1000, TONES.cream.bg, 1000);
  const pad = 62;
  const u = (1000 - pad * 2) / QUILT;
  q.patches.forEach((p, i) => {
    if (!p) return;
    const [x, y] = [pad + (i % QUILT) * u + 13, pad + Math.floor(i / QUILT) * u + 13];
    c.drawRRect(Skia.RRectXY(Skia.XYWHRect(x, y, u - 26, u - 26), 8, 8), fill(colours[p], 0.88));
    for (const v of [0.2, 0.4, 0.6, 0.8]) {
      const at = v * (u - 26);
      const thread = stroke('#FFFFFF', 5, 0.3, [13, 11]);
      if (i % 2) c.drawLine(x + 10, y + at, x + u - 36, y + at, thread);
      else c.drawLine(x + at, y + 10, x + at, y + u - 36, thread);
    }
    c.save();
    c.translate(x + (u - 26) / 2, y + (u - 26) / 2);
    c.scale(u / 62, u / 62);
    c.drawPath(heart, fill('#FFFFFF', 0.86));
    c.restore();
  });
  for (let e = 0; e < LYING * 2; e++) {
    const k = e - LYING;
    const [x, y, dx, dy] = e < LYING ? [e % QUILT, Math.floor(e / QUILT), 1, 0] : [k % (QUILT + 1), Math.floor(k / (QUILT + 1)), 0, 1];
    const by = q.sewn.get(e);
    c.drawLine(pad + x * u, pad + y * u, pad + (x + dx) * u, pad + (y + dy) * u, by ? stroke(colours[by], 15, 1, [u / 6, u / 9]) : stroke(TONES.cream.line, 6, 1, [6, 17]));
  }
  for (let i = 0; i < (QUILT + 1) ** 2; i++) {
    const [x, y] = [pad + (i % (QUILT + 1)) * u, pad + Math.floor(i / (QUILT + 1)) * u];
    c.drawCircle(x + 2, y + 5, 18, fill('#3C1E14', 0.3));
    c.drawCircle(x, y, 17.5, fill('#FFFBF2'));
    c.drawCircle(x, y, 17.5, stroke('#D9C0A2', 3));
    c.drawCircle(x - 5, y, 3, fill('#8A6A52'));
    c.drawCircle(x + 5, y, 3, fill('#8A6A52'));
  }
}

function four(c: SkCanvas, tooth: Tooth, f: Four, colours: Colours) {
  const high = 930;
  c.save();
  c.translate(0, (1000 - high) / 2);
  sheet(c, tooth, 0, 0, 1000, high, '#C99F6C', 1000);
  const pad = 26;
  const u = (1000 - pad * 2) / COLS;
  for (let x = 0; x < COLS; x++) {
    const tube = Skia.RRectXY(Skia.XYWHRect(pad + x * u + 7, 30, u - 14, high - 58), 44, 44);
    c.drawRRect(tube, fill('#FFFAF0', 0.55));
    c.drawRRect(tube, stroke('#FFFFFF', 4, 0.8));
    f.cols[x].forEach((by, y) => tuft(c, pad + (x + 0.5) * u, high - 40 - (y + 0.5) * ((high - 78) / ROWS), Math.min(u - 14, (high - 78) / ROWS), colours[by]));
    c.drawLine(pad + x * u + 24, 70, pad + x * u + 24, high * 0.6, stroke('#FFFFFF', 8, 0.24));
  }
  c.restore();
}

async function pairs(g: Pairs, looks: [Look, Look]) {
  const shown = ['happy', 'loved', 'silly', 'grumpy', 'sleepy'];
  const faces = new Map<number, Awaited<ReturnType<typeof otter>>>();
  for (const n of new Set(g.cards.filter((_, i) => g.found[i]))) faces.set(n, await otter({ ...looks[n < PAIRS / 2 ? 0 : 1], ...FACES[shown[n % 5]] } as Cast));
  return (c: SkCanvas, tooth: Tooth, colours: Colours) => {
    const gap = 26;
    const [w, h] = [(1000 - gap * 4) / 5, (1000 - gap * 3) / 4];
    const tones = [TONES.butter.bg, TONES.blush.bg, TONES.sage.bg, TONES.marina.bg, TONES.cream.bg];
    g.cards.forEach((n, i) => {
      const [x, y] = [(i % 5) * (w + gap), Math.floor(i / 5) * (h + gap)];
      const card = Skia.RRectXY(Skia.XYWHRect(x, y, w, h), 14, 14);
      const by = g.found[i];
      sheet(c, tooth, x, y, w, h, by ? tones[n % 5] : '#8E2036', 1000);
      if (by) {
        c.save();
        c.clipRRect(card, ClipOp.Intersect, true);
        faces.get(n)?.(c, x + w * 0.03, y + h - w * 0.86, w * 0.94);
        c.restore();
        c.drawRRect(card, stroke(colours[by], 11));
      } else {
        c.drawRRect(Skia.RRectXY(Skia.XYWHRect(x + 14, y + 14, w - 28, h - 28), 8, 8), stroke('#E8B9A8', 4, 0.6));
        c.save();
        c.translate(x + w / 2, y + h / 2);
        c.scale(5.4, 5.4);
        c.drawPath(heart, fill('#E8B9A8', 0.9));
        c.restore();
      }
    });
  };
}

const DOME = path('M-40 8C-44 -22 -26 -41 0 -41S44 -22 40 8C43 17 33 23 27 15C22 24 11 25 7 16C2 25 -9 25 -13 16C-18 25 -29 23 -32 14C-37 20 -43 15 -40 8Z')!;
const CONE = path('M-37 2H37L6 112Q0 120 -6 112Z')!;
const LATTICE = path('M-30 26L10 104M-20 4L20 82M6 4L30 44M30 26L-10 104M20 4L-20 82M-6 4L-30 44')!;
const FLAVOURS = ['#EFA3A0', '#F6E49A', '#B4C68E', '#FFF7E8', '#8C5C40', '#A698CF', '#F1AC68'];

function gelato(c: SkCanvas, l: Letters, tooth: Tooth, o: { mine: number; theirs: number }, colours: [string, string]) {
  sheet(c, tooth, 0, 0, 1000, 1000, '#C4E0E4', 1000);
  c.drawCircle(830, 180, 78, fill('#F0C258'));
  c.drawCircle(830, 180, 96, stroke('#F0C258', 8, 1, [12, 20]));
  // As many as fit. The number on the flag says the rest.
  const n = Math.max(1, Math.min(6, Math.max(o.mine, o.theirs)));
  c.save();
  c.translate(460, 690);
  c.scale(2.5, 2.5);
  c.drawPath(CONE, fill('#DDA75F'));
  c.drawPath(LATTICE, stroke('#B67F3E', 3, 1, [7, 4.5]));
  for (let i = 0; i < n; i++) {
    const color = FLAVOURS[(Math.max(o.mine, o.theirs) - n + i + 700) % 7];
    c.save();
    c.translate(i ? ((i * 37) % 11) - 5 : 0, -16 - i * 41);
    c.drawPath(DOME, stroke(color, 5, 1, [1.8, 3.2]));
    c.drawPath(DOME, fill(color));
    c.drawCircle(-12, -18, 13, fill('#FFFFFF', 0.28));
    c.restore();
  }
  c.restore();
  const flag = (y: number, text: string, color: string) => {
    c.drawLine(620, y, 690, y, stroke(color, 9, 1, [16, 14]));
    c.drawRRect(Skia.RRectXY(Skia.XYWHRect(690, y - 48, 230, 96), 10, 10), fill(color));
    words(l, text, { face: 'Yeseva', size: 66, w: 230, align: 'center', color: '#FFFDF6', lead: 1 }).paint(c, 690, y - 38);
  };
  const at = (v: number) => 690 - Math.min(n, Math.max(1, v)) * 100 + 10;
  if (o.theirs) flag(at(o.theirs), String(o.theirs), colours[1]);
  if (o.mine && o.mine !== o.theirs) flag(Math.abs(at(o.mine) - at(o.theirs)) < 100 && o.theirs ? at(o.theirs) + 112 : at(o.mine), String(o.mine), colours[0]);
}

function tiles(c: SkCanvas, l: Letters, tooth: Tooth, o: { word?: string; tries: string[] }) {
  sheet(c, tooth, 0, 0, 1000, 1000, TONES.cream.bg, 1000);
  const len = o.word?.length ?? 5;
  const rows = Math.min(5, Math.max(3, o.tries.length + 1));
  const u = Math.min(860 / len, 820 / rows);
  const [x0, y0] = [500 - (u * len) / 2, 500 - (u * rows) / 2];
  const look = { here: ['#A9C188', '#5F7A4B', '#24331A'], there: [TONES.butter.bg, '#B98A2E', TONES.butter.ink], no: ['#E7DACA', '#CDB99E', '#8D7767'] } as const;
  const shown = o.tries.slice(-(rows - 1));
  for (let r = 0; r < rows; r++) {
    const g = shown[r];
    const m = g && o.word ? marksOf(g, o.word) : undefined;
    for (let i = 0; i < len; i++) {
      const [x, y] = [x0 + i * u + u * 0.06, y0 + r * u + u * 0.06];
      const box = Skia.RRectXY(Skia.XYWHRect(x, y, u * 0.88, u * 0.88), 14, 14);
      const [bg, edge, ink] = m ? look[m[i]] : ['#FFFDF6', '#D9C6AC', '#3A2422'];
      c.drawRRect(box, fill(bg));
      c.drawRRect(Skia.RRectXY(Skia.XYWHRect(x + 12, y + 12, u * 0.88 - 24, u * 0.88 - 24), 8, 8), stroke(edge, 6, 0.9, [15, 11]));
      if (g) words(l, g[i], { face: 'Yeseva', size: u * 0.54, w: u * 0.88, align: 'center', color: ink, lead: 1 }).paint(c, x, y + u * 0.14);
    }
  }
}

/** The board, and next to it or below it what there is to do. Without a game, an invitation. */
export async function paintGame({ board, title, says, turn, me, them, colours, w, h }: { board?: Board; title: string; says: string; turn: 'me' | 'them'; me: Cast; them: Cast; colours: Colours; w: number; h: number }) {
  const [l, tooth, mine, theirs] = [await loadLetters(), await picture(CARD), await otter(me), await otter(them)];
  const cards = board?.kind === 'pairs' ? await pairs(board.g, board.looks) : undefined;
  const t = TONES[board ? gameOf(board.kind)!.tone : 'blush'];
  const mineIs = colours.me ?? Object.values(colours)[0];
  const [a, b] = [mineIs, Object.values(colours).find((x) => x !== mineIs) ?? mineIs];
  const wide = isWide(w, h, board ? WORDY : undefined);
  const k = Math.min(w, h);
  return paint(w, h, (c) => {
    c.drawRect(Skia.XYWHRect(0, 0, w, h), fill(t.bg));
    grain(c, tooth, w, h, 1);
    if (!board) {
      // Two otters at an empty table, and the wool already lies there.
      const size = k * 0.56;
      const mid = wide ? w * 0.7 : w / 2;
      theirs(c, mid + size * 0.44 - size / 2, h - size * 0.72, size);
      mine(c, mid - size * 0.44 - size / 2, h - size * 0.72, size);
      const balls: [number, number, string][] = wide ? [[0.06, 0.16, a], [0.16, 0.86, b], [0.3, 0.88, a], [0.45, 0.13, b]] : [[0.12, 0.13, a], [0.88, 0.1, b], [0.9, 0.36, a], [0.1, 0.4, b]];
      for (const [x, y, color] of balls) tuft(c, w * x, h * y, k * 0.15, color);
      const [tx, tw] = wide ? [w * 0.06, w * 0.42] : [w * 0.16, w * 0.68];
      const head = fitted(l, title, { face: 'Yeseva', size: k * 0.15, w: tw, align: 'center', color: t.ink, lines: 2, lead: 1.1 }, k * 0.09);
      head.paint(c, tx, wide ? (h - head.getHeight()) / 2 - k * 0.04 : h * 0.16);
      return;
    }
    const size = wide ? h * 0.84 : Math.min(w * 0.88, h * 0.7);
    const [x, y] = wide ? [h * 0.09, h * 0.08] : [(w - size) / 2, h * 0.06];
    c.save();
    c.rotate(-1.4, x + size / 2, y + size / 2);
    c.translate(x, y);
    c.scale(size / 1000, size / 1000);
    if (board.kind === 'quilt') quilt(c, tooth, board.q, colours);
    else if (board.kind === 'four') four(c, tooth, board.f, colours);
    else if (board.kind === 'pairs') cards?.(c, tooth, colours);
    else if (board.kind === 'draw') {
      sheet(c, tooth, 0, 0, 1000, 1000, TONES.cream.bg, 1000);
      if (board.ink) wool(c, board.ink, 70, 70, 860, 860);
      else words(l, '?', { face: 'Yeseva', size: 560, w: 1000, align: 'center', color: '#D9C0A2', lead: 1 }).paint(c, 0, 180);
    } else if (board.kind === 'gelato') gelato(c, l, tooth, board, [a, b]);
    else if (board.kind === 'word') tiles(c, l, tooth, board);
    else if (board.kind === 'carrom') carrom(c, tooth, board, colours);
    else if (board.kind === 'ludo') ludo(c, tooth, board, colours);
    else if (board.kind === 'boats') boats(c, tooth, board, colours);
    else if (board.kind === 'cricket') cricket(c, l, tooth, board, [a, b]);
    else if (board.kind === 'tug') tug(c, tooth, board, [a, b]);
    else if (board.kind === 'fold') folded(c, tooth, board, [a, b]);
    else {
      // Two cards to choose from.
      for (const [dx, tone, tilt] of [[0, 'butter', -5], [510, 'marina', 4]] as const) {
        c.save();
        c.rotate(tilt, dx + 245, 500);
        sheet(c, tooth, dx + 10, 210, 470, 600, tone === 'butter' ? TONES.cream.bg : TONES[tone].bg, 1000);
        words(l, '?', { face: 'Yeseva', size: 330, w: 470, align: 'center', color: TONES[tone].ink, lead: 1 }).paint(c, dx + 10, 330);
        c.restore();
      }
    }
    c.restore();
    const cast = turn === 'me' ? mine : theirs;
    if (wide) {
      const [tx, tw] = [x + size + h * 0.1, w - x - size - h * 0.16];
      const head = fitted(l, says, { face: 'Yeseva', size: h * 0.17, w: tw, color: t.ink, lines: 2, lead: 1.1 }, h * 0.1);
      head.paint(c, tx, h * 0.1);
      fitted(l, title, { face: 'Sans', size: h * 0.09, w: tw, color: t.ink }, h * 0.06).paint(c, tx, h * 0.12 + head.getHeight());
      const f = h * 0.52;
      cast(c, w - f * 0.98, h - f * 0.66, f);
    } else {
      const top = y + size;
      const room = h - top;
      const f = Math.min(room * 1.35, w * 0.34);
      cast(c, w * 0.03, h - f * 0.72, f);
      const [tx, tw] = [w * 0.05 + f * 0.95, w * 0.9 - f * 0.95];
      const head = fitted(l, says, { face: 'Yeseva', size: Math.min(k * 0.12, room * 0.5), w: tw, color: t.ink }, k * 0.06);
      head.paint(c, tx, top + (room - head.getHeight() - k * 0.07) / 2);
      fitted(l, title, { face: 'Sans', size: k * 0.062, w: tw, color: t.ink }, k * 0.045).paint(c, tx, top + (room - head.getHeight() - k * 0.07) / 2 + head.getHeight());
    }
  });
}
