/** From a pile of messages to a page. */
import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { Doc } from '@/data/types';
import { bigEmoji, gist, type Msg, rowsOf } from '@/features/chat/rows';

const T = new Date(2026, 11, 26, 12).getTime();
const min = 60_000;
const msg = (id: string, by: string, at: number, text = id, re?: string): Msg => ({ id, k: 'msg', by, at, up: at, d: { t: 'text', text, re } });

test('a new day gets a mark, and words said in one breath stay together', () => {
  const list = [msg('a', 'me', T - 26 * 60 * min), msg('b', 'you', T), msg('c', 'you', T + min), msg('d', 'you', T + 9 * min), msg('e', 'me', T + 9.5 * min)];
  const rows = rowsOf(list, [], 'me', 0, () => undefined);
  assert.deepEqual(rows.map((r) => (r.t === 'day' ? r.day : `${r.id}${r.first ? '<' : ''}${r.last ? '>' : ''}`)), ['2026-12-25', 'a<>', '2026-12-26', 'b<', 'c>', 'd<>', 'e<>']);
});

test('their face stands next to the last thing they have read, never next to a secret', () => {
  const secret = { ...msg('s', 'me', T + min), me: 1 as const };
  const rows = rowsOf([msg('a', 'me', T), secret, msg('b', 'me', T + 2 * min)], [], 'me', T + 1.5 * min, () => undefined);
  assert.deepEqual(rows.filter((r) => r.t === 'msg' && r.seen).map((r) => r.id), ['a']);
});

test('hearts lie on what they were given to, and a heart taken back is gone', () => {
  const heart = (by: string, e: string): Doc<'react'> => ({ id: `react:a:${by}`, k: 'react', by, at: T, up: T, d: { on: 'a', e } });
  const [, row] = rowsOf([msg('a', 'me', T)], [heart('you', 'heart'), heart('me', '')], 'me', 0, () => undefined);
  assert.deepEqual(row.t === 'msg' && row.reacts, [{ by: 'you', e: 'heart' }]);
});

test('an answer knows what it answers, also when that is gone', () => {
  const a = msg('a', 'you', T);
  const rows = rowsOf([a, msg('b', 'me', T, 'yes', 'a'), msg('c', 'me', T, 'no', 'x')], [], 'me', 0, (id) => (id === 'a' ? a : undefined));
  assert.equal(rows[2].t === 'msg' && gist(rows[2].re), 'a');
  assert.equal(rows[3].t === 'msg' && rows[3].re, undefined);
  assert.equal(gist(undefined), 'Something that is gone');
});

test('up to three emoji are said large, words never are', () => {
  for (const yes of ['❤️', '😭😭😭', '👩‍❤️‍👨', '🇮🇳', '👍🏽 ', '🥹 🫶🏻']) assert.ok(bigEmoji(yes), yes);
  for (const no of ['', 'ok', '😭😭😭😭', 'hi ❤️', '12', '❤️ you']) assert.ok(!bigEmoji(no), no);
});
