/**
 * What the newest version has brought. Everybody who was here before it is told once, by itself, and finds it
 * again in their room (features/news). Whoever begins with this version hears nothing: to them everything is new.
 *
 * With every version that people will notice: change this, and the page in features/news/Page.tsx with it.
 */
import type { Day } from '@/data/types';

import type { GameId } from './games';

export const NEWS: { v: string; day: Day; games: GameId[] } = {
  v: '1.1',
  /** The day it came out. Couples from before that day are told, also on a new phone. */
  day: '2026-12-30',
  /** They wear a little flag on the shelf until they have been opened once. An app older than `v` does not have them. */
  games: ['carrom', 'cricket', 'boats', 'ludo', 'tug', 'fold'],
};
/** After so many days it is not new any more. */
export const NEW_FOR = 45;
