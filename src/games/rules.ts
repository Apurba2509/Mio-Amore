/**
 * The rules of the games, and nothing else. A game is its beginning plus the
 * moves in order, so both phones always come to the same board, and a game can
 * be put down and picked up days later.
 */
import type { Uid } from '@/data/types';

/** The same shuffled order on both phones. */
export function dice(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function shuffled<T>(list: readonly T[], seed: number): T[] {
  const r = dice(seed);
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

export interface End {
  won?: Uid;
  tie?: 1;
}
export interface Table<M> {
  turn: Uid;
  over?: End;
  /** Undefined if this may not be played now. */
  play(m: M, by: Uid): this | undefined;
}
const other = (p: readonly [Uid, Uid], u: Uid) => (p[0] === u ? p[1] : p[0]);

/* ---------------------------------------------------------------- the quilt */

/** Dots and boxes, sewn. Close a patch and it is yours, and you sew on. */
export const QUILT = 5;
/** Threads lying down come first, row by row, then the ones standing up. */
export const LYING = QUILT * (QUILT + 1);
export const edgesOf = (patch: number) => {
  const [x, y] = [patch % QUILT, Math.floor(patch / QUILT)];
  return [y * QUILT + x, (y + 1) * QUILT + x, LYING + y * (QUILT + 1) + x, LYING + y * (QUILT + 1) + x + 1];
};
export class Quilt implements Table<number> {
  turn: Uid;
  over?: End;
  sewn = new Map<number, Uid>();
  patches: (Uid | undefined)[] = Array(QUILT * QUILT).fill(undefined);
  last?: number;
  constructor(readonly who: readonly [Uid, Uid], first: Uid) {
    this.turn = first;
  }
  count = (u: Uid) => this.patches.filter((p) => p === u).length;
  play(edge: number, by: Uid) {
    if (this.over || by !== this.turn || !Number.isInteger(edge) || edge < 0 || edge >= LYING * 2 || this.sewn.has(edge)) return undefined;
    this.sewn.set(edge, by);
    this.last = edge;
    let closed = 0;
    this.patches.forEach((p, i) => {
      if (p === undefined && edgesOf(i).every((e) => this.sewn.has(e))) {
        this.patches[i] = by;
        closed++;
      }
    });
    if (!closed) this.turn = other(this.who, by);
    if (this.patches.every((p) => p !== undefined)) {
      const [a, b] = this.who.map(this.count);
      this.over = a === b ? { tie: 1 } : { won: this.who[a > b ? 0 : 1] };
    }
    return this;
  }
}

/* ------------------------------------------------------------ four pompoms */

export const [COLS, ROWS] = [7, 6];
export class Four implements Table<number> {
  turn: Uid;
  over?: End;
  /** Column by column, from the bottom. */
  cols: Uid[][] = Array.from({ length: COLS }, () => []);
  line?: [number, number][];
  last?: [number, number];
  constructor(readonly who: readonly [Uid, Uid], first: Uid) {
    this.turn = first;
  }
  play(col: number, by: Uid) {
    if (this.over || by !== this.turn || !this.cols[col] || this.cols[col].length >= ROWS) return undefined;
    this.cols[col].push(by);
    const [x, y] = (this.last = [col, this.cols[col].length - 1]);
    for (const [dx, dy] of [[1, 0], [0, 1], [1, 1], [1, -1]]) {
      const run: [number, number][] = [[x, y]];
      for (const s of [1, -1]) for (let k = 1; this.cols[x + dx * k * s]?.[y + dy * k * s] === by; k++) run.push([x + dx * k * s, y + dy * k * s]);
      if (run.length >= 4) {
        this.line = run;
        this.over = { won: by };
      }
    }
    if (!this.over && this.cols.every((c) => c.length === ROWS)) this.over = { tie: 1 };
    this.turn = other(this.who, by);
    return this;
  }
}

/* ------------------------------------------------------------------- pairs */

export const PAIRS = 10;
export class Pairs implements Table<[number, number]> {
  turn: Uid;
  over?: End;
  cards: number[];
  found: (Uid | undefined)[] = Array(PAIRS * 2).fill(undefined);
  last?: { a: number; b: number; by: Uid; ok: boolean };
  constructor(readonly who: readonly [Uid, Uid], first: Uid, seed: number) {
    this.turn = first;
    this.cards = shuffled(Array.from({ length: PAIRS * 2 }, (_, i) => i >> 1), seed);
  }
  count = (u: Uid) => this.found.filter((f) => f === u).length / 2;
  play([a, b]: [number, number], by: Uid) {
    if (this.over || by !== this.turn || a === b || this.cards[a] === undefined || this.cards[b] === undefined || this.found[a] || this.found[b]) return undefined;
    const ok = this.cards[a] === this.cards[b];
    this.last = { a, b, by, ok };
    if (ok) this.found[a] = this.found[b] = by;
    else this.turn = other(this.who, by);
    if (this.found.every(Boolean)) {
      const [x, y] = this.who.map(this.count);
      this.over = x === y ? { tie: 1 } : { won: this.who[x > y ? 0 : 1] };
    }
    return this;
  }
}

/* ---------------------------------------------------------- draw and guess */

/** Words are compared the way a kind person would: no capitals, no accents, no "a" in front, one slip of the finger. */
export function sameWord(guess: string, word: string): boolean {
  const plain = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/^(an?|the|il|la|un|una)\s+/, '').replace(/[^a-z0-9]/g, '');
  const [a, b] = [plain(guess), plain(word)];
  if (!a) return false;
  if (a === b || a === `${b}s` || `${a}s` === b) return true;
  if (b.length < 5 || Math.abs(a.length - b.length) > 1) return false;
  // One letter wrong, missing, too many, or two swapped.
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  const rest = (x: string, y: string) => x === y;
  return rest(a.slice(i + 1), b.slice(i + 1)) || rest(a.slice(i), b.slice(i + 1)) || rest(a.slice(i + 1), b.slice(i)) || (a[i] === b[i + 1] && a[i + 1] === b[i] && rest(a.slice(i + 2), b.slice(i + 2)));
}

/* --------------------------------------------------- how well do you know me */

export const KNOW = 7;
/** Each says what is true for themselves, and what they think is true for the other. */
export interface Known {
  me: (0 | 1)[];
  you: (0 | 1)[];
}
/** How often I was right about you. */
export const knows = (mine: Known, theirs: Known) => mine.you.filter((v, i) => v === theirs.me[i]).length;

/** Builds the board from its moves. A move that breaks the rules, or came twice, is passed over. */
export function replay<M, T extends Table<M>>(table: T, moves: { by: Uid; v: M }[]): T {
  for (const m of moves) table.play(m.v, m.by);
  return table;
}
