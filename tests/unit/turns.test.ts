/** A widget nobody looks after for days still has to show the right day, and the right light. */
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { hourAt, light, momentOf, startOf } from '@/features/out/turns';

const SUN = { rise: 6.6, set: 17.8 };
const at = (d: number, h: number, m = 0) => new Date(2026, 11, d, h, m).getTime();

test('the page turns at midnight, not at noon', () => {
  for (const now of [at(27, 0, 1), at(27, 12), at(27, 23, 59)]) {
    assert.equal(startOf(now, 1), at(28, 0));
    const list = light(now, SUN, 12);
    // Every day of the next eleven has a page that begins with it.
    for (let d = 28; d < 28 + 11; d++) assert.ok(list.some((t) => t.at === at(d, 0)), `${d} December`);
  }
});

test('the light is right at every hour of today and tomorrow', () => {
  for (let h = 0; h < 24; h += 0.5) {
    const now = at(27, Math.floor(h), (h % 1) * 60);
    const list = light(now, SUN, 12);
    assert.equal(list[0].moment, momentOf(hourAt(now), SUN), `now, at ${h}`);
    for (const t of list.slice(1).filter((x) => x.at < at(29, 0))) {
      assert.equal(t.moment, momentOf(hourAt(t.at + 60_000), SUN), `from ${new Date(t.at).toString().slice(0, 21)}`);
      assert.ok(t.at > now);
    }
    assert.deepEqual(list.map((t) => t.at), [...list.map((t) => t.at)].sort((a, b) => a - b), 'in order');
  }
});
