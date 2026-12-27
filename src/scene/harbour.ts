/**
 * What the two of you have built, and where it stands. Coordinates are on a
 * stage 390 wide with the quay's edge at y = 190 and the water at y = 206.
 */
import type { SpriteName } from './sprites';

export interface Piece {
  sprite: SpriteName;
  x: number;
  y: number;
  /** 1 = life size for the stage. */
  s?: number;
  flip?: boolean;
  /** 0..1, how much distance softens it. */
  haze?: number;
}

export interface Arrival {
  id: string;
  name: string;
  line: string;
  /** Painted from the back (1) to the front (4). Boats, wheel and balloon move, so the scene draws those itself. */
  z: 1 | 2 | 3 | 4 | 'live';
  pieces: Piece[];
  /** Where a lantern or window glows at night, for the halo. */
  halo?: [number, number, number][];
}

/** In the order they arrive. The bay only ever grows. */
export const ARRIVALS: Arrival[] = [
  { id: 'pink', name: 'The pink house', line: 'Someone moved in by the water.', z: 3, pieces: [{ sprite: 'pink', x: 289, y: 192 }], halo: [[289, 150, 26]] },
  { id: 'lemon', name: 'The lemon tree', line: 'It smells like summer already.', z: 4, pieces: [{ sprite: 'lemon', x: 125, y: 195 }] },
  { id: 'yellow', name: 'The yellow house', line: 'Green shutters, always open.', z: 3, pieces: [{ sprite: 'yellow', x: 98, y: 192 }], halo: [[98, 156, 24]] },
  { id: 'boat', name: 'The little boat', line: 'Room for exactly two.', z: 'live', pieces: [{ sprite: 'boat_red', x: 66, y: 219 }] },
  { id: 'blue', name: 'The blue house', line: 'Washing day, every day.', z: 3, pieces: [{ sprite: 'blue', x: 333, y: 192 }], halo: [[333, 158, 22]] },
  { id: 'gelato', name: 'The gelato cart', line: 'Two spoons, one cup.', z: 4, pieces: [{ sprite: 'cart', x: 164, y: 195, s: 0.92 }] },
  { id: 'peach', name: 'The peach house', line: 'Somebody is always cooking.', z: 3, pieces: [{ sprite: 'peach', x: 56, y: 192 }], halo: [[56, 146, 26]] },
  { id: 'lights', name: 'The string lights', line: 'For the evenings you stay out late.', z: 'live', pieces: [] },
  { id: 'sage', name: 'The sage house', line: 'Small, and very sure of itself.', z: 3, pieces: [{ sprite: 'sage', x: 249, y: 192 }], halo: [[249, 162, 20]] },
  { id: 'cat', name: 'The harbour cat', line: 'It was here first, really.', z: 4, pieces: [{ sprite: 'cat', x: 208, y: 196, s: 0.9 }] },
  { id: 'bakery', name: 'The bakery', line: 'Warm bread before sunrise.', z: 3, pieces: [{ sprite: 'bakery', x: 378, y: 193 }], halo: [[374, 178, 26]] },
  { id: 'lighthouse', name: 'The lighthouse', line: 'So you can always find your way back.', z: 1, pieces: [{ sprite: 'lighthouse', x: 25, y: 116, s: 0.86, haze: 0.10 }] },
  { id: 'white', name: 'The white house', line: 'The one with music in the window.', z: 3, pieces: [{ sprite: 'white', x: 11, y: 193 }], halo: [[13, 178, 26]] },
  { id: 'church', name: 'The old bell', line: 'It rings a little late, every time.', z: 2, pieces: [{ sprite: 'church', x: 313, y: 142, s: 0.80, haze: 0.05 }], halo: [[308, 120, 14]] },
  { id: 'parasols', name: 'The two deckchairs', line: 'Save me the one in the shade.', z: 4, pieces: [{ sprite: 'parasol', x: 228, y: 195, s: 0.78 }] },
  { id: 'hill', name: 'The house on the hill', line: 'Best sunset in the whole bay.', z: 2, pieces: [{ sprite: 'hill', x: 86, y: 134, s: 0.80, haze: 0.05 }], halo: [[86, 118, 14]] },
  { id: 'ferris', name: 'The Ferris wheel', line: 'Kiss at the top. That is the rule.', z: 'live', pieces: [] },
  { id: 'rose', name: 'The rose house', line: 'The roses did that themselves.', z: 2, pieces: [{ sprite: 'rose', x: 362, y: 128, s: 0.80, haze: 0.06 }], halo: [[362, 112, 14]] },
  { id: 'boat2', name: 'The second boat', line: 'It races the first one, badly.', z: 'live', pieces: [{ sprite: 'boat_blue', x: 330, y: 215, s: 0.84 }] },
  { id: 'villa', name: 'The sky-blue villa', line: 'Every window faces the sea.', z: 2, pieces: [{ sprite: 'villa', x: 46, y: 150, s: 0.80, haze: 0.05 }], halo: [[46, 136, 14]] },
  { id: 'balloon', name: 'The hot-air balloon', line: 'Up there you can see everything you built.', z: 'live', pieces: [{ sprite: 'balloon', x: 334, y: 62, s: 0.66 }] },
];

/** Always there, from the first day. */
export const LAND: { z: 0 | 1.5 | 3.5 | 4; piece: Piece }[] = [
  { z: 1.5, piece: { sprite: 'hill_left', x: 118, y: 197, s: 1.04 } },
  { z: 1.5, piece: { sprite: 'hill_right', x: 272, y: 197, s: 1.04 } },
  { z: 1.5, piece: { sprite: 'cypress', x: 118, y: 166, s: 0.78 } },
  { z: 1.5, piece: { sprite: 'cypress', x: 130, y: 172, s: 0.60 } },
  { z: 1.5, piece: { sprite: 'cypress', x: 276, y: 160, s: 0.72 } },
  { z: 3.5, piece: { sprite: 'quay', x: 195, y: 206 } },
  { z: 4, piece: { sprite: 'lamp', x: 192, y: 195, s: 0.86 } },
];
export const FAR: Piece = { sprite: 'hill_far', x: 195, y: 200, haze: 0.42 };
export const POLES: Piece[] = [{ sprite: 'pole', x: 138, y: 214, s: 0.72 }, { sprite: 'pole', x: 148, y: 217, s: 0.80 }, { sprite: 'pole', x: 262, y: 215, s: 0.74 }];
export const LANTERN: [number, number, number] = [192, 160, 30];

/**
 * What the string lights hang from. Always things that are really there: the
 * yellow house, the lamp post, then the nearest house on the other side.
 */
export const festoon = (has: (id: string) => boolean): [number, number][] => [[118.5, 137], [192, 151.5], has('sage') ? [231, 141] : [268, 134]];

export const STAGE = { w: 390, quay: 190, water: 206, top: -34 };

/** Shared moments needed for each arrival. Quick at first, then gentle. */
export const THRESHOLDS = ARRIVALS.map((_, i) => Math.round(2 + i * 3 + (i * (i + 1)) / 2));
export const bayLevel = (moments: number) => THRESHOLDS.filter((t) => moments >= t).length;
