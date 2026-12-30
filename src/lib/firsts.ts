/**
 * Eight things for the first weeks, so that nobody has to find out alone what there is. Each of them is a kind
 * of page that lies there anyway: nobody keeps a list of what somebody has not done. Pure, tested.
 */
import type { AnyDoc, Day, Kind } from '@/data/types';

import { dayOf } from './dates';

export const FIRSTS = ['touch', 'msg', 'answer', 'move', 'glance', 'pinned', 'event', 'letter'] as const satisfies readonly Kind[];
export type First = (typeof FIRSTS)[number];
/** When it happened for the first time. */
export type Stamped = Partial<Record<First, number>>;

/** As long as a couple is this young. Then it goes away by itself, full or not. */
export const YOUNG = 30;

/**
 * What the two of you have done already, whoever of you it was. What is still a secret does not count, or it would
 * not be one any more. And a stamp that was given once is never taken back, also when the page behind it is deleted.
 */
export function firstsOf(list: (k: First) => readonly Pick<AnyDoc, 'at' | 'me'>[], given: Stamped = {}): Stamped {
  const out: Stamped = { ...given };
  for (const k of FIRSTS) {
    for (const d of list(k)) if (!d.me && !(out[k]! <= d.at)) out[k] = d.at;
  }
  return out;
}

/** The day on which the last of the eight came. */
export function fullOn(s: Stamped): Day | undefined {
  let last = 0;
  for (const k of FIRSTS) {
    const at = s[k];
    if (at === undefined) return undefined;
    last = Math.max(last, at);
  }
  return dayOf(last);
}
