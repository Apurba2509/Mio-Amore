import assert from 'node:assert/strict';
import { test } from 'node:test';

import { addDays, dateOf, dayOf, daysBetween, isDay, milestones, nextYearly, relativeDay, spanBetween, spanText, spokenDate, weeksOf } from '@/lib/dates';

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

test('a date the way one says it: the year only when it is far away', () => {
  assert.equal(spokenDate('2026-12-30', '2026-12-27'), '30 December');
  assert.equal(spokenDate('2027-01-02', '2026-12-27'), '2 January');
  assert.equal(spokenDate('2028-04-30', '2026-12-27'), '30 April 2028');
});

test('on the calendar every day stands under its own weekday', () => {
  for (let i = 0; i < 60; i++) {
    const first = new Date(2026, i, 1);
    const month = dayOf(first.getTime()).slice(0, 7);
    const weeks = weeksOf(month);
    assert.ok(weeks.every((w) => w.length === 7), month);
    const all = weeks.flat().filter(Boolean);
    assert.equal(all.length, new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate(), month);
    // Monday first, Sunday last.
    weeks.forEach((w) => w.forEach((d, n) => d && assert.equal(dateOf(d).getDay(), (n + 1) % 7, d)));
  }
  assert.equal(weeksOf('2026-12')[3][6], '2026-12-27');
});
