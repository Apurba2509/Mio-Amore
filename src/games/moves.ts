/**
 * Everything two phones write down while they play, and in which order it is read. No screen in
 * here, so the tests use exactly this with two real accounts (tests/cloud/games.test.ts).
 *
 * Who may write what, so that nothing is ever lost when both do it at once:
 * - in turns: `move:<game>:<n>`. Only one of you can be on turn, so a place has one writer.
 * - each on their own sheet: `move:<game>:<person>`. One writer, as often as they like.
 * - a drawing: `move:<game>:0`. Only the one who draws writes it.
 * - what is said and guessed: a page of its own every time.
 */
import type { Store } from '@/data/store';
import type { Doc, Uid } from '@/data/types';

import type { End } from './rules';

type Move = Doc<'move'>;
export const movesOf = (all: Move[], game: string): Move[] => all.filter((m) => m.d.game === game).sort((a, b) => a.d.n - b.d.n || a.at - b.at || (a.id < b.id ? -1 : 1));
const count = (store: Store, game: string) => store.list('move').filter((m) => m.d.game === game).length;

/** The next move, when we take turns. */
export const play = (store: Store, game: string, v: unknown) => {
  const n = count(store, game);
  return store.put('move', { game, n, v }, { id: `move:${game}:${n}` });
};
/** My own sheet, written again and again. */
export const playOwn = (store: Store, game: string, v: unknown) => store.put('move', { game, n: count(store, game), v }, { id: `move:${game}:${store.me}` });
/** The drawing, which grows. */
export const sketch = (store: Store, game: string, v: unknown) => store.put('move', { game, n: 0, v }, { id: `move:${game}:0` });
/** Said or guessed in between. Both may talk at once. */
export const tell = (store: Store, game: string, v: unknown) => store.put('move', { game, n: Math.max(1, count(store, game)), v });

/** The end is written by whoever sees it first. A right guess in the last second counts more than a clock that has run out. */
export function end(store: Store, game: string, over: End) {
  const g = store.get<'game'>(game);
  if (!g) return;
  const now = g.d.over;
  if (!now || (over.won && !now.won && !now.tie)) store.edit<'game'>(game, { over });
}

/** Opens a new table. It remembers which one came before it: that is how two that were opened in the same second find each other (`meetAt`). */
export function start(store: Store, g: string, first: Uid) {
  const last = store.list('game').filter((x) => x.d.g === g).sort((a, b) => b.at - a.at || (a.id < b.id ? -1 : 1))[0];
  return store.put('game', { g, setup: { first, seed: Math.floor(Math.random() * 2 ** 31), ...(last ? { after: last.id } : {}) } }).id;
}

/** Puts a table of mine away, with what I had played on it. */
export function clear(store: Store, game: string) {
  store.list('move').filter((m) => m.d.game === game && m.by === store.me).forEach((m) => store.drop(m.id));
  store.drop(game);
}
