/**
 * Every page of the show has one clock, in seconds, and everything on it follows from that clock: nothing is
 * started, nothing has to be stopped. So a finger that rests on the screen holds the whole page like a film, and
 * going back shows it again from the beginning. All of these run on the thread that draws.
 *
 * One rule: a style never reads the clock of the page itself. The library takes every style with a `transform` for
 * changed as often as it is worked out, and React Native then goes through the whole page. With the clock in them,
 * words that had long arrived were drawn anew sixty times a second. So each thing has its own small part of the
 * clock (`useSeg`, `useLands`, `useWhile`), which stands still before and after its moment, and then it sleeps.
 */
import { type SharedValue, useDerivedValue } from 'react-native-reanimated';

export type Clock = SharedValue<number>;

/** How far something has come that begins `at` and takes `dur`: 0 to 1. */
export const seg = (t: number, at: number, dur: number) => {
  'worklet';
  return t <= at ? 0 : t >= at + dur ? 1 : (t - at) / dur;
};
export const out = (p: number) => {
  'worklet';
  return 1 - (1 - p) ** 3;
};
/** Very fast, and then a long, soft arrival. */
export const outExpo = (p: number) => {
  'worklet';
  return p >= 1 ? 1 : 1 - 2 ** (-10 * p);
};
export const inOut = (p: number) => {
  'worklet';
  return p < 0.5 ? 4 * p * p * p : 1 - (-2 * p + 2) ** 3 / 2;
};
/** Falls, goes a little too far and settles. 0 before `at`, 1 in the end. */
export const lands = (t: number, at: number, hz = 9, damp = 6.5) => {
  'worklet';
  const x = t - at;
  // After a while it lies exactly where it belongs, and not a hair beside it for ever.
  return x <= 0 ? 0 : x * damp > 8 ? 1 : 1 - Math.exp(-damp * x) * Math.cos(hz * x);
};
export const mix = (a: number, b: number, p: number) => {
  'worklet';
  return a + (b - a) * p;
};
/** The same number gives the same chance, on both threads and on every phone. */
export const chance = (n: number) => {
  'worklet';
  const s = Math.sin(n * 127.1 + 11.7) * 43758.5453;
  return s - Math.floor(s);
};

/** 0 before `at`, 1 when it is over, and awake only in between. */
export const useSeg = (t: Clock, at: number, dur: number) => useDerivedValue(() => seg(t.get(), at, dur));
/** Falls into its place, and sleeps as soon as it lies there. */
export const useLands = (t: Clock, at: number, hz?: number, damp?: number) => useDerivedValue(() => lands(t.get(), at, hz, damp));
/** The seconds since `at`, and no more of them than somebody needs. */
export const useWhile = (t: Clock, at: number, long: number) => useDerivedValue(() => Math.max(0, Math.min(long, t.get() - at)));
