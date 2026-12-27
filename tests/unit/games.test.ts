/** Nobody should ever argue about the rules because of us. */
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { edgesOf, Four, Pairs, PAIRS, Quilt, QUILT, replay, sameWord, knows, shuffled } from '@/games/rules';

const P = ['a', 'b'] as const;

test('the quilt: closing a patch makes it yours, and you sew on', () => {
  const q = new Quilt(P, 'a');
  const [top, bottom, left, right] = edgesOf(0);
  q.play(top, 'a');
  assert.equal(q.turn, 'b');
  assert.equal(q.play(bottom, 'a'), undefined, 'not your turn');
  q.play(bottom, 'b');
  assert.equal(q.play(bottom, 'a'), undefined, 'already sewn');
  q.play(left, 'a');
  q.play(right, 'b');
  assert.equal(q.patches[0], 'b');
  assert.equal(q.turn, 'b', 'goes on');
});

test('the quilt always ends, and somebody has more patches: there are 25', () => {
  const q = new Quilt(P, 'a');
  for (const e of shuffled(Array.from({ length: QUILT * (QUILT + 1) * 2 }, (_, i) => i), 4)) q.play(e, q.turn);
  assert.ok(q.over?.won);
  assert.equal(q.count('a') + q.count('b'), 25);
  assert.equal(q.over!.won, q.count('a') > q.count('b') ? 'a' : 'b');
});

test('four in a row: every direction wins, and a full tube takes no more', () => {
  const win = (cols: number[]) => replay(new Four(P, 'a'), cols.map((v, i) => ({ v, by: P[i % 2] })));
  assert.deepEqual(win([0, 6, 1, 6, 2, 6, 3]).over, { won: 'a' });
  assert.deepEqual(win([0, 1, 0, 1, 0, 1, 0]).over, { won: 'a' });
  assert.deepEqual(win([0, 1, 1, 2, 2, 3, 2, 3, 3, 6, 3]).over, { won: 'a' });
  assert.deepEqual(win([3, 2, 2, 1, 1, 0, 1, 0, 0, 6, 0]).over, { won: 'a' });
  const full = win([0, 0, 0, 0, 0, 0]);
  assert.equal(full.over, undefined);
  assert.equal(full.play(0, 'a'), undefined);
  assert.equal(win([0, 6, 1, 6, 2, 6, 3, 5]).cols[5].length, 0, 'nothing is played after the end');
});

test('pairs: both phones lay the same cards, and finding one lets you go on', () => {
  const [x, y] = [new Pairs(P, 'a', 77), new Pairs(P, 'a', 77)];
  assert.deepEqual(x.cards, y.cards);
  assert.equal(new Set(x.cards).size, PAIRS);
  const a = 0;
  const b = x.cards.indexOf(x.cards[0], 1);
  const wrong = x.cards.findIndex((c) => c !== x.cards[0]);
  x.play([a, b], 'a');
  assert.equal(x.turn, 'a');
  assert.equal(x.count('a'), 1);
  assert.equal(x.play([a, b], 'a'), undefined, 'already found');
  const w2 = x.cards.findIndex((c, i) => i !== wrong && i !== b && i !== a && c !== x.cards[wrong]);
  x.play([wrong, w2], 'a');
  assert.equal(x.turn, 'b');
});

test('a move that comes twice, or too late, changes nothing', () => {
  const moves = [{ v: 3, by: 'a' }, { v: 3, by: 'a' }, { v: 2, by: 'b' }];
  const t = replay(new Four(P, 'a'), moves);
  assert.deepEqual(t.cols.map((c) => c.length), [0, 0, 1, 1, 0, 0, 0]);
});

test('a guess is judged kindly', () => {
  for (const [g, w] of [['An Umbrella', 'umbrella'], ['ice-cream', 'Ice cream'], ['gelatto', 'gelato'], ['lighthosue', 'lighthouse'], ['cats', 'cat'], ['café', 'cafe'], ['aple', 'apple'], ['hosue', 'house'], ['helicoptar', 'helicopter']]) assert.ok(sameWord(g, w), `${g} = ${w}`);
  for (const [g, w] of [['', 'cat'], ['car', 'cat'], ['boat', 'goat'], ['house', 'lighthouse'], ['horse', 'house'], ['rain', 'train'], ['crown', 'clown'], ['chain', 'chair']]) assert.ok(!sameWord(g, w), `${g} ≠ ${w}`);
});

test('how well do you know me: only right guesses count', () => {
  assert.equal(knows({ me: [0, 0, 0], you: [1, 0, 1] }, { me: [1, 1, 1], you: [0, 0, 0] }), 2);
});
