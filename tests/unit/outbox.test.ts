/** A film is in the feed the moment you post it. That it is far too large to travel is nobody's business. */
import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { Files } from '@/data/blobs';
import type { KeyValue } from '@/data/channel';
import { type Outgoing, Outbox } from '@/data/outbox';
import type { PiazzaApi } from '@/data/piazza';

const memory = (): KeyValue => {
  const m = new Map<string, string>();
  return { get: (k) => m.get(k) ?? null, set: (k, v) => void m.set(k, v), remove: (k) => void m.delete(k) };
};
const tick = (ms = 0) => new Promise((r) => setTimeout(r, ms));
const film = { t: 'video' as const, media: [{ id: 'a_mp4', w: 1080, h: 1920 }], ms: 9000, text: 'the ferry', by: 'me', raw: [{ uri: 'file:///big.mp4', w: 1080, h: 1920, ms: 9000 }] };

function setUp(kv = memory()) {
  const placed: Outgoing[] = [];
  const box = new Outbox(kv, {} as Files, () => ({ place: async (p: Outgoing) => void placed.push(p) }) as unknown as PiazzaApi, () => 'us');
  return { box, kv, placed };
}

test('it is shown at once, made small on the way out, and only the small one leaves', async () => {
  const { box, placed } = setUp();
  let ready = (_: { id: string; w: number; h: number }[]) => {};
  box.prepare = () => new Promise((r) => (ready = r));
  const p = box.add(film);
  assert.deepEqual(box.list().map((x) => x.id), [p.id], 'there at once');
  await tick(5);
  assert.equal(placed.length, 0, 'the large one never leaves');
  ready([{ id: 'a_mp4', w: 540, h: 960 }]);
  await tick(5);
  assert.equal(placed.length, 1);
  assert.equal(placed[0].raw, undefined);
  assert.deepEqual(placed[0].media, [{ id: 'a_mp4', w: 540, h: 960 }]);
  assert.equal(box.list().length, 0);
});

test('closed before it was small: the next start finishes it', async () => {
  const first = setUp();
  first.box.prepare = () => new Promise(() => {});
  first.box.add(film);
  await tick(5);
  const next = setUp(first.kv);
  await next.box.run();
  assert.equal(next.placed.length, 0, 'without the part that makes it small it waits');
  assert.equal(next.box.list().length, 1);
  next.box.prepare = async (p) => p.media;
  await next.box.run();
  assert.equal(next.placed.length, 1);
});

test('taken back while it is being made small, it stays at home', async () => {
  const { box, placed } = setUp();
  let ready = (_: { id: string; w: number; h: number }[]) => {};
  box.prepare = () => new Promise((r) => (ready = r));
  const p = box.add(film);
  await tick(5);
  box.drop(p.id);
  ready(film.media);
  await tick(5);
  assert.equal(placed.length, 0);
});

test('one that will not open is told once, and does not hold up the others', async () => {
  const { box, placed } = setUp();
  let lost = 0;
  box.onLost(() => lost++);
  box.prepare = async (p) => {
    if (p.text === 'broken') throw new Error('no film');
    return p.media;
  };
  box.add({ ...film, text: 'broken' });
  box.add(film);
  await tick(10);
  assert.equal(lost, 1);
  assert.deepEqual(placed.map((p) => p.text), ['the ferry']);
  assert.equal(box.list().length, 0);
});
