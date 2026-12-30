/** How somebody made of code plays: the pretend partner, and the robot in the tests. */
import type { Drawing } from '@/data/types';
import { type Boats, SEA } from '@/games/boats';
import { TALL } from '@/games/fold';
import { GOAL, type Ludo, SAFE, squareOf, YARD } from '@/games/ludo';
import { pack } from '@/lib/ink';

const pick = <A,>(a: readonly A[]) => a[Math.floor(Math.random() * a.length)];

/** Where one of theirs is hit but not sunk yet, she goes on next to it. Otherwise every second square, as everybody does who has played it twice. */
export function stone(b: Boats): number {
  const sea = b.other(b.turn);
  const hit = b.hit[sea];
  const free = (c: number) => c >= 0 && c < SEA * SEA && !hit.has(c);
  const near = [...hit].flatMap((c) => {
    const boat = b.boatAt(sea, c);
    if (!boat || b.sunk(sea, boat)) return [];
    return [c % SEA ? c - 1 : -1, c % SEA < SEA - 1 ? c + 1 : -1, c - SEA, c + SEA].filter(free);
  });
  if (near.length) return pick(near);
  const all = Array.from({ length: SEA * SEA }, (_, c) => c).filter(free);
  const every = all.filter((c) => ((c % SEA) + Math.floor(c / SEA)) % 2);
  return pick(every.length ? every : all);
}
/** Home first, then whoever can be sent back, then out of the yard, then whoever is furthest. */
export function piece(l: Ludo): number {
  const can = l.options();
  if (can.length < 2) return can[0] ?? -1;
  const side = l.side(l.turn);
  const worth = (i: number) => {
    const p = l.at[side][i];
    const to = p === YARD ? 0 : p + l.value;
    const square = squareOf(side, to);
    const sends = square !== undefined && !SAFE.has(square) && l.at[side ? 0 : 1].some((q) => squareOf(side ? 0 : 1, q) === square);
    return (to === GOAL ? 90 : 0) + (sends ? 70 : 0) + (p === YARD ? 40 : 0) + to / 10 + Math.random() * 12;
  };
  return can.sort((a, b) => worth(b) - worth(a))[0];
}

type Way = [number, number][];
/** A soft line through a few points, as a hand would draw it. */
function through(points: Way, closed = false): number[] {
  const p = closed ? [points[points.length - 1], ...points, points[0], points[1]] : [points[0], ...points, points[points.length - 1]];
  const out: number[] = [];
  for (let i = 1; i < p.length - 2; i++) {
    for (let k = 0; k < 10; k++) {
      const u = k / 10;
      const at = (j: 0 | 1) => 0.5 * (2 * p[i][j] + (p[i + 1][j] - p[i - 1][j]) * u + (2 * p[i - 1][j] - 5 * p[i][j] + 4 * p[i + 1][j] - p[i + 2][j]) * u * u + (3 * p[i][j] - p[i - 1][j] - 3 * p[i + 1][j] + p[i + 2][j]) * u * u * u);
      out.push(at(0), at(1));
    }
  }
  const last = p[p.length - 2];
  out.push(last[0], last[1]);
  return pack(out);
}
const stroke = (c: string, b: number, points: Way, closed = false) => ({ c, b, p: through(points, closed) });
const dot = (c: string, b: number, x: number, y: number) => ({ c, b, p: [x, y] });

/** What they draw at "Head, belly, feet": a cat, a teapot, and roller skates. */
export const herParts: Drawing[] = [
  { // the head of a cat, with a neck that runs over the edge
    h: TALL, s: [
      stroke('butter', 24, [[330, 300], [300, 120], [420, 190], [580, 190], [700, 120], [680, 300], [660, 430], [560, 510], [440, 510], [345, 430]], true),
      dot('ink', 44, 430, 330), dot('ink', 44, 575, 330),
      stroke('cherry', 12, [[480, 390], [505, 410], [530, 390]]), stroke('ink', 12, [[505, 412], [480, 450], [450, 440]]), stroke('ink', 12, [[505, 412], [530, 450], [562, 440]]),
      stroke('ink', 12, [[390, 400], [300, 385]]), stroke('ink', 12, [[390, 425], [305, 440]]), stroke('ink', 12, [[620, 400], [712, 385]]), stroke('ink', 12, [[620, 425], [708, 440]]),
      stroke('butter', 24, [[450, 512], [440, 580], [430, 655]]), stroke('butter', 24, [[555, 512], [565, 580], [580, 655]]),
    ],
  },
  { // a belly like a teapot
    h: TALL, s: [
      stroke('marina', 24, [[430, 10], [400, 90], [270, 210], [260, 390], [400, 520], [600, 520], [730, 390], [720, 210], [600, 90], [580, 10]]),
      stroke('marina', 24, [[268, 250], [170, 230], [140, 320], [190, 400], [268, 370]]), stroke('marina', 24, [[728, 330], [830, 300], [860, 200], [920, 170]]),
      dot('cherry', 44, 500, 190), dot('cherry', 44, 500, 300), dot('cherry', 44, 500, 410),
      stroke('marina', 24, [[420, 524], [410, 590], [405, 655]]), stroke('marina', 24, [[585, 524], [595, 590], [600, 655]]),
    ],
  },
  { // legs in striped socks, on rollerskates
    h: TALL, s: [
      stroke('blush', 24, [[405, 8], [400, 160], [395, 330]]), stroke('blush', 24, [[600, 8], [605, 160], [612, 330]]),
      stroke('cherry', 24, [[360, 90], [440, 96]]), stroke('cherry', 24, [[358, 180], [438, 186]]), stroke('cherry', 24, [[562, 90], [644, 96]]), stroke('cherry', 24, [[566, 180], [648, 186]]),
      stroke('basil', 24, [[395, 330], [300, 350], [230, 420], [250, 450], [440, 450], [440, 350]]), stroke('basil', 24, [[612, 330], [570, 350], [570, 450], [760, 450], [780, 420], [710, 350], [612, 330]]),
      dot('ink', 44, 280, 500), dot('ink', 44, 400, 500), dot('ink', 44, 610, 500), dot('ink', 44, 730, 500),
      stroke('ink', 12, [[150, 545], [500, 552], [850, 545]]),
    ],
  },
];
