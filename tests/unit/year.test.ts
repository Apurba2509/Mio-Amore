/** The little book of a year: what is counted, and what is left out. */
import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { Doc, Kind } from '@/data/types';
import { dayOf } from '@/lib/dates';
import { type Shelf, yearOf, yearSoon, yearsToTell } from '@/lib/year';

let n = 0;
const at = (m: number, d: number, h = 12, y = 2026) => new Date(y, m - 1, d, h).getTime();
const doc = (k: Kind, by: string, when: number, d: object, more: object = {}) => ({ id: `${k}${n++}`, k, by, at: when, up: when, d, ...more }) as unknown as Doc;
const shelf = (docs: Doc[]): Shelf => ({ list: (k) => docs.filter((d) => d.k === k) as never });
const say = (by: string, when: number, text: string) => doc('msg', by, when, { t: 'text', text });
const o = { me: 'me', them: 'you', since: '2025-08-18', today: '2026-12-30' };

test('days: the whole year, or from the day it began', () => {
  assert.equal(yearOf(shelf([]), 2026, o).days, 364);
  const fresh = yearOf(shelf([]), 2026, { ...o, since: '2026-12-28' });
  assert.deepEqual([fresh.days, fresh.began], [3, '2026-12-28']);
  assert.equal(yearOf(shelf([]), 2026, { ...o, today: '2027-02-01' }).days, 365, 'looked at later it does not go on counting');
});

test('messages, who wrote them, and the day on which nobody did anything else', () => {
  const y = yearOf(shelf([say('me', at(3, 1), 'a'), say('you', at(3, 1), 'b'), say('you', at(3, 1, 2), 'c'), say('me', at(5, 9), 'd'), say('me', at(5, 9, 12, 2025), 'last year'), doc('msg', 'me', at(5, 9), { t: 'text', text: 'for later' }, { me: 1 })]), 2026, o);
  assert.deepEqual([y.messages, y.busiest, y.late], [[2, 2], { day: '2026-03-01', n: 3 }, 1]);
  assert.equal(y.first?.text, 'c');
  assert.deepEqual([y.reply?.by, y.reply?.text, y.reply?.day], ['me', 'a', '2026-03-01'], 'and what the other one said to that');
  assert.equal(yearOf(shelf([say('me', at(3, 1), 'hello?'), say('me', at(3, 2), 'HELLO')]), 2026, o).reply, undefined, 'nobody answers themselves');
});

test('every hour of the year lies on its own day, also where the clocks are changed', () => {
  const here = process.env.TZ;
  try {
    for (const zone of ['Asia/Kolkata', 'Europe/Rome', 'America/New_York', 'Australia/Lord_Howe']) {
      process.env.TZ = zone;
      const from = new Date(2026, 0, 1).getTime();
      const docs = Array.from({ length: 365 * 24 }, (_, i) => say(i % 2 ? 'me' : 'you', from + i * 3_600_000 + 900_000, 'x')).filter((d) => new Date(d.at).getFullYear() === 2026);
      const days = new Map<string, number>();
      for (const d of docs) days.set(dayOf(d.at), (days.get(dayOf(d.at)) ?? 0) + 1);
      const y = yearOf(shelf(docs), 2026, o);
      assert.equal(y.busiest?.n, Math.max(...days.values()), zone);
      assert.equal(y.busiest?.day, [...days].filter(([, k]) => k === y.busiest?.n).at(-1)![0], zone);
      assert.ok(Math.abs(y.late - docs.filter((d) => new Date(d.at).getHours() < 5).length) <= 2, zone);
      // The first and the last second of a day are still that day.
      for (const d of ['2026-01-01', '2026-03-08', '2026-03-29', '2026-04-05', '2026-10-04', '2026-10-25', '2026-11-01', '2026-12-31']) {
        const [, m, k] = d.split('-').map(Number);
        for (const when of [new Date(2026, m - 1, k, 0, 0, 1), new Date(2026, m - 1, k, 23, 59, 59)]) assert.equal(yearOf(shelf([say('me', when.getTime(), 'x')]), 2026, o).busiest?.day, d, zone);
      }
    }
  } finally {
    if (here === undefined) delete process.env.TZ;
    else process.env.TZ = here;
  }
});

test('counted in slices it comes to the same, and it stops when nobody waits for it', async () => {
  const docs = [...Array.from({ length: 4000 }, (_, i) => say(i % 3 ? 'me' : 'you', at(1 + (i % 12), 1 + (i % 28), i % 24), ['gelato at four', 'biryani??', 'see https://x.yz/gelato', 'ভালোবাসি biryani'][i % 4])), doc('touch', 'me', at(1, 5), { k: 'kiss', n: 3 })];
  assert.deepEqual(await yearSoon(shelf(docs), 2026, o, () => true), yearOf(shelf(docs), 2026, o));
  assert.equal(yearOf(shelf(docs), 2026, o).word?.word, 'biryani', 'an address is not a word');
  assert.equal(await yearSoon(shelf(Array.from({ length: 60 }, () => docs).flat()), 2026, o, () => false), undefined);
});

test('the word of the year is one that both of you use, and not one that everybody uses', () => {
  const y = yearOf(shelf([
    ...Array.from({ length: 9 }, (_, i) => say('me', at(2, 1 + i), 'you and the bear, hahaha')),
    ...Array.from({ length: 4 }, (_, i) => say('you', at(2, 1 + i), 'haha ami tumi hahahaha biryani')),
    ...Array.from({ length: 12 }, () => say('me', at(4, 4), 'meeting')),
  ]), 2026, o);
  assert.deepEqual(y.word, { word: 'haha', n: [9, 8] }, 'a long laugh is a laugh');
  assert.equal(yearOf(shelf([say('me', at(2, 2), 'soup'), say('you', at(2, 2), 'soup')]), 2026, o).word, undefined, 'twice is nothing');
  // Written in Bangla letters it counts as well.
  assert.equal(yearOf(shelf([1, 2, 3].map((d) => say(d % 2 ? 'me' : 'you', at(2, d), 'ভালোবাসি'))), 2026, o).word?.word, 'ভালোবাসি');
});

test('kisses, games, moods, questions, letters and photos', () => {
  const photo = (i: number) => ({ blob: `p${i}`, w: 3, h: 4 });
  const y = yearOf(shelf([
    doc('touch', 'me', at(1, 5), { k: 'kiss', n: 3 }), doc('touch', 'you', at(1, 6), { k: 'kiss', n: 1 }), doc('touch', 'you', at(1, 6), { k: 'hold', n: 45 }),
    doc('game', 'me', at(2, 1), { g: 'ludo', over: { won: 'you' } }), doc('game', 'me', at(2, 2), { g: 'ludo', over: { won: 'me' } }), doc('game', 'me', at(2, 3), { g: 'four', over: { tie: 1 } }), doc('game', 'me', at(2, 3), { g: 'four' }),
    doc('mood', 'me', at(2, 1), { m: 'cozy' }), doc('mood', 'me', at(2, 2), { m: 'cozy' }), doc('mood', 'me', at(2, 3), { m: 'sad' }), doc('mood', 'you', at(2, 3), { m: 'silly' }),
    doc('answer', 'me', at(2, 1), { q: 'a' }), doc('answer', 'you', at(2, 1), { q: 'a' }), doc('answer', 'me', at(2, 1), { q: 'b' }),
    doc('letter', 'you', at(2, 1), {}), doc('letter', 'me', at(2, 1), {}, { me: 1 }),
    ...Array.from({ length: 10 }, (_, i) => doc('memory', 'me', at(1 + i, 1), { photos: [photo(i)] })),
    doc('wish', 'me', at(2, 1, 12, 2025), { title: 'x', done: '2026-05-05' }),
  ]), 2026, o);
  assert.deepEqual([y.kisses, y.touches.hold], [[3, 1], [0, 1]], 'holding hands counts once, however long it was');
  assert.deepEqual(y.games, { n: 3, won: [1, 1], most: { g: 'ludo', n: 2 } });
  assert.deepEqual([y.moods, y.answers, y.letters, y.wishes], [['cozy', 'silly'], 1, [0, 1], 1]);
  assert.deepEqual(y.photos.map((p) => p.blob), ['p0', 'p1', 'p2', 'p4', 'p5', 'p7', 'p8'], 'from the whole year');
});

test('every day of the year has its place: before you two, nothing, a little, a lot', () => {
  const docs = [...Array.from({ length: 20 }, (_, i) => say('me', at(3, 1 + i), 'hi')), ...Array.from({ length: 30 }, () => say('you', at(5, 5), 'hi')), ...Array.from({ length: 5 }, () => say('you', at(6, 6), 'hi'))];
  const y = yearOf(shelf(docs), 2026, { ...o, since: '2026-02-01' });
  assert.equal(y.map.length, 365);
  const on = (m: number, d: number) => y.map[Math.round((at(m, d) - at(1, 1)) / 86_400_000)];
  assert.deepEqual([on(1, 31), on(2, 1), on(3, 4), on(5, 5), on(12, 31)], [-1, 0, 2, 3, -1], 'the last day has not come yet');
  assert.equal(yearOf(shelf([]), 2028, { ...o, today: '2029-01-01' }).map.length, 366);
  assert.ok(yearOf(shelf([]), 2026, o).map.every((v) => v <= 0), 'without anything written nothing shines');
});

test('your hour, and two more words to guess from', () => {
  const y = yearOf(shelf([
    ...Array.from({ length: 24 }, (_, i) => say(i % 2 ? 'me' : 'you', at(2, 1 + (i % 20), 23), 'biryani momo')),
    ...Array.from({ length: 9 }, (_, i) => say(i % 2 ? 'me' : 'you', at(2, 1 + i, 9), 'kitchen')), say('me', at(2, 2), 'umbrella'),
  ]), 2026, o);
  assert.equal(y.hour, 23);
  assert.deepEqual([y.word?.word, y.others], ['biryani', ['momo', 'kitchen']], 'once is not often');
  assert.equal(yearOf(shelf([say('me', at(2, 2), 'soup')]), 2026, o).hour, undefined, 'one message is no habit');
});

test('which years can be told: this one from the middle of December on, and those that are over', () => {
  assert.deepEqual(yearsToTell('2025-08-18', '2026-12-17'), [2025]);
  assert.deepEqual(yearsToTell('2025-08-18', '2026-12-18'), [2026, 2025]);
  assert.deepEqual(yearsToTell('2026-12-28', '2026-12-30'), [2026]);
  assert.deepEqual(yearsToTell('2026-12-28', '2027-01-02'), [2026]);
  assert.deepEqual(yearsToTell('2027-01-05', '2027-02-02'), []);
});
