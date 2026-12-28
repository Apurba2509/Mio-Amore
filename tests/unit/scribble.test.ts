/** "What is it?": the words, the clock and the letters. */
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { GAMES, WORDS } from '@/content/games';
import { agree, apart, close, core, given, heardAs, offer, remaining, ROUND, SHOWS, SORTS, tells, turn } from '@/games/scribble';

const all = SORTS.flatMap((k) => [...WORDS[k]]);

test('hundreds of words, every one a single word, and none twice', () => {
  assert.ok(SORTS.every((k) => WORDS[k].length > 140), `${all.length} words`);
  for (const w of all) assert.match(w, /^[a-z]{3,12}$/, w);
  assert.equal(new Set(all).size, all.length);
});

test('three to choose from: an easy one, a medium one and a tricky one, by chance', () => {
  for (let i = 0; i < 200; i++) {
    const c = offer([]);
    SORTS.forEach((k, j) => assert.ok((WORDS[k] as readonly string[]).includes(c[j]), `${c[j]} is ${k}`));
  }
  assert.ok(new Set(Array.from({ length: 600 }, () => offer([])[0])).size > 120, 'any of them can be the first');
});

test('no word comes back before all the others have had their turn', () => {
  const least = Math.min(...SORTS.map((k) => WORDS[k].length));
  const had: string[] = [];
  for (let i = 0; i < least; i++) {
    const c = offer(had);
    for (const w of c) assert.ok(!had.includes(w), `${w} again, in round ${i + 1}`);
    had.push(...c);
  }
  // Now even the last easy one has been there. What comes next is one that is long ago.
  const easy = had.filter((w) => (WORDS.easy as readonly string[]).includes(w));
  for (let i = 0; i < 60; i++) {
    const [w] = offer(had);
    assert.ok(easy.indexOf(w) <= easy.length / 3, `${w} was there only a moment ago`);
  }
});

test('what the other one has drawn is not offered to me either, and a word that is no longer in the list does no harm', () => {
  const theirs = [...WORDS.easy].slice(1);
  assert.equal(offer(['zeppelin', ...theirs])[0], WORDS.easy[0], 'only one is left');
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

test('one word is a guess, a sentence is talk, and the word in a sentence is right', () => {
  for (const x of ['house', 'HOUSE!!', 'a house', 'is it a house?', 'maybe a house', 'i think it is a house', 'the road to the house', 'houses']) assert.equal(heardAs(x, 'house'), 'right', x);
  assert.equal(heardAs('is it a fire truck', 'firetruck'), 'right', 'in two words');
  for (const x of ['tree', 'a tree?', 'is it a tree', 'maybe a horse', 'ice cream', 'teddy bear', 'mouse']) assert.equal(heardAs(x, 'house'), 'guess', x);
  for (const x of ['draw it bigger', 'what is this', 'no idea', 'haha', 'wait', 'too small', 'i dont know', "I can't see it", 'go on', 'eta ki', 'এটা কী?', '😂', 'that one line on the left there', '?', '']) assert.equal(heardAs(x, 'house'), 'talk', x);
  assert.ok(close(core('is it a mouse?'), 'house'), 'close is close, whatever stands around it');
});

test('every word there is to draw can be guessed', () => {
  for (const w of Object.values(WORDS).flat()) {
    assert.equal(heardAs(w, w), 'right', w);
    assert.equal(heardAs(w, 'zzzzz'), 'guess', `${w} is never taken for talk`);
  }
});
