/** "It will upload in the background, and post when done." */
import assert from 'node:assert/strict';
import { after, afterEach, test } from 'node:test';

import { Outbox } from '@/data/outbox';
import { Piazza } from '@/data/piazza';

import { couple, LOOK, type Phone, soon, switchOff, until, wait } from '../helpers';

afterEach(switchOff);
after(() => setTimeout(() => process.exit(), 50));

const piazza = (p: Pick<Phone, 'fs' | 'files' | 'session'>) => new Piazza(p.fs, p.files, () => ({ uid: p.session.state.uid!, couple: p.session.state.couple!.id, who: 'Asha', name: 'Asha & Dev', look: LOOK, looks: [LOOK, LOOK] }));
const big = new Uint8Array(3_000_000).map((_, i) => (i * 13) % 251);

test('a post is in the feed at once, goes on after the app was closed, and arrives exactly once', async () => {
  const [[A], [C]] = await Promise.all([couple(), couple('Mia', 'Luca')]);
  const [a, c] = [piazza(A), piazza(C)];
  await a.saveProfile({ handle: `asha.${process.pid % 10000}`, name: 'Asha & Dev', bio: '', looks: [LOOK, LOOK], open: true });
  await c.follow((await c.profile(A.session.state.couple!.id))!);

  // The signal goes after two of the four pieces.
  let pieces = 0;
  const weak = Object.assign(Object.create(a) as Piazza, {
    place: (p: Parameters<Piazza['place']>[0], done: Parameters<Piazza['place']>[1], on?: (n: number) => void) =>
      a.place(p, { ...done, get: done.get, remove: done.remove, set: (k, v) => {
        done.set(k, v);
        if (++pieces === 2) throw Object.assign(new Error('gone'), { code: 'unavailable' });
      } }, on),
  });
  await A.files.write('film_mp4', big);
  const before = new Outbox(A.kv, A.files, () => weak, () => 'us');
  const t = Date.now();
  const p = before.add({ t: 'video', media: [{ id: 'film_mp4', w: 720, h: 1280 }], ms: 9000, text: 'the ferry', by: A.session.state.uid! });
  assert.ok(Date.now() - t < soon(60), 'nobody waits');
  assert.equal(before.list()[0].id, p.id, 'and it is there to be seen');
  await until(() => pieces >= 2, 'half of it');
  await wait(100);
  assert.equal((await c.posts(A.session.state.couple!.id)).length, 0, 'nobody sees half a post');

  // The app is opened again, with a new start and a good signal.
  const parts: number[] = [];
  const again = new Outbox(A.kv, A.files, () => a, () => 'us');
  again.subscribe(() => parts.push(again.part(p.id)));
  assert.equal(again.list().length, 1, 'it was not forgotten');
  await again.run();
  assert.equal(again.list().length, 0);
  assert.ok(parts.some((n) => n > 0.2 && n < 1), 'the thread grows');

  const [post, ...more] = await c.posts(A.session.state.couple!.id);
  assert.equal(more.length, 0, 'once, not twice');
  assert.equal(post.text, 'the ferry');
  await c.mediaUri(A.session.state.couple!.id, post.media[0]);
  assert.deepEqual(C.files.m.get('film_mp4'), big, 'and it is whole');
  // Sent again by accident: still one.
  A.kv.set('outbox:us', JSON.stringify([p]));
  await new Outbox(A.kv, A.files, () => a, () => 'us').run();
  assert.equal((await c.posts(A.session.state.couple!.id)).length, 1);
});
