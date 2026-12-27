import assert from 'node:assert/strict';
import { after, afterEach, test } from 'node:test';

import { signInWithEmailAndPassword, updatePassword } from 'firebase/auth';

import { passwordKeys } from '@/data/crypto';
import { Trouble } from '@/data/session';

import { couple, phone, switchOff, until } from '../helpers';

afterEach(switchOff);
after(() => setTimeout(() => process.exit(), 50));

/** What Firebase's emailed reset page does: the server now has the typed password itself. */
async function emailedReset(email: string, old: string, next: string) {
  const p = phone('reset');
  const { user } = await signInWithEmailAndPassword(p.auth, email, (await passwordKeys(email, old)).login);
  await updatePassword(user, next);
}

test('a new phone gets everything back with just the password', async () => {
  const [A, B] = await couple();
  A.store.put('nick', { name: 'filter coffee, no sugar' }, { id: 'priv', me: true });
  B.store.put('msg', { t: 'text', text: 'still here' }, { id: 'hello' });
  await until(() => !!A.store.get('hello') && !A.store.dirtyDocs(() => true).length, 'synced');

  const N = phone('new');
  await N.session.boot();
  await N.session.signIn(A.email, A.password);
  await until(() => N.store.get<'msg'>('hello')?.d.text === 'still here', 'shared things');
  await until(() => N.store.get<'nick'>('priv')?.d.name === 'filter coffee, no sugar', 'private things');
  assert.equal(N.session.state.couple?.them, B.session.state.uid);
  assert.equal(N.session.state.handoffWaiting, false);
});

test('a wrong password is refused', async () => {
  const [A] = await couple();
  const N = phone('new');
  await N.session.boot();
  await assert.rejects(N.session.signIn(A.email, 'not the password'), (e) => e instanceof Trouble && e.what === 'wrong-login');
});

test('forgotten password on a new phone: the other person hands the key back', async () => {
  const [A, B] = await couple();
  B.store.put('msg', { t: 'text', text: 'from before' }, { id: 'old' });
  await until(() => !!A.store.get('old'), 'exchanged');
  await A.session['disconnect']();
  await emailedReset(A.email, A.password, 'brand new words');

  const N = phone('new');
  await N.session.boot();
  await N.session.signIn(A.email, 'brand new words');
  assert.equal(N.session.state.handoffWaiting, true);
  await until(() => B.session.state.handoffAsked === true, 'they are asked, not told');
  assert.equal(N.store.get('old'), undefined, 'nothing opens until a person says yes');

  await B.session.giveKeys();
  await until(() => N.store.get<'msg'>('old')?.d.text === 'from before', 'old things open again');
  N.store.put('msg', { t: 'text', text: 'I am back' }, { id: 'back' });
  await until(() => !!B.store.get('back'), 'and new ones flow both ways');
  B.store.put('msg', { t: 'text', text: 'missed you' }, { id: 'reply' });
  await until(() => !!N.store.get('reply'), 'both ways');

  // The reset password now works like any other, on yet another phone.
  const M = phone('later');
  await M.session.boot();
  await M.session.signIn(A.email, 'brand new words');
  assert.equal(M.session.state.handoffWaiting, false);
});

test('forgotten password with a recovery code: nobody else is needed', async () => {
  const [A, B] = await couple();
  A.store.put('nick', { name: 'rajnigandha' }, { id: 'mine', me: true });
  await until(() => !A.store.dirtyDocs(() => true).length, 'sent');
  const code = A.session.recoveryCode();
  await emailedReset(A.email, A.password, 'another one 99');

  const N = phone('new');
  await N.session.boot();
  await N.session.signIn(A.email, 'another one 99', undefined, async () => code.toLowerCase());
  await until(() => N.store.get<'nick'>('mine')?.d.name === 'rajnigandha', 'even my private things');
  assert.ok(!B.session.state.handoffAsked);
});

test('changing the password keeps everything', async () => {
  const [A] = await couple();
  A.store.put('msg', { t: 'text', text: 'keep me' }, { id: 'keep' });
  await until(() => !A.store.dirtyDocs(() => true).length, 'sent');
  await A.session.changePassword(A.password, 'new password 1');
  const N = phone('new');
  await N.session.boot();
  await assert.rejects(N.session.signIn(A.email, A.password));
  await N.session.signIn(A.email, 'new password 1');
  await until(() => !!N.store.get('keep'), 'still there');
});
