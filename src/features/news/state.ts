/** Who is told that something is new, and which of the two phones is behind. */
import { VERSION } from '@/config/version';
import { type GameId, gameOf } from '@/content/games';
import { NEW_FOR, NEWS } from '@/content/news';
import { kv, live, session, themNow } from '@/data';
import { dayOf, daysBetween } from '@/lib/dates';
import { older } from '@/lib/version';
import { slip } from '@/paper/Over';

/** The version that ran here last. It belongs to the phone, whoever uses it. */
const RAN = 'ran';
/** `knows` is remembered for one person (data/session.ts). */
const UPDATED = 'knows:updated';
const TOLD = 'knows:news';

/** At every start, as soon as it is known whether somebody lives here. Whoever did before this version came, is told about it. */
export function noteRun(isIn: boolean) {
  const before = kv.get(RAN);
  if (before === VERSION) return;
  kv.set(RAN, VERSION);
  if (isIn && older(before ?? undefined, NEWS.v)) kv.set(UPDATED, NEWS.v);
}

/** While building: `/lab/guest?news=1` shows the pretend couple what somebody sees after an update. */
let pretending = false;
export const pretendNews = () => {
  pretending = true;
};
/** Were you two here before this version, and is it still young enough to be called new? */
export const wasHere = () => {
  const at = session.state.couple?.at;
  if (pretending) return true;
  return !!at && !session.state.demo && daysBetween(NEWS.day, dayOf()) <= NEW_FOR && (kv.get(UPDATED) === NEWS.v || dayOf(at) < NEWS.day);
};
export const isDue = () => kv.get(TOLD) !== NEWS.v && wasHere();
export const setTold = () => kv.set(TOLD, NEWS.v);
/** Its box on the shelf wears a flag until somebody has looked into it. */
export const isNewGame = (g: string) => NEWS.games.includes(g as GameId) && !kv.get(`knows:${g}`) && wasHere();

/** Tried: these two leave nothing behind that one could go by. */
export const triedRockets = () => kv.get('knows:rockets') || kv.set('knows:rockets', '1');
export const triedYear = () => kv.get('knows:year') || kv.set('knows:year', '1');

/** Does the other phone have an app from before `v`? No, as long as I have not heard from it. */
export const theyLack = (v: string) => !session.state.demo && !!live.theirs && older(live.theirs.v, v);

/** A game that is not in their app yet. It waits for them, but they cannot know that. */
export function sayIfTheyLack(g: GameId) {
  if (!NEWS.games.includes(g) || !theyLack(NEWS.v)) return;
  slip({ keep: 'letter', title: `${themNow().name} has the old version`, body: `${gameOf(g)?.name} is not in it yet. Send them the new file, and the game waits there for them.`, ms: 9000 });
}
