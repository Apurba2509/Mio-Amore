/** From a pile of messages to what lies on the page: days, little groups, and how far they have read. */
import type { Day, Doc, Uid } from '@/data/types';
import { dayOf } from '@/lib/dates';

export type Msg = Doc<'msg'>;
export type Row =
  | { t: 'day'; id: string; day: Day }
  | {
      t: 'msg';
      id: string;
      m: Msg;
      mine: boolean;
      /** First and last of a few said in one breath. */
      first: boolean;
      last: boolean;
      /** The other person has read up to here. */
      seen: boolean;
      /** How they feel about it, by author. */
      reacts: { by: Uid; e: string }[];
      /** What it answers. */
      re?: Msg;
      /** Written for later: it is still only mine, and goes out by itself then. */
      opens?: number;
    };

/** Said within this time, by the same person, belongs together. */
const BREATH = 4 * 60_000;

export function rowsOf(msgs: Msg[], reacts: Doc<'react'>[], me: Uid, theirSeen: number, get: (id: string) => Msg | undefined, opens: (id: string) => number | undefined = () => undefined): Row[] {
  const rows: Row[] = [];
  const by = new Map<string, { by: Uid; e: string }[]>();
  for (const r of reacts) if (r.d.e) by.set(r.d.on, [...(by.get(r.d.on) ?? []), { by: r.by, e: r.d.e }]);
  let read: string | undefined;
  for (let i = msgs.length - 1; i >= 0; i--) if (msgs[i].by === me && !msgs[i].me && msgs[i].at <= theirSeen) {
    read = msgs[i].id;
    break;
  }
  const together = (a?: Msg, b?: Msg) => !!a && !!b && a.by === b.by && b.at - a.at < BREATH && dayOf(a.at) === dayOf(b.at);
  let day = '';
  msgs.forEach((m, i) => {
    const d = dayOf(m.at);
    if (d !== day) rows.push({ t: 'day', id: `day:${d}`, day: (day = d) });
    rows.push({ t: 'msg', id: m.id, m, mine: m.by === me, first: !together(msgs[i - 1], m), last: !together(m, msgs[i + 1]), seen: m.id === read, reacts: by.get(m.id) ?? [], re: m.d.re ? get(m.d.re) : undefined, opens: m.me ? opens(m.id) : undefined });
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
