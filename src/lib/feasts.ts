/** Days with fireworks over the harbour: the turn of the year, your own days, a birthday. Pure, tested. */
import type { Day } from '@/data/types';

import { dayOf, daysBetween, nextYearly } from './dates';

export interface Feast {
  kind: 'year' | 'birthday' | 'us' | 'love' | 'card';
  /** What stands in the sky instead of good morning. */
  hello?: string;
  /** Said once, when the harbour opens that day. */
  title: string;
  body: string;
}

/** Round numbers of days that get rockets too. The small ones come so close together that nobody would look up any more. */
const ROUND = [100, 500, 777, 1000, 1500, 2000, 2500, 3000, 4000, 5000];

export function feastOn(now: number, o: { since?: Day; mine?: Day; theirs?: Day; them: string; /** The day your eight first stamps were complete. */ card?: Day }): Feast | undefined {
  const day = dayOf(now);
  const md = day.slice(5);
  const [year, tap] = [Number(day.slice(0, 4)), 'Tap the sky, and a rocket goes up. ' + `${o.them} sees it too.`];
  if (md === '12-31' && new Date(now).getHours() >= 17) return { kind: 'year', title: `The last evening of ${year}`, body: tap };
  if (md === '01-01') return { kind: 'year', hello: 'Buon anno', title: `Day one of ${year}`, body: tap };
  const today = (d?: Day) => !!d && nextYearly(d, day).inDays === 0;
  if (today(o.theirs)) return { kind: 'birthday', hello: 'Auguri', title: `It is ${o.them}’s birthday`, body: tap };
  if (today(o.mine)) return { kind: 'birthday', hello: 'Auguri', title: 'Happy birthday, you', body: tap };
  if (o.since && day > o.since) {
    const [turns, days] = [nextYearly(o.since, day), daysBetween(o.since, day)];
    if (turns.inDays === 0) return { kind: 'us', hello: 'Auguri', title: turns.turns === 1 ? 'One year of you two' : `${turns.turns} years of you two`, body: tap };
    if (ROUND.includes(days)) return { kind: 'us', hello: 'Auguri', title: `${days.toLocaleString('en')} days of you two`, body: tap };
  }
  if (md === '02-14') return { kind: 'love', title: 'The harbour knows what day it is', body: tap };
  if (o.card === day) return { kind: 'card', title: 'All eight stamps are there', body: tap };
  return undefined;
}

/** When the year turns next, by the clock of this phone. On the first of January it has just happened. */
export function turnOf(now: number): { at: number; year: number } {
  const d = new Date(now);
  const year = d.getMonth() === 0 && d.getDate() === 1 ? d.getFullYear() : d.getFullYear() + 1;
  return { at: new Date(year, 0, 1).getTime(), year };
}

/** "5 h 12 min", "12 min". Whole minutes, so it never says 0 while there is time left. */
export function leftText(ms: number): string {
  const min = Math.max(1, Math.ceil(ms / 60_000));
  const h = Math.floor(min / 60);
  return h ? `${h} h${min % 60 ? ` ${min % 60} min` : ''}` : `${min} min`;
}
/** "12:07" */
export function leftClock(ms: number): string {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

export interface Shot {
  /** Milliseconds after the beginning. */
  at: number;
  x: number;
  y: number;
  shape: number;
  /** Whose colour: mine, theirs, or gold. */
  whose: 0 | 1 | 2;
  big: number;
}
/** The great show: three hearts, a busy minute, a finale, one last heart. Afterwards one now and then. */
export function show(chance: () => number = Math.random, small = false): Shot[] {
  const out: Shot[] = [];
  const one = (at: number, big = 1): Shot => {
    const s = chance();
    return { at, x: 0.1 + chance() * 0.8, y: 0.14 + chance() * 0.46, shape: s < 0.46 ? 0 : s < 0.66 ? 1 : s < 0.82 ? 2 : 3, whose: chance() < 0.16 ? 2 : chance() < 0.5 ? 0 : 1, big: big * (0.75 + chance() * 0.5) };
  };
  if (small) return [0, 420, 900, 1500, 2300].map((at, i) => ({ ...one(at), whose: (i % 3) as 0 | 1 | 2, ...(i === 4 ? { x: 0.5, y: 0.36, shape: 1, big: 1.35 } : {}) }));
  [[0.24, 0.42, 0], [0.76, 0.34, 1], [0.5, 0.5, 2]].forEach(([x, y, whose], i) => out.push({ at: i * 260, x, y, shape: 1, whose: whose as 0 | 1 | 2, big: 1.25 }));
  let t = 2400;
  for (; t < 50_000; t += 330 + chance() * 620) out.push(one(t));
  for (; t < 59_000; t += 170 + chance() * 90) out.push(one(t, 1.15));
  out.push({ at: 60_600, x: 0.5, y: 0.4, shape: 1, whose: 2, big: 1.9 });
  for (t = 66_000; t < 600_000; t += 4500 + chance() * 5000) out.push(one(t));
  return out;
}
