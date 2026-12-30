/** Days with fireworks: when they begin, what is said, and what goes up. */
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { lastEvening, showIsReady } from '@/features/out/reminders';
import { feastOn, leftClock, leftText, show, turnOf } from '@/lib/feasts';

const on = (y: number, m: number, d: number, h = 12, min = 0, s = 0) => new Date(y, m - 1, d, h, min, s).getTime();
const us = { since: '2025-09-01', mine: '2004-05-01', theirs: '2004-02-06', them: 'Ravi' };

test('the last evening of the year begins at five, and the first day is a feast from its first second', () => {
  assert.equal(feastOn(on(2026, 12, 31, 16, 59), us), undefined);
  assert.equal(feastOn(on(2026, 12, 31, 17), us)?.title, 'The last evening of 2026');
  assert.equal(feastOn(on(2026, 12, 31, 23, 59, 59), us)?.hello, undefined, 'it is still good evening');
  assert.equal(feastOn(on(2027, 1, 1, 0, 0, 0), us)?.hello, 'Buon anno');
  assert.equal(feastOn(on(2027, 1, 2, 0, 0, 0), us), undefined);
});

test('birthdays, years and round days', () => {
  assert.equal(feastOn(on(2027, 2, 6), us)?.title, 'It is Ravi’s birthday');
  assert.equal(feastOn(on(2027, 5, 1), us)?.title, 'Happy birthday, you');
  assert.equal(feastOn(on(2025, 9, 1), us), undefined, 'the first day itself has a celebration of its own');
  assert.equal(feastOn(on(2026, 9, 1), us)?.title, 'One year of you two');
  assert.equal(feastOn(on(2027, 9, 1), us)?.title, '2 years of you two');
  assert.equal(feastOn(on(2025, 12, 10), us)?.title, '100 days of you two');
  assert.equal(feastOn(on(2027, 2, 14), us)?.kind, 'love');
  assert.equal(feastOn(on(2027, 3, 9), us), undefined);
  // Nobody has said yet when it began, or when they were born.
  assert.equal(feastOn(on(2027, 3, 9), { them: 'Ravi' }), undefined);
});

test('the turn of the year: on the first of January it has just happened, on the second the next one counts', () => {
  assert.deepEqual(turnOf(on(2026, 12, 30)), { at: on(2027, 1, 1, 0), year: 2027 });
  assert.deepEqual(turnOf(on(2027, 1, 1, 0, 0, 1)), { at: on(2027, 1, 1, 0), year: 2027 });
  assert.deepEqual(turnOf(on(2027, 1, 2)), { at: on(2028, 1, 1, 0), year: 2028 });
});

test('how long it still takes, in words and on the clock', () => {
  const min = 60_000;
  assert.equal(leftText(5 * 60 * min + 12 * min), '5 h 12 min');
  assert.equal(leftText(2 * 60 * min), '2 h');
  assert.equal(leftText(30_000), '1 min', 'never none as long as there is some left');
  assert.equal(leftClock(59 * min + 59_000), '59:59');
  assert.equal(leftClock(61_000), '1:01');
  assert.equal(leftClock(9_200), '0:10');
});

test('the show: hearts first, never two far apart in the busy minute, one last heart, all of it in the sky', () => {
  let seed = 5;
  const chance = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const list = show(chance);
  assert.deepEqual(list.slice(0, 3).map((s) => s.shape), [1, 1, 1]);
  const busy = list.filter((s) => s.at < 59_000);
  for (let i = 1; i < busy.length; i++) assert.ok(busy[i].at - busy[i - 1].at < 2000, `a hole after ${busy[i - 1].at}`);
  for (const s of list) assert.ok(s.x > 0.05 && s.x < 0.95 && s.y > 0.1 && s.y < 0.65 && s.shape >= 0 && s.shape < 4, JSON.stringify(s));
  assert.ok(list.some((s) => s.at > 59_000 && s.big > 1.8));
  // Never so many at once that a phone gets out of breath: one is seen for about three seconds.
  for (const s of list) assert.ok(list.filter((x) => x.at >= s.at && x.at < s.at + 3000).length <= 16);
  assert.equal(show(chance, true).length, 5);
});

test('the evening before: said early, because the phone may be an hour late', () => {
  const [eve] = lastEvening(on(2026, 12, 30));
  assert.deepEqual([eve.id, eve.at], ['eve:year:2027', on(2026, 12, 31, 22, 30)]);
  assert.deepEqual(lastEvening(on(2026, 12, 31, 22, 31)), [], 'too late is too late');
  assert.equal(lastEvening(on(2027, 1, 1))[0].id, 'eve:year:2028');
});

test('the show of the year is announced once, on the evening of the day it is ready', () => {
  const [r] = showIsReady(on(2027, 12, 1));
  assert.equal(r.to, '/year?y=2027', 'it opens the show, and not only the app');
  assert.deepEqual([r.id, r.at], ['show:2027', on(2027, 12, 18, 19, 30)]);
  assert.deepEqual(showIsReady(on(2027, 12, 18, 19, 31)), []);
});
