/**
 * The light. One continuous day, anchored to the real sunrise and sunset where
 * you are, so two people in two cities can have two different skies.
 *
 * The miniatures were photographed with four lamps recorded separately (see
 * workshop/). These numbers say how bright each lamp is, and what colour, at
 * every moment.
 */
import { contrast } from '@/lib/contrast';
import type { SunTimes } from '@/lib/sun';

export type RGB = [number, number, number];

export interface Light {
  /** Sky from the top down. */
  sky0: RGB;
  sky1: RGB;
  sky2: RGB;
  /** Lamps, in linear light. */
  amb: RGB;
  left: RGB;
  right: RGB;
  back: RGB;
  /** Deep water, and shallow water near the shore. */
  deep: RGB;
  shore: RGB;
  /** Colour and strength of the sun's path on the water. */
  glint: RGB;
  /** Distance haze. */
  haze: RGB;
  /** Where the sun or moon is, 0..1 across and down the sky. */
  sunX: number;
  sunY: number;
  sun: RGB;
  /** 1 = daylight disc, 0 = gone. */
  disc: number;
  moon: number;
  stars: number;
  /** Windows and lanterns. */
  glow: number;
  /** Clouds: how lit from below by a low sun. */
  warm: number;
  /** Words written on the sky. */
  ink: RGB;
}

const hex = (h: string): RGB => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255) as RGB;
const lin = (h: string, k = 1): RGB => hex(h).map((v) => v ** 2.2 * k) as RGB;

interface Key extends Omit<Light, 'ink'> {
  /** Hours from sunrise (r), noon (n) or sunset (s). */
  at: ['r' | 'n' | 's', number];
}

/* Colours are chosen by eye against photographs of the Ligurian coast. */
const KEYS: Key[] = [
  { // deep night: Prussian blue sky, amber windows
    at: ['r', -2.2], sky0: hex('#0B1C2B'), sky1: hex('#12303F'), sky2: hex('#22505A'), amb: [0.055, 0.098, 0.142], left: [0.13, 0.20, 0.28], right: [0.46, 0.245, 0.10], back: [0.36, 0.25, 0.17], deep: hex('#08202C'), shore: hex('#143A44'), glint: hex('#FFD89A'), haze: hex('#1A414D'), sunX: 0.85, sunY: 0.36, sun: hex('#FFF0C8'), disc: 0, moon: 1, stars: 1, glow: 1, warm: 0 },
  { // the last blue hour before the sun
    at: ['r', -0.75], sky0: hex('#2A4A66'), sky1: hex('#5F7F96'), sky2: hex('#E8B79C'), amb: [0.20, 0.25, 0.33], left: [0.42, 0.33, 0.32], right: [0.42, 0.25, 0.13], back: [0.50, 0.33, 0.26], deep: hex('#24485C'), shore: hex('#6D8C98'), glint: hex('#FFD9B0'), haze: hex('#B49C98'), sunX: 0.20, sunY: 1.08, sun: hex('#FFC98E'), disc: 0, moon: 0.4, stars: 0.35, glow: 0.8, warm: 0.5 },
  { // sunrise from the left
    at: ['r', 0.35], sky0: hex('#7FA9BF'), sky1: hex('#F0C9AE'), sky2: hex('#FBE3BC'), amb: [0.40, 0.42, 0.48], left: [1.75, 1.10, 0.62], right: [0.14, 0.14, 0.18], back: [0.62, 0.40, 0.22], deep: hex('#4E8292'), shore: hex('#C9BFA8'), glint: hex('#FFE9BE'), haze: hex('#F1CFB2'), sunX: 0.16, sunY: 0.82, sun: hex('#FFE9B4'), disc: 1, moon: 0, stars: 0, glow: 0.25, warm: 0.8 },
  { // clear morning
    at: ['r', 2.4], sky0: hex('#6FB1CF'), sky1: hex('#B4DCE4'), sky2: hex('#F3EBD6'), amb: [0.62, 0.68, 0.75], left: [1.38, 1.22, 0.98], right: [0.24, 0.26, 0.28], back: [0.24, 0.23, 0.20], deep: hex('#3C8FA0'), shore: hex('#9CD0C8'), glint: hex('#FFFDF2'), haze: hex('#D9E8E4'), sunX: 0.13, sunY: 0.46, sun: hex('#FFF7DC'), disc: 1, moon: 0, stars: 0, glow: 0, warm: 0 },
  { // late morning, climbing past the words
    at: ['r', 4.3], sky0: hex('#66ADCE'), sky1: hex('#ADD9E5'), sky2: hex('#F1EEDC'), amb: [0.68, 0.74, 0.80], left: [1.16, 1.06, 0.88], right: [0.42, 0.42, 0.40], back: [0.20, 0.20, 0.18], deep: hex('#358DA0'), shore: hex('#97D1C9'), glint: hex('#FFFEF8'), haze: hex('#DAEAE8'), sunX: 0.13, sunY: 0.24, sun: hex('#FFF9E4'), disc: 1, moon: 0, stars: 0, glow: 0, warm: 0 },
  { // noon
    at: ['n', 0], sky0: hex('#5FA8CC'), sky1: hex('#A6D7E6'), sky2: hex('#EFF1E2'), amb: [0.74, 0.79, 0.84], left: [0.88, 0.84, 0.74], right: [0.66, 0.63, 0.56], back: [0.16, 0.16, 0.16], deep: hex('#2F8BA0'), shore: hex('#93D2CB'), glint: hex('#FFFFFF'), haze: hex('#DCECEC'), sunX: 0.56, sunY: 0.10, sun: hex('#FFFCEC'), disc: 1, moon: 0, stars: 0, glow: 0, warm: 0 },
  { // afternoon, sun crossing to the right
    at: ['s', -2.6], sky0: hex('#6CABC4'), sky1: hex('#BFDCD8'), sky2: hex('#F8E9C8'), amb: [0.60, 0.62, 0.64], left: [0.24, 0.25, 0.27], right: [1.42, 1.16, 0.80], back: [0.34, 0.29, 0.22], deep: hex('#3B8794'), shore: hex('#B3D0BE'), glint: hex('#FFF6DA'), haze: hex('#E8E4D0'), sunX: 0.87, sunY: 0.42, sun: hex('#FFF2CC'), disc: 1, moon: 0, stars: 0, glow: 0, warm: 0.2 },
  { // golden hour
    at: ['s', -0.75], sky0: hex('#7C9CA8'), sky1: hex('#F2BE8C'), sky2: hex('#FFD98F'), amb: [0.44, 0.38, 0.38], left: [0.13, 0.13, 0.17], right: [1.95, 1.08, 0.50], back: [1.10, 0.64, 0.30], deep: hex('#4A7780'), shore: hex('#E0B688'), glint: hex('#FFE7A8'), haze: hex('#F6C893'), sunX: 0.84, sunY: 0.68, sun: hex('#FFF1C0'), disc: 1, moon: 0, stars: 0, glow: 0.25, warm: 0.9 },
  { // the sun touches the water
    at: ['s', 0.05], sky0: hex('#56707F'), sky1: hex('#E08E6A'), sky2: hex('#FFBE74'), amb: [0.33, 0.27, 0.29], left: [0.13, 0.13, 0.17], right: [1.45, 0.66, 0.30], back: [1.45, 0.72, 0.32], deep: hex('#3A5A66'), shore: hex('#CE8E6E'), glint: hex('#FFCB82'), haze: hex('#E79C72'), sunX: 0.70, sunY: 0.92, sun: hex('#FFDE9C'), disc: 1, moon: 0, stars: 0, glow: 0.6, warm: 1 },
  { // dusk: lamps on, one red line left
    at: ['s', 0.9], sky0: hex('#1C3547'), sky1: hex('#4C6470'), sky2: hex('#C98468'), amb: [0.15, 0.17, 0.22], left: [0.18, 0.22, 0.28], right: [0.66, 0.35, 0.16], back: [0.56, 0.31, 0.18], deep: hex('#18323F'), shore: hex('#6E6A66'), glint: hex('#FFC88A'), haze: hex('#8C6E66'), sunX: 0.64, sunY: 1.12, sun: hex('#FFB070'), disc: 0, moon: 0.7, stars: 0.4, glow: 1, warm: 0.4 },
];

const hourOf = (k: Key, sun: SunTimes) => (k.at[0] === 'r' ? sun.rise : k.at[0] === 's' ? sun.set : (sun.rise + sun.set) / 2) + k.at[1];

/** The colour of the sky, 0 at the top to 1 at the horizon. The same curve as the SKY shader. */
export function skyAt(l: Pick<Light, 'sky0' | 'sky1' | 'sky2'>, y: number): RGB {
  const [a, b, u] = y < 0.58 ? [l.sky0, l.sky1, y / 0.58] : [l.sky1, l.sky2, (y - 0.58) / 0.42];
  return a.map((v, i) => v + (b[i] - v) * u * u * (3 - 2 * u)) as RGB;
}

const CREAM = hex('#FFFBF2'), LAMPLIGHT = hex('#FFF1DA'), PETROL = hex('#17404F'), UMBER = hex('#2C1414');
/** Words on the sky are printed in cream or in deep ink, whichever reads better right now. */
function inkOn(l: Light): RGB {
  const behind = [0.1, 0.3, 0.5].map((y) => skyAt(l, y));
  const least = (c: RGB) => Math.min(...behind.map((s) => contrast(c, s)));
  const [light, dark] = [l.stars > 0.6 ? LAMPLIGHT : CREAM, l.warm > 0.3 ? UMBER : PETROL];
  return least(light) >= least(dark) ? light : dark;
}

/** The light at an hour of the day (0..24). */
export function lightAt(hour: number, sun: SunTimes): Light {
  const keys = KEYS.map((k) => ({ h: hourOf(k, sun), k })).sort((a, b) => a.h - b.h);
  let h = hour;
  if (h < keys[0].h) h += 24; // the small hours belong to the night before
  const night = { h: keys[0].h + 24, k: keys[0].k };
  // Full night arrives a while after dusk and then simply stays.
  const late = { h: Math.min(sun.set + 1.9, night.h - 0.1), k: keys[0].k };
  const all = [...keys, late, night];
  let i = 0;
  while (i < all.length - 2 && all[i + 1].h <= h) i++;
  const a = all[i];
  const b = all[i + 1];
  const u = Math.max(0, Math.min(1, (h - a.h) / Math.max(0.001, b.h - a.h)));
  const t = u * u * (3 - 2 * u);
  const out = {} as Record<string, unknown>;
  for (const key of Object.keys(a.k) as (keyof Key)[]) {
    if (key === 'at') continue;
    const x = a.k[key] as number | RGB;
    const y = b.k[key] as number | RGB;
    out[key] = typeof x === 'number' ? x + ((y as number) - x) * t : x.map((v, n) => v + ((y as RGB)[n] - v) * t);
  }
  // The sun and moon never slide across the sky to swap places.
  if (a.k.moon >= 0.4 && b.k.moon >= 0.4) out.sunX = 0.85;
  const light = out as unknown as Light;
  light.ink = inkOn(light);
  return light;
}

export const css = (c: RGB) => `rgb(${c.map((v) => Math.round(Math.max(0, Math.min(1, v)) * 255)).join(',')})`;

/** Wool dyes. */
export const COATS = {
  cocoa: { name: 'Cocoa', coat: lin('#8A5638'), cream: lin('#FBE3CC') },
  honey: { name: 'Honey', coat: lin('#D79A55'), cream: lin('#FFF3E0') },
  milk: { name: 'Milk', coat: lin('#EFDDCB'), cream: lin('#FFFDF8') },
  chestnut: { name: 'Chestnut', coat: lin('#B0643C'), cream: lin('#FFE9D2') },
  espresso: { name: 'Espresso', coat: lin('#523528'), cream: lin('#F1D6BD') },
  slate: { name: 'Slate', coat: lin('#7E868C'), cream: lin('#F4F4F0') },
  rose: { name: 'Rose', coat: lin('#D98C8A'), cream: lin('#FFF0EA') },
  sky: { name: 'Sea mist', coat: lin('#8FB0BC'), cream: lin('#F3F8F6') },
} as const;
export const PINK = lin('#E27A76');
export const DARK = lin('#1D1013');
/** For bows, scarves and hats. */
export const DYES = {
  cherry: { name: 'Cherry', main: lin('#C62A44'), second: lin('#FFF4E6') },
  blush: { name: 'Blush', main: lin('#EFA3A0'), second: lin('#FFF7F0') },
  butter: { name: 'Butter', main: lin('#F1C35A'), second: lin('#FFF7E2') },
  basil: { name: 'Basil', main: lin('#6E9468'), second: lin('#F7F3E2') },
  marina: { name: 'Marina', main: lin('#3F78A0'), second: lin('#F8F4EA') },
  ink: { name: 'Ink', main: lin('#33292B'), second: lin('#F4EADB') },
} as const;
