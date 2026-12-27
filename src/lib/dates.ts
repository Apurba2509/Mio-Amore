/** Days, years and anniversaries. Everything is in local calendar days. */
import type { Day } from '@/data/types';

const DAY = 86_400_000;
export const pad = (n: number) => String(n).padStart(2, '0');
export const dayOf = (d: Date | number = new Date()): Day => {
  const x = new Date(d);
  return `${x.getFullYear()}-${pad(x.getMonth() + 1)}-${pad(x.getDate())}`;
};
/** Noon, so daylight-saving changes can never move it to another day. */
export const dateOf = (day: Day): Date => {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(y, m - 1, d, 12);
};
export const isDay = (s: string): s is Day => /^\d{4}-\d{2}-\d{2}$/.test(s) && dayOf(dateOf(s)) === s;
export const addDays = (day: Day, n: number): Day => {
  const d = dateOf(day);
  d.setDate(d.getDate() + n);
  return dayOf(d);
};
/** Whole calendar days from a to b. */
export const daysBetween = (a: Day, b: Day) => Math.round((Date.UTC(...ymd(b)) - Date.UTC(...ymd(a))) / DAY);
const ymd = (day: Day): [number, number, number] => {
  const [y, m, d] = day.split('-').map(Number);
  return [y, m - 1, d];
};
const daysIn = (y: number, m: number) => new Date(y, m + 1, 0).getDate();

export interface Span {
  years: number;
  months: number;
  days: number;
}
/** 14 Feb 2024 to 26 Dec 2026 is 2 years, 10 months, 12 days. */
export function spanBetween(a: Day, b: Day): Span {
  let [y1, m1, d1] = ymd(a);
  const [y2, m2, d2] = ymd(b);
  let months = (y2 - y1) * 12 + (m2 - m1);
  const anchor = (n: number) => {
    const t = m1 + n;
    const y = y1 + Math.floor(t / 12);
    const m = ((t % 12) + 12) % 12;
    return { y, m, d: Math.min(d1, daysIn(y, m)) };
  };
  let at = anchor(months);
  if (at.d > d2) at = anchor(--months);
  const days = Math.round((Date.UTC(y2, m2, d2) - Date.UTC(at.y, at.m, at.d)) / DAY);
  return { years: Math.floor(months / 12), months: months % 12, days };
}

const plural = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`;
export const spanText = (s: Span, parts = 3) =>
  [s.years && plural(s.years, 'year'), s.months && plural(s.months, 'month'), (s.days || (!s.years && !s.months)) && plural(s.days, 'day')].filter(Boolean).slice(0, parts).join(', ');

/** Next time this month and day come round, today included. */
export function nextYearly(day: Day, today: Day): { day: Day; turns: number; inDays: number } {
  const [y, m, d] = ymd(day);
  const year = Number(today.slice(0, 4));
  for (let k = year; ; k++) {
    const cand = `${k}-${pad(m + 1)}-${pad(Math.min(d, daysIn(k, m)))}`;
    if (cand >= today && k >= y) return { day: cand, turns: k - y, inDays: daysBetween(today, cand) };
  }
}

export interface Milestone {
  day: Day;
  inDays: number;
  title: string;
  kind: 'days' | 'months' | 'years';
  n: number;
}

/** The next thing worth cake: round day counts, the first months, every year. */
export function milestones(since: Day, today: Day, count = 3): Milestone[] {
  const out: Milestone[] = [];
  const lived = daysBetween(since, today);
  const push = (day: Day, title: string, kind: Milestone['kind'], n: number) => {
    const inDays = daysBetween(today, day);
    if (inDays >= 0) out.push({ day, inDays, title, kind, n });
  };
  const rounds = [7, 30, 50, 100, 150, 200, 250, 300, 400, 500, 600, 700, 777, 800, 900, 1000];
  for (let n = 1111; n < 20_000; n = n === 1111 ? 1500 : n + 500) rounds.push(n);
  rounds.filter((n) => n >= lived).slice(0, count + 1).forEach((n) => push(addDays(since, n), `${n.toLocaleString('en')} days`, 'days', n));
  const [y, m, d] = ymd(since);
  for (const k of [3, 6, 9]) {
    const t = m + k;
    const yy = y + Math.floor(t / 12);
    push(`${yy}-${pad((t % 12) + 1)}-${pad(Math.min(d, daysIn(yy, t % 12)))}`, `${k} months`, 'months', k);
  }
  const next = nextYearly(since, today);
  for (let i = 0, k = next.turns || 1; i < count; i++, k++) {
    const yy = y + k;
    push(`${yy}-${pad(m + 1)}-${pad(Math.min(d, daysIn(yy, m)))}`, k === 1 ? 'One year' : `${k} years`, 'years', k);
  }
  return out.sort((a, b) => a.inDays - b.inDays).slice(0, count);
}

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const WEEK = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
export const monthName = (m: number) => MONTHS[m];
/** A month ("2026-12") as it hangs on a wall: rows of seven, beginning on Monday, with nothing where another month is. */
export function weeksOf(month: string): (Day | undefined)[][] {
  const [y, m] = month.split('-').map(Number);
  const lead = (new Date(y, m - 1, 1).getDay() + 6) % 7;
  const days = new Date(y, m, 0).getDate();
  return Array.from({ length: Math.ceil((lead + days) / 7) }, (_, w) => Array.from({ length: 7 }, (_x, i) => {
    const d = w * 7 + i - lead + 1;
    return d < 1 || d > days ? undefined : `${month}-${pad(d)}`;
  }));
}
export const weekday = (day: Day) => WEEK[dateOf(day).getDay()];
export const shortDate = (day: Day, today = dayOf()) => {
  const [y, m, d] = ymd(day);
  const s = `${d} ${MONTHS[m].slice(0, 3)}`;
  return y === Number(today.slice(0, 4)) ? s : `${s} ${y}`;
};
/** The way one says it: the year only when it is far away. */
export const spokenDate = (day: Day, today = dayOf()) => {
  const [y, m, d] = ymd(day);
  return `${d} ${MONTHS[m]}${Math.abs(daysBetween(today, day)) > 300 ? ` ${y}` : ''}`;
};
export const longDate = (day: Day) => {
  const [y, m, d] = ymd(day);
  return `${d} ${MONTHS[m]} ${y}`;
};

export function relativeDay(day: Day, today = dayOf()): string {
  const n = daysBetween(today, day);
  if (n === 0) return 'Today';
  if (n === 1) return 'Tomorrow';
  if (n === -1) return 'Yesterday';
  if (n > 1 && n < 7) return weekday(day);
  if (n < 0 && n > -7) return `${-n} days ago`;
  return shortDate(day, today);
}

export function clock(ms: number): string {
  const d = new Date(ms);
  const h = d.getHours();
  return `${h % 12 || 12}:${pad(d.getMinutes())} ${h < 12 ? 'am' : 'pm'}`;
}

/** "17:30" to "5:30 pm". */
export function clock12(hm: string): string {
  const [h, m] = hm.split(':').map(Number);
  return `${h % 12 || 12}${m ? `:${pad(m)}` : ''} ${h < 12 ? 'am' : 'pm'}`;
}

export function ago(ms: number, now = Date.now()): string {
  const s = Math.max(0, (now - ms) / 1000);
  if (s < 50) return 'just now';
  if (s < 3600) return `${Math.max(1, Math.round(s / 60))} min ago`;
  if (s < 86_400) return `${Math.round(s / 3600)} h ago`;
  const d = Math.round(s / 86_400);
  return d < 7 ? plural(d, 'day') + ' ago' : shortDate(dayOf(ms));
}

export const duration = (ms: number) => `${Math.floor(ms / 60_000)}:${pad(Math.floor((ms % 60_000) / 1000))}`;

/** "31" days late in the year and leap days are where date maths usually breaks. */
export const age = (birthday: Day, today = dayOf()) => spanBetween(birthday, today).years;
