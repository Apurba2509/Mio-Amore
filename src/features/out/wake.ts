/**
 * What happens while nobody is looking. The phone wakes the app now and then
 * (Android about every quarter of an hour, iPhones when they feel like it), or a
 * knock from the other phone does. Then: read what came, tell about it, send
 * what was still waiting to go, and hang up fresh widgets.
 *
 * Imported by index.ts before anything else, because a closed app is started
 * only as far as this file.
 */
import * as BackgroundTask from 'expo-background-task';
import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';
import * as TaskManager from 'expo-task-manager';
import { AppState, Platform } from 'react-native';

import { questionFor } from '@/content/questions';
import { blobs, gifts, kv, live, outbox, piazza, session, store, themNow } from '@/data';
import type { Activity } from '@/data/piazza';
import { prefs } from '@/data/prefs';
import { saidAt } from '@/data/receipts';
import type { AnyDoc } from '@/data/types';
import { aheadNow, remindersNow } from '@/features/ahead';
import { dayOf } from '@/lib/dates';

import { cardsFor, squareCard } from './cards';
import { refreshWidgets, sendKisses } from './hang';
import { knocker } from './push';
import { ring, setReminders } from './ring';

const TIMER = 'mio-timer';
const KNOCK = 'mio-knock';
const looking = () => AppState.currentState === 'active';

/* ------------------------------------------------- telling about what came */

let heard: AnyDoc[] = [];
/** A job is running. It tells about everything itself, when it is all there. */
let busy: Promise<void> | undefined;
let timer: ReturnType<typeof setTimeout> | undefined;

async function tell() {
  clearTimeout(timer);
  const docs = heard;
  heard = [];
  const { status, demo, uid, couple } = session.state;
  if (!docs.length || looking() || demo || status !== 'in' || !uid || !couple) return;
  const them = themNow();
  const now = Date.now();
  const upTo = store.get<'seen'>(`seen:${uid}`)?.d.upTo ?? 0;
  const since = Number(kv.get('touched') ?? now - 3_600_000);
  const q = questionFor(dayOf(now), couple.id);
  await ring(cardsFor(docs, {
    me: uid, name: them.name, prefs: prefs.get(), hour: new Date(now).getHours() + new Date(now).getMinutes() / 60, now,
    unread: store.list('msg').filter((m) => m.by === them.uid && saidAt(m) > upTo).slice(-12),
    touches: store.list('touch').filter((t) => t.by === them.uid && t.at > since).map((t) => t.d.k),
    question: { id: q.id, done: !!store.get(`answer:${q.id}:${uid}`) },
    shown: !!store.get(`glance:${dayOf()}:${uid}`),
    game: (id) => {
      const g = store.get<'game'>(id)?.d;
      return g && { g: g.g, over: !!g.over };
    },
  }), them.look, them.face?.small);
}
store.onRemote((docs) => {
  if (looking()) return;
  heard.push(...docs);
  clearTimeout(timer);
  if (!busy) timer = setTimeout(() => void tell().catch(() => {}), 900);
});

/** Somebody loved, wrote, or knocked at our window on the square. */
async function lookAtTheSquare() {
  const api = piazza();
  if (!api || !prefs.get().notifyPiazza || !kv.get('has-window')) return;
  const list = await new Promise<Activity[]>((ok) => {
    const stop = api.onActivity((l) => {
      ok(l);
      setTimeout(() => stop(), 0);
    });
    setTimeout(() => ok([]), 8000);
  });
  const since = Math.max(Number(kv.get('news-seen') ?? 0), Number(kv.get('news-rung') ?? 0));
  const fresh = list.filter((a) => a.at > since);
  const card = squareCard(fresh, prefs.get().previews);
  if (!card || looking()) return;
  kv.set('news-rung', String(Math.max(...fresh.map((a) => a.at))));
  await ring([card], fresh[0].looks[0] ?? themNow().look);
}

/* ------------------------------------------------------------- waking up */

const pause = (ms: number) => new Promise((ok) => setTimeout(ok, ms));
/** Nothing here may keep the phone awake for long. */
const within = (ms: number, p: Promise<unknown>) => Promise.race([p.catch(() => {}), pause(ms)]);

/** Everything I have written for the two of us lies on the server. */
async function allSent() {
  for (let i = 0; i < 20; i++) {
    if (!store.dirtyDocs((d) => !d.me).length) return true;
    await pause(500);
  }
  return false;
}

export function wake(): Promise<void> {
  return (busy ??= (async () => {
    // An app that was only put aside has been standing still since then: Android stops its clocks.
    const asleep = session.state.status === 'in';
    await session.boot();
    if (session.state.status !== 'in' || session.state.demo) return;
    // What can be done without a connection comes first: kisses from the home screen, and a widget that has another size now.
    sendKisses();
    await refreshWidgets();
    if (asleep) await within(5000, session.freshen());
    await session.caughtUp(20_000);
    await within(10_000, gifts.look());
    // Things come in one after the other. Tell about them once it has been quiet for a moment.
    const until = Date.now() + 12_000;
    for (let quiet = 0, n = -1; quiet < 4 && Date.now() < until; ) {
      await pause(700);
      quiet = heard.length === n ? quiet + 1 : 0;
      n = heard.length;
    }
    await tell();
    // Their two ticks: this phone has it. That has to be away before it sleeps again.
    await within(8000, allSent());
    await within(10_000, lookAtTheSquare());
    await within(60_000, Promise.all([blobs.push(), outbox.run()]));
    await setReminders(remindersNow(aheadNow()));
    await refreshWidgets();
  })().finally(() => {
    busy = undefined;
  }));
}

TaskManager.defineTask(TIMER, async () => {
  try {
    if (!looking()) await wake();
    return BackgroundTask.BackgroundTaskResult.Success;
  } catch {
    return BackgroundTask.BackgroundTaskResult.Failed;
  }
});
TaskManager.defineTask(KNOCK, async () => {
  if (!looking()) await wake().catch(() => {});
  return Notifications.BackgroundNotificationTaskResult.NewData;
});

/** Asks the phone to look for news now and then. Safe to call every time the app opens. */
export async function keepWaking() {
  if ((await BackgroundTask.getStatusAsync()) !== BackgroundTask.BackgroundTaskStatus.Available) return;
  if (!(await TaskManager.isTaskRegisteredAsync(TIMER))) await BackgroundTask.registerTaskAsync(TIMER, { minimumInterval: 15 });
}

/* --------------------------------------------------------------- knocking */

const project = () => (Constants.expoConfig?.extra as { eas?: { projectId?: string } } | undefined)?.eas?.projectId;

// The live page is always written whole. An app that was started in the background must not forget this line of it.
const door = kv.get('door');
if (door) live.set({ push: JSON.parse(door) });

/** Tells the other phone, sealed like everything else, where to knock. */
export async function openTheDoor() {
  const projectId = project();
  if (!projectId || !(await Notifications.getPermissionsAsync()).granted) return;
  await Notifications.registerTaskAsync(KNOCK).catch(() => {});
  const { data } = await Notifications.getExpoPushTokenAsync({ projectId });
  const push = { to: data, os: Platform.OS === 'ios' ? ('ios' as const) : ('android' as const) };
  kv.set('door', JSON.stringify(push));
  live.set({ push });
}

store.onLocal(knocker({
  address: () => (session.state.couple && !session.state.demo && !live.online ? live.theirs?.push : undefined),
  sent: allSent,
}));
