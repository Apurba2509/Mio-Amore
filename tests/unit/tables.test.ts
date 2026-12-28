/** "Let's play!", said by both at once: two tables, and one has to do. But nothing anybody made is ever put away for it. */
import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { Doc } from '@/data/types';
import { goingOn, whatNow } from '@/games/going';
import { meetAt } from '@/games/table';

const table = (id: string, by: string, g: string, more: { after?: string; at?: number; over?: object } = {}) =>
  ({ id, k: 'game', by, at: more.at ?? 1, up: 1, d: { g, setup: { first: by, seed: 1, ...(more.after ? { after: more.after } : {}) }, ...(more.over ? { over: more.over } : {}) } }) as Doc<'game'>;
const move = (game: string, by: string, n = 0) => ({ id: `${game}${by}${n}`, k: 'move', by, at: 2, up: 2, d: { game, n, v: 1 } }) as Doc<'move'>;

/** Where each of them ends up, if a sits at x and b at y. */
const both = (x: Doc<'game'>, y: Doc<'game'>, moves: Doc<'move'>[] = [], others: Doc<'game'>[] = []) => {
  const all = [x, y, ...others];
  return [meetAt(x, all, moves), meetAt(y, all, moves)];
};

test('both tapped at once: they meet, whichever table is older', () => {
  for (const g of ['quilt', 'four', 'pairs', 'draw', 'word', 'gelato', 'know']) {
    assert.deepEqual(both(table('x', 'a', g), table('y', 'b', g)), ['x', 'x'], g);
    assert.deepEqual(both(table('y', 'a', g, { after: 'w' }), table('x', 'b', g, { after: 'w' })), ['x', 'x'], g);
  }
});

test('one of them was faster and has begun', () => {
  // A thread can be sewn again. They meet all the same.
  assert.deepEqual(both(table('x', 'a', 'quilt'), table('y', 'b', 'quilt'), [move('y', 'b')]), ['x', 'x']);
  // A drawing cannot. So the other one comes over.
  assert.deepEqual(both(table('x', 'a', 'draw'), table('y', 'b', 'draw'), [move('y', 'b')]), ['y', 'y']);
  assert.deepEqual(both(table('x', 'a', 'word'), table('y', 'b', 'word'), [move('x', 'a')]), ['x', 'x']);
});

test('both made something for the other one, without a signal: both stay', () => {
  for (const g of ['draw', 'word', 'gelato', 'know']) {
    assert.deepEqual(both(table('x', 'a', g), table('y', 'b', g), [move('x', 'a'), move('y', 'b')]), ['x', 'y'], g);
  }
});

test('who plays with the other one already, stays, and who sits alone comes along', () => {
  assert.deepEqual(both(table('x', 'a', 'four'), table('y', 'b', 'four'), [move('y', 'b'), move('y', 'a', 1)]), ['y', 'y']);
  assert.deepEqual(both(table('x', 'a', 'draw'), table('y', 'b', 'draw'), [move('y', 'b'), move('y', 'a', 1)]), ['y', 'y']);
});

test('an old table that was left alone leads nobody away', () => {
  const old = table('a-old', 'b', 'draw');
  const left = table('b-left', 'b', 'draw', { after: 'a-old' });
  // I opened mine when hers were there already.
  const mine = table('z-new', 'a', 'draw', { after: 'b-left' });
  assert.equal(meetAt(mine, [old, left, mine], [move('a-old', 'b'), move('a-old', 'a', 1)]), 'z-new');
  // And one that is over is no place to meet.
  const done = table('a-done', 'b', 'draw', { over: { won: 'a' } });
  assert.equal(meetAt(table('z', 'a', 'draw'), [done, table('z', 'a', 'draw')], []), 'z');
});

test('the list of open games says what one can do right now', () => {
  const draw = (first: string): Doc<'game'> => ({ id: 'd', k: 'game', by: first, at: 1, up: 1, d: { g: 'draw', setup: { first, seed: 1 } } });
  const page = (by: string, open?: 1): Doc<'move'> => ({ id: 'move:d:0', k: 'move', by, at: 2, up: 2, d: { game: 'd', n: 0, v: { word: 'house', ink: { h: 1, s: [] }, open } } });
  const says = (g: Doc<'game'>, moves: Doc<'move'>[]) => whatNow(goingOn([g], moves, 'me', 'you')[0], moves, 'me', 'Ravi');
  assert.equal(says(draw('you'), []), 'Waiting for Ravi to draw');
  assert.equal(says(draw('you'), [page('you', 1)]), 'Ravi is drawing. Guess along!', 'nobody has to wait until it is done');
  assert.equal(says(draw('you'), [page('you')]), 'It is drawn. What is it?');
  assert.equal(says(draw('me'), []), 'You draw');
  assert.equal(says(draw('me'), [page('me', 1)]), 'You draw');
  assert.equal(says(draw('me'), [page('me')]), 'Ravi is guessing');
});
