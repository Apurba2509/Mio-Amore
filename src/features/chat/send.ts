/** Everything that leaves from the chat goes out through here. */
import { blobs, gifts, live, store } from '@/data';
import type { DocMap, Photo } from '@/data/types';
import { choosePhotos, keepPicture, takePhoto } from '@/features/photos';
import { feel } from '@/feel';
import { slip } from '@/paper/Over';

type Body = Omit<DocMap['msg'], 're'>;
let count = 0;
const subs = new Set<(n: number) => void>();
/** Hears every message that leaves, so the string can carry it. */
export const onSent = (f: (n: number) => void) => {
  subs.add(f);
  return () => {
    subs.delete(f);
  };
};

/** `opens` keeps it to myself until then. */
export function say(body: Body, o: { re?: string; opens?: number } = {}) {
  const later = o.opens && o.opens > Date.now() + 5000 ? o.opens : 0;
  const d = store.put('msg', { ...body, ...(o.re ? { re: o.re } : {}) }, { me: !!later });
  if (later) gifts.wrap(d.id, later, false);
  else {
    live.set({ typing: undefined }, true);
    feel.send();
    subs.forEach((f) => f(++count));
  }
  return d;
}

/**
 * Photos appear at once, from this phone, and travel by themselves while life
 * goes on. Nothing ever waits for an upload.
 */
export async function sayPhotos(from: 'album' | 'camera', re?: string) {
  const picked = from === 'album' ? await choosePhotos(10) : await takePhoto();
  if (!picked) return slip({ keep: 'camera', title: 'The camera is locked', body: 'You can allow it for Mio Amore in the phone’s settings.' });
  for (const p of picked) {
    try {
      const photo: Photo = await keepPicture(p.uri, p.width, p.height);
      say({ t: 'photo', photo }, { re });
    } catch {
      slip({ keep: 'camera', title: 'This one would not open', body: 'Try another photo, or take a new one.' });
    }
  }
}

/** For both of you it is as if it was never said. */
export function takeBack(id: string) {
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
