/**
 * Right-now things: online, typing, holding hands, battery, location.
 * One small sealed document per person, overwritten, with no history kept.
 */
import { Bytes, doc, type Firestore, onSnapshot, serverTimestamp, setDoc } from 'firebase/firestore';

import { type Aes, sealJson, unsealJson } from './crypto';

export interface Spot {
  lat: number;
  lng: number;
  acc?: number;
  speed?: number;
  at: number;
}

export interface LiveState {
  /** App open and in front. */
  on: boolean;
  /** Last sign of life. */
  seen: number;
  typing?: number;
  /** Finger down on the home scene since. */
  hold?: number;
  /** Finger position 0..1 while in the touch game. */
  tip?: [number, number];
  /** Rockets sent up over the harbour: how many so far, and the last few of them. Across and down in thousandths, and which shape. */
  fire?: [n: number, last: [x: number, y: number, shape: number][]];
  /** The game they are sitting at, and how far they are in it right now. */
  at?: string;
  n?: number;
  bat?: { level: number; charging: boolean };
  spot?: Spot;
  /** Sharing until (ms). -1 = until switched off. Absent = not sharing. */
  sharing?: number;
  /** Where to knock when their app is closed. See features/out/push.ts. */
  push?: { to: string; os: 'ios' | 'android' };
  tz?: number;
  /** Which version of the app they have. Phones before 1.1.1 do not say. */
  v?: string;
}

const BEAT = 45_000;
/** While something is happening right now, say it again this often, so one lost signal is never felt. */
const PULSE = 2500;
export const FRESH = 80_000;
/** Somebody who has not touched a letter for this long is not writing any more. */
export const QUIET = 6500;

export class Live {
  mine: LiveState = { on: false, seen: 0 };
  theirs: LiveState | undefined;
  private subs = new Set<() => void>();
  private route?: { fs: Firestore; couple: string; me: string; them: string; keys: () => readonly Uint8Array[]; aes: Aes };
  private stop?: () => void;
  private beat?: ReturnType<typeof setInterval>;
  private timer?: ReturnType<typeof setTimeout>;
  private pulse?: ReturnType<typeof setInterval>;
  private lastSent = 0;
  /**
   * When I last heard from them, and when I last heard their pencil, both by my own clock. What they send is
   * the time on their phone. If the two phones do not agree, nothing worked out between them is true: somebody
   * with a clock five seconds behind was writing, not writing and writing again, every two seconds.
   */
  private heard = 0;
  private pencil = 0;
  private hushed?: ReturnType<typeof setTimeout>;
  /** They are opened one after the other, but they do not have to get ready in that order. */
  private came = 0;
  private taken = 0;
  private failed = 0;
  /** Why the last update did not go through, for the diagnostics screen. */
  lastError?: string;

  subscribe = (f: () => void) => {
    this.subs.add(f);
    return () => {
      this.subs.delete(f);
    };
  };
  private tell() {
    this.subs.forEach((f) => f());
  }

  /** The preview couple has nobody on the other end, so it writes here directly. */
  pretend(state: LiveState | undefined) {
    this.hear(state, true);
  }

  /** `now`: it has just happened. The first thing one hears after connecting may be days old. */
  hear(state: LiveState | undefined, now: boolean) {
    if (now) this.heard = Date.now();
    if (!state?.typing) this.pencil = 0;
    else if (now && state.typing !== this.theirs?.typing) {
      this.pencil = Date.now();
      clearTimeout(this.hushed);
      // Nobody tells me that they stopped. I have to notice.
      this.hushed = setTimeout(() => this.tell(), QUIET + 20);
    }
    this.theirs = state;
    this.tell();
  }
  /** Their message is here. Whatever they were writing, this was it. */
  arrived() {
    if (!this.writing) return;
    this.pencil = 0;
    this.tell();
  }

  connect(route: NonNullable<Live['route']>, remembered?: LiveState) {
    this.disconnect();
    this.route = route;
    this.theirs = remembered ? { ...remembered, on: false, typing: undefined, hold: undefined, tip: undefined, at: undefined, n: undefined, fire: undefined } : undefined;
    let first = true;
    this.stop = onSnapshot(
      doc(route.fs, 'couples', route.couple, 'live', route.them),
      (snap) => {
        const x = (snap.data() as { x?: Bytes } | undefined)?.x;
        const now = !first;
        first = false;
        if (!x) return;
        const turn = ++this.came;
        unsealJson<LiveState>(route.aes, route.keys(), x.toUint8Array(), `live:${route.them}`)
          .then((v) => {
            if (turn < this.taken || this.route !== route) return;
            this.taken = turn;
            this.hear(v, now);
          })
          .catch(() => {});
      },
      () => {},
    );
    this.beat = setInterval(() => {
      if (this.mine.on) this.set({}, true);
      this.tell(); // lets "online" fade out when they go quiet
    }, BEAT);
    this.tell();
  }

  disconnect() {
    this.stop?.();
    clearInterval(this.beat);
    clearTimeout(this.timer);
    clearInterval(this.pulse);
    this.pulse = undefined;
    this.route = undefined;
    clearTimeout(this.hushed);
    this.heard = this.pencil = 0;
    this.theirs = undefined;
    this.tell();
  }

  /** The last word before signing out: not here any more, and nowhere on the map. Without a signal it can not wait for ever. */
  async goodbye() {
    this.mine = { on: false, seen: Date.now(), tz: this.mine.tz, v: this.mine.v };
    await Promise.race([this.flush(), new Promise((ok) => setTimeout(ok, 1500))]);
  }

  /** For the next person, or for nobody: where I am and what I am doing was only for the one before. */
  forget() {
    const { on, tz, push, v } = this.mine;
    this.mine = { on, tz, push, v, seen: 0 };
  }

  /** `now` skips the short wait, for things a person is watching happen. */
  set(patch: Partial<LiveState>, now = false) {
    this.mine = { ...this.mine, ...patch, seen: Date.now() };
    this.tell();
    if (!this.route) return;
    clearTimeout(this.timer);
    const wait = now ? 0 : Math.max(0, 1100 - (Date.now() - this.lastSent));
    // Without a clock when it is urgent: Android stops all clocks the moment the app is put
    // away, and "gone" is exactly what has to be said then.
    if (wait) this.timer = setTimeout(() => void this.send(), wait);
    else void this.send();
    this.pulse ??= setInterval(() => {
      if (this.mine.hold || this.mine.tip || Date.now() - (this.mine.typing ?? 0) < 6000) return void this.send();
      clearInterval(this.pulse);
      this.pulse = undefined;
    }, PULSE);
  }

  /** For the background: sends what is waiting, and resolves when it has arrived. */
  async flush() {
    clearTimeout(this.timer);
    await this.send();
  }

  private async send() {
    const r = this.route;
    const key = r?.keys()[0];
    if (!r || !key) return;
    this.lastSent = Date.now();
    try {
      const x = await sealJson(r.aes, key, this.mine, `live:${r.me}`);
      await setDoc(doc(r.fs, 'couples', r.couple, 'live', r.me), { s: serverTimestamp(), x: Bytes.fromUint8Array(x) });
      this.failed = 0;
      this.lastError = undefined;
    } catch (e) {
      // Someone may be holding their finger down right now, so do not wait for
      // the next heartbeat.
      this.lastError = String((e as Error)?.message ?? e);
      if (this.route === r && this.failed < 5) this.timer = setTimeout(() => void this.send(), 250 * 2 ** this.failed++);
    }
  }

  get online() {
    // As long as nothing new has come I can only go by what their clock said.
    return !!this.theirs?.on && Date.now() - (this.heard || this.theirs.seen) < FRESH;
  }
  /** Is their pencil moving right now? */
  get writing() {
    return Date.now() - this.pencil < QUIET;
  }
}
