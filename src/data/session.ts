/**
 * Who is here. Signing up, signing in on a new phone, the pairing code, and
 * what happens when two people become a couple (or stop being one).
 *
 * Works in three situations with the same code:
 *  - no server configured: everything stays on this phone
 *  - signed up, still solo: things sync to my own account
 *  - paired: shared things move to a space only the two of us can open
 */
import type { FirebaseApp } from 'firebase/app';
import {
  type Auth, createUserWithEmailAndPassword, deleteUser, onAuthStateChanged, sendPasswordResetEmail, signInWithEmailAndPassword, signOut as authSignOut, updatePassword, type User,
} from 'firebase/auth';
import {
  Bytes, collection, deleteDoc, disableNetwork, doc, type DocumentData, type DocumentReference, enableNetwork, type Firestore, getDoc, getDocsFromServer, limit, onSnapshot, query, runTransaction, serverTimestamp, setDoc, updateDoc, writeBatch,
} from 'firebase/firestore';


import type { Blobs } from './blobs';
import { Channel, type ChannelState, type KeyValue } from './channel';
import {
  type Aes, cleanCode, coupleKey, fromHex, keyPairFrom, newCode, newKeyPair, passwordKeys, privFromRecovery, recoveryCode, seal, sealJson, selfKey, toHex, unseal, unsealJson,
} from './crypto';
import type { Gifts } from './gifts';
import type { Live } from './live';
import type { Look, Pic } from './look';
import { newestOf } from './receipts';
import type { Store } from './store';
import type { AnyDoc, Day, Uid } from './types';

export interface Secrets {
  get(key: string): Promise<string | null>;
  set(key: string, value: string): Promise<void>;
  remove(key: string): Promise<void>;
}

export interface Cloud {
  app: FirebaseApp;
  auth: Auth;
  fs: Firestore;
}

/** What this phone keeps in its secure storage. */
interface Account {
  uid: Uid;
  email: string;
  local?: 1;
  priv: string;
  couple?: { id: string; them: Uid; pub: string; at: number };
  /** Couple keys, newest first. Old ones are kept so old things still open. */
  keys: string[];
}

export type Status = 'boot' | 'out' | 'in';

export interface SessionState {
  status: Status;
  uid?: Uid;
  email?: string;
  /** Account exists only on this phone. */
  local: boolean;
  demo: boolean;
  couple?: { id: string; them: Uid; at: number };
  code?: string;
  /** The login expired. Everything still works, but nothing syncs. */
  needsLogin?: boolean;
  /** The other person has a new key and is waiting to be handed the old ones. */
  handoffAsked?: boolean;
  /** "Not now" was the answer. It can still become a yes. */
  handoffLater?: boolean;
  /** I have a new key and am waiting for theirs. */
  handoffWaiting?: boolean;
  /** The name of whoever has just ended it, until I have been told. */
  leftBy?: string;
  sync?: ChannelState;
}

export interface SignUp {
  name: string;
  email: string;
  password: string;
  look: Look;
  face?: Pic;
  birthday?: Day;
  /** No email and no password: it lives on this phone only, until keep(). */
  here?: boolean;
}

export interface CodePreview {
  code: string;
  uid: Uid;
  name: string;
  look: Look;
}

export type Problem =
  | 'no-cloud' | 'email-used' | 'bad-email' | 'weak-password' | 'wrong-login' | 'offline' | 'too-many' | 'bad-code' | 'own-code' | 'already-paired' | 'recent-login' | 'unknown';

export class Trouble extends Error {
  constructor(readonly what: Problem, detail?: string) {
    super(detail ?? what);
    this.name = 'Trouble';
  }
}

const problems: Record<string, Problem> = {
  'auth/email-already-in-use': 'email-used',
  'auth/invalid-email': 'bad-email',
  'auth/weak-password': 'weak-password',
  'auth/wrong-password': 'wrong-login',
  'auth/user-not-found': 'wrong-login',
  'auth/invalid-credential': 'wrong-login',
  'auth/network-request-failed': 'offline',
  'auth/too-many-requests': 'too-many',
  'auth/requires-recent-login': 'recent-login',
  unavailable: 'offline',
};
export const trouble = (e: unknown): Trouble =>
  e instanceof Trouble ? e : new Trouble(problems[(e as { code?: string })?.code ?? ''] ?? 'unknown', String((e as Error)?.message ?? e));

/** Reads that fail only because the signal dropped are tried again. */
export async function steady<T>(read: () => Promise<T>, tries = 4): Promise<T> {
  for (let i = 0; ; i++) {
    try {
      return await read();
    } catch (e) {
      const code = (e as { code?: string }).code;
      if (i + 1 >= tries || (code !== 'unavailable' && code !== 'deadline-exceeded')) throw e;
      await new Promise((ok) => setTimeout(ok, 350 * 2 ** i));
    }
  }
}

/** Asks the server itself. `getDoc` borrows what a listener believes if there is one, and a listener can be wrong for a while. */
const straight = (fs: Firestore, ref: DocumentReference) => runTransaction(fs, (tx) => tx.get(ref), { maxAttempts: 1 });

const ACCOUNT = 'account';
/** What belongs to the phone and not to the person. Everything else is forgotten when they go. The widgets are taken down by features/forget.ts, which has to know what hangs. */
const OF_THE_PHONE = /^(prefs$|ran$|wall:|widget:)/;
/**
 * What belongs to one person and not to the two of them. When they part, the phone forgets all the rest.
 * `firebase:` is the login itself (cloud.ts keeps it in the same place). `sharing-until` stays because it
 * says for whom, and map/spots.ts still has to switch it off.
 */
const OF_THE_PERSON = /^(firebase:|code$|door$|counter$|knows|may-ring$|reminders-asked$|sharing-until$|blob-queue$|sent:|cursor:users\/|clear$|sweep$|left-by$)/;
/** Only on my side, and still about the other one: what I call them, what was to reach them later, and that there is somebody. */
const ABOUT_THEM = new Set<AnyDoc['k']>(['nick', 'msg', 'letter', 'pair']);
const pause = (ms: number) => new Promise((ok) => setTimeout(ok, ms));
const isWrong = (e: unknown) => trouble(e).what === 'wrong-login';

export interface SessionDeps {
  store: Store;
  blobs: Blobs;
  live: Live;
  gifts?: Gifts;
  aes: Aes;
  kv: KeyValue;
  secrets: Secrets;
  cloud?: Cloud;
}

export class Session {
  state: SessionState;
  private d: SessionDeps;
  private account?: Account;
  private subs = new Set<() => void>();
  private meCh?: Channel;
  private usCh?: Channel;
  private stops: (() => void)[] = [];
  private coupleStops: (() => void)[] = [];
  private pairedSubs = new Set<() => void>();
  private partedSubs = new Set<() => void>();

  constructor(deps: SessionDeps) {
    this.d = deps;
    this.state = { status: 'boot', local: !deps.cloud, demo: false };
  }

  subscribe = (f: () => void) => {
    this.subs.add(f);
    return () => {
      this.subs.delete(f);
    };
  };
  /** Fires the moment two people become a couple. */
  onPaired(f: () => void) {
    this.pairedSubs.add(f);
    return () => {
      this.pairedSubs.delete(f);
    };
  }
  onParted(f: () => void) {
    this.partedSubs.add(f);
    return () => {
      this.partedSubs.delete(f);
    };
  }
  private set(patch: Partial<SessionState>) {
    this.state = { ...this.state, ...patch };
    this.subs.forEach((f) => f());
  }

  /** Waits for something to come true, but not for ever. */
  private until(is: () => boolean, ms: number) {
    return new Promise<void>((ok) => {
      if (is()) return ok();
      const done = () => {
        clearTimeout(late);
        off();
        ok();
      };
      const late = setTimeout(done, ms);
      const off = this.subscribe(() => is() && done());
    });
  }

  get hasCloud() {
    return !!this.d.cloud;
  }
  get keys(): Uint8Array[] {
    return (this.account?.keys ?? []).map(fromHex);
  }
  private get priv() {
    return fromHex(this.account?.priv ?? '');
  }

  private async save(patch: Partial<Account>) {
    if (!this.account) return;
    this.account = { ...this.account, ...patch };
    await this.d.secrets.set(ACCOUNT, JSON.stringify(this.account));
  }

  /* -------------------------------------------------------------- start */

  private waking?: Promise<void>;
  /** Safe to call from several places: it happens once. */
  boot() {
    return (this.waking ??= this.wake());
  }

  private async wake() {
    try {
      const raw = await this.d.secrets.get(ACCOUNT);
      this.account = raw ? (JSON.parse(raw) as Account) : undefined;
    } catch {
      this.account = undefined;
    }
    if (!this.account) return this.set({ status: 'out' });
    await this.enter();
    await this.goOnline();
  }

  private async goOnline() {
    if (!this.d.cloud || !this.account || this.account.local) return;
    const user = await this.currentUser();
    if (user?.uid === this.account?.uid) this.connect();
    else this.set({ needsLogin: true });
    // Codes from before 1.0.2 were only known to the phone that had made them.
    const code = this.d.kv.get('code');
    if (code && !this.account?.couple) this.noteCode(code);
  }

  private currentUser(): Promise<User | null> {
    const { auth } = this.d.cloud!;
    if (auth.currentUser) return Promise.resolve(auth.currentUser);
    return new Promise((ok) => {
      const stop = onAuthStateChanged(auth, (u) => {
        stop();
        ok(u);
      });
    });
  }

  /** Open my things from this phone. Never waits for the network. */
  private async enter() {
    const a = this.account!;
    await this.d.store.open(a.uid, a.uid);
    this.heal();
    this.set({
      status: 'in',
      uid: a.uid,
      email: a.email,
      local: !!a.local,
      demo: false,
      couple: a.couple ? { id: a.couple.id, them: a.couple.them, at: a.couple.at } : undefined,
      code: this.d.kv.get('code') ?? undefined,
      // A question that was not answered before the app was closed is still a question.
      handoffAsked: this.d.kv.get('handoff') === 'asked',
      handoffLater: this.d.kv.get('handoff') === 'later',
      handoffWaiting: this.d.kv.get('handoff') === 'waiting',
      leftBy: this.d.kv.get('left-by') ?? undefined,
    });
  }

  /* ------------------------------------------------------------ sign up */

  async signUp(input: SignUp, onProgress?: (p: number) => void) {
    const { cloud, aes, store } = this.d;
    const email = input.email.trim();
    const pair = newKeyPair(aes);
    const here = !cloud || !!input.here;
    const uid = here ? `local-${toHex(aes.random(8))}` : await this.create(email, input.password, pair, onProgress);
    this.account = { uid, email: here ? '' : email, local: here ? 1 : undefined, priv: toHex(pair.priv), keys: [] };
    await this.save({});
    await this.enter();
    store.put('person', { name: input.name.trim(), look: input.look, face: input.face, birthday: input.birthday }, { id: `person:${uid}` });
    if (!here) {
      this.connect();
      await this.freshCode().catch(() => {}); // made again on the pairing screen if offline
    }
  }

  /**
   * What lived only on this phone gets an email and a password, so it is safe
   * when the phone is lost, and so somebody can join. Nothing is left behind.
   */
  async keep(emailIn: string, password: string, onProgress?: (p: number) => void) {
    const { store, blobs } = this.d;
    const old = this.account;
    if (!old?.local) return;
    const email = emailIn.trim();
    const uid = await this.create(email, password, keyPairFrom(fromHex(old.priv)), onProgress);
    // My old name is written into everything I made: as its author, and inside
    // the ids of my answers and hearts. It is a long random word, so it can
    // simply be replaced wherever it stands.
    const mine = JSON.parse(JSON.stringify(store.everything()).replaceAll(old.uid, uid)) as AnyDoc[];
    await store.open(uid, uid);
    store.adopt(mine);
    await store.settle();
    this.account = { uid, email, priv: old.priv, keys: [] };
    await this.save({});
    await store.forget(old.uid);
    await this.enter();
    this.connect();
    blobs.resend(photosIn(store.everything()));
    await this.freshCode().catch(() => {});
  }

  /** Makes the login and its vault, or finishes one that was cut off half way last time. */
  private async create(email: string, password: string, pair: { priv: Uint8Array; pub: Uint8Array }, onProgress?: (p: number) => void): Promise<Uid> {
    const { cloud } = this.d;
    if (!cloud) throw new Trouble('no-cloud');
    if (password.length < 8) throw new Trouble('weak-password');
    try {
      const keys = await passwordKeys(email, password, onProgress, this.d.aes.scrypt);
      let user: User;
      try {
        user = (await createUserWithEmailAndPassword(cloud.auth, email, keys.login)).user;
      } catch (e) {
        if (trouble(e).what !== 'email-used') throw e;
        const again = await signInWithEmailAndPassword(cloud.auth, email, keys.login).catch(() => undefined);
        if (!again) throw e;
        const there = await steady(() => getDoc(doc(cloud.fs, 'users', again.user.uid)));
        if (there.exists() && toHex((there.data().pub as Bytes).toUint8Array()) !== toHex(pair.pub)) {
          await authSignOut(cloud.auth).catch(() => {});
          throw e; // a finished account: that person should come in by the other door
        }
        user = again.user;
      }
      await this.writeVault(user.uid, pair.priv, pair.pub, keys.vault);
      return user.uid;
    } catch (e) {
      throw trouble(e);
    }
  }

  private async writeVault(uid: Uid, priv: Uint8Array, pub: Uint8Array, vaultKey: Uint8Array) {
    const box = await seal(this.d.aes, vaultKey, priv, `vault:${uid}`);
    await setDoc(doc(this.d.cloud!.fs, 'users', uid), { pub: Bytes.fromUint8Array(pub), vault: Bytes.fromUint8Array(box), at: serverTimestamp() });
  }

  /* ------------------------------------------------------------ sign in */

  /**
   * `onLostKey` is asked only when the password was reset by email and this
   * phone has never held the key: give back a recovery code, or nothing to
   * carry on with a new key.
   */
  async signIn(emailIn: string, password: string, onProgress?: (p: number) => void, onLostKey?: () => Promise<string | undefined>) {
    const { cloud, aes } = this.d;
    if (!cloud) throw new Trouble('no-cloud');
    const email = emailIn.trim();
    try {
      const keys = await passwordKeys(email, password, onProgress, this.d.aes.scrypt);
      let user: User;
      let reset = false;
      try {
        user = (await signInWithEmailAndPassword(cloud.auth, email, keys.login)).user;
      } catch (e) {
        if (!isWrong(e)) throw e;
        // After an emailed reset the server briefly knows the typed password
        // itself. Accept it once, then swap it back for the derived one.
        user = (await signInWithEmailAndPassword(cloud.auth, email, password)).user;
        await updatePassword(user, keys.login);
        reset = true;
      }
      const snap = await steady(() => getDoc(doc(cloud.fs, 'users', user.uid)));
      let priv: Uint8Array | undefined;
      if (snap.exists() && !reset) {
        priv = await unseal(aes, [keys.vault], (snap.data().vault as Bytes).toUint8Array(), `vault:${user.uid}`).catch(() => undefined);
      }
      const old = this.account?.uid === user.uid ? this.account : undefined;
      if (!priv && old) priv = fromHex(old.priv); // same phone, new password: nothing is lost
      if (!priv && onLostKey) {
        const code = await onLostKey();
        priv = code ? privFromRecovery(code) : undefined;
      }
      const kept = !!priv;
      const pair = priv ? keyPairFrom(priv) : newKeyPair(aes);
      if (!kept || reset) await this.writeVault(user.uid, pair.priv, pair.pub, keys.vault);
      this.account = { uid: user.uid, email, priv: toHex(pair.priv), keys: old?.keys ?? [], couple: old?.couple };
      await this.save({});
      await this.enter();
      if (!kept) this.d.kv.set('handoff', 'waiting');
      this.set({ needsLogin: false, handoffWaiting: !kept });
      this.connect();
      // On a new phone, wait for my own things so the app does not look empty.
      await Promise.race([this.meCh?.whenReady(), new Promise((ok) => setTimeout(ok, 9000))]);
      // And for whoever sits next to me. Or somebody who has a person would see the page for those who have none.
      const couple = await straight(cloud.fs, doc(cloud.fs, 'members', user.uid)).then((m) => m.data()?.couple as string | undefined, () => undefined);
      if (couple) {
        void this.becomeCouple(couple).catch(() => {});
        await this.until(() => !!this.state.couple, 8000);
      } else {
        // The one I have given to somebody still counts.
        const code = this.lastCode();
        if (code) this.d.kv.set('code', code);
        this.set({ code });
      }
    } catch (e) {
      throw trouble(e);
    }
  }

  /** Something to write down and keep. Opens everything, like a spare house key. */
  recoveryCode = () => recoveryCode(this.priv);

  async forgot(email: string) {
    if (!this.d.cloud) throw new Trouble('no-cloud');
    await sendPasswordResetEmail(this.d.cloud.auth, email.trim()).catch((e) => {
      throw trouble(e);
    });
  }

  async signOut() {
    await this.d.live.goodbye();
    this.disconnect();
    if (this.d.cloud && !this.account?.local) await authSignOut(this.d.cloud.auth).catch(() => {});
    await this.d.store.wipe();
    await this.d.secrets.remove(ACCOUNT);
    await this.d.blobs.wipe().catch(() => {});
    for (const k of this.d.kv.keys?.() ?? []) if (!OF_THE_PHONE.test(k)) this.d.kv.remove(k);
    this.d.live.forget();
    this.account = undefined;
    this.state = { status: 'out', local: !this.d.cloud, demo: false };
    this.set({});
  }

  /* ---------------------------------------------------------- streams */

  private connect() {
    const { cloud, store, aes, kv, blobs } = this.d;
    const a = this.account;
    if (!cloud || !a || a.local) return;
    this.disconnect();
    const mine = selfKey(this.priv, a.uid);
    const over = this.toClear()?.until ?? 0;
    this.meCh = new Channel({
      name: 'me', fs: cloud.fs, path: `users/${a.uid}/docs`, uid: a.uid, aes, store, kv,
      keys: () => [mine],
      owns: (d) => !!d.me || !this.account?.couple,
      // It is over, and the server still has to forget it (clearCorner). Until then it must not come back from there.
      skip: (d) => this.shared(d) && d.up <= over,
    });
    this.meCh.start();
    blobs.connect(cloud.fs, a.uid, this.routes(mine));
    if (a.couple) this.openCouple();
    const mineOnly = this.meCh;
    void mineOnly.whenReady().then(() => (this.meCh === mineOnly ? this.tidy() : undefined)).catch(() => {});

    this.watchMe();
  }

  /**
   * The one place that says which couple I am in. A listener hears it at once. But the moment two
   * people become one is too good to hang on a single message that can get lost: as long as the
   * seat next to me is empty, this also asks now and then, in a way that does not go through any
   * listener.
   */
  private watchMe() {
    const { cloud } = this.d;
    const uid = this.account?.uid;
    if (!cloud || !uid) return;
    const ref = doc(cloud.fs, 'members', uid);
    this.stops.push(
      onSnapshot(
        ref,
        { includeMetadataChanges: true },
        (snap) => {
          // Only believe the server. This phone hears its own writes first, and
          // acting on those would ask for a couple that is not saved yet.
          if (snap.metadata.hasPendingWrites || snap.metadata.fromCache) return;
          const id = snap.exists() ? (snap.data().couple as string) : undefined;
          // Nothing of an old couple is left on the server, so there is nothing left to finish.
          if (!id && !this.sweeping && !this.account?.couple) {
            this.endedAt = 0;
            this.d.kv.remove('sweep');
          }
          if (id && id !== this.account?.couple?.id) void this.taken(id).catch(() => {});
          // Parting throws a lot away, so one voice saying it is not enough.
          else if (!id && this.account?.couple && !this.ending) {
            straight(cloud.fs, ref).then((sure) => (sure.exists() || !this.account?.couple ? undefined : this.part())).catch(() => {});
          }
        },
        () => {},
      ),
    );
    let timer: ReturnType<typeof setTimeout> | undefined;
    let over = false;
    const ask = (times: number) => {
      if (over || this.account?.couple) return;
      timer = setTimeout(async () => {
        if (over || this.account?.couple) return;
        const id = await straight(cloud.fs, ref).then((snap) => snap.data()?.couple as string | undefined, () => undefined);
        if (id && !over) await this.taken(id).catch(() => {});
        ask(times + 1);
      }, times < 2 ? 4000 * (times + 1) : times < 40 ? 15_000 : 60_000);
    };
    ask(0);
    this.stops.push(() => {
      over = true;
      clearTimeout(timer);
    });
  }

  /** After a long sleep a connection can be dead without knowing it. Opens a new one; nothing is read twice. */
  async freshen() {
    const { cloud } = this.d;
    if (!cloud || !this.meCh) return;
    await disableNetwork(cloud.fs);
    await enableNetwork(cloud.fs);
  }

  /** For the background: resolves when everything that was waiting has been read, or when time is up. */
  async caughtUp(ms: number) {
    await Promise.race([Promise.all([this.meCh?.whenReady(), this.usCh?.whenReady()]), new Promise((ok) => setTimeout(ok, ms))]);
  }

  private routes(mine: Uint8Array) {
    const a = this.account!;
    const own = { path: `users/${a.uid}/blobs`, keys: () => [mine] };
    return a.couple ? [{ path: `couples/${a.couple.id}/blobs`, keys: () => this.keys }, own] : [own];
  }

  private disconnect() {
    this.meCh?.stop();
    this.meCh = undefined;
    this.closeCouple();
    this.stops.splice(0).forEach((f) => f());
    this.d.blobs.connect(undefined, '', []);
  }

  private closeCouple() {
    this.usCh?.stop();
    this.usCh = undefined;
    this.d.live.disconnect();
    this.d.gifts?.disconnect();
    this.coupleStops.splice(0).forEach((f) => f());
  }

  private openCouple() {
    const { cloud, store, aes, kv, live, blobs } = this.d;
    const a = this.account!;
    const c = a.couple!;
    if (!cloud) return;
    this.closeCouple();
    this.usCh = new Channel({
      name: 'us', fs: cloud.fs, path: `couples/${c.id}/docs`, uid: a.uid, aes, store, kv,
      keys: () => this.keys,
      owns: (d) => !d.me && !!this.account?.couple,
      onState: (sync) => {
        const { sync: old } = this.state;
        // Not for every little thing that is sent: the whole app hears it, and has nothing to do.
        if (sync.caughtUp !== old?.caughtUp || sync.error !== old.error || sync.locked !== old.locked) this.set({ sync });
        this.tellArrived();
      },
    });
    this.coupleStops.push(store.onRemote((docs) => docs.some((d) => d.k === 'msg') && this.tellArrived()));
    this.usCh.start();
    blobs.connect(cloud.fs, a.uid, this.routes(selfKey(this.priv, a.uid)));

    this.d.gifts?.connect({ fs: cloud.fs, couple: c.id, me: a.uid, keys: () => this.keys, aes });
    const memory = `live:${c.id}`;
    const saved = kv.get(memory);
    live.connect({ fs: cloud.fs, couple: c.id, me: a.uid, them: c.them, keys: () => this.keys, aes }, saved ? JSON.parse(saved) : undefined);
    this.coupleStops.push(live.subscribe(() => live.theirs && kv.set(memory, JSON.stringify(live.theirs))));

    this.coupleStops.push(
      onSnapshot(doc(cloud.fs, 'couples', c.id), (snap) => {
        if (!snap.exists()) return;
        const data = snap.data();
        if (data.ended) return void (this.ending || this.part());
        void this.checkKeys(data);
      }, () => {}),
      onSnapshot(doc(cloud.fs, 'couples', c.id, 'handoff', a.uid), (snap) => {
        if (snap.exists()) void this.receiveKeys(snap.data());
      }, () => {}),
    );
  }

  /**
   * What they wrote lies on this phone now: two ticks on theirs. Whether it has been read is told by
   * the chat. Not before everything has come in, or a new phone would write over what it read long ago.
   */
  private tellArrived() {
    const c = this.account?.couple;
    if (!c || !this.usCh?.state.caughtUp) return;
    const { store } = this.d;
    const id = `seen:${this.account!.uid}`;
    const mine = store.get<'seen'>(id)?.d;
    const newest = newestOf(store.list('msg'), c.them);
    if (newest <= Math.max(mine?.got ?? 0, mine?.upTo ?? 0)) return;
    store.put('seen', { upTo: mine?.upTo ?? 0, got: newest }, { id });
    // Not in a moment, but now: Android stops all clocks of an app that has been put aside, and that is just when it matters.
    void this.usCh.flush();
  }

  /* ------------------------------------------------------ pairing code */

  /** The one I have given out last, also if that was on another phone. */
  private lastCode() {
    return this.d.kv.get('code') ?? this.d.store.get<'code'>(`code:${this.account?.uid}`)?.d.c;
  }
  private noteCode(c: string) {
    const id = `code:${this.account!.uid}`;
    if (this.d.store.get<'code'>(id)?.d.c !== c) this.d.store.put('code', { c }, { id, me: true });
  }

  /** Make a new code. The previous one stops working. */
  async freshCode(): Promise<string> {
    const { cloud, aes, kv, store } = this.d;
    const a = this.account;
    if (!cloud || !a || a.local) throw new Trouble('no-cloud');
    const old = this.lastCode();
    const code = newCode(aes);
    const me = store.get<'person'>(`person:${a.uid}`)?.d;
    try {
      const batch = writeBatch(cloud.fs);
      if (old) batch.delete(doc(cloud.fs, 'codes', old));
      batch.set(doc(cloud.fs, 'codes', code), {
        uid: a.uid, name: me?.name ?? '', look: me?.look ?? null, pub: Bytes.fromUint8Array(keyPairFrom(this.priv).pub), at: serverTimestamp(),
      });
      await batch.commit();
    } catch (e) {
      throw trouble(e);
    }
    kv.set('code', code);
    this.noteCode(code);
    this.set({ code });
    return code;
  }

  /** Whose code is this? Shown before anything happens. */
  async readCode(input: string): Promise<CodePreview> {
    const { cloud } = this.d;
    const code = cleanCode(input);
    if (!cloud || this.account?.local) throw new Trouble('no-cloud');
    if (code.length !== 8) throw new Trouble('bad-code');
    if (code === this.state.code) throw new Trouble('own-code');
    try {
      const snap = await steady(() => getDoc(doc(cloud.fs, 'codes', code)));
      if (!snap.exists()) throw new Trouble('bad-code');
      const v = snap.data();
      if (v.uid === this.account?.uid) throw new Trouble('own-code');
      return { code, uid: v.uid as Uid, name: v.name as string, look: v.look as Look };
    } catch (e) {
      throw trouble(e);
    }
  }

  /** Enter someone's code: the two of you are now a couple, on both phones. */
  async join(preview: CodePreview) {
    const { cloud } = this.d;
    const a = this.account;
    if (!cloud || !a) throw new Trouble('no-cloud');
    if (a.couple) throw new Trouble('already-paired');
    await this.sweeping?.catch(() => {}); // one at a time: the old one has to be gone from the server first
    try {
      const ref = doc(cloud.fs, 'codes', preview.code);
      const snap = await steady(() => getDoc(ref));
      if (!snap.exists() || snap.data().uid !== preview.uid) throw new Trouble('bad-code');
      const id = doc(collection(cloud.fs, 'couples')).id;
      const batch = writeBatch(cloud.fs);
      batch.set(doc(cloud.fs, 'couples', id), {
        members: [preview.uid, a.uid],
        pubs: { [preview.uid]: snap.data().pub, [a.uid]: Bytes.fromUint8Array(keyPairFrom(this.priv).pub) },
        code: preview.code,
        at: serverTimestamp(),
      });
      batch.set(doc(cloud.fs, 'members', preview.uid), { couple: id });
      batch.set(doc(cloud.fs, 'members', a.uid), { couple: id });
      batch.delete(ref);
      const mine = this.lastCode();
      if (mine) batch.delete(doc(cloud.fs, 'codes', mine));
      await batch.commit();
      await this.becomeCouple(id, true);
    } catch (e) {
      const t = trouble(e);
      throw (e as { code?: string })?.code === 'permission-denied' ? new Trouble('already-paired') : t;
    }
  }

  /**
   * Somebody has taken the seat next to me. If I am only looking around with the pretend partner just now,
   * that ends first: what lies open there is another store.
   */
  private async taken(id: string) {
    if (this.state.demo) await this.endDemo();
    return this.becomeCouple(id);
  }

  private joining?: string;
  /** `joined`: it was this phone that entered the code. */
  private async becomeCouple(id: string, joined = false) {
    const { cloud, store, kv, blobs } = this.d;
    if (!cloud || !this.account || this.account.couple?.id === id || this.joining === id) return;
    this.joining = id;
    try {
      const page = doc(cloud.fs, 'couples', id);
      const heard = await steady(() => getDoc(page), 6);
      const snap = heard.exists() ? heard : await steady(() => straight(cloud.fs, page));
      if (!snap.exists()) return;
      const data = snap.data();
      if (data.ended) return this.finish(id, data.members as Uid[]);
      // This phone has slept through the end of one story and the beginning of the next.
      if (this.account.couple) {
        await this.letGo();
        this.partedSubs.forEach((f) => f());
      }
      const them = (data.members as Uid[]).find((m) => m !== this.account!.uid)!;
      const pub = (data.pubs[them] as Bytes).toUint8Array();
      const key = toHex(coupleKey(this.priv, pub, id));
      const at = data.at?.toMillis?.() ?? Date.now();
      const waiting = !!kv.get('code');
      await this.save({ couple: { id, them, pub: toHex(pub), at }, keys: [key] });
      kv.remove('code');
      store.drop(`code:${this.account.uid}`);
      this.set({ couple: { id, them, at }, code: undefined });
      // Everything I made while waiting is now ours. But a new phone of somebody who was paired
      // long ago has not waited: what it knows is from before, and our space has newer pages.
      const fresh = joined || waiting;
      if (fresh) {
        store.markDirty((d) => !d.me && !d.gone);
        this.notePair(id);
      }
      this.openCouple();
      if (fresh) blobs.resend(photosIn(store.everything()));
      // Also when it happened while this phone was switched off and waiting. But on
      // a new phone of somebody who was paired long ago, this is just coming home.
      if (waiting || Date.now() - at < 10 * 60_000) this.pairedSubs.forEach((f) => f());
    } finally {
      this.joining = undefined;
    }
  }

  /* --------------------------------------------- new phone, forgotten password */

  /** Compare public keys with what the couple document says. */
  private async checkKeys(data: DocumentData) {
    const { cloud } = this.d;
    const a = this.account;
    const c = a?.couple;
    if (!a || !c || !cloud) return;
    const myPub = keyPairFrom(this.priv).pub;
    const saidMine = (data.pubs[a.uid] as Bytes | undefined)?.toUint8Array();
    if (saidMine && toHex(saidMine) !== toHex(myPub)) {
      // My key changed (forgotten password on a new phone). Tell the couple.
      await updateDoc(doc(cloud.fs, 'couples', c.id), { [`pubs.${a.uid}`]: Bytes.fromUint8Array(myPub) }).catch(() => {});
    }
    const theirs = toHex((data.pubs[c.them] as Bytes).toUint8Array());
    if (theirs !== c.pub) {
      // Their key changed. Use the new shared key from now on, and ask before
      // handing over the old ones: a person has to say yes, not a server.
      const next = toHex(coupleKey(this.priv, fromHex(theirs), c.id));
      await this.save({ couple: { ...c, pub: theirs }, keys: [next, ...a.keys.filter((k) => k !== next)] });
      this.d.kv.set('handoff', 'asked');
      this.set({ handoffAsked: true, handoffLater: false });
    }
  }

  /** "Yes, that is really them." Send my old keys, sealed with the new one. */
  async giveKeys() {
    const { cloud, aes } = this.d;
    const a = this.account;
    if (!cloud || !a?.couple) return;
    const [now, ...older] = a.keys;
    const x = await sealJson(aes, fromHex(now), { keys: older }, `handoff:${a.couple.them}`);
    await setDoc(doc(cloud.fs, 'couples', a.couple.id, 'handoff', a.couple.them), { by: a.uid, x: Bytes.fromUint8Array(x), s: serverTimestamp() });
    this.d.kv.remove('handoff');
    this.set({ handoffAsked: false, handoffLater: false });
  }

  declineKeys() {
    this.d.kv.set('handoff', 'later');
    this.set({ handoffAsked: false, handoffLater: true });
  }

  private async receiveKeys(data: DocumentData) {
    const { cloud, aes } = this.d;
    const a = this.account;
    if (!a?.couple || !cloud) return;
    try {
      const { keys } = await unsealJson<{ keys: string[] }>(aes, this.keys, (data.x as Bytes).toUint8Array(), `handoff:${a.uid}`);
      const merged = [...a.keys, ...keys.filter((k) => !a.keys.includes(k))];
      if (merged.length > a.keys.length) {
        await this.save({ keys: merged });
        this.usCh?.resync();
      }
      this.d.kv.remove('handoff');
      this.set({ handoffWaiting: false });
      await deleteDoc(doc(cloud.fs, 'couples', a.couple.id, 'handoff', a.uid)).catch(() => {});
    } catch {
      // Sealed for a key I do not have. Leave it for the phone that does.
    }
  }

  /* ------------------------------------------------------------- parting */

  /**
   * End it, for both. It is over on this phone in the same moment, and the server is emptied behind
   * that. `erased`: my account goes next, so this waits until the server is empty.
   */
  async leave(how: 'left' | 'erased' = 'left') {
    const { cloud } = this.d;
    const a = this.account;
    const c = a?.couple;
    if (!cloud || !c) return;
    this.ending = true;
    try {
      // Said to the server itself. Without a signal that fails at once, and nothing has happened. An
      // ordinary write would wait for a signal, and could end it tomorrow, when nobody wants that any more.
      const page = doc(cloud.fs, 'couples', c.id);
      await runTransaction(cloud.fs, async (tx) => {
        if ((await tx.get(page)).exists()) tx.update(page, { ended: true });
      }, { maxAttempts: 2 });
      await this.part(how);
      if (how === 'erased') await this.sweep(c.id, [c.them, a.uid]);
    } catch (e) {
      throw trouble(e);
    } finally {
      this.ending = false;
    }
  }
  /** I am ending it. My own listeners must not begin to do the same. */
  private ending = false;

  /** Whoever ends it also empties the server. Only if that has stopped half way does the other phone do it, after waiting this long. */
  patience = 12_000;
  private endedAt = 0;
  private finish(id: string, members: Uid[]) {
    this.endedAt ||= Date.now();
    if (this.toSweep(id)?.mine || Date.now() - this.endedAt >= this.patience) void this.sweep(id, members).catch(() => {});
  }

  private toSweep(id: string): { id: string; names: string[]; mine?: boolean } | undefined {
    const left = JSON.parse(this.d.kv.get('sweep') ?? 'null');
    return left?.id === id ? left : undefined;
  }
  /**
   * What has to be deleted by its name. Surprises cannot be listed, not even by us, but we know what
   * we were waiting for. Photos could be listed, but that means downloading every one of them first.
   */
  private async noteNames(id: string, mine: boolean) {
    const { blobs, kv, store } = this.d;
    const names = new Set(this.toSweep(id)?.names);
    store.list('gift').forEach((g) => names.add(`surprises/${g.d.of}`));
    (await blobs.pieces(photosIn(store.everything(), true))).forEach((p) => names.add(`blobs/${p}`));
    kv.set('sweep', JSON.stringify({ id, names: [...names], mine }));
  }

  private sweeping?: Promise<void>;
  /**
   * Empty a couple that has ended. Safe to run twice, and from either phone, so
   * an ending that was interrupted is finished the next time one of them opens
   * the app.
   */
  private sweep(id: string, members: Uid[]) {
    return (this.sweeping ??= this.sweepNow(id, members).finally(() => {
      this.sweeping = undefined;
    }));
  }
  private async sweepNow(id: string, members: Uid[]) {
    const { fs } = this.d.cloud!;
    try {
      // Nobody else may take down a window whose couple is gone. So this comes first, and it has to work.
      await this.takeDown?.(id);
      await this.erasePages((this.toSweep(id)?.names ?? []).map((n) => `couples/${id}/${n}`));
      for (const sub of ['docs', 'blobs', 'live', 'handoff']) await this.empty(`couples/${id}/${sub}`);
      const batch = writeBatch(fs);
      members.forEach((m) => batch.delete(doc(fs, 'members', m)));
      await batch.commit();
      await deleteDoc(doc(fs, 'couples', id)).catch(() => {});
    } catch (e) {
      // The other phone may have finished first, which closes the door on us.
      const mine = await steady(() => straight(fs, doc(fs, 'members', this.account!.uid)));
      if (mine.data()?.couple === id) throw e;
    }
    this.endedAt = 0;
    if (this.toSweep(id)) this.d.kv.remove('sweep');
  }

  /** Takes down what is public: what I have said in other people's windows, and the window of this couple. */
  takeDown?: (couple?: string) => Promise<void>;

  /** Asked of the server each time. What this phone remembers would say "empty" when there is only no signal. */
  private async empty(path: string) {
    for (;;) {
      const snap = await getDocsFromServer(query(collection(this.d.cloud!.fs, path), limit(200)));
      if (snap.empty) return;
      await this.erasePages(snap.docs.map((d) => d.ref.path));
    }
  }
  private async erasePages(paths: string[]) {
    const { fs } = this.d.cloud!;
    for (let i = 0; i < paths.length; i += 200) {
      const batch = writeBatch(fs);
      paths.slice(i, i + 200).forEach((p) => batch.delete(doc(fs, p)));
      await batch.commit();
    }
  }

  private parting = false;
  /**
   * Back to solo. Everything the two of us shared leaves this phone, mine as well as theirs, and none
   * of it is ever handed to somebody new. `left`: it was me who ended it. `erased`: I erase my
   * account, so nothing begins anew.
   *
   * If the phone is switched off in the middle, the account still says that there are two of us. Then
   * the next start hears of the end once more, and does all of this again.
   */
  private async part(how?: 'left' | 'erased') {
    const { blobs, kv, store } = this.d;
    const a = this.account;
    if (!a?.couple || this.parting) return;
    this.parting = true;
    try {
      const { id, them } = a.couple;
      const name = store.get<'nick'>(`nick:${a.uid}`)?.d.name || store.get<'person'>(`person:${them}`)?.d.name || '';
      // The photos I kept to myself lie on the server with all the others. Before those go, they have to be here.
      await Promise.race([Promise.all(photosIn(store.everything().filter((d) => d.me), true).map((x) => blobs.uri(x))), pause(8000)]);
      await this.noteNames(id, how === 'left');
      if (!how) kv.set('left-by', name);
      this.set({ couple: undefined, sync: undefined, handoffAsked: false, handoffLater: false, handoffWaiting: false, leftBy: how ? undefined : name });
      await this.letGo();
      await this.save({ couple: undefined, keys: [] });
      if (how === 'erased') return;
      // What is left is only mine, so it goes back to being kept safe as mine.
      store.markDirty((d) => !d.me);
      this.connect();
      blobs.resend(photosIn(store.everything(), true));
      this.partedSubs.forEach((f) => f());
      if (how) void this.sweep(id, [them, a.uid]).catch(() => {});
      // They are emptying what we shared. What I said in other people's windows only I can take back.
      else void this.takeDown?.().catch(() => {});
      await this.freshCode().catch(() => {});
    } finally {
      this.parting = false;
    }
  }

  /** This phone lets go of everything the two of us had, down to the smallest thing any part of the app remembers. */
  private async letGo() {
    const { kv, live, store } = this.d;
    this.closeCouple();
    for (const k of kv.keys?.() ?? []) if (!OF_THE_PHONE.test(k) && !OF_THE_PERSON.test(k)) kv.remove(k);
    this.forgetUs();
    live.forget();
    await store.settle();
  }

  /** Belongs to two people, and not only to me. Who I am stays with me, whoever I show it to. */
  private shared = (d: AnyDoc) => !d.me && d.id !== `person:${this.account?.uid}`;

  /** What we wrote, whoever wrote it. What stays is who I am, and what I kept only for myself. `until`: what is newer has nothing to do with us. */
  private forgetUs(until = Infinity) {
    const { blobs, kv, store } = this.d;
    // Surprises that were still waiting, and what I called them.
    const about = store.everything().filter((d) => d.me && d.up <= until && (ABOUT_THEM.has(d.k) || store.get(`gift:${d.id}`)));
    // My own corner of the server has to forget it too, as soon as there is a signal.
    const old = this.toClear();
    kv.set('clear', JSON.stringify({ until: Math.max(old?.until ?? 0, Math.min(until, Date.now() - 1)), photos: [...new Set([...(old?.photos ?? []), ...photosIn(about, true)])] }));
    // These are taken back the ordinary way, so my other phones hear of it.
    about.forEach((d) => store.drop(d.id));
    const gone = [...about, ...store.purge((d) => this.shared(d) && d.up <= until)];
    // Not only the words: photos and voices as well.
    const still = new Set(photosIn(store.everything(), true));
    void blobs.forget(photosIn(gone, true).filter((id) => !still.has(id)));
  }

  /** Alone, and yet there are traces of somebody: the first version of the app left my half of everything lying around when two people parted. */
  private heal() {
    const a = this.account;
    if (!a || a.couple) return;
    const until = this.d.store.latest((d) => d.by !== a.uid);
    if (until) this.forgetUs(until);
  }

  /** Whatever I have made alone until now belongs to the two of us from here on. */
  private notePair(couple: string) {
    const id = `pair:${this.account!.uid}`;
    if (this.d.store.get<'pair'>(id)?.d.couple !== couple) this.d.store.put('pair', { couple }, { id, me: true });
  }

  /** Runs once everything of mine has come in. Puts away what belonged to somebody who is not here any more. */
  private async tidy() {
    const { cloud, store } = this.d;
    const a = this.account;
    if (!cloud || !a) return;
    if (a.couple) this.notePair(a.couple.id);
    // My own pages say that there were two of us, and the server says no: it ended while I was signed out.
    const was = a.couple ? undefined : store.get<'pair'>(`pair:${a.uid}`);
    if (was && (await straight(cloud.fs, doc(cloud.fs, 'members', a.uid))).data()?.couple !== was.d.couple && !this.account?.couple) this.forgetUs(was.up);
    this.heal();
    await this.clearCorner();
  }

  /**
   * My own corner of the server still holds what I wrote before there were two of us, because a new
   * phone would need it. When it is over that goes as well, or it would come back on the next phone.
   */
  private async clearCorner() {
    const { aes, blobs, cloud, kv } = this.d;
    const uid = this.account?.uid;
    const now = kv.get('clear');
    const { until = 0, photos = [] } = this.toClear() ?? {};
    if (!cloud || !uid || !until) return;
    const place = `users/${uid}`;
    const mine = selfKey(this.priv, uid);
    const old: AnyDoc[] = [];
    for (const page of (await getDocsFromServer(collection(cloud.fs, `${place}/docs`))).docs) {
      const d = await unsealJson<AnyDoc>(aes, [mine], (page.data().x as Bytes).toUint8Array(), page.id).catch(() => undefined);
      if (d && this.shared(d) && d.up <= until) old.push(d);
    }
    // The photos first: only the words know which ones they are.
    for (const id of new Set([...photos, ...photosIn(old)])) await blobs.shred(id, `${place}/blobs`);
    await this.erasePages(old.map((d) => `${place}/docs/${d.id}`));
    if (kv.get('clear') === now) kv.remove('clear');
  }
  private toClear(): { until: number; photos: string[] } | undefined {
    return JSON.parse(this.d.kv.get('clear') ?? 'null') ?? undefined;
  }

  /** Told, and heard. */
  heardOfIt() {
    this.d.kv.remove('left-by');
    this.set({ leftBy: undefined });
  }

  async changePassword(current: string, next: string) {
    const { cloud } = this.d;
    const a = this.account;
    if (!cloud || !a || a.local) throw new Trouble('no-cloud');
    if (next.length < 8) throw new Trouble('weak-password');
    try {
      const old = await passwordKeys(a.email, current, undefined, this.d.aes.scrypt);
      const { user } = await signInWithEmailAndPassword(cloud.auth, a.email, old.login);
      const keys = await passwordKeys(a.email, next, undefined, this.d.aes.scrypt);
      await this.writeVault(a.uid, this.priv, keyPairFrom(this.priv).pub, keys.vault);
      await updatePassword(user, keys.login);
    } catch (e) {
      throw trouble(e);
    }
  }

  /** Delete my account and everything in it. */
  async erase(password: string) {
    const { cloud } = this.d;
    const a = this.account;
    if (!a) return;
    if (cloud && !a.local) {
      try {
        const keys = await passwordKeys(a.email, password, undefined, this.d.aes.scrypt);
        const { user } = await signInWithEmailAndPassword(cloud.auth, a.email, keys.login);
        if (a.couple) await this.leave('erased');
        else {
          // An ending that was interrupted is finished first. When I am gone nobody could. Asked of the server itself:
          // a listener that has missed something says "there never was anybody", and then all of it would stay there.
          const us = (await steady(() => straight(cloud.fs, doc(cloud.fs, 'members', a.uid)))).data()?.couple as string | undefined;
          const page = us ? (await steady(() => straight(cloud.fs, doc(cloud.fs, 'couples', us)))).data() : undefined;
          if (us && page) await this.sweep(us, page.members as Uid[]);
          else await this.takeDown?.();
        }
        // Nothing may still be on its way up while everything is taken down.
        this.disconnect();
        const code = this.lastCode();
        if (code) await deleteDoc(doc(cloud.fs, 'codes', code)).catch(() => {});
        await this.empty(`users/${a.uid}/docs`);
        await this.empty(`users/${a.uid}/blobs`);
        await deleteDoc(doc(cloud.fs, 'users', a.uid));
        await deleteUser(user);
      } catch (e) {
        throw trouble(e);
      }
    }
    await this.signOut();
  }

  /* ------------------------------------------------------------- preview */

  /** Look around with a pretend partner. Nothing here is saved to the account. */
  async startDemo(open: (store: Store) => Promise<{ me: Uid; them: Uid }>) {
    this.disconnect();
    const { me, them } = await open(this.d.store);
    this.set({ status: 'in', demo: true, uid: me, couple: { id: 'preview', them, at: Date.now() }, code: undefined, needsLogin: false });
    // I may have sent somebody my code before. Then I want to know, also in here.
    if (this.account && !this.account.local && !this.account.couple) this.watchMe();
  }

  async endDemo() {
    if (!this.state.demo) return;
    this.d.live.pretend(undefined);
    if (!this.account) return this.set({ status: 'out', demo: false, couple: undefined, uid: undefined });
    // From the pretend house straight back into my own things. Nobody sees a page of someone without a name in between.
    this.stops.splice(0).forEach((f) => f());
    await this.enter();
    await this.goOnline();
  }
}

/** Every blob id mentioned anywhere, so photos follow their documents. `secrets`: also what I keep to myself. */
export function photosIn(docs: AnyDoc[], secrets = false): string[] {
  const ids = new Set<string>();
  for (const d of docs) {
    if (d.me && !secrets) continue;
    for (const m of JSON.stringify(d.d).matchAll(/"blob":"([^"]+)"/g)) ids.add(m[1]);
  }
  return [...ids];
}


