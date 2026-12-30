/**
 * What comes from the other person while I am here: a kiss lands on my otter, a
 * message knocks, a mood is told. And what I missed, said once, when I come back.
 */
import { router, usePathname } from 'expo-router';
import { useEffect, useRef } from 'react';
import { useWindowDimensions } from 'react-native';

import { VERSION } from '@/config/version';
import { openWhen } from '@/content/letters';
import { moodOf } from '@/content/moods';
import { questionFor } from '@/content/questions';
import { touchOf } from '@/content/touches';
import { kv, live, session, store, useSession, useThem } from '@/data';
import type { AnyDoc, TouchKind } from '@/data/types';
import { gist } from '@/features/chat/rows';
import { toChat } from '@/features/chat/warm';
import { FACES } from '@/features/home/casting';
import { openAnswer } from '@/features/home/sheets';
import { feel } from '@/feel';
import { dayOf } from '@/lib/dates';
import { burst } from '@/paper/Burst';
import type { KeepName } from '@/paper/keep';
import { slip } from '@/paper/Over';
import { useOpen } from '@/scene/clock';

import { said, tally } from './tally';

/** Older than this and it is not news any more, only history that has just been synced. */
const NEWS = 90_000;
/** Written anew under the old name, or, like a photo, chosen a while before it could be sent. */
const NEW_AGAIN = new Set<AnyDoc['k']>(['mood', 'answer', 'pinned', 'msg', 'glance']);
const SEEN = 'touched';

/** Home listens here, so my own otter can feel it. */
const subs = new Set<(k: TouchKind, n: number) => void>();
export const onTouched = (f: (k: TouchKind, n: number) => void) => {
  subs.add(f);
  return () => {
    subs.delete(f);
  };
};

export function useArrivals() {
  const { status, demo, uid } = useSession();
  const them = useThem();
  const path = usePathname();
  const { width, height } = useWindowDimensions();
  const open = useOpen();
  const at = useRef({ path, them, width, height });
  at.current = { path, them, width, height };
  const { here } = them;

  // "Here now" on the other phone, and gone again the moment this one is put away.
  useEffect(() => {
    if (status !== 'in' || !here) return;
    live.set({ on: open, tz: -new Date().getTimezoneOffset(), v: VERSION }, true);
  }, [here, open, status]);

  useEffect(() => {
    if (status !== 'in' || !here) return;
    let kinds: TouchKind[] = [];
    let timer: ReturnType<typeof setTimeout> | undefined;
    const face = (f?: object) => ({ ...at.current.them.look, eyes: 'happy', mouth: 'w', blush: 1, ...f }) as const;
    const tellTouches = (missed = false) => {
      const all = tally(kinds);
      kinds = [];
      if (!all.length) return;
      const { them: who, width: w, height: h, path: p } = at.current;
      const [first, ...rest] = all;
      const t = touchOf(first.k);
      kv.set(SEEN, String(Date.now()));
      if (first.k === 'kiss') feel.kiss();
      else feel.pop();
      if (!missed) subs.forEach((f) => f(first.k, first.n));
      // At a game it flies over the table instead (games/Seats).
      if (!missed && p.startsWith('/play/')) return;
      if (p !== '/' || missed) burst({ kind: 'hearts', x: w / 2, y: h * 0.24, n: Math.min(14, 5 + first.n * 2) });
      slip({ keep: t?.keep as KeepName | undefined, title: `${who.name} ${said(first)}`, body: [missed ? 'While you were away.' : '', rest.length ? `And ${rest.map(said).join(', and ')}.` : ''].filter(Boolean).join(' ') || undefined, ms: missed ? 6000 : 3000 });
    };

    // While the phone was in a pocket.
    const since = Number(kv.get(SEEN) ?? 0);
    const back = setTimeout(() => {
      if (!since) return kv.set(SEEN, String(Date.now()));
      kinds = store.list('touch').filter((d) => d.by !== uid && d.at > since && Date.now() - d.at > 5000).map((d) => d.d.k);
      tellTouches(true);
    }, 3500);

    const hear = (docs: AnyDoc[]) => {
      for (const d of docs) {
        const { path: p, them: who } = at.current;
        if (d.by === store.me || d.gone || Date.now() - Math.max(d.at, NEW_AGAIN.has(d.k) ? d.up : 0) > NEWS) continue;
        const name = who.name;
        if (d.k === 'touch') {
          kinds.push(d.d.k);
          clearTimeout(timer);
          timer = setTimeout(tellTouches, 420);
        } else if (d.k === 'msg' && p !== '/chat') {
          feel.receive();
          slip({ cast: face(d.d.t === 'sticker' ? FACES[d.d.sticker ?? ''] : undefined), title: name, body: gist(d), onPress: () => toChat(), ms: 4200 });
        } else if (d.k === 'mood') {
          const m = moodOf(d.d.m);
          if (m) slip({ cast: face(FACES[m.id]), title: `${name} ${m.is}`, body: d.d.note, ms: 4600 });
        } else if (d.k === 'pinned') {
          feel.paper();
          slip({ cast: face({ blush: 2 }), title: `${name} left you a note`, body: d.d.text ?? 'A drawing. It lies on your Home page.', onPress: () => router.navigate('/'), ms: 5000 });
        } else if (d.k === 'answer') {
          const q = questionFor(dayOf(), session.state.couple?.id ?? 'solo');
          if (d.d.q === q.id) slip({ keep: 'bottle', title: `${name} has answered`, body: store.get(`answer:${q.id}:${store.me}`) ? 'Both are open now.' : 'Yours opens them both.', onPress: () => openAnswer(q), ms: 5200 });
        } else if (d.k === 'letter') {
          feel.paper();
          slip({ keep: 'letter', title: `A letter from ${name}`, body: d.d.when.t === 'open' ? `Open when ${openWhen(d.d.when.tag)}.` : 'It lies in the album, sealed.', onPress: () => router.navigate('/memories'), ms: 6000 });
        } else if (d.k === 'opened') {
          slip({ keep: 'letter', title: `${name} broke the seal`, body: 'Your letter is being read right now.', ms: 5000 });
        } else if (d.k === 'memory') {
          slip({ keep: 'camera', title: `${name} taped something down`, body: d.d.title ?? 'Something new in the album.', onPress: () => router.navigate('/memories'), ms: 5000 });
        } else if (d.k === 'glance' && d.d.day === dayOf()) {
          feel.paper();
          slip({ cast: face({ eyes: 'sparkle' }), title: `${name} shows you what they see`, body: store.get(`glance:${dayOf()}:${store.me}`) ? 'Both photos lie open on your Home page.' : 'It lies on your Home page, under a cloth. Yours takes it off.', onPress: () => router.navigate('/'), ms: 5600 });
        } else if (d.k === 'event' && Date.now() - d.at < NEWS) {
          slip({ keep: 'proud', title: `${name} wrote down a date`, body: d.d.title });
        }
      }
    };
    const a = store.onRemote(hear);
    // The pretend partner lives in the same phone.
    const b = demo ? store.onLocal((d) => d.by !== store.me && hear([d])) : undefined;
    return () => {
      a();
      b?.();
      clearTimeout(timer);
      clearTimeout(back);
    };
  }, [demo, here, status, uid]);
}
