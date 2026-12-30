/** The pretend partner plays along: not badly, but she lets herself be beaten. */
import { store } from '@/data';
import type { Doc } from '@/data/types';
import type { Drawn } from '@/games/boards/Draw';
import { Boats, scatter } from '@/games/boats';
import { Carrom } from '@/games/carrom';
import { type Hands } from '@/games/cricket';
import { canDraw, type Folded } from '@/games/fold';
import { Ludo } from '@/games/ludo';
import { type Cones, CONES, edgesOf, Four, type Hidden, KNOW, LYING, needed, Pairs, Quilt } from '@/games/rules';
import { close, ROUND } from '@/games/scribble';
import { keptBy, matchOf, tableOf, waitingFor } from '@/games/table';
import { type Pulls, ROUNDS, TICKS } from '@/games/tug';

import { strikeOf } from './aim';
import { herParts, piece, stone } from './hands';
import { DEMO } from './seed';
import { smile } from './smile';

const pick = <A,>(a: readonly A[]) => a[Math.floor(Math.random() * a.length)];

function quilt(q: Quilt): number {
  const free = Array.from({ length: LYING * 2 }, (_, e) => e).filter((e) => !q.sewn.has(e));
  const left = (p: number) => edgesOf(p).filter((e) => !q.sewn.has(e));
  const closes = free.find((e) => q.patches.some((p, i) => !p && left(i).length === 1 && left(i)[0] === e));
  if (closes !== undefined && Math.random() < 0.85) return closes;
  const safe = free.filter((e) => !q.patches.some((p, i) => !p && left(i).length === 2 && left(i).includes(e)));
  return pick(safe.length ? safe : free);
}
function four(f: Four): number {
  const can = f.cols.map((c, i) => (c.length < 6 ? i : -1)).filter((i) => i >= 0);
  const wins = (who: string) => can.find((x) => {
    const t = new Four(f.who, who);
    t.cols = f.cols.map((c) => [...c]);
    return t.play(x, who)?.over?.won === who;
  });
  const [win, block] = [wins(DEMO.them), wins(DEMO.me)];
  if (win !== undefined) return win;
  if (block !== undefined && Math.random() < 0.7) return block;
  return pick([...can, 3, 3].filter((x) => can.includes(x)));
}
function pairs(g: Pairs): [number, number] {
  const free = g.cards.map((_, i) => i).filter((i) => !g.found[i]);
  const a = pick(free);
  const twin = free.find((i) => i !== a && g.cards[i] === g.cards[a])!;
  return [a, Math.random() < 0.34 ? twin : pick(free.filter((i) => i !== a))];
}

const say = (id: string, n: number, v: Drawn) => void store.put('move', { game: id, n, v }, { by: DEMO.them });
const quietFor = (moves: Doc<'move'>[]) => Date.now() - Math.max(0, ...moves.filter((m) => m.by === DEMO.them).map((m) => m.at));

/** One stroke after the other. And while you guess she says how warm you are, more or less. */
function draws(id: string, moves: Doc<'move'>[]): boolean {
  const page = moves.find((m) => m.d.n === 0);
  const [sheet, done] = [page?.d.v as Drawn | undefined, (page?.d.v as Drawn | undefined)?.ink?.s.length ?? 0];
  const left = Math.max(0, ROUND - (Date.now() - (page?.at ?? Date.now())) / 1000);
  const put = (v: Drawn) => void store.put('move', { game: id, n: 0, v }, { id: `move:${id}:0`, by: DEMO.them });
  if (left <= 0) {
    put({ ...sheet, open: undefined, left: 0 });
    store.edit<'game'>(id, { over: {} });
    return false;
  }
  if (done < smile.s.length) put({ word: 'smile', ink: { h: smile.h, s: smile.s.slice(0, done + 1) }, open: 1, left });
  const mine = moves.filter((m) => m.by === DEMO.me && (m.d.v as Drawn).guess);
  const last = moves.filter((m) => m.d.n).at(-1);
  if (mine.length && last?.by === DEMO.me) say(id, moves.length, { say: close((last.d.v as Drawn).guess ?? '', 'smile') ? 'almost!' : pick(['cold', 'warm', 'haha, no', 'look again']) });
  return true;
}
/** She is wrong a few times before it dawns on her. */
function guesses(id: string, moves: Doc<'move'>[]): boolean {
  const page = moves.find((m) => m.d.n === 0);
  const sheet = page?.d.v as Drawn | undefined;
  if (!page || !sheet?.ink?.s.length) return !!sheet;
  if (quietFor(moves) < 5200) return true;
  const said = moves.filter((m) => m.by === DEMO.them).map((m) => (m.d.v as Drawn).guess);
  if (said.length >= 3 || (said.length >= 2 && sheet.ink.s.length >= 4)) {
    say(id, moves.length, { guess: sheet.word });
    // The clock has gone on since the last stroke.
    const took = sheet.left === undefined ? undefined : ROUND - sheet.left + (Date.now() - page.up) / 1000;
    store.edit<'game'>(id, { over: { won: DEMO.them, ...(took ? { score: Math.max(1, Math.round(took)) } : {}) } });
    return false;
  }
  say(id, moves.length, { guess: pick(['potato', 'your handwriting', 'a very tired horse', 'soup', 'a hat for a cat', 'my uncle'].filter((x) => !said.includes(x))) });
  return true;
}

/** Looks whether it is her turn anywhere, and plays. */
export function herMove(id: string): boolean {
  const g = store.get<'game'>(id);
  if (!g || g.d.over) return false;
  const moves = store.list('move').filter((m) => m.d.game === id);
  const put = (v: unknown, own = false) => void store.put('move', { game: id, n: moves.length, v }, { id: own ? `move:${id}:${DEMO.them}` : `move:${id}:${moves.length}`, by: DEMO.them });
  if (g.d.g === 'know') {
    if (moves.some((m) => m.by === DEMO.them)) return false;
    put({ me: Array.from({ length: KNOW }, () => pick([0, 1] as const)), you: Array.from({ length: KNOW }, () => pick([0, 1] as const)) }, true);
    const mine = moves.length > 0;
    if (mine) store.edit<'game'>(id, { over: {} });
    return false;
  }
  if (g.d.g === 'gelato') {
    const own = keptBy<Cones>(moves, DEMO.them);
    if ((own?.tries.length ?? 0) >= CONES) return false;
    put({ tries: [...(own?.tries ?? []), 4 + Math.floor(Math.random() * 9)] } satisfies Cones, true);
    return true;
  }
  if (g.d.g === 'word') {
    const own = keptBy<Hidden>(moves, DEMO.them);
    const mine = keptBy<Hidden>(moves, DEMO.me);
    if (!own) return put({ word: pick(['AMORE', 'KISS', 'GELATO', 'SUNDAY', 'HONEY']), tries: [] } satisfies Hidden, true), true;
    if (!mine || needed(own.tries, mine.word) !== undefined) return false;
    // She gets warmer with every try.
    const warm = 0.25 + own.tries.length * 0.22;
    put({ ...own, tries: [...own.tries, Array.from(mine.word, (c) => (Math.random() < warm ? c : pick([...'AEIORSTLN']))).join('')] } satisfies Hidden, true);
    return true;
  }
  if (g.d.g === 'cricket') {
    // One at a time, a moment after me or before me.
    const [own, mine] = [keptBy<Hands>(moves, DEMO.them)?.p ?? [], keptBy<Hands>(moves, DEMO.me)?.p ?? []];
    if (matchOf(g, moves, DEMO.me, DEMO.them).end !== undefined || own.length > mine.length) return false;
    put({ p: [...own, 1 + Math.floor(Math.random() * 6)] } satisfies Hands, true);
    return false;
  }
  if (g.d.g === 'tug') {
    const [own, mine] = [keptBy<Pulls>(moves, DEMO.them)?.r ?? [], keptBy<Pulls>(moves, DEMO.me)?.r ?? []];
    if (own.length >= mine.length || own.length >= ROUNDS) return false;
    // About as strong as I was, sometimes a little more.
    const n = Math.max(24, (mine[own.length].at(-1) ?? 40) * (0.86 + Math.random() * 0.22));
    put({ r: [...own, Array.from({ length: TICKS }, (_, i) => Math.round((n * (i + 1)) / TICKS))] } satisfies Pulls, true);
    return false;
  }
  if (g.d.g === 'fold') {
    const [own, mine] = [keptBy<Folded>(moves, DEMO.them), keptBy<Folded>(moves, DEMO.me)];
    const i = own?.s.length ?? 0;
    if (!canDraw(own, mine)) return false;
    put({ s: [...(own?.s ?? []), herParts[i]] } satisfies Folded, true);
    return true;
  }
  if (g.d.g === 'boats') {
    const b = tableOf(g, moves, DEMO.me, DEMO.them) as Boats;
    if (!b.fleet[DEMO.them]) return put({ boats: scatter() }, true), true;
  }
  if (g.d.g === 'draw') return g.d.setup.first === DEMO.them ? draws(id, moves) : guesses(id, moves);
  if (waitingFor(g, moves, DEMO.me, DEMO.them) !== 'them') return false;
  const t = tableOf(g, moves, DEMO.me, DEMO.them);
  put(t instanceof Quilt ? quilt(t) : t instanceof Four ? four(t) : t instanceof Carrom ? strikeOf(t, 0.055) : t instanceof Ludo ? { p: piece(t) } : t instanceof Boats ? { at: stone(t) } : pairs(t as Pairs));
  return true;
}
