/**
 * Photos on their way out. They lie in the chat the moment they are chosen, shown straight from
 * the phone's own photos, while the copy that travels (smaller, and without the place where it
 * was taken) is made behind the scenes. If the app is closed in between, the rest is done the
 * next time it opens.
 */
import { useSyncExternalStore } from 'react';

import { blobs, kv, session, store } from '@/data';
import { nextAt } from '@/data/receipts';
import { newId } from '@/data/store';
import type { Uid } from '@/data/types';
import { keepPicture, type Picked } from '@/features/photos';
import { slip } from '@/paper/Over';

import { bear } from './fresh';
import type { Msg } from './rows';

/** One photo that still has to be made ready. */
interface Roll {
  id: string;
  uri: string;
  w: number;
  h: number;
  at: number;
  by: Uid;
  /** Whom it was meant for. It never goes to anybody else. */
  couple: string;
  re?: string;
}

const PLACE = 'developing';
const couple = () => session.state.couple?.id ?? '';
let rolls: Roll[] | undefined;
const subs = new Set<() => void>();
/** The photo as it came from the phone, by message. Also shown while the finished copy is being opened. */
const raw = new Map<string, string>();

function all(): Roll[] {
  if (!rolls) {
    try {
      rolls = JSON.parse(kv.get(PLACE) ?? '[]') as Roll[];
    } catch {
      rolls = [];
    }
    rolls.forEach((r) => raw.set(r.id, r.uri));
  }
  return rolls;
}
function set(next: Roll[]) {
  rolls = next;
  if (next.length) kv.set(PLACE, JSON.stringify(next));
  else kv.remove(PLACE);
  subs.forEach((f) => f());
}
const watch = (f: () => void) => {
  subs.add(f);
  return () => {
    subs.delete(f);
  };
};
export const useRolls = () => useSyncExternalStore(watch, all, all);
export const rawPhoto = (id: string) => (raw.has(id) ? { uri: raw.get(id)! } : undefined);
/** What the chat shows until the real message is there. It has the same id, so it stays the same print. */
export const asMessage = (r: Roll): Msg => ({ id: r.id, k: 'msg', by: r.by, at: r.at, up: r.at, d: { t: 'photo', photo: { blob: '', w: r.w, h: r.h }, ...(r.re ? { re: r.re } : {}) } });

export function develop(picked: Picked[], re?: string) {
  const now = nextAt(store.list('msg'));
  const fresh = picked.map((p, i): Roll => ({ id: newId(), uri: p.uri, w: p.width, h: p.height, at: now + i, by: store.me, couple: couple(), ...(re && !i ? { re } : {}) }));
  fresh.forEach((r) => {
    raw.set(r.id, r.uri);
    bear(r.id);
  });
  set([...all(), ...fresh]);
  void developRest();
}

/** Signed out: what had not been sent is not sent any more. */
export function forgetRolls() {
  raw.clear();
  set([]);
}

/** Taken back before it was even ready. */
export function forget(id: string) {
  if (!all().some((r) => r.id === id)) return false;
  set(all().filter((r) => r.id !== id));
  return true;
}

let busy = false;
export async function developRest() {
  if (busy) return;
  busy = true;
  try {
    for (let r: Roll | undefined = all()[0]; r; r = all()[0]) {
      const { id, uri, w, h, at, by, re } = r;
      if (by === store.me && r.couple === couple()) {
        const photo = await keepPicture(uri, w, h).catch(() => undefined);
        if (!all().some((x) => x.id === id)) {
          if (photo) void blobs.drop(photo.blob);
          continue;
        }
        if (photo) store.put('msg', { t: 'photo', photo, ...(re ? { re } : {}) }, { id, at });
        else slip({ keep: 'camera', title: 'This one would not open', body: 'Try another photo, or take a new one.' });
      }
      set(all().filter((x) => x.id !== id));
    }
  } finally {
    busy = false;
  }
}
