/** Notifications: what they say, when they whisper, and what never leaves the phone. */
import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { AnyDoc, Kind } from '@/data/types';
import { type Around, cardsFor, squareCard } from '@/features/out/cards';
import { knock, knocker, WORTH } from '@/features/out/push';

const NOW = new Date(2026, 11, 27, 18, 30).getTime();
let n = 0;
const doc = (k: Kind, d: object, o: Partial<AnyDoc> = {}) => ({ id: `${k}-${n++}`, k, by: 'them', at: NOW - 1000, up: NOW - 1000, d, ...o }) as AnyDoc;
const around = (o: Partial<Around> = {}): Around => ({
  me: 'me', name: 'Amore', hour: 18.5, now: NOW, unread: [], touches: [], question: { id: 'q1', done: false }, game: () => undefined,
  prefs: { notifyChat: true, notifyTouches: true, notifyTogether: true, previews: true, quiet: true, quietFrom: 23, quietTo: 7 }, ...o,
});

test('three kisses and a hug are one card, and there is something to give back', () => {
  const touches = ['kiss', 'hug', 'kiss', 'kiss'].map((k) => doc('touch', { k, n: 1 }));
  const [c, ...more] = cardsFor(touches, around());
  assert.equal(more.length, 0);
  assert.equal(c.title, 'Amore sent you 3 kisses');
  assert.equal(c.body, 'And is hugging you.');
  assert.equal(c.back?.url, '/?back=kiss');
  assert.equal(c.channel, 'touch');
});

test('messages pile up in one card, the last four of them', () => {
  const msgs = ['a', 'b', 'c', 'd', 'e'].map((text) => doc('msg', { t: 'text', text }));
  const [c] = cardsFor([msgs[4]], around({ unread: msgs as never }));
  assert.equal(c.id, 'chat');
  assert.equal(c.title, 'Amore, 5 new');
  assert.equal(c.body, 'b\nc\nd\ne');
  assert.equal(c.back?.url, '/chat?write=1', 'and the pen is one tap away');
});

test('nothing rings for my own things, for what is gone, or for old history', () => {
  assert.deepEqual(cardsFor([doc('msg', { t: 'text', text: 'mine' }, { by: 'me' }), doc('msg', { t: 'text', text: 'gone' }, { gone: 1 }), doc('letter', { when: { t: 'now' } }, { at: NOW - 9 * 86_400_000, up: NOW - 9 * 86_400_000 })], around()), []);
});

test('at night it whispers, and between two hours that cross midnight too', () => {
  const kiss = [doc('touch', { k: 'kiss', n: 1 })];
  for (const [hour, channel] of [[23.5, 'quiet'], [3, 'quiet'], [7, 'touch'], [12, 'touch']] as const) assert.equal(cardsFor(kiss, around({ hour }))[0].channel, channel, `${hour}`);
  assert.equal(cardsFor(kiss, around({ hour: 3, prefs: { ...around().prefs, quiet: false } }))[0].channel, 'touch');
});

test('without previews there is one sentence that gives nothing away', () => {
  const cards = cardsFor([doc('msg', { t: 'text', text: 'our secret' }), doc('mood', { m: 'sad', note: 'bad day' }), doc('touch', { k: 'kiss', n: 1 })], around({ prefs: { ...around().prefs, previews: false } }));
  assert.equal(cards.length, 1);
  assert.doesNotMatch(JSON.stringify(cards), /secret|bad day|Amore sent|kiss/);
});

test('every switch does what it says', () => {
  const all = [doc('msg', { t: 'text', text: 'hi' }), doc('mood', { m: 'happy' }), doc('touch', { k: 'hug', n: 1 })];
  const ids = (p: Partial<Around['prefs']>) => cardsFor(all, around({ prefs: { ...around().prefs, ...p } })).map((c) => c.id);
  assert.deepEqual(ids({}), ['chat', 'touch', 'mood']);
  assert.deepEqual(ids({ notifyChat: false }), ['touch', 'mood']);
  assert.deepEqual(ids({ notifyTouches: false }), ['chat', 'mood']);
  assert.deepEqual(ids({ notifyTogether: false }), ['chat', 'touch']);
});

test('a surprise is announced without saying what it is, and a silent one not at all', () => {
  const opens = NOW + 6 * 86_400_000;
  const [c] = cardsFor([doc('gift', { of: 'letter-9', opens, wrapped: 1 })], around());
  assert.equal(c.title, 'Something from Amore');
  assert.match(c.body!, /^A parcel\. It opens by itself on 2 January/);
  assert.deepEqual(cardsFor([doc('gift', { of: 'letter-9', opens })], around()), []);
});

test('games: an invitation, my turn, and the end', () => {
  const start = doc('game', { g: 'four' }, { id: 'g1' });
  const move = doc('move', { game: 'g1', n: 2, v: 3 });
  assert.equal(cardsFor([start], around({ game: () => ({ g: 'four', over: false }) }))[0].title, 'Amore wants to play');
  assert.equal(cardsFor([move], around({ game: () => ({ g: 'four', over: false }) }))[0].title, 'Your turn');
  assert.match(cardsFor([doc('game', { g: 'draw' }, { id: 'g2' })], around({ game: () => ({ g: 'draw', over: false }) }))[0].body!, /^What is it\? One of you/);
  const over = cardsFor([move, start], around({ game: () => ({ g: 'four', over: true }) }));
  assert.equal(over.length, 1);
  assert.equal(over[0].url, '/play/g1');
});

test('the newer games: somebody who waits for me is worth a ring, every single hand and stone is not', () => {
  const says = (g: string, v: unknown, over = false) => cardsFor([doc('move', { game: 'g1', n: 1, v })], around({ game: () => ({ g, over }) }))[0]?.title;
  assert.equal(says('cricket', { p: [4] }), 'Amore has chosen a number');
  assert.equal(says('cricket', { p: [4, 2, 6] }), undefined);
  assert.equal(says('boats', { boats: [] }), 'Amore has hidden five boats');
  assert.equal(says('boats', { at: 12 }), 'Your turn');
  assert.equal(says('tug', { r: [[1, 2]] }), 'Amore has pulled on the rope');
  assert.equal(says('fold', { s: [{}] }), 'Amore has folded something away');
  assert.equal(says('fold', { s: [{}, {}, {}] }, true), 'Both creatures are finished');
  assert.equal(says('carrom', { x: 500 }), 'Your turn');
  assert.equal(says('ludo', { p: 1 }), 'Your turn');
  // What was chosen, and where the boats lie, is not said.
  assert.doesNotMatch(JSON.stringify(cardsFor([doc('move', { game: 'g1', n: 1, v: { p: [4] } })], around({ game: () => ({ g: 'cricket', over: false }) }))), /4|four/);
});

test('a drawing rings once, when it is done: not at every stroke, and not at every guess', () => {
  const ink = { h: 1060, s: [] };
  const game = () => ({ g: 'draw', over: false });
  assert.deepEqual(cardsFor([doc('move', { game: 'g1', n: 0, v: { word: 'kiss', ink, open: 1 } })], around({ game })), []);
  const [c] = cardsFor([doc('move', { game: 'g1', n: 0, v: { word: 'kiss', ink } })], around({ game }));
  assert.equal(c.title, 'Amore drew something for you');
  assert.doesNotMatch(JSON.stringify(c), /kiss/, 'and it does not give the word away');
  assert.deepEqual(cardsFor([doc('move', { game: 'g1', n: 1, v: { guess: 'a horse' } })], around({ game })), []);
  assert.equal(cardsFor([doc('move', { game: 'g1', n: 2, v: { guess: 'a kiss' } })], around({ game: () => ({ g: 'draw', over: true }) }))[0].title, 'Amore has looked at your drawing');
});

test('the square says one thing, however much happened there', () => {
  const a = (k: 'love' | 'ask', who: string, at: number) => ({ id: who, k, from: who, who, looks: [], at });
  assert.equal(squareCard([], true), undefined);
  const c = squareCard([a('love', 'Mia & Luca', 1), a('ask', 'Nino & Sol', 2)], true)!;
  assert.equal(c.title, 'Nino & Sol would like to look in');
  assert.equal(c.body, 'And 1 more thing at your window.');
  assert.doesNotMatch(JSON.stringify(squareCard([a('love', 'Mia & Luca', 1)], false)), /Mia/);
});

test('a knock carries nothing: no name, no text, no sort', () => {
  for (const os of ['ios', 'android'] as const) {
    const said = JSON.stringify(knock({ to: 'ExponentPushToken[abc]', os }));
    assert.doesNotMatch(said, /Amore sent|kiss|msg|touch|uid|couple/);
    assert.deepEqual(knock({ to: 'x', os }).data, { knock: 1 });
  }
  // Android gets no words at all. An app that is woken writes its own.
  assert.ok(!('body' in knock({ to: 'x', os: 'android' })));
});

test('ten things in a row are one knock, after they have really been sent, and none while the other one is looking', async () => {
  const posts: string[] = [];
  let here = false;
  let arrived = false;
  const k = knocker({ address: () => (here ? undefined : { to: 'T', os: 'android' }), sent: async () => arrived, post: async (_u, b) => posts.push(b), wait: 15 });
  const wait = () => new Promise((ok) => setTimeout(ok, 45));
  for (let i = 0; i < 10; i++) k({ k: 'msg', by: 'me' });
  await wait();
  assert.equal(posts.length, 0, 'offline: nothing arrived, so there is nothing to fetch');
  arrived = true;
  for (let i = 0; i < 10; i++) k({ k: 'touch', by: 'me' });
  await wait();
  assert.equal(posts.length, 1);
  here = true;
  k({ k: 'msg', by: 'me' });
  await wait();
  k({ k: 'person', by: 'me' });
  k({ k: 'msg', by: 'me', me: 1 });
  here = false;
  await wait();
  assert.equal(posts.length, 1, 'private things and small print do not knock');
  assert.ok(!WORTH.has('seen'));
});

test('a note for the home screen rings, also when it covers an old one', () => {
  const old = NOW - 9 * 86_400_000;
  const [c] = cardsFor([doc('pinned', { text: 'soup in the blue pot', tone: 'blush' }, { at: old, up: NOW })], around());
  assert.equal(c.title, 'Amore left you a note');
  assert.equal(c.body, 'soup in the blue pot');
  assert.equal(cardsFor([doc('pinned', { ink: { h: 10, s: [] }, tone: 'blush' })], around())[0].body, 'A drawing, for your home screen.');
});

test('in games where both play for themselves, only what matters rings', () => {
  const at = (g: string) => around({ game: () => ({ g, over: false }) });
  const move = (v: unknown) => doc('move', { game: 'x', n: 0, v }, { id: 'move:x:them' });
  // A new best rings, a cone that fell over does not.
  assert.equal(cardsFor([move({ tries: [6, 14] })], at('gelato'))[0].title, 'Amore stacked 14 scoops');
  assert.deepEqual(cardsFor([move({ tries: [14, 3] })], at('gelato')), []);
  // A hidden word rings once. Their guesses are their own business.
  assert.equal(cardsFor([move({ word: 'KISS', tries: [] })], at('word'))[0].title, 'Amore hid a word for you');
  assert.doesNotMatch(JSON.stringify(cardsFor([move({ word: 'KISS', tries: [] })], at('word'))), /KISS/, 'and never says which');
  assert.deepEqual(cardsFor([move({ word: 'KISS', tries: ['MOON'] })], at('word')), []);
  assert.equal(cardsFor([move({ tries: [1, 2, 3] })], around({ game: () => ({ g: 'gelato', over: true }) }))[0].title, 'One more scoop: it is decided');
});
