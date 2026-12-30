/** Everything the two of you can look forward to, in one list: for the tickets, the reminders and the widget. */
import { useEffect, useMemo } from 'react';

import { questionFor } from '@/content/questions';
import { session, store, themNow, useHome, useList, useSession, useThem, useToday } from '@/data';
import { prefs, usePrefs } from '@/data/prefs';
import type { Day, Doc } from '@/data/types';
import { DEMO } from '@/demo/seed';
import { addDays, dateOf, dayOf, daysBetween, milestones, nextYearly } from '@/lib/dates';

import { setReminders } from './out/ring';
import { type Dated, lastEvening, type Reminder, remindersFor, showIsReady } from './out/reminders';

export interface Ahead extends Dated {
  inDays: number;
}

export function ahead({ events, parcels = [], since, them, today }: { events: Doc<'event'>[]; /** Wrapped ones from the other person. */ parcels?: Doc<'gift'>[]; /** Undefined while there is nobody: then there are no days to count. */ since: Day | undefined; them: { name: string; birthday?: Day }; today: Day }): Ahead[] {
  const list: Ahead[] = (since ? milestones(since, today, 2) : []).map((m) => ({ id: m.title, day: m.day, inDays: m.inDays, kind: 'milestone', title: m.kind === 'days' ? `${m.title} of you two` : `${m.title} together` }));
  for (const e of events) {
    const next = e.d.yearly ? nextYearly(e.d.day, today) : { day: e.d.day, inDays: daysBetween(today, e.d.day) };
    if (next.inDays >= 0) list.push({ id: e.id, ...pickDay(next), kind: 'event', title: e.d.title, time: e.d.time, secret: !!e.me });
  }
  for (const g of parcels) {
    const day = dayOf(g.d.opens);
    if (g.d.opens > Date.now()) list.push({ id: g.id, day, inDays: daysBetween(today, day), kind: 'gift', title: `Something from ${them.name}` });
  }
  if (them.birthday) list.push({ id: 'birthday', ...pickDay(nextYearly(them.birthday, today)), kind: 'birthday', title: `${them.name}’s birthday` });
  return list.sort((a, b) => a.inDays - b.inDays);
}
const pickDay = ({ day, inDays }: { day: Day; inDays: number }) => ({ day, inDays });

/** The first day of you two. Without anybody there is none. */
const firstDay = (couple: { at: number } | undefined, said: Day | undefined) => couple && (said ?? dayOf(couple.at));

export function useAhead(): Ahead[] {
  const events = useList('event');
  const waiting = useList('gift');
  const { couple, uid } = useSession();
  const home = useHome();
  const them = useThem();
  const today = useToday();
  const since = firstDay(couple, home?.since);
  return useMemo(() => ahead({ events, parcels: waiting.filter((g) => g.d.wrapped && g.by !== uid), since, them: { name: them.name, birthday: them.birthday }, today }), [events, since, them.birthday, them.name, today, uid, waiting]);
}

/** The same list, for code that runs without a screen. */
export function aheadNow(): Ahead[] {
  const { couple, uid } = session.state;
  const { name, birthday } = themNow();
  return ahead({ events: store.list('event'), parcels: store.list('gift').filter((g) => g.d.wrapped && g.by !== uid), since: firstDay(couple, store.get<'home'>('home')?.d.since), them: { name, birthday }, today: dayOf() });
}

/** The question of the day, for the next few days. If nobody opens the app for longer, it stops by itself. */
export function questionsAhead(hour: number, now = Date.now()): Reminder[] {
  const { couple, uid } = session.state;
  if (hour < 0) return [];
  return [0, 1, 2, 3, 4].flatMap((i) => {
    const day = addDays(dayOf(now), i);
    const q = questionFor(day, couple?.id ?? 'solo');
    const d = dateOf(day);
    const at = new Date(d.getFullYear(), d.getMonth(), d.getDate(), hour, 0).getTime();
    return at > now && !store.get(`answer:${q.id}:${uid}`) ? [{ id: `ask:${day}`, at, title: 'Today’s question', body: q.text }] : [];
  });
}

/** Everything the phone should ring for by itself, whether the app is open or not. */
export const remindersNow = (list: Ahead[]) => {
  const p = prefs.get();
  const now = Date.now();
  // Whoever is with nobody is not called to the harbour.
  return [...(p.notifyDates ? [...remindersFor(list, now, p), ...(session.state.couple ? [...showIsReady(now), ...lastEvening(now)] : [])] : []), ...questionsAhead(p.questionHour)];
};

/** Keeps the phone's reminders in step with the list. Nothing pretend ever rings. */
export function useReminders(list: Ahead[]) {
  const { notifyDates, quiet, quietTo, questionHour } = usePrefs();
  const answers = useList('answer');
  const { couple } = useSession();
  const demo = couple?.id === DEMO.couple;
  useEffect(() => {
    const t = setTimeout(() => void setReminders(demo ? [] : remindersNow(list)), 1500);
    return () => clearTimeout(t);
  }, [answers, demo, list, notifyDates, questionHour, quiet, quietTo]);
}
