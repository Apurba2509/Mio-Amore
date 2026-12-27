/**
 * Locks and keys. The server only ever holds sealed boxes.
 *
 * - Every account has an X25519 key pair, made on the phone.
 * - Two people who pair up each combine their own private key with the other's
 *   public key and arrive at the same couple key. It is never sent anywhere.
 * - The private key is backed up in a vault only the password can open, so a new
 *   phone gets everything back by signing in.
 * - The password itself never leaves the phone either: the server is given a
 *   value derived from it that cannot open the vault.
 */
import { x25519 } from '@noble/curves/ed25519.js';
import { hkdf } from '@noble/hashes/hkdf.js';
import { scryptAsync } from '@noble/hashes/scrypt.js';
import { sha256 } from '@noble/hashes/sha2.js';

/** AES-256-GCM. The phone's own hardware does this; tests plug in Node's. */
export interface Aes {
  random(n: number): Uint8Array;
  /** Returns iv (12) + ciphertext + tag (16). */
  encrypt(key: Uint8Array, data: Uint8Array, aad: Uint8Array): Promise<Uint8Array>;
  decrypt(key: Uint8Array, box: Uint8Array, aad: Uint8Array): Promise<Uint8Array>;
  /** scrypt done by the phone's own machine code, where there is such a thing (modules/quick-key). Same result, fifty times faster. */
  scrypt?(password: Uint8Array, salt: Uint8Array, n: number, r: number, p: number, length: number): Promise<Uint8Array>;
}

const enc = new TextEncoder();
const dec = new TextDecoder();
export const utf8 = (s: string) => enc.encode(s);
export const fromUtf8 = (b: Uint8Array) => dec.decode(b);

const HEX = '0123456789abcdef';
export const toHex = (b: Uint8Array) => {
  let s = '';
  for (const v of b) s += HEX[v >> 4] + HEX[v & 15];
  return s;
};
export const fromHex = (h: string) => {
  const b = new Uint8Array(h.length / 2);
  for (let i = 0; i < b.length; i++) b[i] = parseInt(h.slice(i * 2, i * 2 + 2), 16);
  return b;
};

export interface KeyPair {
  priv: Uint8Array;
  pub: Uint8Array;
}

const derive = (secret: Uint8Array, salt: string, info: string, len = 32) => hkdf(sha256, secret, utf8(salt), utf8(info), len);

/** Short fingerprint, so a box can say which key it needs. */
export const keyId = (key: Uint8Array) => toHex(sha256(key).slice(0, 4));

/* ------------------------------------------------------------------- keys */

export function newKeyPair(aes: Aes): KeyPair {
  const priv = aes.random(32);
  return { priv, pub: x25519.getPublicKey(priv) };
}

export const keyPairFrom = (priv: Uint8Array): KeyPair => ({ priv, pub: x25519.getPublicKey(priv) });

/** The key both people arrive at on their own. */
export function coupleKey(priv: Uint8Array, theirPub: Uint8Array, coupleId: string): Uint8Array {
  return derive(x25519.getSharedSecret(priv, theirPub), coupleId, 'mio-amore/couple/1');
}

/** For things that sync only to my own account. */
export const selfKey = (priv: Uint8Array, uid: string) => derive(priv, uid, 'mio-amore/self/1');

/** Four small pictures both phones can compare to be sure nobody is between them. */
export function safetySigns(key: Uint8Array, n: number): number[] {
  const b = derive(key, 'signs', 'mio-amore/signs/1', 8);
  return [0, 1, 2, 3].map((i) => (b[i * 2] * 256 + b[i * 2 + 1]) % n);
}

/* --------------------------------------------------------------- password */

export interface PasswordKeys {
  /** Given to the login server in place of the password. */
  login: string;
  /** Opens the vault. Never leaves the phone. */
  vault: Uint8Array;
}

/** N = 2^14 is OWASP's floor for scrypt with r=8 and p=5; p stays at 1 for phones that have to do it in JavaScript. */
const COST = { N: 2 ** 14, r: 8, p: 1, dkLen: 32 };

export async function passwordKeys(email: string, password: string, onProgress?: (p: number) => void, fast?: Aes['scrypt']): Promise<PasswordKeys> {
  const salt = sha256(utf8(`mio-amore|${email.trim().toLowerCase()}`));
  const word = utf8(password.normalize('NFKC'));
  onProgress?.(0.06);
  // Whatever goes wrong with the fast way, the slow one gives the same keys.
  const quick = await fast?.(word, salt, COST.N, COST.r, COST.p, COST.dkLen).catch(() => undefined);
  const master = quick?.length === COST.dkLen ? quick : await scryptAsync(word, salt, { ...COST, asyncTick: 12, onProgress });
  onProgress?.(1);
  return { login: toHex(derive(master, 'login', 'mio-amore/login/1', 24)), vault: derive(master, 'vault', 'mio-amore/vault/1') };
}

/* ------------------------------------------------------------------ boxes */

const VERSION = 1;

/** [version 1][key id 4][iv 12][ciphertext][tag 16]. `label` ties a box to its place. */
export async function seal(aes: Aes, key: Uint8Array, data: Uint8Array, label: string): Promise<Uint8Array> {
  const box = await aes.encrypt(key, data, utf8(label));
  const out = new Uint8Array(5 + box.length);
  out[0] = VERSION;
  out.set(sha256(key).slice(0, 4), 1);
  out.set(box, 5);
  return out;
}

export class WrongKey extends Error {
  constructor(readonly needs: string) {
    super(`No key for box ${needs}`);
    this.name = 'WrongKey';
  }
}

/** Tries the key the box asks for. `keys` may hold older ones after a reset. */
export async function unseal(aes: Aes, keys: readonly Uint8Array[], box: Uint8Array, label: string): Promise<Uint8Array> {
  if (box[0] !== VERSION) throw new Error('Unknown box version');
  const id = toHex(box.slice(1, 5));
  const key = keys.find((k) => keyId(k) === id);
  if (!key) throw new WrongKey(id);
  return aes.decrypt(key, box.slice(5), utf8(label));
}

export const sealJson = (aes: Aes, key: Uint8Array, value: unknown, label: string) => seal(aes, key, utf8(JSON.stringify(value)), label);
export const unsealJson = async <V>(aes: Aes, keys: readonly Uint8Array[], box: Uint8Array, label: string): Promise<V> =>
  JSON.parse(fromUtf8(await unseal(aes, keys, box, label))) as V;

/* ----------------------------------------------------------- recovery code */

/**
 * The private key, written so a person can keep it on paper: 32 bytes as 52
 * letters plus a 4-letter check, in groups of four.
 */
export function recoveryCode(priv: Uint8Array): string {
  const all = new Uint8Array(35);
  all.set(priv);
  all.set(sha256(priv).slice(0, 3), 32);
  let bits = 0;
  let acc = 0;
  let out = '';
  for (const b of all) {
    acc = (acc << 8) | b;
    bits += 8;
    while (bits >= 5) {
      out += B32[(acc >> (bits - 5)) & 31];
      bits -= 5;
    }
    acc &= (1 << bits) - 1;
  }
  return out.match(/.{1,4}/g)!.join(' ');
}

/** Undefined when it was mistyped. */
export function privFromRecovery(input: string): Uint8Array | undefined {
  const s = input.toUpperCase().replace(/O/g, '0').replace(/[IL]/g, '1').replace(/[^0-9A-Z]/g, '');
  if (s.length !== 56) return undefined;
  const all = new Uint8Array(35);
  let bits = 0;
  let acc = 0;
  let at = 0;
  for (const ch of s) {
    const v = B32.indexOf(ch);
    if (v < 0) return undefined;
    acc = (acc << 5) | v;
    bits += 5;
    if (bits >= 8) {
      all[at++] = (acc >> (bits - 8)) & 255;
      bits -= 8;
      acc &= (1 << bits) - 1;
    }
  }
  const priv = all.slice(0, 32);
  return toHex(sha256(priv).slice(0, 3)) === toHex(all.slice(32)) ? priv : undefined;
}

/** Crockford's alphabet. */
const B32 = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';

/* ------------------------------------------------------------ pairing code */

/** No 0/O, 1/I/L, or U: nothing to misread over a phone call. 30 letters. */
const CODE = '23456789ABCDEFGHJKMNPQRSTVWXYZ';
export const CODE_LENGTH = 8;

export function newCode(aes: Aes): string {
  let s = '';
  while (s.length < CODE_LENGTH) {
    for (const b of aes.random(16)) if (b < 240 && s.length < CODE_LENGTH) s += CODE[b % 30];
  }
  return s;
}

/** Accepts anything a person might type or paste, including the whole link. */
export function cleanCode(input: string): string {
  const link = /code=([\w-]+)/i.exec(input);
  return (link?.[1] ?? input).toUpperCase().replace(/[^A-Z0-9]/g, '').split('').filter((c) => CODE.includes(c)).join('').slice(0, CODE_LENGTH);
}

export const prettyCode = (c: string) => (c.length > 4 ? `${c.slice(0, 4)}-${c.slice(4)}` : c);
