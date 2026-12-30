/** Paper boats, hand cricket, tug of war, and the strip of paper that is folded twice. */
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { ALL, Boats, cellsOf, fits, FLEET, scatter, SEA, whole as complete } from '@/games/boats';
import { BALLS, ended, match, may, OVER } from '@/games/cricket';
import { above, canDraw, type Folded, PEEK, strip, TALL, whole } from '@/games/fold';
import { dice } from '@/games/rules';
import { decided, nextRound, pulled, pullsAt, rounds, TICKS } from '@/games/tug';

const who = ['a', 'b'] as const;

/* ------------------------------------------------------------ paper boats */

test('five boats find room, whoever scatters them', () => {
  const chance = dice(5);
  for (let i = 0; i < 300; i++) {
    const boats = scatter(chance);
    assert.ok(complete(boats));
    assert.equal(new Set(boats.flatMap(cellsOf)).size, ALL);
  }
  assert.ok(!fits({ at: 6, len: 3 }, []), 'over the edge on the right');
  assert.ok(!fits({ at: SEA * 6, len: 3, down: 1 }, []), 'over the edge below');
  assert.ok(!complete(FLEET.map((len) => ({ at: 0, len }))), 'all on one heap');
});

const fleet = [{ at: 0, len: 4 }, { at: 8, len: 3 }, { at: 16, len: 3 }, { at: 24, len: 2 }, { at: 32, len: 2 }];
const sea = () => {
  const t = new Boats(who, 'a');
  t.play({ boats: fleet }, 'b');
  t.play({ boats: fleet }, 'a');
  return t;
};
test('nobody throws before both are hidden, and hidden is hidden', () => {
  const t = new Boats(who, 'a');
  assert.ok(t.play({ boats: fleet }, 'b'), 'it does not matter who is ready first');
  assert.equal(t.play({ at: 3 }, 'a'), undefined);
  assert.ok(t.play({ boats: fleet }, 'a'));
  assert.equal(t.play({ boats: scatter(dice(1)) }, 'a'), undefined);
  assert.ok(t.play({ at: 3 }, 'a'));
});

test('two stones each turn, and one that hits comes back', () => {
  const t = sea();
  t.play({ at: 63 }, 'a');
  assert.deepEqual([t.turn, t.stones], ['a', 1]);
  t.play({ at: 0 }, 'a');
  assert.deepEqual([t.turn, t.stones, t.last?.ok], ['a', 1, true]);
  assert.equal(t.play({ at: 0 }, 'a'), undefined, 'there lies one already');
  t.play({ at: 62 }, 'a');
  assert.deepEqual([t.turn, t.stones], ['b', 2]);
  assert.equal(t.play({ at: 5 }, 'a'), undefined);
});

test('a boat goes down with its last square, and whoever has sunk all five has won', () => {
  const t = sea();
  const all = fleet.flatMap(cellsOf);
  all.slice(0, 3).forEach((at) => t.play({ at }, 'a'));
  assert.equal(t.last?.sunk, undefined);
  t.play({ at: all[3] }, 'a');
  assert.deepEqual([t.last?.sunk, t.count('a'), t.count('b')], [fleet[0], 1, 0]);
  all.slice(4).forEach((at) => t.play({ at }, 'a'));
  assert.deepEqual([t.over, t.count('a')], [{ won: 'a' }, 5]);
});

/* ----------------------------------------------------------- hand cricket */

test('different numbers score for whoever bats, the same number is out', () => {
  const m = match([4, 6, 2], [1, 3, 2]);
  assert.deepEqual([m.runs, m.innings, m.target, m.balls], [[10, 0], 1, 11, 3]);
  assert.deepEqual(m.last, { a: 2, b: 2, out: true, bat: 0, runs: 0 });
});

test('the second one wins in the moment they have more, and not a ball later', () => {
  const m = match([5, 3, 1, 1, 1], [2, 3, 6, 6, 6]);
  assert.deepEqual([m.runs, m.end, m.balls], [[5, 6], 1, 3]);
  assert.deepEqual(ended(m, who), { won: 'b' });
});

test('out before that: the first one has won. As many: a tie', () => {
  assert.equal(match([5, 3, 2], [2, 3, 2]).end, 0);
  assert.deepEqual(ended(match([5, 3, 1, 4], [2, 3, 5, 4]), who), { tie: 1 });
});

test('after twelve balls the innings is over, also for whoever is never out', () => {
  const a = Array(BALLS).fill(1);
  const b = Array(BALLS).fill(2);
  assert.deepEqual([match(a, b).innings, match(a, b).target], [1, 13]);
  assert.equal(match([...a, ...a], [...b, ...Array(BALLS).fill(3)]).end, 1);
});

test('a ball is played when both have shown a hand, and what comes after the end does not count', () => {
  assert.equal(match([4, 4, 4], [1]).balls, 1);
  const m = match([1, 1, 6, 6, 6], [2, 1, 6, 6, 6]);
  assert.deepEqual([m.end, m.balls], [0, 3]);
  assert.equal(match([9, 1], [1, 2]).balls, 0, 'nobody has nine fingers on one hand');
  assert.equal(match([4, 4, 4], [1, 1, 1], 2).balls, 2);
});

test('one at a time while they are here, up to an over ahead while they are not', () => {
  const m = match([], []);
  assert.deepEqual([may(0, 0, m, true), may(1, 0, m, true), may(1, 1, m, true)], [true, false, true]);
  assert.deepEqual([may(1, 0, m, false), may(OVER, 0, m, false)], [true, false]);
  assert.ok(!may(3, 3, match([1, 1, 6], [2, 1, 6]), true), 'it is over');
});

/* ------------------------------------------------------------- tug of war */

test('two rounds won are enough, and a third one decides', () => {
  const r = (n: number) => Array.from({ length: TICKS }, (_, i) => Math.round((n * (i + 1)) / TICKS));
  assert.deepEqual(rounds({ r: [r(60), r(50)] }, { r: [r(55)] }), [0]);
  assert.deepEqual(decided({ r: [r(60), r(61)] }, { r: [r(55), r(58)] }, who), { won: 'a' });
  assert.equal(decided({ r: [r(60), r(50)] }, { r: [r(55), r(58)] }, who), undefined);
  assert.deepEqual(decided({ r: [r(60), r(50), r(40)] }, { r: [r(55), r(58), r(70)] }, who), { won: 'b' });
  assert.deepEqual(decided({ r: [r(60), r(50), r(40)] }, { r: [r(55), r(58), r(40)] }, who), { tie: 1 });
  assert.deepEqual([nextRound(undefined, false), nextRound({ r: [[1], [1]] }, false), nextRound({ r: [[1], [1]] }, true), nextRound({ r: [[1], [1], [1]] }, false)], [0, 2, undefined, undefined]);
});

test('the knot goes where more was pulled, and never further than the bank', () => {
  assert.equal(pulled(20, 20), 0);
  assert.ok(pulled(24, 20) > 0 && pulled(20, 24) === -pulled(24, 20));
  assert.equal(pulled(80, 10), 1);
  const round = [4, 10, 15];
  assert.deepEqual([0, 250, 500, 750, 1500, 9000].map((ms) => pullsAt(round, ms)), [0, 2, 4, 7, 15, 15]);
});

/* ----------------------------------------------------- head, belly, feet */

const part = (y: number) => ({ h: TALL, s: [{ c: 'cherry', b: 12, p: [100, y, 5, 5] }] });
test('two strips go round at once: my head, their belly, my feet', () => {
  const [a, b]: Folded[] = [{ s: [part(1), part(2), part(3)] }, { s: [part(11), part(12), part(13)] }];
  assert.deepEqual(strip(a, b).map((d) => d!.s[0].p[1]), [1, 12, 3]);
  assert.deepEqual(strip(b, a).map((d) => d!.s[0].p[1]), [11, 2, 13]);
  assert.equal(above(undefined, b), undefined);
  assert.equal(above({ s: a.s.slice(0, 1) }, b)!.s[0].p[1], 11, 'for the belly I get their head');
  assert.equal(above({ s: a.s.slice(0, 2) }, b)!.s[0].p[1], 12, 'for the feet the belly they gave mine');
});
test('nobody waits for the first one, and everybody for the strip that is still away', () => {
  const s = (n: number): Folded => ({ s: Array.from({ length: n }, () => part(1)) });
  assert.ok(canDraw(undefined, undefined));
  assert.ok(!canDraw(s(1), undefined) && canDraw(s(1), s(1)) && !canDraw(s(2), s(1)) && canDraw(s(2), s(3)) && !canDraw(s(3), s(3)));
});
test('unfolded, every part lies where it was, with the edges over each other', () => {
  const d = whole([part(100), part(100), part(100)]);
  assert.equal(d.h, TALL * 3 - PEEK * 2);
  assert.deepEqual(d.s.map((k) => k.p[1]), [100, 100 + TALL - PEEK, 100 + 2 * (TALL - PEEK)]);
  assert.equal(whole([part(1), undefined, part(3)]).s.length, 2);
});
