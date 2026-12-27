/** "What is it?": the words, the clock and the letters. */
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { GAMES, WORDS } from '@/content/games';
import { agree, apart, choices, close, given, remaining, ROUND, SHOWS, SORTS, tells, turn } from '@/games/scribble';

const all = SORTS.flatMap((k) => [...WORDS[k]]);

test('more than a hundred words, every one a single word, and none twice', () => {
  assert.ok(all.length >= 100, `${all.length} words`);
  for (const w of all) assert.match(w, /^[a-z]{3,12}$/, w);
  assert.equal(new Set(all).size, all.length);
});

test('three to choose from: an easy one, a medium one and a tricky one, the same on both phones', () => {
  for (let seed = 1; seed < 200; seed++) {
    const c = choices(seed);
    assert.deepEqual(c, choices(seed));
    SORTS.forEach((k, i) => assert.ok((WORDS[k] as readonly string[]).includes(c[i]), `${c[i]} is ${k}`));
  }
  assert.notDeepEqual(choices(7), choices(7, 1), 'three others are others');
  assert.ok(new Set(Array.from({ length: 400 }, (_, i) => choices(i)[0])).size > 30, 'and not always the same ones');
});

test('letters show up one after the other, the same on both phones, and never too many', () => {
  assert.equal(given('whale', 3, 0).size, 0);
  const [one, two] = [given('whale', 3, 1), given('whale', 3, 2)];
  assert.equal(one.size, 1);
  assert.equal(two.size, 2);
  for (const i of one) assert.ok(two.has(i), 'the first one stays');
  assert.deepEqual([...given('whale', 3, 2)], [...two]);
  assert.equal(given('sun', 3, 2).size, 1, 'a short word would be told');
  assert.ok(SHOWS.every((s) => s < ROUND));
});

test('the clock stands still while one of you is away', () => {
  let c = { left: ROUND, since: 0 };
  assert.equal(remaining(c, 5000), ROUND);
  c = turn(c, true, 10_000);
  assert.equal(remaining(c, 30_000), 70);
  c = turn(c, false, 30_000);
  assert.equal(remaining(c, 999_000), 70, 'however long it takes');
  c = turn(c, true, 999_000);
  assert.equal(remaining(c, 1_009_000), 60);
  assert.equal(remaining(c, 9_999_000), 0, 'and never less than nothing');
  assert.equal(turn(c, true, 1_010_000), c, 'saying it twice changes nothing');
});

test('the other phone follows without jumping about', () => {
  const c = { left: 60, since: 1000 };
  assert.equal(agree(c, 49.2, true, 11_000), c, 'nearly the same: leave it');
  assert.deepEqual(agree(c, 44, true, 11_000), { left: 44, since: 11_000 });
  assert.deepEqual(agree(undefined, 90, true, 5), { left: 90, since: 5 });
});

test('so close', () => {
  assert.equal(apart('whale', 'whale'), 0);
  assert.equal(apart('wale', 'whale'), 1);
  assert.ok(close('moom', 'moon'));
  assert.ok(close('elefant', 'elephant'));
  assert.ok(!close('soup', 'whale'));
  assert.ok(!close('whale', 'whale'), 'right is not close, right is right');
});

test('whoever draws may talk, but not tell', () => {
  assert.ok(tells('it is a W-H-A-L-E', 'whale'));
  assert.ok(!tells('warm! warmer!', 'whale'));
});

test('every game says how it goes, in a few short sentences', () => {
  for (const g of GAMES) {
    assert.ok(g.how.length >= 2 && g.how.length <= 3, g.id);
    for (const h of g.how) assert.ok(h.length < 130, `${g.id}: ${h.length}`);
  }
});
