/** The small rules of "What is it?": the words, the clock, the letters that show up, and how close a guess is. Pure, tested. */
import { WORDS } from '@/content/games';

import { dice, sameWord, shuffled } from './rules';

/** Seconds for one drawing, if both of you sit at the table. */
export const ROUND = 90;
/** With so many seconds left a letter shows up. */
export const SHOWS = [45, 20];
/** Nobody is waiting: then there is no clock, but after so many seconds of looking a letter shows up as well. */
export const LATER = [25, 55];

export const SORTS = ['easy', 'medium', 'tricky'] as const;
/** One of each sort. `again`: how often somebody has asked for others. */
export function choices(seed: number, again = 0): string[] {
  const r = dice((seed ^ ((again + 1) * 0x9e3779b1)) >>> 0);
  return SORTS.map((k) => WORDS[k][Math.floor(r() * WORDS[k].length)]);
}

/** Which letters are given away. Both phones find the same ones without telling each other. A short word keeps more to itself. */
export function given(word: string, seed: number, n: number): Set<number> {
  return new Set(shuffled(Array.from(word, (_, i) => i), seed).slice(0, Math.min(n, word.length < 5 ? 1 : 2)));
}

/* ------------------------------------------------------------- the clock */

export interface Clock {
  /** Seconds that were left when it began to run. */
  left: number;
  /** Since when it runs. 0: it stands still, because one of you is away. */
  since: number;
}
export const remaining = (c: Clock, now = Date.now()) => Math.max(0, c.since ? c.left - (now - c.since) / 1000 : c.left);
/** Lets it run or stand still. Nothing is lost, and nothing is won. */
export const turn = (c: Clock, on: boolean, now = Date.now()): Clock => (!!c.since === on ? c : { left: remaining(c, now), since: on ? now : 0 });
/** What the other phone said. A second more or less is only the way it took. */
export const agree = (c: Clock | undefined, left: number, on: boolean, now = Date.now()): Clock =>
  c && !!c.since === on && Math.abs(remaining(c, now) - left) < 1.3 ? c : { left, since: on ? now : 0 };

/* ------------------------------------------------------------- the words */

const plain = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z]/g, '');

/** How many letters have to change to make one word of the other. */
export function apart(a: string, b: string): number {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    row = next;
  }
  return row[b.length];
}

/** Not right, but so close that it would be unkind to say nothing. */
export function close(guess: string, word: string): boolean {
  if (sameWord(guess, word)) return false;
  const [a, b] = [plain(guess), plain(word)];
  return a.length > 2 && apart(a, b) <= (b.length > 6 ? 2 : 1);
}

/** Would this line tell the word? Whoever draws may say a lot, but not that. */
export const tells = (line: string, word: string) => plain(line).includes(plain(word));
