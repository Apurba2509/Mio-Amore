import { useEffect } from 'react';
import { Platform } from 'react-native';
import { SensorType, type SharedValue, useAnimatedSensor, useFrameCallback, useReducedMotion, useSharedValue } from 'react-native-reanimated';

import { usePrefs } from '@/data/prefs';

/** How the phone is being held, -1..1 each way, eased so it feels like weight. */
export function useTilt(active: boolean): SharedValue<{ x: number; y: number }> {
  const tilt = useSharedValue({ x: 0, y: 0 });
  const want = useSharedValue({ x: 0, y: 0 });
  // Whatever angle someone reads at becomes "straight ahead" after a moment.
  const level = useSharedValue({ x: 0, y: 0, set: 0 });
  const { sensor } = useAnimatedSensor(SensorType.GRAVITY, { interval: 40 });
  const still = useReducedMotion();
  const { calm } = usePrefs();
  const web = Platform.OS === 'web';
  const frame = useFrameCallback(() => {
    'worklet';
    if (!web) {
      const g = sensor.get();
      const l = level.get();
      const k = l.set ? 0.004 : 1;
      const n = { x: l.x + (g.x - l.x) * k, y: l.y + (g.y - l.y) * k, set: 1 };
      level.set(n);
      want.set({ x: Math.max(-1, Math.min(1, (n.x - g.x) / 3.2)), y: Math.max(-1, Math.min(1, (g.y - n.y) / 3.2)) });
    }
    const t = tilt.get();
    const w = want.get();
    if (Math.abs(w.x - t.x) + Math.abs(w.y - t.y) > 0.002) tilt.set({ x: t.x + (w.x - t.x) * 0.07, y: t.y + (w.y - t.y) * 0.07 });
  }, false);
  useEffect(() => {
    frame.setActive(active && !still && !calm);
    return () => frame.setActive(false);
  }, [active, calm, frame, still]);
  useEffect(() => {
    if (!web) return;
    const move = (e: PointerEvent) => want.set({ x: (e.clientX / window.innerWidth - 0.5) * -1.6, y: (e.clientY / window.innerHeight - 0.5) * -1.2 });
    window.addEventListener('pointermove', move);
    return () => window.removeEventListener('pointermove', move);
  }, [want, web]);
  return tilt;
}
