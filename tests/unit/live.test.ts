/** Two phones never quite agree what time it is. What happens right now is judged by when it is heard. */
import assert from 'node:assert/strict';
import { mock, test } from 'node:test';

import { FRESH, Live, type LiveState, QUIET } from '@/data/live';
import { nextAt } from '@/data/receipts';

const T = new Date(2026, 11, 28, 18).getTime();
/** Somebody whose clock is `off` by so many ms, as I hear them. */
const other = (off: number) => (patch: Partial<LiveState> = {}): LiveState => ({ on: true, seen: Date.now() + off, ...patch });

for (const off of [0, -5000, 5000, -3 * 60_000, 3 * 60_000]) {
  test(`is writing, with a clock that is ${off / 1000} s off: from the first letter to the last, without a break`, () => {
    mock.timers.enable({ apis: ['Date', 'setTimeout'], now: T });
    const live = new Live();
    const them = other(off);
    const seen: boolean[] = [];
    live.subscribe(() => seen.at(-1) !== live.writing && seen.push(live.writing));
    live.hear(them(), true);
    assert.equal(live.online, true, 'here, whatever their clock says');

    // Letters for ten seconds. Their phone says so every two and a half, and repeats itself in between.
    for (let i = 0; i < 4; i++) {
      const stroke = them({ typing: Date.now() + off });
      live.hear(stroke, true);
      mock.timers.tick(1250);
      live.hear({ ...stroke, seen: Date.now() + off }, true);
      mock.timers.tick(1250);
    }
    assert.deepEqual(seen, [false, true], 'nothing flickers');

    // They put the phone down. Nobody tells me, and nobody else says a word either.
    mock.timers.tick(QUIET);
    assert.deepEqual(seen, [false, true, false], 'I notice by myself');
    mock.timers.reset();
  });
}

test('it ends with the message, and with the last letter that is taken back', () => {
  mock.timers.enable({ apis: ['Date', 'setTimeout'], now: T });
  const live = new Live();
  const them = other(0);
  live.hear(them(), true);
  live.hear(them({ typing: T + 1 }), true);
  live.arrived();
  assert.equal(live.writing, false, 'the message was faster than the word that they stopped');
  live.hear(them({ typing: T + 1 }), true);
  assert.equal(live.writing, false, 'an old stroke, told once more');
  live.hear(them({ typing: T + 2 }), true);
  assert.equal(live.writing, true, 'they go on');
  live.hear(them(), true);
  assert.equal(live.writing, false, 'all of it deleted again');
  mock.timers.reset();
});

test('what lay there when I came may be days old', () => {
  mock.timers.enable({ apis: ['Date', 'setTimeout'], now: T });
  const live = new Live();
  live.hear({ on: true, seen: T - 2 * 24 * 3600_000, typing: T - 2 * 24 * 3600_000 }, false);
  assert.deepEqual([live.online, live.writing], [false, false], 'their phone was switched off in the middle of a word');
  live.hear({ on: true, seen: T - 5 * 60_000 }, true);
  assert.equal(live.online, true, 'a sign of life, from a slow clock');
  mock.timers.tick(FRESH + 1);
  assert.equal(live.online, false, 'and then it went quiet');
  mock.timers.reset();
});

test('an answer never lies above the question', () => {
  const said = (...at: number[]) => at.map((x) => ({ at: x }));
  assert.equal(nextAt([], T), T);
  assert.equal(nextAt(said(T - 60_000), T), T, 'the usual case: now');
  assert.equal(nextAt(said(T - 60_000, T + 90_000), T), T + 90_001, 'their clock is a minute and a half ahead');
  assert.equal(nextAt(said(T), T), T + 1, 'in the very same moment');
  assert.equal(nextAt(said(T + 365 * 24 * 3600_000), T), T, 'somebody has set their phone to next year. We do not follow');
});
