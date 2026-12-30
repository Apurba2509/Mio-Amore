/**
 * What a notification says. Pure, so every sentence can be tested.
 *
 * Whatever comes in one go becomes one card of each sort, never a row of ten.
 * At night they come on tiptoe. And whoever does not want names on the lock
 * screen gets one sentence that gives nothing away.
 */
import { BRAND } from '@/config/brand';
import { GAMES } from '@/content/games';
import { openWhen } from '@/content/letters';
import { moodOf } from '@/content/moods';
import { touchOf } from '@/content/touches';
import type { Activity } from '@/data/piazza';
import type { Prefs } from '@/data/prefs';
import type { AnyDoc, Doc, TouchKind, Uid } from '@/data/types';
import { gist } from '@/features/chat/gist';
import type { Hands } from '@/games/cricket';
import { type Folded, PARTS } from '@/games/fold';
import { type Cones, type Hidden, highest } from '@/games/rules';
import { dayOf, longDate } from '@/lib/dates';
import type { CardName } from '@/paper/palette';

import { said, tally } from '../tally';

export type Channel = 'chat' | 'touch' | 'together' | 'question' | 'piazza' | 'quiet';

export interface Card {
  /** The same id takes the place of the one that is already lying there. */
  id: string;
  channel: Channel;
  title: string;
  body?: string;
  /** The one line that is seen while it is folded. The body, if not said otherwise. */
  short?: string;
  /** Where a tap leads. */
  url: string;
  /** How their otter looks: a mood, or the touch they sent. */
  face?: string;
  tone?: CardName;
  /** Something to give back at once. */
  back?: { title: string; url: string };
}

export interface Around {
  me: Uid;
  /** What I call them. */
  name: string;
  prefs: Pick<Prefs, 'notifyChat' | 'notifyTouches' | 'notifyTogether' | 'previews' | 'quiet' | 'quietFrom' | 'quietTo'>;
  hour: number;
  now: number;
  /** Everything of theirs I have not read yet, oldest first, the new ones included. */
  unread: Doc<'msg'>[];
  /** Everything they sent since I last had the app open, the new ones included. */
  touches: TouchKind[];
  /** Today's question, and whether I have answered it. */
  question: { id: string; done: boolean };
  /** Have I shown today what is in front of me? */
  shown?: boolean;
  game: (id: string) => { g: string; over: boolean } | undefined;
}

/** Older than this is history that is only just being synced, not news. */
const NEWS = 36 * 3_600_000;
const inQuiet = (h: number, from: number, to: number) => (from === to ? false : from < to ? h >= from && h < to : h >= from || h < to);

/** A drawing that is still being made, or something said over the table: whoever is there sees it, and nobody else has to be called. */
const passing = (d: AnyDoc) => {
  const v = d.k === 'move' ? (d.d.v as { open?: 1; say?: string } | undefined) : undefined;
  return !!v?.open || !!v?.say;
};

export function cardsFor(docs: AnyDoc[], a: Around): Card[] {
  const { name, prefs } = a;
  const news = docs.filter((d) => d.by !== a.me && !d.gone && !d.me && !passing(d) && a.now - Math.max(d.at, d.k === 'mood' || d.k === 'answer' || d.k === 'glance' || d.k === 'game' || d.k === 'move' || d.k === 'pinned' ? d.up : 0) < NEWS);
  const has = (k: AnyDoc['k']) => news.some((d) => d.k === k);
  const last = <K extends AnyDoc['k']>(k: K) => news.filter((d): d is Extract<AnyDoc, { k: K }> => d.k === k).sort((x, y) => x.up - y.up).at(-1);
  const out: Card[] = [];

  if (prefs.notifyChat && has('msg')) {
    const list = a.unread.length ? a.unread : news.filter((d): d is Doc<'msg'> => d.k === 'msg');
    const lines = list.slice(-4).map((m) => gist(m));
    out.push({ id: 'chat', channel: 'chat', title: list.length > 4 ? `${name}, ${list.length} new` : name, body: lines.join('\n'), short: lines.at(-1), url: '/chat', face: list.at(-1)?.d.sticker, back: { title: 'Write back', url: '/chat?write=1' } });
  }

  if (prefs.notifyTouches && has('touch')) {
    const all = tally(a.touches.length ? a.touches : news.filter((d): d is Doc<'touch'> => d.k === 'touch').map((d) => d.d.k));
    const [first, ...rest] = all;
    if (first) {
      const kiss = first.k === 'kiss' || first.k === 'miss' || first.k === 'hug';
      out.push({
        id: 'touch', channel: 'touch', title: `${name} ${said(first)}`, body: rest.length ? `And ${rest.map(said).join(', and ')}.` : undefined, url: '/', face: first.k, tone: touchOf(first.k)?.id === 'tuck' ? 'marina' : 'blush',
        back: kiss ? { title: 'Kiss back', url: '/?back=kiss' } : undefined,
      });
    }
  }

  if (prefs.notifyTogether) {
    const mood = last('mood');
    const m = moodOf(mood?.d.m);
    if (mood && m) out.push({ id: 'mood', channel: 'together', title: `${name} ${m.is}`, body: mood.d.note || m.tip, url: '/', face: m.id, tone: m.tone, back: m.tone === 'marina' ? { title: 'Send a hug', url: '/?back=hug' } : undefined });
    const pinned = last('pinned');
    if (pinned) out.push({ id: 'pinned', channel: 'together', title: `${name} left you a note`, body: pinned.d.text ?? 'A drawing, for your home screen.', url: '/', face: 'shy', tone: 'cream', back: { title: 'Kiss back', url: '/?back=kiss' } });
    const answer = last('answer');
    if (answer?.d.q === a.question.id) out.push({ id: 'answer', channel: 'question', title: `${name} has answered`, body: a.question.done ? 'Both answers are open now.' : 'Yours opens them both.', url: '/', face: 'happy' });
    const letter = news.filter((d): d is Doc<'letter'> => d.k === 'letter');
    if (letter.length) {
      const w = letter.at(-1)!.d.when;
      out.push({ id: 'letter', channel: 'together', title: letter.length > 1 ? `${letter.length} letters from ${name}` : `A letter from ${name}`, body: w.t === 'open' ? `Open when ${openWhen(w.tag)}.` : w.t === 'day' && w.day > dayOf(a.now) ? `Sealed until ${longDate(w.day)}.` : 'It lies in the album, sealed.', url: '/memories', face: 'loved', tone: 'cream' });
    }
    if (has('opened')) out.push({ id: 'opened', channel: 'together', title: `${name} broke the seal`, body: 'Your letter has been read.', url: '/memories', face: 'loved' });
    const memory = last('memory');
    if (memory) out.push({ id: 'memory', channel: 'together', title: `${name} taped something down`, body: memory.d.title || memory.d.note || 'Something new in the album.', url: '/memories', face: 'happy', tone: 'butter' });
    const glance = last('glance');
    if (glance?.d.day === dayOf(a.now)) out.push({ id: 'glance', channel: 'together', title: `${name} shows you what they see`, body: a.shown ? 'Both photos lie open now.' : 'Take one too, and then you both see.', url: '/', face: 'proud', tone: 'cream' });
    const event = last('event');
    if (event) out.push({ id: 'event', channel: 'together', title: `${name} wrote down a date`, body: `${event.d.title}, ${longDate(event.d.day)}.`, url: '/', face: 'excited' });
    const gift = news.filter((d): d is Doc<'gift'> => d.k === 'gift' && !!d.d.wrapped && d.d.opens > a.now).at(-1);
    if (gift) out.push({ id: 'gift', channel: 'together', title: `Something from ${name}`, body: `A parcel. It opens by itself on ${longDate(dayOf(gift.d.opens))}.`, url: '/', face: 'proud', tone: 'cream' });
    const wish = last('wish');
    // Both have said yes to the same card, and their phone was the one that heard of it first.
    if (wish?.id.startsWith('wish:idea:') && !wish.d.done) out.push({ id: 'wish', channel: 'together', title: `You and ${name} both want this`, body: `${wish.d.title}. It hangs on the line with your wishes.`, url: '/together', face: 'excited' });
    else if (wish) out.push({ id: 'wish', channel: 'together', title: wish.d.done ? `One wish less` : `${name} has a wish`, body: wish.d.done ? `“${wish.d.title}” is done.` : wish.d.title, url: '/together', face: 'excited' });
    if (has('reason')) out.push({ id: 'reason', channel: 'together', title: `${name} put something in the jar`, body: 'A reason why you.', url: '/together', face: 'shy', tone: 'blush' });
    const played = [...new Set(news.flatMap((d) => (d.k === 'move' ? [d.d.game] : d.k === 'game' ? [d.id] : [])))];
    for (const id of played.slice(-1)) {
      const game = a.game(id);
      const g = GAMES.find((x) => x.id === game?.g);
      if (!g) continue;
      const fresh = news.some((d) => d.k === 'game' && d.id === id) && !news.some((d) => d.k === 'move' && d.d.game === id);
      const said = told(g.id, news.filter((d): d is Doc<'move'> => d.k === 'move' && d.d.game === id).at(-1)?.d.v, name);
      // Every single guess of theirs is not worth a ring.
      if (said === null && !game!.over && !fresh) continue;
      // Two of the games are questions already.
      const called = /[?!]$/.test(g.name) ? g.name : `${g.name}.`;
      const [title, body] = game!.over ? ENDS[g.id]?.(name) ?? [`${g.name}: it is decided`, 'Come and see who won.'] : fresh ? [`${name} wants to play`, `${called} ${g.line}`] : said ?? ['Your turn', `${name} has played. ${called}`];
      out.push({ id: 'game', channel: 'together', title, body, url: `/play/${id}`, face: 'silly', tone: 'sage' });
    }
  }

  if (!out.length) return out;
  const hush = prefs.quiet && inQuiet(a.hour, prefs.quietFrom, prefs.quietTo);
  if (!prefs.previews) return [{ id: 'hidden', channel: hush ? 'quiet' : 'touch', title: BRAND.name, body: 'Something came for you.', url: '/' }];
  return hush ? out.map((c) => ({ ...c, channel: 'quiet' as const })) : out;
}

/** Not every game has a winner. */
const ENDS: Partial<Record<string, (name: string) => [string, string]>> = {
  draw: (name) => [`${name} has looked at your drawing`, 'Come and see what they made of it.'],
  know: (name) => [`${name} has answered too`, 'Come and see how well you know each other.'],
  fold: () => ['Both creatures are finished', 'Come and unfold them. Nobody knows yet what they look like.'],
};

/** What the other one has just done, in one sentence. Null if it is only one more try. */
function told(g: string, v: unknown, name: string): [string, string] | null | undefined {
  if (g === 'gelato') {
    const { tries = [] } = (v ?? {}) as Partial<Cones>;
    const [last, best] = [tries.at(-1) ?? 0, highest({ tries })];
    return last === best ? [`${name} stacked ${last} ${last === 1 ? 'scoop' : 'scoops'}`, 'Can you go higher?'] : null;
  }
  // One hand, one stone and one step after the other: that is no news. The first one is, because from then on somebody waits.
  if (g === 'cricket') return ((v ?? {}) as Partial<Hands>).p?.length === 1 ? [`${name} has chosen a number`, 'Hand cricket. Which one do you show?'] : null;
  if (g === 'boats') return v && 'boats' in (v as object) ? [`${name} has hidden five boats`, 'Now hide yours.'] : undefined;
  if (g === 'tug') return [`${name} has pulled on the rope`, 'Ten seconds. Come and pull back.'];
  if (g === 'fold') {
    const i = ((v ?? {}) as Partial<Folded>).s?.length ?? 1;
    return i < PARTS.length ? [`${name} has folded something away`, `Only the ends of the lines look out. Now draw the ${PARTS[i]}.`] : [`${name} has drawn the feet`, 'As soon as yours are there, both creatures are unfolded.'];
  }
  if (g === 'draw') return (v as { ink?: unknown } | undefined)?.ink ? [`${name} drew something for you`, 'What is it? Come and guess.'] : null;
  if (g === 'word') return ((v ?? {}) as Partial<Hidden>).tries?.length ? null : [`${name} hid a word for you`, 'You have six tries.'];
  return undefined;
}

/** What happened at your window on the square. Always one card, and never a sound. */
export const SQUARE: Record<Activity['k'], (a: Activity) => string> = {
  love: () => 'love a photo of yours',
  comment: (a) => `wrote: ${a.text ?? ''}`,
  follow: () => 'look in on you now',
  ask: () => 'would like to look in',
  accept: () => 'let you look in',
};
export function squareCard(list: Activity[], previews: boolean): Card | undefined {
  if (!list.length) return undefined;
  const [first, ...rest] = [...list].sort((a, b) => b.at - a.at);
  const card = { id: 'piazza', channel: 'piazza', url: '/piazza' } as const;
  if (!previews) return { ...card, title: BRAND.name, body: 'Something new at your window.' };
  return { ...card, title: `${first.who} ${SQUARE[first.k](first)}`, body: rest.length ? `And ${rest.length} more ${rest.length === 1 ? 'thing' : 'things'} at your window.` : undefined };
}
