/** Three pretend couples on the square, for looking around. Nothing here goes anywhere, and it starts over with the app. */
import { files, setDemoPiazza, store } from '@/data';
import { DEFAULT_ME, DEFAULT_THEM, type Look } from '@/data/look';
import type { Activity, Comment, Following, Media, PiazzaApi, Post, Profile } from '@/data/piazza';
import { newId } from '@/data/store';
import { addDays, dayOf } from '@/lib/dates';

import { DEMO, DEMO_PHOTOS } from './seed';

const PICTURES: Record<string, number> = {
  ...DEMO_PHOTOS,
  'square-glasses': require('#/assets/demo/glasses.jpg'),
  'square-lamps': require('#/assets/demo/lamps.jpg'),
  'square-moon': require('#/assets/demo/moon.jpg'),
  'square-dawn': require('#/assets/demo/dawn.jpg'),
  'square-cart': require('#/assets/demo/cart.jpg'),
  'square-light': require('#/assets/demo/light.jpg'),
  'square-balloon': require('#/assets/demo/balloon.jpg'),
  'square-evening': require('#/assets/demo/evening.jpg'),
  'square-film': require('#/assets/demo/evening.mp4'),
};
const pic = (id: string, w: number, h: number): Media => ({ id, w, h });

const LUCA: Look = { coat: 'chestnut', wear: 'sunhat', dye: 'butter' };
const MIA: Look = { coat: 'milk', wear: 'hearts', dye: 'cherry' };
const ROSA: Look = { coat: 'rose', wear: 'flower', dye: 'cherry' };
const TEO: Look = { coat: 'slate', wear: 'beret', dye: 'ink' };
const NINO: Look = { coat: 'espresso', wear: 'headphones', dye: 'marina' };
const SOL: Look = { coat: 'sky', wear: 'sailor', dye: 'marina' };

const MIN = 60_000;
const HOUR = 60 * MIN;

export function openSquare() {
  const now = Date.now();
  const today = dayOf();
  const look = (uid: string, or: Look) => store.get<'person'>(`person:${uid}`)?.d.look ?? or;
  let ours: Profile | undefined = { couple: DEMO.couple, handle: 'you.and.amore', name: 'You & Amore', bio: 'still arguing about the window seat', looks: [look(DEMO.me, DEFAULT_ME), look(DEMO.them, DEFAULT_THEM)], open: false };
  const others: Profile[] = [
    { couple: 'mia', handle: 'mia.and.luca', name: 'Mia & Luca', bio: 'one umbrella, two opinions', looks: [LUCA, MIA], open: true, since: addDays(today, -811) },
    { couple: 'rosa', handle: 'rosa.e.teo', name: 'Rosa & Teo', bio: 'she paints. he carries the easel.', looks: [ROSA, TEO], open: false },
    { couple: 'nino', handle: 'nino.sol', name: 'Nino & Sol', bio: 'we only swim at night', looks: [NINO, SOL], open: true },
  ];
  let posts: Post[] = [
    { id: 'sq-1', couple: 'rosa', by: 'rosa', who: 'Rosa', t: 'video', media: [pic('square-film', 480, 720)], cover: pic('square-evening', 480, 720), ms: 6300, text: 'six seconds of nothing happening. perfect evening.', at: now - 50 * MIN },
    { id: 'sq-2', couple: 'mia', by: 'luca', who: 'Luca', t: 'photo', media: [pic('square-glasses', 820, 890)], text: 'i said the glasses were too much. i was told to be quiet.', at: now - 5 * HOUR },
    { id: 'sq-3', couple: DEMO.couple, by: DEMO.me, who: 'You', t: 'photo', media: [pic('demo-photo-1', 900, 900)], text: 'the wheel stopped for twenty minutes. nobody complained.', at: now - 26 * HOUR },
    { id: 'sq-4', couple: 'nino', by: 'sol', who: 'Sol', t: 'photo', media: [pic('square-lamps', 840, 640), pic('square-moon', 680, 590)], text: 'stayed in until the lamps came on. then a bit longer.', at: now - 30 * HOUR },
    { id: 'sq-5', couple: 'rosa', by: 'teo', who: 'Teo', t: 'photo', media: [pic('square-dawn', 840, 900)], text: 'up at six for the light. it was us and one cat.', at: now - 52 * HOUR },
    { id: 'sq-6', couple: 'mia', by: 'mia', who: 'Mia', t: 'photo', media: [pic('square-cart', 900, 657)], text: 'he says the cat runs the place. i believe him.', at: now - 74 * HOUR },
    { id: 'sq-7', couple: 'rosa', by: 'rosa', who: 'Rosa', t: 'photo', media: [pic('square-light', 760, 969)], text: 'every evening at seven. we set our clocks by it.', at: now - 99 * HOUR },
    { id: 'sq-8', couple: 'mia', by: 'luca', who: 'Luca', t: 'photo', media: [pic('square-balloon', 760, 1164)], text: 'it was supposed to come down here. it had other ideas.', at: now - 147 * HOUR },
  ];
  const follows = new Map<string, Following>([['mia', 'yes'], ['rosa', 'yes']]);
  let guests: { couple: string; ok: boolean }[] = [{ couple: 'mia', ok: true }, { couple: 'nino', ok: false }];
  const loves = new Map<string, Set<string>>([['sq-1', new Set(['mia', 'x', 'y'])], ['sq-2', new Set(['rosa', DEMO.me])], ['sq-3', new Set(['mia', 'rosa', 'x'])], ['sq-5', new Set(['mia', 'x'])]]);
  const says = new Map<string, Comment[]>([
    ['sq-3', [
      { id: 'c1', by: 'mia', c: 'mia', who: 'Mia', look: MIA, text: 'I would have screamed the whole twenty minutes', at: now - 25 * HOUR },
      { id: 'c2', by: 'luca', c: 'mia', who: 'Luca', look: LUCA, text: 'she did, last summer', at: now - 25 * HOUR + 2 * MIN },
    ]],
    ['sq-2', [{ id: 'c3', by: 'rosa', c: 'rosa', who: 'Rosa', look: ROSA, text: 'the glasses stay', at: now - 4 * HOUR }]],
    ['sq-1', [{ id: 'c4', by: 'luca', c: 'mia', who: 'Luca', look: LUCA, text: 'watched it eight times', at: now - 31 * MIN }]],
  ]);
  let news: Activity[] = [
    { id: 'n1', k: 'love', from: 'rosa', who: 'Rosa & Teo', looks: [ROSA, TEO], post: 'sq-3', at: now - 24 * HOUR },
    { id: 'n2', k: 'comment', from: 'mia', who: 'Mia', looks: [MIA], post: 'sq-3', text: 'I would have screamed the whole twenty minutes', at: now - 25 * HOUR },
    { id: 'n3', k: 'ask', from: 'nino', who: 'Nino & Sol', looks: [NINO, SOL], at: now - 2 * HOUR },
  ];
  const listeners = new Set<(l: Activity[]) => void>();
  const tell = (a: Omit<Activity, 'id' | 'at'>) => {
    news = [{ ...a, id: newId(), at: Date.now() }, ...news];
    listeners.forEach((f) => f(news));
  };
  const who = (c: string) => (c === DEMO.couple ? ours : others.find((p) => p.couple === c));
  const newest = (l: Post[]) => [...l].sort((a, b) => b.at - a.at);
  const loved = (id: string) => loves.get(id) ?? loves.set(id, new Set()).get(id)!;

  const api: PiazzaApi = {
    myProfile: async () => ours,
    saveProfile: async (p) => {
      ours = { ...p, couple: DEMO.couple };
    },
    removeProfile: async () => {
      ours = undefined;
      posts = posts.filter((p) => p.couple !== DEMO.couple);
    },
    profile: async (c) => who(c),
    byHandle: async (h) => others.find((p) => p.handle === h.toLowerCase().replace(/^@/, '').trim()),
    discover: async () => others.filter((p) => p.open),

    following: async (c) => follows.get(c) ?? 'no',
    follow: async (to) => {
      const r: Following = to.open ? 'yes' : 'asked';
      follows.set(to.couple, r);
      // They think about it for a moment, and open the curtain.
      if (r === 'asked') {
        setTimeout(() => {
          if (follows.get(to.couple) !== 'asked') return;
          follows.set(to.couple, 'yes');
          tell({ k: 'accept', from: to.couple, who: to.name, looks: to.looks });
        }, 4000);
      }
      return r;
    },
    unfollow: async (c) => void follows.delete(c),
    followers: async () => guests.map((g) => ({ profile: who(g.couple)!, ok: g.ok })),
    followed: async () => [...follows].map(([c, v]) => ({ profile: who(c)!, ok: v === 'yes' })),
    accept: async (c) => {
      guests = guests.map((g) => (g.couple === c ? { ...g, ok: true } : g));
      news = news.filter((a) => a.k !== 'ask' || a.from !== c);
      listeners.forEach((f) => f(news));
    },
    removeFollower: async (c) => {
      guests = guests.filter((g) => g.couple !== c);
    },
    block: async (c) => {
      follows.delete(c);
      guests = guests.filter((g) => g.couple !== c);
      others.splice(others.findIndex((p) => p.couple === c), 1);
      posts = posts.filter((p) => p.couple !== c);
    },

    feed: async () => newest(posts.filter((p) => p.couple === DEMO.couple || follows.get(p.couple) === 'yes')),
    posts: async (c) => {
      const p = who(c);
      if (p && !p.open && c !== DEMO.couple && follows.get(c) !== 'yes') throw Object.assign(new Error('shut'), { code: 'permission-denied' });
      return newest(posts.filter((x) => x.couple === c));
    },
    post: async () => {
      throw new Error('the outbox does this');
    },
    place: async (p, _done, onProgress) => {
      // As long as a real one takes on a normal day.
      for (let i = 1; i <= 12; i++) {
        await new Promise((r) => setTimeout(r, 170));
        onProgress?.(i / 12);
      }
      posts = [{ id: p.id, couple: DEMO.couple, by: p.by, who: 'You', t: p.t, media: p.media, cover: p.cover, ms: p.ms, text: p.text, at: p.at }, ...posts];
      setTimeout(() => {
        if (!posts.some((x) => x.id === p.id)) return;
        loved(p.id).add('mia');
        tell({ k: 'love', from: 'mia', who: 'Mia & Luca', looks: [LUCA, MIA], post: p.id });
      }, 9000);
    },
    editPost: async (id, text) => {
      posts = posts.map((p) => (p.id === id ? { ...p, text } : p));
    },
    deletePost: async (p) => {
      posts = posts.filter((x) => x.id !== p.id);
    },
    mediaUri: async (_c, m) => PICTURES[m.id] ?? files.uri(m.id),

    loves: async (p) => ({ n: loved(p.id).size, mine: loved(p.id).has(DEMO.me) }),
    love: async (p, on) => {
      if (on) loved(p.id).add(DEMO.me);
      else loved(p.id).delete(DEMO.me);
    },
    comments: async (p) => says.get(p.id) ?? [],
    comment: async (p, text) => {
      const c: Comment = { id: newId(), by: DEMO.me, c: DEMO.couple, who: 'You', look: look(DEMO.me, DEFAULT_ME), text, at: Date.now() };
      says.set(p.id, [...(says.get(p.id) ?? []), c]);
      return c;
    },
    uncomment: async (p, id) => void says.set(p.id, (says.get(p.id) ?? []).filter((c) => c.id !== id)),

    onActivity: (f) => {
      listeners.add(f);
      f(news);
      return () => {
        listeners.delete(f);
      };
    },
    report: async () => {},
  };
  setDemoPiazza(api);
  return () => setDemoPiazza(undefined);
}
