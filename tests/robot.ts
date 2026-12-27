/**
 * A second person made of code, for trying the app on one phone with a real
 * partner. Needs the local Firebase (npm run emulators) and an app built with
 * EXPO_PUBLIC_EMULATOR_HOST.
 *
 *   npx tsx --import ./tests/browser.ts tests/robot.ts Mia
 *
 * It prints a couple code. Then ask it for things from another window:
 *   curl "localhost:8097/kiss"            also hug, miss, proud, poke, tuck
 *   curl "localhost:8097/say?t=hello"     a message
 *   curl "localhost:8097/mood?m=cozy&t=rain on the window"
 *   curl "localhost:8097/photo?f=assets/demo/swim.jpg&t=first swim"
 *   curl "localhost:8097/letter?t=open me"
 *   curl "localhost:8097/date?t=Gelato&in=3"
 *   curl "localhost:8097/join?c=ABCD2345"  enters your code instead
 *   curl "localhost:8097/seen"             what has arrived here
 *   curl "localhost:8097/walk?lat=43.77&lng=11.25"
 */
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';

import type { TouchKind } from '@/data/types';
import { addDays, dayOf } from '@/lib/dates';

import { signedUp } from './helpers';

const name = process.argv[2] ?? 'Mia';

async function main() {
  const p = await signedUp(name);
  p.store.put('person', { name, look: { coat: 'honey', wear: 'bow', dye: 'cherry' }, birthday: '2004-02-06' }, { id: `person:${p.session.state.uid}` });
  p.store.onRemote((docs) => docs.forEach((d) => console.log('came:', d.k, JSON.stringify(d.d).slice(0, 160))));
  p.session.onPaired(() => console.log('we are a couple'));
  console.log(`${name} is here. Code: ${p.session.state.code}`);

  const DO: Record<string, (q: URLSearchParams) => unknown> = {
    say: (q) => p.store.put('msg', { t: 'text', text: q.get('t') ?? 'hello' }).id,
    mood: (q) => p.store.put('mood', { m: q.get('m') ?? 'cozy', note: q.get('t') ?? undefined }).id,
    photo: async (q) => {
      const blob = await p.blobs.put(new Uint8Array(readFileSync(q.get('f') ?? 'assets/demo/swim.jpg')), 'jpg');
      const photo = { blob, w: 900, h: 900 };
      return q.has('chat') ? p.store.put('msg', { t: 'photo', photo, text: q.get('t') ?? undefined }).id : p.store.put('memory', { title: q.get('t') ?? undefined, day: dayOf(), photos: [photo], tape: 1 }).id;
    },
    letter: (q) => p.store.put('letter', { to: 'you', title: '', body: q.get('t') ?? 'open me', when: { t: 'open', tag: 'rain' }, paper: 1, seal: 0 }).id,
    date: (q) => p.store.put('event', { title: q.get('t') ?? 'Gelato', day: addDays(dayOf(), Number(q.get('in') ?? 3)), icon: '', tone: '' }).id,
    join: async (q) => p.session.join(await p.session.readCode(q.get('c') ?? '')),
    here: (q) => p.live.set({ on: q.get('on') !== '0', tz: 330 }, true),
    walk: (q) => p.live.set({ spot: { lat: Number(q.get('lat')), lng: Number(q.get('lng')), at: Date.now() }, sharing: Date.now() + 3_600_000 }, true),
    code: () => p.session.state.code,
    seen: () => p.store.everything().filter((d) => d.by !== p.session.state.uid).map((d) => [d.k, d.d]),
    live: () => p.live.theirs,
  };
  for (const k of ['kiss', 'hug', 'miss', 'proud', 'poke', 'tuck'] as TouchKind[]) DO[k] = () => p.store.put('touch', { k, n: 1 }).id;

  createServer(async (req, res) => {
    const u = new URL(req.url ?? '/', 'http://x');
    const f = DO[u.pathname.slice(1)];
    try {
      res.end(`${JSON.stringify(f ? ((await f(u.searchParams)) ?? 'ok') : Object.keys(DO))}\n`);
    } catch (e) {
      res.statusCode = 500;
      res.end(`${String(e)}\n`);
    }
  }).listen(8097, '127.0.0.1');
}
void main();
