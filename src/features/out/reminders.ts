/**
 * Which reminders the coming dates deserve. Worked out on the phone itself, so
 * they arrive without internet, and pure, so it can be tested.
 *
 * Never more than one a day: when two dates come closer on the same morning,
 * they share one. Nothing during quiet hours, with one exception that people
 * are glad about: on the evening before a birthday begins.
 */
import type { Day } from '@/data/types';
import { addDays, clock12, dateOf } from '@/lib/dates';

export interface Dated {
  id: string;
  day: Day;
  title: string;
  /** A gift is a parcel from the other person: something, on that day. */
  kind: 'event' | 'milestone' | 'birthday' | 'gift';
  /** "17:30" */
  time?: string;
  /** Only I know about it. */
  secret?: boolean;
}

export interface Reminder {
  id: string;
  at: number;
  title: string;
  body: string;
}

/** Days before, for each kind. A birthday starts early: presents take time. */
const BEFORE = { event: [30, 7, 3, 1, 0], milestone: [3, 0], birthday: [21, 3], gift: [3, 0] } as const;
const LEFT: Record<number, string> = { 30: 'A month to go. Time to daydream.', 21: 'In three weeks. Only you get this one.', 7: 'One more week.', 3: 'Three more days.', 1: 'Tomorrow.', 0: 'Today.' };

const at = (day: Day, h: number, m = 0) => {
  const d = dateOf(day);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate(), h, m).getTime();
};
export function remindersFor(dates: Dated[], now: number, o: { quiet: boolean; quietTo: number }, max = 40): Reminder[] {
  const morning = Math.max(9, o.quiet ? o.quietTo : 0);
  const byDay = new Map<Day, { left: number; d: Dated }[]>();
  const out: Reminder[] = [];
  for (const d of dates) {
    for (const left of BEFORE[d.kind]) {
      const day = addDays(d.day, -left);
      if (at(day, morning) > now) byDay.set(day, [...(byDay.get(day) ?? []), { left, d }]);
    }
    // Android allows itself up to an hour of delay. Even then it is not midnight yet.
    const eve = at(addDays(d.day, -1), 22, 45);
    if (d.kind === 'birthday' && eve > now) out.push({ id: `eve:${d.id}:${d.day}`, at: eve, title: d.title, body: 'Starts at midnight. Be the first one.' });
  }
  for (const [day, list] of byDay) {
    // The nearest one leads.
    const [first, ...rest] = list.sort((a, b) => a.left - b.left);
    const when = first.left === 0 && first.d.time ? `Today at ${clock12(first.d.time)}.` : LEFT[first.left];
    const also = rest.length ? ` And closer: ${rest.map((r) => r.d.title).join(', ')}.` : '';
    out.push({ id: `day:${day}`, at: at(day, morning), title: first.d.title, body: `${when}${first.d.secret && first.left ? ' Still your secret.' : first.d.kind === 'gift' && first.left ? ' No peeking.' : ''}${also}` });
  }
  return out.sort((a, b) => a.at - b.at).slice(0, max);
}

/** The same dates in the same order give the same text, so nothing is set twice for no reason. */
export const signature = (list: Reminder[]) => list.map((r) => `${r.id}|${r.at}|${r.title}|${r.body}`).join('\n');
