/**
 * A knock on the other phone. It says only that something came, never what or
 * from whom. The other phone then fetches it itself and writes the notification.
 *
 * It goes straight from phone to phone through Expo's free push service, so no
 * server of our own is needed. It does need an Expo project and Google's and
 * Apple's push keys (docs/SETUP.md). Until those exist this file does nothing,
 * and the phone looks for news by itself every quarter of an hour or so.
 */
import type { Uid } from '@/data/types';

export interface PushAddress {
  to: string;
  os: 'ios' | 'android';
}

const SERVICE = 'https://exp.host/--/api/v2/push/send';

/** Exactly what leaves the phone. Tested, so nobody ever adds a name to it by accident. */
export const knock = ({ to, os }: PushAddress) =>
  os === 'android'
    // Wakes the app without showing anything. The app shows it, in its own words.
    ? { to, priority: 'high', ttl: 3600 * 24, data: { knock: 1 } }
    // An iPhone may not wake the app at all, so it needs a sentence to fall back on.
    : { to, priority: 'high', ttl: 3600 * 24, title: 'Mio Amore', body: 'Something came for you.', sound: 'note_soft.wav', mutableContent: true, _contentAvailable: true, data: { knock: 1 } };

/** Documents worth knocking for. A profile change or a read mark is not. */
export const WORTH = new Set(['msg', 'touch', 'pinned', 'mood', 'answer', 'letter', 'opened', 'memory', 'event', 'gift', 'wish', 'reason', 'game', 'move', 'glance']);

interface PushDeps {
  /** Their address, if they have one and are not looking at the app right now. */
  address: () => PushAddress | undefined;
  /** Resolves when everything I wrote has really arrived at the server. */
  sent: () => Promise<boolean>;
  post?: (url: string, body: string) => Promise<unknown>;
  wait?: number;
}

/** Several things in one go are one knock. */
export function knocker({ address, sent, post = (url, body) => fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body }), wait = 1800 }: PushDeps) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  return (d: { k: string; me?: 1; gone?: 1; by: Uid }) => {
    if (d.me || d.gone || !WORTH.has(d.k)) return;
    clearTimeout(timer);
    timer = setTimeout(async () => {
      if (!address() || !(await sent())) return;
      const to = address();
      if (to) await post(SERVICE, JSON.stringify(knock(to))).catch(() => {});
    }, wait);
  };
}
