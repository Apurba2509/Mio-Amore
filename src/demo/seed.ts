/**
 * The pretend partner, for looking around before anyone has joined. Lives in
 * its own database, so none of it ever touches a real account.
 */
import { AMORE } from '@/config/brand';
import { IDEAS } from '@/content/ideas';
import { questionFor } from '@/content/questions';
import type { Store } from '@/data/store';
import type { DocMap, Drawing } from '@/data/types';
import { addDays, dateOf, dayOf } from '@/lib/dates';

export const DEMO = { me: 'demo-me', them: 'demo-them', couple: 'preview' };

/** Two people in Florence, on either side of the river. */
export const DEMO_SPOTS = { me: { lat: 43.7679, lng: 11.2531 }, them: { lat: 43.7873, lng: 11.265 } };

/** She hums. */
export const DEMO_SOUNDS: Record<string, number> = { 'demo-voice': require('#/assets/sfx/note_home.wav') };

/** Pictures for the sample album, taken inside the bay itself. */
export const DEMO_PHOTOS: Record<string, number> = { 'demo-photo-1': require('#/assets/demo/wheel.jpg'), 'demo-photo-2': require('#/assets/demo/swim.jpg'), 'demo-photo-3': require('#/assets/demo/cart.jpg'), 'demo-photo-4': require('#/assets/demo/balloon.jpg') };

export async function openDemo(store: Store) {
  await store.open('preview', DEMO.me);
  // She has been through the cards already, and said yes to most of them.
  if (!store.get(`deck:${DEMO.them}`)) store.put('deck', { yes: IDEAS.map((_, i) => i).filter((i) => i % 5 !== 2 && i % 7 !== 4), no: [] }, { id: `deck:${DEMO.them}`, by: DEMO.them });
  // Every day something is in front of her.
  if (!store.get(`glance:${dayOf()}:${DEMO.them}`)) store.put('glance', { day: dayOf(), photo: { blob: 'demo-photo-4', w: 760, h: 1164 } }, { id: `glance:${dayOf()}:${DEMO.them}`, by: DEMO.them, at: Date.now() - 26 * 60_000 });
  if (store.get('demo-mine-1')) return DEMO;
  const today = dayOf();
  const now = Date.now();
  const min = 60_000;
  const h = 60 * min;
  const them = { by: DEMO.them };
  store.put('person', { name: 'You', look: { coat: 'cocoa', wear: 'scarf', dye: 'marina' } }, { id: `person:${DEMO.me}` });
  store.put('person', { name: AMORE, look: { coat: 'honey', wear: 'bow', dye: 'cherry' }, birthday: addDays(today, 41 - 365 * 22) }, { id: `person:${DEMO.them}`, ...them });
  store.put('home', { since: addDays(today, -496) }, { id: 'home' });
  store.put('mood', { m: 'cozy', note: 'rain on the window, chai in hand', need: 'talk' }, { at: now - 12 * min, ...them });
  store.put('answer', { q: questionFor(today, DEMO.couple).id, a: 'Ask me again tonight. I want to see your face when I say it.' }, { id: `answer:${questionFor(today, DEMO.couple).id}:${DEMO.them}`, at: now - 3 * h, ...them });
  store.put('pinned', { text: 'there is soup in the blue pot', tone: 'butter' }, { id: `pinned:${DEMO.them}`, at: now - 2 * h, ...them });
  // A game in the middle, for something, and something that is still owed.
  store.put('game', { g: 'four', setup: { first: DEMO.me, seed: 1 }, stake: 'choosing the film' }, { id: 'demo-four', at: now - 5 * h });
  [3, 3, 2, 4, 4, 2, 5, 1].forEach((v, n) => store.put('move', { game: 'demo-four', n, v }, { id: `move:demo-four:${n}`, by: n % 2 ? DEMO.them : DEMO.me, at: now - (5 * h - n * 9 * min) }));
  store.put('game', { g: 'quilt', setup: { first: DEMO.them, seed: 2 }, stake: 'a back rub', over: { won: DEMO.me } }, { id: 'demo-quilt', at: now - 30 * h, ...them });
  store.put('event', { title: 'Gelato and a long walk', day: addDays(today, 3), time: '17:30', icon: 'cup', tone: 'marina' }, { id: 'demo-gelato' });
  store.put('gift', { of: 'demo-parcel', opens: dateOf(addDays(today, 6)).getTime(), wrapped: 1 }, { id: 'gift:demo-parcel', ...them });
  store.put('memory', { title: 'stuck at the top', note: 'the wheel stopped for twenty minutes. nobody complained.', day: addDays(today, -38), photos: [{ blob: 'demo-photo-1', w: 900, h: 900 }], tape: 0, place: { name: 'the fair' } }, { id: 'demo-photo-1', at: now - 38 * 24 * h });
  store.put('memory', { title: 'first swim', note: 'you said the water was warm. you lied.', day: addDays(today, -212), photos: [{ blob: 'demo-photo-2', w: 900, h: 900 }], tape: 1 }, { id: 'demo-photo-2', at: now - 212 * 24 * h, ...them });
  store.put('memory', { title: 'the day without a plan', note: 'two scoops, one cone, no discussion.', day: addDays(today, -96), photos: [{ blob: 'demo-photo-3', w: 900, h: 657 }, { blob: 'demo-photo-4', w: 760, h: 1164 }], tape: 2 }, { id: 'demo-memory-4', at: now - 96 * 24 * h, ...them });
  store.put('memory', { title: 'Things you say half awake', note: '“no, the blue one.” and then you laughed.', day: addDays(today, -61), photos: [], tape: 2 }, { id: 'demo-memory-3', at: now - 61 * 24 * h });
  store.put('wish', { title: 'A night train to the sea', note: 'with the window open', icon: '' }, { id: 'demo-wish-1', at: now - 9 * 24 * h, ...them });
  store.put('wish', { title: 'Learn one dance properly', icon: '' }, { id: 'demo-wish-2', at: now - 30 * 24 * h });
  store.put('wish', { title: 'Watch the sun come up', done: addDays(today, -70), icon: '' }, { id: 'demo-wish-3', at: now - 120 * 24 * h });
  ['because you hum when you cook and do not know it', 'because you waved at a train once and a stranger waved back and you talked about it for a week', 'because you say sorry to chairs', 'because everything is less loud next to you'].forEach((text, i) => store.put('reason', { text }, { id: `demo-why-${i}`, at: now - (i + 2) * 5 * 24 * h, ...them }));
  ['because you keep the last bite for me', 'because of your cold feet, somehow'].forEach((text, i) => store.put('reason', { text }, { id: `demo-mine-${i}`, at: now - (i + 3) * 6 * 24 * h }));
  store.put('letter', { to: 'you', title: '', body: 'if you are reading this, we argued, and you are sitting there with that face.\n\ni am probably making tea in the next room and being stubborn about it. come and get me. i am already sorry, i just do not know how to start.\n\nyou are my favourite person, even on the loud days.', when: { t: 'open', tag: 'fight' }, paper: 1, seal: 0 }, { id: 'demo-letter-1', at: now - 20 * 24 * h, ...them });
  store.put('letter', { to: 'you', title: '', body: 'one hundred days. i counted twice because i did not believe it.\n\nthank you for every single one.', when: { t: 'now' }, paper: 2, seal: 1 }, { id: 'demo-letter-2', at: now - 90 * 24 * h, ...them });
  store.put('opened', { letter: 'demo-letter-2' }, { id: 'opened:demo-letter-2', at: now - 90 * 24 * h });
  // As if they had come over the server at the time: sent long ago, not just now.
  const say = (n: number, ago: number, d: DocMap['msg'], mine?: 1) => store.applyRemote([{ id: `demo-msg-${n}`, k: 'msg', by: mine ? DEMO.me : DEMO.them, at: now - ago, up: now - ago, d }]);
  say(1, 26 * h, { t: 'text', text: 'did you see the moon??' });
  say(2, 26 * h - 1 * min, { t: 'text', text: 'looking at it right now' }, 1);
  say(3, 26 * h - 2 * min, { t: 'text', text: '🌙🥹' });
  say(4, 25 * h, { t: 'photo', photo: { blob: 'demo-photo-1', w: 900, h: 900 }, text: 'stuck at the top' });
  say(5, 25 * h - 2 * min, { t: 'text', text: 'best twenty minutes of my life. i would like the wheel to break again please', re: 'demo-msg-4' }, 1);
  store.put('react', { on: 'demo-msg-5', e: 'heart' }, { id: `react:demo-msg-5:${DEMO.them}`, at: now - 25 * h, ...them });
  say(6, 3 * h, { t: 'sticker', sticker: 'sleepy' });
  say(7, 3 * h - 2 * min, { t: 'text', text: 'good morning, small bear' }, 1);
  say(8, 3 * h - 3 * min, { t: 'voice', voice: { blob: 'demo-voice', ms: 1400, peaks: [10, 34, 62, 80, 58, 40, 30, 52, 76, 90, 72, 50, 38, 28, 46, 70, 84, 66, 44, 30, 22, 36, 54, 64, 48, 34, 24, 18, 14, 12] } });
  say(9, 2 * h, { t: 'doodle', ink: INK }, 1);
  store.put('react', { on: 'demo-msg-9', e: 'aww' }, { id: `react:demo-msg-9:${DEMO.them}`, at: now - 2 * h, ...them });
  say(10, 40 * min, { t: 'note', text: 'the gelato cart, at six. tell nobody.' });
  say(11, 14 * min, { t: 'text', text: 'i will be the one with the scarf' }, 1);
  say(12, 12 * min, { t: 'text', text: 'rain on the window, chai in hand. come over?' });
  store.put('seen', { upTo: now - 12 * min }, { id: `seen:${DEMO.them}`, ...them });
  store.put('seen', { upTo: now - 14 * min }, { id: `seen:${DEMO.me}` });
  // Enough shared moments for a lively bay, with the next arrival close.
  for (let i = 0; i < 46; i++) store.put('reason', { text: `reason ${i + 1}` }, { id: `demo-reason-${i}`, at: now - i * 9 * h, ...(i % 2 ? them : {}) });
  return DEMO;
}

/** A heart over the sea, drawn once by hand. */
const INK: Drawing = {h:1060,s:[{c:'cherry',b:44,p:[500,741,5,-10,-14,-22,-20,-26,-20,-27,-38,-35,-57,-44,-51,-48,-39,-42,-41,-42,-30,-48,1,-56,23,-51,26,-37,40,-22,59,-11,53,-1,34,17,32,33,30,36,8,24,-7,7,4,-4,12,-12,7,-23,17,-34,44,-33,50,-17,42,6,48,20,51,27,28,37,2,49,-7,57,-18,52,-46,42,-57,39,-45,43,-41,45,-44,38,-28,26,-5,20,-3,17,-10,9,0,-10,-1,-26]},{c:'marina',b:24,p:[150,830,18,5,17,6,17,5,18,4,18,5,17,3,17,3,18,2,18,1,17,0,17,-1,18,-1,18,-3,17,-3,17,-4,18,-4,18,-5,17,-5,17,-5,18,-6,18,-5,17,-5,17,-5,18,-5,18,-3,17,-4,17,-2,18,-1,18,-1,17,0,17,1,18,2,18,3,17,4,17,4,18,4,18,5,17,6,17,5,18,6]},{c:'marina',b:24,p:[150,939,18,0,17,0,17,-2,18,-2,18,-3,17,-3,17,-4,18,-5,18,-5,17,-6,17,-5,18,-6,18,-5,17,-5,17,-4,18,-4,18,-4,17,-2,17,-2,18,-1,18,0,17,1,17,2,18,2,18,3,17,4,17,5,18,5,18,5,17,5,17,6,18,5,18,5,17,5,17,4,18,4,18,3,17,2,17,2,18,0]}]};
