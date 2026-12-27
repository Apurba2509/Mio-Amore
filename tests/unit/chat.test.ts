/** From a pile of messages to a page. */
import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { Doc } from '@/data/types';
import { newestOf, wayOf } from '@/data/receipts';
import { bigEmoji, gist, type Msg, rowsOf } from '@/features/chat/rows';

const T = new Date(2026, 11, 26, 12).getTime();
const min = 60_000;
const msg = (id: string, by: string, at: number, text = id, re?: string): Msg => ({ id, k: 'msg', by, at, up: at, d: { t: 'text', text, re } });

test('a new day gets a mark, and words said in one breath stay together', () => {
  const msgs = [msg('a', 'me', T - 26 * 60 * min), msg('b', 'you', T), msg('c', 'you', T + min), msg('d', 'you', T + 9 * min), msg('e', 'me', T + 9.5 * min)];
  const rows = rowsOf({ msgs, me: 'me' });
  assert.deepEqual(rows.map((r) => (r.t === 'day' ? r.day : `${r.id}${r.first ? '<' : ''}${r.last ? '>' : ''}`)), ['2026-12-25', 'a<>', '2026-12-26', 'b<', 'c>', 'd<>', 'e<>']);
});

/** Only what is to be seen: which message has ticks, and which ones. */
const ticks = (p: Parameters<typeof rowsOf>[0]) => rowsOf(p).flatMap((r) => (r.t === 'msg' && r.ticks ? `${r.id}:${r.way}` : []));

test('one tick, two ticks, blue: like the time they stand under the last of a group, and wherever the next one is not as far', () => {
  const msgs = [msg('a', 'me', T), msg('b', 'me', T + min), msg('c', 'me', T + 2 * min), msg('d', 'me', T + 3 * min)];
  const all = { msgs, me: 'me' };
  assert.deepEqual(ticks(all), ['d:sent'], 'nothing heard from their phone yet');
  assert.deepEqual(ticks({ ...all, waits: (m) => m.id === 'd' }), ['c:sent', 'd:waiting']);
  assert.deepEqual(ticks({ ...all, theirs: { upTo: 0, got: T + 3 * min } }), ['d:got']);
  assert.deepEqual(ticks({ ...all, theirs: { upTo: T + min, got: T + 2 * min } }), ['b:read', 'c:got', 'd:sent']);
  assert.deepEqual(ticks({ ...all, theirs: { upTo: T + 3 * min } }), ['d:read'], 'a phone that only ever says "read" is understood too');
});

test('their messages and my secrets have no ticks', () => {
  const secret = { ...msg('s', 'me', T + min), me: 1 as const };
  assert.deepEqual(ticks({ msgs: [msg('x', 'you', T - min), msg('a', 'me', T), secret, msg('b', 'me', T + 2 * min)], me: 'me', theirs: { upTo: T + 1.5 * min } }), ['a:read', 'b:sent']);
});

test('a photo that took a while to get ready is not blue only because they have read what came after it', () => {
  const photo: Msg = { ...msg('p', 'me', T), up: T + 5 * min, d: { t: 'photo' } };
  const after = msg('a', 'me', T + min);
  assert.deepEqual(ticks({ msgs: [photo, after], me: 'me', theirs: { upTo: T + min, got: T + min }, waits: (m) => m.id === 'p' }), ['p:waiting', 'a:read']);
  assert.deepEqual(ticks({ msgs: [photo, after], me: 'me', theirs: { upTo: T + min, got: T + min } }), ['p:sent', 'a:read']);
  // Their phone says how far it is by the same measure.
  assert.equal(newestOf([photo, after], 'me'), T + 5 * min);
  assert.equal(newestOf([photo, after], 'you'), 0);
  assert.equal(wayOf(photo, { upTo: T + min, got: T + 5 * min }, false), 'got');
});

test('only what is different is drawn again', () => {
  const msgs = [msg('a', 'me', T), msg('b', 'you', T + min), msg('c', 'me', T + 2 * min), msg('d', 'me', T + 3 * min)];
  const page = { msgs, me: 'me', theirs: { upTo: T, got: T + 3 * min } };
  const one = rowsOf(page);
  const of = (rows: ReturnType<typeof rowsOf>, id: string) => rows.find((r) => r.id === id);
  assert.deepEqual(rowsOf({ ...page, msgs: [...msgs] }).slice(1).map((r, i) => r === one[i + 1]), [true, true, true, true], 'nothing has happened');
  const two = rowsOf({ ...page, theirs: { upTo: T + 3 * min, got: T + 3 * min } });
  assert.deepEqual(['a', 'b', 'c', 'd'].filter((id) => of(one, id) !== of(two, id)), ['c', 'd'], 'two of them have been read');
  const heart: Doc<'react'> = { id: 'x', k: 'react', by: 'you', at: T, up: T, d: { on: 'a', e: 'heart' } };
  const read = { ...page, theirs: { upTo: T + 3 * min, got: T + 3 * min }, reacts: [heart] };
  const three = rowsOf(read);
  assert.deepEqual(['a', 'b', 'c', 'd'].filter((id) => of(two, id) !== of(three, id)), ['a'], 'a heart');
  const four = rowsOf({ ...read, msgs: [...msgs, msg('e', 'me', T + 4 * min)] });
  assert.deepEqual(['a', 'b', 'c', 'd'].filter((id) => of(three, id) !== of(four, id)), ['d'], 'only the one before it moves its ticks down');
});

test('hearts lie on what they were given to, and a heart taken back is gone', () => {
  const heart = (by: string, e: string): Doc<'react'> => ({ id: `react:a:${by}`, k: 'react', by, at: T, up: T, d: { on: 'a', e } });
  const [, row] = rowsOf({ msgs: [msg('a', 'me', T)], reacts: [heart('you', 'heart'), heart('me', '')], me: 'me' });
  assert.deepEqual(row.t === 'msg' && row.reacts, [{ by: 'you', e: 'heart' }]);
});

test('an answer knows what it answers, also when that is gone', () => {
  const a = msg('a', 'you', T);
  const rows = rowsOf({ msgs: [a, msg('b', 'me', T, 'yes', 'a'), msg('c', 'me', T, 'no', 'x')], me: 'me', get: (id) => (id === 'a' ? a : undefined) });
  assert.equal(rows[2].t === 'msg' && gist(rows[2].re), 'a');
  assert.equal(rows[3].t === 'msg' && rows[3].re, undefined);
  assert.equal(gist(undefined), 'Something that is gone');
});

test('up to three emoji are said large, words never are', () => {
  for (const yes of ['❤️', '😭😭😭', '👩‍❤️‍👨', '🇮🇳', '👍🏽 ', '🥹 🫶🏻']) assert.ok(bigEmoji(yes), yes);
  for (const no of ['', 'ok', '😭😭😭😭', 'hi ❤️', '12', '❤️ you']) assert.ok(!bigEmoji(no), no);
});
