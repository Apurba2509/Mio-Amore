/** "This phone forgets everything." Whoever signs in next, or is loved next, must not find a thing. */
import assert from 'node:assert/strict';
import { after, afterEach, test } from 'node:test';

import { couple, switchOff, until } from '../helpers';

afterEach(switchOff);
after(() => setTimeout(() => process.exit(), 50));

const photo = (n: number) => new Uint8Array(3000).fill(n);

test('signing out leaves nothing of the two of you on the phone', async () => {
  const [A, B] = await couple('Asha', 'Dev');
  const theirs = await B.blobs.put(photo(1), 'jpg');
  B.store.put('msg', { t: 'photo', photo: { blob: theirs, w: 10, h: 10 } });
  await until(() => A.store.list('msg').length === 1, 'their photo');
  await until(async () => !!(await A.blobs.uri(theirs)), 'and it can be opened');
  A.store.put('msg', { t: 'text', text: 'for your eyes only' });
  // Things other parts of the app remember. Nobody has to add a new one to any list.
  for (const [k, v] of [['draft', 'I never sent this'], ['developing', '[]'], ['sharing-until', '-1|x'], ['page:sheet:g1', '{"word":"kiss"}'], ['something new', '1']]) A.kv.set(k, v);
  A.kv.set('prefs', '{"sounds":false}');
  A.kv.set('wall:Days', 'hangs');
  A.live.set({ on: true, spot: { lat: 22.5, lng: 88.3, at: Date.now() }, sharing: -1, at: 'g1' });
  await until(() => B.live.theirs?.spot?.lat === 22.5 && B.live.online, 'the other one sees me on the map');

  await A.session.signOut();
  await until(() => !!B.live.theirs && !B.live.theirs.spot && !B.live.theirs.sharing && !B.live.online, 'and not any more');
  assert.equal(A.files.m.size, 0, 'no photo');
  assert.deepEqual(A.store.everything(), [], 'no word');
  assert.deepEqual(A.kv.keys().sort(), ['prefs', 'wall:Days'], 'only what belongs to the phone itself');
  assert.equal(A.secrets.m.size, 0, 'no key');
  assert.deepEqual([A.live.mine.spot, A.live.mine.sharing, A.live.mine.at], [undefined, undefined, undefined], 'nobody is shown where they are');
});

test('after a break-up, where I am is nobody’s business any more', async () => {
  const [A] = await couple('Asha', 'Dev');
  A.live.set({ on: true, spot: { lat: 22.5, lng: 88.3, at: Date.now() }, sharing: -1, push: { to: 'my own door', os: 'android' } });
  await A.session.leave();
  assert.equal(A.live.mine.spot, undefined);
  assert.equal(A.live.mine.sharing, undefined);
  assert.equal(A.live.mine.on, true, 'the app itself is still open');
  assert.equal(A.live.mine.push?.to, 'my own door', 'and whoever comes next can knock');
});
