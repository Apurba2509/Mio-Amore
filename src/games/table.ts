/** From the documents of a game to its board, and to whose turn it is. Pure: both phones come to the same answer by themselves. */
import type { Doc, Uid } from '@/data/types';

import { type Cones, CONES, type End, Four, type Hidden, highest, needed, Pairs, Quilt, replay } from './rules';
import { heardAs } from './scribble';

export type GameDoc = Doc<'game'>;

/** Whose move is it? For the list of games that are going on. */
export function waitingFor(g: GameDoc, moves: Doc<'move'>[], uid: Uid, them: Uid | undefined): 'me' | 'them' | 'over' {
  if (g.d.over) return 'over';
  const mine = moves.filter((m) => m.d.game === g.id);
  if (g.d.g === 'know') return mine.some((m) => m.by === uid) ? 'them' : 'me';
  if (g.d.g === 'gelato' || g.d.g === 'word') {
    if (judged(g, moves, uid, them)) return 'over';
    // Nobody waits for the other one here. It is my turn as long as I have something to do.
    if (g.d.g === 'gelato') return (keptBy<Cones>(mine, uid)?.tries.length ?? 0) < CONES ? 'me' : 'them';
    const [own, theirs] = [keptBy<Hidden>(mine, uid), keptBy<Hidden>(mine, them)];
    return !own || (theirs && needed(own.tries, theirs.word) === undefined) ? 'me' : 'them';
  }
  // As long as the drawing is not done it is the turn of the one who draws, although the other one may guess already.
  if (g.d.g === 'draw') return (drawingOf(g, mine) === 'done') === (g.d.setup.first === uid) ? 'them' : 'me';
  const t = tableOf(g, mine, uid, them);
  return t.over ? 'over' : t.turn === uid ? 'me' : 'them';
}

/** The page the drawing is on. Only the one who draws can have written it. */
export const sheetOf = (g: GameDoc, moves: Doc<'move'>[]) => moves.find((m) => m.d.game === g.id && m.d.n === 0 && m.by === g.d.setup.first);
/** How far the drawing is. While somebody is at it, it grows on both phones, stroke by stroke. */
export function drawingOf(g: GameDoc, moves: Doc<'move'>[]): 'none' | 'open' | 'done' {
  const page = sheetOf(g, moves)?.d.v as { open?: 1 } | undefined;
  return !page ? 'none' : page.open ? 'open' : 'done';
}

/** In some games each of you writes on one own sheet, again and again. This is what is on it now. */
export const keptBy = <V>(moves: Doc<'move'>[], who: Uid | undefined): V | undefined => moves.find((m) => m.by === who)?.d.v as V | undefined;

/** The end of a game in which both do the same thing for themselves: when both are through, and who did better. */
export function judged(g: GameDoc, moves: Doc<'move'>[], uid: Uid, them: Uid | undefined): End | undefined {
  const of = moves.filter((m) => m.d.game === g.id);
  if (!them) return undefined;
  if (g.d.g === 'gelato') {
    const [a, b] = [keptBy<Cones>(of, uid), keptBy<Cones>(of, them)];
    if ((a?.tries.length ?? 0) < CONES || (b?.tries.length ?? 0) < CONES) return undefined;
    return highest(a) === highest(b) ? { tie: 1 } : { won: highest(a) > highest(b) ? uid : them };
  }
  if (g.d.g === 'draw') {
    // Whatever a clock said on whichever phone: a right guess is a right guess.
    const word = (sheetOf(g, of)?.d.v as { word?: string } | undefined)?.word;
    const right = word && of.find((m) => m.by !== g.d.setup.first && heardAs((m.d.v as { guess?: string }).guess ?? '', word) === 'right');
    return right ? { won: right.by, ...((right.d.v as { score?: number }).score ? { score: (right.d.v as { score: number }).score } : {}) } : undefined;
  }
  if (g.d.g === 'word') {
    const [a, b] = [keptBy<Hidden>(of, uid), keptBy<Hidden>(of, them)];
    const [x, y] = [a && b && needed(a.tries, b.word), a && b && needed(b.tries, a.word)];
    if (!x || !y) return undefined;
    return x === y ? { tie: 1 } : { won: x < y ? uid : them };
  }
  return undefined;
}

/** How it ended, for both phones the same. What the moves say counts more than what somebody has written down. */
export function overOf(g: GameDoc, moves: Doc<'move'>[], uid: Uid, them: Uid | undefined): End | undefined {
  const done = judged(g, moves, uid, them);
  if (!done?.won) return g.d.over ?? done;
  return g.d.over?.won === done.won ? { ...done, ...g.d.over } : done;
}

export function tableOf(g: GameDoc, moves: Doc<'move'>[], uid: Uid, them: Uid | undefined) {
  const first = g.d.setup.first;
  const who = [first, first === uid ? them ?? 'nobody' : uid] as const;
  const list = [...moves].sort((a, b) => a.d.n - b.d.n).map((m) => ({ by: m.by, v: m.d.v as never }));
  switch (g.d.g) {
    case 'four': return replay(new Four(who, first), list);
    case 'pairs': return replay(new Pairs(who, first, g.d.setup.seed), list);
    default: return replay(new Quilt(who, first), list);
  }
}

/**
 * "Let's play!", and both of you tap in the same second: two tables, and at each of them sits one
 * person waiting. So you meet at one of them. Both phones choose the same one without asking each
 * other. Twins are two tables that came after the same one (`setup.after`): neither of you knew of the
 * other's. An older table that somebody has left alone is no twin, and leads nobody away.
 *
 * What one of you has made for the other one is never put away for it: a drawing, a hidden word,
 * three cones of ice cream. If both have made something, without a signal for example, both stay.
 */
export function meetAt(g: GameDoc, games: GameDoc[], moves: Doc<'move'>[]): string {
  const twin = games.find((x) => x.d.g === g.d.g && x.by !== g.by && x.d.setup.after === g.d.setup.after);
  if (!twin || g.d.over || twin.d.over) return g.id;
  /** Nobody, one of you, or both. */
  const sat = (x: GameDoc) => new Set(moves.filter((m) => m.d.game === x.id).map((m) => m.by)).size;
  const [here, there] = [sat(g), sat(twin)];
  if (here > 1) return g.id;
  if (there > 1) return twin.id;
  const inTurns = g.d.g === 'quilt' || g.d.g === 'four' || g.d.g === 'pairs';
  if (!inTurns && here) return g.id;
  if (!inTurns && there) return twin.id;
  return g.id < twin.id ? g.id : twin.id;
}
