/**
 * One synced stream of sealed documents.
 *
 * There are two: "us" (shared by the couple) and "me" (my own account only).
 * Changes go up in small batches and are retried until they land. New ones come
 * down through a single live query that remembers where it stopped, so opening
 * the app only ever reads what changed.
 *
 * The server cannot tell which of two sealed pages is newer. So a phone always reads before it
 * writes, and whoever sees an older page there than the one it has puts the newer one back.
 */
import { Bytes, collection, doc, type Firestore, onSnapshot, orderBy, query, type QuerySnapshot, serverTimestamp, Timestamp, where, writeBatch } from 'firebase/firestore';

import { type Aes, sealJson, unsealJson, WrongKey } from './crypto';
import type { Store } from './store';
import type { AnyDoc } from './types';

export interface KeyValue {
  get(key: string): string | null;
  set(key: string, value: string): void;
  remove(key: string): void;
  keys?(): string[];
}

export interface ChannelOptions {
  name: 'us' | 'me';
  fs: Firestore;
  /** Collection path, for example couples/abc/docs. */
  path: string;
  uid: string;
  aes: Aes;
  /** Newest key first. */
  keys: () => readonly Uint8Array[];
  store: Store;
  kv: KeyValue;
  /** Which local documents belong in this stream. */
  owns: (d: AnyDoc) => boolean;
  /** Lies on the server, and is not wanted here any more. */
  skip?: (d: AnyDoc) => boolean;
  onState?: (s: ChannelState) => void;
}

export interface ChannelState {
  /** Everything known at start has been read at least once. */
  caughtUp: boolean;
  sending: boolean;
  error?: string;
  /** Documents that need a key this phone does not have. */
  locked: number;
}

const BATCH = 60;
/** Re-read a little on every start: server clocks are close, not identical. */
const OVERLAP_MS = 5000;

export class Channel {
  state: ChannelState = { caughtUp: false, sending: false, locked: 0 };
  private o: ChannelOptions;
  private stopListen?: () => void;
  private stopLocal?: () => void;
  private timer?: ReturnType<typeof setTimeout>;
  private retry = 0;
  private dropped = 0;
  private running = false;
  private reading: Promise<void> = Promise.resolve();
  private ready: (() => void)[] = [];

  constructor(o: ChannelOptions) {
    this.o = o;
  }

  private get cursorKey() {
    return `cursor:${this.o.path}`;
  }

  start() {
    this.running = true;
    this.listen();
    this.stopLocal = this.o.store.onLocal((d) => {
      if (this.o.owns(d)) this.soon(30);
    });
    this.soon(0);
  }

  stop() {
    this.running = false;
    this.stopListen?.();
    this.stopLocal?.();
    clearTimeout(this.timer);
  }

  /** Read everything again from the beginning, after old keys arrive. */
  resync() {
    this.o.kv.remove(this.cursorKey);
    this.set({ locked: 0, caughtUp: false });
    this.stopListen?.();
    this.listen();
  }

  /** Resolves when the first read is done. */
  whenReady(): Promise<void> {
    if (this.state.caughtUp) return Promise.resolve();
    return new Promise((ok) => this.ready.push(ok));
  }

  private set(patch: Partial<ChannelState>) {
    this.state = { ...this.state, ...patch };
    this.o.onState?.(this.state);
  }

  /* ---------------------------------------------------------- downwards */

  private listen() {
    const { fs, path, kv } = this.o;
    const from = Number(kv.get(this.cursorKey) ?? 0);
    const q = query(collection(fs, path), where('s', '>', Timestamp.fromMillis(Math.max(0, from - OVERLAP_MS))), orderBy('s'));
    this.stopListen = onSnapshot(
      q,
      // The first answer may come from memory. We also want to hear when the server has confirmed it,
      // even if nothing changed: only then we are up to date, and only then we send.
      { includeMetadataChanges: true },
      (snap) => {
        this.reading = this.reading.then(() => this.take(snap)).catch((e) => this.set({ error: String(e) }));
      },
      (e) => {
        // A dropped listener never comes back by itself. Try again, politely.
        this.set({ error: e.code });
        const wait = Math.min(60_000, 1000 * 2 ** this.dropped++);
        setTimeout(() => this.running && this.listen(), wait);
      },
    );
  }

  private async take(snap: QuerySnapshot) {
    this.dropped = 0;
    const { aes, keys, store, kv } = this.o;
    const changes = snap.docChanges().filter((c) => c.type !== 'removed' && !c.doc.metadata.hasPendingWrites);
    let top = Number(kv.get(this.cursorKey) ?? 0);
    let locked = 0;
    for (let i = 0; i < changes.length; i += 40) {
      const part = await Promise.all(
        changes.slice(i, i + 40).map(async ({ doc: d }) => {
          const data = d.data() as { s: Timestamp | null; x: Bytes };
          top = Math.max(top, data.s?.toMillis() ?? 0);
          try {
            return await unsealJson<AnyDoc>(aes, keys(), data.x.toUint8Array(), d.id);
          } catch (e) {
            if (e instanceof WrongKey) locked++;
            return undefined; // a damaged or foreign box is ignored
          }
        }),
      );
      // Opening them took a moment. Somebody may have signed out meanwhile, and then nothing may be left here.
      if (!this.running) return;
      const docs = part.filter((d): d is AnyDoc => !!d && typeof d.id === 'string' && !this.o.skip?.(d));
      store.applyRemote(docs);
      if (store.outdated(docs, this.o.owns)) this.soon(400);
    }
    if (!this.running) return;
    if (top) kv.set(this.cursorKey, String(top));
    this.set({ caughtUp: this.state.caughtUp || !snap.metadata.fromCache, locked: this.state.locked + locked, error: undefined });
    if (this.state.caughtUp) {
      this.ready.splice(0).forEach((f) => f());
      this.soon(0);
    }
  }

  /* ------------------------------------------------------------ upwards */

  private soon(ms: number) {
    if (!this.running || this.state.sending) return;
    clearTimeout(this.timer);
    this.timer = setTimeout(() => void this.flush(), ms);
  }

  async flush(): Promise<void> {
    if (!this.running || this.state.sending) return;
    // First what the others wrote. Something of mine may be older than that, and then it stays here.
    if (!this.state.caughtUp) return;
    const { fs, path, uid, aes, keys, store, owns } = this.o;
    const docs = store.dirtyDocs(owns).slice(0, BATCH);
    const key = keys()[0];
    if (!docs.length || !key) return;
    this.set({ sending: true });
    try {
      const batch = writeBatch(fs);
      for (const d of docs) {
        const x = Bytes.fromUint8Array(await sealJson(aes, key, d, d.id));
        batch.set(doc(fs, path, d.id), { s: serverTimestamp(), by: uid, x });
      }
      await batch.commit();
      docs.forEach((d) => store.markClean(d.id, d.up));
      this.retry = 0;
      this.set({ sending: false, error: undefined });
      if (store.dirtyDocs(owns).length) this.soon(0);
    } catch (e) {
      this.retry = Math.min(this.retry + 1, 6);
      this.set({ sending: false, error: (e as { code?: string }).code ?? String(e) });
      this.soon(500 * 2 ** this.retry);
    }
  }
}
