/** One game, live on both phones. */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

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
 *
 * On some boards a move takes its time: something rolls, walks or flies. Such a board says itself when
 * everything lies still (`rest`), and `rested` is how many have come so far. A move counts as running from the
 * first picture on. If the board had to say when it begins, that picture would already have said "Your turn".
 */
export function useReplay(id: string, moves: Playing['moves'], awake: boolean, { pace, slow = false, loose = false, rolls = false }: { /** How long one move is shown. */ pace: number; /** The board says when a move is over. */ slow?: boolean; /** My own moves do not keep me from the next one. */ loose?: boolean; /** Something runs that is not a move yet: nothing new comes until it is one. */ rolls?: boolean }) {
  // `page:` is forgotten when somebody signs out.
  const place = `page:seen:${id}`;
  const all = moves.length;
  const [upTo, setUpTo] = useState(() => Math.min(all, Number(kv.get(place) ?? (moves.some((m) => m.by === store.me) ? all : 0))));
  const before = useRef(all);
  const first = useRef(true);
  // One more than I have seen, and it came just now: show it right away.
  /** I was away, and there was more than one can see at a glance. */
  const [missed, setMissed] = useState(all > upTo);
  const [rested, setRested] = useState(upTo);
  const last = Math.min(upTo, all);
  const still = !rolls && (!slow || rested >= last || (loose && moves[last - 1]?.by === store.me));
  const live = awake && still && all - upTo === 1 && before.current === upTo && !first.current;
  const shown = live ? all : last;
  const now = useRef(shown);
  now.current = shown;
  const rest = useCallback(() => setRested(now.current), []);
  // Nobody may ever sit in front of a board that has forgotten to say so.
  useEffect(() => {
    if (!slow || rested >= shown) return;
    const f = setTimeout(rest, 12_000);
    return () => clearTimeout(f);
  }, [rest, rested, shown, slow]);
  useEffect(() => {
    if (!still) return;
    before.current = all;
    if (!awake) setMissed(true);
    else if (shown >= all) setMissed(false);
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
  }, [all, awake, pace, place, shown, still, upTo]);
  return { shown, catchingUp: shown < all, missed: missed && shown < all, rested: slow ? Math.min(rested, shown) : shown, rest };
}

/** Hand cricket: how many balls I have seen already. Whoever comes back sees at least the last one once more. */
export const ballsSeen = (id: string, mine: number, theirs: number) => {
  const both = Math.min(mine, theirs);
  return Math.min(both, Number(kv.get(`page:seen:${id}`) ?? (mine > theirs ? both : Math.max(0, both - 1))));
};
