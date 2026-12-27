/** From a pile of messages to what lies on the page: days, little groups, and how far each of mine has come. */
import { type Way, wayOf } from '@/data/receipts';
import type { Day, Doc, DocMap, Uid } from '@/data/types';
import { dayOf } from '@/lib/dates';

export type Msg = Doc<'msg'>;
export interface Said {
  t: 'msg';
  id: string;
  m: Msg;
  mine: boolean;
  /** First and last of a few said in one breath. */
  first: boolean;
  last: boolean;
  /** How far it has come, if it is mine and meant for them. */
  way?: Way;
  /** The ticks stand here: under the last of a group, like the time, and wherever the next one is not as far. */
  ticks: boolean;
  /** How they feel about it, by author. */
  reacts: { by: Uid; e: string }[];
  /** What it answers. */
  re?: Msg;
  /** Written for later: it is still only mine, and goes out by itself then. */
  opens?: number;
}
export type Row = { t: 'day'; id: string; day: Day } | Said;

/**
 * The row every message had last time. Whenever something small happens, a tick for example, all rows are
 * worked out anew, but a row in which nothing is different stays the very same object. Then its slip
 * of paper is not drawn again. Without this, one tick redraws the whole page, just when somebody types on.
 */
const known = new WeakMap<Msg, Said>();
const PLAIN = ['mine', 'first', 'last', 'way', 'ticks', 're', 'opens'] as const;
function kept(row: Said): Said {
  const old = known.get(row.m);
  if (old && PLAIN.every((k) => old[k] === row[k]) && old.reacts.length === row.reacts.length && old.reacts.every((r, i) => r.by === row.reacts[i].by && r.e === row.reacts[i].e)) return old;
  known.set(row.m, row);
  return row;
}

/** Said within this time, by the same person, belongs together. */
const BREATH = 4 * 60_000;

export interface Page {
  msgs: Msg[];
  reacts?: Doc<'react'>[];
  me: Uid;
  /** What their phone says about my messages. */
  theirs?: DocMap['seen'];
  /** Has not left this phone yet. */
  waits?: (m: Msg) => boolean;
  get?: (id: string) => Msg | undefined;
  opens?: (id: string) => number | undefined;
}

export function rowsOf({ msgs, reacts = [], me, theirs, waits = () => false, get = () => undefined, opens = () => undefined }: Page): Row[] {
  const rows: Row[] = [];
  const by = new Map<string, { by: Uid; e: string }[]>();
  for (const r of reacts) if (r.d.e) by.set(r.d.on, [...(by.get(r.d.on) ?? []), { by: r.by, e: r.d.e }]);
  const ways = msgs.map((m) => (m.by === me && !m.me ? wayOf(m, theirs, waits(m)) : undefined));
  const together = (a?: Msg, b?: Msg) => !!a && !!b && a.by === b.by && b.at - a.at < BREATH && dayOf(a.at) === dayOf(b.at);
  let day = '';
  msgs.forEach((m, i) => {
    const d = dayOf(m.at);
    if (d !== day) rows.push({ t: 'day', id: `day:${d}`, day: (day = d) });
    const last = !together(m, msgs[i + 1]);
    rows.push(kept({ t: 'msg', id: m.id, m, mine: m.by === me, first: !together(msgs[i - 1], m), last, way: ways[i], ticks: !!ways[i] && (last || ways[i + 1] !== ways[i]), reacts: by.get(m.id) ?? [], re: m.d.re ? get(m.d.re) : undefined, opens: m.me ? opens(m.id) : undefined }));
  });
  return rows;
}

// Written out, because the phone's engine may not know the names of Unicode groups.
const PIC = '[\\u{2190}-\\u{2BFF}\\u{3030}\\u{303D}\\u{1F000}-\\u{1FAFF}](?:\\uFE0F|[\\u{1F3FB}-\\u{1F3FF}])*';
const FEW = new RegExp(`^(?:(?:[\\u{1F1E6}-\\u{1F1FF}]{2}|${PIC}(?:\\u200D${PIC})*)\\s*){1,3}$`, 'u');
/** One to three emoji and nothing else are said large, without paper. */
export const bigEmoji = (text?: string) => !!text && text.length < 48 && FEW.test(text);

/** What a message is, in a few words: for answers, notifications and the list of kept things. */
export { gist } from './gist';
