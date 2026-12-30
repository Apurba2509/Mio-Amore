/** Two people, two phones, one board: every move has to be on the other phone in the blink of an eye. */
import assert from 'node:assert/strict';
import { after, afterEach, test } from 'node:test';

import { strikeOf } from '@/demo/aim';
import { herParts } from '@/demo/hands';
import { Boats, cellsOf, scatter, SEA } from '@/games/boats';
import { Carrom } from '@/games/carrom';
import type { Hands } from '@/games/cricket';
import type { Folded } from '@/games/fold';
import { Ludo } from '@/games/ludo';
import * as write from '@/games/moves';
import { type Cones, CONES, Four, type Hidden, LYING, Pairs, Quilt, replay } from '@/games/rules';
import { agree, type Clock, remaining, ROUND, turn } from '@/games/scribble';
import { judged, keptBy, matchOf, meetAt, overOf, tableOf, waitingFor } from '@/games/table';
import { type Pulls, TICKS } from '@/games/tug';

import { couple, type Phone, soon, switchOff, until, wait } from '../helpers';

afterEach(switchOff);
after(() => setTimeout(() => process.exit(), 50));

const board = (p: Pick<Phone, 'store' | 'session'>, id: string) => {
  const g = p.store.get<'game'>(id)!;
  const { uid, couple: c } = p.session.state;
  return tableOf(g, p.store.list('move').filter((m) => m.d.game === id), uid!, c!.them) as Four;
};

test('a move is on the other phone at once, and both always see the same board', async () => {
  const [A, B] = await couple('Apurba', 'Mia');
  const [a, b] = [A.session.state.uid!, B.session.state.uid!];
  const { id } = A.store.put('game', { g: 'four', setup: { first: a, seed: 1 } });
  await until(() => !!B.store.get(id), 'the board is on the other table');

  const took: number[] = [];
  const cols = [3, 3, 4, 4, 5, 5, 2];
  for (const [n, col] of cols.entries()) {
    const [mine, theirs] = n % 2 ? [B, A] : [A, B];
    const t = performance.now();
    mine.store.put('move', { game: id, n, v: col }, { id: `move:${id}:${n}` });
    await until(() => theirs.store.list('move').length === n + 1, `move ${n}`);
    took.push(performance.now() - t);
    assert.deepEqual(board(A, id).cols, board(B, id).cols, 'the same board on both');
  }
  // Four in a row for the one who began. Nobody had to ask the server who won.
  assert.deepEqual(board(A, id).over, { won: a });
  assert.deepEqual(board(B, id).over, { won: a });
  took.sort((x, y) => x - y);
  console.log(`a move took ${Math.round(took[took.length >> 1])} ms to the other phone, ${Math.round(took.at(-1)!)} at most`);
  assert.ok(took[took.length >> 1] < soon(700), 'live');
  assert.ok(b);
});

test('whoever is away finds the board as it was left, and the same move can not be played twice', async () => {
  const [A, B] = await couple('Apurba', 'Mia');
  const [a, b] = [A.session.state.uid!, B.session.state.uid!];
  const { id } = A.store.put('game', { g: 'four', setup: { first: a, seed: 1 } });
  A.store.put('move', { game: id, n: 0, v: 3 }, { id: `move:${id}:0` });
  await until(() => B.store.list('move').length === 1, 'the first move');
  assert.equal(waitingFor(B.store.get<'game'>(id)!, B.store.list('move'), b, a), 'me');
  assert.equal(waitingFor(A.store.get<'game'>(id)!, A.store.list('move'), a, b), 'them');
  // Both tap in the same second. It is not A's turn, so A's move counts for nothing, on both phones.
  A.store.put('move', { game: id, n: 1, v: 6 }, { id: `move:${id}:1` });
  B.store.put('move', { game: id, n: 1, v: 4 }, { id: `move:${id}:1` });
  await wait(1200);
  await until(() => JSON.stringify(board(A, id).cols) === JSON.stringify(board(B, id).cols), 'both agree in the end');
  const seen = board(A, id);
  assert.ok(seen.cols.flat().length <= 2);
  assert.ok(replay(new Four([a, b], a), [{ by: a, v: 3 }]).cols[3].length === 1);
});

test('a drawing grows on the other phone while it is being made, and can be guessed before it is done', async () => {
  const [A, B] = await couple('Apurba', 'Mia');
  const [a, b] = [A.session.state.uid!, B.session.state.uid!];
  const { id } = A.store.put('game', { g: 'draw', setup: { first: a, seed: 1 } });
  const strokes = Array.from({ length: 4 }, (_, i) => ({ c: 'cherry', b: 24, p: [100 * i, 100, 5, 5, 8, 8] }));
  const seen = () => (B.store.list('move').find((m) => m.d.n === 0)?.d.v as { ink?: { s: unknown[] }; open?: 1 } | undefined);
  for (let n = 1; n <= 3; n++) {
    A.store.put('move', { game: id, n: 0, v: { word: 'kiss', ink: { h: 1060, s: strokes.slice(0, n) }, open: 1 } }, { id: `move:${id}:0` });
    await until(() => seen()?.ink?.s.length === n, `stroke ${n}`);
  }
  // Guessed in the middle of it. The hand goes on for one more stroke, and neither loses the other.
  B.store.put('move', { game: id, n: 1, v: { guess: 'kiss' } }, { id: `move:${id}:1` });
  A.store.put('move', { game: id, n: 0, v: { word: 'kiss', ink: { h: 1060, s: strokes } } }, { id: `move:${id}:0` });
  B.store.edit<'game'>(id, { over: { won: b } });
  await until(() => !!A.store.get<'game'>(id)?.d.over && A.store.list('move').length === 2 && seen()?.ink?.s.length === 4, 'both have all of it');
  assert.equal(seen()?.open, undefined);
  assert.equal(A.store.get<'game'>(id)!.d.over!.won, b);
});

/* ------------------------------------------------- the way the app does it */

type P = Pick<Phone, 'store' | 'session'>;
const me = (p: P) => p.session.state.uid!;
const you = (p: P) => p.session.state.couple!.them;
const moves = (p: P, id: string) => write.movesOf(p.store.list('move'), id);
const game = (p: P, id: string) => p.store.get<'game'>(id)!;
const seen = (p: P, id: string) => tableOf(game(p, id), moves(p, id), me(p), you(p));
const pick = <A,>(a: A[]) => a[Math.floor(Math.random() * a.length)];

test('every game in turns, played to its end by two phones as fast as they can: always the same board, and the same winner', async () => {
  const [A, B] = await couple('Apurba', 'Mia');
  for (const g of ['four', 'quilt', 'pairs', 'ludo', 'carrom']) {
    const id = write.start(A.store, g, me(A));
    await until(() => !!B.store.get(id), `${g} is on the other table`);
    const choose = (t: ReturnType<typeof seen>) => {
      if (t instanceof Four) return pick(t.cols.map((c, i) => (c.length < 6 ? i : -1)).filter((i) => i >= 0));
      if (t instanceof Ludo) return { p: pick(t.options()) ?? -1 };
      if (t instanceof Carrom) return strikeOf(t, 0.03);
      if (t instanceof Quilt) return pick(Array.from({ length: LYING * 2 }, (_, e) => e).filter((e) => !t.sewn.has(e)));
      const cards = (t as Pairs).cards.map((_, i) => i).filter((i) => !(t as Pairs).found[i]);
      const a = pick(cards);
      return [a, Math.random() < 0.6 ? cards.find((i) => i !== a && (t as Pairs).cards[i] === (t as Pairs).cards[a])! : pick(cards.filter((i) => i !== a))];
    };
    const t0 = performance.now();
    // Each phone only looks at its own table, and plays the moment it believes that it is its turn.
    await until(() => [A, B].map((p) => {
      const t = seen(p, id);
      if (!t.over && t.turn === me(p)) write.play(p.store, id, choose(t));
      return !!seen(p, id).over;
    }).every(Boolean), `${g} comes to its end on both`, 40_000);
    const n = moves(A, id).length;
    await until(() => moves(B, id).length === n && moves(A, id).length === n, 'nothing is still on its way');
    assert.deepEqual(moves(A, id).map((m) => [m.d.n, m.by, m.d.v]), moves(B, id).map((m) => [m.d.n, m.by, m.d.v]), `${g}: the same moves in the same order`);
    assert.deepEqual(seen(A, id).over, seen(B, id).over, `${g}: the same winner`);
    // Both see the end and both write it down.
    for (const p of [A, B]) write.end(p.store, id, seen(p, id).over!);
    await until(() => JSON.stringify(game(A, id).d.over) === JSON.stringify(game(B, id).d.over) && !!game(A, id).d.over, 'and it is written down once');
    console.log(`${g}: ${n} moves in ${Math.round(performance.now() - t0)} ms, ${Math.round((performance.now() - t0) / n)} for each`);
  }
});

test('paper boats: both hide in the same second, then stones fly until one fleet is gone, and both phones agree', async () => {
  const [A, B] = await couple('Apurba', 'Mia');
  const id = write.start(A.store, 'boats', me(A));
  await until(() => !!B.store.get(id), 'the sea is there');
  for (const p of [A, B]) write.playOwn(p.store, id, { boats: scatter() });
  await until(() => [A, B].every((p) => (seen(p, id) as Boats).ready), 'both fleets are hidden');
  await until(() => [A, B].map((p) => {
    const b = seen(p, id) as Boats;
    if (!b.over && b.turn === me(p)) {
      const sea = you(p);
      const free = Array.from({ length: SEA * SEA }, (_, c) => c).filter((c) => !b.hit[sea].has(c));
      // Knows a little too much, or it would take all night.
      const right = b.fleet[sea]!.flatMap(cellsOf).filter((c) => !b.hit[sea].has(c));
      write.play(p.store, id, { at: Math.random() < 0.6 ? pick(right) : pick(free) });
    }
    return !!(seen(p, id) as Boats).over;
  }).every(Boolean), 'one fleet is gone', 40_000);
  await until(() => moves(A, id).length === moves(B, id).length, 'nothing is still on its way');
  assert.deepEqual((seen(A, id) as Boats).over, (seen(B, id) as Boats).over);
  assert.deepEqual([...(seen(A, id) as Boats).hit[me(A)]].sort(), [...(seen(B, id) as Boats).hit[me(A)]].sort());
});

test('hand cricket and tug of war: both write in the same moment, again and again, and not one number is lost', async () => {
  const [A, B] = await couple('Apurba', 'Mia');
  const id = write.start(A.store, 'cricket', me(A));
  await until(() => !!B.store.get(id), 'the pitch is there');
  const mine = (p: P) => keptBy<Hands>(moves(p, id), me(p))?.p ?? [];
  const theirs = (p: P) => keptBy<Hands>(moves(p, id), you(p))?.p ?? [];
  await until(() => [A, B].map((p) => {
    const m = matchOf(game(p, id), moves(p, id), me(p), you(p));
    if (m.end === undefined && mine(p).length <= theirs(p).length) write.playOwn(p.store, id, { p: [...mine(p), 1 + Math.floor(Math.random() * 6)] } satisfies Hands);
    return m.end !== undefined;
  }).every(Boolean), 'somebody has won', 40_000);
  assert.deepEqual([mine(A), theirs(A)], [theirs(B), mine(B)]);
  assert.deepEqual(judged(game(A, id), moves(A, id), me(A), you(A)), judged(game(B, id), moves(B, id), me(B), you(B)));

  const rope = write.start(B.store, 'tug', me(B));
  await until(() => !!A.store.get(rope), 'the rope is there');
  const round = (n: number) => Array.from({ length: TICKS }, (_, i) => Math.round((n * (i + 1)) / TICKS));
  // A pulls twice while B is still thinking.
  write.playOwn(A.store, rope, { r: [round(70)] } satisfies Pulls);
  write.playOwn(A.store, rope, { r: [round(70), round(50)] } satisfies Pulls);
  write.playOwn(B.store, rope, { r: [round(60)] } satisfies Pulls);
  write.playOwn(B.store, rope, { r: [round(60), round(49)] } satisfies Pulls);
  await until(() => [A, B].every((p) => judged(game(p, rope), moves(p, rope), me(p), you(p))?.won === me(A)), 'both know who takes a bath');
});

test('head, belly, feet: two strips wander back and forth, and at the end both phones unfold the same two', async () => {
  const [A, B] = await couple('Apurba', 'Mia');
  const id = write.start(A.store, 'fold', me(A));
  await until(() => !!B.store.get(id), 'the paper is there');
  for (let i = 0; i < 3; i++) {
    await until(() => [A, B].every((p) => waitingFor(game(p, id), moves(p, id), me(p), you(p)) === 'me'), `both can draw part ${i}`);
    for (const p of [A, B]) write.playOwn(p.store, id, { s: [...(keptBy<Folded>(moves(p, id), me(p))?.s ?? []), herParts[i]] } satisfies Folded);
  }
  await until(() => [A, B].every((p) => !!judged(game(p, id), moves(p, id), me(p), you(p))), 'both are done');
  assert.deepEqual(keptBy<Folded>(moves(A, id), me(B)), keptBy<Folded>(moves(B, id), me(B)));
  assert.equal(keptBy<Folded>(moves(A, id), me(B))!.s.length, 3);
});

test('games in which each plays on their own: both at once, and nothing gets in the way of the other', async () => {
  const [A, B] = await couple('Apurba', 'Mia');
  const gelato = write.start(A.store, 'gelato', me(A));
  const word = write.start(B.store, 'word', me(B));
  await until(() => !!B.store.get(gelato) && !!A.store.get(word), 'both tables are there');
  for (let i = 1; i <= CONES; i++) {
    write.playOwn(A.store, gelato, { tries: Array.from({ length: i }, (_, k) => 5 + k) } satisfies Cones);
    write.playOwn(B.store, gelato, { tries: Array.from({ length: i }, (_, k) => 9 - k) } satisfies Cones);
  }
  write.playOwn(A.store, word, { word: 'KISS', tries: [] } satisfies Hidden);
  write.playOwn(B.store, word, { word: 'HONEY', tries: [] } satisfies Hidden);
  await until(() => !!keptBy<Hidden>(moves(A, word), me(B)) && !!keptBy<Hidden>(moves(B, word), me(A)), 'both words are hidden');
  write.playOwn(A.store, word, { word: 'KISS', tries: ['TOAST', 'HONEY'] } satisfies Hidden);
  write.playOwn(B.store, word, { word: 'HONEY', tries: ['SINK', 'MISS', 'KISS'] } satisfies Hidden);
  const end = (p: P, id: string) => judged(game(p, id), moves(p, id), me(p), you(p));
  await until(() => [A, B].every((p) => !!end(p, gelato) && !!end(p, word)), 'both are done with both');
  assert.deepEqual(end(A, gelato), { won: me(B) });
  assert.deepEqual(end(B, gelato), { won: me(B) });
  assert.deepEqual(end(A, word), { won: me(A) });
  assert.deepEqual(end(B, word), { won: me(A) });
});

test('both talk at once while one draws: no line is lost, no stroke either, and both read the same', async () => {
  const [A, B] = await couple('Apurba', 'Mia');
  const id = write.start(A.store, 'draw', me(A));
  await until(() => !!B.store.get(id), 'the paper is on the table');
  const stroke = (n: number) => ({ word: 'whale', open: 1, left: 80 - n, ink: { h: 1060, s: Array.from({ length: n }, (_, i) => ({ c: 'cherry', b: 24, p: [i, i, 5, 5] })) } });
  write.sketch(A.store, id, stroke(1));
  await until(() => moves(B, id).length === 1, 'the first stroke');
  for (let i = 0; i < 12; i++) {
    write.tell(A.store, id, { say: `warm ${i}` });
    write.tell(B.store, id, { guess: `soup ${i}` });
    write.sketch(A.store, id, stroke(i + 2));
    if (i % 4 === 0) await wait(40);
  }
  const said = (p: P) => moves(p, id).slice(1).map((m) => Object.values(m.d.v as object)[0]);
  await until(() => said(A).length === 24 && said(B).length === 24, 'all of it has arrived');
  assert.deepEqual(said(A), said(B), 'in the same order');
  for (const who of ['warm', 'soup']) assert.deepEqual(said(A).filter((x) => String(x).startsWith(who)), Array.from({ length: 12 }, (_, i) => `${who} ${i}`), `${who}: and in the order it was said`);
  await until(() => (moves(B, id)[0].d.v as { ink: { s: unknown[] } }).ink.s.length === 13, 'every stroke');
});

test('a right guess in the very last second counts, although the other phone calls time in the same moment', async () => {
  const [A, B] = await couple('Apurba', 'Mia');
  for (const late of [0, 1]) {
    const id = write.start(A.store, 'draw', me(A));
    write.sketch(A.store, id, { word: 'whale', open: 1, left: 0.4, ink: { h: 1060, s: [] } });
    await until(() => moves(B, id).length === 1, 'the drawing');
    const calls = () => write.end(A.store, id, {});
    const guesses = () => {
      write.tell(B.store, id, { guess: 'a whale!', score: 90 });
      write.end(B.store, id, { won: me(B), score: 90 });
    };
    // Whoever is a blink faster.
    for (const f of late ? [guesses, calls] : [calls, guesses]) f();
    await until(() => moves(A, id).length === 2 && !!game(A, id).d.over && !!game(B, id).d.over, 'both have heard of it');
    for (const p of [A, B]) assert.deepEqual(overOf(game(p, id), moves(p, id), me(p), you(p)), { won: me(B), score: 90 });
    // What each phone does as soon as it sees that the paper says something else.
    for (const p of [A, B]) write.end(p.store, id, overOf(game(p, id), moves(p, id), me(p), you(p))!);
    await until(() => [A, B].every((p) => game(p, id).d.over?.won === me(B)), 'and in the end it is written like that on both');
  }
});

test('the clock says the same on both phones, and waits for whoever goes away', async () => {
  const [A, B] = await couple('Apurba', 'Mia');
  const id = write.start(A.store, 'draw', me(A));
  let [mine, theirs]: [Clock, Clock | undefined] = [turn({ left: ROUND, since: 0 }, true), undefined];
  const send = () => write.sketch(A.store, id, { word: 'whale', open: 1, left: remaining(mine) });
  let heard = 0;
  const hear = () => {
    const m = moves(B, id)[0];
    if (!m || m.up === heard) return;
    heard = m.up;
    theirs = agree(theirs, (m.d.v as { left: number }).left, true);
  };
  for (let i = 0; i < 4; i++) {
    send();
    await until(() => (hear(), heard === moves(A, id)[0]?.up), 'the other phone has the time');
    assert.ok(Math.abs(remaining(mine) - remaining(theirs!)) < 1.4, `${remaining(mine)} here, ${remaining(theirs!)} there`);
    await wait(350);
  }
  // Mia takes a phone call. Nobody loses a second.
  mine = turn(mine, false);
  const left = remaining(mine);
  await wait(900);
  assert.equal(remaining(mine), left);
  mine = turn(mine, true);
  send();
  await until(() => (hear(), heard === moves(A, id)[0].up), 'and on it goes');
  assert.ok(Math.abs(remaining(mine) - remaining(theirs!)) < 1.4);
});

test('both tap the same game in the same second, and still end up at one table', async () => {
  const [A, B] = await couple('Apurba', 'Mia');
  const [x, y] = [write.start(A.store, 'quilt', me(A)), write.start(B.store, 'quilt', me(B))];
  await until(() => !!A.store.get(y) && !!B.store.get(x), 'each sees the table of the other');
  const at = (p: P, id: string) => meetAt(game(p, id), p.store.list('game'), p.store.list('move'));
  const both = [at(A, x), at(B, y)];
  assert.equal(both[0], both[1], 'the same one, and nobody had to ask');
  const [id, gone] = both[0] === x ? [x, y] : [y, x];
  write.clear((gone === x ? A : B).store, gone);
  await until(() => [A, B].every((p) => p.store.list('game').length === 1), 'the other one is put away');
  // And there they play.
  const first = id === x ? A : B;
  write.play(first.store, id, 7);
  await until(() => [A, B].every((p) => (seen(p, id) as Quilt).sewn.has(7)), 'the first thread, on both');
  assert.equal(at(A, id), id);
  // Somebody who opens another one later does not pull them away from it.
  const second = first === A ? B : A;
  write.play(second.store, id, 9);
  await until(() => [A, B].every((p) => moves(p, id).length === 2), 'they have begun to play with each other');
  const other = write.start(second.store, 'quilt', me(second));
  await until(() => [A, B].every((p) => !!p.store.get(other)), 'one more table');
  assert.equal(at(A, id), id, 'who plays, stays');
  assert.equal(at(A, other), other, 'and a table opened later is a table of its own');
});

test('both have drawn something for the other one before they knew of each other: no drawing is put away', async () => {
  const [A, B] = await couple('Apurba', 'Mia');
  const ids = [A, B].map((p) => {
    const id = write.start(p.store, 'draw', me(p));
    write.sketch(p.store, id, { word: p === A ? 'whale' : 'moon', ink: { s: [{ p: [1, 2, 3, 4], c: 0, w: 1 }] } });
    return id;
  });
  await until(() => [A, B].every((p) => ids.every((id) => !!p.store.get(id) && moves(p, id).length === 1)), 'both drawings are on both phones');
  const at = (p: P, id: string) => meetAt(game(p, id), p.store.list('game'), p.store.list('move'));
  assert.deepEqual([at(A, ids[0]), at(B, ids[1])], ids, 'each table stays');
  // And each can be guessed by the other one.
  write.tell(B.store, ids[0], { guess: 'whale' });
  write.tell(A.store, ids[1], { guess: 'moon' });
  await until(() => [A, B].every((p) => ids.every((id) => !!judged(game(p, id), p.store.list('move'), me(p), p.session.state.couple!.them))), 'both are found');
});
