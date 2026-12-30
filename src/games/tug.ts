/**
 * Tug of war. Left, right, left, right, as fast as you can, for ten seconds. Whoever has pulled more
 * often stays dry. Best of three.
 *
 * What is kept is not only how often, but when: how many pulls there were after every half second. So
 * whoever comes later pulls against the very pull that the other one has left on the rope.
 */
import type { Uid } from '@/data/types';

import type { End } from './rules';

export const SECONDS = 10;
/** Once every so many milliseconds a number is written down. */
export const EVERY = 500;
export const TICKS = (SECONDS * 1000) / EVERY;
export const ROUNDS = 3;

export interface Pulls {
  /** For each round how many pulls there were after every tick. */
  r: number[][];
}
export const total = (round: readonly number[] | undefined) => round?.at(-1) ?? 0;
/** How many it were after `ms`, also between two ticks. */
export function pullsAt(round: readonly number[], ms: number): number {
  'worklet';
  const u = Math.max(0, ms) / EVERY;
  const i = Math.floor(u);
  if (i >= round.length) return round[round.length - 1] ?? 0;
  const [a, b] = [i ? round[i - 1] : 0, round[i]];
  return a + (b - a) * (u - i);
}
/** So far the knot is from the middle, -1 to 1. Mine first. A few pulls count for a lot in the beginning, nobody is ever quite out of it. */
export function pulled(mine: number, theirs: number): number {
  'worklet';
  const d = mine - theirs;
  return Math.max(-1, Math.min(1, d / (9 + 0.12 * (mine + theirs))));
}
/** Who has won which round, as far as both have pulled. */
export function rounds(a: Pulls | undefined, b: Pulls | undefined): (0 | 1 | 'tie')[] {
  const n = Math.min(a?.r.length ?? 0, b?.r.length ?? 0, ROUNDS);
  return Array.from({ length: n }, (_, i) => {
    const [x, y] = [total(a!.r[i]), total(b!.r[i])];
    return x === y ? 'tie' : x > y ? 0 : 1;
  });
}
/** Two won rounds are enough. After three it counts who has more. */
export function decided(a: Pulls | undefined, b: Pulls | undefined, who: readonly [Uid, Uid]): End | undefined {
  const list = rounds(a, b);
  const [x, y] = [list.filter((r) => r === 0).length, list.filter((r) => r === 1).length];
  if (x >= 2 || y >= 2 || list.length >= ROUNDS) return x === y ? { tie: 1 } : { won: who[x > y ? 0 : 1] };
  return undefined;
}
/** Which round is next for somebody. None if it is decided, or if they have pulled three times. */
export const nextRound = (mine: Pulls | undefined, over: boolean) => (over || (mine?.r.length ?? 0) >= ROUNDS ? undefined : mine?.r.length ?? 0);
