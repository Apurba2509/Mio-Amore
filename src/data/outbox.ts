/**
 * What is on its way to the Piazza. A post is there the moment you press the
 * button: it lies in the feed, from this phone. Behind that it travels piece by
 * piece, waits when there is no signal, goes on where it stopped, and survives
 * the app being closed.
 */
import type { Files } from './blobs';
import type { KeyValue } from './channel';
import type { Media, PiazzaApi } from './piazza';
import { newId } from './store';
import type { Uid } from './types';

export interface Outgoing {
  id: string;
  t: 'photo' | 'video';
  /** The files lie on this phone under these names already. */
  media: Media[];
  cover?: Media;
  ms?: number;
  text: string;
  at: number;
  by: Uid;
  /**
   * Still as they came from the phone, one for each of `media`: too large to travel. They are
   * made small on the way out, so nobody waits for it before the post is in the feed.
   */
  raw?: Raw[];
}
export interface Raw {
  uri: string;
  w: number;
  h: number;
  ms?: number;
}

export class Outbox {
  private subs = new Set<() => void>();
  private busy = false;
  private tries = 0;
  private timer?: ReturnType<typeof setTimeout>;
  private parts = new Map<string, number>();
  private cache = new Map<string, Outgoing[]>();

  /** `whose` keeps the posts of different couples apart, also those of the pretend one. */
  constructor(private kv: KeyValue, private files: Files, private api: () => PiazzaApi | undefined, private whose: () => string) {}
  private key = () => `outbox:${this.whose()}`;

  subscribe = (f: () => void) => {
    this.subs.add(f);
    return () => {
      this.subs.delete(f);
    };
  };
  private tell() {
    this.subs.forEach((f) => f());
  }

  list = (): Outgoing[] => {
    const key = this.key();
    let list = this.cache.get(key);
    if (!list) {
      try {
        list = JSON.parse(this.kv.get(key) ?? '[]') as Outgoing[];
      } catch {
        list = [];
      }
      this.cache.set(key, list);
    }
    return list;
  };
  private keep(list: Outgoing[]) {
    const key = this.key();
    this.cache.set(key, list);
    if (list.length) this.kv.set(key, JSON.stringify(list));
    else this.kv.remove(key);
    this.tell();
  }
  /** Makes what is raw small enough, and puts it under the names in `media`. Set from outside, because it needs the phone. */
  prepare?: (p: Outgoing) => Promise<Media[]>;
  /** 0..1, for a quiet line of thread under the post. */
  part = (id: string) => this.parts.get(id) ?? 0;

  add(p: Omit<Outgoing, 'id' | 'at'>): Outgoing {
    const one = { ...p, id: newId(), at: Date.now() };
    this.keep([...this.list(), one]);
    void this.run();
    return one;
  }

  drop(id: string) {
    const p = this.list().find((x) => x.id === id);
    this.keep(this.list().filter((x) => x.id !== id));
    for (const m of p ? [...p.media, ...(p.cover ? [p.cover] : [])] : []) this.kv.remove(`posted:${m.id}`);
  }

  async run(): Promise<void> {
    const api = this.api();
    if (this.busy || !api?.place) return;
    this.busy = true;
    clearTimeout(this.timer);
    const whose = this.whose();
    try {
      for (let p = this.list()[0]; p; p = this.list()[0]) {
        if (p.raw) {
          if (!this.prepare) return;
          const { id } = p;
          const media = await this.prepare(p).catch(() => undefined);
          if (this.whose() !== whose) return;
          if (media) this.keep(this.list().map((x) => (x.id === id ? { ...x, media, raw: undefined } : x)));
          else if (this.list().some((x) => x.id === id)) {
            this.drop(id);
            this.lost.forEach((f) => f());
          }
          continue;
        }
        await api.place(p, this.kv, (n) => {
          this.parts.set(p.id, n);
          this.tell();
        });
        // Signed out meanwhile. Whoever is here now has their own list.
        if (this.whose() !== whose) return;
        // First into the feed, then out of here, so it is never in neither place.
        this.done.forEach((f) => f(p));
        this.drop(p.id);
        this.parts.delete(p.id);
        this.tries = 0;
      }
    } catch {
      // No signal, most likely. It is not lost, and nobody has to do anything.
      this.timer = setTimeout(() => void this.run(), Math.min(120_000, 4000 * 2 ** this.tries++));
    } finally {
      this.busy = false;
    }
  }

  private lost = new Set<() => void>();
  /** Something could not be opened, and is gone from the list. No signal is not a reason for that. */
  onLost(f: () => void) {
    this.lost.add(f);
    return () => {
      this.lost.delete(f);
    };
  }
  private done = new Set<(p: Outgoing) => void>();
  /** A post has arrived. */
  onDone(f: (p: Outgoing) => void) {
    this.done.add(f);
    return () => {
      this.done.delete(f);
    };
  }
  /** For tests: is every file still here? */
  has = (id: string) => this.files.has(id);
}
