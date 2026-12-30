/** Carrom: the wood behaves like wood, and the rules are the ones from the club round the corner. */
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { BASE, Carrom, FROM, HARDEST, laid, type Lie, lieOf, MAN, MEN, ownerOf, QUEEN, RATE, roomAt, run, sight, still, step, type Strike, STRIKER, struck, TO, WOOD } from '@/games/carrom';
import { strikeOf } from '@/demo/aim';
import { dice } from '@/games/rules';

const who = ['a', 'b'] as const;
const at = (lie: Lie, i: number) => [lie[i * 2], lie[i * 2 + 1]] as const;
const apart = (lie: Lie) => {
  let least = Infinity;
  for (let i = 0; i < MEN; i++) for (let j = i + 1; j < MEN; j++) if (lie[i * 2] >= 0 && lie[j * 2] >= 0) least = Math.min(least, Math.hypot(lie[i * 2] - lie[j * 2], lie[i * 2 + 1] - lie[j * 2 + 1]));
  return least;
};
/** Strikes on the wood as it lies, and says it the way a phone does. */
const strike = (c: Carrom, by: string, x: number, v: [number, number]): Strike => {
  const w = run(struck(c.lie, c.side(by), x, v));
  return { x, v, got: w.got, end: lieOf(w) };
};
/** As if somebody had made exactly these fall. */
const fell = (c: Carrom, got: number[]): Strike => ({ x: 500, v: [0, -10], got, end: c.lie.map((v, i) => (got.includes(i >> 1) ? -1 : v)) });

test('in the beginning: nine each round the queen, nobody on top of anybody, and the same from both sides', () => {
  const lie = laid();
  assert.equal(lie.length, MEN * 2);
  assert.deepEqual(at(lie, QUEEN), [500, 500]);
  assert.ok(apart(lie) >= MAN * 2, String(apart(lie)));
  assert.ok(apart(lie) < MAN * 2 + 1, 'close together, as they are laid');
  assert.deepEqual([0, 1].map((s) => Array.from({ length: MEN }, (_, i) => i).filter((i) => ownerOf(i) === s).length), [9, 9]);
});

test('the wood: a hard strike comes to rest, nothing leaves the board, nothing lies in anything', () => {
  const chance = dice(3);
  for (let n = 0; n < 60; n++) {
    const a = (0.15 + chance() * 0.7) * Math.PI;
    const p = HARDEST * (0.25 + chance() * 0.75);
    const w = run(struck(laid(), 0, FROM + chance() * (TO - FROM), [Math.cos(a) * p, -Math.sin(a) * p]));
    assert.ok(still(w), 'still moving after fourteen seconds');
    for (let i = 0; i <= MEN; i++) {
      if (!w.on[i]) continue;
      const r = i === MEN ? STRIKER : MAN;
      assert.ok(w.x[i] >= r - 0.01 && w.x[i] <= WOOD - r + 0.01 && w.y[i] >= r - 0.01 && w.y[i] <= WOOD - r + 0.01, `${i} at ${w.x[i]}, ${w.y[i]}`);
    }
    assert.ok(apart(lieOf(w)) > MAN * 2 - 2.5, `two in one another: ${apart(lieOf(w))}`);
  }
});

test('how long a strike takes: long enough to watch, short enough not to yawn', () => {
  const secs = [0.3, 0.6, 1].map((p) => {
    const w = struck(laid(), 0, 500, [120 * p, -HARDEST * p]);
    let n = 0;
    while (!still(w)) {
      step(w);
      n++;
    }
    return n / RATE;
  });
  assert.ok(secs.every((s) => s > 0.6 && s < 4.5), secs.map((s) => s.toFixed(1)).join(', '));
});

test('two phones, one strike: the same wood gives the same picture, to the last digit', () => {
  const go = () => run(struck(laid(), 1, 377.4, [-512.3, 2807.9]));
  assert.deepEqual(go(), go());
});

test('a straight strike at a man in front of a hole puts it in', () => {
  const lie = laid().map(() => -1);
  lie[2] = 110;
  lie[3] = 110;
  // From the line at the bottom towards the hole at the top left, right through the middle of the man.
  const [x, y] = [560, WOOD - BASE];
  const [dx, dy] = [110 - x, 110 - y];
  const d = Math.hypot(dx, dy);
  const w = run(struck(lie, 0, x, [(dx / d) * 1700, (dy / d) * 1700]));
  assert.deepEqual(w.got.slice(0, 1), [1]);
});

test('room on the line', () => {
  const lie = laid();
  assert.ok(roomAt(lie, 0, 500) && roomAt(lie, 1, 500));
  [lie[2], lie[3]] = [500, WOOD - BASE + 20];
  assert.ok(!roomAt(lie, 0, 500) && !roomAt(lie, 0, 540) && roomAt(lie, 0, 560) && roomAt(lie, 1, 500));
});

test('one of my own: I go on. Theirs, or none: it is their turn', () => {
  const c = new Carrom(who, 'a');
  assert.ok(c.play(fell(c, [3]), 'a'));
  assert.deepEqual([c.turn, c.last?.said, c.count('a')], ['a', 'own', 1]);
  assert.equal(c.play(fell(c, [4]), 'b'), undefined, 'not their turn');
  c.play(fell(c, [12]), 'a');
  assert.deepEqual([c.turn, c.last?.said, c.count('b')], ['b', 'theirs', 1]);
  c.play(fell(c, []), 'b');
  assert.deepEqual([c.turn, c.last?.said], ['a', 'none']);
});

test('the striker falls: one of mine comes back to the middle, or as close to it as there is room', () => {
  const c = new Carrom(who, 'a');
  c.play(fell(c, [3]), 'a');
  c.play(fell(c, [5, 19]), 'a');
  assert.deepEqual([c.turn, c.last?.said, c.last?.back, c.count('a')], ['b', 'foul', [5], 1]);
  assert.ok(c.lie[10] > 0 && apart(c.lie) >= MAN * 2, 'it has a place of its own');
  // Nothing to give back yet.
  const d = new Carrom(who, 'a');
  d.play(fell(d, [19]), 'a');
  assert.deepEqual([d.turn, d.last?.back], ['b', []]);
});

test('the queen: covered in the same strike, or in the next one, or she goes back', () => {
  const at1 = new Carrom(who, 'a');
  at1.play(fell(at1, [QUEEN, 2]), 'a');
  assert.deepEqual([at1.queen, at1.last?.said, at1.turn], ['a', 'covered', 'a']);

  const at2 = new Carrom(who, 'a');
  at2.play(fell(at2, [QUEEN]), 'a');
  assert.deepEqual([at2.queen, at2.last?.said, at2.turn], ['waits', 'queen', 'a']);
  at2.play(fell(at2, [2]), 'a');
  assert.deepEqual([at2.queen, at2.last?.said, at2.turn], ['a', 'covered', 'a']);

  const at3 = new Carrom(who, 'a');
  at3.play(fell(at3, [QUEEN]), 'a');
  at3.play(fell(at3, [11]), 'a');
  assert.deepEqual([at3.queen, at3.last?.said, at3.last?.back, at3.turn], ['on', 'uncovered', [QUEEN], 'b']);
  assert.deepEqual(at(at3.lie, QUEEN), [500, 500]);

  const at4 = new Carrom(who, 'a');
  at4.play(fell(at4, [QUEEN]), 'a');
  at4.play(fell(at4, [2, 19]), 'a');
  assert.deepEqual([at4.queen, at4.last?.back, at4.turn], ['on', [2, QUEEN], 'b'], 'with the striker in the hole nothing is covered');
});

test('nobody finishes before the queen has, and with her the last one wins', () => {
  const c = new Carrom(who, 'a');
  c.play(fell(c, [1, 2, 3, 4, 5, 6, 7, 8]), 'a');
  c.play(fell(c, [9]), 'a');
  assert.deepEqual([c.over, c.last?.said, c.last?.back, c.turn, c.count('a')], [undefined, 'early', [9], 'b', 8]);
  c.play(fell(c, []), 'b');
  c.play(fell(c, [QUEEN, 9]), 'a');
  assert.deepEqual(c.over, { won: 'a' });
  assert.equal(c.play(fell(c, [12]), 'a'), undefined, 'over is over');
});

test('whoever puts away the last one of the other one has given the game away', () => {
  const c = new Carrom(who, 'a');
  c.play(fell(c, [QUEEN, 1]), 'a');
  c.play(fell(c, [10, 11, 12, 13, 14, 15, 16, 17]), 'a');
  c.play(fell(c, []), 'b');
  c.play(fell(c, [18]), 'a');
  assert.deepEqual(c.over, { won: 'b' });
});

test('nonsense is not played', () => {
  const c = new Carrom(who, 'a');
  assert.equal(c.play(undefined as never, 'a'), undefined);
  assert.equal(c.play({ x: 500, v: [0, 0], got: [], end: [1, 2] } as never, 'a'), undefined);
  assert.equal(c.play({ x: NaN, v: [0, 0], got: [], end: laid() }, 'a'), undefined);
  // What is said to lie outside is put on the edge.
  c.play({ x: 500, v: [0, -1], got: [], end: laid().map((v, i) => (i < 2 ? 5000 : v)) }, 'a');
  assert.deepEqual(at(c.lie, QUEEN), [WOOD - MAN, WOOD - MAN]);
});

test('what one aims at is what happens', () => {
  const chance = dice(8);
  for (let n = 0; n < 200; n++) {
    const a = (0.1 + chance() * 0.8) * Math.PI;
    const [x, dx, dy] = [FROM + chance() * (TO - FROM), Math.cos(a), -Math.sin(a)];
    const s = sight(laid(), 0, x, dx, dy);
    // Whoever is only brushed is a matter of a hair, on wood as well.
    if (s.hit >= 0 && s.ox * dx + s.oy * dy < 0.35) continue;
    const w = struck(laid(), 0, x, [dx * 3000, dy * 3000]);
    // Until something knocks. The striker is there, and whoever was hit goes off in the direction that was shown.
    let i = 0;
    while (step(w) < 1 && !w.got.length && i++ < 2000);
    if (s.hit === -2 || w.got.length) {
      assert.deepEqual([s.hit, w.got], [-2, [MEN]], `${n}: a hole`);
      continue;
    }
    assert.ok(Math.hypot(w.x[MEN] - s.x, w.y[MEN] - s.y) < 20, `${n}: ${w.x[MEN]}, ${w.y[MEN]} and not ${s.x}, ${s.y}`);
    if (s.hit < 0) continue;
    const v = Math.hypot(w.vx[s.hit], w.vy[s.hit]);
    assert.ok(v > 0 && (w.vx[s.hit] * s.ox + w.vy[s.hit] * s.oy) / v > 0.86, `${n}: it went somewhere else`);
  }
});

test('two ordinary players need twenty to fifty strikes, and hardly any of them is a foul', () => {
  const chance = dice(5);
  const [lengths, said]: [number[], string[]] = [[], []];
  for (let g = 0; g < 15; g++) {
    const c = new Carrom(who, 'a');
    while (!c.over && c.strikes < 400) {
      assert.ok(c.play(strikeOf(c, 0.05, chance), c.turn));
      said.push(c.last!.said);
    }
    lengths.push(c.strikes);
  }
  const mid = lengths.sort((a, b) => a - b)[7];
  assert.ok(mid > 18 && mid < 50, `it takes ${mid}`);
  assert.ok(said.filter((x) => x === 'foul').length / said.length < 0.1);
  assert.ok(said.filter((x) => x === 'own').length / said.length > 0.25);
});

test('two who strike anywhere come to an end, and both phones agree on every single picture', () => {
  const chance = dice(11);
  const [here, there] = [new Carrom(who, 'a'), new Carrom(who, 'a')];
  let n = 0;
  while (!here.over && n < 700) {
    const by = here.turn;
    const s = here.side(by);
    // At one of my own, or at anything.
    const mine = Array.from({ length: MEN }, (_, i) => i).filter((i) => here.lie[i * 2] >= 0 && (ownerOf(i) === s || i === QUEEN));
    const [tx, ty] = at(here.lie, mine[Math.floor(chance() * mine.length)]);
    let x = FROM + chance() * (TO - FROM);
    while (!roomAt(here.lie, s, x)) x = FROM + chance() * (TO - FROM);
    const [dx, dy] = [tx - x + (chance() - 0.5) * 40, ty - (s ? BASE : WOOD - BASE)];
    const d = Math.hypot(dx, dy) || 1;
    const p = 900 + chance() * 2200;
    const m = strike(here, by, x, [Math.round((dx / d) * p * 10) / 10, Math.round((dy / d) * p * 10) / 10]);
    assert.ok(here.play(m, by));
    assert.ok(there.play(JSON.parse(JSON.stringify(m)), by));
    assert.deepEqual([there.lie, there.turn, there.queen, there.over], [here.lie, here.turn, here.queen, here.over]);
    assert.ok(apart(here.lie) > MAN * 2 - 2.5);
    n++;
  }
  assert.ok(here.over?.won, `nobody has won after ${n} strikes`);
});
