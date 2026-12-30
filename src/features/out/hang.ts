/**
 * Keeps the widgets right. For each one it works out what to show now and in the days to come,
 * paints only what is not painted yet, and hangs it up. After that the wall turns its pages by
 * itself, even if nobody opens the app for days (modules/home-screen on Android, timelines on iPhones).
 */
import { Directory, File, Paths } from 'expo-file-system';
import { PixelRatio, Platform } from 'react-native';

import { type GameId, gameOf } from '@/content/games';
import { moodOf } from '@/content/moods';
import { files, kv, meNow, session, store, themNow } from '@/data';
import type { Uid } from '@/data/types';
import { aheadNow } from '@/features/ahead';
import { faceFor } from '@/features/home/casting';
import { Boats } from '@/games/boats';
import { Carrom } from '@/games/carrom';
import type { Folded } from '@/games/fold';
import { goingOn, whatNow } from '@/games/going';
import { Ludo } from '@/games/ludo';
import { type Cones, Four, type Hidden, highest, Pairs, Quilt } from '@/games/rules';
import { drawingOf, keptBy, matchOf, sheetOf, tableOf } from '@/games/table';
import { type Pulls, rounds } from '@/games/tug';
import { addDays, dateOf, dayOf, daysBetween, spokenDate, weekday } from '@/lib/dates';
import { getSun } from '@/lib/sun';
import type { CardName } from '@/paper/palette';
import type { Cast } from '@/scene/FeltOtter';

import { type Board, paintGame } from './boards';
import { woolOf } from './box';
import { paintDays, paintNote, paintPrints, paintStamp, paintTicket } from './paint';
import { NAMES, type WidgetName } from './names';
import { light, startOf } from './turns';
import { wall, WIDGETS } from './Widgets';

const DAY = 86_400_000;
const HOME = 'mioamore:///';
/** So many days a widget stays right when the app is never opened. */
const AHEAD = Platform.OS === 'ios' ? 6 : 12;

interface Entry {
  /** From when on. */
  at: number;
  /** The same key is the same picture. */
  key: string;
  say: string;
  url: string;
  /** It is a night picture already, and needs no shade in dark mode. */
  dark?: boolean;
  /** There is a heart painted in the corner. A tap on it sends a kiss, with the app closed. */
  heart?: boolean;
  paint: (w: number, h: number) => Promise<Uint8Array | undefined>;
}

/** The newest photos that are on this phone, the newest first. */
async function shots() {
  const all = store.list('memory').filter((m) => m.d.photos.length && !m.me).reverse().flatMap((m) => m.d.photos.map((p, i) => ({ blob: p.blob, caption: i ? undefined : m.d.title, at: m.at }))).slice(0, 12);
  const here = await Promise.all(all.map((s) => files.has(s.blob)));
  return all.filter((_, i) => here[i]);
}

async function plans(now: number): Promise<Record<WidgetName, Entry[]>> {
  const me = meNow();
  const them = themNow();
  const mine: Cast = { ...me.look, eyes: 'dot', mouth: 'w', blush: 1 };
  const theirs: Cast = { ...them.look, eyes: 'happy', mouth: 'smile', blush: 2 };
  const { couple, uid = '' } = session.state;
  const since = store.get<'home'>('home')?.d.since ?? dayOf(couple?.at ?? now);
  const days = Array.from({ length: AHEAD }, (_, i) => ({ i, at: i ? startOf(now, i) : now, day: addDays(dayOf(now), i) }));
  const kiss = them.here;
  // Alone, only my own otter looks over the edge of a ticket.
  const pair = them.here ? [mine, theirs] : [mine];
  const looks = [me.look, them.here && them.look];

  const Days = light(now, getSun(), AHEAD).slice(0, Platform.OS === 'ios' ? 10 : 99).map(({ at, moment }): Entry => {
    const n = Math.max(0, daysBetween(since, dayOf(at)));
    return { at, dark: moment === 'night', key: JSON.stringify([n, moment, me.look, them.here && them.look]), say: them.here ? `${n} days together` : 'Your bay', url: HOME, paint: (w, h) => paintDays({ days: n, me: mine, them: them.here ? theirs : undefined, moment, w, h }) };
  });

  const list = aheadNow();
  const Ticket = days.map(({ at, day }): Entry => {
    const next = list.map((d) => ({ ...d, inDays: daysBetween(day, d.day) })).find((d) => d.inDays >= 0 && !d.secret);
    if (!next) return { at, key: JSON.stringify(['none', ...looks]), say: 'No date yet', url: HOME, paint: (w, h) => paintTicket({ big: '?', unit: 'days', title: 'What are you looking forward to?', when: 'Tap to write it down', tone: 'blush', pair, w, h }) };
    const tone: CardName = next.kind === 'birthday' ? 'butter' : next.kind === 'milestone' ? 'blush' : next.kind === 'gift' ? 'sage' : 'marina';
    const big = next.inDays ? String(next.inDays) : 'Oggi';
    const unit = next.inDays === 0 ? 'today' : next.inDays === 1 ? 'more day' : 'more days';
    const when = `${weekday(next.day)}, ${spokenDate(next.day, day)}`;
    return { at, key: JSON.stringify([big, next.title, when, tone, ...looks]), say: `${next.title}, ${next.inDays ? `in ${next.inDays} days` : 'today'}`, url: HOME, paint: (w, h) => paintTicket({ big, unit, title: next.title, when, tone, pair, w, h }) };
  });

  // How they are, as long as it is still true. After that their otter just smiles.
  const last = store.list('mood').findLast((m) => m.by === them.uid);
  const stamp = (at: number): Entry => {
    const fresh = last && at - last.at < 1.5 * DAY ? last : undefined;
    const mood = moodOf(fresh?.d.m);
    const title = !them.here ? 'The seat is free' : mood ? `${them.name} ${mood.is}` : `${them.name} thinks of you`;
    const note = mood ? fresh?.d.note : them.here ? undefined : 'your person can still come';
    const cast: Cast = { ...them.look, ...faceFor(mood?.id ?? 'happy') };
    return { at, heart: kiss, key: JSON.stringify([title, note, cast, kiss]), say: `${title}. ${note ?? ''}`, url: HOME, paint: (w, h) => paintStamp({ cast, tone: mood?.tone ?? 'blush', title, note, heart: kiss, w, h }) };
  };
  const until = last ? last.at + 1.5 * DAY : 0;
  const Stamp = [stamp(now), ...(until > now ? [stamp(until)] : [])];

  // Something new stays on top for a day and a half. After that the album turns, one print a day.
  const all = await shots();
  const Print = all.length ? days.map(({ at, day }): Entry => {
    const from = all.length > 1 && at - all[0].at > 1.5 * DAY ? Math.floor(dateOf(day).getTime() / DAY) % all.length : 0;
    const three = Array.from({ length: Math.min(3, all.length) }, (_, i) => all[(from + i) % all.length]);
    return { at, key: JSON.stringify(three.map((s) => [s.blob, s.caption])), say: three[0].caption ?? 'A photo from your album', url: `${HOME}memories`, paint: async (w, h) => paintPrints({ shots: await Promise.all(three.map(async (s) => ({ photo: await files.read(s.blob), caption: s.caption }))), w, h }) };
  }) : [];

  // What they stuck on it. It stays until they stick something over it.
  const pinned = them.uid ? store.get<'pinned'>(`pinned:${them.uid}`) : undefined;
  const cast: Cast = { ...them.look, eyes: 'side', mouth: 'w', blush: 2 };
  const who = them.here ? them.name : 'Your person';
  const Note: Entry[] = [{
    at: now, heart: !!pinned && kiss, key: JSON.stringify([pinned?.up, pinned?.d.tone, who, them.look, kiss]), url: HOME,
    say: pinned ? `A note from ${who}. ${pinned.d.text ?? 'A drawing'}` : `${who} can leave you a note here`,
    paint: (w, h) => paintNote({ from: who, ink: pinned?.d.ink, text: pinned?.d.text, tone: pinned?.d.tone ?? 'blush', cast, w, h }),
  }];

  return { Days, Note, Game: [game(now, uid, them.uid)], Stamp, Ticket, Print };
}

/** The game that is lying open. If there are several, the one that waits for me. */
function game(now: number, uid: Uid, other: Uid | undefined): Entry {
  const [me, them] = [meNow(), themNow()];
  const moves = store.list('move');
  const top = goingOn(store.list('game'), moves, uid, other)[0];
  const mine: Cast = { ...me.look, eyes: 'dot', mouth: 'w', blush: 1 };
  const dyes = me.look.dye === them.look.dye ? [me.look.dye, me.look.dye === 'cherry' ? 'marina' : 'cherry'] : [me.look.dye, them.look.dye];
  const colours = { [uid]: woolOf(dyes[0]), [other ?? 'nobody']: woolOf(dyes[1]) };
  if (!top) {
    const cast: Cast = { ...them.look, eyes: 'happy', mouth: 'smile', blush: 2 };
    return { at: now, key: JSON.stringify(['none', me.look, them.look]), say: 'No game is lying open', url: `${HOME}together`, paint: (w, h) => paintGame({ title: 'Shall we play?', says: '', turn: 'me', me: { ...mine, eyes: 'happy', mouth: 'smile' }, them: cast, colours, w, h }) };
  }
  const own = moves.filter((m) => m.d.game === top.g.id);
  const [cones, theirCones] = [highest(keptBy<Cones>(own, uid)), highest(keptBy<Cones>(own, other))];
  const [word, theirWord] = [keptBy<Hidden>(own, uid), keptBy<Hidden>(own, other)];
  const myTurn = top.who === 'me';
  const drew = top.id === 'draw' && drawingOf(top.g, own) === 'done' ? sheetOf(top.g, own) : undefined;
  // Their drawing waits for a guess: then the name of the game is the question.
  const title = top.id === 'draw' && drew && myTurn ? `${them.name} drew it for you` : gameOf(top.id)?.name ?? '';
  const doing: Partial<Record<GameId, string>> = { draw: drew ? undefined : 'drawing', fold: 'drawing', gelato: 'stacking', word: theirWord ? 'guessing' : 'hiding one', cricket: 'choosing', tug: 'warming up' };
  const says = !myTurn ? `${them.name} is ${doing[top.id] ?? 'thinking'}`
    : top.id === 'draw' ? (drew ? 'What is it?' : 'Draw something')
      : top.id === 'gelato' ? (theirCones > cones ? `Beat ${theirCones}` : 'One more scoop')
        : top.id === 'know' ? 'Your turn' : whatNow(top, moves, uid, them.name);
  const board = (): Board => {
    if (top.id === 'draw') return { kind: 'draw', ink: (drew?.d.v as { ink?: never } | undefined)?.ink };
    if (top.id === 'know') return { kind: 'know' };
    if (top.id === 'gelato') return { kind: 'gelato', mine: cones, theirs: theirCones };
    if (top.id === 'word') return { kind: 'word', word: theirWord?.word, tries: word?.tries ?? [] };
    const t = tableOf(top.g, own, uid, other);
    if (top.id === 'cricket') {
      const m = matchOf(top.g, own, uid, other);
      const first = top.g.d.setup.first === uid;
      return { kind: 'cricket', mine: m.runs[first ? 0 : 1], theirs: m.runs[first ? 1 : 0], bats: (m.innings === 0) === first ? 'me' : 'them' };
    }
    if (top.id === 'tug') return { kind: 'tug', rounds: rounds(keptBy<Pulls>(own, uid), keptBy<Pulls>(own, other)) };
    if (top.id === 'fold') return { kind: 'fold', parts: keptBy<Folded>(own, uid)?.s.length ?? 0 };
    if (t instanceof Carrom) return { kind: 'carrom', c: t, flip: t.side(uid) === 1 };
    if (t instanceof Ludo) return { kind: 'ludo', l: t, flip: t.side(uid) === 1 };
    if (t instanceof Boats) return { kind: 'boats', b: t, me: uid };
    if (t instanceof Four) return { kind: 'four', f: t };
    if (t instanceof Pairs) return { kind: 'pairs', g: t, looks: top.g.d.setup.first === uid ? [me.look, them.look] : [them.look, me.look] };
    return { kind: 'quilt', q: t as Quilt };
  };
  const cast: Cast = { ...them.look, eyes: 'side', mouth: 'w', blush: 1 };
  return { at: now, key: JSON.stringify([top.g.id, own.length, Math.max(0, ...own.map((m) => m.up)), top.who, me.look, them.look, them.name]), say: `${title}. ${says}`, url: `${HOME}play/${top.g.id}`, paint: (w, h) => paintGame({ board: board(), title, says, turn: top.who, me: { ...mine, eyes: 'happy', mouth: 'smile' }, them: cast, colours, w, h }) };
}

/* ------------------------------------------------------------------ android */

interface Shape { w: number; h: number }
/** Always ready, so a widget that was only just hung up, or made wider, has something that fits. */
const SHAPES: Shape[] = [{ w: 180, h: 200 }, { w: 372, h: 188 }];
const px = (dp: number) => Math.round(dp * Math.min(3, PixelRatio.get()));
/** A short name for a long key. Twice 32 bits: two different pictures never get the same one. */
const mark = (s: string) => {
  let [a, b] = [0x811c9dc5, 0x1000193];
  for (let i = 0; i < s.length; i++) {
    a = Math.imul(a ^ s.charCodeAt(i), 0x01000193);
    b = Math.imul(b + s.charCodeAt(i), 0x5bd1e995) ^ (b >>> 13);
  }
  return (a >>> 0).toString(36) + (b >>> 0).toString(36);
};

async function hangOnTheWall(name: WidgetName, all: Entry[]) {
  // Two pages with the same picture are one page.
  const list = all.filter((e, i) => !i || e.key !== all[i - 1].key);
  const own = wall!.frames().filter((f) => f.name === name && f.w > 40 && f.h > 40).map((f): Shape => ({ w: Math.round(f.w), h: Math.round(f.h) }));
  const placed = own.filter((s, i) => own.findIndex((o) => o.w === s.w && o.h === s.h) === i);
  const shapes = [...placed, ...SHAPES.filter((s) => !placed.some((o) => o.w === s.w && o.h === s.h))];
  const dir = new Directory(wall!.folder);
  if (!dir.exists) dir.create({ intermediates: true });
  const file = (e: Entry, s: Shape) => `${name}-${mark(JSON.stringify([e.key, s.w, s.h, px(1), LOOK]))}.jpg`;
  const ready = new Set(dir.list().map((f) => f.name));
  const make = async (e: Entry, s: Shape) => {
    const f = file(e, s);
    if (ready.has(f)) return;
    const bytes = await e.paint(px(s.w), px(s.h));
    if (!bytes) return;
    // Under its real name only when it is whole. The phone may stop us in the middle of it.
    const half = new File(dir, `${f}.half`);
    half.create({ overwrite: true });
    await half.write(bytes);
    half.move(new File(dir, f));
    ready.add(f);
  };
  const put = async () => {
    const pages = list.map((e, i) => ({ at: i ? Math.round(e.at) : 0, say: e.say, url: e.url, dark: !!e.dark, ...(e.heart ? { kiss: `A kiss is on its way to ${themNow().name}`, kisses: `kisses are on their way to ${themNow().name}` } : {}), pics: shapes.filter((s) => ready.has(file(e, s))).map((s) => ({ ...s, file: file(e, s) })) }));
    const plan = JSON.stringify({ list: pages.filter((p) => p.pics.length) });
    if (kv.get(`wall:${name}`) === plan) return;
    await wall!.hang(name, plan);
    kv.set(`wall:${name}`, plan);
  };
  if (!list.length) {
    if (kv.get(`wall:${name}`)) await wall!.hang(name, null);
    return kv.remove(`wall:${name}`);
  }
  // First what is to be seen right now, everywhere. Then the days to come, for those that really hang.
  for (const s of shapes) await make(list[0], s);
  await put();
  if (!placed.length || list.length < 2) return;
  for (const e of list.slice(1)) for (const s of placed) await make(e, s);
  await put();
}
/** Raise it when a picture is painted differently, so the old ones are not used any more. */
const LOOK = 1;

/* ------------------------------------------------------------------- iphone */

const IOS: Partial<Record<WidgetName, Shape>> = { Days: { w: 510, h: 510 }, Stamp: { w: 510, h: 510 }, Print: { w: 510, h: 510 }, Ticket: { w: 1092, h: 510 } };
async function hangOnAnIphone(name: WidgetName, list: Entry[]) {
  const size = IOS[name];
  if (!size || !WIDGETS?.[name] || !list.length) return;
  const key = JSON.stringify(list.map((e, i) => [i ? Math.round(e.at / 60_000) : 0, e.key]));
  if (kv.get(`widget:${name}`) === key) return;
  const { place } = await import('./Widgets');
  const dir = new Directory(place!);
  if (!dir.exists) dir.create({ intermediates: true });
  const done = new Map<string, string>();
  for (const e of list) {
    if (done.has(e.key)) continue;
    const bytes = await e.paint(size.w, size.h);
    if (!bytes) continue;
    const f = new File(dir, `${name}-${Date.now().toString(36)}-${done.size}.jpg`);
    f.create({ overwrite: true });
    await f.write(bytes);
    done.set(e.key, f.uri);
  }
  if (!done.size) return;
  WIDGETS[name]!.show(list.filter((e) => done.has(e.key)).map((e) => ({ at: e.at, props: { uri: done.get(e.key)!, say: e.say, url: e.url } })));
  kv.set(`widget:${name}`, key);
  // The old ones may still be on the wall for a moment.
  setTimeout(() => {
    const now = new Set([...done.values()].map((u) => u.split('/').pop()));
    for (const f of dir.list()) if (f instanceof File && f.name.startsWith(`${name}-`) && !now.has(f.name)) f.delete();
  }, 4000);
}

/* --------------------------------------------------------------------- both */

/** The same picture the widget would show right now, for looking at it inside the app. Undefined if there is nothing to show. */
export async function preview(name: WidgetName, ratio: number): Promise<string | undefined> {
  const bytes = await (await plans(Date.now()))[name][0]?.paint(ratio > 1.4 ? 960 : 520, ratio > 1.4 ? 960 / ratio : 520 / ratio);
  if (!bytes) return undefined;
  const dir = new Directory(Paths.cache, 'wall');
  if (!dir.exists) dir.create({ intermediates: true });
  for (const f of dir.list()) if (f instanceof File && f.name.startsWith(`${name}-`)) f.delete();
  const f = new File(dir, `${name}-${Date.now().toString(36)}.jpg`);
  f.create({ overwrite: true });
  await f.write(bytes);
  return f.uri;
}

/** Does one of these hang on the home screen already? */
export const hangs = (name: WidgetName) => !!wall?.frames().some((f) => f.name === name);

/** What was sent from the home screen while the app was closed. */
export function sendKisses() {
  if (session.state.status !== 'in' || !session.state.couple || session.state.demo) return;
  // Ten in a row are ten. More than that is a phone in a pocket.
  for (let n = Math.min(10, wall?.takeKisses() ?? 0); n > 0; n--) store.put('touch', { k: 'kiss', n: 1 });
}

let running: Promise<void> | undefined;
let once = false;
export function refreshWidgets(): Promise<void> {
  if (!wall && !WIDGETS) return Promise.resolve();
  if (running) {
    once = true;
    return running;
  }
  running = (async () => {
    const { status, demo } = session.state;
    // The pretend couple stays inside the app.
    if (demo || status === 'boot') return;
    if (status === 'out') return takeDown();
    const all = await plans(Date.now());
    for (const name of NAMES) await (wall ? hangOnTheWall : hangOnAnIphone)(name, all[name]).catch((e) => console.warn('widget', name, e));
  })()
    .catch((e) => console.warn('widgets', e))
    .finally(() => {
      running = undefined;
      if (once) {
        once = false;
        void refreshWidgets();
      }
    });
  return running;
}

/** After signing out nothing of the two of you stays on the home screen. */
async function takeDown() {
  for (const name of NAMES) {
    if (kv.get(`wall:${name}`)) await wall?.hang(name, null).catch(() => {});
    if (kv.get(`widget:${name}`)) WIDGETS?.[name]?.show([{ at: Date.now(), props: { uri: '', say: '', url: '' } }]);
    kv.remove(`wall:${name}`);
    kv.remove(`widget:${name}`);
  }
  const { place } = await import('./Widgets');
  for (const at of [wall?.folder, WIDGETS && place]) {
    const dir = at ? new Directory(at) : undefined;
    if (dir?.exists) dir.list().forEach((f) => f instanceof File && f.delete());
  }
}
