import assert from 'node:assert/strict';
import { after, afterEach, test } from 'node:test';

import { collection, disableNetwork, enableNetwork, getDocs, type Bytes } from 'firebase/firestore';

import { fromUtf8, prettyCode } from '@/data/crypto';
import { Trouble } from '@/data/session';

import { couple, phone, signedIn, signedUp, switchOff, until, wait } from '../helpers';

afterEach(switchOff);
after(() => setTimeout(() => process.exit(), 50));

test('a fresh user signs up and gets a code; the other enters it; they are a couple', async () => {
  const A = await signedUp('Asha');
  assert.match(A.session.state.code!, /^[2-9A-HJKMNP-TV-Z]{8}$/);
  // Something written before they ever met.
  A.store.put('letter', { to: 'you', title: 'Before you', body: 'I kept a seat for you.', when: { t: 'now' }, paper: 0, seal: 0 }, { id: 'before' });

  const B = await signedUp('Dev');
  const seen = await B.session.readCode(`  ${prettyCode(A.session.state.code!).toLowerCase()} `);
  assert.equal(seen.name, 'Asha');

  let celebrated = 0;
  A.session.onPaired(() => celebrated++);
  B.session.onPaired(() => celebrated++);
  await B.session.join(seen);
  await until(() => celebrated === 2, 'both phones celebrate');

  assert.equal(A.session.state.couple!.id, B.session.state.couple!.id);
  assert.equal(A.session.state.couple!.them, B.session.state.uid);
  assert.deepEqual(A.session.keys[0], B.session.keys[0], 'same key, never sent');
  await until(() => B.store.get<'letter'>('before')?.d.body === 'I kept a seat for you.', 'the letter from before arrives');
  await until(() => A.store.get<'person'>(`person:${B.session.state.uid}`)?.d.name === 'Dev', 'names arrive');
  assert.equal(A.session.state.code, undefined, 'the code is used up');
});

test('messages, edits and deletions reach the other phone; private things never do', async () => {
  const [A, B] = await couple();
  const m = A.store.put('msg', { t: 'text', text: 'phuchka tonight?' });
  await until(() => !!B.store.get(m.id), 'message arrives');
  B.store.put('react', { on: m.id, e: 'heart' }, { id: `react:${m.id}:${B.store.me}` });
  await until(() => A.store.list('react').length === 1, 'reaction comes back');
  A.store.edit<'msg'>(m.id, { text: 'phuchka tonight!!' });
  await until(() => B.store.get<'msg'>(m.id)?.d.text === 'phuchka tonight!!', 'edit arrives');
  A.store.drop(m.id);
  await until(() => !B.store.get(m.id), 'deletion arrives');

  A.store.put('nick', { name: 'ring size 12' }, { me: true });
  A.store.put('msg', { t: 'text', text: 'last one' }, { id: 'last' });
  await until(() => !!B.store.get('last'), 'later message arrives');
  assert.equal(B.store.list('nick').length, 0, 'my private notes stay mine');
});

test('the server only holds sealed boxes', async () => {
  const [A] = await couple();
  A.store.put('msg', { t: 'text', text: 'SECRET-PHRASE-42' }, { id: 'sealed' });
  await until(() => !A.store.dirtyDocs(() => true).length, 'sent');
  const snap = await getDocs(collection(A.fs, `couples/${A.session.state.couple!.id}/docs`));
  assert.ok(snap.size > 0);
  for (const d of snap.docs) {
    assert.deepEqual(Object.keys(d.data()).sort(), ['by', 's', 'x']);
    assert.ok(!fromUtf8((d.data().x as Bytes).toUint8Array()).includes('SECRET'));
  }
});

test('codes: wrong, own, and already used ones are refused', async () => {
  const [A, B, C] = await Promise.all([signedUp('Asha'), signedUp('Dev'), signedUp('Third')]);
  const code = A.session.state.code!;
  const is = (what: string) => (e: unknown) => e instanceof Trouble && e.what === what;
  await assert.rejects(B.session.readCode('ABCD'), is('bad-code'));
  await assert.rejects(B.session.readCode('ZZZZZZZZ'), is('bad-code'));
  await assert.rejects(A.session.readCode(code), is('own-code'));
  const [b, c] = [await B.session.readCode(code), await C.session.readCode(code)];
  await B.session.join(b);
  await assert.rejects(C.session.join(c), is('bad-code'));
  // A new code makes the old one useless.
  const old = C.session.state.code!;
  await C.session.freshCode();
  await assert.rejects(signedUp('Late').then((L) => L.session.readCode(old)), is('bad-code'));
});

test('two people entering each other’s code at the same moment still make one couple', async () => {
  const [A, B] = await Promise.all([signedUp('Asha'), signedUp('Dev')]);
  const [a, b] = [await A.session.readCode(B.session.state.code!), await B.session.readCode(A.session.state.code!)];
  const r = await Promise.allSettled([A.session.join(a), B.session.join(b)]);
  assert.ok(r.some((x) => x.status === 'fulfilled'));
  await until(() => !!A.session.state.couple && !!B.session.state.couple, 'both paired');
  assert.equal(A.session.state.couple!.id, B.session.state.couple!.id);
});

test('written offline, delivered later', async () => {
  const [A, B] = await couple();
  await disableNetwork(A.fs);
  A.store.put('msg', { t: 'text', text: 'on the metro, no signal' }, { id: 'tunnel' });
  await wait(400);
  assert.equal(B.store.get('tunnel'), undefined);
  assert.equal(A.store.get<'msg'>('tunnel')!.d.text, 'on the metro, no signal', 'visible to me straight away');
  await enableNetwork(A.fs);
  await until(() => !!B.store.get('tunnel'), 'arrives when back online', 15000);
});

test('photos survive the trip in pieces', async () => {
  const [A, B] = await couple();
  const bytes = new Uint8Array(2_300_000).map((_, i) => (i * 31) % 251);
  const id = await A.blobs.put(bytes, 'jpg');
  await until(() => A.blobs.waiting === 0, 'uploaded', 20000);
  assert.equal(await B.blobs.uri(id), `mem:${id}`);
  assert.deepEqual(Buffer.from(B.files.m.get(id)!).equals(Buffer.from(bytes)), true);
});

test('typing, holding hands and distance are live, and stop being shared when switched off', async () => {
  const [A, B] = await couple();
  A.live.set({ on: true, hold: Date.now(), spot: { lat: 22.5726, lng: 88.3639, at: Date.now() }, sharing: -1 }, true);
  await until(() => !!B.live.theirs?.hold && !!B.live.theirs.spot, 'they feel it');
  assert.equal(B.live.online, true);
  A.live.set({ hold: undefined, spot: undefined, sharing: undefined }, true);
  await until(() => !B.live.theirs?.hold && !B.live.theirs?.spot, 'and it stops');
});

test('leaving empties the shared space, and both can pair again', async () => {
  const [A, B] = await couple();
  const id = A.session.state.couple!.id;
  A.store.put('msg', { t: 'text', text: 'mine' }, { id: 'a1' });
  B.store.put('msg', { t: 'text', text: 'theirs' }, { id: 'b1' });
  await until(() => !!A.store.get('b1') && !!B.store.get('a1'), 'exchanged');
  await A.session.leave();
  assert.equal(A.session.state.couple, undefined, 'over here in the same moment');
  assert.deepEqual(A.store.list('msg'), [], 'my words go as well as theirs');
  await until(() => !B.session.state.couple && !B.store.list('msg').length, 'same for them');
  assert.equal(B.session.state.leftBy, 'Asha', 'and they are told');
  assert.equal(A.session.state.leftBy, undefined, 'I know it already');
  B.session.heardOfIt();
  assert.equal(B.session.state.leftBy, undefined);
  await until(() => !!A.session.state.code && !!B.session.state.code, 'new codes');
  await until(async () => getDocs(collection(B.fs, `couples/${id}/docs`)).then(() => false, () => true), 'the server is empty');
  const C = await signedUp('Mira');
  await C.session.join(await C.session.readCode(A.session.state.code!));
  await until(() => A.session.state.couple?.them === C.session.state.uid, 'a new beginning');
});

test('a phone with no server still works on its own', async () => {
  const p = phone('solo');
  const { Session } = await import('@/data/session');
  const s = new Session({ store: p.store, blobs: p.blobs, live: p.live, aes: (await import('../helpers')).nodeAes, kv: p.kv, secrets: p.secrets });
  await s.boot();
  assert.equal(s.state.status, 'out');
  await s.signUp({ name: 'Solo', email: '', password: '', look: { coat: 'milk', wear: 'none', dye: 'marina' } });
  assert.equal(s.state.status, 'in');
  assert.equal(s.state.local, true);
  p.store.put('letter', { to: 'you', title: 't', body: 'b', when: { t: 'now' }, paper: 0, seal: 0 }, { id: 'l' });
  assert.ok(p.store.get('l'));
});

/** What the pretend couple does, with one message in it. */
const lookAround = (p: Awaited<ReturnType<typeof signedUp>>) => p.session.startDemo(async (store) => {
  await store.open('preview', 'demo-me');
  store.put('msg', { t: 'text', text: 'only pretending' }, { id: 'pretend' });
  return { me: 'demo-me', them: 'demo-them' };
});

test('looking around with an account, and coming back: everything is as it was, and the code still works', async () => {
  const A = await signedUp('Asha');
  const { uid, code } = A.session.state;
  await lookAround(A);
  assert.deepEqual([A.session.state.demo, A.store.me], [true, 'demo-me']);
  await A.session.endDemo();
  const { demo, couple: us, uid: now, code: same } = A.session.state;
  assert.deepEqual([demo, us, now, same], [false, undefined, uid, code]);
  assert.equal(A.store.get<'person'>(`person:${uid}`)?.d.name, 'Asha');
  assert.equal(A.store.get('pretend'), undefined);

  const B = await signedUp('Dev');
  await B.session.join(await B.session.readCode(code!));
  await until(() => A.session.state.couple?.them === B.session.state.uid, 'and somebody comes');
});

test('somebody enters my code while I am only looking around: the pretending ends, and nothing of it comes along', async () => {
  const [A, B] = [await signedUp('Asha'), await signedUp('Dev')];
  const code = A.session.state.code!;
  let celebrated = 0;
  A.session.onPaired(() => celebrated++);
  await lookAround(A);
  await B.session.join(await B.session.readCode(code));
  await until(() => celebrated === 1 && A.session.state.couple?.them === B.session.state.uid, 'I hear of it in there');
  assert.deepEqual([A.session.state.demo, A.store.me], [false, A.session.state.uid]);

  A.store.put('msg', { t: 'text', text: 'is it really you?' }, { id: 'real' });
  await until(() => !!B.store.get('real'), 'and we talk');
  await wait(400);
  assert.deepEqual(B.store.list('msg').map((m) => m.id), ['real'], 'nobody ever hears what was said to the pretend partner');
});

test('signing in on another phone is not over before it knows who sits next to me', async () => {
  const [A] = await couple();
  const again = await signedIn('Asha', A.email);
  assert.equal(again.session.state.couple?.id, A.session.state.couple!.id, 'or the page for those who have nobody would come up');
  const S = await signedUp('Sol');
  const alone = await signedIn('Sol', S.email);
  assert.equal(alone.session.state.couple, undefined);
});

test('my code comes along to my next phone, and leaves with my account', async () => {
  const A = await signedUp('Asha');
  const { code } = A.session.state;
  await until(() => !A.store.dirtyDocs(() => true).length, 'everything of mine is safe');
  const next = await signedIn('Asha', A.email);
  assert.equal(next.session.state.code, code, 'whoever has it can still use it');
  const B = await signedUp('Dev');
  assert.equal((await B.session.readCode(code!)).name, 'Asha');
  await next.session.erase(A.password);
  await assert.rejects(B.session.readCode(code!), (e: Trouble) => e.what === 'bad-code', 'nothing of me stays behind, not even that');
});
