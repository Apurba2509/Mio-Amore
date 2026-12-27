/** Which light it is right now, everywhere in the app. One source, many readers. */
import { useMemo, useSyncExternalStore } from 'react';

import { usePrefs } from '@/data/prefs';
import { getSun } from '@/lib/sun';

import { type Light, lightAt } from './light';

const subs = new Set<() => void>();
let held: number | undefined;
let minute = Math.floor(Date.now() / 60_000);
let timer: ReturnType<typeof setInterval> | undefined;

const tell = () => subs.forEach((f) => f());
const subscribe = (f: () => void) => {
  subs.add(f);
  timer ??= setInterval(() => {
    const m = Math.floor(Date.now() / 60_000);
    if (m !== minute && held === undefined) {
      minute = m;
      tell();
    }
  }, 5000);
  return () => {
    subs.delete(f);
    if (!subs.size && timer) {
      clearInterval(timer);
      timer = undefined;
    }
  };
};

const nowHour = () => {
  const d = new Date(minute * 60_000);
  return d.getHours() + d.getMinutes() / 60;
};
const snapshot = () => (held === undefined ? minute : -1 - held);

export const daylight = {
  /** Hold the day at an hour, for dragging the sun. Undefined lets time run again. */
  hold(hour: number | undefined) {
    held = hour === undefined ? undefined : ((hour % 24) + 24) % 24;
    minute = Math.floor(Date.now() / 60_000);
    tell();
  },
  held: () => held,
};

/**
 * The village is repainted whenever the light changes. Deep in the night, or at
 * noon, a minute makes no difference to the eye, so the same light is handed out
 * again and nothing has to be repainted.
 */
let shown: { key: string; light: Light } | undefined;
function steady(light: Light): Light {
  const key = JSON.stringify(light, (_, v) => (typeof v === 'number' ? Math.round(v * 400) : v));
  if (shown?.key !== key) shown = { key, light };
  return shown.light;
}

export function useDaylight(): { light: Light; hour: number; held: boolean } {
  const key = useSyncExternalStore(subscribe, snapshot, snapshot);
  const { sky } = usePrefs();
  return useMemo(() => {
    const { rise, set } = getSun();
    const hour = held ?? (sky === 'day' ? (rise + set) / 2 - 2 : sky === 'night' ? set + 2.5 : nowHour());
    return { light: steady(lightAt(hour, getSun())), hour, held: held !== undefined };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, sky]);
}
