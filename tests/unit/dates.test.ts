import assert from 'node:assert/strict';
import { test } from 'node:test';

import { addDays, dateOf, dayOf, daysBetween, isDay, milestones, nextYearly, relativeDay, spanBetween, spanText } from '@/lib/dates';

test('whole days, across leap years and month ends', () => {
  assert.equal(daysBetween('2024-02-14', '2026-12-26'), 1046);
  assert.equal(daysBetween('2024-02-28', '2024-03-01'), 2);
  assert.equal(daysBetween('2026-02-28', '2026-03-01'), 1);
  assert.equal(addDays('2024-02-28', 1), '2024-02-29');
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(dayOf(dateOf('2026-03-29')), '2026-03-29');
});

test('years, months and days', () => {
  assert.equal(spanText(spanBetween('2024-02-14', '2026-12-26')), '2 years, 10 months, 12 days');
  assert.deepEqual(spanBetween('2024-01-31', '2024-02-29'), { years: 0, months: 1, days: 0 });
  assert.deepEqual(spanBetween('2024-01-31', '2024-03-01'), { years: 0, months: 1, days: 1 });
  assert.deepEqual(spanBetween('2024-02-29', '2025-02-28'), { years: 1, months: 0, days: 0 });
  assert.equal(spanText(spanBetween('2026-12-26', '2026-12-26')), '0 days');
  assert.equal(spanText(spanBetween('2025-12-26', '2026-12-26')), '1 year');
  // Never negative, never skipping: walk three years one day at a time.
  for (let i = 0, d = '2023-12-31'; i < 1100; i++, d = addDays(d, 1)) {
    const s = spanBetween('2023-12-31', d);
    assert.ok(s.days >= 0 && s.days <= 31 && s.months >= 0 && s.months < 12, `${d} ${JSON.stringify(s)}`);
  }
});

test('anniversaries, including a 29 February one', () => {
  assert.deepEqual(nextYearly('2024-02-29', '2026-01-01'), { day: '2026-02-28', turns: 2, inDays: 58 });
  assert.deepEqual(nextYearly('2025-12-26', '2026-12-26'), { day: '2026-12-26', turns: 1, inDays: 0 });
  assert.equal(nextYearly('2025-12-25', '2026-12-26').day, '2027-12-25');
});

test('the next milestones are soonest first and never in the past', () => {
  const m = milestones('2026-08-20', '2026-12-26');
  assert.deepEqual(m.map((x) => x.title), ['150 days', '6 months', '200 days']);
  for (const since of ['2020-02-29', '2024-02-14', '2026-12-26', '2001-05-05'])
    for (const today of ['2026-12-26', '2027-02-28', '2030-01-01']) {
      const list = milestones(since, today, 4);
      assert.equal(list.length, 4);
      list.forEach((x, i) => assert.ok(x.inDays >= 0 && (!i || list[i - 1].inDays <= x.inDays)));
    }
});

test('words for days', () => {
  assert.equal(relativeDay('2026-12-26', '2026-12-26'), 'Today');
  assert.equal(relativeDay('2026-12-27', '2026-12-26'), 'Tomorrow');
  assert.equal(relativeDay('2026-12-29', '2026-12-26'), 'Tuesday');
  assert.equal(relativeDay('2026-12-20', '2026-12-26'), '6 days ago');
  assert.ok(isDay('2026-02-28') && !isDay('2026-02-30') && !isDay('soon'));
});
