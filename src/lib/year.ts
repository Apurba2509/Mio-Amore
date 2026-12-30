/**
 * A year of two people, counted. Everything comes from what lies on this phone anyway, and it stays
 * there: nothing of this is ever sent anywhere. Pure, tested.
 */
import type { Doc, Kind, Photo, TouchKind, Uid } from '@/data/types';

import { dayOf, daysBetween } from './dates';

export interface Shelf {
  list<K extends Kind>(kind: K): Doc<K>[];
}
/** Mine, theirs. */
export type Two = [number, number];
export interface Said {
  by: Uid;
  text: string;
  day: string;
}
export interface Year {
  year: number;
  /** Days of it that you were together. `began`: the first of them, if it lies in this year. */
  days: number;
  began?: string;
  messages: Two;
  /** The day with the most messages. */
  busiest?: { day: string; n: number };
  /** After midnight, before five. */
  late: number;
  /** The hour of the day in which you write to each other most, once there is enough to say so. */
  hour?: number;
  /** Every day of the year, from the first of January: nothing, a little, a lot, one of your best. -1 is before you two. */
  map: number[];
  /** The first thing anybody wrote. */
  first?: Said;
  /** And the first thing the other one wrote after that. */
  reply?: Said;
  /** The word that came again and again, and how often each of you wrote it. */
  word?: { word: string; n: Two };
  /** Two others that came often as well, to guess from. */
  others: string[];
  touches: Partial<Record<TouchKind, Two>>;
  kisses: Two;
  photos: Photo[];
  /** How many photos there are altogether. */
  prints: number;
  letters: Two;
  /** Questions both of you have answered. */
  answers: number;
  games: { n: number; won: Two; most?: { g: string; n: number } };
  /** How each of you felt most often. */
  moods: [string | undefined, string | undefined];
  wishes: number;
}

/** What everybody writes all the time says nothing about you. English, and Bangla and Hindi in Latin letters. */
const COMMON = new Set(('the a an and or but if so as of to in on at by for from with without about into over under up down out off is am are was were be been being do does did done doing have has had having will would can could should shall may might must '
  + 'i me my mine we us our you your yours he him his she her it its they them their this that these those there here what which who whom whose when where why how not no nor yes yeah yep ok okay oh ah um uh just only also too very really much many more most some any all both each every other another such own same than then now again still even ever never always already yet '
  + 'im ive id ill youre youve dont doesnt didnt cant couldnt wont wouldnt isnt arent wasnt its thats whats lets gonna wanna got get gets getting go goes going went gone come comes came make made know think see say said tell told want need like one two back well good way thing things because '
  + 'ami tumi tui amar tomar tor ki na ha haan ar o ta to je se ei oi eta ota ekta ektu kore korbo korchi ache nei hobe hoye jabo jaccho bolo bolchi keno kothay kokhon kemon '
  + 'main mein tum tu mera meri tera teri kya hai hain ho hu hoon nahi nahin aur ka ke ki ko se par bhi to toh hi kar karo raha rahi tha thi').split(' '));
const LATIN = /[a-z]+(?:'[a-z]+)?/g;
const ANY = /[\p{L}\p{M}]+(?:['’][\p{L}]+)?/gu;
/** Most messages are in plain letters, and those are read ten times as fast. */
const words = (text: string): string[] => {
  const s = text.toLowerCase();
  const t = s.includes('http') ? s.replace(/https?:\S+/g, ' ') : s;
  return t.match(/^[\x00-\x7f]*$/.test(t) ? LATIN : ANY) ?? [];
};
/** "hahahaha" is as much a laugh as "haha", and "sooo" is so. */
const same = (w: string) => w.replace(/['’]/g, '').replace(/^(ha|he|hi){2,}h?a?$/, '$1$1').replace(/(.)\1{2,}/g, '$1$1');

/** What makes a day a day of the two of you. */
const ALIVE = ['msg', 'touch', 'memory', 'glance', 'letter', 'move', 'answer', 'mood', 'pinned'] as const satisfies readonly Kind[];
const WEIGHT: Partial<Record<Kind, number>> = { memory: 12, letter: 12, glance: 5, answer: 4, mood: 2, move: 0.5 };
/** So many photos hang on the line. */
const MOST = 7;

const DAY = 86_400_000;
const HOUR = 3_600_000;
interface About {
  me: Uid;
  them: Uid;
  since: string;
  today: string;
}

/**
 * Counts, and stops for a moment after every few hundred things. Two people who like to write come to forty thousand
 * messages in a year, and a phone would stand still for seconds if it went through all of them in one go.
 */
function* counting(all: Shelf, year: number, o: About): Generator<undefined, Year, undefined> {
  const [from, to] = [`${year}-01-01`, `${year}-12-31`];
  const start = o.since > from ? o.since : from;
  const end = o.today < to ? o.today : to;
  // When each day of it begins. With that every moment finds its day without asking the calendar again.
  const long = new Date(year, 1, 29).getMonth() === 1 ? 366 : 365;
  const starts = Array.from({ length: long + 1 }, (_, i) => new Date(year, 0, 1 + i).getTime());
  const nth = (ms: number) => {
    // Where the clocks are changed a day has 23 or 25 hours, so it can be one off.
    const i = Math.min(long - 1, Math.floor((ms - starts[0]) / DAY));
    return ms < starts[i] ? i - 1 : ms >= starts[i + 1] ? i + 1 : i;
  };
  const of = <K extends Kind>(k: K) => all.list(k).filter((d) => d.at >= starts[0] && d.at < starts[long] && !d.me);
  const two = (list: { by: Uid }[]): Two => {
    const mine = list.filter((d) => d.by === o.me).length;
    return [mine, list.length - mine];
  };
  // What the two of you did on each day, whatever it was.
  const did = new Array<number>(long).fill(0);
  let step = 0;

  /* what you wrote */
  let msgs = of('msg');
  if (msgs.some((m, i) => i && m.at < msgs[i - 1].at)) msgs = [...msgs].sort((a, b) => a.at - b.at);
  yield;
  const wrote = new Array<number>(long).fill(0);
  const hours = new Array<number>(24).fill(0);
  const said = new Map<string, Two>();
  // How a word is counted, once it has been looked at. Empty: not at all.
  const known = new Map<string, string>();
  let first: Said | undefined;
  let reply: Said | undefined;
  let pictures = 0;
  for (const m of msgs) {
    if (++step % 250 === 0) yield;
    const i = nth(m.at);
    wrote[i]++;
    hours[Math.min(23, Math.floor((m.at - starts[i]) / HOUR))]++;
    if (m.d.photo) pictures++;
    const { text } = m.d;
    if (!text) continue;
    if (!first) first = { by: m.by, text, day: dayOf(m.at) };
    else if (!reply && m.by !== first.by) reply = { by: m.by, text, day: dayOf(m.at) };
    const who = m.by === o.me ? 0 : 1;
    for (const raw of words(text)) {
      let w = known.get(raw);
      if (w === undefined) {
        w = same(raw.normalize('NFC'));
        if (w.length < 3 || COMMON.has(w)) w = '';
        known.set(raw, w);
      }
      if (!w) continue;
      const n = said.get(w);
      if (n) n[who]++;
      else said.set(w, who ? [0, 1] : [1, 0]);
    }
  }
  yield;
  // Of several equal ones the last.
  let busy = -1;
  wrote.forEach((n, i) => {
    did[i] += n;
    if (n && n >= (wrote[busy] ?? 0)) busy = i;
  });
  // A word belongs to both only if both use it. What one of you says all the time is second best.
  const worth = ([a, b]: Two) => Math.min(a, b) * 3 + a + b;
  const often = [...said].filter(([, n]) => n[0] + n[1] >= 3).sort((a, b) => worth(b[1]) - worth(a[1]) || (a[0] < b[0] ? -1 : 1));
  const top = often[0];
  yield;

  /* and everything else */
  const touches: Year['touches'] = {};
  for (const x of of('touch')) {
    if (++step % 500 === 0) yield;
    const n = (touches[x.d.k] ??= [0, 0]);
    n[x.by === o.me ? 0 : 1] += x.d.k === 'hold' ? 1 : x.d.n || 1;
  }
  const answered = new Map<string, Set<Uid>>();
  for (const a of of('answer')) answered.set(a.d.q, (answered.get(a.d.q) ?? new Set()).add(a.by));
  const games = of('game').filter((g) => g.d.over);
  const played = new Map<string, number>();
  games.forEach((g) => played.set(g.d.g, (played.get(g.d.g) ?? 0) + 1));
  const most = [...played].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))[0];
  const feeling = (mine: boolean) => {
    const n = new Map<string, number>();
    of('mood').filter((m) => (m.by === o.me) === mine).forEach((m) => n.set(m.d.m, (n.get(m.d.m) ?? 0) + 1));
    return [...n].sort((a, b) => b[1] - a[1])[0]?.[0];
  };
  for (const k of ALIVE) {
    if (k === 'msg') continue;
    for (const d of of(k)) {
      if (++step % 500 === 0) yield;
      did[nth(d.at)] += WEIGHT[k] ?? 1;
    }
  }
  const best = did.filter((n) => n > 0).sort((a, b) => a - b);
  const [some, lots] = [best[Math.floor(best.length * 0.45)] ?? 0, best[Math.floor(best.length * 0.86)] ?? 0];
  const map = did.map((n, i) => {
    const d = dayOf(starts[i]);
    return d < start || d > end ? -1 : !n ? 0 : n >= lots && n > some ? 3 : n >= some ? 2 : 1;
  });

  // From the whole year, not only from the last week of it.
  const prints = [...new Map([...of('memory').flatMap((m) => m.d.photos), ...of('glance').map((g) => g.d.photo)].map((p) => [p.blob, p])).values()];
  const stride = Math.max(1, prints.length / MOST);
  const photos = Array.from({ length: Math.min(MOST, prints.length) }, (_, i) => prints[Math.floor(i * stride)]);

  return {
    year,
    days: Math.max(0, daysBetween(start, end) + 1),
    ...(o.since > from ? { began: o.since } : {}),
    messages: two(msgs),
    ...(busy >= 0 ? { busiest: { day: dayOf(starts[busy]), n: wrote[busy] } } : {}),
    late: hours.slice(0, 5).reduce((a, b) => a + b, 0),
    ...(msgs.length >= 30 ? { hour: hours.indexOf(Math.max(...hours)) } : {}),
    map,
    ...(first ? { first } : {}),
    ...(reply ? { reply } : {}),
    ...(top ? { word: { word: top[0], n: top[1] } } : {}),
    others: often.slice(1, 3).map(([w]) => w),
    touches,
    kisses: touches.kiss ?? [0, 0],
    photos,
    prints: prints.length + pictures,
    letters: two(of('letter')),
    answers: [...answered.values()].filter((s) => s.size > 1).length,
    games: { n: games.length, won: two(games.filter((g) => g.d.over!.won).map((g) => ({ by: g.d.over!.won! }))), ...(most ? { most: { g: most[0], n: most[1] } } : {}) },
    moods: [feeling(true), feeling(false)],
    wishes: all.list('wish').filter((w) => w.d.done && w.d.done >= from && w.d.done <= to).length,
  };
}

/** All at once. */
export function yearOf(all: Shelf, year: number, o: About): Year {
  const work = counting(all, year, o);
  for (;;) {
    const r = work.next();
    if (r.done) return r.value;
  }
}

/** In small slices, so that a finger is still noticed in between. Nothing comes back if nobody wants it any more. */
export async function yearSoon(all: Shelf, year: number, o: About, wanted: () => boolean): Promise<Year | undefined> {
  const work = counting(all, year, o);
  for (;;) {
    const until = Date.now() + 20;
    let r = work.next();
    while (!r.done && Date.now() < until) r = work.next();
    if (r.done) return r.value;
    await new Promise((ok) => setTimeout(ok, 0));
    if (!wanted()) return undefined;
  }
}

/** From the last two weeks of December to the first two of January it lies on Home. Afterwards it stands in the album. */
export const [FROM, UNTIL] = ['12-18', '01-14'];
/** Which years there is anything to tell about: this one from the middle of December on, and all that are over. */
export function yearsToTell(since: string, today: string): number[] {
  const [first, now] = [Number(since.slice(0, 4)), Number(today.slice(0, 4))];
  const last = today.slice(5) >= FROM ? now : now - 1;
  return Array.from({ length: Math.max(0, last - first + 1) }, (_, i) => last - i);
}
