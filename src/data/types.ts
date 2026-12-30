/**
 * Every kind of thing the app remembers. Each one is a small document that is
 * saved on this phone first, then encrypted and synced.
 *
 * The rule that keeps two phones from fighting: a document has one writer
 * whenever possible. Reactions, answers, votes and moves are separate documents
 * whose id contains the author, so nobody ever overwrites the other person.
 */

import type { CardName } from '@/paper/palette';

import type { Look, Pic } from './look';

export type Uid = string;
/** Calendar day, local, as YYYY-MM-DD. */
export type Day = string;

export interface Photo {
  blob: string;
  w: number;
  h: number;
  /** 24px preview as a data URI, shown blurred while the real one loads. */
  tiny?: string;
}

/** A drawing, kept as the movements of the hand, so it can be drawn again before your eyes. */
export interface Drawing {
  /** Height, when the width is 1000. */
  h: number;
  /** Strokes: colour of wool, thickness, then where the hand began and every small step after that. */
  s: { c: string; b: number; p: number[] }[];
}

export type TouchKind = 'kiss' | 'hug' | 'miss' | 'poke' | 'hold' | 'tuck' | 'proud' | 'coffee';
export type LetterWhen =
  | { t: 'now' }
  | { t: 'day'; day: Day }
  | { t: 'open'; tag: string };

export interface GameSetup {
  first: Uid;
  /** Anything the game needs both sides to agree on, decided once. */
  seed: number;
  /** The table of this game that was there before. Two that came after the same one were opened in the same moment. */
  after?: string;
  /** A word or prompt only one side should see is kept here, still encrypted. */
  secret?: string;
  /** Played on one phone, passing it across the table. */
  local?: 1;
}

export interface DocMap {
  /** `face`: a photo instead of the otter, for those who want one. */
  person: { name: string; look: Look; face?: Pic; birthday?: Day; tz?: string; bio?: string };
  /** One per couple, id "home". Last write wins. */
  home: { since?: Day; bay?: number; song?: string; motto?: string };
  /** What I call them. Private to me. */
  nick: { name: string };
  /** The code I have given out last. Private to me: only so that my next phone knows it too. */
  code: { c: string };
  /** Whom I belong with. Private to me, id: pair:<uid>. A phone that was signed out when it ended knows from this what is not mine alone. */
  pair: { couple: string };

  msg: {
    t: 'text' | 'photo' | 'voice' | 'sticker' | 'doodle' | 'note';
    text?: string;
    photo?: Photo;
    voice?: { blob: string; ms: number; peaks: number[] };
    sticker?: string;
    ink?: Drawing;
    re?: string;
  };
  react: { on: string; e: string };
  /** One page each. `upTo`: read until here, by the time of the message. `got`: has arrived on their phone until here. */
  seen: { upTo: number; got?: number };

  /** What I stuck on their home screen (the widget "A note for you"). id: pinned:<uid>, so the newest covers the old one. */
  pinned: { ink?: Drawing; text?: string; tone: CardName };

  mood: { m: string; note?: string; need?: string };
  touch: { k: TouchKind; n: number };

  memory: { title?: string; note?: string; day: Day; photos: Photo[]; place?: { name: string; lat?: number; lng?: number }; tape: number; fav?: 1 };
  letter: { to: 'you' | 'us'; title: string; body: string; when: LetterWhen; paper: number; seal: number };
  /** Exists once a letter has been opened. id: opened:<letter> */
  opened: { letter: string };

  answer: { q: string; a: string };
  event: { title: string; day: Day; time?: string; note?: string; yearly?: 1; icon: string; tone: string };
  /** Something waits for the other person and opens by itself. id: gift:<document>. See gifts.ts. */
  gift: { of: string; opens: number; /** They see a parcel. Otherwise the app says nothing. */ wrapped?: 1; /** It is a letter: its envelope may be seen. */ letter?: 1 };
  wish: { title: string; note?: string; done?: Day; memory?: string; icon: string };
  reason: { text: string };
  /** What was in front of me today, straight from the camera. One a day for each of us, id: glance:<day>:<uid>. */
  glance: { day: Day; photo: Photo };
  /** What I have said to the cards with things to do (content/ideas.ts). One sheet for each of us, id: deck:<uid>. The other one hears of a yes only if there are two. */
  deck: { yes: number[]; no: number[] };

  /** `stake`: what you play for. The one who loses owes it until it is `paid`. */
  game: { g: string; setup: GameSetup; over?: { won?: Uid; tie?: 1; score?: number }; stake?: string; paid?: 1 };
  move: { game: string; n: number; v: unknown };
}

export type Kind = keyof DocMap;

export interface Doc<K extends Kind = Kind> {
  id: string;
  k: K;
  by: Uid;
  /** Created, milliseconds. */
  at: number;
  /** Last changed, milliseconds, always moving forward. Newest wins. */
  up: number;
  /** 1 = only ever synced to my own account, never to my partner. */
  me?: 1;
  /** 1 = deleted. Kept as a marker so the deletion also syncs. */
  gone?: 1;
  d: DocMap[K];
}
export type AnyDoc = { [K in Kind]: Doc<K> }[Kind];
