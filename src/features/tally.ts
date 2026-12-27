/** Three kisses in a row are "3 kisses", and what came most is said first. */
import { touchOf } from '@/content/touches';
import type { TouchKind } from '@/data/types';

export interface Tally {
  k: TouchKind;
  n: number;
}
export function tally(kinds: TouchKind[]): Tally[] {
  const n = new Map<TouchKind, number>();
  kinds.forEach((k) => n.set(k, (n.get(k) ?? 0) + 1));
  return [...n].map(([k, c]) => ({ k, n: c })).sort((a, b) => b.n - a.n);
}
export const said = ({ k, n }: Tally) => {
  const t = touchOf(k);
  return !t ? 'thought of you' : n > 1 ? t.many(n) : t.one;
};
