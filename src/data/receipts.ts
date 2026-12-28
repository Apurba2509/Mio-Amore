/**
 * One tick, two ticks, blue: how far something I wrote has come.
 *
 * Each of you has one page (`seen:<uid>`) which says how far the other one's messages have arrived
 * on this phone, and how far they have been read. Both are times of messages, so they come from the
 * clock of whoever wrote them, and two clocks that do not agree change nothing.
 */
import type { Doc, DocMap, Uid } from './types';

/** When something was really said. A photo is chosen first and sent when it is ready, and what was written for later counts from its day on. */
export const saidAt = (m: { at: number; up: number }) => Math.max(m.at, m.up);

/** Two phones may disagree by this much. A clock that somebody has set to next year must not take everything along. */
const APART = 10 * 60_000;
/**
 * The time for something I say now. Never before the newest thing that already lies here: if their clock is a
 * minute ahead of mine, my answer would otherwise appear above the question. `msgs`: the oldest first.
 */
export function nextAt(msgs: readonly { at: number }[], now = Date.now()): number {
  const last = msgs[msgs.length - 1]?.at ?? 0;
  return last >= now && last - now < APART ? last + 1 : now;
}

/** The newest thing somebody has said. 0 if there is nothing. */
export function newestOf(msgs: readonly Doc<'msg'>[], by: Uid | undefined): number {
  let at = 0;
  for (const m of msgs) if (m.by === by && !m.me) at = Math.max(at, saidAt(m));
  return at;
}

/** Still here, on the server, on their phone, read. */
export type Way = 'waiting' | 'sent' | 'got' | 'read';
export const WAYS: readonly Way[] = ['waiting', 'sent', 'got', 'read'];

/** `waits`: it has not left this phone yet, or its photo has not. */
export function wayOf(m: { at: number; up: number }, theirs: DocMap['seen'] | undefined, waits: boolean): Way {
  if (waits) return 'waiting';
  const t = saidAt(m);
  if (t <= (theirs?.upTo ?? 0)) return 'read';
  return t <= (theirs?.got ?? 0) ? 'got' : 'sent';
}
