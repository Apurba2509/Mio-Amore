/** One game, live on both phones. */
import { useEffect, useMemo, useRef, useState } from 'react';

import type { GameId } from '@/content/games';
import { kv, store, useDoc, useList, useMe, useSession, useThem } from '@/data';
import type { Uid } from '@/data/types';

import * as write from './moves';
import type { GameDoc } from './table';

export const startGame = (g: GameId, first: Uid) => write.start(store, g, first);

export function useGame(id: string) {
  const { uid = '' } = useSession();
  const me = useMe();
  const them = useThem();
  const game = useDoc('game', id);
  const all = useList('move');
  const moves = useMemo(() => write.movesOf(all, id), [all, id]);
  // Always the same order on both phones: the one who began sits first.
  const who = useMemo(() => {
    const first = game?.d.setup.first ?? uid;
    const second = first === uid ? them.uid ?? 'nobody' : uid;
    return [first, second] as const;
  }, [game?.d.setup.first, them.uid, uid]);
  const pen = useMemo(() => ({
    play: (v: unknown, own = false) => void (own ? write.playOwn : write.play)(store, id, v),
    tell: (v: unknown) => void write.tell(store, id, v),
    sketch: (v: unknown) => void write.sketch(store, id, v),
    end: (over: NonNullable<GameDoc['d']['over']>) => write.end(store, id, over),
  }), [id]);
  return { uid, me, them, game, moves, who, ...pen };
}
export type Playing = ReturnType<typeof useGame>;

/**
 * What happened while I was away is played again, one move after the other. In a game of memory
 * that is only fair, and in the others it is nicer than a board that suddenly looks different.
 * A move that comes while I am looking, or that I make myself, is there at once.
 */
export function useReplay(id: string, moves: Playing['moves'], awake: boolean, /** How long one move is shown. */ pace: number) {
  // `page:` is forgotten when somebody signs out.
  const place = `page:seen:${id}`;
  const all = moves.length;
  const [upTo, setUpTo] = useState(() => Math.min(all, Number(kv.get(place) ?? (moves.some((m) => m.by === store.me) ? all : 0))));
  const before = useRef(all);
  const first = useRef(true);
  // One more than I have seen, and it came just now: show it right away.
  const live = awake && all - upTo === 1 && before.current === upTo && !first.current;
  const shown = live ? all : Math.min(upTo, all);
  useEffect(() => {
    before.current = all;
    if (!awake || shown >= all) {
      first.current = false;
      if (shown !== upTo) setUpTo(shown);
      if (all) kv.set(place, String(shown));
      return;
    }
    const f = setTimeout(() => {
      first.current = false;
      setUpTo(shown + 1);
    }, first.current ? 700 : pace);
    return () => clearTimeout(f);
  }, [all, awake, pace, place, shown, upTo]);
  return { shown, catchingUp: shown < all };
}
