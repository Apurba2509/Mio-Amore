/**
 * Paper boats. Each of you hides five of them in your own bit of the sea, then you throw stones at
 * what you cannot see. Pure, like all rules: the two hidden fleets plus the stones in order.
 */
import type { Uid } from '@/data/types';

import type { End, Table } from './rules';

export const SEA = 8;
/** How long they are, the big ones first. */
export const FLEET = [4, 3, 3, 2, 2];
export const ALL = FLEET.reduce((n, x) => n + x, 0);
/** Stones for each turn. One that hits comes back to you. */
export const STONES = 2;

export interface Boat {
  /** Where its bow lies, and how many squares it covers. */
  at: number;
  len: number;
  /** It points down and not to the right. */
  down?: 1;
}
/** What one plays: first the fleet, on a sheet of one's own, then one stone after the other. */
export type Throw = { boats: Boat[] } | { at: number };

export const cellsOf = (b: Boat) => Array.from({ length: b.len }, (_, i) => b.at + i * (b.down ? SEA : 1));
/** Inside the sea, and on top of nobody. Next to each other is allowed. */
export function fits(b: Boat, others: readonly Boat[]): boolean {
  const [x, y] = [b.at % SEA, Math.floor(b.at / SEA)];
  if (!Number.isInteger(b.at) || b.at < 0 || (b.down ? y : x) + b.len > SEA || x >= SEA || y >= SEA) return false;
  const taken = new Set(others.flatMap(cellsOf));
  return cellsOf(b).every((c) => !taken.has(c));
}
export const whole = (boats: readonly Boat[]) => boats.length === FLEET.length && boats.every((b, i) => b.len === FLEET[i] && fits(b, boats.filter((_, j) => j !== i)));

/** Five boats, anywhere. */
export function scatter(chance: () => number = Math.random): Boat[] {
  const out: Boat[] = [];
  for (const len of FLEET) {
    for (;;) {
      const b: Boat = { at: Math.floor(chance() * SEA * SEA), len, ...(chance() < 0.5 ? { down: 1 as const } : {}) };
      if (!fits(b, out)) continue;
      out.push(b);
      break;
    }
  }
  return out;
}

export class Boats implements Table<Throw> {
  turn: Uid;
  over?: End;
  fleet: Record<Uid, Boat[] | undefined> = {};
  /** The stones that fell into somebody’s sea. */
  hit: Record<Uid, Set<number>>;
  /** What the one on turn still holds. */
  stones = STONES;
  last?: { sea: Uid; at: number; ok: boolean; sunk?: Boat };
  constructor(readonly who: readonly [Uid, Uid], first: Uid) {
    this.turn = first;
    this.hit = { [who[0]]: new Set(), [who[1]]: new Set() };
  }
  other = (u: Uid) => (this.who[0] === u ? this.who[1] : this.who[0]);
  get ready() {
    return !!this.fleet[this.who[0]] && !!this.fleet[this.who[1]];
  }
  boatAt = (sea: Uid, cell: number) => this.fleet[sea]?.find((b) => cellsOf(b).includes(cell));
  sunk = (sea: Uid, b: Boat) => cellsOf(b).every((c) => this.hit[sea].has(c));
  /** How many of their boats somebody has sent to the bottom. */
  count = (u: Uid) => this.fleet[this.other(u)]?.filter((b) => this.sunk(this.other(u), b)).length ?? 0;
  play(m: Throw, by: Uid) {
    if (!m || typeof m !== 'object') return undefined;
    if ('boats' in m) {
      // Once they are hidden they stay where they are.
      if (this.fleet[by] || !this.who.includes(by) || !whole(m.boats)) return undefined;
      this.fleet[by] = m.boats;
      return this;
    }
    const sea = this.other(by);
    if (this.over || !this.ready || by !== this.turn || !Number.isInteger(m.at) || m.at < 0 || m.at >= SEA * SEA || this.hit[sea].has(m.at)) return undefined;
    this.hit[sea].add(m.at);
    const b = this.boatAt(sea, m.at);
    this.last = { sea, at: m.at, ok: !!b, ...(b && this.sunk(sea, b) ? { sunk: b } : {}) };
    if (this.fleet[sea]!.every((x) => this.sunk(sea, x))) this.over = { won: by };
    else if (!b && --this.stones === 0) {
      this.turn = sea;
      this.stones = STONES;
    }
    return this;
  }
}
