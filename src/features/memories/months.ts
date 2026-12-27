/** The album in order: newest first, under the months they belong to. */
import type { Day, Doc } from '@/data/types';
import { dayOf, daysBetween, monthName } from '@/lib/dates';

export type Memory = Doc<'memory'>;
export type Leaf =
  | { t: 'head'; id: 'head' }
  | { t: 'month'; id: string; name: string; year: string }
  | { t: 'memory'; id: string; m: Memory; /** Which side of the page it leans to. */ side: 0 | 1 };

export function leaves(all: readonly Memory[]): Leaf[] {
  const out: Leaf[] = [{ t: 'head', id: 'head' }];
  let month = '';
  let n = 0;
  for (const m of [...all].sort((a, b) => (a.d.day === b.d.day ? b.at - a.at : a.d.day < b.d.day ? 1 : -1))) {
    const at = m.d.day.slice(0, 7);
    if (at !== month) {
      month = at;
      out.push({ t: 'month', id: at, name: monthName(Number(at.slice(5)) - 1), year: at.slice(0, 4) });
    }
    out.push({ t: 'memory', id: m.id, m, side: (n++ % 2) as 0 | 1 });
  }
  return out;
}

/** The same day in another year. The nearest year first. */
export const onThisDay = (all: readonly Memory[], today: Day = dayOf()): Memory[] =>
  all.filter((m) => m.d.day.slice(5) === today.slice(5) && m.d.day < today).sort((a, b) => (a.d.day < b.d.day ? 1 : -1));

export const yearsAgo = (day: Day, today: Day = dayOf()) => {
  const n = Number(today.slice(0, 4)) - Number(day.slice(0, 4));
  return n === 1 ? 'a year ago today' : `${n} years ago today`;
};
export const isNew = (m: Memory, today: Day = dayOf()) => daysBetween(dayOf(m.at), today) < 1;
