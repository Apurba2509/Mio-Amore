/**
 * A second person made of code, for trying the app on one phone with a real
 * partner. Needs the local Firebase (npm run emulators) and an app built with
 * EXPO_PUBLIC_EMULATOR_HOST.
 *
 *   npx tsx --import ./tests/browser.ts tests/robot.ts Mia
 *
 * It prints a couple code, and the email it goes by. Start it with that email again
 * (robot.ts Mia mia.1.1@example.com) and it is still the same person. Then ask it for things from another window:
 *   curl "localhost:8097/kiss"            also hug, miss, proud, poke, tuck
 *   curl "localhost:8097/say?t=hello"     a message
 *   curl "localhost:8097/mood?m=cozy&t=rain on the window"
 *   curl "localhost:8097/photo?f=assets/demo/swim.jpg&t=first swim"
 *   curl "localhost:8097/letter?t=open me"
 *   curl "localhost:8097/later?in=30&t=..."   a letter that opens by itself in thirty seconds
 *   curl "localhost:8097/glance?f=assets/demo/lamps.jpg"   what they see right now
 *   curl "localhost:8097/yes?i=3,5,8"      yes to those cards with things to do
 *   curl "localhost:8097/date?t=Gelato&in=3"
 *   curl "localhost:8097/join?c=ABCD2345"  enters your code instead
 *   curl "localhost:8097/seen"             what has arrived here
 *   curl "localhost:8097/read"             looks at your messages: your ticks turn blue
 *   curl "localhost:8097/version?v=1.2"    as if their app were that new, or that old
 *   curl "localhost:8097/off"              switches this phone off: one tick only. on switches it on again
 *   curl "localhost:8097/leave"            breaks up with you
 *   curl "localhost:8097/walk?lat=43.77&lng=11.25"
 *   curl "localhost:8097/face?f=me.jpg"    a photo of themselves; without f the otter again
 *   curl "localhost:8097/hold"             reaches for your hand; hold?on=0 lets go
 *   curl "localhost:8097/tip?x=.5&y=.4"    a finger on the glass (Fingertips)
 *   curl "localhost:8097/neighbours"        a second couple with an open window on the square
 *   curl "localhost:8097/knock?h=your.name" they would like to look in at yours, love and comment
 *   curl "localhost:8097/note?t=soup in the blue pot"   a note on your home screen; without t a drawing
 *   curl "localhost:8097/game?g=four"       starts a game, and from then on plays along
 *   curl "localhost:8097/rockets?n=5"      sends rockets up over the harbour, on a day with fireworks
 *   curl "localhost:8097/reason?t=your laugh", "wish?t=...", "answer?t=..."
 *
 * With --answers it answers messages and kisses by itself, after ten seconds, and comes along to games.
 *
 * With --real it talks to the real Firebase project from .env, to try the app on a real phone. That
 * makes a real account, so only do it if the owner of the project has asked for it, with a password of its own
 * (ROBOT_PASSWORD, never one that stands in this repository), and take it away again at the end:
 *   curl "localhost:8097/erase"
 */
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';

import { questionFor } from '@/content/questions';
import { Piazza } from '@/data/piazza';
import { newestOf } from '@/data/receipts';
import type { Doc, TouchKind } from '@/data/types';
import { knocker } from '@/features/out/push';
import * as write from '@/games/moves';
import { strikeOf } from '@/demo/aim';
import { herParts, piece, stone } from '@/demo/hands';
import { Boats, scatter } from '@/games/boats';
import { Carrom } from '@/games/carrom';
import type { Hands } from '@/games/cricket';
import { canDraw, type Folded } from '@/games/fold';
import { Ludo } from '@/games/ludo';
import { Four, KNOW, Pairs, Quilt, replay, sameWord } from '@/games/rules';
import { ROUND } from '@/games/scribble';
import { judged, keptBy, sheetOf, tableOf } from '@/games/table';
import { type Pulls, ROUNDS, TICKS } from '@/games/tug';
import { addDays, dayOf } from '@/lib/dates';
import { pack } from '@/lib/ink';

import { couple, outside, signedIn, signedUp } from './helpers';

const real = process.argv.includes('--real');
const [name = 'Mia', before] = process.argv.slice(2).filter((x) => !x.startsWith('--'));
const password = process.env.ROBOT_PASSWORD;
if (real) {
  if (!password || password.length < 12) throw new Error('A real account needs a password of its own: ROBOT_PASSWORD');
  const env = Object.fromEntries(readFileSync('.env', 'utf8').split(/\r?\n/).filter((l) => /^[A-Z_]+=./.test(l)).map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1).trim()]));
  const [projectId, apiKey, appId, authDomain] = ['PROJECT_ID', 'API_KEY', 'APP_ID', 'AUTH_DOMAIN'].map((k) => env[`EXPO_PUBLIC_FIREBASE_${k}`]);
  outside.project = { projectId, apiKey, appId, authDomain };
}

/** Two hearts, as a finger would draw them. */
const around = (cx: number, cy: number, r: number) => Array.from({ length: 41 }, (_, i) => {
  const a = (i / 40) * Math.PI * 2;
  return [cx + r * Math.sin(a) ** 3, cy - r * (0.8125 * Math.cos(a) - 0.3125 * Math.cos(2 * a) - 0.125 * Math.cos(3 * a) - 0.0625 * Math.cos(4 * a))];
}).flat();
const HEARTS = { h: 1060, s: [{ c: 'cherry', b: 44, p: pack(around(380, 400, 230)) }, { c: 'marina', b: 24, p: pack(around(690, 560, 140)) }, { c: 'basil', b: 24, p: pack([180, 850, 320, 800, 460, 860, 600, 800, 820, 850]) }] };

let square: Piazza | undefined;
type Phone = Awaited<ReturnType<typeof signedUp>>;

const SILLY = ['a very tired horse', 'soup', 'a hat for a cat', 'my uncle', 'the moon?'];
/** Draws and guesses the way it goes on two phones: with a clock while the other one is at the table, without one if not. */
function drawAlong(p: Phone, g: Doc<'game'>, moves: Doc<'move'>[], me: string) {
  const page = sheetOf(g, moves);
  const sheet = page?.d.v as { word?: string; ink?: { s: unknown[] }; open?: 1; left?: number } | undefined;
  const there = p.live.online && p.live.theirs?.at === g.id;
  const tell = (v: unknown) => write.tell(p.store, g.id, v);
  if (g.d.setup.first === me) {
    if (sheet && !sheet.open) return;
    const done = sheet?.ink?.s.length ?? 0;
    const left = Math.max(0, ROUND - (Date.now() - (page?.at ?? Date.now())) / 1000);
    const put = (v: unknown) => p.store.put('move', { game: g.id, n: 0, v }, { id: `move:${g.id}:0` });
    const ink = { ...HEARTS, s: HEARTS.s.slice(0, done + 1) };
    if (left <= 0) {
      put({ word: 'heart', ink: sheet?.ink, left: 0 });
      return void p.store.edit<'game'>(g.id, { over: {} });
    }
    if (done < HEARTS.s.length) put({ word: 'heart', ink, ...(there ? { open: 1, left } : done + 1 < HEARTS.s.length ? { open: 1 } : {}) });
    else if (!there) put({ word: 'heart', ink: sheet?.ink });
    const last = moves.filter((m) => m.d.n).at(-1);
    if (last && last.by !== me) tell({ say: ['cold', 'warm', 'haha, no', 'look again'][moves.length % 4] });
    return;
  }
  if (!sheet?.ink?.s.length) return;
  const said = moves.filter((m) => m.by === me);
  if (Date.now() - Math.max(0, ...said.map((m) => m.at)) < 4000) return;
  // She does not wait until I am done. But as long as I draw she only guesses nonsense: `guess` makes her see the light.
  if (said.length < SILLY.length) return void tell({ guess: SILLY[said.length] });
  if (sheet.open) return;
  tell({ guess: sheet.word });
  p.store.edit<'game'>(g.id, { over: { won: me } });
}

/** Takes the rope when you do, and pulls for ten seconds, live. If you are not there, it leaves a pull on it. */
interface Pulling { t0: number; ticks: number[]; n: number }
let pulls: Pulling | undefined;
function pullAlong(p: Phone, id: string, sit: boolean, [mine, theirs]: readonly [Pulls | undefined, Pulls | undefined], put: (v: unknown, own?: boolean) => unknown) {
  const [a, b] = [mine?.r.length ?? 0, theirs?.r.length ?? 0];
  if (pulls || a >= ROUNDS || a > b) return;
  const strong = 60 + Math.random() * 18;
  if (!sit || a < b) return void put({ r: [...(mine?.r ?? []), Array.from({ length: TICKS }, (_, i) => Math.round((strong * (i + 1)) / TICKS))] } satisfies Pulls, true);
  if (p.live.theirs?.n !== -1) return;
  // Both hold it. Three, two, one, as on the phone.
  p.live.set({ on: true, at: id, n: -1 }, true);
  const now: Pulling = { t0: Date.now() + 2160, ticks: [], n: 0 };
  pulls = now;
  const f = setInterval(() => {
    const ms = Date.now() - now.t0;
    if (ms < 0) return;
    now.n = Math.min(Math.round(strong), Math.floor((ms / 10_000) * strong));
    while (now.ticks.length < Math.min(TICKS, Math.floor(ms / 500))) now.ticks.push(now.n);
    if (now.ticks.length < TICKS) return p.live.set({ n: now.n }, true);
    clearInterval(f);
    p.live.set({ n: undefined }, true);
    put({ r: [...(mine?.r ?? []), now.ticks] } satisfies Pulls, true);
    pulls = undefined;
  }, 250);
}

/** Any move the rules allow. It does not try to win. */
function playAlong(p: Phone) {
  const me = p.session.state.uid!;
  for (const g of p.store.list('game').filter((x) => !x.d.over)) {
    const { first, seed } = g.d.setup;
    const moves = p.store.list('move').filter((m) => m.d.game === g.id).sort((a, b) => a.d.n - b.d.n);
    const put = (v: unknown, own = false) => p.store.put('move', { game: g.id, n: moves.length, v }, { id: own ? `move:${g.id}:${me}` : `move:${g.id}:${moves.length}` });
    if (g.d.g === 'know') {
      if (!moves.some((m) => m.by === me)) put({ me: Array.from({ length: KNOW }, (_, i) => i % 2), you: Array.from({ length: KNOW }, (_, i) => (i + 1) % 2) }, true);
      if (moves.some((m) => m.by !== me)) p.store.edit<'game'>(g.id, { over: {} });
      continue;
    }
    if (g.d.g === 'gelato' || g.d.g === 'word') {
      const own = moves.find((m) => m.by === me)?.d.v as { word?: string; tries: (number | string)[] } | undefined;
      const theirs = moves.find((m) => m.by !== me)?.d.v as { word?: string; tries: (number | string)[] } | undefined;
      const keep = (v: unknown) => p.store.put('move', { game: g.id, n: 0, v }, { id: `move:${g.id}:${me}` });
      if (g.d.g === 'gelato') {
        // Stacks for a while, and the other phone sees how high.
        if (own && own.tries.length >= 3) continue;
        const now = Number(p.live.mine.n ?? 0);
        if (now < 4 + Math.floor(Math.random() * 14)) p.live.set({ on: true, at: g.id, n: now + 1 }, true);
        else {
          keep({ tries: [...(own?.tries ?? []), now] });
          p.live.set({ n: 0 }, true);
        }
      } else if (!own) keep({ word: 'HONEY', hint: 'on toast, in tea', tries: [] });
      else if (theirs?.word && !own.tries.includes(theirs.word) && own.tries.length < 6) keep({ ...own, tries: [...own.tries, own.tries.length > 2 ? theirs.word : Array.from(theirs.word, (c, i) => (i % 2 ? c : 'AEIOU'[(i + own.tries.length) % 5])).join('')] });
      continue;
    }
    if (g.d.g === 'draw') {
      drawAlong(p, g, moves, me);
      continue;
    }
    const you = p.session.state.couple!.them;
    const sit = p.live.online && p.live.theirs?.at === g.id;
    const both = <V>() => [keptBy<V>(moves, me), keptBy<V>(moves, you)] as const;
    if (g.d.g === 'cricket') {
      const [mine, theirs] = both<Hands>();
      if (!judged(g, moves, me, you) && (mine?.p.length ?? 0) <= (theirs?.p.length ?? 0)) put({ p: [...(mine?.p ?? []), 1 + Math.floor(Math.random() * 6)] } satisfies Hands, true);
      continue;
    }
    if (g.d.g === 'fold') {
      const [mine, theirs] = both<Folded>();
      if (canDraw(mine, theirs)) put({ s: [...(mine?.s ?? []), herParts[mine?.s.length ?? 0]] } satisfies Folded, true);
      continue;
    }
    if (g.d.g === 'tug') {
      pullAlong(p, g.id, sit, both<Pulls>(), put);
      continue;
    }
    if (g.d.g === 'boats' && !moves.some((m) => m.by === me)) {
      put({ boats: scatter() }, true);
      continue;
    }
    if (g.d.g === 'carrom' || g.d.g === 'ludo' || g.d.g === 'boats') {
      const t = tableOf(g, moves, me, you);
      if (t.over || t.turn !== me || (t instanceof Boats && !t.ready)) continue;
      put(t instanceof Carrom ? strikeOf(t, 0.05) : t instanceof Ludo ? { p: piece(t) } : { at: stone(t as Boats) });
      continue;
    }
    const who = [first, first === me ? p.session.state.couple!.them : me] as const;
    const table = () => {
      const list = moves.map((m) => ({ by: m.by, v: m.d.v as never }));
      return g.d.g === 'four' ? replay(new Four(who, first), list) : g.d.g === 'pairs' ? replay(new Pairs(who, first, seed), list) : replay(new Quilt(who, first), list);
    };
    if (table().over || table().turn !== me) continue;
    for (let i = 0; i < 400; i++) {
      const n = (k: number) => Math.floor(Math.random() * k);
      const v = g.d.g === 'four' ? n(7) : g.d.g === 'pairs' ? [n(20), n(20)] : n(60);
      if (table().play(v as never, me)) {
        put(v);
        break;
      }
    }
  }
}

async function main() {
  // With an email it is the same person as last time, and still your partner.
  const p = before ? await signedIn(name, before, password) : await signedUp(name, password);
  // Taking the account away takes back what it said on the square as well.
  p.session.takeDown = (id) => new Piazza(p.fs, p.files, () => ({ uid: p.session.state.uid!, couple: p.session.state.couple?.id ?? '', who: name, name, look: { coat: 'honey', wear: 'bow', dye: 'cherry' }, looks: [] })).takeDown(id);
  // Knocks on the other phone, as the app does (features/out/wake.ts).
  p.store.onLocal(knocker({
    address: () => (p.session.state.couple && !p.live.online ? p.live.theirs?.push : undefined),
    sent: async () => {
      for (let i = 0; i < 20; i++) {
        if (!p.store.dirtyDocs((d) => !d.me).length) return true;
        await new Promise((ok) => setTimeout(ok, 500));
      }
      return false;
    },
    post: async (url, body) => {
      const r = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body });
      console.log('knocked:', r.status, (await r.text()).slice(0, 200));
    },
  }));
  if (!before) p.store.put('person', { name, look: { coat: 'honey', wear: 'bow', dye: 'cherry' }, birthday: '2004-02-06' }, { id: `person:${p.session.state.uid}` });
  p.store.onRemote((docs) => docs.forEach((d) => console.log('came:', d.k, JSON.stringify(d.d).slice(0, 160))));
  p.session.onPaired(() => console.log('we are a couple'));
  const read = () => {
    const upTo = newestOf(p.store.list('msg'), p.session.state.couple?.them);
    return p.store.put('seen', { upTo, got: upTo }, { id: `seen:${p.session.state.uid}` }).d;
  };
  // Answers by itself after ten seconds: time enough to close the app, and then to hear it ring.
  if (process.argv.includes('--answers')) {
    const words = ['i heard you', 'say that again, i was smiling', 'soup is on the stove', 'yes. obviously yes.', 'look out of the window, the moon', 'i am still here', 'tell me more', 'that made my evening'];
    let nth = 0;
    const said = new Set<string>();
    p.store.onRemote((docs) => docs.forEach((d) => {
      if (d.by === p.session.state.uid || d.gone || said.has(d.id) || (d.k !== 'msg' && d.k !== 'touch') || Date.now() - d.at > 10 * 60_000) return;
      said.add(d.id);
      if (d.k === 'msg') setTimeout(() => (read(), p.live.set({ typing: Date.now() }, true)), 6500);
      setTimeout(() => (d.k === 'msg' ? p.store.put('msg', { t: 'text', text: words[nth++ % words.length] }) : p.store.put('touch', { k: (d.d as { k: TouchKind }).k, n: 1 })), 10_000);
    }));
  }
  // Thinks for a moment, like a person.
  let follow = process.argv.includes('--answers');
  setInterval(() => {
    if (!p.session.state.couple) return;
    if (follow && p.live.theirs?.at !== p.live.mine.at) p.live.set({ on: true, at: p.live.theirs?.at }, true);
    playAlong(p);
  }, 1500);
  console.log(`${name} is here as ${p.email}. Code: ${p.session.state.code}`);

  const DO: Record<string, (q: URLSearchParams) => unknown> = {
    say: (q) => p.store.put('msg', { t: 'text', text: q.get('t') ?? 'hello' }).id,
    mood: (q) => p.store.put('mood', { m: q.get('m') ?? 'cozy', note: q.get('t') ?? undefined }).id,
    photo: async (q) => {
      const blob = await p.blobs.put(new Uint8Array(readFileSync(q.get('f') ?? 'assets/demo/swim.jpg')), 'jpg');
      const photo = { blob, w: 900, h: 900 };
      return q.has('chat') ? p.store.put('msg', { t: 'photo', photo, text: q.get('t') ?? undefined }).id : p.store.put('memory', { title: q.get('t') ?? undefined, day: dayOf(), photos: [photo], tape: 1 }).id;
    },
    // What is in front of them right now. It lies under a cloth until yours is there.
    glance: async (q) => {
      const blob = await p.blobs.put(new Uint8Array(readFileSync(q.get('f') ?? 'assets/demo/lamps.jpg')), 'jpg');
      return p.store.put('glance', { day: dayOf(), photo: { blob, w: 840, h: 640, tiny: q.get('tiny') ?? undefined } }, { id: `glance:${dayOf()}:${p.session.state.uid}` }).id;
    },
    // Says yes to the cards with things to do: yes?i=3,5,8
    yes: (q) => {
      const id = `deck:${p.session.state.uid}`;
      const old = p.store.get<'deck'>(id)?.d ?? { yes: [], no: [] };
      return p.store.put('deck', { ...old, yes: [...new Set([...old.yes, ...(q.get('i') ?? '').split(',').map(Number)])] }, { id }).d;
    },
    letter: (q) => p.store.put('letter', { to: 'you', title: '', body: q.get('t') ?? 'open me', when: { t: 'open', tag: 'rain' }, paper: 1, seal: 0 }).id,
    // A letter that opens by itself, after so many seconds: like the one for midnight.
    later: (q) => {
      const d = p.store.put('letter', { to: 'you', title: '', body: q.get('t') ?? 'next year i want us to see snow', when: { t: 'day', day: dayOf() }, paper: 3, seal: 0 }, { me: true });
      p.gifts.wrap(d.id, Date.now() + Number(q.get('in') ?? 30) * 1000, false, true);
      return d.id;
    },
    date: (q) => p.store.put('event', { title: q.get('t') ?? 'Gelato', day: addDays(dayOf(), Number(q.get('in') ?? 3)), icon: '', tone: '' }).id,
    join: async (q) => p.session.join(await p.session.readCode(q.get('c') ?? '')),
    // Something for your home screen: written, or drawn without a text.
    note: (q) => p.store.put('pinned', { tone: (q.get('c') ?? 'butter') as never, ...(q.has('t') ? { text: q.get('t')! } : { ink: HEARTS }) }, { id: `pinned:${p.session.state.uid}` }).id,
    // Reaches for your hand, or puts a finger on the glass (0 to 1 across and down). Without a value it lets go.
    version: (q) => p.live.set({ v: q.get('v') ?? undefined }, true),
    hold: (q) => p.live.set({ hold: q.get('on') === '0' ? undefined : Date.now() }, true),
    tip: (q) => p.live.set({ tip: q.has('x') ? [Number(q.get('x')), Number(q.get('y') ?? 0.4)] : undefined }, true),
    here: (q) => p.live.set({ on: q.get('on') !== '0', tz: 330 }, true),
    walk: (q) => p.live.set({ spot: { lat: Number(q.get('lat')), lng: Number(q.get('lng')), at: Date.now() }, sharing: Date.now() + 3_600_000 }, true),
    // A photo of themselves, passport shaped. Without a file it is the otter again.
    face: (q) => {
      const f = q.get('f');
      const id = `person:${p.session.state.uid}`;
      const pic = f && `data:image/jpeg;base64,${readFileSync(f).toString('base64')}`;
      return p.store.put('person', { ...p.store.get<'person'>(id)!.d, face: pic ? { big: pic, small: pic } : undefined }, { id }).id;
    },
    // What this phone thinks of the two of us, without the long parts.
    us: () => p.store.list('person').map((d) => [d.by === p.session.state.uid ? 'me' : 'them', d.up, JSON.stringify(d.d, (k, v) => (typeof v === 'string' && v.length > 60 ? `${v.length} letters` : v))]),
    reason: (q) => p.store.put('reason', { text: q.get('t') ?? 'because you say sorry to chairs' }).id,
    wish: (q) => p.store.put('wish', { title: q.get('t') ?? 'A night train to the sea', icon: '' }).id,
    answer: (q) => {
      const { id } = questionFor(dayOf(), p.session.state.couple!.id);
      return p.store.put('answer', { q: id, a: q.get('t') ?? 'Ask me again tonight.' }, { id: `answer:${id}:${p.session.state.uid}` }).id;
    },
    neighbours: async () => {
      const [a] = await couple('Nino', 'Sol');
      const looks = [{ coat: 'espresso', wear: 'headphones', dye: 'marina' } as const, { coat: 'sky', wear: 'sailor', dye: 'marina' } as const];
      square = new Piazza(a.fs, a.files, () => ({ uid: a.session.state.uid!, couple: a.session.state.couple!.id, who: 'Sol', name: 'Nino & Sol', look: looks[1], looks }));
      const handle = `nino.sol${Math.floor(Math.random() * 900) + 100}`;
      await square.saveProfile({ handle, name: 'Nino & Sol', bio: 'we only swim at night', looks, open: true });
      const pic = (f: string, w: number, h: number) => ({ bytes: new Uint8Array(readFileSync(f)), ext: 'jpg', w, h });
      await square.post({ t: 'photo', media: [pic('assets/demo/lamps.jpg', 840, 640), pic('assets/demo/moon.jpg', 680, 590)], text: 'stayed in until the lamps came on. then a bit longer.' });
      return `@${handle}`;
    },
    knock: async (q) => {
      const to = await square!.byHandle(q.get('h') ?? '');
      if (!to) return 'nobody has that name';
      const r = await square!.follow(to);
      if (r !== 'yes') return r;
      const [post] = await square!.posts(to.couple);
      if (!post) return 'they let us in, and the window is empty';
      await square!.love(post, true);
      await square!.comment(post, q.get('t') ?? 'we want to be there too');
      return 'loved it and said something';
    },
    game: (q) => p.store.put('game', { g: q.get('g') ?? 'four', setup: { first: p.session.state.couple!.them, seed: Math.floor(Math.random() * 1e6) } }).id,
    rockets: (q) => {
      const n = Number(q.get('n') ?? 3);
      const last = Array.from({ length: Math.min(5, n) }, (_, i) => [120 + ((i * 190) % 760), 220 + ((i * 130) % 300), i % 4] as [number, number, number]);
      return p.live.set({ on: true, fire: [(p.live.mine.fire?.[0] ?? 0) + n, last] }, true);
    },
    // She guesses, or says something.
    guess: (q) => {
      const g = p.store.get<'game'>(q.get('id') ?? '')!;
      const moves = p.store.list('move').filter((m) => m.d.game === g.id);
      const sheet = sheetOf(g, moves)?.d.v as { word: string; left?: number } | undefined;
      const text = q.get('t') ?? sheet?.word ?? '';
      const right = !!sheet && !g.d.over && !q.has('say') && sameWord(text, sheet.word);
      const score = right && sheet.left !== undefined ? { score: Math.round(ROUND - sheet.left) } : {};
      write.tell(p.store, g.id, g.d.over || q.has('say') ? { say: text } : { guess: text, ...score });
      if (right) p.store.edit<'game'>(g.id, { over: { won: p.session.state.uid, ...score } });
    },
    // Our first day.
    since: (q) => p.store.put('home', { ...p.store.get<'home'>('home')?.d, since: q.get('d') ?? '2025-08-18' }, { id: 'home' }).id,
    // She comes along to every table I sit down at, or stays away.
    follow: (q) => {
      follow = !q.has('no');
      if (!follow) p.live.set({ on: false, at: undefined }, true);
    },
    // She sits down at a game, or gets up again.
    sit: (q) => p.live.set({ on: true, at: q.get('id') ?? undefined }, true),
    // How a game stands: for whoever wants to play one to its end without looking.
    table: (q) => {
      const g = p.store.get<'game'>(q.get('id') ?? '')!;
      const moves = p.store.list('move').filter((m) => m.d.game === g.id).sort((a, b) => a.d.n - b.d.n);
      const who = [g.d.setup.first, g.d.setup.first === p.session.state.uid ? p.session.state.couple!.them : p.session.state.uid!] as const;
      const list = moves.map((m) => ({ by: m.by, v: m.d.v as never }));
      const t = g.d.g === 'quilt' ? replay(new Quilt(who, who[0]), list) : g.d.g === 'four' ? replay(new Four(who, who[0]), list) : g.d.g === 'pairs' ? replay(new Pairs(who, who[0], g.d.setup.seed), list) : undefined;
      return { g: g.d.g, stake: g.d.stake, over: g.d.over, yours: t && !t.over && t.turn !== p.session.state.uid, cols: (t as Four | undefined)?.cols, sewn: [...((t as Quilt | undefined)?.sewn?.keys() ?? [])], cards: (t as Pairs | undefined)?.cards, found: (t as Pairs | undefined)?.found, moves: moves.length };
    },
    code: () => p.session.state.code,
    // Away for good: the account, everything in it, and the couple.
    erase: () => p.session.erase(p.password).then(() => 'gone'),
    // Is the other phone looking at the app, and may it be knocked on?
    door: () => ({ here: p.live.online, seen: p.live.theirs?.seen, door: p.live.theirs?.push ? `${p.live.theirs.push.os}, ${p.live.theirs.push.to.slice(0, 18)}…` : 'no address yet' }),
    read,
    off: () => (p.session['disconnect'](), 'off'),
    on: () => (p.session['connect'](), 'on'),
    leave: () => p.session.leave().then(() => p.session.state.code),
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
