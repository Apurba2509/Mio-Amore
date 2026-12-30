import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

import { GAMES } from '@/content/games';
import { NEWS } from '@/content/news';
import { dayOf } from '@/lib/dates';
import { feastOn } from '@/lib/feasts';
import { type First, FIRSTS, firstsOf, fullOn } from '@/lib/firsts';
import { older } from '@/lib/version';

test('the app, the name of its file and the list of changes speak of the same version', () => {
  const { version } = JSON.parse(readFileSync('package.json', 'utf8')) as { version: string };
  assert.equal(/^ {2}version: '([\d.]+)',$/m.exec(readFileSync('app.config.ts', 'utf8'))?.[1], version);
  assert.equal(/^## ([\d.]+) /m.exec(readFileSync('CHANGELOG.md', 'utf8'))?.[1], version, 'what is new in it stands on top');
  assert.ok(!older(version, NEWS.v), 'nobody is told about something that is not in the app yet');
});

test('which version is older, as a person would say it', () => {
  for (const [a, b] of [['1.0.2', '1.1'], ['1.1.0', '1.1.1'], ['1.9.0', '1.10.0'], ['0.9', '1'], [undefined, '1.1']] as const) assert.ok(older(a, b), `${a} is older than ${b}`);
  for (const [a, b] of [['1.1', '1.1.0'], ['1.1.0', '1.1'], ['1.1.1', '1.1'], ['2.0', '1.9.9'], ['1.10.0', '1.9.0']] as const) assert.ok(!older(a, b), `${a} is not older than ${b}`);
});

test('what is announced as new is really on the shelf', () => {
  for (const id of NEWS.games) assert.ok(GAMES.some((g) => g.id === id), id);
});

const at = (d: string, h = 12) => new Date(`${d}T${String(h).padStart(2, '0')}:00:00`).getTime();
const pages = (o: Partial<Record<First, { at: number; me?: 1 }[]>>) => (k: First) => o[k] ?? [];

test('a stamp has the date of the very first time, whoever of you it was', () => {
  const s = firstsOf(pages({ touch: [{ at: at('2026-12-28') }, { at: at('2026-12-30') }], msg: [{ at: at('2026-12-29') }] }));
  assert.deepEqual(s, { touch: at('2026-12-28'), msg: at('2026-12-29') });
  assert.equal(fullOn(s), undefined);
});

test('a secret does not get a stamp before it is told', () => {
  assert.deepEqual(firstsOf(pages({ event: [{ at: at('2026-12-28'), me: 1 }] })), {});
  assert.deepEqual(firstsOf(pages({ event: [{ at: at('2026-12-28'), me: 1 }, { at: at('2026-12-31') }] })), { event: at('2026-12-31') });
});

test('nothing is taken back: neither when a page is deleted, nor when a later one is written', () => {
  const given = { letter: at('2026-12-28') };
  assert.deepEqual(firstsOf(pages({}), given), given);
  assert.deepEqual(firstsOf(pages({ letter: [{ at: at('2027-01-05') }] }), given), given);
});

test('on the day of the eighth stamp the sky belongs to you two, on both phones, and the day after no more', () => {
  const s = Object.fromEntries(FIRSTS.map((k, i) => [k, at(`2027-01-0${i + 2}`)]));
  const card = fullOn(s);
  assert.equal(card, '2027-01-09');
  const who = { since: '2026-12-28', them: 'Ravi', card };
  assert.equal(feastOn(at('2027-01-09', 20), who)?.kind, 'card');
  assert.equal(feastOn(at('2027-01-10'), who), undefined);
  assert.equal(feastOn(at('2027-01-08'), who), undefined);
  // A birthday on the same day is still a birthday.
  assert.equal(feastOn(at('2027-01-09'), { ...who, theirs: '2001-01-09' })?.kind, 'birthday');
  assert.equal(dayOf(at('2027-01-09')), card);
});
