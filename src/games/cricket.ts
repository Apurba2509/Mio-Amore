/**
 * Hand cricket, as it is played in every school yard from Kolkata to Colombo. Both show a hand at the
 * same moment, one to six. Different numbers: the one who bats scores theirs. The same number: out.
 *
 * Each of you writes on a sheet of your own, one number after the other. A ball is played when both
 * sheets have it. So nobody can answer to what the other one shows, and nothing gets lost if both
 * tap in the same moment.
 */
import type { Uid } from '@/data/types';

import type { End } from './rules';

export interface Hands {
  p: number[];
}
/** Balls for each of you at most. */
export const BALLS = 12;
/** So many one may choose ahead while the other one is away. */
export const OVER = 6;

export interface Match {
  /** 0: whoever began is at the bat. 1: the other one. */
  innings: 0 | 1;
  /** Runs of the one who began, and of the other one. */
  runs: [number, number];
  /** How often each has batted so far. */
  faced: [number, number];
  /** Balls that both have played. */
  balls: number;
  last?: { a: number; b: number; out: boolean; /** Who was batting. */ bat: 0 | 1; runs: number };
  /** Who won, 0 or 1, or a tie. */
  end?: 0 | 1 | 'tie';
  /** What the second one needs to win. */
  target?: number;
}
const good = (n: unknown): n is number => Number.isInteger(n) && (n as number) >= 1 && (n as number) <= 6;

/** `a`: the numbers of the one who began. */
export function match(a: readonly number[] = [], b: readonly number[] = [], upTo = Infinity): Match {
  const m: Match = { innings: 0, runs: [0, 0], faced: [0, 0], balls: 0 };
  for (let i = 0; i < Math.min(a.length, b.length, upTo) && m.end === undefined; i++) {
    if (!good(a[i]) || !good(b[i])) break;
    const bat = m.innings;
    const out = a[i] === b[i];
    const runs = out ? 0 : bat === 0 ? a[i] : b[i];
    m.balls++;
    m.faced[bat]++;
    m.runs[bat] += runs;
    m.last = { a: a[i], b: b[i], out, bat, runs };
    if (bat === 0) {
      if (!out && m.faced[0] < BALLS) continue;
      m.innings = 1;
      m.target = m.runs[0] + 1;
    } else if (m.runs[1] > m.runs[0]) m.end = 1;
    else if (out || m.faced[1] >= BALLS) m.end = m.runs[1] === m.runs[0] ? 'tie' : 0;
  }
  return m;
}
/** The end as the other games have it. */
export const ended = (m: Match, who: readonly [Uid, Uid]): End | undefined => (m.end === undefined ? undefined : m.end === 'tie' ? { tie: 1 } : { won: who[m.end] });
/** May I choose one more? As long as they are here, one at a time. */
export const may = (mine: number, theirs: number, m: Match, together: boolean) => m.end === undefined && mine - Math.min(mine, theirs) < (together ? 1 : OVER);
