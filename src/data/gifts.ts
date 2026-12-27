/**
 * Surprises that open by themselves.
 *
 * A secret (`me: 1`) lives only in my own drawer. When it gets an opening time,
 * a sealed copy waits on the server, and the rules refuse to hand it to the
 * other person before that moment, by the server's clock. So it opens on time
 * even if my phone is switched off that day, and cannot be opened early even by
 * an app that cheats. Their phone only knows that there is something, and when:
 * the `gift` document. If it is not `wrapped`, the app does not mention it.
 */
import { Bytes, deleteDoc, doc, type Firestore, runTransaction, serverTimestamp, setDoc, Timestamp } from 'firebase/firestore';

import type { KeyValue } from './channel';
import { type Aes, sealJson, unsealJson } from './crypto';
import type { Store } from './store';
import type { AnyDoc, Doc, Uid } from './types';

interface Route {
  fs: Firestore;
  couple: string;
  me: Uid;
  keys: () => readonly Uint8Array[];
  aes: Aes;
}
const LONGEST = 2_000_000_000; // timers cannot wait longer than about 24 days
/** The two clocks are close, not identical. Asking a breath later saves a refused try. */
const BREATH = 700;

/** A message for later belongs where it arrives in the conversation. Everything else keeps the day it was made. */
const stands = (d: AnyDoc, opens: number) => (d.k === 'msg' ? opens : d.at);

export class Gifts {
  private store: Store;
  private kv: KeyValue;
  private route?: Route;
  private offs: (() => void)[] = [];
  private timer?: ReturnType<typeof setTimeout>;
  private subs = new Set<(d: AnyDoc) => void>();
  private busy = false;
  private again = false;
  /** How often in a row something would not open or send. Each time we wait longer. */
  private tries = 0;

  constructor(store: Store, kv: KeyValue) {
    this.store = store;
    this.kv = kv;
  }

  /** Hears when something from the other person has just opened. */
  onOpened(f: (d: AnyDoc) => void) {
    this.subs.add(f);
    return () => {
      this.subs.delete(f);
    };
  }

  connect(route: Route) {
    this.disconnect();
    this.route = route;
    this.offs.push(
      this.store.subscribe('gift', () => void this.look()),
      // A secret that is changed after it was wrapped is wrapped again.
      this.store.onLocal((d) => d.me && this.store.get(`gift:${d.id}`) && void this.look()),
    );
    void this.look();
  }

  disconnect() {
    clearTimeout(this.timer);
    this.offs.splice(0).forEach((f) => f());
    this.route = undefined;
  }

  /** Let one of my secrets open by itself. */
  wrap(id: string, opens: number, wrapped: boolean, letter = false) {
    const d = this.store.get(id);
    if (!d?.me) throw new Error('Only a secret can be wrapped');
    this.store.put('gift', { of: id, opens, ...(wrapped ? { wrapped: 1 as const } : {}), ...(letter ? { letter: 1 as const } : {}) }, { id: `gift:${id}` });
    if (!this.route) void this.look();
  }

  /** Changed my mind: it stays in the drawer. */
  async unwrap(id: string) {
    this.store.drop(`gift:${id}`);
    await this.forget(id);
  }

  private at(id: string) {
    return this.route && doc(this.route.fs, `couples/${this.route.couple}/surprises/${id}`);
  }
  private async forget(id: string) {
    this.kv.remove(`wrapped:${id}`);
    const ref = this.at(id);
    if (ref) await deleteDoc(ref).catch(() => {});
  }

  /** Sends what still has to be sent, opens what is due, and sets the alarm for the next one. */
  async look(): Promise<void> {
    if (this.busy) {
      this.again = true;
      return;
    }
    this.busy = true;
    clearTimeout(this.timer);
    let next = Infinity;
    let stuck = false;
    try {
      for (const g of this.store.list('gift')) {
        const mine = g.by === this.store.me;
        const wait = g.d.opens + (mine ? 0 : BREATH) - Date.now();
        if (wait <= 0) {
          const ok = mine ? await this.reveal(g) : await this.open(g);
          stuck ||= !ok;
        } else {
          next = Math.min(next, wait);
          if (mine && !(await this.send(g))) stuck = true;
        }
      }
    } finally {
      this.busy = false;
    }
    if (this.again) {
      this.again = false;
      return this.look();
    }
    this.tries = stuck ? this.tries + 1 : 0;
    if (stuck) next = Math.min(next, Math.min(300_000, 1500 * 2 ** this.tries));
    if (next < Infinity) this.timer = setTimeout(() => void this.look(), Math.min(LONGEST, Math.max(50, next)));
  }

  /** Leave the sealed copy with the server. */
  private async send(g: Doc<'gift'>): Promise<boolean> {
    const r = this.route;
    const d = this.store.get(g.d.of);
    const key = r?.keys()[0];
    if (!r || !key || !d) return true;
    const stamp = `${d.up}:${g.d.opens}`;
    if (this.kv.get(`wrapped:${d.id}`) === stamp) return true;
    try {
      const { me: _, ...open } = d;
      const x = await sealJson(r.aes, key, open, `surprise:${d.id}`);
      await setDoc(this.at(d.id)!, { by: r.me, s: serverTimestamp(), opens: Timestamp.fromMillis(g.d.opens), x: Bytes.fromUint8Array(x) });
      this.kv.set(`wrapped:${d.id}`, stamp);
      return true;
    } catch {
      return false;
    }
  }

  /** It was mine, and it is time: from now on it belongs to both of us. */
  private async reveal(g: Doc<'gift'>): Promise<boolean> {
    const d = this.store.get(g.d.of) as AnyDoc | undefined;
    if (d?.me) {
      this.store.put(d.k, d.d as never, { id: d.id, at: stands(d, g.d.opens) });
      await this.forget(d.id);
    }
    return true;
  }

  /** It is for me, and it is time. */
  private async open(g: Doc<'gift'>): Promise<boolean> {
    const r = this.route;
    let d = this.store.get(g.d.of) as AnyDoc | undefined;
    if (!d) {
      if (!r) return true;
      try {
        // Asked with a one-off request on purpose. An ordinary read goes over the
        // standing connection, and there the rules take the time when that
        // connection was opened: a phone that has been online since before the
        // opening time would be refused for as long as it stays connected.
        const ref = this.at(g.d.of)!;
        const snap = await runTransaction(r.fs, (tx) => tx.get(ref), { maxAttempts: 1 });
        // Not there: their phone was quicker, and it comes the normal way.
        if (!snap.exists()) return false;
        d = await unsealJson<AnyDoc>(r.aes, r.keys(), (snap.data().x as Bytes).toUint8Array(), `surprise:${g.d.of}`);
        d = { ...d, at: stands(d, g.d.opens) };
        this.store.applyRemote([d]);
        // Also keep it in our shared space, in case their phone stays off for long.
        this.store.markDirty((x) => x.id === g.d.of);
      } catch {
        return false; // a clock that runs fast, or no signal: ask again shortly
      }
    }
    this.store.drop(g.id);
    this.subs.forEach((f) => f(d));
    return true;
  }
}
