/** The boards of the games that came later, painted for the home screen. Each fills a square of 1000 by 1000. */
import { Skia, type SkCanvas, type SkImage } from '@shopify/react-native-skia';

import type { Uid } from '@/data/types';
import { type Boat, type Boats, cellsOf, SEA } from '@/games/boats';
import { BASE, type Carrom, CORNER, FROM, HOLE, MAN, MEN, ownerOf, QUEEN, TO, WOOD } from '@/games/carrom';
import { type Ludo, placeOf, SAFE, WAY } from '@/games/ludo';
import { FINGERS, HANDS, HEART, PALM, THUMB } from '@/games/shapes';

import { fill, type Letters, sheet, stroke, TONES, words } from './box';

export type More =
  /** `flip`: whoever did not begin sees it from the other side. */
  | { kind: 'carrom'; c: Carrom; flip: boolean }
  | { kind: 'ludo'; l: Ludo; flip: boolean }
  /** Always their sea, with what I have found out about it. Where mine lie is nobody’s business who looks at my phone. */
  | { kind: 'boats'; b: Boats; me: Uid }
  | { kind: 'cricket'; mine: number; theirs: number; bats: 'me' | 'them' }
  | { kind: 'tug'; rounds: (0 | 1 | 'tie')[] }
  | { kind: 'fold'; parts: number };
type Of<K extends More['kind']> = Extract<More, { kind: K }>;
type Colours = Record<string, string>;
type Tooth = SkImage | null;

const path = (d: string) => Skia.Path.MakeFromSVGString(d)!;
const heart = path(HEART);
const [RED, DARK] = ['#B0223C', '#5B4338'];

function button(c: SkCanvas, x: number, y: number, r: number, color: string, queen = false) {
  c.drawCircle(x + r * 0.06, y + r * 0.12, r, fill('#1A0A08', 0.28));
  c.drawCircle(x, y, r, fill(color));
  c.drawCircle(x - r * 0.3, y - r * 0.34, r * 0.5, fill('#FFFFFF', 0.16));
  c.drawCircle(x, y, r * 0.68, stroke('#FFFFFF', r * 0.09, 0.42));
  if (queen) {
    c.save();
    c.translate(x, y);
    c.scale(r / 13, r / 13);
    c.drawPath(heart, fill(RED));
    c.restore();
    return;
  }
  const d = r * 0.24;
  c.drawLine(x - d, y - d, x + d, y + d, stroke('#FFF6E6', r * 0.13));
  c.drawLine(x + d, y - d, x - d, y + d, stroke('#FFF6E6', r * 0.13));
}

export function carrom(c: SkCanvas, tooth: Tooth, { c: t, flip }: Of<'carrom'>, colours: Colours) {
  sheet(c, tooth, 0, 0, 1000, 1000, '#94643F', 1000);
  c.save();
  c.translate(52, 52);
  c.scale(0.896, 0.896);
  c.drawRect(Skia.XYWHRect(0, 0, WOOD, WOOD), fill('#F1DFBC'));
  for (const turn of [0, 90, 180, 270]) {
    c.save();
    c.rotate(turn, WOOD / 2, WOOD / 2);
    for (const d of [-MAN, MAN]) c.drawLine(FROM, WOOD - BASE + d, TO, WOOD - BASE + d, stroke(DARK, 6, 1, [20, 11]));
    for (const x of [FROM - 8, TO + 8]) c.drawCircle(x, WOOD - BASE, MAN, fill(RED));
    c.drawLine(150, 150, 372, 372, stroke(DARK, 5, 0.9, [17, 10]));
    c.restore();
  }
  c.drawCircle(500, 500, 136, stroke(DARK, 6, 1, [20, 11]));
  c.drawCircle(500, 500, 118, stroke(RED, 5, 1, [6, 13]));
  for (const x of [CORNER, WOOD - CORNER]) for (const y of [CORNER, WOOD - CORNER]) {
    c.drawCircle(x, y, HOLE + 9, fill('#7A5033'));
    c.drawCircle(x, y, HOLE + 1, fill('#1F1110'));
    c.drawCircle(x, y, HOLE + 4, stroke('#F0D2A4', 5, 1, [13, 9]));
  }
  for (let i = MEN - 1; i >= 0; i--) {
    const [x, y] = [t.lie[i * 2], t.lie[i * 2 + 1]];
    const of = ownerOf(i);
    // A little larger than they are, or on a small widget they are only dots.
    if (x >= 0) button(c, flip ? WOOD - x : x, flip ? WOOD - y : y, MAN * 1.12, of === undefined ? '#E9B94A' : colours[t.who[of]], i === QUEEN);
  }
  c.restore();
}

export function ludo(c: SkCanvas, tooth: Tooth, { l, flip }: Of<'ludo'>, colours: Colours) {
  sheet(c, tooth, 0, 0, 1000, 1000, '#FFFBF2', 1000);
  const [mine, theirs] = [colours[l.who[flip ? 1 : 0]], colours[l.who[flip ? 0 : 1]]];
  const u = 960 / 15;
  c.save();
  c.translate(20, 20);
  const square = (x: number, y: number, color: string) => {
    const box = Skia.RRectXY(Skia.XYWHRect(x * u + 3, y * u + 3, u - 6, u - 6), 7, 7);
    c.drawRRect(box, fill(color));
    c.drawRRect(box, stroke('#D9C6AC', 3));
  };
  for (const [x, y, color] of [[0, 9, mine], [9, 0, theirs], [0, 0, '#EFE3CD'], [9, 9, '#EFE3CD']] as const) {
    c.drawRRect(Skia.RRectXY(Skia.XYWHRect(x * u + 9, y * u + 9, u * 6 - 18, u * 6 - 18), 18, 18), fill(color));
    c.drawRRect(Skia.RRectXY(Skia.XYWHRect(x * u + 30, y * u + 30, u * 6 - 60, u * 6 - 60), 14, 14), stroke('#FFFFFF', 6, 0.6, [20, 14]));
  }
  WAY.forEach(([x, y], i) => square(x, y, i === 0 ? mine : i === 26 ? theirs : '#FFFBF2'));
  for (let i = 1; i < 6; i++) {
    square(7, 14 - i, mine);
    square(7, i, theirs);
    square(i, 7, '#EFE3CD');
    square(14 - i, 7, '#EFE3CD');
  }
  for (const i of SAFE) if (i % 26) c.drawCircle((WAY[i][0] + 0.5) * u, (WAY[i][1] + 0.5) * u, u * 0.24, stroke('#B98A2E', 5, 1, [9, 7]));
  c.save();
  c.translate(6 * u, 6 * u);
  c.scale(u / 20, u / 20);
  c.drawPath(path('M0 60L30 30L60 60Z'), fill(mine));
  c.drawPath(path('M0 0L30 30L60 0Z'), fill(theirs));
  c.drawPath(path('M0 0L30 30L0 60ZM60 0L30 30L60 60Z'), fill('#E4D5BC'));
  c.translate(30, 30);
  c.scale(1.5, 1.5);
  c.drawPath(heart, fill(RED));
  c.restore();
  for (const side of [0, 1] as const) l.at[side].forEach((p, i) => {
    const [x, y] = placeOf(side, p, i);
    button(c, ((flip ? 14 - x : x) + 0.5) * u, ((flip ? 14 - y : y) + 0.5) * u, u * 0.6, colours[l.who[side]]);
  });
  c.restore();
}

function boat(c: SkCanvas, b: Boat, u: number, color: string, gone: boolean) {
  const long = b.len * u;
  c.save();
  c.translate((b.at % SEA) * u, Math.floor(b.at / SEA) * u);
  if (b.down) {
    c.rotate(90, 0, 0);
    c.translate(0, -u);
  }
  const k = u / 40;
  c.scale(k, k);
  const L = long / k;
  const hull = path(`M4 20C${L * 0.12} 5 ${L * 0.24} 4 ${L * 0.34} 4H${L * 0.66}C${L * 0.76} 4 ${L * 0.88} 5 ${L - 4} 20C${L * 0.88} 35 ${L * 0.76} 36 ${L * 0.66} 36H${L * 0.34}C${L * 0.24} 36 ${L * 0.12} 35 4 20Z`);
  c.drawPath(hull, fill(gone ? '#CDBFA8' : '#FFFBF2', gone ? 0.7 : 1));
  c.drawPath(hull, stroke('#8A6A52', 1.6, 0.5));
  c.drawPath(path(`M${L / 2 - 19} 20L${L / 2} 8.5L${L / 2 + 19} 20L${L / 2} 31.5Z`), fill(color, gone ? 0.6 : 1));
  c.restore();
}
/** As long as they are still being hidden: any five, only for the picture. */
const ANY: Boat[] = [{ at: 10, len: 4 }, { at: 22, len: 3, down: 1 }, { at: 33, len: 3 }, { at: 48, len: 2, down: 1 }, { at: 59, len: 2 }];
export function boats(c: SkCanvas, tooth: Tooth, { b, me }: Of<'boats'>, colours: Colours) {
  sheet(c, tooth, 0, 0, 1000, 1000, '#9CC3D6', 1000);
  const sea = b.other(me);
  const u = 960 / SEA;
  c.save();
  c.translate(20, 20);
  for (let i = 1; i < SEA; i++) {
    c.drawLine(i * u, 10, i * u, 950, stroke('#2F5D78', 3, 0.24, [12, 12]));
    c.drawLine(10, i * u, 950, i * u, stroke('#2F5D78', 3, 0.24, [12, 12]));
  }
  c.drawRRect(Skia.RRectXY(Skia.XYWHRect(4, 4, 952, 952), 10, 10), stroke('#2F5D78', 5, 0.5, [24, 15]));
  // Only what lies on the ground already.
  for (const x of b.ready ? b.fleet[sea]! : ANY) if (!b.ready || b.sunk(sea, x)) boat(c, x, u, colours[sea], b.ready);
  for (const at of b.hit[sea]) {
    const [x, y] = [((at % SEA) + 0.5) * u, (Math.floor(at / SEA) + 0.5) * u];
    const hit = b.fleet[sea]?.some((o) => cellsOf(o).includes(at));
    if (hit) {
      c.drawCircle(x, y, u * 0.34, fill('#2B5A78', 0.9));
      c.drawLine(x - u * 0.18, y - u * 0.18, x + u * 0.18, y + u * 0.18, stroke('#E2485D', u * 0.13));
      c.drawLine(x + u * 0.18, y - u * 0.18, x - u * 0.18, y + u * 0.18, stroke('#E2485D', u * 0.13));
    } else {
      c.drawCircle(x, y, u * 0.08, fill('#FFFFFF'));
      c.drawCircle(x, y, u * 0.21, stroke('#FFFFFF', 6));
      c.drawCircle(x, y, u * 0.35, stroke('#FFFFFF', 5, 0.6, [16, 11]));
    }
  }
  c.restore();
}

function glove(c: SkCanvas, n: number, color: string, x: number, y: number, k: number, flip: boolean) {
  c.save();
  c.translate(x, y);
  c.rotate(flip ? -12 : 12, 50 * k, 100 * k);
  c.scale(flip ? -k : k, k);
  if (flip) c.translate(-100, 0);
  c.drawRRect(Skia.RRectXY(Skia.XYWHRect(31, 104, 44, 27), 5, 5), fill('#FFF6E6'));
  c.drawLine(33, 113, 73, 113, stroke(color, 3));
  c.drawLine(33, 121, 73, 121, stroke(color, 3));
  const hand = HANDS[n];
  const lines = [...FINGERS.map((f, i) => f[hand[i + 1] ? 0 : 1])].map(path);
  for (const d of lines) {
    c.drawPath(d, stroke('#1A0A08', 16, 0.2));
    c.drawPath(d, stroke(color, 13.4));
    c.drawPath(d, stroke('#FFFFFF', 3.2, 0.26, [3.4, 4.4]));
  }
  c.drawPath(path(PALM), fill(color));
  const thumb = path(THUMB[hand[0] ? 0 : 1]);
  c.drawPath(thumb, stroke('#1A0A08', 16, 0.22));
  c.drawPath(thumb, stroke(color, 13.4));
  c.restore();
}
export function cricket(c: SkCanvas, l: Letters, tooth: Tooth, o: Of<'cricket'>, colours: [string, string]) {
  sheet(c, tooth, 0, 0, 1000, 1000, TONES.sage.bg, 1000);
  c.drawRect(Skia.XYWHRect(390, 0, 220, 1000), fill('#F1E3C4', 0.6));
  for (const x of [455, 500, 545]) c.drawLine(x, 70, x, 270, stroke('#C99F6C', 24));
  c.drawLine(440, 58, 560, 58, stroke('#8A5A36', 16));
  const at = (n: number, x: number, bats: boolean) => words(l, String(n), { face: 'Yeseva', size: 210, w: 380, align: 'center', color: bats ? TONES.sage.ink : '#7C8D66', lead: 1 }).paint(c, x, 60);
  at(o.mine, 10, o.bats === 'me');
  at(o.theirs, 610, o.bats === 'them');
  glove(c, 4, colours[0], 70, 330, 4.4, false);
  glove(c, 2, colours[1], 490, 330, 4.4, true);
}

export function tug(c: SkCanvas, tooth: Tooth, o: Of<'tug'>, colours: [string, string]) {
  sheet(c, tooth, 0, 0, 1000, 1000, '#CFE6EA', 1000);
  const wave = (y: number, color: string) => {
    const d = `M0 ${y}${Array.from({ length: 11 }, () => 'q25 -26 50 0t50 0').join('')}V1000H0Z`;
    c.save();
    c.clipRect(Skia.XYWHRect(0, 0, 1000, 1000), 1, true);
    c.drawPath(path(d), fill(color));
    c.restore();
  };
  wave(690, '#7FB6C6');
  for (const x of [0, 690]) {
    for (const post of [70, 240]) c.drawLine(x + post, 620, x + post, 975, stroke('#6B452D', 34));
    c.drawRRect(Skia.RRectXY(Skia.XYWHRect(x, 590, 310, 62), 10, 10), fill('#C2935F'));
    c.drawLine(x, 652, x + 310, 652, stroke('#8A5A36', 10));
  }
  wave(820, '#5E9FB4');
  const won = o.rounds.reduce((n: number, r) => n + (r === 0 ? 1 : r === 1 ? -1 : 0), 0);
  const mid = 500 - won * 70;
  const rope = path('M60 470Q500 520 940 470');
  c.drawPath(rope, stroke('#D8B081', 42));
  c.drawPath(rope, stroke('#8A5A36', 34, 0.5, [8, 28]));
  c.drawPath(path(`M${mid - 10} 505L${mid - 60} 640L${mid - 16} 612L${mid + 6} 655L${mid + 26} 512Z`), fill(RED));
  c.drawRRect(Skia.RRectXY(Skia.XYWHRect(mid - 26, 455, 52, 72), 9, 9), fill('#C62A44'));
  for (const [x, color] of [[120, colours[0]], [210, colours[0]], [790, colours[1]], [880, colours[1]]] as const) {
    c.drawCircle(x, 480, 52, fill('#1A0A08', 0.2));
    c.drawCircle(x, 474, 52, fill(color));
    c.drawLine(x - 16, 486, x - 16, 512, stroke('#1A0A08', 9, 0.3));
    c.drawLine(x + 16, 486, x + 16, 512, stroke('#1A0A08', 9, 0.3));
  }
  for (let i = 0; i < 3; i++) {
    const r = o.rounds[i];
    if (r !== undefined) c.drawCircle(400 + i * 100, 170, 34, fill(r === 'tie' ? '#FFFBF2' : colours[r]));
    c.drawCircle(400 + i * 100, 170, 34, stroke('#3A2422', 7, 0.7));
  }
}

export function folded(c: SkCanvas, tooth: Tooth, o: Of<'fold'>, colours: [string, string]) {
  // As many layers as I have drawn parts, and only the ends of the lines look out.
  for (let i = 0; i <= o.parts; i++) {
    c.save();
    c.rotate(i % 2 ? 2.4 : -2.2, 500, 500);
    sheet(c, tooth, 40, 210 - i * 26, 920, 560, i % 2 ? '#F1E4CC' : TONES.cream.bg, 1000);
    c.restore();
  }
  const y = 210 - o.parts * 26;
  c.drawLine(80, y + 500, 920, y + 500, stroke('#B79C8A', 8, 1, [32, 22]));
  for (const [x, color] of [[430, colours[0]], [560, colours[0]]] as const) {
    c.drawLine(x, y + 500, x + (x < 500 ? -10 : 12), y + 610, stroke(color, 34));
    c.drawLine(x, y + 500, x + (x < 500 ? -10 : 12), y + 610, stroke('#FFFFFF', 8, 0.4, [16, 18]));
  }
  c.save();
  c.translate(500, y + 270);
  c.scale(15, 15);
  c.drawPath(heart, stroke('#D9C0A2', 1.2, 1, [2.6, 1.9]));
  c.restore();
}
