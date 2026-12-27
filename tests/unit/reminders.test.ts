/** Reminders people are glad about: few, on time, never at night, never giving a secret away. */
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { type Dated, remindersFor } from '@/features/out/reminders';

const now = new Date(2026, 11, 26, 14, 0).getTime();
const o = { quiet: true, quietTo: 7 };
const trip: Dated = { id: 'trip', day: '2027-02-10', title: 'Three days in Goa', kind: 'event' };

test('a date far away counts down: a month, a week, three days, one day, the day', () => {
  const r = remindersFor([trip], now, o);
  assert.deepEqual(r.map((x) => new Date(x.at).toDateString().slice(4)), ['Jan 11 2027', 'Feb 03 2027', 'Feb 07 2027', 'Feb 09 2027', 'Feb 10 2027']);
  assert.ok(r.every((x) => new Date(x.at).getHours() === 9));
  assert.equal(r.at(-1)!.body, 'Today.');
});

test('what is already past is not announced', () => {
  const r = remindersFor([{ ...trip, day: '2026-12-28' }], now, o);
  assert.deepEqual(r.map((x) => x.body), ['Tomorrow.', 'Today.']);
  assert.equal(remindersFor([{ ...trip, day: '2026-12-26' }], now, o).length, 0);
});

test('never more than one a day, and the nearest date leads', () => {
  const r = remindersFor([trip, { id: 'b', day: '2027-02-10', title: 'Pack the bags', kind: 'event' }, { id: 'c', day: '2027-02-17', title: 'Concert', kind: 'event', time: '19:30' }], now, o);
  const days = r.map((x) => new Date(x.at).toDateString());
  assert.equal(new Set(days).size, days.length);
  const tenth = r.find((x) => days[r.indexOf(x)] === new Date(2027, 1, 10).toDateString())!;
  assert.equal(tenth.title, 'Three days in Goa');
  assert.match(tenth.body, /^Today\. And closer: Pack the bags, Concert\.$/);
  assert.equal(r.at(-1)!.body, 'Today at 7:30 pm.');
});

test('a birthday: early enough for a present, and just before midnight', () => {
  const r = remindersFor([{ id: 'bd', day: '2027-02-05', title: 'Amore’s birthday', kind: 'birthday' }], now, o);
  assert.deepEqual(r.map((x) => [new Date(x.at).toDateString().slice(4, 10), new Date(x.at).getHours()]), [['Jan 15', 9], ['Feb 02', 9], ['Feb 04', 22]]);
  // Android may ring up to an hour late. Then it is still true.
  assert.equal(new Date(r[2].at + 3600_000).getDate(), 4);
  assert.equal(r[2].body, 'Starts at midnight. Be the first one.');
});

test('it counts in days', () => {
  const said = remindersFor([trip], now, o).map((x) => x.body);
  assert.deepEqual(said, ['A month to go. Time to daydream.', 'One more week.', 'Three more days.', 'Tomorrow.', 'Today.']);
});

test('a late sleeper is not woken, and a secret is called one', () => {
  const r = remindersFor([{ ...trip, secret: true }], now, { quiet: true, quietTo: 11 });
  assert.ok(r.every((x) => new Date(x.at).getHours() === 11));
  assert.match(r[0].body, /Still your secret\.$/);
});

test('a full calendar stays below what a phone can hold', () => {
  const many = Array.from({ length: 80 }, (_, i): Dated => ({ id: `${i}`, day: `2027-${String(1 + (i % 12)).padStart(2, '0')}-${String(1 + (i % 28)).padStart(2, '0')}`, title: `Date ${i}`, kind: 'event' }));
  const r = remindersFor(many, now, o);
  assert.equal(r.length, 40);
  assert.ok(r.every((x, i) => !i || x.at > r[i - 1].at));
});
