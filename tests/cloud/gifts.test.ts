/** Surprises that open by themselves: never early, always on time. */
import assert from 'node:assert/strict';
import { after, afterEach, test } from 'node:test';

import { collection, doc, getDoc, getDocs, runTransaction } from 'firebase/firestore';

import { couple, switchOff, until, wait } from '../helpers';

afterEach(switchOff);
after(() => setTimeout(() => process.exit(), 50));

const cake = { title: 'Midnight surprise cake', day: '2027-02-14', icon: '', tone: '' };
const denied = (e: { code?: string }) => e.code === 'permission-denied';

test('it opens at its time and not before, even when the phone it came from is switched off', async () => {
  const [A, B] = await couple();
  const at = `couples/${A.session.state.couple!.id}/surprises/cake`;
  A.store.put('event', cake, { id: 'cake', me: true });
  const opens = Date.now() + 3500;
  A.gifts.wrap('cake', opens, true);
  await until(() => !!A.kv.get('wrapped:cake') && !!B.store.get('gift:cake'), 'the parcel is under the tree');
  assert.ok(Date.now() < opens - 300, 'the test itself was quick enough');

  assert.equal(B.store.get<'gift'>('gift:cake')!.d.wrapped, 1, 'they may know that there is a parcel');
  assert.equal(B.store.get('cake'), undefined, 'but not what is in it');
  await assert.rejects(getDoc(doc(B.fs, at)), denied, 'asking the server early is no use');
  await assert.rejects(runTransaction(B.fs, (tx) => tx.get(doc(B.fs, at))), denied, 'whichever way they ask');
  await assert.rejects(getDocs(collection(B.fs, `couples/${A.session.state.couple!.id}/surprises`)), denied, 'and nobody can look at the pile');

  A.session['disconnect']();
  let opened = 0;
  B.gifts.onOpened(() => (opened = Date.now()));
  await until(() => opened > 0, 'it opens by itself');
  assert.ok(opened >= opens, `opened ${opens - opened} ms too early`);
  assert.ok(opened < opens + 5000, 'and on time');
  assert.equal(B.store.get<'event'>('cake')!.d.title, cake.title);
  assert.equal(B.store.get('cake')!.by, A.session.state.uid, 'it says who it is from');
  assert.equal(B.store.get('gift:cake'), undefined, 'the wrapping is gone');
});

test('with both phones on it arrives once, and nothing is left on the server', async () => {
  const [A, B] = await couple();
  const at = `couples/${A.session.state.couple!.id}/surprises/cake`;
  A.store.put('event', cake, { id: 'cake', me: true });
  A.gifts.wrap('cake', Date.now() + 1800, false);
  await until(() => !!B.store.get('cake') && !A.store.get('cake')?.me, 'it opened, and now belongs to both');
  await until(() => !B.store.get('gift:cake') && !A.store.get('gift:cake'), 'tidied up on both');
  await wait(300);
  assert.equal((await getDoc(doc(A.fs, at))).exists(), false);
  assert.equal(B.store.list('event').length, 1);
});

test('changed my mind: it stays in my drawer and never opens', async () => {
  const [A, B] = await couple();
  A.store.put('event', cake, { id: 'cake', me: true });
  A.gifts.wrap('cake', Date.now() + 1600, true);
  await until(() => !!A.kv.get('wrapped:cake') && !!B.store.get('gift:cake'), 'wrapped');
  await A.gifts.unwrap('cake');
  await until(() => !B.store.get('gift:cake'), 'the parcel is gone again');
  await wait(1500);
  assert.equal(B.store.get('cake'), undefined);
  assert.equal(A.store.get('cake')!.me, 1, 'still my secret');
});

test('a secret changed after wrapping opens in its last version', async () => {
  const [A, B] = await couple();
  A.store.put('event', cake, { id: 'cake', me: true });
  A.gifts.wrap('cake', Date.now() + 3000, false);
  await until(() => !!A.kv.get('wrapped:cake'), 'wrapped');
  const first = A.kv.get('wrapped:cake');
  A.store.edit<'event'>('cake', { title: 'Two cakes' });
  await until(() => !!A.kv.get('wrapped:cake') && A.kv.get('wrapped:cake') !== first, 'wrapped again');
  A.session['disconnect']();
  await until(() => B.store.get<'event'>('cake')?.d.title === 'Two cakes', 'the new one opens');
});
