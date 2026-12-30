/**
 * A year of the two of you, as a show. Everything in it is counted on this phone, from what lies here anyway, and is
 * sent nowhere. It comes by itself in the last days of the year, and later stands in the album.
 */
import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { type SharedValue, useAnimatedStyle } from 'react-native-reanimated';

import { LAB } from '@/config/lab';
import { store, useHome, useList, useMe, useSession, useThem, useToday } from '@/data';
import { prefs } from '@/data/prefs';
import { pretendYear } from '@/demo/year';
import { triedYear } from '@/features/news/state';
import { pagesOf } from '@/features/year/show/pages';
import { Show } from '@/features/year/show/Show';
import { useTune } from '@/feel/tune';
import { woolFor } from '@/games/colours';
import { dayOf } from '@/lib/dates';
import { type Year, yearSoon } from '@/lib/year';
import { useAwake } from '@/scene/clock';

const WALTZ = require('#/assets/sfx/waltz.wav') as number;

/** The music, on or off. */
function Note({ on, ink, onPress }: { on: boolean; ink: SharedValue<string>; onPress: () => void }) {
  const line = useAnimatedStyle(() => ({ backgroundColor: ink.get() }));
  return (
    <Pressable accessibilityRole="switch" accessibilityState={{ checked: on }} accessibilityLabel="Music" hitSlop={14} onPress={onPress} style={s.note}>
      <Animated.View style={[s.stem, line]} />
      <Animated.View style={[s.stem, s.other, line]} />
      <Animated.View style={[s.beam, line]} />
      <Animated.View style={[s.head, line]} />
      <Animated.View style={[s.head, s.second, line]} />
      {on ? null : <Animated.View style={[s.off, line]} />}
    </Pressable>
  );
}

/**
 * The reminder opens this page while the app was closed. Then the phone still has to open what lies on it, and whoever
 * counts before that counts nothing: so it waits, on the colour of the first page.
 */
export default function YearPage() {
  const { status, uid, couple } = useSession();
  if (status === 'boot') return <View style={s.early} />;
  if (status === 'out' || !couple) return <Redirect href="/" />;
  // Counted anew for somebody else.
  return <Watch key={`${uid} ${couple.id}`} />;
}

function Watch() {
  // While building: `&at=3` begins on that page.
  const { y, at } = useLocalSearchParams<{ y?: string; at?: string }>();
  const { couple, demo } = useSession();
  const me = useMe();
  const them = useThem();
  const home = useHome();
  const today = useToday();
  const year = Number(y) || Number(today.slice(0, 4));
  const since = home?.since ?? dayOf(couple?.at ?? Date.now());
  useEffect(() => void triedYear(), []);
  // Counted once, while one looks at the cover. After that it does not change any more.
  const [counted, setCounted] = useState<Year>();
  useEffect(() => {
    let on = true;
    void yearSoon(store, year, { me: me.uid ?? '', them: them.uid ?? '', since, today }, () => on).then((real) => {
      if (on && real) setCounted(demo ? pretendYear(real) : real);
    });
    return () => {
      on = false;
    };
    // Whatever arrives in the meantime comes into the next one.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const awake = useAwake();
  const [tune, setTune] = useState(() => prefs.get().sounds);
  useTune(WALTZ, tune && awake);
  const leave = useCallback(() => (router.canGoBack() ? router.back() : router.replace('/')), []);
  const midnight = new Date(year + 1, 0, 1).getTime();
  const wrote = useList('gift').some((g) => g.d.letter && g.by === me.uid && g.d.opens === midnight);
  // The names and the faces stay as they were when it was opened. Only the letter for midnight may still be written.
  const [cast] = useState(() => ({ me, them, dyes: woolFor(me.look.dye, them.look.dye) }));
  const pages = useMemo(() => pagesOf({ year, y: counted, ...cast, over: today > `${year}-12-31`, wrote, onClose: leave }), [cast, counted, leave, today, wrote, year]);
  if (LAB && at && !counted) return <View style={s.early} />;
  return (
    <>
      <StatusBar style="light" animated />
      <Show pages={pages} onClose={leave} start={LAB ? Number(at ?? 0) : 0} tools={(ink) => <Note on={tune} ink={ink} onPress={() => setTune(!tune)} />} />
    </>
  );
}

const s = StyleSheet.create({
  early: { flex: 1, backgroundColor: '#152B3C' },
  note: { width: 24, height: 26 },
  stem: { position: 'absolute', left: 7.4, top: 4, width: 2.4, height: 16 },
  other: { left: 18.4, top: 2 },
  beam: { position: 'absolute', left: 7.4, top: 2.4, width: 13.4, height: 4.4, transform: [{ rotate: '-10deg' }] },
  head: { position: 'absolute', left: 2, top: 17, width: 7.8, height: 6, borderRadius: 4, transform: [{ rotate: '-18deg' }] },
  second: { left: 13, top: 15 },
  off: { position: 'absolute', left: -2, top: 11.5, width: 28, height: 2.4, borderRadius: 2, transform: [{ rotate: '-42deg' }] },
});
