/** The games that are lying open, the one that waits for you first. */
import { type GameId, gameOf } from '@/content/games';
import type { Doc, Uid } from '@/data/types';

import { waitingFor } from './table';

export interface Going {
  g: Doc<'game'>;
  id: GameId;
  who: 'me' | 'them';
  /** When something last happened in it. */
  at: number;
}

export function goingOn(games: Doc<'game'>[], moves: Doc<'move'>[], uid: Uid, them: Uid | undefined): Going[] {
  const last = new Map<string, number>();
  for (const m of moves) last.set(m.d.game, Math.max(last.get(m.d.game) ?? 0, m.at, m.up));
  return games
    .filter((g) => !g.d.over && gameOf(g.d.g))
    .map((g) => ({ g, id: g.d.g as GameId, who: waitingFor(g, moves, uid, them), at: Math.max(g.at, last.get(g.id) ?? 0) }))
    .filter((x): x is Going => x.who !== 'over')
    .sort((a, b) => Number(b.who === 'me') - Number(a.who === 'me') || b.at - a.at);
}
