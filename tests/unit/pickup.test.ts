/** The thread on the map while two people walk: no hooks back to where somebody was, and it only gets shorter. */
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { metersOf, pickUp } from '@/lib/pickup';

/** Along a street, round a corner, up another one. */
const WAY: [number, number][] = [[11.25, 43.77], [11.252, 43.77], [11.254, 43.77], [11.254, 43.772], [11.254, 43.774]];
const at = ([lng, lat]: [number, number]) => ({ lng, lat });

test('standing still, the whole way is there', () => {
  const line = pickUp(WAY, at(WAY[0]), at(WAY[4]));
  assert.deepEqual(line[0], WAY[0]);
  assert.deepEqual(line.at(-1), WAY[4]);
  assert.ok(Math.abs(metersOf(line) - metersOf(WAY)) < 0.5);
});

test('what lies behind me is gone, and I never go back to it', () => {
  const line = pickUp(WAY, { lng: 11.2531, lat: 43.77002 }, at(WAY[4]));
  assert.ok(line.slice(1).every(([lng]) => lng >= 11.2531 - 1e-9), 'nothing west of me any more');
  assert.ok(metersOf(line) < metersOf(WAY) - 200);
});

test('the other one comes towards me on the same way', () => {
  const line = pickUp(WAY, { lng: 11.2525, lat: 43.77 }, { lng: 11.25402, lat: 43.7712 });
  assert.ok(line.every(([, lat]) => lat <= 43.7712 + 1e-9), 'nothing beyond them');
  assert.equal(line.at(-1)![1], 43.7712);
});

test('step by step it only gets shorter', () => {
  let last = Infinity;
  for (let i = 0; i <= 10; i++) {
    const m = metersOf(pickUp(WAY, { lng: 11.25 + 0.0004 * i, lat: 43.77 }, at(WAY[4])));
    assert.ok(m <= last + 0.01, `${m} after ${last}`);
    last = m;
  }
});

test('next to the way there is a short step onto it, and a way of nothing is simply a line', () => {
  const line = pickUp(WAY, { lng: 11.251, lat: 43.7702 }, at(WAY[4]));
  assert.deepEqual(line[0], [11.251, 43.7702]);
  assert.ok(Math.abs(line[1][1] - 43.77) < 1e-9);
  assert.deepEqual(pickUp([], at([1, 2]), at([3, 4])), [[1, 2], [3, 4]]);
});
