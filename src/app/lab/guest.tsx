/**
 * Design lab: straight into Home with the pretend couple. /lab/guest
 * `?h=18` for the light of that hour, `&clean=1` without the line that says it is pretend (for
 * pictures), `&play=gelato&auto=14` straight to a new game, with so many scoops stacked by itself.
 */
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect } from 'react';

import { gameOf } from '@/content/games';
import { session } from '@/data';
import { openDemo } from '@/demo/seed';
import { startGame } from '@/games/useGame';

export default function Guest() {
  const { h, clean, play, auto } = useLocalSearchParams<{ h?: string; clean?: string; play?: string; auto?: string }>();
  useEffect(() => {
    void (async () => {
      if (session.state.status === 'boot') await session.boot();
      if (!session.state.demo) await session.startDemo(openDemo);
      const and = [h && `h=${h}`, clean && 'clean=1'].filter(Boolean).join('&');
      router.replace(and ? `/?${and}` : '/');
      const g = gameOf(play ?? '');
      if (g) setTimeout(() => router.push(`/play/${startGame(g.id, session.state.uid!)}?auto=${auto ?? 0}`), 1500);
    })();
  }, [auto, clean, h, play]);
  return null;
}
