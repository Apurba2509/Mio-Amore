/** A full year for the pretend couple, so that whoever only looks around sees the show as it will be for them one day. */
import type { Year } from '@/lib/year';

import { DEMO } from './seed';

const chance = (n: number) => {
  const s = Math.sin(n * 127.1 + 11.7) * 43758.5453;
  return s - Math.floor(s);
};

export function pretendYear(y: Year): Year {
  return {
    ...y,
    messages: [2143, 2310],
    busiest: { day: `${y.year}-08-16`, n: 214 },
    late: 187,
    hour: 23,
    // Quiet weeks, loud weeks, and the summer.
    map: y.map.map((v, i) => {
      if (v < 0) return v;
      const wave = 0.42 + 0.3 * Math.sin(i / 19) + (i > 195 && i < 245 ? 0.34 : 0);
      const r = chance(i) * 0.75 + wave * 0.5;
      return r > 0.86 ? 3 : r > 0.52 ? 2 : r > 0.2 ? 1 : 0;
    }),
    first: { by: DEMO.them, text: 'happy new year. you still owe me a dance', day: `${y.year}-01-01` },
    reply: { by: DEMO.me, text: 'look out of the window', day: `${y.year}-01-01` },
    word: { word: 'gelato', n: [86, 91] },
    others: ['soup', 'moon'],
    touches: { kiss: [402, 391], hug: [88, 102], miss: [31, 44], proud: [12, 9], tuck: [60, 57] },
    kisses: [402, 391],
    prints: Math.max(y.prints, 96),
    letters: [6, 7],
    answers: 143,
    games: { n: 64, won: [29, 31], most: { g: 'carrom', n: 21 } },
    moods: ['loved', 'silly'],
    wishes: 4,
  };
}
