/** "Just me for now" has to mean it. */
import assert from 'node:assert/strict';
import { after, afterEach, test } from 'node:test';

import { collection, doc, getDoc, getDocs } from 'firebase/firestore';

import { countMoments } from '@/features/moments';

import { couple, phone, switchOff, until } from '../helpers';

afterEach(switchOff);
after(() => setTimeout(() => process.exit(), 50));

const cake = { title: 'Midnight surprise cake', day: '2027-02-14', icon: '', tone: '' };

test('a surprise never reaches the other phone, not even sealed, until it is shown', async () => {
  const [A, B] = await couple();
  const id = A.session.state.couple!.id;
  const before = countMoments(A.store);
  const secret = A.store.put('event', cake, { me: true });
  A.store.put('msg', { t: 'text', text: 'nothing going on here' }, { id: 'decoy' });
  await until(() => !!B.store.get('decoy') && !A.store.dirtyDocs(() => true).length, 'everything that travels has travelled');

  assert.equal(B.store.get(secret.id), undefined, 'not on their phone');
  assert.equal((await getDoc(doc(B.fs, `couples/${id}/docs/${secret.id}`))).exists(), false, 'nor waiting in our shared space');
  await assert.rejects(getDoc(doc(B.fs, `users/${A.session.state.uid}/docs/${secret.id}`)), 'and my own drawer is locked');
  assert.equal(countMoments(A.store), before, 'the village does not give it away');

  A.store.put('event', secret.d, { id: secret.id, at: secret.at });
  await until(() => B.store.get<'event'>(secret.id)?.d.title === cake.title, 'shown: now it arrives');
  assert.equal(B.store.list('event').length, 1, 'once');
});

test('a surprise survives losing the phone', async () => {
  const [A] = await couple();
  A.store.put('event', cake, { id: 'cake', me: true });
  await until(() => !A.store.dirtyDocs(() => true).length, 'backed up in my own drawer');
  const again = phone('new phone');
  await again.session.boot();
  await again.session.signIn(A.email, A.password);
  await until(() => again.store.get<'event'>('cake')?.d.title === cake.title, 'it is back');
  assert.equal(again.store.get('cake')!.me, 1, 'and still a secret');
});

test('either of you may change a shared date, and it stays the work of whoever made it', async () => {
  const [A, B] = await couple();
  A.store.put('event', cake, { id: 'trip' });
  await until(() => !!B.store.get('trip'), 'they have it');
  B.store.edit<'event'>('trip', { day: '2027-02-15' });
  await until(() => A.store.get<'event'>('trip')?.d.day === '2027-02-15', 'the change comes back');
  assert.equal(A.store.get('trip')!.by, A.session.state.uid);
});

test('a photo kept for a surprise cannot be found, and is there once it is shown', async () => {
  const [A, B] = await couple();
  const path = `couples/${A.session.state.couple!.id}/blobs`;
  const pic = await A.blobs.put(new Uint8Array(5000).fill(3), 'jpg');
  A.store.put('memory', { title: 'the ring', day: '2026-12-27', photos: [{ blob: pic, w: 9, h: 9 }], tape: 0 }, { id: 'ring', me: true });
  await until(() => A.blobs.waiting === 0, 'uploaded');
  await assert.rejects(getDocs(collection(B.fs, path)), (e: { code?: string }) => e.code === 'permission-denied', 'the photos can never be listed');
  assert.equal(B.store.get('ring'), undefined);
  const d = A.store.get<'memory'>('ring')!;
  A.store.put('memory', d.d, { id: 'ring', at: d.at });
  await until(() => !!B.store.get('ring'), 'shown');
  await B.blobs.uri(pic);
  assert.equal(B.files.m.get(pic)?.length, 5000);
  // And parting still leaves nothing behind.
  await A.session.leave();
  await until(() => getDoc(doc(B.fs, `${path}/${pic}.0`)).then(() => false, () => true), 'nobody can open it any more');
});
