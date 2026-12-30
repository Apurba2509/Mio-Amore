/** Posting must never feel like waiting, and nothing may be lost on the way. */
import assert from 'node:assert/strict';
import { after, afterEach, test } from 'node:test';

import { doc, getDoc } from 'firebase/firestore';

import { Blobs } from '@/data/blobs';

import { couple, nodeAes, soon, switchOff, until } from '../helpers';

afterEach(switchOff);
after(() => setTimeout(() => process.exit(), 50));

const big = new Uint8Array(3_400_000).map((_, i) => (i * 7) % 253);

test('a photo is usable at once, uploads by itself, and arrives whole', async () => {
  const [A, B] = await couple();
  const t = Date.now();
  const id = await A.blobs.put(big, 'jpg');
  assert.ok(await A.blobs.uri(id), 'the sender sees it straight away');
  assert.ok(Date.now() - t < soon(200), `it took ${Date.now() - t} ms before the sender could go on`);
  await until(() => A.blobs.waiting === 0, 'sent in the background');
  await B.blobs.uri(id);
  assert.deepEqual(B.files.m.get(id), big);
});

test('an upload that is cut off carries on where it stopped', async () => {
  const [A, B] = await couple();
  const path = `couples/${A.session.state.couple!.id}/blobs`;
  const arrived: number[] = [];
  const id = await A.blobs.put(big, 'jpg');
  // The app is closed as soon as two pieces are through.
  A.blobs.onProgress((_, part) => {
    arrived.push(part);
    if (arrived.length === 2) A.kv.get = () => { throw new Error('closed'); };
  });
  await until(() => arrived.length >= 2, 'half of it');
  await new Promise((r) => setTimeout(r, 300));
  delete (A.kv as { get?: unknown }).get;
  A.kv.get = (k: string) => A.kv.m.get(k) ?? null;
  const first = await getDoc(doc(B.fs, `${path}/${id}.0`));
  assert.ok(first.exists());

  // Opened again: the same storage, a new start.
  const again = new Blobs(A.files, nodeAes, A.kv);
  again.connect(A.fs, A.session.state.uid!, [{ path, keys: () => A.session.keys }]);
  await until(() => again.waiting === 0, 'the rest');
  const now = await getDoc(doc(B.fs, `${path}/${id}.0`));
  assert.ok(now.data()!.s.isEqual(first.data()!.s), 'the first piece was not sent twice');
  await B.blobs.uri(id);
  assert.deepEqual(B.files.m.get(id), big, 'and it arrives whole');
});
