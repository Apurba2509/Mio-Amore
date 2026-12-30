/** The pile of cards with things to do: the same for both, and nobody can tell what the other one said. */
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { both, IDEAS, pile } from '@/content/ideas';
import { shuffled } from '@/games/rules';

const order = shuffled(IDEAS.map((_, i) => i), 77);
const none = { yes: [], no: [] };

test('every card comes once, and none that I have answered', () => {
  assert.deepEqual(pile(order, none, { yes: [] }), order);
  const mine = { yes: order.slice(0, 5), no: order.slice(5, 9) };
  const rest = pile(order, mine, { yes: order.slice(3, 30) });
  assert.deepEqual([...rest].sort((a, b) => a - b), order.slice(9).sort((a, b) => a - b));
});

test('what they want comes early, but never first and never twice in a row, or it would be told', () => {
  const theirs = { yes: order.slice(30, 42) };
  const mine = pile(order, none, theirs);
  assert.ok(!theirs.yes.includes(mine[0]));
  const first = mine.slice(0, 12).filter((i) => theirs.yes.includes(i)).length;
  assert.ok(first >= 3, `only ${first} of the first twelve`);
  const other = order.filter((i) => !theirs.yes.includes(i)).length;
  // As long as there are others to put in between.
  for (let k = 1; k < other; k++) assert.ok(!(theirs.yes.includes(mine[k]) && theirs.yes.includes(mine[k - 1])), `two in a row at ${k}`);
});

test('both means both', () => {
  assert.deepEqual(both({ yes: [3, 1, 8] }, { yes: [8, 9, 3] }), [3, 8]);
  assert.deepEqual(both({ yes: [3] }, undefined), []);
});

test('the cards: short enough for a card, no two alike, and enough of them that work from far away', () => {
  assert.equal(new Set(IDEAS.map((i) => i.title)).size, IDEAS.length);
  for (const i of IDEAS) assert.ok(i.title.length <= 38 && i.line.length <= 64, i.title);
  assert.ok(IDEAS.filter((i) => i.far).length >= 15);
  assert.ok(!/\bsleeps\b/i.test(JSON.stringify(IDEAS)), 'one counts in days');
});
