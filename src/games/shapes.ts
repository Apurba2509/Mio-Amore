/** Shapes that are drawn on the board, and painted on the widget that shows it. */

/** Forty short ends of wool, tied in the middle. On a field of 44, from -22 to 22. */
export const FLUFF = Array.from({ length: 40 }, (_, i) => {
  const a = i * 2.39996;
  const r = 17.4 + ((i * 7) % 5) * 0.75;
  return `M${(Math.cos(a) * 10).toFixed(1)} ${(Math.sin(a) * 10).toFixed(1)}L${(Math.cos(a + 0.12) * r).toFixed(1)} ${(Math.sin(a + 0.12) * r).toFixed(1)}`;
}).join('');
/** A heart as wide as 14, with its middle at 0, 0. */
export const HEART = 'M0 -5.4C-2 -9 -8 -7.6 -7 -2.4C-6.2 1.4 -2.4 4 0 6.4C2.4 4 6.2 1.4 7 -2.4C8 -7.6 2 -9 0 -5.4Z';
/** What a glove shows at hand cricket. Thumb, first finger, and so on, 1: stretched out. On a field of 100 by 132. */
export const HANDS: Record<number, readonly [number, number, number, number, number]> = {
  0: [0, 0, 0, 0, 0], 1: [0, 1, 0, 0, 0], 2: [0, 1, 1, 0, 0], 3: [0, 1, 1, 1, 0], 4: [0, 1, 1, 1, 1], 5: [1, 1, 1, 1, 1], 6: [1, 0, 0, 0, 0],
};
/** From the knuckle to the tip, stretched out and bent. */
export const FINGERS = [
  ['M31 66L25 24', 'M31 66L31 57'],
  ['M45 64L43 13', 'M45 64L45 54'],
  ['M59 65L61 17', 'M59 65L59 55'],
  ['M72 69L79 30', 'M72 69L73 60'],
] as const;
export const THUMB = ['M31 92L6 62', 'M33 92L52 84'] as const;
export const PALM = 'M24 70C24 60 32 58 40 58H64C74 58 80 62 80 72C80 88 78 100 70 110H36C27 100 24 86 24 70Z';
