/** From a pile of messages to what lies on the page: days, little groups, and how far each of mine has come. */
import { type Way, wayOf } from '@/data/receipts';
import type { Day, Doc, DocMap, Uid } from '@/data/types';
import { FACES } from '@/features/home/casting';
import { dayOf } from '@/lib/dates';

import { gist } from './gist';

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
  /** The ticks stand here: under the last of a group, like the time, and beside any other if the next one is not as far. */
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

/** The page the rows lie on: how wide it is, and how much larger than usual somebody wants the letters. */
export interface Sheet {
  wide: number;
  scale: number;
}
/** No slip is wider than this. */
export const mostOf = (wide: number) => Math.round(Math.min(wide, 620) * 0.76);
/** How wide our letters are, from the space to "~", in hundredths of their size. Read out of the font (Alegreya Sans Medium). */
const LETTERS = [16, 26, 31, 53, 44, 84, 70, 18, 29, 30, 38, 48, 23, 31, 23, 29, 52, 35, 46, 42, 49, 42, 48, 42, 48, 48, 23, 23, 48, 48, 48, 34, 83, 59, 55, 52, 65, 49, 44, 60, 69, 28, 32, 56, 42, 79, 69, 64, 53, 64, 57, 48, 50, 63, 57, 90, 61, 54, 54, 29, 29, 29, 43, 45, 39, 47, 52, 38, 52, 46, 31, 49, 52, 25, 28, 47, 25, 80, 52, 49, 51, 51, 33, 38, 33, 52, 43, 68, 45, 44, 42, 29, 31, 29, 48];
/** What we have not got comes from the phone. An emoji counts as two halves, and Bangla is written in many small parts. */
const wideOf = (c: number) => (c >= 32 && c < 127 ? LETTERS[c - 32] : c >= 0xd800 && c < 0xe000 ? 62 : 45);
/** How many lines that becomes. Word by word, as the phone breaks it. */
export function linesOf(text: string, room: number, size: number): number {
  let n = 0;
  for (const line of text.split('\n')) {
    n++;
    let x = 0;
    let word = 0;
    for (let i = 0; i <= line.length; i++) {
      const c = i < line.length ? line.charCodeAt(i) : 32;
      if (c !== 32) {
        word += (wideOf(c) * size) / 100;
        continue;
      }
      if (x && x + word > room) {
        n++;
        x = 0;
      }
      // One that is longer than a line is broken wherever it ends.
      for (; word > room; word -= room) n++;
      x += word + (LETTERS[0] * size) / 100;
      word = 0;
    }
  }
  return n;
}
/** How wide a print is, compared to its height. */
export const ratioOf = (p?: { w: number; h: number }) => Math.max(0.72, Math.min(1.5, (p?.w ?? 1) / (p?.h ?? 1)));

/** About how tall a message is, in points. The numbers are those of `Slip.tsx`, and tests hold them to what a phone has measured. */
function tallOf({ m, last, re }: Said, { wide, scale }: Sheet): number {
  const { d } = m;
  const most = mostOf(wide);
  const large = Math.min(scale, 1.4);
  const quote = d.re ? 20 + 19 * Math.min(2, linesOf(gist(re), most - 44, 15)) : 0;
  const print = Math.min(236, most);
  const body = {
    text: bigEmoji(d.text) && !d.re ? 58 : 16 + quote + 24 * large * linesOf(d.text ?? '', most - 34, 17 * large),
    photo: 18 + print * (d.text ? 0.055 : 0.198) + (print * 0.89) / ratioOf(d.photo) + (d.text ? 35 : 0),
    voice: 50 + quote,
    sticker: d.sticker && !(d.sticker in FACES) ? 128 : 138,
    doodle: (Math.min(232, most) * (d.ink?.h ?? 1000)) / 1000,
    note: 104,
  }[d.t];
  return Math.round(3 + body + (m.me || last ? 24 : 0) + (last ? 9 : 0));
}

/**
 * The name under which a row goes: whatever has the same name can lie where another one lay, and is as tall.
 * The number at its end says how tall. `guess.ts` tells why the list has to know.
 */
export function kindOf(r: Row, sheet: Sheet): string {
  if (r.t === 'day') return 'day|48';
  const old = names.get(r);
  if (old?.sheet === sheet) return old.name;
  const name = `${r.m.d.t}${r.last ? ' time' : ''}${r.m.d.re ? ' quote' : ''}${r.m.me ? ' mine' : ''}|${tallOf(r, sheet)}`;
  names.set(r, { sheet, name });
  return name;
}
/** The list asks for it again and again, also in the middle of a scroll. */
const names = new WeakMap<Said, { sheet: Sheet; name: string }>();

/** What a message is, in a few words: for answers, notifications and the list of kept things. */
export { gist };
