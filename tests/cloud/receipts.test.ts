/** One tick, two ticks, blue, between two phones. */
import assert from 'node:assert/strict';
import { after, afterEach, test } from 'node:test';

import { newestOf, wayOf } from '@/data/receipts';
import type { Doc } from '@/data/types';

import { couple, type Phone, signedIn, switchOff, until, wait } from '../helpers';

afterEach(switchOff);
after(() => setTimeout(() => process.exit(), 50));

const way = (p: Phone, them: Phone, id: string) => wayOf(p.store.get<'msg'>(id)!, p.store.get<'seen'>(`seen:${them.session.state.uid}`)?.d, p.store.waiting('msg').has(id));
/** What the chat page does when somebody looks at it. */
const read = (p: Phone, them: Phone) => {
  const upTo = newestOf(p.store.list('msg') as Doc<'msg'>[], them.session.state.uid);
  p.store.put('seen', { upTo, got: upTo }, { id: `seen:${p.session.state.uid}` });
};

test('written, sent, arrived, read', async () => {
  const [A, B] = await couple('Asha', 'Dev');
  B.session['disconnect'](); // his phone is off
  A.store.put('msg', { t: 'text', text: 'are you there?' }, { id: 'm1' });
  assert.equal(way(A, B, 'm1'), 'waiting');
  await until(() => way(A, B, 'm1') === 'sent', 'on the server');
  await wait(700);
  assert.equal(way(A, B, 'm1'), 'sent', 'one tick for as long as his phone is off');
  B.session['connect']();
  await until(() => way(A, B, 'm1') === 'got', 'two ticks');
  await wait(400);
  assert.equal(way(A, B, 'm1'), 'got', 'he has it, but he has not looked');
  A.store.put('msg', { t: 'text', text: 'hello?' }, { id: 'm2' });
  await until(() => way(A, B, 'm2') === 'got', 'the next one too');
  read(B, A);
  await until(() => way(A, B, 'm1') === 'read' && way(A, B, 'm2') === 'read', 'blue');
  // And it goes on from there.
  A.store.put('msg', { t: 'text', text: 'good' }, { id: 'm3' });
  await until(() => way(A, B, 'm3') === 'got', 'arrived');
  assert.equal(way(A, B, 'm2'), 'read');
});

test('a new phone does not forget what has been read, and tells what it has', async () => {
  const [A, B] = await couple('Asha', 'Dev');
  for (let i = 0; i < 90; i++) A.store.put('msg', { t: 'text', text: `${i}` }, { id: `m${i}` });
  await until(() => B.store.list('msg').length === 90, 'he has them');
  read(B, A);
  await until(() => way(A, B, 'm89') === 'read', 'and has read them');
  B.session['disconnect']();
  A.store.put('msg', { t: 'text', text: 'one more' }, { id: 'more' });
  await until(() => way(A, B, 'more') === 'sent', 'sent');
  const N = await signedIn('Dev', B.email, B.password);
  await until(() => N.store.list('msg').length === 91, 'the new phone has all of it');
  await until(() => way(A, B, 'more') === 'got', 'and says so');
  await wait(400);
  assert.equal(way(A, B, 'm89'), 'read', 'what was blue stays blue');
  assert.equal(way(A, B, 'more'), 'got');
});
