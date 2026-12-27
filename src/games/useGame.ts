/** One game, live on both phones. */
import { useCallback, useMemo } from 'react';

import type { GameId } from '@/content/games';
import { store, useDoc, useList, useMe, useSession, useThem } from '@/data';
import type { Doc, Uid } from '@/data/types';

import { Four, Pairs, Quilt, replay } from './rules';

export type GameDoc = Doc<'game'>;
export const startGame = (g: GameId, first: Uid) => store.put('game', { g, setup: { first, seed: Math.floor(Math.random() * 2 ** 31) } }).id;

export function useGame(id: string) {
  const { uid = '' } = useSession();
  const me = useMe();
  const them = useThem();
  const game = useDoc('game', id);
  const all = useList('move');
  const moves = useMemo(() => all.filter((m) => m.d.game === id).sort((a, b) => a.d.n - b.d.n), [all, id]);
  // Always the same order on both phones: the one who began sits first.
  const who = useMemo(() => {
    const first = game?.d.setup.first ?? uid;
    const second = first === uid ? them.uid ?? 'nobody' : uid;
    return [first, second] as const;
  }, [game?.d.setup.first, them.uid, uid]);
  const play = useCallback((v: unknown, own = false) => {
    const n = store.list('move').filter((m) => m.d.game === id).length;
    store.put('move', { game: id, n, v }, { id: own ? `move:${id}:${uid}` : `move:${id}:${n}` });
  }, [id, uid]);
  const end = useCallback((over: NonNullable<GameDoc['d']['over']>) => {
    const g = store.get<'game'>(id);
    if (g && !g.d.over) store.edit<'game'>(id, { over });
  }, [id]);
  return { uid, me, them, game, moves, who, play, end };
}
export type Playing = ReturnType<typeof useGame>;

/** Whose move is it? For the list of games that are going on. */
export function waitingFor(g: GameDoc, moves: Doc<'move'>[], uid: Uid, them: Uid | undefined): 'me' | 'them' | 'over' {
  if (g.d.over) return 'over';
  const mine = moves.filter((m) => m.d.game === g.id);
  if (g.d.g === 'know') return mine.some((m) => m.by === uid) ? 'them' : 'me';
  if (g.d.g === 'draw') return mine.length ? (g.d.setup.first === uid ? 'them' : 'me') : g.d.setup.first === uid ? 'me' : 'them';
  const t = tableOf(g, mine, uid, them);
  return t.over ? 'over' : t.turn === uid ? 'me' : 'them';
}

export function tableOf(g: GameDoc, moves: Doc<'move'>[], uid: Uid, them: Uid | undefined) {
  const first = g.d.setup.first;
  const who = [first, first === uid ? them ?? 'nobody' : uid] as const;
  const list = [...moves].sort((a, b) => a.d.n - b.d.n).map((m) => ({ by: m.by, v: m.d.v as never }));
  switch (g.d.g) {
    case 'four': return replay(new Four(who, first), list);
    case 'pairs': return replay(new Pairs(who, first, g.d.setup.seed), list);
    default: return replay(new Quilt(who, first), list);
  }
}
