/** The small rules of "What is it?": the words, the clock, the letters that show up, and how close a guess is. Pure, tested. */
import { WORDS } from '@/content/games';

import { sameWord, shuffled } from './rules';

/** Seconds for one drawing, if both of you sit at the table. */
export const ROUND = 90;
/** With so many seconds left a letter shows up. */
export const SHOWS = [45, 20];
/** Nobody is waiting: then there is no clock, but after so many seconds of looking a letter shows up as well. */
export const LATER = [25, 55];

export const SORTS = ['easy', 'medium', 'tricky'] as const;
/**
 * Three words to choose from, one of each sort, by chance. `had`: everything the two of you have drawn or
 * been offered before, the oldest first. None of that comes again until all the others have had their
 * turn, and then the ones that are longest ago begin.
 */
export function offer(had: readonly string[], chance: () => number = Math.random): string[] {
  const last = new Map(had.map((w, i) => [w, i]));
  return SORTS.map((k) => {
    const fresh = WORDS[k].filter((w) => !last.has(w));
    const from: readonly string[] = fresh.length ? fresh : [...WORDS[k]].sort((a, b) => last.get(a)! - last.get(b)!).slice(0, Math.ceil(WORDS[k].length / 3));
    return from[Math.floor(chance() * from.length)];
  });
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

/** What people wrap a guess in: "is it a house?", "maybe a horse". */
const AROUND = new Set('a an the is it its i im this that maybe perhaps think guess oh um uh or and my some kind of like looks'.split(' '));
/** Nobody guesses with one of these. Whoever writes it is talking, also in Bangla and Hindi. */
const TALK = new Set(('what whats why how who where when no not nope yes yeah yep ok okay wait stop please more less again bigger smaller closer draw drawing go on done give up hint help idk dont cant know idea too so very '
  + 'lol haha hahaha hehe wow omg hm hmm nice good great cute funny pretty sorry ready you your u me we he she hi hey hello love '
  + 'ki eta eita na nah haan accha acha arre keno bujhlam bujhini jani bolo kya hai nahi').split(' '));

/** What is left of a line without all that. */
const left = (line: string) => line.split(/\s+/).map(plain).filter((w) => w && !AROUND.has(w));
export const core = (line: string) => left(line).join('');

/**
 * What somebody has said who guesses. There is only one line to write on, and nobody wants to choose first:
 * a word is a guess, a sentence is talk, and if the word is in it, it was right. "Draw it bigger" used to be
 * a wrong guess, with a noise.
 */
export function heardAs(line: string, word: string): 'right' | 'guess' | 'talk' {
  if (sameWord(line, word) || sameWord(core(line), word) || line.split(/\s+/).some((w) => sameWord(w, word))) return 'right';
  const words = left(line);
  return words.length && words.length < 4 && !words.some((w) => TALK.has(w)) ? 'guess' : 'talk';
}

/** Would this line tell the word? Whoever draws may say a lot, but not that. */
export const tells = (line: string, word: string) => plain(line).includes(plain(word));
