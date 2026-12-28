/** The app's one set of data objects, and the hooks screens use to read them. */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';

import { AMORE } from '@/config/brand';
import { dayOf } from '@/lib/dates';

import { phoneAes } from './aes';
import { Blobs } from './blobs';
import { openCloud } from './cloud';
import { PhoneDb } from './db';
import { bytesOf, files } from './files';
import { Gifts } from './gifts';
import { kv } from './kv';
import { Outbox } from './outbox';
import { Live } from './live';
import { DEFAULT_ME, DEFAULT_THEM, inPublic, type Look, type Pic } from './look';
import { Piazza, type PiazzaApi, type PiazzaIdentity } from './piazza';
import { secrets } from './secrets';
import { Session } from './session';
import { Store } from './store';
import type { Doc, Kind, Uid } from './types';

export const store = new Store(new PhoneDb());
export const blobs = new Blobs(files, phoneAes, kv);
export const live = new Live();
export const gifts = new Gifts(store, kv);
export const cloud = openCloud();
export const session = new Session({ store, blobs, live, gifts, aes: phoneAes, kv, secrets, cloud });
export { bytesOf, files, kv };
export { AMORE };
store.onRemote((docs) => {
  if (docs.some((d) => d.k === 'msg' && d.by !== store.me && !d.gone)) live.arrived();
});

/* --------------------------------------------------------------- hooks */

export const useSession = () => useSyncExternalStore(session.subscribe, () => session.state, () => session.state);

/**
 * With an account, but with nobody: before somebody has taken the seat, and after a break-up. Then there is
 * no house to walk around in all by oneself, only the first page. Without a server there never is anybody.
 */
export const useAlone = () => {
  const { status, demo, couple } = useSession();
  return status === 'in' && !demo && !couple && session.hasCloud;
};

/**
 * Whether anybody can see a page. The rooms stay where they are when the chat opens over them, or
 * when you go next door. Without this, every message and every sign of life would redraw them back
 * there, just when the phone is busy with what you are writing.
 */
export class Sight {
  seen = true;
  private subs = new Set<() => void>();
  subscribe = (f: () => void) => {
    this.subs.add(f);
    return () => {
      this.subs.delete(f);
    };
  };
  set(seen: boolean) {
    if (seen === this.seen) return;
    this.seen = seen;
    if (seen) this.subs.forEach((f) => f());
  }
}
/** Given by `features/Room.tsx`. Everywhere else things are always up to date. */
export const InSight = createContext<Sight | undefined>(undefined);

/** Reads something that changes. Out of sight it stays as it was, and is read afresh in the moment the page is in front again. */
function useKnown<T>(sub: (f: () => void) => () => void, get: () => T): T {
  const sight = useContext(InSight);
  const last = useRef<{ get: () => T; v: T }>(undefined);
  const hear = useCallback((f: () => void) => {
    const stops = [sub(f), sight?.subscribe(f)];
    return () => stops.forEach((stop) => stop?.());
  }, [sight, sub]);
  const read = useCallback(() => {
    // Whoever asks for something new gets an answer, seen or not.
    if (sight?.seen !== false || last.current?.get !== get) last.current = { get, v: get() };
    return last.current.v;
  }, [get, sight]);
  return useSyncExternalStore(hear, read, read);
}

export function useList<K extends Kind>(kind: K): Doc<K>[] {
  const sub = useCallback((f: () => void) => store.subscribe(kind, f), [kind]);
  const get = useCallback(() => store.list(kind), [kind]);
  return useKnown(sub, get);
}

export function useDoc<K extends Kind>(kind: K, id: string | undefined): Doc<K> | undefined {
  const sub = useCallback((f: () => void) => store.subscribe(kind, f), [kind]);
  const get = useCallback(() => (id ? store.get<K>(id) : undefined), [id]);
  return useKnown(sub, get);
}

/** Which of a kind have not reached the server yet. */
export function useWaiting(kind: Kind): ReadonlySet<string> {
  const sub = useCallback((f: () => void) => store.subscribe(kind, f), [kind]);
  const get = useCallback(() => store.waiting(kind), [kind]);
  return useSyncExternalStore(sub, get, get);
}
/** Which photos and voices are still on their way up. */
export const useUploading = () => useSyncExternalStore(blobs.onUnsent, blobs.unsent, blobs.unsent);

export interface Someone {
  uid: Uid | undefined;
  name: string;
  look: Look;
  /** Their photo, if they chose one. */
  face?: Pic;
  birthday?: string;
  /** False while the seat next to you is still empty. */
  here: boolean;
}

/** The same two people, for code that runs without a screen: widgets, notifications, the background. */
export const meNow = (): Someone => {
  const { uid } = session.state;
  const d = uid ? store.get<'person'>(`person:${uid}`)?.d : undefined;
  return { uid, name: d?.name || 'You', look: d?.look ?? DEFAULT_ME, face: d?.face, birthday: d?.birthday, here: true };
};
export const themNow = (): Someone => {
  const { uid, couple } = session.state;
  const d = couple ? store.get<'person'>(`person:${couple.them}`)?.d : undefined;
  const nick = uid ? store.get<'nick'>(`nick:${uid}`)?.d.name : undefined;
  return { uid: couple?.them, name: nick || d?.name || AMORE, look: d?.look ?? DEFAULT_THEM, face: d?.face, birthday: d?.birthday, here: !!couple };
};

export function useMe(): Someone {
  const { uid } = useSession();
  const d = useDoc('person', uid && `person:${uid}`)?.d;
  return useMemo(() => ({ uid, name: d?.name || 'You', look: d?.look ?? DEFAULT_ME, face: d?.face, birthday: d?.birthday, here: true }), [d, uid]);
}

/** Your person. Their own name once they join, or whatever you call them. */
export function useThem(): Someone {
  const { uid, couple } = useSession();
  const d = useDoc('person', couple && `person:${couple.them}`)?.d;
  const nick = useDoc('nick', uid && `nick:${uid}`)?.d.name;
  return useMemo(
    () => ({ uid: couple?.them, name: nick || d?.name || AMORE, look: d?.look ?? DEFAULT_THEM, face: d?.face, birthday: d?.birthday, here: !!couple }),
    [couple, d, nick],
  );
}

/** Rewrites my page. Whatever is not named stays. */
export function setMe(patch: Partial<Doc<'person'>['d']>) {
  const { uid } = session.state;
  if (!uid) return;
  const old = store.get<'person'>(`person:${uid}`)?.d;
  store.put('person', { name: '', look: DEFAULT_ME, ...old, ...patch }, { id: `person:${uid}` });
}

export const useHome = () => useDoc('home', 'home')?.d;
export const setHome = (patch: Partial<Doc<'home'>['d']>) =>
  store.get('home') ? store.edit<'home'>('home', patch) : store.put('home', patch, { id: 'home' });

let liveVersion = 0;
live.subscribe(() => liveVersion++);
const version = () => liveVersion;
export function useLive() {
  useKnown(live.subscribe, version);
  return { mine: live.mine, theirs: live.theirs, online: live.online, writing: live.writing };
}
/** One answer out of all that. Whoever only wants to know this is not bothered by the rest, and something of the rest changes with every letter. */
export const useLiveIs = <T extends string | number | boolean | undefined>(what: (l: Pick<Live, 'mine' | 'theirs' | 'online' | 'writing'>) => T): T => useSyncExternalStore(live.subscribe, () => what(live), () => what(live));

/** Local path for a photo, voice note or drawing. Downloads it if needed. */
export function useBlob(id: string | undefined): string | undefined {
  const [uri, setUri] = useState<string>();
  useEffect(() => {
    let on = true;
    setUri(undefined);
    if (!id) return;
    if (/^(https?|file|data|blob|asset):|^\//.test(id)) setUri(id);
    else void blobs.uri(id).then((u) => on && setUri(u));
    return () => {
      on = false;
    };
  }, [id]);
  return uri;
}

/** Today's date, and it changes at midnight without reopening the app. */
export function useToday() {
  const [day, setDay] = useState(dayOf());
  useEffect(() => {
    const t = setInterval(() => setDay(dayOf()), 30_000);
    return () => clearInterval(t);
  }, []);
  return day;
}

/* -------------------------------------------------------------- piazza */

let piazzaReal: Piazza | undefined;
let piazzaDemo: PiazzaApi | undefined;
export const setDemoPiazza = (api: PiazzaApi | undefined) => {
  piazzaDemo = api;
};

export function identity(): PiazzaIdentity {
  const { uid = '', couple } = session.state;
  const me = store.get<'person'>(`person:${uid}`)?.d;
  const them = couple && store.get<'person'>(`person:${couple.them}`)?.d;
  // Same order on both phones, so the couple's name never flips around.
  const pair = [
    { uid, name: me?.name ?? '', look: inPublic(uid, me?.look ?? DEFAULT_ME, me?.face) },
    { uid: couple?.them ?? '', name: them?.name ?? '', look: inPublic(couple?.them ?? '', them?.look ?? DEFAULT_THEM, them?.face) },
  ].sort((a, b) => (a.uid < b.uid ? -1 : 1));
  return { uid, couple: couple?.id ?? '', who: me?.name ?? '', look: me?.look ?? DEFAULT_ME, name: pair.map((p) => p.name).filter(Boolean).join(' & '), looks: pair.map((p) => p.look) };
}

/** The Piazza needs a couple and a connection. Undefined otherwise. */
export function piazza(): PiazzaApi | undefined {
  if (session.state.demo) return piazzaDemo;
  if (!cloud || !session.state.couple || session.state.local) return undefined;
  piazzaReal ??= new Piazza(cloud.fs, files, identity);
  return piazzaReal;
}
export const outbox = new Outbox(kv, files, piazza, () => session.state.couple?.id ?? '');
export const useOutbox = () => useSyncExternalStore(outbox.subscribe, outbox.list, outbox.list);
session.takeDown = async (couple) => {
  if (cloud) await (piazzaReal ??= new Piazza(cloud.fs, files, identity)).takeDown(couple);
};
