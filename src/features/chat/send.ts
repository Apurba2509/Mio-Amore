/** Everything that leaves from the chat goes out through here. */
import { blobs, gifts, live, store } from '@/data';
import { nextAt } from '@/data/receipts';
import type { DocMap } from '@/data/types';
import { choosePhotos, takePhoto } from '@/features/photos';
import { feel } from '@/feel';
import { slip } from '@/paper/Over';

import { develop, forget } from './develop';

type Body = Omit<DocMap['msg'], 're'>;
const subs = new Set<(left: boolean) => void>();
/** Hears everything I say, so the string can carry it. `left` false: written now, and kept for later. */
export const onSent = (f: (left: boolean) => void) => {
  subs.add(f);
  return () => {
    subs.delete(f);
  };
};
function said(left: boolean) {
  if (left) {
    live.set({ typing: undefined }, true);
    feel.send();
  }
  subs.forEach((f) => f(left));
}

/** `opens` keeps it to myself until then. */
export function say(body: Body, o: { re?: string; opens?: number } = {}) {
  const later = o.opens && o.opens > Date.now() + 5000 ? o.opens : 0;
  const d = store.put('msg', { ...body, ...(o.re ? { re: o.re } : {}) }, { me: !!later, at: nextAt(store.list('msg')) });
  if (later) gifts.wrap(d.id, later, false);
  said(!later);
  return d;
}

/**
 * Photos appear at once, from this phone, and travel by themselves while life
 * goes on. Nothing ever waits for an upload, or for a photo to be made smaller.
 */
export async function sayPhotos(from: 'album' | 'camera', re?: string) {
  const picked = from === 'album' ? await choosePhotos(10) : await takePhoto();
  if (!picked) return slip({ keep: 'camera', title: 'The camera is locked', body: 'You can allow it for Mio Amore in the phone’s settings.' });
  if (!picked.length) return;
  develop(picked, re);
  said(true);
}

/** For both of you it is as if it was never said. */
export function takeBack(id: string) {
  if (forget(id)) return;
  const d = store.get<'msg'>(id);
  if (!d) return;
  for (const r of store.list('react')) if (r.d.on === id) store.drop(r.id);
  void gifts.unwrap(id);
  store.drop(id);
  const blob = d.d.photo?.blob ?? d.d.voice?.blob;
  if (blob) void blobs.drop(blob);
}

export function reactTo(id: string, e: string) {
  const mine = `react:${id}:${store.me}`;
  const now = store.get<'react'>(mine)?.d.e;
  if (now === e) store.drop(mine);
  else store.put('react', { on: id, e }, { id: mine });
  return now !== e;
}
