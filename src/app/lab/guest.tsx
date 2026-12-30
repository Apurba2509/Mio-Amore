/**
 * Design lab: straight into Home with the pretend couple. /lab/guest
 * `?h=18` for the light of that hour, `&clean=1` without the line that says it is pretend (for
 * pictures), `&eve=20` twenty seconds before midnight on the last day of the year, `&news=1` somebody who has just updated,
 * `&young=3` a new couple with three stamps, `&go=year%3Fy%3D2026%26at%3D3` straight to another page, `&play=gelato&auto=14` straight to a new game, with so many scoops stacked by itself.
 */
import { type Href, router, useLocalSearchParams } from 'expo-router';
import { useEffect } from 'react';

import { gameOf } from '@/content/games';
import { session } from '@/data';
import { openDemo } from '@/demo/seed';
import { pretendNews } from '@/features/news/state';
import { startGame } from '@/games/useGame';

export default function Guest() {
  const { h, clean, eve, news, young, go, play, auto } = useLocalSearchParams<{ h?: string; clean?: string; eve?: string; news?: string; young?: string; go?: string; play?: string; auto?: string }>();
  useEffect(() => {
    void (async () => {
      if (session.state.status === 'boot') await session.boot();
      if (news) pretendNews();
      if (!session.state.demo) await session.startDemo(openDemo);
      const and = [h && `h=${h}`, clean && 'clean=1', eve && `eve=${eve}`, young && `young=${young}`].filter(Boolean).join('&');
      router.replace(and ? `/?${and}` : '/');
      if (go) setTimeout(() => router.push(`/${go}` as Href), 900);
      const g = gameOf(play ?? '');
      if (g) setTimeout(() => router.push(`/play/${startGame(g.id, session.state.uid!)}?auto=${auto ?? 0}`), 1500);
    })();
  }, [auto, clean, eve, go, h, news, play, young]);
  return null;
}
