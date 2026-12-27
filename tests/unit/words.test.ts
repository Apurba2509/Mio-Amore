/** One more scoop, and a word for you: each of you plays alone, and both phones come to the same end. */
import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { Doc } from '@/data/types';
import { type Cones, type Hidden, landing, lettersOf, marksOf, needed } from '@/games/rules';
import { drawingOf, judged, waitingFor } from '@/games/table';

const game = (g: string) => ({ id: 'g', k: 'game', by: 'a', at: 1, up: 1, d: { g, setup: { first: 'a', seed: 1 } } }) as Doc<'game'>;
const own = (by: string, v: Cones | Hidden) => ({ id: `move:g:${by}`, k: 'move', by, at: 2, up: 2, d: { game: 'g', n: 0, v } }) as Doc<'move'>;

test('letters are counted the way one would by hand', () => {
  const say = (g: string, w: string) => marksOf(g, w).map((m) => m[0]).join('');
  assert.equal(say('GELATO', 'GELATO'), 'hhhhhh');
  assert.equal(say('MOON', 'NOON'), 'nhhh');
  // There is one O in the word. The second one in the guess gets nothing.
  assert.equal(say('OTTO', 'POND'), 'tnnn');
  assert.equal(say('LLAMA', 'HELLO'), 'ttnnn');
  assert.equal(say('AAB', 'BAA'), 'tht');
});

test('any pet name can be hidden', () => {
  assert.equal(lettersOf('Mein Schätzle!'), 'MEINSCHATZLE');
  assert.equal(lettersOf('café'), 'CAFE');
});

test('found, not found, still looking', () => {
  assert.equal(needed(['RAIN', 'KISS'], 'KISS'), 2);
  assert.equal(needed(['RAIN'], 'KISS'), undefined);
  assert.equal(needed(Array(6).fill('RAIN'), 'KISS'), 7);
});

test('a word for you: whoever needs fewer tries', () => {
  const g = game('word');
  assert.equal(waitingFor(g, [], 'a', 'b'), 'me', 'first hide one');
  const a: Hidden = { word: 'KISS', tries: [] };
  assert.equal(waitingFor(g, [own('a', a)], 'a', 'b'), 'them', 'theirs is not hidden yet');
  const b: Hidden = { word: 'MOON', tries: [] };
  assert.equal(waitingFor(g, [own('a', a), own('b', b)], 'a', 'b'), 'me');
  const moves = [own('a', { ...a, tries: ['NOON', 'MOON'] }), own('b', { ...b, tries: ['RAIN', 'MISS', 'KISS'] })];
  assert.deepEqual(judged(g, moves, 'a', 'b'), { won: 'a' });
  assert.deepEqual(judged(g, moves, 'b', 'a'), { won: 'a' }, 'the same on the other phone');
  assert.equal(waitingFor(g, moves, 'a', 'b'), 'over');
  assert.deepEqual(judged(g, [own('a', { ...a, tries: ['MOON'] }), own('b', { ...b, tries: ['KISS'] })], 'a', 'b'), { tie: 1 });
});

test('one more scoop: three cones each, the highest counts', () => {
  const g = game('gelato');
  assert.equal(waitingFor(g, [own('a', { tries: [4, 9] })], 'a', 'b'), 'me');
  assert.equal(waitingFor(g, [own('a', { tries: [4, 9, 2] })], 'a', 'b'), 'them');
  assert.equal(judged(g, [own('a', { tries: [4, 9, 2] }), own('b', { tries: [8, 8] })], 'a', 'b'), undefined, 'the other one still has a cone');
  assert.deepEqual(judged(g, [own('a', { tries: [4, 9, 2] }), own('b', { tries: [8, 8, 8] })], 'a', 'b'), { won: 'a' });
  assert.deepEqual([landing(0.1), landing(-0.5), landing(1)], ['perfect', 'on', 'miss']);
});

test('while somebody draws it stays their turn, although the other one may guess already', () => {
  const g = { id: 'g', k: 'game', by: 'a', at: 0, up: 0, d: { g: 'draw', setup: { first: 'a', seed: 1 } } } as never;
  const move = (n: number, by: string, v: unknown) => ({ id: `m${n}`, k: 'move', by, at: n, up: n, d: { game: 'g', n, v } }) as never;
  assert.equal(waitingFor(g, [], 'a', 'b'), 'me');
  assert.equal(waitingFor(g, [], 'b', 'a'), 'them');
  const open = [move(0, 'a', { word: 'kiss', open: 1 }), move(1, 'b', { guess: 'a horse' })];
  assert.equal(drawingOf(g, open), 'open');
  assert.equal(waitingFor(g, open, 'a', 'b'), 'me');
  assert.equal(waitingFor(g, open, 'b', 'a'), 'them');
  const done = [move(0, 'a', { word: 'kiss' }), move(1, 'b', { guess: 'a horse' })];
  assert.equal(waitingFor(g, done, 'a', 'b'), 'them');
  assert.equal(waitingFor(g, done, 'b', 'a'), 'me');
  // Only the one who draws can have made the drawing, whatever lies in its place.
  assert.equal(drawingOf(g, [move(0, 'b', { guess: 'a horse' })]), 'none');
});
