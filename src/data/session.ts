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
  Bytes, collection, deleteDoc, disableNetwork, doc, type DocumentData, type DocumentReference, enableNetwork, type Firestore, getDoc, getDocs, limit, onSnapshot, query, runTransaction, serverTimestamp, setDoc, updateDoc, writeBatch,
} from 'firebase/firestore';


import type { Blobs } from './blobs';
import { Channel, type ChannelState, type KeyValue } from './channel';
import {
  type Aes, cleanCode, coupleKey, fromHex, keyPairFrom, newCode, newKeyPair, passwordKeys, privFromRecovery, recoveryCode, seal, sealJson, selfKey, toHex, unseal, unsealJson,
} from './crypto';
import type { Gifts } from './gifts';
import type { Live } from './live';
import type { Look, Pic } from './look';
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
const OF_THE_PHONE = /^(prefs$|wall:|widget:)/;
/** What only makes sense with the two of you. After parting nobody keeps half a game. */
const OURS = new Set<AnyDoc['k']>(['home', 'gift', 'game', 'move']);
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
    if (this.d.cloud && !this.account.local) {
      const user = await this.currentUser();
      if (user?.uid === this.account.uid) this.connect();
      else this.set({ needsLogin: true });
    }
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
    this.meCh = new Channel({
      name: 'me', fs: cloud.fs, path: `users/${a.uid}/docs`, uid: a.uid, aes, store, kv,
      keys: () => [mine],
      owns: (d) => !!d.me || !this.account?.couple,
    });
    this.meCh.start();
    blobs.connect(cloud.fs, a.uid, this.routes(mine));
    if (a.couple) this.openCouple();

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
          if (id && id !== this.account?.couple?.id) void this.becomeCouple(id).catch(() => {});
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
        if (id && !over) await this.becomeCouple(id).catch(() => {});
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
      onState: (sync) => this.set({ sync }),
    });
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

  /* ------------------------------------------------------ pairing code */

  /** Make a new code. The previous one stops working. */
  async freshCode(): Promise<string> {
    const { cloud, aes, kv, store } = this.d;
    const a = this.account;
    if (!cloud || !a || a.local) throw new Trouble('no-cloud');
    const old = kv.get('code');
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
    const { cloud, kv } = this.d;
    const a = this.account;
    if (!cloud || !a) throw new Trouble('no-cloud');
    if (a.couple) throw new Trouble('already-paired');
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
      const mine = kv.get('code');
      if (mine) batch.delete(doc(cloud.fs, 'codes', mine));
      await batch.commit();
      await this.becomeCouple(id, true);
    } catch (e) {
      const t = trouble(e);
      throw (e as { code?: string })?.code === 'permission-denied' ? new Trouble('already-paired') : t;
    }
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
      if (data.ended) return void this.sweep(id, data.members as Uid[]).catch(() => {});
      const them = (data.members as Uid[]).find((m) => m !== this.account!.uid)!;
      const pub = (data.pubs[them] as Bytes).toUint8Array();
      const key = toHex(coupleKey(this.priv, pub, id));
      const at = data.at?.toMillis?.() ?? Date.now();
      const waiting = !!kv.get('code');
      await this.save({ couple: { id, them, pub: toHex(pub), at }, keys: [key] });
      kv.remove('code');
      this.set({ couple: { id, them, at }, code: undefined });
      // Everything I made while waiting is now ours. But a new phone of somebody who was paired
      // long ago has not waited: what it knows is from before, and our space has newer pages.
      const fresh = joined || waiting;
      if (fresh) store.markDirty((d) => !d.me);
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

  /** End the couple for both. The shared space is emptied. */
  async leave(how: 'left' | 'erased' = 'left') {
    const { cloud } = this.d;
    const c = this.account?.couple;
    if (!cloud || !c) return;
    this.ending = true;
    try {
      await updateDoc(doc(cloud.fs, 'couples', c.id), { ended: true });
      this.closeCouple();
      await this.sweep(c.id, [c.them, this.account!.uid]);
      await this.part(how);
    } catch (e) {
      // If it had begun already, this phone hears so now, and finishes it by itself.
      if (this.account?.couple) this.openCouple();
      throw trouble(e);
    } finally {
      this.ending = false;
    }
  }
  /** I am clearing up. My own listeners must not begin to do the same. */
  private ending = false;

  /**
   * Empty a couple that has ended. Safe to run twice, and from either phone, so
   * an ending that was interrupted is finished the next time one of them opens
   * the app.
   */
  private async sweep(id: string, members: Uid[]) {
    const { fs } = this.d.cloud!;
    try {
      // Nobody else may take down a window whose couple is gone. So this comes first, and it has to work.
      await this.takeDown?.(id);
      // Surprises cannot be listed, not even by us, but we know what we were waiting for.
      for (const g of this.d.store.list('gift')) await deleteDoc(doc(fs, `couples/${id}/surprises/${g.d.of}`)).catch(() => {});
      for (const sub of ['docs', 'blobs', 'live', 'handoff']) await this.empty(`couples/${id}/${sub}`);
      const batch = writeBatch(fs);
      members.forEach((m) => batch.delete(doc(fs, 'members', m)));
      await batch.commit();
      await deleteDoc(doc(fs, 'couples', id)).catch(() => {});
    } catch (e) {
      // The other phone may have finished first, which closes the door on us.
      const mine = await steady(() => getDoc(doc(fs, 'members', this.account!.uid)));
      if (mine.exists() && mine.data().couple === id) throw e;
    }
  }

  /** Takes down what is public: what I have said in other people's windows, and the window of this couple. */
  takeDown?: (couple?: string) => Promise<void>;

  private async empty(path: string) {
    const { fs } = this.d.cloud!;
    for (;;) {
      const snap = await getDocs(query(collection(fs, path), limit(200)));
      if (snap.empty) return;
      const batch = writeBatch(fs);
      snap.docs.forEach((d) => batch.delete(d.ref));
      await batch.commit();
    }
  }

  /**
   * Back to solo. I keep what I wrote; what they wrote leaves my phone. `left`: it was me who
   * ended it. `erased`: I erase my account, so nothing begins anew.
   */
  private async part(how?: 'left' | 'erased') {
    const { store, kv } = this.d;
    const a = this.account;
    if (!a?.couple) return;
    const { id, them } = a.couple;
    this.closeCouple();
    kv.remove('handoff');
    kv.remove(`live:${id}`);
    kv.remove(`cursor:couples/${id}/docs`);
    await this.save({ couple: undefined, keys: [] });
    this.set({ couple: undefined, sync: undefined, handoffAsked: false, handoffLater: false, handoffWaiting: false });
    const theirs = store.everything().filter((d) => d.by === them || OURS.has(d.k));
    theirs.forEach((d) => store.drop(d.id));
    // Not only the words: their photos and their voice leave my phone as well.
    const still = new Set(photosIn(store.everything()));
    void this.d.blobs.forget(photosIn(theirs).filter((id) => !still.has(id)));
    this.d.live.forget();
    if (how === 'erased') return;
    // They have emptied what we shared. What I said in other people's windows only I can take back.
    if (!how) void this.takeDown?.().catch(() => {});
    // What is left is only mine, so it goes back to being backed up as mine.
    store.markDirty((d) => !d.me && d.by === a.uid);
    this.connect();
    this.d.blobs.resend(photosIn(store.everything()));
    this.partedSubs.forEach((f) => f());
    await this.freshCode().catch(() => {});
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
          // An ending that was interrupted is finished first. When I am gone nobody could.
          const us = (await steady(() => getDoc(doc(cloud.fs, 'members', a.uid)))).data()?.couple as string | undefined;
          const page = us ? (await steady(() => getDoc(doc(cloud.fs, 'couples', us)))).data() : undefined;
          if (us && page) await this.sweep(us, page.members as Uid[]);
          else await this.takeDown?.();
        }
        // Nothing may still be on its way up while everything is taken down.
        this.disconnect();
        const code = this.d.kv.get('code');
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
  }

  async endDemo() {
    this.d.live.pretend(undefined);
    this.set({ demo: false, couple: undefined, uid: undefined });
    if (this.account) {
      await this.enter();
      if (this.d.cloud && !this.account.local) this.connect();
    } else this.set({ status: 'out' });
  }
}

/** Every blob id mentioned anywhere, so photos follow their documents. */
export function photosIn(docs: AnyDoc[]): string[] {
  const ids = new Set<string>();
  for (const d of docs) {
    if (d.me) continue;
    for (const m of JSON.stringify(d.d).matchAll(/"blob":"([^"]+)"/g)) ids.add(m[1]);
  }
  return [...ids];
}


