/**
 * The local memory of the app. Everything lives in RAM for instant reads and is
 * written through to a small database on the phone. Screens subscribe by kind.
 * Nothing here knows about the network.
 */
import type { AnyDoc, Doc, DocMap, Kind, Uid } from './types';

export interface Row {
  id: string;
  j: string;
  dirty: 0 | 1;
}

export interface Db {
  open(name: string): Promise<void>;
  load(): Promise<Row[]>;
  save(rows: Row[]): Promise<void>;
  /** Takes rows out for good. */
  remove(ids: string[]): Promise<void>;
  wipe(): Promise<void>;
  /** Throws away a database that is not open. */
  forget(name: string): Promise<void>;
}

/** In-memory database, for tests and the preview couple. */
export class MemoryDb implements Db {
  private all = new Map<string, Map<string, Row>>();
  private rows = new Map<string, Row>();
  async open(name: string) {
    this.rows = this.all.get(name) ?? new Map();
    this.all.set(name, this.rows);
  }
  async load() {
    return [...this.rows.values()];
  }
  async save(rows: Row[]) {
    rows.forEach((r) => this.rows.set(r.id, r));
  }
  async remove(ids: string[]) {
    ids.forEach((id) => this.rows.delete(id));
  }
  async wipe() {
    this.rows.clear();
  }
  async forget(name: string) {
    this.all.delete(name);
  }
}

const ALPHABET = '0123456789abcdefghijklmnopqrstuvwxyz';
/** Sortable, collision-safe id: time first, then randomness. */
export function newId(now = Date.now()): string {
  let s = now.toString(36).padStart(9, '0');
  for (let i = 0; i < 12; i++) s += ALPHABET[Math.floor(Math.random() * 36)];
  return s;
}

export interface PutOptions {
  id?: string;
  at?: number;
  /** Keep to my own account. */
  me?: boolean;
  /** Write as someone else. Only the preview couple uses this. */
  by?: Uid;
}

/**
 * Which of two versions of the same document counts: the later one. Written in the very same
 * millisecond, the smaller name decides, so both phones always choose the same.
 */
const beats = (a: AnyDoc, b: AnyDoc) => a.up > b.up || (a.up === b.up && a.by < b.by);

export class Store {
  me: Uid = 'me';
  private db: Db;
  private docs = new Map<string, AnyDoc>();
  private byKind = new Map<Kind, Map<string, AnyDoc>>();
  private dirty = new Set<string>();
  private lists = new Map<Kind, AnyDoc[]>();
  private subs = new Map<Kind | '*', Set<() => void>>();
  /** On their way to the disk. Without a row: to be taken out. */
  private pending = new Map<string, Row | undefined>();
  private flushing: Promise<void> | undefined;
  private localSubs = new Set<(doc: AnyDoc) => void>();
  private remoteSubs = new Set<(docs: AnyDoc[]) => void>();
  private last = 0;

  constructor(db: Db) {
    this.db = db;
  }

  async open(name: string, me: Uid) {
    await this.settle();
    await this.db.open(name);
    this.me = me;
    this.docs.clear();
    this.byKind.clear();
    this.dirty.clear();
    this.lists.clear();
    for (const r of await this.db.load()) {
      try {
        this.index(JSON.parse(r.j) as AnyDoc);
        if (r.dirty) this.dirty.add(r.id);
      } catch {
        // A damaged row is skipped, never fatal. Sync will bring it back.
      }
    }
    this.announceAll();
  }

  /* ----------------------------------------------------------- reading */

  get<K extends Kind>(id: string): Doc<K> | undefined {
    const d = this.docs.get(id);
    return d && !d.gone ? (d as unknown as Doc<K>) : undefined;
  }

  /** All living documents of a kind, oldest first. Same array until it changes. */
  list<K extends Kind>(kind: K): Doc<K>[] {
    let l = this.lists.get(kind);
    if (!l) {
      l = [...(this.byKind.get(kind)?.values() ?? [])].filter((d) => !d.gone).sort((a, b) => a.at - b.at || (a.id < b.id ? -1 : 1));
      this.lists.set(kind, l);
    }
    return l as unknown as Doc<K>[];
  }

  subscribe(kind: Kind | '*', fn: () => void) {
    let set = this.subs.get(kind);
    if (!set) this.subs.set(kind, (set = new Set()));
    set.add(fn);
    return () => {
      set.delete(fn);
    };
  }

  /** Hears every change made on this phone. */
  onLocal(fn: (doc: AnyDoc) => void) {
    this.localSubs.add(fn);
    return () => {
      this.localSubs.delete(fn);
    };
  }

  /** Hears documents that arrived from the other phone. */
  onRemote(fn: (docs: AnyDoc[]) => void) {
    this.remoteSubs.add(fn);
    return () => {
      this.remoteSubs.delete(fn);
    };
  }

  /* ----------------------------------------------------------- writing */

  private tick(prev = 0) {
    this.last = Math.max(Date.now(), prev + 1, this.last + 1);
    return this.last;
  }

  put<K extends Kind>(kind: K, d: DocMap[K], o: PutOptions = {}): Doc<K> {
    const id = o.id ?? newId();
    const old = this.docs.get(id);
    const up = this.tick(old?.up);
    const doc: Doc<K> = { id, k: kind, by: o.by ?? this.me, at: o.at ?? (old && !old.gone ? old.at : Date.now()), up, d };
    if (o.me) doc.me = 1;
    this.write(doc as unknown as AnyDoc);
    return doc;
  }

  edit<K extends Kind>(id: string, patch: Partial<DocMap[K]>): Doc<K> | undefined {
    const old = this.docs.get(id) as unknown as Doc<K> | undefined;
    if (!old || old.gone) return undefined;
    const doc: Doc<K> = { ...old, up: this.tick(old.up), d: { ...old.d, ...patch } };
    this.write(doc as unknown as AnyDoc);
    return doc;
  }

  drop(id: string) {
    const old = this.docs.get(id);
    if (!old || old.gone) return;
    this.write({ ...old, up: this.tick(old.up), gone: 1, d: {} } as unknown as AnyDoc);
  }

  private write(doc: AnyDoc) {
    this.index(doc);
    this.dirty.add(doc.id);
    this.persist(doc);
    this.announce(doc.k);
    this.localSubs.forEach((f) => f(doc));
  }

  /** Take in documents from the cloud. Older versions never win. */
  applyRemote(docs: AnyDoc[]): AnyDoc[] {
    const fresh: AnyDoc[] = [];
    const kinds = new Set<Kind>();
    for (const doc of docs) {
      const mine = this.docs.get(doc.id);
      if (mine && !beats(doc, mine)) continue;
      this.index(doc);
      this.dirty.delete(doc.id);
      this.persist(doc);
      kinds.add(doc.k);
      fresh.push(doc);
    }
    kinds.forEach((k) => this.announce(k));
    if (fresh.length) this.remoteSubs.forEach((f) => f(fresh));
    return fresh;
  }

  /* ------------------------------------------------------- sync helpers */

  /** These lie on the server. Where mine is newer, mine is queued to be sent again. True if there is one. */
  outdated(docs: AnyDoc[], which: (d: AnyDoc) => boolean): boolean {
    let some = false;
    for (const doc of docs) {
      const mine = this.docs.get(doc.id);
      if (!mine || !beats(mine, doc) || !which(mine)) continue;
      this.dirty.add(mine.id);
      this.persist(mine);
      some = true;
    }
    return some;
  }

  private unsent = new Map<Kind, ReadonlySet<string>>();
  private stale = new Set<Kind>();
  /** Which of this kind have not reached the server yet. The same set until that changes, so a screen can hold on to it. */
  waiting(kind: Kind): ReadonlySet<string> {
    const old = this.unsent.get(kind);
    if (old && !this.stale.has(kind)) return old;
    this.stale.delete(kind);
    const now = new Set<string>();
    for (const id of this.dirty) if (this.docs.get(id)?.k === kind) now.add(id);
    if (old && old.size === now.size && [...now].every((id) => old.has(id))) return old;
    this.unsent.set(kind, now);
    return now;
  }

  dirtyDocs(which: (d: AnyDoc) => boolean): AnyDoc[] {
    const out: AnyDoc[] = [];
    for (const id of this.dirty) {
      const d = this.docs.get(id);
      if (d && which(d)) out.push(d);
    }
    return out;
  }

  markClean(id: string, up: number) {
    const d = this.docs.get(id);
    if (!d || d.up !== up) return; // changed again while it was being sent
    this.dirty.delete(id);
    this.persist(d);
    this.tell(d.k);
  }

  /** Queue documents to be sent again, for example right after pairing. */
  markDirty(which: (d: AnyDoc) => boolean) {
    const kinds = new Set<Kind>();
    for (const d of this.docs.values()) {
      if (which(d)) {
        this.dirty.add(d.id);
        this.persist(d);
        kinds.add(d.k);
      }
    }
    kinds.forEach((k) => this.tell(k));
  }

  /** Take over documents exactly as they are, and queue them to be sent. For an account that moves. */
  adopt(docs: AnyDoc[]) {
    for (const d of docs) {
      this.index(d);
      this.dirty.add(d.id);
      this.persist(d);
    }
    this.announceAll();
  }

  /** When the newest of these was written, counting what has been deleted since. 0 if there is none. */
  latest(which: (d: AnyDoc) => boolean): number {
    let up = 0;
    for (const d of this.docs.values()) if (d.up > up && which(d)) up = d.up;
    return up;
  }

  /**
   * Out of here for good. No marker stays behind and nobody is told, unlike `drop`. For what was
   * shared with somebody who is not here any more.
   */
  purge(which: (d: AnyDoc) => boolean): AnyDoc[] {
    const out = [...this.docs.values()].filter(which);
    for (const d of out) {
      this.docs.delete(d.id);
      this.byKind.get(d.k)?.delete(d.id);
      this.dirty.delete(d.id);
      this.pending.set(d.id, undefined);
    }
    if (out.length) this.flushing ??= Promise.resolve().then(() => this.flush());
    new Set(out.map((d) => d.k)).forEach((k) => this.announce(k));
    return out;
  }

  /** Throws away what another account left on this phone. */
  forget(name: string) {
    return this.db.forget(name).catch(() => {});
  }

  everything(): AnyDoc[] {
    return [...this.docs.values()].filter((d) => !d.gone);
  }

  async wipe() {
    this.pending.clear();
    await this.settle();
    await this.db.wipe();
    this.docs.clear();
    this.byKind.clear();
    this.dirty.clear();
    this.announceAll();
  }

  /** Resolves once everything is safely on disk. */
  async settle(): Promise<void> {
    while (this.flushing || this.pending.size) {
      await (this.flushing ?? this.flush());
    }
  }

  /* ---------------------------------------------------------- internals */

  private index(doc: AnyDoc) {
    this.docs.set(doc.id, doc);
    let m = this.byKind.get(doc.k);
    if (!m) this.byKind.set(doc.k, (m = new Map()));
    m.set(doc.id, doc);
    this.lists.delete(doc.k);
  }

  private persist(doc: AnyDoc) {
    this.pending.set(doc.id, { id: doc.id, j: JSON.stringify(doc), dirty: this.dirty.has(doc.id) ? 1 : 0 });
    this.flushing ??= Promise.resolve().then(() => this.flush());
  }

  private async flush() {
    const rows: Row[] = [];
    const out: string[] = [];
    this.pending.forEach((r, id) => (r ? rows.push(r) : out.push(id)));
    this.pending.clear();
    try {
      if (rows.length) await this.db.save(rows);
      if (out.length) await this.db.remove(out);
    } finally {
      this.flushing = this.pending.size ? Promise.resolve().then(() => this.flush()) : undefined;
    }
  }

  private announce(kind: Kind) {
    this.lists.delete(kind);
    this.tell(kind);
  }
  /** The documents are the same, but something about them is not, such as whether they have been sent. */
  private tell(kind: Kind) {
    this.stale.add(kind);
    this.subs.get(kind)?.forEach((f) => f());
    this.subs.get('*')?.forEach((f) => f());
  }

  private announceAll() {
    this.lists.clear();
    this.unsent.forEach((_, k) => this.stale.add(k));
    this.subs.forEach((set) => set.forEach((f) => f()));
  }
}
