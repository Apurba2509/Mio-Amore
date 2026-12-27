/** The Piazza as the screens see it: what is there now, and a way to ask again. */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { kv, outbox, piazza, session, useOutbox, useSession } from '@/data';
import type { Activity, Media, PiazzaApi, Post, Profile } from '@/data/piazza';

export function useApi(): PiazzaApi | undefined {
  const { couple, demo, local, status } = useSession();
  // Which one it is depends only on these.
  void [couple?.id, demo, local, status];
  return piazza();
}

const kept = <T,>(name?: string): T | undefined => {
  try {
    return name ? (JSON.parse(kv.get(`page:${name}`) ?? 'null') ?? undefined) : undefined;
  } catch {
    return undefined;
  }
};

/**
 * Ask once, keep the last answer while asking again. With a name, the answer is
 * also kept on the phone, so the page opens with it next time, without a wait.
 */
export function useAsked<T>(ask: (() => Promise<T>) | undefined, deps: unknown[], name?: string) {
  const [data, setData] = useState<T | undefined>(() => kept<T>(name));
  const [state, setState] = useState<'asking' | 'ok' | 'failed'>('asking');
  const n = useRef(0);
  const again = useCallback(async () => {
    if (!ask) return;
    const me = ++n.current;
    setState('asking');
    try {
      const v = await ask();
      if (me === n.current) {
        setData(v);
        setState('ok');
        if (name) kv.set(`page:${name}`, JSON.stringify(v));
      }
    } catch {
      if (me === n.current) setState('failed');
    }
    // The caller says what the question depends on.
    // eslint-disable-next-line react-hooks/exhaustive-deps, react-hooks/use-memo
  }, deps);
  useEffect(() => {
    void again();
  }, [again]);
  return { data, state, again, setData };
}

let mine: { couple: string; p?: Profile; /** From last time. Good to show, but still to be asked for. */ old?: boolean } | undefined;
const subs = new Set<() => void>();
/** What we knew last time, if we know nothing newer. */
function recall(couple: string | undefined) {
  if (couple && mine?.couple !== couple) {
    const p = kept<Profile>(page(couple, 'me'));
    if (p) mine = { couple, p, old: true };
  }
  return mine?.couple === couple;
}

/** Our own page. Asked for once, and again whenever we change it. */
export function useMyProfile() {
  const api = useApi();
  const { couple } = useSession();
  const [, bump] = useState(0);
  const [state, setState] = useState<'asking' | 'ok' | 'failed'>(() => (recall(couple?.id) ? 'ok' : 'asking'));
  useEffect(() => {
    const f = () => bump((x) => x + 1);
    subs.add(f);
    return () => {
      subs.delete(f);
    };
  }, []);
  const ask = useCallback(() => {
    if (!api || !couple) return Promise.resolve();
    return api.myProfile().then((p) => {
      mine = { couple: couple.id, p };
      // So the closed app knows whether there is a window to look at.
      kv.set('has-window', p ? '1' : '');
      const name = page(couple.id, 'me');
      if (name) kv.set(`page:${name}`, JSON.stringify(p ?? null));
      setState('ok');
      subs.forEach((f) => f());
      if (p) void outbox.run();
    }, () => setState('failed'));
  }, [api, couple]);
  useEffect(() => {
    if (mine?.couple !== couple?.id || mine?.old) void ask();
  }, [ask, couple?.id]);
  return { profile: mine?.couple === couple?.id ? mine?.p : undefined, state, again: ask };
}

/** Where a picture or film lies, as soon as it is on this phone. */
export function useMedia(couple: string, m: Media | undefined) {
  const api = useApi();
  const [uri, setUri] = useState<string | number>();
  useEffect(() => {
    let on = true;
    setUri(undefined);
    if (m && api) void api.mediaUri(couple, m).then((u) => on && setUri(u)).catch(() => {});
    return () => {
      on = false;
    };
    // A picture never changes. Its name says it all.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [api, couple, m?.id]);
  return uri;
}

/** The pretend couple starts over every time, so nothing of theirs is kept. */
const page = (couple: string | undefined, name: string) => (couple && !session.state.demo ? `${couple}:${name}` : undefined);

/** The couples behind these posts, by their id. */
export function usePeople(ids: string[]) {
  const api = useApi();
  const { couple } = useSession();
  const { data } = useAsked(api && ids.length ? async () => (await Promise.all(ids.map((c) => api.profile(c).catch(() => undefined)))).filter((p): p is Profile => !!p) : undefined, [api, ids.join()], page(couple?.id, 'people'));
  return useMemo(() => new Map(data?.map((p) => [p.couple, p])), [data]);
}

export type Shown = Post & { /** Still on its way: how much has left, 0..1. */ leaving?: number };

/** Everybody we follow, and ourselves. What we just posted is on top before it has even left. */
export function useFeed() {
  const api = useApi();
  const { couple, uid } = useSession();
  const { data, state, again, setData } = useAsked(api && (() => api.feed()), [api, couple?.id], page(couple?.id, 'feed'));
  const waiting = useOutbox();
  // It has arrived: from now on it is a post like any other. Asked again quietly, for its real time.
  useEffect(() => outbox.onDone((p) => {
    setData((d) => [{ ...p, couple: couple?.id ?? '', who: '' }, ...(d ?? [])]);
    void again();
  }), [again, couple?.id, setData]);
  const own: Shown[] = waiting.filter((w) => !data?.some((p) => p.id === w.id)).map((w) => ({ ...w, couple: couple?.id ?? '', by: w.by ?? uid ?? '', who: '', leaving: outbox.part(w.id) })).reverse();
  return { posts: data ? [...own, ...data] : own.length ? own : undefined, state, again, remove: (id: string) => setData((d) => d?.filter((p) => p.id !== id)) };
}

export function useActivity() {
  const api = useApi();
  const { profile } = useMyProfile();
  const [list, setList] = useState<Activity[]>([]);
  useEffect(() => (api && profile ? api.onActivity(setList) : undefined), [api, profile]);
  return list;
}
