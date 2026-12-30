/**
 * Head, belly, feet. Two strips of paper go round at the same time, so nobody has to wait: you draw a
 * head and fold it away, and get theirs back with only the ends of the neck to be seen. In the end
 * both strips are unfolded.
 */
import type { Drawing } from '@/data/types';

export const PARTS = ['head', 'belly', 'feet'] as const;
/** One part is as high as this on a sheet 1000 wide. */
export const TALL = 660;
/** So much of the part above can still be seen below the fold. */
export const PEEK = 46;
/** What one part may hold: a third of what fits into one message. */
export const ROOM = 3000;

/** Three drawings in the order they were made. */
export interface Folded {
  s: Drawing[];
}
/** On which strip somebody draws their part number `i`: their own, the other one’s, their own. */
export const isOwn = (i: number) => i !== 1;

/** The three parts of the strip that `mine` has begun. */
export function strip(mine: Folded | undefined, theirs: Folded | undefined): (Drawing | undefined)[] {
  return [mine?.s[0], theirs?.s[1], mine?.s[2]];
}
/** What lies right above the part I am going to draw now. */
export const above = (mine: Folded | undefined, theirs: Folded | undefined): Drawing | undefined => {
  const i = mine?.s.length ?? 0;
  return i === 1 ? theirs?.s[0] : i === 2 ? theirs?.s[1] : undefined;
};
/** Can I go on? For the belly and for the feet I need the strip back from them. */
export const canDraw = (mine: Folded | undefined, theirs: Folded | undefined) => {
  const i = mine?.s.length ?? 0;
  return i < PARTS.length && (theirs?.s.length ?? 0) >= i;
};

/** The whole creature on one long sheet. The edges lie over each other as they did when it was folded. */
export function whole(parts: readonly (Drawing | undefined)[]): Drawing {
  const step = TALL - PEEK;
  return {
    h: step * (PARTS.length - 1) + TALL,
    s: parts.flatMap((d, i) => (d?.s ?? []).map((k) => ({ ...k, p: k.p.length ? [k.p[0], k.p[1] + step * i, ...k.p.slice(2)] : k.p }))),
  };
}
