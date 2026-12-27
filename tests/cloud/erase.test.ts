/**
 * "Erase my account" is a promise. Looked at with the eyes of whoever runs the server, who may
 * see everything: nothing of this person may be left, public or sealed, and nobody else loses anything.
 */
import assert from 'node:assert/strict';
import { after, afterEach, test } from 'node:test';

import { Piazza } from '@/data/piazza';

import { couple, LOOK, type Phone, signedIn, signedUp, switchOff, until, wait } from '../helpers';

afterEach(switchOff);
after(() => setTimeout(() => process.exit(), 50));

/* ---------------------------------------------- the eyes of the owner */

const DOCS = 'http://127.0.0.1:8080/v1/projects/demo-mio-amore/databases/(default)/documents';
const ask = async (url: string, body?: unknown) => {
  const r = await fetch(url, { method: body ? 'POST' : 'GET', headers: { Authorization: 'Bearer owner' }, ...(body ? { body: JSON.stringify(body) } : {}) });
  return r.status === 404 ? undefined : r.json();
};
/** A page and everything below it, also below pages that are gone themselves. */
async function under(path: string): Promise<string[]> {
  const found: string[] = [];
  if ((await ask(`${DOCS}/${path}`))?.name) found.push(path);
  const { collectionIds = [] } = await ask(`${DOCS}/${path}:listCollectionIds`, {});
  for (const c of collectionIds) {
    const { documents = [] } = await ask(`${DOCS}/${path}/${c}?pageSize=300&showMissing=true&mask.fieldPaths=by`);
    for (const d of documents) found.push(...await under(d.name.split('/documents/')[1]));
  }
  return found;
}
/** Pages in any window or list that name somebody. */
async function naming(collectionId: string, field: string, value: string): Promise<string[]> {
  const rows = await ask(`${DOCS}:runQuery`, { structuredQuery: { from: [{ collectionId, allDescendants: true }], where: { fieldFilter: { field: { fieldPath: field }, op: 'EQUAL', value: { stringValue: value } } } } });
  return rows.flatMap((r: { document?: { name: string } }) => (r.document ? [r.document.name.split('/documents/')[1]] : []));
}
/** All that is left of a person and of the couple they were in. */
async function left(uid: string, us?: string) {
  const all = [...await under(`users/${uid}`), ...await under(`members/${uid}`)];
  for (const what of ['comments', 'loves', 'activity']) all.push(...await naming(what, 'by', uid));
  if (!us) return all;
  all.push(...await under(`couples/${us}`), ...await under(`profiles/${us}`), ...await naming('handles', 'couple', us));
  for (const side of ['from', 'to']) all.push(...await naming('follows', side, us));
  return all;
}

/* ------------------------------------------------------------ the people */

const photo = { t: 'photo' as const, text: 'gelato by the sea', media: [{ bytes: new Uint8Array(900_000).map((_, i) => i % 251), ext: 'jpg', w: 1200, h: 900 }] };
let n = 0;
/** Connected the way `src/data/index.ts` does it. */
function square(p: Pick<Phone, 'fs' | 'files' | 'session'>, name: string) {
  const s = new Piazza(p.fs, p.files, () => ({ uid: p.session.state.uid!, couple: p.session.state.couple?.id ?? '', who: name, name, look: LOOK, looks: [LOOK, LOOK] }));
  p.session.takeDown = (id) => s.takeDown(id);
  return s;
}
/** Two couples who know each other: windows, posts, hearts, comments. */
async function neighbours() {
  const [[A, B], [C, D]] = await Promise.all([couple('Asha', 'Dev'), couple('Mia', 'Luca')]);
  const [a, b, c] = [square(A, 'Asha'), square(B, 'Dev'), square(C, 'Mia')];
  square(D, 'Luca');
  const [us, them] = [A.session.state.couple!.id, C.session.state.couple!.id];
  const handle = (s: string) => `${s}.${process.pid % 1000}e${n++}`;
  await Promise.all([
    a.saveProfile({ handle: handle('asha'), name: 'Asha & Dev', bio: 'two spoons', looks: [LOOK, LOOK], open: true }),
    c.saveProfile({ handle: handle('mia'), name: 'Mia & Luca', bio: '', looks: [LOOK, LOOK], open: true }),
  ]);
  const [ours, theirs] = await Promise.all([a.post(photo), c.post(photo)]);
  await Promise.all([a.follow((await a.profile(them))!), c.follow((await c.profile(us))!)]);
  await Promise.all([a.love(theirs, true), b.love(theirs, true), c.love(ours, true)]);
  await a.comment(theirs, 'save us a spoon');
  await b.comment(theirs, 'and me');
  await c.comment(ours, 'ciao bella');
  return { A, B, C, D, a, b, c, us, them, ours, theirs };
}

test('whoever erases their account leaves nothing behind, and nobody else loses anything', async () => {
  const { A, B, C, c, us, them, theirs } = await neighbours();
  const [asha, dev] = [A.session.state.uid!, B.session.state.uid!];
  const mine = A.store.put('msg', { t: 'text', text: 'only for you' }).id;
  A.store.put('msg', { t: 'text', text: 'a thought of my own' }, { me: true });
  const kept = B.store.put('msg', { t: 'text', text: 'for you as well' }).id;
  await until(() => !!B.store.get(mine) && !!A.store.get(kept) && !A.store.dirtyDocs(() => true).length, 'all is said');
  assert.ok((await left(asha, us)).length > 12, 'there is a lot to erase');

  // Somebody who only has the phone in their hands cannot do it.
  await assert.rejects(A.session.erase('not my password'));
  assert.equal(A.session.state.couple?.id, us);
  assert.ok(A.store.get(mine));

  await A.session.erase(A.password);
  assert.equal(A.session.state.status, 'out');
  // Nothing comes trickling in afterwards either.
  await wait(1200);
  assert.deepEqual(await left(asha, us), []);
  await assert.rejects(signedIn('Asha', A.email, A.password), 'the account itself is gone');

  // Dev hears of it, keeps his own words, and is free again. What he said elsewhere goes with the couple.
  await until(() => !B.session.state.couple && !!B.session.state.code, 'Dev is on his own');
  assert.ok(B.store.get(kept));
  assert.equal(B.store.get(mine), undefined);
  await until(async () => !(await naming('comments', 'by', dev)).length, 'and has taken back what he said');
  assert.ok((await under(`users/${dev}`)).length, 'his account is untouched');

  // Mia and Luca have lost nothing but two hearts and two lines.
  assert.equal(C.session.state.couple?.id, them);
  assert.equal((await c.posts(them)).length, 1);
  assert.deepEqual(await c.comments(theirs), []);
  assert.equal(await c.following(us), 'no');
});

test('an ending that was interrupted in the middle can be finished', async () => {
  const { A, us, a } = await neighbours();
  const asha = A.session.state.uid!;
  // The signal is gone just when the window is being taken down.
  let times = 0;
  A.session.takeDown = async (id) => {
    if (!times++) throw Object.assign(new Error('gone'), { code: 'unavailable' });
    await a.takeDown(id);
  };
  await assert.rejects(A.session.erase(A.password));
  // Then the window is still theirs, so somebody can still take it down.
  assert.ok((await under(`profiles/${us}`)).length);
  assert.ok((await under(`members/${asha}`)).length);
  await A.session.erase(A.password);
  await wait(800);
  assert.deepEqual(await left(asha, us), []);
});

test('somebody who has never been in a couple can go as well', async () => {
  const S = await signedUp('Solo');
  square(S, 'Solo');
  const { uid = '', code = '' } = S.session.state;
  S.store.put('msg', { t: 'text', text: 'hello, me' });
  await until(() => !S.store.dirtyDocs(() => true).length, 'kept');
  assert.equal((await under(`codes/${code}`)).length, 1);
  await S.session.erase(S.password);
  await wait(600);
  assert.deepEqual([...await left(uid), ...await under(`codes/${code}`)], []);
});
