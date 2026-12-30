/**
 * The Piazza: the small public side of the app, where couples post photos and
 * short videos for the couples who follow them.
 *
 * Kept apart from everything private on purpose. Nothing here can read a chat,
 * a memory or a location, and nothing private is ever posted by itself.
 *
 * There are no follower counts to compare and no ranking. Newest first.
 */
import {
  Bytes, collection, collectionGroup, deleteDoc, doc, type Firestore, getCountFromServer, getDoc, getDocFromServer, getDocs,
  getDocsFromServer, limit, onSnapshot, orderBy, query, type QuerySnapshot, serverTimestamp, setDoc, startAfter, Timestamp,
  updateDoc, where, writeBatch,
} from 'firebase/firestore';

import { type Files, PIECE } from './blobs';
import type { KeyValue } from './channel';
import type { Look, PublicLook } from './look';
import type { Outgoing } from './outbox';
import { newId } from './store';
import type { Day, Uid } from './types';

export interface Profile {
  couple: string;
  handle: string;
  name: string;
  bio: string;
  looks: PublicLook[];
  /** Shown only if they chose to. */
  since?: Day;
  /** true: anyone can follow. false: they are asked first. */
  open: boolean;
  lastPost?: number;
}

export interface Media {
  id: string;
  w: number;
  h: number;
  tiny?: string;
}

export interface Post {
  id: string;
  couple: string;
  by: Uid;
  who: string;
  t: 'photo' | 'video';
  media: Media[];
  cover?: Media;
  ms?: number;
  text: string;
  at: number;
}

export interface Comment {
  id: string;
  by: Uid;
  c: string;
  who: string;
  /** With their photo, if their window shows it. */
  look: PublicLook;
  text: string;
  at: number;
}

export interface Activity {
  id: string;
  k: 'love' | 'comment' | 'follow' | 'ask' | 'accept';
  from: string;
  who: string;
  looks: Look[];
  post?: string;
  text?: string;
  at: number;
}

export type Following = 'no' | 'asked' | 'yes';

/** What the screens talk to. The preview couple has its own pretend version. */
export interface PiazzaApi {
  myProfile(): Promise<Profile | undefined>;
  saveProfile(p: Omit<Profile, 'couple' | 'lastPost'>): Promise<void>;
  removeProfile(): Promise<void>;
  profile(couple: string): Promise<Profile | undefined>;
  byHandle(handle: string): Promise<Profile | undefined>;
  discover(): Promise<Profile[]>;

  following(couple: string): Promise<Following>;
  follow(to: Profile): Promise<Following>;
  unfollow(couple: string): Promise<void>;
  followers(): Promise<{ profile: Profile; ok: boolean }[]>;
  followed(): Promise<{ profile: Profile; ok: boolean }[]>;
  accept(couple: string): Promise<void>;
  removeFollower(couple: string): Promise<void>;
  block(couple: string): Promise<void>;

  feed(): Promise<Post[]>;
  posts(couple: string, before?: number): Promise<Post[]>;
  post(input: { t: 'photo' | 'video'; media: { bytes: Uint8Array; ext: string; w: number; h: number; tiny?: string }[]; cover?: { bytes: Uint8Array; ext: string; w: number; h: number; tiny?: string }; ms?: number; text: string }, onProgress?: (p: number) => void): Promise<Post>;
  /** Brings a post from the outbox to its place. Safe to repeat: what has arrived is not sent again. */
  place(p: Outgoing, done: KeyValue, onProgress?: (p: number) => void): Promise<void>;
  editPost(id: string, text: string): Promise<void>;
  deletePost(p: Post): Promise<void>;
  /** A number is a picture that came with the app: only the pretend couples have those. */
  mediaUri(couple: string, m: Media): Promise<string | number | undefined>;

  loves(p: Post): Promise<{ n: number; mine: boolean }>;
  love(p: Post, on: boolean): Promise<void>;
  comments(p: Post): Promise<Comment[]>;
  comment(p: Post, text: string): Promise<Comment>;
  uncomment(p: Post, id: string): Promise<void>;

  onActivity(f: (list: Activity[]) => void): () => void;
  report(couple: string, post: string | undefined, comment: string | undefined, why: string): Promise<void>;
}

export interface PiazzaIdentity {
  uid: Uid;
  couple: string;
  who: string;
  look: Look;
  /** "Asha & Dev", and both of them as others may see them. */
  name: string;
  looks: PublicLook[];
}

export const HANDLE = /^[a-z0-9][a-z0-9._]{2,19}$/;
export const cleanHandle = (s: string) => s.toLowerCase().replace(/^@/, '').replace(/[^a-z0-9._]/g, '').slice(0, 20);

const strip = <T extends object>(o: T): T => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined)) as T;
const ms = (t: unknown) => (t instanceof Timestamp ? t.toMillis() : Date.now());

export class HandleTaken extends Error {}

export class Piazza implements PiazzaApi {
  private fs: Firestore;
  private files: Files;
  private me: () => PiazzaIdentity;
  private profiles = new Map<string, { at: number; p: Profile | undefined }>();
  private postCache = new Map<string, { last: number; list: Post[] }>();

  constructor(fs: Firestore, files: Files, me: () => PiazzaIdentity) {
    this.fs = fs;
    this.files = files;
    this.me = me;
  }

  private d(...path: string[]) {
    return doc(this.fs, path.join('/'));
  }
  private c(...path: string[]) {
    return collection(this.fs, path.join('/'));
  }

  /* ---------------------------------------------------------- profiles */

  private toProfile(id: string, v: Record<string, unknown>): Profile {
    return { couple: id, handle: v.handle as string, name: v.name as string, bio: (v.bio as string) ?? '', looks: (v.looks as PublicLook[]) ?? [], since: v.since as Day | undefined, open: !!v.open, lastPost: v.lastPost ? ms(v.lastPost) : undefined };
  }

  async profile(couple: string, fresh = false): Promise<Profile | undefined> {
    const hit = this.profiles.get(couple);
    if (!fresh && hit && Date.now() - hit.at < 60_000) return hit.p;
    const snap = await getDoc(this.d('profiles', couple));
    const p = snap.exists() ? this.toProfile(couple, snap.data()) : undefined;
    this.profiles.set(couple, { at: Date.now(), p });
    return p;
  }

  myProfile() {
    return this.profile(this.me().couple);
  }

  async saveProfile(p: Omit<Profile, 'couple' | 'lastPost'>) {
    const { couple } = this.me();
    const handle = cleanHandle(p.handle);
    if (!HANDLE.test(handle)) throw new Error('handle');
    const [old, taken] = await Promise.all([this.profile(couple, true), getDoc(this.d('handles', handle))]);
    if (handle !== old?.handle) {
      if (taken.exists() && taken.data().couple !== couple) throw new HandleTaken();
      if (!taken.exists()) await setDoc(this.d('handles', handle), { couple });
    }
    await setDoc(this.d('profiles', couple), strip({
      handle, name: p.name.trim(), bio: p.bio.trim(), looks: p.looks, since: p.since, open: p.open,
      at: serverTimestamp(), lastPost: old?.lastPost ? Timestamp.fromMillis(old.lastPost) : null,
    }));
    if (old && old.handle !== handle) await deleteDoc(this.d('handles', old.handle)).catch(() => {});
    this.profiles.delete(couple);
  }

  /** Take everything public down: posts, comments, follows, name. */
  removeProfile() {
    return this.takeDown(this.me().couple);
  }

  /** Our window, if we have one, and what I have said in other people's windows. My partner's words only my partner can take back. */
  async takeDown(couple?: string) {
    await this.takeBack();
    if (couple) await this.sweep(couple);
  }

  /*
   * Everything that takes something down asks the server itself. Without a signal `getDocs` finds nothing and does not
   * say so, and then it would be called done although all of it still stands there.
   */

  /** My comments, hearts and little notes, wherever I have left them. */
  private async takeBack() {
    const { uid } = this.me();
    for (const what of ['comments', 'loves', 'activity']) await this.drop(await getDocsFromServer(query(collectionGroup(this.fs, what), where('by', '==', uid))));
  }

  private async sweep(couple: string) {
    const p = await getDocFromServer(this.d('profiles', couple));
    if (!p.exists()) return;
    const posts = await getDocsFromServer(this.c('profiles', couple, 'posts'));
    for (const post of posts.docs) {
      for (const sub of ['loves', 'comments']) await this.empty('profiles', couple, 'posts', post.id, sub);
      await deleteDoc(post.ref);
    }
    for (const sub of ['media', 'activity', 'blocked']) await this.empty('profiles', couple, sub);
    for (const side of ['from', 'to']) {
      const f = await getDocsFromServer(query(this.c('follows'), where(side, '==', couple)));
      await Promise.all(f.docs.map((x) => deleteDoc(x.ref)));
    }
    await deleteDoc(this.d('profiles', couple));
    await deleteDoc(this.d('handles', p.data().handle as string)).catch(() => {});
    this.profiles.delete(couple);
    this.postCache.delete(couple);
  }

  private async empty(...path: string[]) {
    await this.drop(await getDocsFromServer(this.c(...path)));
  }

  private async drop(snap: QuerySnapshot) {
    for (let i = 0; i < snap.docs.length; i += 200) {
      const b = writeBatch(this.fs);
      snap.docs.slice(i, i + 200).forEach((x) => b.delete(x.ref));
      await b.commit();
    }
  }

  async byHandle(handle: string) {
    const h = cleanHandle(handle);
    if (!HANDLE.test(h)) return undefined;
    const snap = await getDoc(this.d('handles', h));
    return snap.exists() ? this.profile(snap.data().couple as string) : undefined;
  }

  async discover() {
    const snap = await getDocs(query(this.c('profiles'), where('open', '==', true), orderBy('lastPost', 'desc'), limit(24)));
    const mine = this.me().couple;
    return snap.docs.filter((x) => x.id !== mine).map((x) => this.toProfile(x.id, x.data()));
  }

  /* --------------------------------------------------------- following */

  async following(couple: string): Promise<Following> {
    const mine = this.me().couple;
    const f = await getDocs(query(this.c('follows'), where('from', '==', mine), where('to', '==', couple)));
    return f.empty ? 'no' : f.docs[0].data().ok ? 'yes' : 'asked';
  }

  async follow(to: Profile): Promise<Following> {
    const mine = this.me().couple;
    const target = (await this.profile(to.couple, true)) ?? to;
    await setDoc(this.d('follows', `${mine}_${to.couple}`), { from: mine, to: to.couple, ok: target.open, at: serverTimestamp() });
    await this.note(to.couple, target.open ? 'follow' : 'ask');
    return target.open ? 'yes' : 'asked';
  }

  async unfollow(couple: string) {
    await deleteDoc(this.d('follows', `${this.me().couple}_${couple}`));
    this.postCache.delete(couple);
  }

  private async side(side: 'from' | 'to') {
    const mine = this.me().couple;
    const snap = await getDocs(query(this.c('follows'), where(side, '==', mine)));
    const out = await Promise.all(
      snap.docs.map(async (x) => {
        const v = x.data();
        const profile = await this.profile((side === 'to' ? v.from : v.to) as string).catch(() => undefined);
        return profile && { profile, ok: !!v.ok };
      }),
    );
    return out.filter((x): x is { profile: Profile; ok: boolean } => !!x);
  }
  followers = () => this.side('to');
  followed = () => this.side('from');

  async accept(couple: string) {
    await updateDoc(this.d('follows', `${couple}_${this.me().couple}`), { ok: true });
    await this.note(couple, 'accept').catch(() => {});
  }

  async removeFollower(couple: string) {
    await deleteDoc(this.d('follows', `${couple}_${this.me().couple}`));
  }

  async block(couple: string) {
    const mine = this.me().couple;
    await setDoc(this.d('profiles', mine, 'blocked', couple), { at: serverTimestamp() });
    await Promise.all([deleteDoc(this.d('follows', `${couple}_${mine}`)).catch(() => {}), deleteDoc(this.d('follows', `${mine}_${couple}`)).catch(() => {})]);
    this.postCache.delete(couple);
  }

  /* ------------------------------------------------------------- posts */

  private toPost(couple: string, id: string, v: Record<string, unknown>): Post {
    return { id, couple, by: v.by as Uid, who: (v.who as string) ?? '', t: v.t as Post['t'], media: v.media as Media[], cover: v.cover as Media | undefined, ms: v.ms as number | undefined, text: (v.text as string) ?? '', at: ms(v.at) };
  }

  async posts(couple: string, before?: number) {
    const base = [orderBy('at', 'desc')] as const;
    const q = before ? query(this.c('profiles', couple, 'posts'), ...base, startAfter(Timestamp.fromMillis(before)), limit(12)) : query(this.c('profiles', couple, 'posts'), ...base, limit(12));
    const snap = await getDocs(q);
    return snap.docs.map((x) => this.toPost(couple, x.id, x.data()));
  }

  /** Newest posts from everyone we follow, and our own. Only asks couples whose last post changed. */
  async feed() {
    const mine = await this.profile(this.me().couple, true);
    const others = (await this.followed()).filter((f) => f.ok).map((f) => f.profile);
    const lists = await Promise.all(
      [...(mine ? [mine] : []), ...others].map(async (p) => {
        const last = p.lastPost ?? 0;
        const hit = this.postCache.get(p.couple);
        if (hit && hit.last === last) return hit.list;
        const list = last ? await this.posts(p.couple).catch(() => []) : [];
        this.postCache.set(p.couple, { last, list });
        return list;
      }),
    );
    return lists.flat().sort((a, b) => b.at - a.at);
  }

  private async upload(couple: string, bytes: Uint8Array, ext: string, step: (n: number) => void) {
    const id = `${newId()}_${ext}`;
    const n = Math.max(1, Math.ceil(bytes.length / PIECE));
    for (let i = 0; i < n; i++) {
      const x = bytes.slice(i * PIECE, (i + 1) * PIECE);
      await setDoc(this.d('profiles', couple, 'media', `${id}.${i}`), { by: this.me().uid, i, n, s: serverTimestamp(), x: Bytes.fromUint8Array(x) });
      step(x.length);
    }
    await this.files.write(id, bytes);
    return id;
  }

  post: PiazzaApi['post'] = async (input, onProgress) => {
    const { couple, uid, who } = this.me();
    const total = [...input.media, ...(input.cover ? [input.cover] : [])].reduce((a, m) => a + m.bytes.length, 0);
    let sent = 0;
    const step = (n: number) => onProgress?.(Math.min(0.98, (sent += n) / total));
    const media: Media[] = [];
    for (const m of input.media) media.push(strip({ id: await this.upload(couple, m.bytes, m.ext, step), w: m.w, h: m.h, tiny: m.tiny }));
    const cover = input.cover ? strip({ id: await this.upload(couple, input.cover.bytes, input.cover.ext, step), w: input.cover.w, h: input.cover.h, tiny: input.cover.tiny }) : undefined;
    const id = newId();
    await setDoc(this.d('profiles', couple, 'posts', id), strip({ by: uid, who, t: input.t, media, cover, ms: input.ms, text: input.text.trim(), at: serverTimestamp() }));
    await updateDoc(this.d('profiles', couple), { lastPost: serverTimestamp() });
    this.profiles.delete(couple);
    this.postCache.delete(couple);
    onProgress?.(1);
    return { id, couple, by: uid, who, t: input.t, media, cover, ms: input.ms, text: input.text.trim(), at: Date.now() };
  };

  async place(p: Outgoing, done: KeyValue, onProgress?: (p: number) => void) {
    const { couple, uid, who } = this.me();
    const all = [...p.media, ...(p.cover ? [p.cover] : [])];
    const sizes = await Promise.all(all.map(async (m) => ((await this.files.has(m.id)) ? (await this.files.read(m.id)).length : 0)));
    const total = Math.max(1, sizes.reduce((a, b) => a + b, 0));
    let sent = 0;
    for (const m of all) {
      if (!(await this.files.has(m.id))) continue;
      const bytes = await this.files.read(m.id);
      const n = Math.max(1, Math.ceil(bytes.length / PIECE));
      const key = `posted:${m.id}`;
      for (let i = 0; i < n; i++) {
        const x = bytes.slice(i * PIECE, (i + 1) * PIECE);
        if (i >= Number(done.get(key) ?? 0)) {
          await setDoc(this.d('profiles', couple, 'media', `${m.id}.${i}`), { by: uid, i, n, s: serverTimestamp(), x: Bytes.fromUint8Array(x) }).catch(async (e) => {
            // It had arrived, only the answer got lost: pieces are never written twice.
            if (!(await getDoc(this.d('profiles', couple, 'media', `${m.id}.${i}`)).catch(() => undefined))?.exists()) throw e;
          });
          done.set(key, String(i + 1));
        }
        onProgress?.(Math.min(0.98, (sent += x.length) / total));
      }
    }
    const ref = this.d('profiles', couple, 'posts', p.id);
    await setDoc(ref, strip({ by: uid, who, t: p.t, media: p.media.map(strip), cover: p.cover && strip(p.cover), ms: p.ms, text: p.text.trim(), at: serverTimestamp() })).catch(async (e) => {
      if (!(await getDoc(ref).catch(() => undefined))?.exists()) throw e;
    });
    await updateDoc(this.d('profiles', couple), { lastPost: serverTimestamp() });
    this.profiles.delete(couple);
    this.postCache.delete(couple);
    onProgress?.(1);
  }

  async editPost(id: string, text: string) {
    await updateDoc(this.d('profiles', this.me().couple, 'posts', id), { text: text.trim() });
    this.postCache.delete(this.me().couple);
  }

  async deletePost(p: Post) {
    for (const sub of ['loves', 'comments']) await this.empty('profiles', p.couple, 'posts', p.id, sub);
    for (const m of [...p.media, ...(p.cover ? [p.cover] : [])]) {
      const first = await getDoc(this.d('profiles', p.couple, 'media', `${m.id}.0`)).catch(() => undefined);
      const n = (first?.data()?.n as number) ?? 0;
      for (let i = 0; i < n; i++) await deleteDoc(this.d('profiles', p.couple, 'media', `${m.id}.${i}`));
    }
    await deleteDoc(this.d('profiles', p.couple, 'posts', p.id));
    this.postCache.delete(p.couple);
  }

  private going = new Map<string, Promise<string | undefined>>();
  mediaUri(couple: string, m: Media) {
    let g = this.going.get(m.id);
    if (!g) {
      g = this.fetchMedia(couple, m.id).finally(() => this.going.delete(m.id));
      this.going.set(m.id, g);
    }
    return g;
  }

  private async fetchMedia(couple: string, id: string) {
    if (await this.files.has(id)) return this.files.uri(id);
    const parts: Uint8Array[] = [];
    let n = 1;
    for (let i = 0; i < n; i++) {
      const snap = await getDoc(this.d('profiles', couple, 'media', `${id}.${i}`));
      if (!snap.exists()) return undefined;
      n = snap.data().n as number;
      parts.push((snap.data().x as Bytes).toUint8Array());
    }
    const out = new Uint8Array(parts.reduce((a, b) => a + b.length, 0));
    let at = 0;
    for (const p of parts) {
      out.set(p, at);
      at += p.length;
    }
    await this.files.write(id, out);
    return this.files.uri(id);
  }

  /* --------------------------------------------------- loves, comments */

  async loves(p: Post) {
    const [count, mine] = await Promise.all([
      getCountFromServer(this.c('profiles', p.couple, 'posts', p.id, 'loves')),
      getDoc(this.d('profiles', p.couple, 'posts', p.id, 'loves', this.me().uid)),
    ]);
    return { n: count.data().count, mine: mine.exists() };
  }

  async love(p: Post, on: boolean) {
    const ref = this.d('profiles', p.couple, 'posts', p.id, 'loves', this.me().uid);
    if (!on) return deleteDoc(ref);
    await setDoc(ref, { by: this.me().uid, c: this.me().couple, at: serverTimestamp() });
    await this.note(p.couple, 'love', p.id);
  }

  async comments(p: Post) {
    const snap = await getDocs(query(this.c('profiles', p.couple, 'posts', p.id, 'comments'), orderBy('at'), limit(100)));
    const list: Comment[] = snap.docs.map((x) => ({ id: x.id, ...(x.data() as Omit<Comment, 'id' | 'at'>), at: ms(x.data().at) }));
    // A comment only carries the otter. The photo, if there is one, is asked for once per couple.
    const faces = new Map<string, string | undefined>();
    await Promise.all([...new Set(list.map((c) => c.c))].map(async (c) => (await this.profile(c).catch(() => undefined))?.looks.forEach((l) => l.by && faces.set(l.by, l.face))));
    return list.map((c) => ({ ...c, look: { ...c.look, face: faces.get(c.by) } }));
  }

  async comment(p: Post, text: string): Promise<Comment> {
    const { uid, couple, who, look, looks } = this.me();
    const id = newId();
    const v = { by: uid, c: couple, who, look, text: text.trim().slice(0, 300) };
    await setDoc(this.d('profiles', p.couple, 'posts', p.id, 'comments', id), { ...v, at: serverTimestamp() });
    await this.note(p.couple, 'comment', p.id, v.text);
    return { id, ...v, look: { ...look, face: looks.find((l) => l.by === uid)?.face }, at: Date.now() };
  }

  uncomment(p: Post, id: string) {
    return deleteDoc(this.d('profiles', p.couple, 'posts', p.id, 'comments', id));
  }

  /* ---------------------------------------------------------- activity */

  private async note(to: string, k: Activity['k'], post?: string, text?: string) {
    const { uid, couple, name, looks } = this.me();
    if (to === couple) return;
    await setDoc(this.d('profiles', to, 'activity', newId()), strip({ k, from: couple, by: uid, who: name, looks: looks.map(({ coat, wear, dye }) => ({ coat, wear, dye })), post, text: text?.slice(0, 120), at: serverTimestamp() })).catch(() => {});
  }

  onActivity(f: (list: Activity[]) => void) {
    return onSnapshot(
      query(this.c('profiles', this.me().couple, 'activity'), orderBy('at', 'desc'), limit(60)),
      (snap) => f(snap.docs.map((x) => ({ id: x.id, ...(x.data() as Omit<Activity, 'id' | 'at'>), at: ms(x.data().at) }))),
      () => {},
    );
  }

  async report(couple: string, post: string | undefined, comment: string | undefined, why: string) {
    await setDoc(this.d('reports', newId()), strip({ by: this.me().uid, couple, post, comment, why: why.slice(0, 300), at: serverTimestamp() }));
  }
}
