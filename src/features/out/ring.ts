/** Everything that rings: reminders the phone keeps by itself, and what comes from your person while the app is closed. */
import { Directory, File, Paths } from 'expo-file-system';
import * as Notifications from 'expo-notifications';
import { AppState, Platform } from 'react-native';

import { BRAND } from '@/config/brand';
import type { Look } from '@/data/look';
import { kv } from '@/data/kv';
import { FACES, REACT } from '@/features/home/casting';
import type { CardName } from '@/paper/palette';

import type { Card, Channel } from './cards';
import { postNote } from './Note';
import { paintFace, paintPhoto } from './paint';
import { type Reminder, signature } from './reminders';
import { place } from './Widgets';

const OURS = /^(day|eve|ask):/;

// While the app is open it speaks for itself. Only what was planned long ago may still appear.
Notifications.setNotificationHandler({
  handleNotification: async (n) => {
    const planned = OURS.test(n.request.identifier);
    return { shouldPlaySound: planned && AppState.currentState !== 'active', shouldSetBadge: false, shouldShowBanner: planned, shouldShowList: planned };
  },
});

/**
 * Android files every notification under a channel, and people can switch each
 * one off by itself. A channel's sound can never be changed again, so think
 * before adding one.
 */
const { AndroidImportance: I } = Notifications;
const CHANNELS: Record<Channel | 'dates', Notifications.NotificationChannelInput> = {
  chat: { name: 'Messages', description: 'What your person writes to you.', importance: I.HIGH, sound: 'note_soft.wav', vibrationPattern: [0, 60, 90, 60] },
  // Two beats, like a heart.
  touch: { name: 'Kisses, hugs and thoughts', description: 'The small things in between.', importance: I.HIGH, sound: 'note_kiss.wav', vibrationPattern: [0, 45, 110, 80] },
  together: { name: 'Things you share', description: 'Letters, moods, games, memories and dates they wrote down.', importance: I.DEFAULT, sound: 'note_soft.wav', vibrationPattern: [0, 60] },
  dates: { name: 'Your dates', description: 'One in the morning when a date comes closer. Never at night.', importance: I.DEFAULT, sound: 'note_home.wav', vibrationPattern: [0, 60, 90, 60] },
  question: { name: 'The question of the day', description: 'Once a day, at the hour you chose.', importance: I.DEFAULT, sound: 'note_soft.wav', vibrationPattern: [0, 60] },
  piazza: { name: 'The square', description: 'Somebody looked at your window.', importance: I.LOW, sound: null },
  quiet: { name: 'At night', description: 'The same things, without a sound.', importance: I.LOW, sound: null, vibrationPattern: null },
};
let made: Promise<unknown> | undefined;
const channels = () => {
  if (Platform.OS !== 'android') return Promise.resolve();
  return (made ??= Promise.all(Object.entries(CHANNELS).map(([id, c]) => Notifications.setNotificationChannelAsync(id, { ...c, lightColor: BRAND.colour, showBadge: id !== 'quiet' }))));
};

export const mayRemind = async () => (await Notifications.getPermissionsAsync()).granted;
/** Android only shows its question once a channel exists. */
export async function askThePhone(): Promise<boolean> {
  await channels();
  const { granted } = await Notifications.requestPermissionsAsync();
  if (granted) await setReminders(last);
  return granted;
}

/* ------------------------------------------------------- kept by the phone */

let running = Promise.resolve();
let last: Reminder[] = [];
export function setReminders(list: Reminder[]) {
  last = list;
  running = running.then(async () => {
    if (!(await mayRemind())) return;
    const sign = signature(list);
    if (kv.get('reminders') === sign) return;
    await channels();
    const old = await Notifications.getAllScheduledNotificationsAsync();
    await Promise.all(old.filter((n) => OURS.test(n.identifier)).map((n) => Notifications.cancelScheduledNotificationAsync(n.identifier)));
    for (const r of list) {
      const ask = r.id.startsWith('ask:');
      await Notifications.scheduleNotificationAsync({
        identifier: r.id,
        content: { title: r.title, body: r.body, sound: ask ? 'note_soft.wav' : 'note_home.wav', color: BRAND.colour, data: { url: r.to ?? '/' } },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: r.at, channelId: ask ? 'question' : 'dates' },
      });
    }
    kv.set('reminders', sign);
  }).catch((e) => console.warn('reminders', e));
  return running;
}

/* --------------------------------------------------- from the other person */

/** A short name for a long text. */
const mark = (s: string) => {
  let h = 7;
  for (let i = 0; i < s.length; i += 7) h = (Math.imul(h, 31) + s.charCodeAt(i)) | 0;
  return (h >>> 0).toString(36);
};

const faces = () => (Platform.OS === 'ios' ? new Directory(Paths.cache, 'faces') : new Directory(place ?? Paths.cache.uri, 'faces'));

/** Signed out, or it is over: nothing rings any more, nothing lies on the lock screen, and their face is gone. */
export async function silence() {
  last = [];
  kv.remove('reminders'); // what is planned from now on is planned afresh
  await putAway();
  for (const n of await Notifications.getAllScheduledNotificationsAsync().catch(() => [])) if (OURS.test(n.identifier)) await Notifications.cancelScheduledNotificationAsync(n.identifier).catch(() => {});
  if (faces().exists) faces().delete();
}

/** Their otter with the face that belongs to it, or their photo. Painted once and kept. */
async function face(look: Look, which: string | undefined, tone: CardName | undefined, photo?: string): Promise<string | undefined> {
  const f = REACT[which ?? ''] ?? FACES[which ?? ''] ?? FACES.happy;
  const square = Platform.OS === 'ios';
  const dir = faces();
  if (!dir.exists) dir.create({ intermediates: true });
  const name = photo ? `photo-${mark(photo)}` : [look.coat, look.wear, look.dye, f.eyes, f.mouth, tone ?? 'blush'].join('-');
  const file = new File(dir, `${name}.png`);
  if (!file.exists) {
    const size = square ? 360 : 252;
    const bytes = await (photo ? paintPhoto(photo, size) : paintFace({ ...look, ...f }, size, tone ?? 'blush'));
    if (!bytes) return undefined;
    file.create();
    await file.write(bytes);
  }
  if (!square) return file.uri;
  // An iPhone takes the file away with it, so it gets a copy.
  const copy = new File(Paths.cache, `face-${Date.now().toString(36)}.png`);
  await file.copy(copy);
  return copy.uri;
}

/** `photo`: their own, if they chose one. It comes with what they write. A kiss or a mood still comes from the otter. */
export async function ring(cards: Card[], look: Look, photo?: string) {
  if (!cards.length || !(await mayRemind())) return;
  await channels();
  for (const c of cards) {
    const uri = c.id === 'hidden' ? undefined : await face(look, c.face, c.tone, c.id === 'chat' ? photo : undefined).catch(() => undefined);
    if (postNote) {
      const ok = await postNote(c, { faceUri: uri, channel: c.channel }).then(() => true, () => false);
      if (ok) continue;
    }
    const quiet = c.channel === 'quiet' || c.channel === 'piazza';
    await Notifications.scheduleNotificationAsync({
      identifier: c.id,
      content: {
        title: c.title, body: c.body ?? '', color: BRAND.colour, data: { url: c.url }, threadIdentifier: c.id,
        sound: quiet ? false : c.channel === 'touch' ? 'note_kiss.wav' : 'note_soft.wav',
        interruptionLevel: quiet ? 'passive' : 'active',
        ...(uri && Platform.OS === 'ios' ? { attachments: [{ identifier: 'face', url: uri, type: 'public.png' }] } : {}),
      } as Notifications.NotificationContentInput,
      trigger: Platform.OS === 'android' ? { channelId: c.channel } : null,
    });
  }
}

/** You are here now, so nothing has to lie on the lock screen any more. */
export const putAway = () => Notifications.dismissAllNotificationsAsync().catch(() => {});

/** Where the notification you tapped wants to go. */
export function onTapped(go: (url: string) => void) {
  const take = (r: Notifications.NotificationResponse | null) => {
    const url = r?.notification.request.content.data?.url;
    if (typeof url === 'string') go(url);
  };
  const first = Notifications.getLastNotificationResponse();
  if (first) {
    take(first);
    Notifications.clearLastNotificationResponse();
  }
  const sub = Notifications.addNotificationResponseReceivedListener(take);
  return () => sub.remove();
}
