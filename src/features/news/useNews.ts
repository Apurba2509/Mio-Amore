/** Watches for a quiet moment to say what is new, and whether the other phone is already ahead of this one. */
import { type RefObject, useEffect } from 'react';
import { AppState } from 'react-native';
import { KeyboardController } from 'react-native-keyboard-controller';

import { VERSION } from '@/config/version';
import { kv, live, themNow, useLive, useSession } from '@/data';
import { played } from '@/features/Opening';
import { turnOf } from '@/lib/feasts';
import { older } from '@/lib/version';
import { isOpen, slip } from '@/paper/Over';
import { isCovered } from '@/scene/clock';

import { openNew } from './Page';
import { isDue, noteRun } from './state';

/** Around midnight on New Year's Eve nobody wants to read. */
const midnight = () => {
  const left = turnOf(Date.now()).at - Date.now();
  return left < 3_600_000 && left > -1_800_000;
};

export function useNews(where: RefObject<string>) {
  const { couple, demo, status } = useSession();
  const at = couple?.at;
  useEffect(() => {
    if (status !== 'boot') noteRun(status === 'in' && !demo);
    if (status !== 'in' || !at || !isDue()) return;
    let quiet = 0;
    const t = setInterval(() => {
      const calm = AppState.currentState === 'active' && where.current === '/' && played.home && !isCovered() && !isOpen() && !KeyboardController.isVisible() && !midnight();
      quiet = calm ? quiet + 1 : 0;
      if (quiet < 4) return;
      clearInterval(t);
      openNew();
    }, 500);
    return () => clearInterval(t);
  }, [at, demo, status, where]);

  // There is no shop that would say so: whoever has the new one first, is how the other one hears of it.
  const { theirs } = useLive();
  const ahead = !demo && !!theirs?.v && older(VERSION, theirs.v) ? theirs.v : undefined;
  useEffect(() => {
    if (!ahead || kv.get('knows:ahead') === ahead) return;
    const t = setTimeout(() => {
      if (isOpen() || isCovered() || live.theirs?.v !== ahead) return;
      kv.set('knows:ahead', ahead);
      slip({ keep: 'letter', title: 'There is a new version', body: `${themNow().name} has ${ahead} already, you have ${VERSION}. Ask them to send you the file.`, ms: 9000 });
    }, 6000);
    return () => clearTimeout(t);
  }, [ahead]);
}
