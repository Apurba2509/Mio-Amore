/** The village may only grow, and nothing in it may hang from thin air. */
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { ARRIVALS, bayLevel, festoon, LAND, THRESHOLDS } from '@/scene/harbour';

test('the string lights always hang from things that are really there', () => {
  const lights = ARRIVALS.findIndex((a) => a.id === 'lights') + 1;
  for (let level = lights; level <= ARRIVALS.length; level++) {
    const here = ARRIVALS.slice(0, level);
    const posts = [...here.filter((a) => a.z === 3).flatMap((a) => a.pieces), ...LAND.filter((l) => l.piece.sprite === 'lamp').map((l) => l.piece)];
    for (const [x, y] of festoon((id) => here.some((a) => a.id === id))) {
      const held = posts.find((p) => Math.abs(p.x - x) <= 22 && y < p.y && y > p.y - 80);
      assert.ok(held, `with ${level} arrivals the hook at ${x}, ${y} is on nothing`);
    }
  }
});

test('new things arrive one at a time, in order, and never leave', () => {
  assert.equal(THRESHOLDS.length, ARRIVALS.length);
  assert.equal(new Set(ARRIVALS.map((a) => a.id)).size, ARRIVALS.length);
  let last = 0;
  for (let moments = 0; moments <= THRESHOLDS.at(-1)! + 5; moments++) {
    const level = bayLevel(moments);
    assert.ok(level === last || level === last + 1);
    last = level;
  }
  assert.equal(last, ARRIVALS.length);
});
