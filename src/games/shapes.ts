/** Shapes that are drawn on the board, and painted on the widget that shows it. */

/** Forty short ends of wool, tied in the middle. On a field of 44, from -22 to 22. */
export const FLUFF = Array.from({ length: 40 }, (_, i) => {
  const a = i * 2.39996;
  const r = 17.4 + ((i * 7) % 5) * 0.75;
  return `M${(Math.cos(a) * 10).toFixed(1)} ${(Math.sin(a) * 10).toFixed(1)}L${(Math.cos(a + 0.12) * r).toFixed(1)} ${(Math.sin(a + 0.12) * r).toFixed(1)}`;
}).join('');
/** A heart as wide as 14, with its middle at 0, 0. */
export const HEART = 'M0 -5.4C-2 -9 -8 -7.6 -7 -2.4C-6.2 1.4 -2.4 4 0 6.4C2.4 4 6.2 1.4 7 -2.4C8 -7.6 2 -9 0 -5.4Z';
