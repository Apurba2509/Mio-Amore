/** Settings that belong to this phone, not to the couple. */
import { useSyncExternalStore } from 'react';

import { kv } from './kv';

export interface Prefs {
  /** Follow the real sky, or keep it always day or always evening. */
  sky: 'auto' | 'day' | 'night';
  sounds: boolean;
  haptics: boolean;
  /** Fewer drifting things; also respects the system setting. */
  calm: boolean;
  lock: boolean;
  /** Quiet hours for anything that is not a person writing to you. */
  quiet: boolean;
  quietFrom: number;
  quietTo: number;
  notifyChat: boolean;
  notifyTouches: boolean;
  notifyTogether: boolean;
  notifyDates: boolean;
  notifyPiazza: boolean;
  /** Hour of the daily question reminder, or -1 for none. */
  questionHour: number;
  /** Show who and what on the lock screen, or only "Something from Amore". */
  previews: boolean;
}

const DEFAULTS: Prefs = {
  sky: 'auto',
  sounds: true,
  haptics: true,
  calm: false,
  lock: false,
  quiet: true,
  quietFrom: 23,
  quietTo: 7,
  notifyChat: true,
  notifyTouches: true,
  notifyTogether: true,
  notifyDates: true,
  notifyPiazza: true,
  questionHour: 20,
  previews: true,
};

const KEY = 'prefs';
const load = (): Prefs => {
  try {
    return { ...DEFAULTS, ...JSON.parse(kv.get(KEY) ?? '{}') };
  } catch {
    return DEFAULTS;
  }
};

let state = load();
const listeners = new Set<() => void>();

export const prefs = {
  get: () => state,
  set(patch: Partial<Prefs>) {
    state = { ...state, ...patch };
    kv.set(KEY, JSON.stringify(state));
    listeners.forEach((l) => l());
  },
};

export const usePrefs = (): Prefs =>
  useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    prefs.get,
    prefs.get,
  );
