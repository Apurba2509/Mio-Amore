import { useIsFocused } from 'expo-router';
import { useEffect, useState, useSyncExternalStore } from 'react';
import { AppState } from 'react-native';
import { type SharedValue, useFrameCallback, useReducedMotion, useSharedValue } from 'react-native-reanimated';

import { usePrefs } from '@/data/prefs';

let covers = 0;
const watchers = new Set<() => void>();
const watch = (f: () => void) => {
  watchers.add(f);
  return () => watchers.delete(f);
};
/** While `on`, something lies over the whole screen, and the water under it may rest. */
export function useCover(on: boolean) {
  useEffect(() => {
    if (!on) return;
    covers++;
    watchers.forEach((f) => f());
    return () => {
      covers--;
      watchers.forEach((f) => f());
    };
  }, [on]);
}

/** Something lies over the whole screen right now: the celebration, or the lock. */
export const isCovered = () => covers > 0;
export const useIsCovered = () => useSyncExternalStore(watch, isCovered, () => false);

/** The app is open in somebody's hand, whichever screen it shows. */
export function useOpen() {
  const [open, setOpen] = useState(AppState.currentState !== 'background');
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => setOpen(s === 'active'));
    return () => sub.remove();
  }, []);
  return open;
}

/** True only while this screen is in front of a person. Everything that loops asks this first. */
export function useAwake() {
  const focused = useIsFocused();
  const covered = useIsCovered();
  const open = useOpen();
  return focused && open && !covered;
}

/**
 * Seconds, ticking at a gentle rate. Water does not need 120 frames.
 * `resting` may stop it for a while: during a scroll, or out of sight.
 */
export function useSceneClock(resting?: () => boolean, fps = 40): SharedValue<number> {
  const time = useSharedValue(0);
  const wait = useSharedValue(0);
  const awake = useAwake();
  const still = useReducedMotion();
  const { calm } = usePrefs();
  const step = 1 / (calm || still ? 12 : fps);
  const frame = useFrameCallback((f) => {
    'worklet';
    if (resting?.()) return;
    const dt = Math.min(0.1, (f.timeSincePreviousFrame ?? 16) / 1000);
    const w = wait.get() + dt;
    if (w >= step - 0.002) {
      time.set(time.get() + w);
      wait.set(0);
    } else wait.set(w);
  }, false);
  useEffect(() => {
    frame.setActive(awake);
    return () => frame.setActive(false);
  }, [awake, frame]);
  return time;
}
