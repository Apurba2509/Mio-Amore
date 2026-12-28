/**
 * When two people break up. Everything they shared goes, on both phones and on the server, no matter
 * who wrote it, and nothing of it may ever turn up with somebody new. What stays is who I am, and
 * what I kept only for myself.
 */
import assert from 'node:assert/strict';
import { after, afterEach, test } from 'node:test';

import { doc, updateDoc } from 'firebase/firestore';

import type { AnyDoc } from '@/data/types';

import { couple, signedIn, signedUp, switchOff, until, wait } from '../helpers';
import { pages, under } from '../owner';

afterEach(switchOff);
after(() => setTimeout(() => process.exit(), 50));

const photo = (n: number) => new Uint8Array(3000).fill(n);
const memory = (blob: string) => ({ day: '2026-12-01', photos: [{ blob, w: 10, h: 10 }], tape: 0 });
type P = Awaited<ReturnType<typeof signedUp>>;
const quiet = (...phones: P[]) => until(() => phones.every((p) => !p.store.dirtyDocs(() => true).length && !p.blobs.waiting), 'everything is sent');
/** All that lies on this phone. Without the new code, which is for whoever comes next. */
const ids = (p: P) => p.store.everything().filter((d) => d.k !== 'code').map((d) => d.id).sort();

test('nothing of the two of us is left, on either phone or on the server, and nobody new gets any of it', async () => {
  const A = await signedUp('Asha');
  const [a, me] = [A.session.state.uid!, `person:${A.session.state.uid}`];
  // While she was still waiting for him.
  const [early, kept, late, his] = [await A.blobs.put(photo(1), 'jpg'), await A.blobs.put(photo(2), 'jpg'), await A.blobs.put(photo(5), 'jpg'), ''];
  A.store.put('msg', { t: 'text', text: 'are you coming?' }, { id: 'early' });
  A.store.put('memory', memory(early), { id: 'early-photo' });
  A.store.put('memory', memory(kept), { id: 'only-mine', me: true });
  await quiet(A);
  const B = await signedUp('Dev');
  await B.session.join(await B.session.readCode(A.session.state.code!));
  await until(() => !!A.session.state.couple && !!B.store.get('early-photo'), 'he has what she wrote before');
  const us = A.session.state.couple!.id;

  A.store.put('msg', { t: 'text', text: 'mine' }, { id: 'mine' });
  B.store.put('msg', { t: 'text', text: 'theirs' }, { id: 'theirs' });
  const theirs = await B.blobs.put(photo(3), 'jpg');
  B.store.put('memory', memory(theirs), { id: 'their-photo' });
  A.store.put('home', { since: '2026-01-01', motto: 'two spoons' }, { id: 'home' });
  A.store.put('nick', { name: 'soup' }, { id: `nick:${a}`, me: true });
  A.store.put('event', { title: 'the dentist', day: '2027-01-01', icon: '', tone: '' }, { id: 'dentist', me: true });
  // A surprise with a photo that waits for him, and words that go out next week.
  A.store.put('memory', memory(late), { id: 'surprise', me: true });
  A.gifts.wrap('surprise', Date.now() + 9 * 86_400_000, true);
  A.store.put('msg', { t: 'text', text: 'happy birthday' }, { id: 'later', me: true });
  A.gifts.wrap('later', Date.now() + 9 * 86_400_000, false);
  B.store.drop(B.store.put('msg', { t: 'text', text: 'never mind' }).id);
  await until(async () => !!A.store.get('theirs') && !!A.store.get('their-photo') && !!(await A.blobs.uri(theirs)) && !!(await B.blobs.uri(early)), 'both have everything');
  await until(async () => (await pages(`couples/${us}/surprises`)).length === 2, 'the surprises wait on the server');
  await quiet(A, B);
  // Whatever else the app remembers about him. Nobody has to add a new thing to any list.
  for (const [k, v] of [['draft', 'I miss y'], ['page:sheet:g1', '{}'], [`outbox:${us}`, '[]'], ['something new', '1']]) A.kv.set(k, v);
  for (const [k, v] of [['prefs', '{"sounds":false}'], ['wall:Days', 'hangs'], ['may-ring', '1|5'], ['knows:four', '1'], ['firebase:authUser:key:[DEFAULT]', '{}']]) A.kv.set(k, v);

  const parted = [0, 0];
  A.session.onParted(() => parted[0]++);
  B.session.onParted(() => parted[1]++);
  await A.session.leave();
  assert.equal(A.session.state.couple, undefined, 'over in the same moment, not when the server is empty');
  assert.deepEqual(ids(A), ['dentist', 'only-mine', me]);
  await until(() => A.files.m.size === 1, 'the photos are gone');
  assert.deepEqual([...A.files.m.keys()], [kept]);
  assert.deepEqual(A.kv.keys().filter((k) => /draft|page|outbox|new|live|wrapped|cursor:couples/.test(k)), []);
  assert.deepEqual(['prefs', 'wall:Days', 'may-ring', 'knows:four', 'firebase:authUser:key:[DEFAULT]'].filter((k) => !A.kv.get(k)), [], 'what belongs to her or to the phone is still there, above all her login');

  await until(() => !B.session.state.couple && !B.files.m.size, 'it is over on his phone as well');
  assert.deepEqual(ids(B), [`person:${B.session.state.uid}`], 'his own words are gone too');
  assert.equal(B.session.state.leftBy, 'Asha');
  assert.deepEqual(parted, [1, 1]);

  await until(async () => !(await under(`couples/${us}`)).length && !(await under(`members/${a}`)).length, 'the server is empty');
  await until(async () => !A.kv.get('clear') && !A.blobs.waiting && !A.store.dirtyDocs(() => true).length, 'and her own corner is tidy');
  const corner = await pages(`users/${a}/docs`);
  assert.ok(corner.includes('only-mine') && corner.includes('dentist') && corner.includes(me));
  assert.deepEqual(corner.filter((id) => ['early', 'early-photo', 'mine', 'home'].includes(id)), [], 'also what she wrote before he came');
  assert.deepEqual((await pages(`users/${a}/blobs`)).filter((id) => !id.startsWith(kept)), []);
  assert.equal(his, '');

  // Her next phone knows nothing of it.
  const N = await signedIn('Asha', A.email, A.password);
  await until(() => !!N.store.get('only-mine'), 'the new phone has what is hers');
  await wait(600);
  assert.deepEqual(ids(N), ['dentist', 'only-mine', me]);
  await until(async () => !!(await N.blobs.uri(kept)), 'and can open the photo that was only for her');
  N.session['disconnect']();

  // And neither does somebody new.
  A.store.put('msg', { t: 'text', text: 'hello, whoever you are' }, { id: 'fresh' });
  const C = await signedUp('Mira');
  await C.session.join(await C.session.readCode(A.session.state.code!));
  await until(() => !!C.store.get('fresh') && !!C.store.get(me), 'a new beginning');
  await wait(600);
  const next = C.session.state.couple!.id;
  assert.deepEqual((await pages(`couples/${next}/docs`)).filter((id) => !id.startsWith('seen:')).sort(), ['fresh', me, `person:${C.session.state.uid}`].sort(), 'not even the name of a page');
  assert.equal(C.store.latest((d) => d.by === B.session.state.uid), 0);
});

test('signed out when it ended: signing in again does not bring back what I wrote before it began', async () => {
  const A = await signedUp('Asha');
  A.store.put('msg', { t: 'text', text: 'are you coming?' }, { id: 'early' });
  A.store.put('event', { title: 'the dentist', day: '2027-01-01', icon: '', tone: '' }, { id: 'dentist', me: true });
  await quiet(A);
  const B = await signedUp('Dev');
  await B.session.join(await B.session.readCode(A.session.state.code!));
  await until(() => !!A.session.state.couple && !!B.store.get('early'), 'paired');
  await quiet(A);
  await A.session.signOut();
  await B.session.leave();
  await until(async () => !(await under(`members/${B.session.state.uid}`)).length, 'he is done');

  const N = await signedIn('Asha', A.email, A.password);
  await until(() => !!N.store.get('dentist') && !N.store.get('early'), 'only what is hers');
  await until(async () => !(await pages(`users/${N.session.state.uid}/docs`)).includes('early'), 'and the server has forgotten it too');
  assert.equal(N.session.state.couple, undefined);
  // What she writes now is safe, also when the app is opened again.
  N.store.put('msg', { t: 'text', text: 'a new page' }, { id: 'now' });
  await quiet(N);
  N.session['disconnect']();
  await N.session['enter']();
  N.session['connect']();
  await wait(700);
  assert.ok(N.store.get('now'));
});

test('still together, on a new phone: nothing is taken away', async () => {
  const A = await signedUp('Asha');
  A.store.put('msg', { t: 'text', text: 'are you coming?' }, { id: 'early' });
  await quiet(A);
  const B = await signedUp('Dev');
  await B.session.join(await B.session.readCode(A.session.state.code!));
  await until(() => !!A.session.state.couple && !!B.store.get('early'), 'paired');
  await quiet(A);
  const N = await signedIn('Asha', A.email, A.password);
  await until(() => !!N.session.state.couple && !!N.store.get('early'), 'it is all there');
  await wait(900);
  assert.ok(N.store.get('early'));
  assert.ok((await pages(`users/${N.session.state.uid}/docs`)).includes('early'));
});

test('the first version left my half of everything lying around. It goes away by itself, and what I wrote since stays', async () => {
  const S = await signedUp('Asha');
  const uid = S.session.state.uid!;
  await S.session.caughtUp(5000);
  await wait(300);
  const pic = await S.blobs.put(photo(4), 'jpg');
  // The way it was left: my own words are still there, theirs are only marks where something has been.
  const ex = (id: string, k: AnyDoc['k'], d: object) => ({ id, k, by: 'somebody', at: Date.now(), up: Date.now(), d }) as AnyDoc;
  S.store.applyRemote([ex('person:somebody', 'person', { name: 'Mia' }), ex('hi', 'msg', { t: 'text', text: 'hi' })]);
  S.store.put('msg', { t: 'text', text: 'hello' }, { id: 'hello' });
  S.store.put('msg', { t: 'photo', photo: { blob: pic, w: 10, h: 10 } }, { id: 'pic' });
  S.store.put('touch', { k: 'kiss', n: 1 }, { id: 'kiss' });
  S.store.put('nick', { name: 'soup' }, { id: `nick:${uid}`, me: true });
  S.store.put('event', { title: 'the dentist', day: '2027-01-01', icon: '', tone: '' }, { id: 'dentist', me: true });
  S.store.drop('person:somebody');
  S.store.drop('hi');
  await wait(20);
  S.store.put('msg', { t: 'text', text: 'is anybody there?' }, { id: 'since' });
  S.store.markDirty(() => true);
  await quiet(S);
  assert.ok((await pages(`users/${uid}/docs`)).includes('hello'), 'all of it lies on the server');

  // The next start, with the new version.
  S.session['disconnect']();
  await S.session['enter']();
  assert.deepEqual(ids(S), ['dentist', `person:${uid}`, 'since'], 'gone before anything is shown');
  S.session['connect']();
  await until(() => !S.files.m.size && !S.kv.get('clear'), 'tidied up');
  await wait(500);
  assert.deepEqual(ids(S), ['dentist', `person:${uid}`, 'since']);
  const corner = await pages(`users/${uid}/docs`);
  assert.deepEqual(corner.filter((id) => ['hello', 'pic', 'kiss', 'hi', 'person:somebody'].includes(id)), []);
  assert.ok(corner.includes('since') && corner.includes('dentist'));
  assert.deepEqual(await pages(`users/${uid}/blobs`), []);
});

test('cut off in the middle, the server is emptied by whichever phone comes next', async () => {
  const [A, B] = await couple('Asha', 'Dev');
  const us = A.session.state.couple!.id;
  A.store.put('msg', { t: 'text', text: 'mine' }, { id: 'mine' });
  await until(() => !!B.store.get('mine'), 'he has it');
  // Her phone says it, and is gone in the next second.
  B.session.patience = 400;
  await updateDoc(doc(A.fs, 'couples', us), { ended: true });
  A.session['disconnect']();
  await until(() => !B.session.state.couple && !B.store.get('mine'), 'it is over on his');
  await until(async () => !(await under(`couples/${us}`)).length && !(await under(`members/${B.session.state.uid}`)).length, 'and his phone does what hers could not', 15_000);
  // Hers comes back, and hears it as well.
  A.session['connect']();
  await until(() => !A.session.state.couple && !A.store.get('mine'), 'and now on hers');
});

test('a second phone that has slept through the end and a new beginning does not mix the two', async () => {
  const [A, B] = await couple('Asha', 'Dev');
  A.store.put('msg', { t: 'text', text: 'for Dev' }, { id: 'old' });
  B.store.put('memory', { day: '2026-12-01', photos: [], tape: 0, title: 'us' }, { id: 'us' });
  await quiet(A, B);
  const N = await signedIn('Asha', A.email, A.password);
  await until(() => !!N.store.get('old') && !!N.store.get('us'), 'both phones know everything');
  N.session['disconnect']();

  await A.session.leave();
  await until(async () => !(await under(`members/${A.session.state.uid}`)).length && !!A.session.state.code, 'over');
  const C = await signedUp('Mira');
  await C.session.join(await C.session.readCode(A.session.state.code!));
  C.store.put('msg', { t: 'text', text: 'hello Asha' }, { id: 'new' });
  await until(() => !!A.store.get('new'), 'somebody new');

  N.session['connect']();
  await until(() => N.session.state.couple?.them === C.session.state.uid && !!N.store.get('new'), 'the old phone wakes up');
  assert.deepEqual([N.store.get('old'), N.store.get('us')], [undefined, undefined]);
  await wait(500);
  assert.equal(C.store.get('old'), undefined);
});

test('both end it in the same second, and both can go on', async () => {
  const [A, B] = await couple('Asha', 'Dev');
  const us = A.session.state.couple!.id;
  A.store.put('msg', { t: 'text', text: 'enough' }, { id: 'a' });
  B.store.put('msg', { t: 'text', text: 'enough' }, { id: 'b' });
  await quiet(A, B);
  await Promise.all([A.session.leave(), B.session.leave()]);
  assert.deepEqual([A, B].map((p) => [p.session.state.couple, p.store.list('msg').length, p.session.state.leftBy]), [[undefined, 0, undefined], [undefined, 0, undefined]]);
  await until(async () => !(await under(`couples/${us}`)).length && !(await under(`members/${A.session.state.uid}`)).length && !(await under(`members/${B.session.state.uid}`)).length, 'the server is empty');
  // If it was only a storm, they can begin again.
  await until(() => !!A.session.state.code, 'a new code');
  await B.session.join(await B.session.readCode(A.session.state.code!));
  await until(() => !!A.session.state.couple && !!B.session.state.couple, 'together again');
});
