/** The public side, tested the way a nosy stranger would use it. */
import assert from 'node:assert/strict';
import { after, afterEach, test } from 'node:test';

import { collection, doc, getDoc, getDocs, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';

import { inPublic } from '@/data/look';
import { HandleTaken, Piazza } from '@/data/piazza';

import { couple, LOOK, type Phone, signedUp, switchOff, until } from '../helpers';

afterEach(switchOff);
after(() => setTimeout(() => process.exit(), 50));

const refused = (p: Promise<unknown>, what: string) => assert.rejects(p, (e: { code?: string }) => e.code === 'permission-denied', what);
let n = 0;
const handle = (s: string) => `${s}.${process.pid % 1000}${n++}`;
const piazza = (p: Pick<Phone, 'fs' | 'files' | 'session'>, name: string) =>
  new Piazza(p.fs, p.files, () => ({ uid: p.session.state.uid!, couple: p.session.state.couple!.id, who: name, name, look: LOOK, looks: [LOOK, LOOK] }));
const photo = { t: 'photo' as const, text: 'gelato by the sea', media: [{ bytes: new Uint8Array(1_200_000).map((_, i) => i % 251), ext: 'jpg', w: 1200, h: 900 }] };

/** Two couples who have never met, each with a profile. */
async function neighbours(open: boolean) {
  const [[A], [C]] = await Promise.all([couple('Asha', 'Dev'), couple('Mia', 'Luca')]);
  const [a, c] = [piazza(A, 'Asha & Dev'), piazza(C, 'Mia & Luca')];
  const [ha, hc] = [handle('asha'), handle('mia')];
  await a.saveProfile({ handle: ha, name: 'Asha & Dev', bio: 'two spoons', looks: [LOOK, LOOK], open });
  await c.saveProfile({ handle: hc, name: 'Mia & Luca', bio: '', looks: [LOOK, LOOK], open: false });
  return { A, C, a, c, ha, hc };
}

test('a private couple: strangers see the name, never the posts, until they are let in', async () => {
  const { A, C, a, c, ha } = await neighbours(false);
  const post = await a.post(photo);
  const them = (await c.byHandle(`@${ha.toUpperCase()}`))!;
  assert.equal(them.name, 'Asha & Dev');

  await refused(c.posts(them.couple), 'no peeking at posts');
  await refused(getDoc(doc(C.fs, `profiles/${them.couple}/media/${post.media[0].id}.0`)), 'nor at the photo itself');
  assert.equal(await c.follow(them), 'asked');
  await refused(c.posts(them.couple), 'asking is not enough');
  await refused(updateDoc(doc(C.fs, `follows/${C.session.state.couple!.id}_${them.couple}`), { ok: true }), 'nobody lets themselves in');

  const [asking] = await a.followers();
  assert.equal(asking.profile.name, 'Mia & Luca');
  assert.equal(asking.ok, false);
  await a.accept(asking.profile.couple);

  const seen = await c.feed();
  assert.equal(seen.length, 1);
  assert.equal(seen[0].text, 'gelato by the sea');
  await c.mediaUri(them.couple, seen[0].media[0]);
  assert.deepEqual(C.files.m.get(seen[0].media[0].id), A.files.m.get(post.media[0].id), 'the photo arrives whole');
});

test('friends can love and comment, but only as themselves, and change nothing else', async () => {
  const { A, C, a, c } = await neighbours(true);
  const post = await a.post(photo);
  const them = (await c.profile(A.session.state.couple!.id))!;
  assert.equal(await c.follow(them), 'yes', 'an open couple is followed at once');

  await c.love(post, true);
  assert.deepEqual(await c.loves(post), { n: 1, mine: true });
  await c.comment(post, 'save us a spoon');
  assert.equal((await a.comments(post))[0].text, 'save us a spoon');
  let news: string[] = [];
  const off = a.onActivity((list) => (news = list.map((x) => x.k)));
  await until(() => ['follow', 'love', 'comment'].every((k) => news.includes(k)), 'they hear about all three');
  off();

  const at = `profiles/${them.couple}/posts/${post.id}`;
  const me = C.session.state;
  await refused(updateDoc(doc(C.fs, at), { text: 'hacked' }), 'their words are theirs');
  await refused(setDoc(doc(C.fs, `${at}/loves/${A.session.state.uid}`), { c: me.couple!.id, at: serverTimestamp() }), 'no loving in somebody else’s name');
  await refused(setDoc(doc(C.fs, `${at}/comments/fake`), { by: A.session.state.uid, c: me.couple!.id, who: 'Asha', look: LOOK, text: 'fake', at: serverTimestamp() }), 'nor commenting');
  await refused(setDoc(doc(C.fs, `profiles/${them.couple}/posts/fake`), { by: me.uid, who: 'x', t: 'photo', media: [{}], text: '', at: serverTimestamp() }), 'nor posting');
  await refused(getDocs(collection(C.fs, 'reports')), 'reports cannot be read');
  await c.report(them.couple, post.id, undefined, 'just testing');
});

test('blocking closes the door for good', async () => {
  const { A, C, a, c } = await neighbours(true);
  await a.post(photo);
  const them = (await c.profile(A.session.state.couple!.id))!;
  await c.follow(them);
  assert.equal((await c.posts(them.couple)).length, 1);
  await a.block(C.session.state.couple!.id);
  await refused(c.posts(them.couple), 'nothing to see any more');
  await refused(c.follow(them), 'and no way back in');
});

test('names are unique, and taking a profile down takes everything with it', async () => {
  const { A, C, a, c, ha } = await neighbours(true);
  await assert.rejects(c.saveProfile({ handle: ha, name: 'Copycats', bio: '', looks: [LOOK, LOOK], open: true }), HandleTaken);
  const post = await a.post(photo);
  const id = A.session.state.couple!.id;
  await c.follow((await c.profile(id))!);
  await c.comment(post, 'ciao');
  await a.removeProfile();
  assert.equal(await c.profile(id, true), undefined);
  assert.equal((await getDocs(collection(A.fs, `profiles/${id}/media`))).size, 0, 'no photo left behind');
  assert.equal(await c.following(id), 'no');
  await c.saveProfile({ handle: ha, name: 'Mia & Luca', bio: '', looks: [LOOK, LOOK], open: false });
  assert.equal((await c.byHandle(ha))!.couple, C.session.state.couple!.id, 'the name is free again');
});

test('the private side stays shut to everybody else, and singles cannot wander in', async () => {
  const { A, C } = await neighbours(true);
  const id = A.session.state.couple!.id;
  A.store.put('msg', { t: 'text', text: 'only for you' });
  await until(() => !A.store.dirtyDocs(() => true).length, 'sent');
  for (const part of ['docs', 'live', 'blobs', 'handoff']) await refused(getDocs(collection(C.fs, `couples/${id}/${part}`)), `${part} are private`);
  await refused(getDoc(doc(C.fs, `couples/${id}`)), 'so is the couple itself');
  await refused(getDocs(collection(C.fs, 'codes')), 'codes cannot be listed');
  await refused(getDoc(doc(C.fs, `users/${A.session.state.uid}`)), 'nor keys fetched');

  const S = await signedUp('Solo');
  await refused(getDocs(collection(S.fs, `profiles/${id}/posts`)), 'a single account cannot read posts');
  await refused(setDoc(doc(S.fs, `follows/nobody_${id}`), { from: 'nobody', to: id, ok: true, at: serverTimestamp() }), 'nor follow');
});

test('a photo of oneself: only from those who want it out there, found by what they say, and never copied around', async () => {
  const { C, a, c } = await neighbours(true);
  const post = await a.post({ ...photo, media: [{ ...photo.media[0], bytes: new Uint8Array(3000) }] });
  const { uid = '', couple: us } = C.session.state;
  const face = `data:image/jpeg;base64,${'A'.repeat(20_000)}`;
  const looks = [inPublic(uid, LOOK, { big: 'large', small: face, out: true }), inPublic(us!.them, LOOK, { big: 'large', small: face })];
  const mia = new Piazza(C.fs, C.files, () => ({ uid, couple: us!.id, who: 'Mia', name: 'Mia & Luca', look: LOOK, looks }));
  await mia.saveProfile({ ...(await c.myProfile())!, looks });

  const seen = (await a.profile(us!.id))!;
  assert.equal(seen.looks[0].face, face);
  assert.equal(seen.looks[1].face, undefined, 'the other one did not say yes');

  assert.equal((await mia.follow((await mia.profile(post.couple))!)), 'yes');
  await mia.comment(post, 'that is me');
  assert.equal((await a.comments(post))[0].look.face, face);
  const lies = await getDocs(collection(C.fs, `profiles/${post.couple}/posts/${post.id}/comments`));
  assert.equal('face' in lies.docs[0].data().look, false, 'the comment itself stays small');
  let news = '';
  const off = a.onActivity((list) => (news = JSON.stringify(list)));
  await until(() => news.includes('that is me'), 'they hear about it');
  off();
  assert.ok(!news.includes('base64'), 'and so do the news');
});
