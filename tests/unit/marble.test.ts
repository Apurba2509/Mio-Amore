/** "Nobody else has this paper." */
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { DYE_NAMES } from '@/data/look';
import { newId } from '@/data/store';
import { DROPS, recipe } from '@/paper/recipe';

const look = (r: ReturnType<typeof recipe>) => JSON.stringify(r, (_, v) => (typeof v === 'number' ? Math.round(v * 50) : v));

test('the same couple always gets the same paper', () => {
  assert.deepEqual(recipe('abc', 'marina', 'cherry'), recipe('abc', 'marina', 'cherry'));
  assert.equal(recipe('abc', 'marina', 'cherry').drops.length, DROPS * 4);
});

test('no two couples share one, even in the same colours', () => {
  const papers = new Set<string>();
  for (let i = 0; i < 20000; i++) papers.add(look(recipe(newId(1_700_000_000_000 + i * 977), 'marina', 'cherry')));
  assert.equal(papers.size, 20000);
});

test('every pair of colours gives two inks you can tell apart', () => {
  for (const a of DYE_NAMES)
    for (const b of DYE_NAMES) {
      const { inks } = recipe('x', a, b);
      const [one, two] = [inks.slice(3, 6), inks.slice(6, 9)];
      assert.ok(Math.hypot(...one.map((v, i) => v - two[i])) > 0.12, `${a} and ${b} look the same`);
    }
});
