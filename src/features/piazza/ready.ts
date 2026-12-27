/**
 * Making photos and films small enough for the square. It begins while one is still writing the
 * words, and what is not done by then is done on the way out: the post is in the feed at once,
 * shown straight from the phone.
 */
import { bytesOf, files, outbox } from '@/data';
import type { Raw } from '@/data/outbox';
import type { Media } from '@/data/piazza';
import { keepPicture } from '@/features/photos';
import { feel } from '@/feel';
import { slip } from '@/paper/Over';

import { makeReady } from './films';

const begun = new Map<string, Promise<Media>>();
/** The one from the phone, by the name of the small one. */
const raw = new Map<string, string>();

async function small(id: string, r: Raw, film: boolean): Promise<Media> {
  if (!film) {
    const p = await keepPicture(r.uri, r.w, r.h, { ours: false, id });
    return { id, w: p.w, h: p.h, ...(p.tiny ? { tiny: p.tiny } : {}) };
  }
  const f = await makeReady({ uri: r.uri, width: r.w, height: r.h, ms: r.ms ?? 0 });
  await files.write(id, await bytesOf(f.uri));
  return { id, w: f.width, h: f.height };
}

/** The same thing is never made twice, however often this is asked. */
export function begin(id: string, r: Raw, film: boolean): Promise<Media> {
  let p = begun.get(id);
  if (!p) {
    p = small(id, r, film);
    p.catch(() => begun.delete(id));
    begun.set(id, p);
    raw.set(id, r.uri);
  }
  return p;
}

/** Not wanted after all. */
export const forgetReady = (ids: string[]) => ids.forEach((id) => void begun.get(id)?.then(() => files.remove(id)).catch(() => {}).finally(() => begun.delete(id)));

/** What to show until the small one is there, and for the rest of this visit: it is the same picture, and nothing blinks. */
export function rawMedia(id: string): string | undefined {
  if (!raw.has(id)) for (const p of outbox.list()) p.raw?.forEach((r, i) => p.media[i] && raw.set(p.media[i].id, r.uri));
  return raw.get(id);
}

export const wontOpen = () => {
  feel.oops();
  slip({ keep: 'camera', title: 'This one would not open', body: 'Try another one.' });
};
outbox.onLost(wontOpen);
outbox.prepare = async (p) => {
  const made = await Promise.all(p.media.map((m, i) => begin(m.id, p.raw![i], p.t === 'video').catch(() => undefined)));
  const good = made.filter((m): m is Media => !!m);
  if (!good.length) throw new Error('nothing would open');
  return good;
};
