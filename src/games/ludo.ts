/**
 * Ludo for two, with two pieces each and one of them already outside, so it does not take all night.
 * The die belongs to the table and not to a phone: what number `n` shows follows from the seed, and
 * both phones see the same.
 */
import type { Uid } from '@/data/types';

import { dice, type End, type Table } from './rules';

/** Squares once round. */
export const LAP = 52;
export const MEN = 2;
/** A piece knows how far it has come: -1 at home in the yard, 0 to 50 on the way round, 51 to 55 on the last straight, 56 in the middle. */
export const [YARD, ROUND, GOAL] = [-1, 50, 56];
/** Nobody is sent back from here: the four beginnings, and the four stars. */
export const SAFE: ReadonlySet<number> = new Set([0, 8, 13, 21, 26, 34, 39, 47]);

/** The way round, from the beginning of whoever sits at the bottom left. Column and row on a board of 15. */
export const WAY: readonly (readonly [number, number])[] = (() => {
  const out: [number, number][] = [];
  const go = (x: number, y: number, dx: number, dy: number, n: number) => {
    for (let i = 0; i < n; i++) out.push([x + dx * i, y + dy * i]);
  };
  go(6, 13, 0, -1, 5); go(5, 8, -1, 0, 6); go(0, 7, 0, -1, 2); go(1, 6, 1, 0, 5); go(6, 5, 0, -1, 6); go(7, 0, 1, 0, 2);
  go(8, 1, 0, 1, 5); go(9, 6, 1, 0, 6); go(14, 7, 0, 1, 2); go(13, 8, -1, 0, 5); go(8, 9, 0, 1, 6); go(7, 14, -1, 0, 2);
  return out;
})();
/** Which square of the way round it is on. None in the yard and on the last straight. Side 1 begins opposite. */
export const squareOf = (side: 0 | 1, p: number): number | undefined => (p >= 0 && p <= ROUND ? (p + side * (LAP / 2)) % LAP : undefined);
/** Where a piece lies on the board of 15, seen from the bottom left. In the yard each has a place of its own. */
export function placeOf(side: 0 | 1, p: number, i: number): [number, number] {
  const at: [number, number] = p === YARD ? [1.7 + i * 1.6, 11.5] : p >= GOAL ? [6.62 + i * 0.76, 8] : p > ROUND ? [7, 13 - (p - ROUND - 1)] : [...WAY[p]];
  return side ? [14 - at[0], 14 - at[1]] : at;
}

export const rollOf = (seed: number, n: number) => 1 + Math.floor(dice((seed ^ Math.imul(n + 1, 0x9e3779b1)) >>> 0)() * 6);

export interface Step {
  /** Which piece. -1: there was nothing to move. */
  p: number;
}
export class Ludo implements Table<Step> {
  turn: Uid;
  over?: End;
  at: [number[], number[]] = [[0, YARD], [0, YARD]];
  /** How often the die has been thrown. */
  rolls = 0;
  /** Sixes in a row. After the third one it is enough. */
  sixes = 0;
  last?: { side: 0 | 1; value: number; p: number; from: number; to: number; sent?: number; again: boolean };
  constructor(readonly who: readonly [Uid, Uid], first: Uid, readonly seed: number) {
    this.turn = first;
  }
  side = (u: Uid): 0 | 1 => (this.who[0] === u ? 0 : 1);
  /** How many have arrived. */
  count = (u: Uid) => this.at[this.side(u)].filter((p) => p === GOAL).length;
  /** What the die will show, or shows until somebody has moved. */
  get value() {
    return rollOf(this.seed, this.rolls);
  }
  /** Which pieces of the one on turn can go. */
  options(): number[] {
    const v = this.value;
    if (this.over || (v === 6 && this.sixes >= 2)) return [];
    return this.at[this.side(this.turn)].flatMap((p, i) => ((p === YARD ? v === 6 : p + v <= GOAL) ? [i] : []));
  }
  play(m: Step, by: Uid) {
    if (this.over || by !== this.turn || !m) return undefined;
    const can = this.options();
    if (can.length ? !can.includes(m.p) : m.p !== -1) return undefined;
    const [v, side] = [this.value, this.side(by)];
    this.rolls++;
    this.sixes = v === 6 ? this.sixes + 1 : 0;
    let again = false;
    if (m.p < 0) this.last = { side, value: v, p: -1, from: 0, to: 0, again };
    else {
      const from = this.at[side][m.p];
      const to = from === YARD ? 0 : from + v;
      this.at[side][m.p] = to;
      const square = squareOf(side, to);
      const theirs = this.at[side ? 0 : 1];
      const sent = square === undefined || SAFE.has(square) ? -1 : theirs.findIndex((p) => squareOf(side ? 0 : 1, p) === square);
      if (sent >= 0) theirs.forEach((p, i) => squareOf(side ? 0 : 1, p) === square && (theirs[i] = YARD));
      again = v === 6 || sent >= 0 || to === GOAL;
      this.last = { side, value: v, p: m.p, from, to, ...(sent >= 0 ? { sent } : {}), again };
      if (this.at[side].every((p) => p === GOAL)) this.over = { won: by };
    }
    if (!again) {
      this.turn = this.who[side ? 0 : 1];
      this.sixes = 0;
    }
    return this;
  }
}
