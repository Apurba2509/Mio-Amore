/** Keeps the widgets right: works out what each should show, paints only what has changed, and hangs it up. */
import { Directory, File } from 'expo-file-system';
import { Platform } from 'react-native';

import { moodOf } from '@/content/moods';
import { files, kv, meNow, session, store, themNow } from '@/data';
import { aheadNow } from '@/features/ahead';
import { faceFor } from '@/features/home/casting';
import { addDays, dateOf, dayOf, daysBetween, longDate, weekday } from '@/lib/dates';
import { getSun } from '@/lib/sun';
import type { CardName } from '@/paper/palette';
import type { Cast } from '@/scene/FeltOtter';

import { type Moment, momentOf, paintDays, paintPrint, paintStamp, paintTicket } from './paint';
import { place, type WidgetName, WIDGETS } from './Widgets';

/** In pixels. On Android two cells are taller than wide, and nothing may be cut that matters. */
const SMALL = Platform.OS === 'ios' ? { w: 510, h: 510 } : { w: 500, h: 612 };
const WIDE = Platform.OS === 'ios' ? { w: 1092, h: 510 } : { w: 900, h: 560 };
const DAY = 86_400_000;

interface Entry {
  at: number;
  /** The same key is the same picture. */
  key: string;
  say: string;
  url: string;
  paint: () => Promise<Uint8Array | undefined>;
}

const hourAt = (ms: number) => {
  const d = new Date(ms);
  return d.getHours() + d.getMinutes() / 60;
};

/** Now, and on iPhones also the hours at which the light or the date changes. */
function hours(now: number): number[] {
  if (Platform.OS !== 'ios') return [now];
  const { rise, set } = getSun();
  const out = [now];
  for (let i = 0; i < 6; i++) {
    const day = dateOf(addDays(dayOf(now), i)).getTime();
    // The light of the next day and a half, then one picture a day.
    for (const h of i < 2 ? [0, rise - 0.6, rise + 1.4, set - 1.4, set + 0.9] : [0]) out.push(day + h * 3_600_000 + 1000);
  }
  return out.filter((t) => t >= now).sort((a, b) => a - b).slice(0, 10);
}

function plans(now: number): Record<WidgetName, Entry[]> {
  const me = meNow();
  const them = themNow();
  const mine: Cast = { ...me.look, eyes: 'dot', mouth: 'w', blush: 1 };
  const theirs: Cast = { ...them.look, eyes: 'happy', mouth: 'smile', blush: 2 };
  const { couple } = session.state;
  const since = store.get<'home'>('home')?.d.since ?? dayOf(couple?.at ?? now);
  const list = aheadNow();
  const at = hours(now);

  const Days = at.map((t): Entry => {
    const days = Math.max(0, daysBetween(since, dayOf(t)));
    const moment: Moment = momentOf(hourAt(t), getSun());
    return { at: t, key: JSON.stringify([days, moment, me.look, them.here && them.look]), say: them.here ? `${days} days together` : 'Your bay', url: 'mioamore:///', paint: () => paintDays({ days, me: mine, them: them.here ? theirs : undefined, moment, ...SMALL }) };
  });

  const Ticket = [...new Set(at.map((t) => dayOf(t)))].map((day, i): Entry => {
    const next = list.map((d) => ({ ...d, inDays: daysBetween(day, d.day) })).find((d) => d.inDays >= 0 && !d.secret);
    const t = i ? dateOf(day).getTime() + 1000 : now;
    if (!next) return { at: t, key: JSON.stringify(['none', me.look, them.look]), say: 'No date yet', url: 'mioamore:///', paint: () => paintTicket({ big: '?', unit: 'sleeps', title: 'What are you looking forward to?', when: 'Tap to write it down', tone: 'blush', pair: [mine, theirs], ...WIDE }) };
    const tone: CardName = next.kind === 'birthday' ? 'butter' : next.kind === 'milestone' ? 'blush' : next.kind === 'gift' ? 'sage' : 'marina';
    const big = next.inDays ? String(next.inDays) : 'Oggi';
    const unit = next.inDays === 0 ? 'today' : next.inDays === 1 ? 'more sleep' : 'more sleeps';
    return { at: t, key: JSON.stringify([big, next.title, next.day, tone, me.look, them.look]), say: `${next.title}, ${next.inDays ? `in ${next.inDays} days` : 'today'}`, url: 'mioamore:///', paint: () => paintTicket({ big, unit, title: next.title, when: `${weekday(next.day)}, ${longDate(next.day)}`, tone, pair: [mine, theirs], ...WIDE }) };
  });

  // How they are, as long as it is still true. After that their otter just smiles.
  const last = store.list('mood').findLast((m) => m.by === them.uid && now - m.at < 1.5 * DAY);
  const mood = moodOf(last?.d.m);
  const title = !them.here ? 'The seat is free' : mood ? `${them.name} ${mood.is}` : `${them.name} thinks of you`;
  const note = mood ? last?.d.note : them.here ? undefined : 'your person can still come';
  const cast: Cast = { ...them.look, ...faceFor(mood?.id ?? 'happy') };
  const Stamp: Entry[] = [{ at: now, key: JSON.stringify([title, note, cast]), say: `${title}. ${note ?? ''}`, url: 'mioamore:///', paint: () => paintStamp({ cast, tone: mood?.tone ?? 'blush', title, note, ...SMALL }) }];

  // The newest photo of the album. If there is none yet, nothing is hung here.
  const memory = store.list('memory').filter((m) => m.d.photos.length && !m.me).at(-1);
  const blob = memory?.d.photos[0].blob;
  const Print: Entry[] = blob ? [{ at: now, key: JSON.stringify([blob, memory!.d.title]), say: memory!.d.title ?? 'A photo from your album', url: 'mioamore:///memories', paint: async () => ((await files.has(blob)) ? paintPrint({ photo: await files.read(blob), caption: memory!.d.title, ...SMALL }) : undefined) }] : [];
  return { Days, Ticket, Stamp, Print };
}

async function hangOne(name: WidgetName, list: Entry[]) {
  const key = JSON.stringify(list.map((e) => [Platform.OS === 'ios' && list.length > 1 ? Math.round(e.at / 60_000) : 0, e.key]));
  if (!list.length || kv.get(`widget:${name}`) === key) return;
  const dir = new Directory(place!);
  if (!dir.exists) dir.create({ intermediates: true });
  const done = new Map<string, string>();
  for (const e of list) {
    if (done.has(e.key)) continue;
    const bytes = await e.paint();
    if (!bytes) continue;
    const f = new File(dir, `${name}-${Date.now().toString(36)}-${done.size}.jpg`);
    f.create({ overwrite: true });
    await f.write(bytes);
    done.set(e.key, f.uri);
  }
  if (!done.size) return;
  WIDGETS![name].show(list.filter((e) => done.has(e.key)).map((e) => ({ at: e.at, props: { uri: done.get(e.key)!, say: e.say, url: e.url } })));
  kv.set(`widget:${name}`, key);
  // The old ones may still be on the wall for a moment.
  setTimeout(() => {
    const now = new Set([...done.values()].map((u) => u.split('/').pop()));
    for (const f of dir.list()) if (f instanceof File && f.name.startsWith(`${name}-`) && !now.has(f.name)) f.delete();
  }, 4000);
}

let running: Promise<void> | undefined;
let once = false;
export function refreshWidgets(): Promise<void> {
  if (!WIDGETS || !place) return Promise.resolve();
  if (running) {
    once = true;
    return running;
  }
  running = (async () => {
    const { status, demo } = session.state;
    // The pretend couple stays inside the app.
    if (demo || status === 'boot') return;
    if (status === 'out') return takeDown();
    const all = plans(Date.now());
    for (const name of Object.keys(all) as WidgetName[]) await hangOne(name, all[name]).catch((e) => console.warn('widget', name, e));
  })()
    .catch((e) => console.warn('widgets', e))
    .finally(() => {
      running = undefined;
      if (once) {
        once = false;
        void refreshWidgets();
      }
    });
  return running;
}

/** After signing out nothing of the two of you stays on the home screen. */
function takeDown() {
  for (const name of ['Days', 'Ticket', 'Stamp', 'Print'] as const) {
    if (!kv.get(`widget:${name}`)) continue;
    WIDGETS![name].show([{ at: Date.now(), props: { uri: '', say: '', url: '' } }]);
    kv.remove(`widget:${name}`);
  }
  const dir = new Directory(place!);
  if (dir.exists) dir.list().forEach((f) => f instanceof File && f.delete());
}
