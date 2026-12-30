/**
 * Carrom, as it is played in the club round the corner: nine each and the queen, one striker, four
 * holes. Two halves. The wood: how discs slide, knock and fall. And the rules: what that means.
 *
 * Whoever strikes works it out on their phone. What is sent is how they struck, and how it lay
 * afterwards. The other phone lets the same wood run from the same strike, so one sees it happen, and
 * in the end puts everything where it was said to be. Even if two phones should ever disagree in the
 * last digit, nobody's board looks different.
 *
 * Measures: the wood is 1000 by 1000. Whoever began the game sits at the bottom.
 */
import type { Uid } from '@/data/types';

import type { End, Table } from './rules';

export const WOOD = 1000;
export const [MAN, STRIKER] = [25, 33];
/** How wide a hole is, and how far its middle is from both edges. */
export const [HOLE, CORNER] = [47, 41];
/** The line one strikes from: so far from the own edge, and from here to there. */
export const BASE = 152;
export const [FROM, TO] = [196, 804];
/** The queen, nine of the first, nine of the second. After them, only while something moves, the striker. */
export const MEN = 19;
export const QUEEN = 0;
export const ownerOf = (i: number): 0 | 1 | undefined => (i === QUEEN || i >= MEN ? undefined : i <= 9 ? 0 : 1);

/** Steps for one second. So small that nothing ever jumps over anything. */
export const RATE = 240;
/** The hardest strike, in units a second. */
export const HARDEST = 3500;
const [DRAG, AIR, WALL, KNOCK, HEAVY] = [1180, 0.28, 0.7, 0.9, 2.2];

/** Everything on the wood, and how fast it goes. The striker is the last one. */
export interface World {
  x: number[];
  y: number[];
  vx: number[];
  vy: number[];
  /** 1 as long as it has not fallen. */
  on: number[];
  /** What has fallen, in that order. */
  got: number[];
}
/**
 * One step further. Gives back how hard the hardest knock was, for the ear and the finger.
 *
 * This runs four times for every picture, on the thread that draws. So it is written plainly: no small
 * arrays, no unpacking, nothing that has to be tidied up afterwards. It made the difference between 24
 * and 60 pictures a second.
 */
export function step(w: World): number {
  'worklet';
  const x = w.x;
  const y = w.y;
  const vx = w.vx;
  const vy = w.vy;
  const on = w.on;
  const n = x.length;
  let loud = 0;
  for (let i = 0; i < n; i++) {
    if (!on[i]) continue;
    let px = x[i];
    let py = y[i];
    let ax = vx[i];
    let ay = vy[i];
    const moves = ax !== 0 || ay !== 0;
    if (moves) {
      const v = Math.sqrt(ax * ax + ay * ay);
      const left = v - (DRAG + AIR * v) / RATE;
      if (left > 0) {
        ax *= left / v;
        ay *= left / v;
        px += ax / RATE;
        py += ay / RATE;
      } else ax = ay = 0;
    }
    // Over a hole there is no edge to bounce off.
    const cx = px < WOOD / 2 ? CORNER : WOOD - CORNER;
    const cy = py < WOOD / 2 ? CORNER : WOOD - CORNER;
    const hx = px - cx;
    const hy = py - cy;
    if (hx * hx + hy * hy < HOLE * HOLE) {
      on[i] = 0;
      vx[i] = vy[i] = 0;
      x[i] = cx;
      y[i] = cy;
      w.got.push(i);
      continue;
    }
    const r = i === MEN ? STRIKER : MAN;
    if (px < r) {
      px = r;
      if (ax < 0) {
        if (-ax * 0.5 > loud) loud = -ax * 0.5;
        ax = -ax * WALL;
      }
    } else if (px > WOOD - r) {
      px = WOOD - r;
      if (ax > 0) {
        if (ax * 0.5 > loud) loud = ax * 0.5;
        ax = -ax * WALL;
      }
    }
    if (py < r) {
      py = r;
      if (ay < 0) {
        if (-ay * 0.5 > loud) loud = -ay * 0.5;
        ay = -ay * WALL;
      }
    } else if (py > WOOD - r) {
      py = WOOD - r;
      if (ay > 0) {
        if (ay * 0.5 > loud) loud = ay * 0.5;
        ay = -ay * WALL;
      }
    }
    x[i] = px;
    y[i] = py;
    vx[i] = ax;
    vy[i] = ay;
  }
  for (let i = 0; i < n - 1; i++) {
    if (!on[i]) continue;
    for (let j = i + 1; j < n; j++) {
      const reach = j === MEN ? MAN + STRIKER : MAN * 2;
      const dx = x[j] - x[i];
      if (dx >= reach || dx <= -reach || !on[j]) continue;
      const dy = y[j] - y[i];
      if (dy >= reach || dy <= -reach) continue;
      const d2 = dx * dx + dy * dy;
      if (d2 >= reach * reach || d2 === 0) continue;
      const d = Math.sqrt(d2);
      const nx = dx / d;
      const ny = dy / d;
      // The striker is heavier, so it gives way less.
      const a = j === MEN ? HEAVY / (1 + HEAVY) : 0.5;
      const b = 1 - a;
      const deep = reach - d;
      x[i] -= nx * deep * a;
      y[i] -= ny * deep * a;
      x[j] += nx * deep * b;
      y[j] += ny * deep * b;
      const v = (vx[j] - vx[i]) * nx + (vy[j] - vy[i]) * ny;
      if (v >= 0) continue;
      if (-v > loud) loud = -v;
      const push = -(1 + KNOCK) * v;
      vx[i] -= nx * push * a;
      vy[i] -= ny * push * a;
      vx[j] += nx * push * b;
      vy[j] += ny * push * b;
    }
  }
  return loud;
}
export function still(w: World): boolean {
  'worklet';
  for (let i = 0; i < w.x.length; i++) if (w.on[i] && (w.vx[i] !== 0 || w.vy[i] !== 0)) return false;
  return true;
}

/** Where every man lies: x, y, x, y, and -1, -1 for one that has fallen. */
export type Lie = number[];
/** The queen in the middle, six round her, twelve round them, one of each by turns. */
export function laid(): Lie {
  const at: Lie = Array(MEN * 2).fill(0);
  const put = (i: number, x: number, y: number) => {
    at[i * 2] = Math.round((WOOD / 2 + x) * 10) / 10;
    at[i * 2 + 1] = Math.round((WOOD / 2 + y) * 10) / 10;
  };
  // A hair of air between them, or they would push each other apart before anybody has struck.
  const d = MAN * 2 + 0.6;
  put(QUEEN, 0, 0);
  const free = [1, 10];
  const next = (side: 0 | 1) => free[side]++;
  for (let k = 0; k < 6; k++) {
    const a = (k * Math.PI) / 3 + Math.PI / 6;
    put(next((k % 2) as 0 | 1), Math.cos(a) * d, Math.sin(a) * d);
  }
  for (let k = 0; k < 12; k++) {
    const a = (k * Math.PI) / 6 + Math.PI / 6;
    const r = k % 2 ? d * Math.sqrt(3) : d * 2;
    put(next(k % 2 ? 1 : 0), Math.cos(a) * r, Math.sin(a) * r);
  }
  return at;
}
/** The wood in the moment of the strike. `x` is where the striker lies on the line, `side` whose line it is. */
export function struck(lie: Lie, side: 0 | 1, x: number, v: readonly [number, number]): World {
  const men = Array.from({ length: MEN }, (_, i) => i);
  return {
    x: [...men.map((i) => lie[i * 2]), x],
    y: [...men.map((i) => lie[i * 2 + 1]), side ? BASE : WOOD - BASE],
    vx: [...men.map(() => 0), v[0]],
    vy: [...men.map(() => 0), v[1]],
    on: [...men.map((i) => (lie[i * 2] < 0 ? 0 : 1)), 1],
    got: [],
  };
}
/** Until everything lies still. For whoever does not want to watch. */
export function run(w: World): World {
  for (let i = 0; i < RATE * 14 && !still(w); i++) step(w);
  return w;
}
export function lieOf(w: World): Lie {
  'worklet';
  const out: Lie = [];
  for (let i = 0; i < MEN; i++) out.push(w.on[i] ? Math.round(w.x[i] * 10) / 10 : -1, w.on[i] ? Math.round(w.y[i] * 10) / 10 : -1);
  return out;
}
/** Does a striker have room there? */
export function roomAt(lie: Lie, side: 0 | 1, x: number): boolean {
  'worklet';
  const y = side ? BASE : WOOD - BASE;
  for (let i = 0; i < MEN; i++) {
    const dx = lie[i * 2] - x;
    const dy = lie[i * 2 + 1] - y;
    if (lie[i * 2] >= 0 && dx * dx + dy * dy < (MAN + STRIKER + 1) * (MAN + STRIKER + 1)) return false;
  }
  return true;
}

export interface Sight {
  /** Where the striker is when it meets something. */
  x: number;
  y: number;
  /** Whom it knocks. -1: the edge. -2: it falls into a hole itself. */
  hit: number;
  /** Which way that one goes off. */
  ox: number;
  oy: number;
}
/** Along the line somebody aims at. `dx`, `dy` is one long. */
export function sight(lie: Lie, side: 0 | 1, x: number, dx: number, dy: number): Sight {
  'worklet';
  const y = side ? BASE : WOOD - BASE;
  let best = Infinity;
  if (dx) best = ((dx > 0 ? WOOD - STRIKER : STRIKER) - x) / dx;
  if (dy) best = Math.min(best, ((dy > 0 ? WOOD - STRIKER : STRIKER) - y) / dy);
  const reach = MAN + STRIKER;
  let hit = -1;
  for (let i = 0; i < MEN; i++) {
    if (lie[i * 2] < 0) continue;
    const [ex, ey] = [lie[i * 2] - x, lie[i * 2 + 1] - y];
    const along = ex * dx + ey * dy;
    const beside = ex * ex + ey * ey - along * along;
    if (along <= 0 || beside >= reach * reach) continue;
    const t = along - Math.sqrt(reach * reach - beside);
    if (t < 0 || t >= best) continue;
    best = t;
    hit = i;
  }
  for (let i = 0; i < 4; i++) {
    const [ex, ey] = [(i % 2 ? WOOD - CORNER : CORNER) - x, (i > 1 ? WOOD - CORNER : CORNER) - y];
    const along = ex * dx + ey * dy;
    const beside = ex * ex + ey * ey - along * along;
    if (along <= 0 || beside >= HOLE * HOLE) continue;
    const t = along - Math.sqrt(HOLE * HOLE - beside);
    // In front of a hole there is no edge that could stop it a hair before.
    if (t >= best + (hit === -1 ? 18 : 0)) continue;
    best = t;
    hit = -2;
  }
  const [px, py] = [x + dx * best, y + dy * best];
  return { x: px, y: py, hit, ox: hit < 0 ? 0 : (lie[hit * 2] - px) / reach, oy: hit < 0 ? 0 : (lie[hit * 2 + 1] - py) / reach };
}

/* ------------------------------------------------------------- the rules */

export interface Strike {
  x: number;
  v: [number, number];
  /** What fell, in that order. 19 is the striker. */
  got: number[];
  end: Lie;
}
export type Said = 'foul' | 'queen' | 'covered' | 'uncovered' | 'early' | 'own' | 'theirs' | 'none';

const numbers = (a: unknown, n: number): a is number[] => Array.isArray(a) && a.length === n && a.every((x) => Number.isFinite(x));

export class Carrom implements Table<Strike> {
  turn: Uid;
  over?: End;
  lie = laid();
  /** On the wood, fallen and still to be covered, or whose she is. */
  queen: 'on' | 'waits' | Uid = 'on';
  strikes = 0;
  last?: { by: Uid; strike: Strike; said: Said; /** What had to come back to the middle. */ back: number[] };
  constructor(readonly who: readonly [Uid, Uid], first: Uid) {
    this.turn = first;
  }
  side = (u: Uid): 0 | 1 => (this.who[0] === u ? 0 : 1);
  private men = (side: 0 | 1) => Array.from({ length: 9 }, (_, i) => i + 1 + side * 9);
  fallen = (side: 0 | 1) => this.men(side).filter((i) => this.lie[i * 2] < 0);
  /** How many of their own somebody has put away. */
  count = (u: Uid) => this.fallen(this.side(u)).length;
  play(m: Strike, by: Uid) {
    if (this.over || by !== this.turn || !m || !numbers(m.end, MEN * 2) || !numbers(m.v, 2) || !Number.isFinite(m.x) || !Array.isArray(m.got)) return undefined;
    const side = this.side(by);
    const other = this.who[side ? 0 : 1];
    const had = (i: number) => this.lie[i * 2] >= 0;
    const got = [...new Set(m.got)].filter((i) => i === MEN || (Number.isInteger(i) && i >= 0 && i < MEN && had(i)));
    // What has fallen before does not come back by itself, and what has not fallen lies somewhere on the wood.
    this.lie = Array.from({ length: MEN }, (_, i) => (!had(i) || got.includes(i) ? [-1, -1] : [0, 1].map((k) => Math.max(MAN, Math.min(WOOD - MAN, m.end[i * 2 + k]))))).flat();
    this.strikes++;
    const mine = got.filter((i) => ownerOf(i) === side);
    const [foul, queen, owed] = [got.includes(MEN), got.includes(QUEEN), this.queen === 'waits'];
    const back: number[] = [];
    let said: Said;
    let again = false;
    if (foul) {
      // One of mine comes back, the last one that fell. And the queen, if she was not covered yet.
      const one = mine.at(-1) ?? this.fallen(side).at(-1);
      if (one !== undefined) back.push(one);
      if (queen || owed) {
        back.push(QUEEN);
        this.queen = 'on';
      }
      said = 'foul';
    } else {
      if (queen) this.queen = 'waits';
      if (this.queen === 'waits' && mine.length) {
        this.queen = by;
        [said, again] = ['covered', true];
      } else if (queen) [said, again] = ['queen', true];
      else if (owed) {
        this.queen = 'on';
        back.push(QUEEN);
        said = 'uncovered';
      } else if (mine.length) [said, again] = ['own', true];
      else said = got.length ? 'theirs' : 'none';
    }
    const covered = this.queen !== 'on' && this.queen !== 'waits';
    for (const s of [side, side ? 0 : 1] as const) {
      const gone = this.fallen(s).filter((i) => !back.includes(i));
      if (gone.length < 9) continue;
      if (covered) this.over ??= { won: this.who[s] };
      else {
        // Nobody finishes before the queen has.
        back.push(got.filter((i) => ownerOf(i) === s).at(-1) ?? gone[0]);
        if (s === side) [said, again] = ['early', false];
      }
    }
    for (const i of back) {
      const [x, y] = this.free();
      this.lie[i * 2] = x;
      this.lie[i * 2 + 1] = y;
    }
    this.last = { by, strike: m, said, back };
    if (!again && !this.over) this.turn = other;
    return this;
  }
  /** The middle, or the nearest place to it where there is room. The same on both phones. */
  private free(): [number, number] {
    const clear = (x: number, y: number) => Array.from({ length: MEN }, (_, i) => i).every((i) => this.lie[i * 2] < 0 || Math.hypot(this.lie[i * 2] - x, this.lie[i * 2 + 1] - y) >= MAN * 2 + 0.5);
    for (let ring = 0; ring < 12; ring++) {
      for (let k = 0; k < Math.max(1, ring * 6); k++) {
        const a = (k / Math.max(1, ring * 6)) * Math.PI * 2;
        const [x, y] = [Math.round(WOOD / 2 + Math.cos(a) * ring * 26), Math.round(WOOD / 2 + Math.sin(a) * ring * 26)];
        if (clear(x, y)) return [x, y];
      }
    }
    return [WOOD / 2, WOOD / 2];
  }
}
