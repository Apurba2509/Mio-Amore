/**
 * Every shared thing counts towards the bay. Nothing ever counts against it.
 * What somebody keeps to themselves does not count until it is shown: a house
 * appearing out of nowhere would give a surprise away.
 */
import type { Store } from '@/data/store';
import type { Kind } from '@/data/types';

const WORTH: Partial<Record<Kind, number>> = { memory: 3, letter: 3, answer: 1, event: 1, wish: 1, reason: 1, mood: 1, glance: 1, touch: 0.2, msg: 0.05, move: 0.1 };
export const countMoments = (store: Store) => Math.floor((Object.entries(WORTH) as [Kind, number][]).reduce((n, [k, w]) => n + store.list(k).filter((d) => !d.me).length * w, 0));
