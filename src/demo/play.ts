/** The pretend partner plays along: not badly, but she lets herself be beaten. */
import { store } from '@/data';
import type { Drawing } from '@/data/types';
import type { Drawn } from '@/games/boards/Draw';
import { edgesOf, Four, KNOW, LYING, Pairs, Quilt } from '@/games/rules';
import { tableOf, waitingFor } from '@/games/useGame';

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
  if (g.d.g === 'draw') {
    if (g.d.setup.first === DEMO.them) {
      if (!moves.length) put({ word: 'heart', ink: smile as Drawing } satisfies Drawn);
      return false;
    }
    if (!moves.length) return false;
    const word = (moves[0].d.v as Drawn).word!;
    if (moves.length === 1) put({ guess: pick(['a potato', 'your handwriting', 'a very tired horse']) } satisfies Drawn);
    else {
      put({ guess: word } satisfies Drawn);
      store.edit<'game'>(id, { over: { won: DEMO.them } });
      return false;
    }
    return true;
  }
  if (waitingFor(g, moves, DEMO.me, DEMO.them) !== 'them') return false;
  const t = tableOf(g, moves, DEMO.me, DEMO.them);
  put(t instanceof Quilt ? quilt(t) : t instanceof Four ? four(t) : pairs(t as Pairs));
  return true;
}
