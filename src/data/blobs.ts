/**
 * Photos, voice notes and drawings. Saved as files on this phone, sealed, cut
 * into pieces under Firestore's 1 MB limit, and fetched only when looked at.
 */
import { Bytes, deleteDoc, doc, type Firestore, getDoc, getDocFromServer, serverTimestamp, setDoc } from 'firebase/firestore';

import type { KeyValue } from './channel';
import { type Aes, seal, unseal } from './crypto';
import { newId } from './store';

export interface Files {
  has(id: string): Promise<boolean>;
  /** In bytes. 0 if it is not here. */
  size(id: string): Promise<number>;
  write(id: string, bytes: Uint8Array): Promise<void>;
  read(id: string): Promise<Uint8Array>;
  remove(id: string): Promise<void>;
  /** All of them. */
  clear(): Promise<void>;
  /** Something an <Image> or player can open. */
  uri(id: string): Promise<string>;
}

export interface BlobRoute {
  /** For example couples/abc/blobs or users/me/blobs. */
  path: string;
  keys: () => readonly Uint8Array[];
}

/**
 * Files travel in pieces, because a document may hold 1 MB. Small ones: a phone has to turn
 * each into text in one go, and must stay free for fingers in between.
 */
export const PIECE = 240_000;
const QUEUE = 'blob-queue';

export class Blobs {
  private files: Files;
  private aes: Aes;
  private kv: KeyValue;
  private fs?: Firestore;
  private routes: BlobRoute[] = [];
  private uid = '';
  private going = new Map<string, Promise<string | undefined>>();
  private sending = false;
  private retryTimer?: ReturnType<typeof setTimeout>;

  constructor(files: Files, aes: Aes, kv: KeyValue) {
    this.files = files;
    this.aes = aes;
    this.kv = kv;
  }

  /** First route is where new blobs go. Others are also searched when reading. */
  connect(fs: Firestore | undefined, uid: string, routes: BlobRoute[]) {
    this.fs = fs;
    this.uid = uid;
    this.routes = routes;
    void this.push();
  }

  private queue(): string[] {
    try {
      return JSON.parse(this.kv.get(QUEUE) ?? '[]') as string[];
    } catch {
      return [];
    }
  }

  private setQueue(q: string[]) {
    this.kv.set(QUEUE, JSON.stringify(q));
    this.left = undefined;
    this.leftSubs.forEach((f) => f());
  }

  get waiting() {
    return this.queue().length;
  }

  private left?: ReadonlySet<string>;
  private leftSubs = new Set<() => void>();
  /** Which files are still on their way up. The same set until that changes. */
  unsent = (): ReadonlySet<string> => (this.left ??= new Set(this.queue()));
  onUnsent = (f: () => void) => {
    this.leftSubs.add(f);
    return () => {
      this.leftSubs.delete(f);
    };
  };

  /** `ext` is part of the id, so files keep a proper name. */
  async put(bytes: Uint8Array, ext: string): Promise<string> {
    const id = `${newId()}_${ext}`;
    await this.files.write(id, bytes);
    this.setQueue([...this.queue(), id]);
    void this.push();
    return id;
  }

  private subs = new Set<(id: string, part: number) => void>();
  /** Hears how much of each file has arrived, 0..1. For a quiet mark, never for a bar people have to watch. */
  onProgress(f: (id: string, part: number) => void) {
    this.subs.add(f);
    return () => {
      this.subs.delete(f);
    };
  }
  private tell(id: string, part: number) {
    this.subs.forEach((f) => f(id, part));
  }

  /** Send blobs again to the current first route, for example after pairing. */
  resend(ids: string[]) {
    ids.forEach((id) => this.kv.remove(`sent:${id}`));
    this.setQueue([...new Set([...this.queue(), ...ids])]);
    void this.push();
  }

  async push(): Promise<void> {
    const route = this.routes[0];
    if (this.sending || !this.fs || !route) return;
    this.sending = true;
    clearTimeout(this.retryTimer);
    try {
      for (let id = this.queue()[0]; id; id = this.queue()[0]) {
        const key = route.keys()[0];
        if (!key) break;
        if (await this.files.has(id)) {
          const bytes = await this.files.read(id);
          const n = Math.max(1, Math.ceil(bytes.length / PIECE));
          // Carry on after the last piece that arrived, even if the app was closed in between.
          const place = `sent:${id}`;
          const [path, done] = (this.kv.get(place) ?? '').split('#');
          for (let i = path === route.path ? Number(done) : 0; i < n; i++) {
            const x = await seal(this.aes, key, bytes.subarray(i * PIECE, (i + 1) * PIECE), `${id}.${i}`);
            await setDoc(doc(this.fs, route.path, `${id}.${i}`), { by: this.uid, i, n, s: serverTimestamp(), x: Bytes.fromUint8Array(x) });
            this.kv.set(place, `${route.path}#${i + 1}`);
            this.tell(id, (i + 1) / n);
          }
          this.kv.remove(place);
        }
        this.setQueue(this.queue().filter((q) => q !== id));
      }
    } catch {
      this.retryTimer = setTimeout(() => void this.push(), 8000);
    } finally {
      this.sending = false;
    }
  }

  /** Local file if we have it, otherwise download, open and keep it. */
  uri(id: string): Promise<string | undefined> {
    let p = this.going.get(id);
    if (!p) {
      p = this.fetch(id).finally(() => this.going.delete(id));
      this.going.set(id, p);
    }
    return p;
  }

  private async fetch(id: string): Promise<string | undefined> {
    if (await this.files.has(id)) return this.files.uri(id);
    if (!this.fs) return undefined;
    for (const route of this.routes) {
      try {
        const parts: Uint8Array[] = [];
        let n = 1;
        for (let i = 0; i < n; i++) {
          const snap = await getDoc(doc(this.fs, route.path, `${id}.${i}`));
          if (!snap.exists()) throw new Error('missing');
          const d = snap.data() as { n: number; x: Bytes };
          n = d.n;
          parts.push(await unseal(this.aes, route.keys(), d.x.toUint8Array(), `${id}.${i}`));
        }
        const out = new Uint8Array(parts.reduce((a, b) => a + b.length, 0));
        let at = 0;
        for (const b of parts) {
          out.set(b, at);
          at += b.length;
        }
        await this.files.write(id, out);
        return this.files.uri(id);
      } catch {
        // try the next place
      }
    }
    return undefined;
  }

  /** Only from this phone. What had not been sent yet stays unsent. */
  async forget(ids: string[]) {
    const out = new Set(ids);
    if (this.queue().some((id) => out.has(id))) this.setQueue(this.queue().filter((id) => !out.has(id)));
    for (const id of ids) {
      this.kv.remove(`sent:${id}`);
      await this.files.remove(id).catch(() => {});
    }
  }

  /** Signing out: no photo, no voice and no film stays behind. */
  async wipe() {
    clearTimeout(this.retryTimer);
    this.going.clear();
    this.left = undefined;
    await this.files.clear();
  }

  async drop(id: string) {
    await this.forget([id]);
    const route = this.routes[0];
    if (this.fs && route) await this.shred(id, route.path).catch(() => {});
  }

  /** The names under which these lie on the server. Only of what is also here, because its size says how many pieces it has. */
  async pieces(ids: string[]): Promise<string[]> {
    const out: string[] = [];
    for (const id of ids) {
      const n = Math.ceil((await this.files.size(id).catch(() => 0)) / PIECE);
      for (let i = 0; i < n; i++) out.push(`${id}.${i}`);
    }
    return out;
  }

  /** Takes a file away from one place on the server. Without a signal it says so, and can simply be asked again. */
  async shred(id: string, path: string) {
    if (!this.fs) return;
    const first = await getDocFromServer(doc(this.fs, path, `${id}.0`));
    const n = (first.data() as { n?: number } | undefined)?.n ?? 0;
    // The first piece knows how many there are, so it goes last.
    for (let i = n - 1; i >= 0; i--) await deleteDoc(doc(this.fs, path, `${id}.${i}`));
  }
}
