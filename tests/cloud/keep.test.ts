/** Login is optional. Starting on one phone only, and signing up later, must lose nothing. */
import assert from 'node:assert/strict';
import { after, test } from 'node:test';

import { phone, switchOff, until } from '../helpers';

after(async () => {
  await switchOff();
  setTimeout(() => process.exit(), 50);
});

const look = { coat: 'cocoa', wear: 'none', dye: 'marina' } as const;
const mail = (who: string) => `${who}-${process.pid}-${Date.now()}@example.com`;

test('what I made before signing up moves with me, and reaches my person when they join', async () => {
  const [A, B] = [phone('a'), phone('b')];
  await A.session.boot();
  await A.session.signUp({ name: 'Ada', email: '', password: '', look, here: true });
  assert.equal(A.session.state.local, true);
  const old = A.session.state.uid!;
  await assert.rejects(A.session.freshCode(), /no-cloud/, 'nobody can join a phone');
  A.store.put('answer', { q: 'q1', a: 'the sea' }, { id: `answer:q1:${old}` });
  A.store.put('event', { title: 'Our trip', day: '2027-05-01', icon: '', tone: '' }, { id: 'trip' });
  A.store.put('event', { title: 'The ring', day: '2027-06-01', icon: '', tone: '' }, { id: 'ring', me: true });
  const pic = await A.blobs.put(new Uint8Array(2000).fill(7), 'jpg');
  A.store.put('memory', { title: 'us', day: '2026-12-01', photos: [{ blob: pic, w: 10, h: 10 }], tape: 0 }, { id: 'pic' });

  await A.session.keep(mail('ada'), 'a small sentence');
  const uid = A.session.state.uid!;
  assert.notEqual(uid, old);
  assert.equal(A.session.state.local, false);
  assert.equal(A.store.get<'person'>(`person:${uid}`)?.d.name, 'Ada');
  assert.equal(A.store.get<'answer'>(`answer:q1:${uid}`)?.by, uid);
  assert.ok(!JSON.stringify(A.store.everything()).includes(old), 'the old name is nowhere');
  assert.ok(A.session.state.code, 'a code is waiting');

  await B.session.boot();
  await B.session.signUp({ name: 'Bo', email: mail('bo'), password: 'another sentence', look });
  await B.session.join(await B.session.readCode(A.session.state.code!));
  await until(() => !!B.store.get('trip') && !!B.store.get(`answer:q1:${uid}`) && !!B.store.get('pic'), 'everything arrives');
  assert.equal(B.store.get('ring'), undefined, 'a secret stays a secret');
  let bytes: Uint8Array | undefined;
  await until(() => {
    void B.blobs.uri(pic).then(async (u) => u && (bytes = await B.files.read(pic)));
    return !!bytes;
  }, 'the photo arrives');
  assert.equal(bytes!.length, 2000);
});

test('signing up again after being cut off half way finishes it, and a real account is not touched', async () => {
  const A = phone('a');
  const email = mail('cut');
  await A.session.boot();
  await A.session.signUp({ name: 'Ada', email: '', password: '', look, here: true });
  // The login was made, then the phone died before anything else.
  const write = A.session['writeVault'];
  A.session['writeVault'] = async () => {
    throw Object.assign(new Error('gone'), { code: 'unavailable' });
  };
  await assert.rejects(A.session.keep(email, 'a small sentence'), (e: { what?: string }) => e.what === 'offline');
  assert.equal(A.session.state.local, true, 'nothing changed on the phone');
  A.session['writeVault'] = write;
  await A.session.keep(email, 'a small sentence');
  assert.equal(A.session.state.local, false);
  assert.equal(A.store.list('person').length, 1);

  const C = phone('c');
  await C.session.boot();
  await assert.rejects(C.session.signUp({ name: 'Cy', email, password: 'a small sentence', look }), (e: { what?: string }) => e.what === 'email-used');
  assert.equal(C.session.state.status, 'out');
});

test('a phone that was switched off while its code was used still celebrates', async () => {
  const [A, B] = [phone('a'), phone('b')];
  await A.session.boot();
  await A.session.signUp({ name: 'Ada', email: mail('ada'), password: 'a small sentence', look });
  const code = A.session.state.code!;
  A.session['disconnect']();
  await B.session.boot();
  await B.session.signUp({ name: 'Bo', email: mail('bo'), password: 'another sentence', look });
  await B.session.join(await B.session.readCode(code));
  let glad = 0;
  A.session.onPaired(() => glad++);
  // An hour later.
  const now = Date.now;
  Date.now = () => now() + 3_600_000;
  try {
    A.session['connect']();
    await until(() => !!A.session.state.couple, 'paired');
    assert.equal(glad, 1);
  } finally {
    Date.now = now;
  }
});
