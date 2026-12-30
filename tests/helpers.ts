import { webcrypto } from 'node:crypto';

import { deleteApp, type FirebaseApp, type FirebaseOptions, initializeApp } from 'firebase/app';
import { connectAuthEmulator, initializeAuth, inMemoryPersistence } from 'firebase/auth';
import { connectFirestoreEmulator, getFirestore, setLogLevel } from 'firebase/firestore';

import { Blobs, type Files } from '@/data/blobs';
import type { KeyValue } from '@/data/channel';
import type { Look } from '@/data/look';
import type { Aes } from '@/data/crypto';
import { Gifts } from '@/data/gifts';
import { Live } from '@/data/live';
import { type Secrets, Session } from '@/data/session';
import { MemoryDb, Store } from '@/data/store';

const { subtle } = webcrypto;
type Buf = Uint8Array<ArrayBuffer>;

/** Same format as the phone: iv (12) + ciphertext + tag (16). */
export const nodeAes: Aes = {
  random: (n) => webcrypto.getRandomValues(new Uint8Array(n)),
  async encrypt(key, data, aad) {
    const iv = webcrypto.getRandomValues(new Uint8Array(12));
    const k = await subtle.importKey('raw', key as Buf, 'AES-GCM', false, ['encrypt']);
    const ct = new Uint8Array(await subtle.encrypt({ name: 'AES-GCM', iv, additionalData: aad as Buf }, k, data as Buf));
    const out = new Uint8Array(12 + ct.length);
    out.set(iv);
    out.set(ct, 12);
    return out;
  },
  async decrypt(key, box, aad) {
    const k = await subtle.importKey('raw', key as Buf, 'AES-GCM', false, ['decrypt']);
    return new Uint8Array(await subtle.decrypt({ name: 'AES-GCM', iv: box.slice(0, 12) as Buf, additionalData: aad as Buf }, k, box.slice(12) as Buf));
  },
};

export class MemKv implements KeyValue {
  m = new Map<string, string>();
  get = (k: string) => this.m.get(k) ?? null;
  set = (k: string, v: string) => void this.m.set(k, v);
  remove = (k: string) => void this.m.delete(k);
  keys = () => [...this.m.keys()];
}
export class MemSecrets implements Secrets {
  m = new Map<string, string>();
  get = async (k: string) => this.m.get(k) ?? null;
  set = async (k: string, v: string) => void this.m.set(k, v);
  remove = async (k: string) => void this.m.delete(k);
}
export class MemFiles implements Files {
  m = new Map<string, Uint8Array>();
  has = async (id: string) => this.m.has(id);
  size = async (id: string) => this.m.get(id)?.length ?? 0;
  write = async (id: string, b: Uint8Array) => void this.m.set(id, b);
  read = async (id: string) => this.m.get(id)!;
  remove = async (id: string) => void this.m.delete(id);
  clear = async () => this.m.clear();
  uri = async (id: string) => `mem:${id}`;
}

const inUse: { app: FirebaseApp; off: () => void }[] = [];
/** Switch off every phone a test used, so they do not slow down the next one. */
export async function switchOff() {
  for (const p of inUse.splice(0)) {
    p.off();
    await deleteApp(p.app).catch(() => {});
  }
}

/** Fails loudly if Firebase quietly fell back to Node's own connection. */
export function assertPhoneConnection() {
  if ((process as unknown as { moduleLoadList?: string[] }).moduleLoadList?.includes('NativeModule http2')) throw new Error('usesGrpc: the cloud tests must run with --import ./tests/browser.ts');
}

/** The tests only ever talk to the local Firebase. `robot.ts --real` puts the real project in here, and nothing else may. */
export const outside: { project?: FirebaseOptions } = {};

let n = 0;
/** A phone: its own login, its own storage, nothing shared with the others. */
export function phone(label = 'phone') {
  setLogLevel('silent');
  const app = initializeApp(outside.project ?? { projectId: 'demo-mio-amore', apiKey: 'demo' }, `${label}-${process.pid}-${n++}`);
  const auth = initializeAuth(app, { persistence: inMemoryPersistence });
  const fs = getFirestore(app);
  if (!outside.project) {
    connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
    connectFirestoreEmulator(fs, '127.0.0.1', 8080);
  }
  const kv = new MemKv();
  const files = new MemFiles();
  const secrets = new MemSecrets();
  const store = new Store(new MemoryDb());
  const live = new Live();
  const gifts = new Gifts(store, kv);
  const blobs = new Blobs(files, nodeAes, kv);
  const cloud = { app, auth, fs };
  const session = new Session({ store, blobs, live, gifts, aes: nodeAes, kv, secrets, cloud });
  inUse.push({ app, off: () => session['disconnect']() });
  return { app, auth, fs, kv, files, secrets, store, live, gifts, blobs, session };
}
export type Phone = ReturnType<typeof phone>;

/** What the invented people of the tests sign in with, on a server that lives for a minute on this computer. No real account has it. */
export const MADE_UP = ['gelato for two', 'a small sentence', 'another sentence', 'brand new words', 'another one 99', 'new one 1234'] as const;

export const LOOK: Look = { coat: 'cocoa', wear: 'none', dye: 'marina' };
let mail = 0;
/** Different for every run: the local server remembers people until it is restarted. */
const run = Math.random().toString(36).slice(2, 9);
export const email = (who: string) => `${who}.${run}.${mail++}@example.com`;

export async function signedUp(name: string, password: string = MADE_UP[0]) {
  const p = phone(name);
  const address = email(name);
  await p.session.boot();
  await p.session.signUp({ name, email: address, password, look: LOOK });
  return { ...p, email: address, password, name };
}

/** Somebody who has been here before, on a new phone. */
export async function signedIn(name: string, address: string, password: string = MADE_UP[0]) {
  const p = phone(name);
  await p.session.boot();
  await p.session.signIn(address, password);
  return { ...p, email: address, password, name };
}

export async function couple(a = 'Asha', b = 'Dev') {
  const [A, B] = await Promise.all([signedUp(a), signedUp(b)]);
  await B.session.join(await B.session.readCode(A.session.state.code!));
  await until(() => !!A.session.state.couple && !!B.session.state.couple, 'both paired');
  return [A, B] as const;
}

/** GitHub lends a small machine that others work on as well. There everything may take longer, but it still has to happen. */
const PATIENCE = process.env.CI ? 4 : 1;
/** For a stopwatch: so many milliseconds on a computer of one's own. */
export const soon = (ms: number) => ms * PATIENCE;

export async function until(ok: () => boolean | Promise<boolean>, what: string, ms = 9000) {
  const t = Date.now();
  while (!(await ok())) {
    if (Date.now() - t > soon(ms)) throw new Error(`Timed out waiting for: ${what}`);
    await new Promise((r) => setTimeout(r, 25));
  }
}
export const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
