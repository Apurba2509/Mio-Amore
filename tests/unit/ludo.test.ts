/** Ludo: the way round, who is sent home, and a die both phones believe. */
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { GOAL, LAP, Ludo, placeOf, rollOf, SAFE, squareOf, WAY, YARD } from '@/games/ludo';
import { dice } from '@/games/rules';

const who = ['a', 'b'] as const;
/** A table where the die shows what I want. */
class Loaded extends Ludo {
  constructor(private rollsTo: number[], first = 'a') {
    super(who, first, 1);
  }
  override get value() {
    return this.rollsTo[this.rolls] ?? 1;
  }
}

test('the way round is one closed line of 52 squares, and both begin opposite each other', () => {
  assert.equal(WAY.length, LAP);
  assert.equal(new Set(WAY.map((p) => p.join())).size, LAP);
  WAY.forEach(([x, y], i) => {
    const [u, v] = WAY[(i + 1) % LAP];
    assert.ok(Math.max(Math.abs(x - u), Math.abs(y - v)) === 1, `a jump after ${i}`);
  });
  const [mine, theirs] = [WAY[0], WAY[squareOf(1, 0)!]];
  assert.deepEqual([14 - mine[0], 14 - mine[1]], [...theirs]);
  // Seen from their side their way looks exactly as mine does from here.
  for (let p = 0; p <= 50; p++) assert.deepEqual(placeOf(1, p, 0), [...WAY[squareOf(1, p)!]]);
  // The last straight leads into the middle.
  assert.deepEqual(placeOf(0, 50, 0), [7, 14]);
  assert.deepEqual([51, 55].map((p) => placeOf(0, p, 0)), [[7, 13], [7, 9]]);
});

test('the die is fair, and the same on both phones', () => {
  const n = [0, 0, 0, 0, 0, 0];
  for (let seed = 0; seed < 60; seed++) for (let i = 0; i < 200; i++) n[rollOf(seed * 7919, i) - 1]++;
  n.forEach((k, i) => assert.ok(Math.abs(k - 2000) < 200, `${i + 1} came ${k} times`));
  assert.equal(rollOf(42, 7), rollOf(42, 7));
});

test('out of the yard only with a six, and after a six one goes on', () => {
  const t = new Loaded([3, 6, 6, 2]);
  assert.deepEqual(t.options(), [0], 'one is outside already');
  t.play({ p: 0 }, 'a');
  assert.deepEqual([t.at[0], t.turn], [[3, YARD], 'b']);
  assert.deepEqual(t.options(), [0, 1]);
  t.play({ p: 1 }, 'b');
  assert.deepEqual([t.at[1], t.turn, t.last?.again], [[0, 0], 'b', true]);
});

test('three sixes in a row are too many: the third one is not played', () => {
  const t = new Loaded([6, 6, 6, 1]);
  t.play({ p: 0 }, 'a');
  t.play({ p: 0 }, 'a');
  assert.deepEqual(t.options(), []);
  assert.equal(t.play({ p: 0 }, 'a'), undefined);
  t.play({ p: -1 }, 'a');
  assert.deepEqual([t.at[0][0], t.turn, t.sixes], [12, 'b', 0]);
});

test('whoever lands on somebody sends them home and goes on. On a star nobody is sent anywhere', () => {
  // a stands on 24, b begins at square 26: two steps ahead of a.
  const t = new Loaded([1, 1]);
  t.at = [[24, YARD], [1, YARD]];
  t.turn = 'a';
  const u = new Loaded([3]);
  u.at = [[24, YARD], [1, YARD]];
  u.play({ p: 0 }, 'a');
  assert.deepEqual([u.at[1][0], u.last?.sent, u.turn], [YARD, 0, 'a']);
  const s = new Loaded([2]);
  s.at = [[24, YARD], [0, YARD]];
  assert.ok(SAFE.has(26));
  s.play({ p: 0 }, 'a');
  assert.deepEqual([s.at[1][0], s.last?.sent, s.turn], [0, undefined, 'b']);
});

test('into the middle only with exactly the right number, and when both are there it is won', () => {
  const t = new Loaded([4, 1, 3]);
  t.at = [[53, GOAL], [5, 7]];
  assert.deepEqual(t.options(), []);
  assert.ok(t.play({ p: -1 }, 'a'));
  t.play({ p: 0 }, 'b');
  assert.deepEqual(t.options(), [0]);
  t.play({ p: 0 }, 'a');
  assert.deepEqual(t.over, { won: 'a' });
});

test('any game comes to an end, and both phones see the same one', () => {
  const lengths: number[] = [];
  for (let seed = 1; seed < 80; seed++) {
    const chance = dice(seed);
    const [x, y] = [new Ludo(who, 'a', seed), new Ludo(who, 'a', seed)];
    while (!x.over && x.rolls < 2000) {
      const can = x.options();
      const m = { p: can.length ? can[Math.floor(chance() * can.length)] : -1 };
      const by = x.turn;
      assert.ok(x.play(m, by) && y.play(m, by));
      assert.deepEqual([y.at, y.turn], [x.at, x.turn]);
    }
    assert.ok(x.over?.won);
    lengths.push(x.rolls);
  }
  const mid = lengths.sort((a, b) => a - b)[lengths.length >> 1];
  assert.ok(mid > 40 && mid < 130, `it takes ${mid} rolls`);
});
