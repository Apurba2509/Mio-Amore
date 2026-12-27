/**
 * Two people have just become a couple. Both phones show this at the same
 * moment: the inks they wear fall into one bath, the combs go through, and out
 * comes a paper that only these two will ever have. Then one question.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BackHandler, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { Easing, FadeIn, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';

import { session, setHome, useDoc, useHome, useMe, useSession, useThem } from '@/data';
import type { Dye } from '@/data/look';
import type { Day } from '@/data/types';
import { buzz, feel } from '@/feel';
import { dayOf, daysBetween, longDate } from '@/lib/dates';
import { burst } from '@/paper/Burst';
import { Calendar } from '@/paper/Calendar';
import { Pick } from '@/paper/forms';
import { Fibre, Ink, Label, usePaper } from '@/paper/kit';
import { Marble, SHEET } from '@/paper/Marble';
import { sheet, Torn } from '@/paper/Over';
import { Plate } from '@/paper/Plate';
import { Portrait } from '@/paper/portrait';
import { inksOf } from '@/paper/recipe';
import { useCover } from '@/scene/clock';
import { SPRING } from '@/theme';

/** All the ink is in by now; then the combs begin. */
const POURED = 0.42;

function Joined({ onDone }: { onDone: () => void }) {
  const { width, height } = useWindowDimensions();
  const inset = useSafeAreaInsets();
  const t = usePaper();
  const { couple } = useSession();
  const me = useMe();
  const them = useThem();
  const given = useHome()?.since;
  const still = useReducedMotion();
  const today = dayOf();

  // Their colours are on their way. The ink is not poured before it is known which.
  const known = useDoc('person', them.uid && `person:${them.uid}`);
  const [begun, setBegun] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setBegun(true), known ? 60 : 3000);
    return () => clearTimeout(t);
  }, [known]);
  const inks = useRef<[Dye, Dye]>(undefined);
  if (begun) inks.current ??= inksOf(me, them);

  // First a blank sheet comes over the page. Under it the paper gets ready, and then the ink falls.
  const blank = useSharedValue(0);
  const [covered, setCovered] = useState(false);
  const [painted, setPainted] = useState(false);
  const onPainted = useCallback(() => setPainted(true), []);
  useEffect(() => {
    blank.set(withTiming(1, { duration: 280 }, (ok) => ok && scheduleOnRN(setCovered, true)));
  }, [blank]);
  const sheetOfPaper = useAnimatedStyle(() => ({ opacity: blank.get() }));

  const [asking, setAsking] = useState(false);
  const [other, setOther] = useState(false);
  const [day, setDay] = useState<Day>();
  const [leaving, setLeaving] = useState(false);
  const since = day ?? (other ? undefined : given) ?? today;
  useCover(!leaving);

  /* ------------------------------------------------- the paper is made */
  const made = useSharedValue(still ? 1 : 0);
  const plate = useSharedValue(0);
  const up = useSharedValue(0);
  const away = useSharedValue(0);
  const finish = useCallback(() => {
    feel.fanfare();
    burst({ kind: 'hearts', y: height * 0.34, n: 26, power: 1.3 });
    setTimeout(() => setAsking(true), 700);
  }, [height]);
  useEffect(() => sheet.close(), []);
  useEffect(() => {
    if (!begun || !painted) return;
    if (still) {
      plate.set(withDelay(300, withSpring(1, SPRING.gentle, (ok) => ok && scheduleOnRN(finish))));
      return;
    }
    made.set(withSequence(withTiming(POURED, { duration: 2600, easing: Easing.linear }), withDelay(250, withTiming(1, { duration: 2500, easing: Easing.inOut(Easing.cubic) }))));
    plate.set(withDelay(1700, withSpring(1, SPRING.bouncy)));
    // You hear and feel the first drops fall.
    const drops = [120, 430, 700, 930, 1130, 1310, 1470].map((ms, i) => setTimeout(() => (i % 2 ? buzz('light') : feel.plop()), ms));
    const comb = setTimeout(feel.paper, 2900);
    const end = setTimeout(finish, 5200);
    return () => {
      drops.forEach(clearTimeout);
      clearTimeout(comb);
      clearTimeout(end);
    };
  }, [begun, finish, made, painted, plate, still]);
  useEffect(() => {
    if (asking) up.set(withSpring(1, SPRING.gentle));
  }, [asking, up]);

  const leave = useCallback(() => {
    if (leaving) return;
    if (since !== given) setHome({ since });
    feel.paper();
    setLeaving(true);
    up.set(withTiming(0, { duration: 260 }));
    away.set(withDelay(160, withTiming(1, { duration: 620, easing: Easing.inOut(Easing.cubic) }, (ok) => ok && scheduleOnRN(onDone))));
  }, [away, given, leaving, onDone, since, up]);
  const go = useRef(leave);
  go.current = leave;
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (asking) go.current();
      return true;
    });
    return () => sub.remove();
  }, [asking]);

  /* ----------------------------------------------- the plate makes room */
  const [paper, setPaper] = useState(300);
  const free = height - (asking ? paper : 0);
  const w = Math.min(width - 60, 330);
  const PLATE_H = 236;
  const fit = Math.min(1, (free - inset.top - 26) / PLATE_H);
  const middle = useSharedValue(0);
  const size = useSharedValue(1);
  useEffect(() => {
    middle.set(withSpring(inset.top + (free - inset.top) / 2 - height / 2, SPRING.gentle));
    size.set(withSpring(Math.max(0.5, fit), SPRING.gentle));
  }, [fit, free, height, inset.top, middle, size]);
  const plateAt = useAnimatedStyle(() => ({ opacity: Math.min(1, plate.get() * 1.6), transform: [{ translateY: middle.get() + (1 - plate.get()) * -60 }, { rotate: `${(1 - plate.get()) * -9}deg` }, { scale: size.get() * (0.72 + 0.28 * plate.get()) }] }));
  const all = useAnimatedStyle(() => ({ opacity: 1 - away.get(), transform: [{ scale: 1 + 0.12 * away.get() }] }));
  const sheetAt = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - up.get()) * (paper + 80) }] }));

  const lean = useMemo(() => ({ me: { ...me.look, eyes: 'happy', mouth: 'smile', blush: 2 } as const, them: { ...them.look, eyes: 'happy', mouth: 'w', blush: 2 } as const }), [me.look, them.look]);
  const days = daysBetween(since, today);
  return (
    <View style={[StyleSheet.absoluteFill, s.over]} accessibilityViewIsModal>
      <Animated.View style={[StyleSheet.absoluteFill, all]}>
        <Animated.View style={[StyleSheet.absoluteFill, s.blank, sheetOfPaper]} />
        {covered ? <Marble fades onReady={onPainted} seed={couple?.id ?? 'two'} mine={inks.current?.[0] ?? 'marina'} theirs={inks.current?.[1] ?? 'cherry'} width={width} height={height} made={made} scale={Math.max(100, width / 3.4)} density={1.5} /> : null}
      </Animated.View>
      <Animated.View style={[StyleSheet.absoluteFill, s.centre, all]}>
        <Animated.View style={plateAt} accessibilityLiveRegion="polite">
          <Plate width={w} height={PLATE_H} seal={false}>
            <View style={s.two}>
              <View style={s.left}>
                <Portrait cast={lean.me} size={112} />
              </View>
              <View style={s.right}>
                <Portrait cast={lean.them} size={112} />
              </View>
            </View>
            <Ink kind="logo" color={t.cream.ink} numberOfLines={1} adjustsFontSizeToFit style={s.names}>
              {me.name} & {them.name}
            </Ink>
            <Ink kind="small" color={t.cream.ink} style={s.dim}>
              {days > 0 ? `since ${longDate(since)}` : 'since today'}
            </Ink>
            <Ink kind="handSmall" color="#8E2036" style={s.note}>
              nobody else has this paper
            </Ink>
          </Plate>
        </Animated.View>
      </Animated.View>
      <Animated.View style={[s.sheet, { width: Math.min(width, 560), left: Math.max(0, (width - 560) / 2) }, sheetAt]} onLayout={(e) => setPaper(e.nativeEvent.layout.height - 60)} pointerEvents={asking && !leaving ? 'auto' : 'none'}>
        <Torn width={Math.min(width, 560)} color={t.ground} lip={t.night ? '#5B4A46' : '#FFFDF8'} />
        <View style={[s.in, { backgroundColor: t.ground, paddingBottom: inset.bottom + 22 + 60 }]}>
          <Fibre />
          <Ink kind="h1" center>
            Since when are you two together?
          </Ink>
          <View style={s.picks}>
            <Pick label={given && given !== today ? `Since ${longDate(given)}` : 'Since today'} on={!other} onPress={() => { setOther(false); setDay(undefined); }} />
            <Pick label="Since another day" on={other} onPress={() => setOther(true)} />
          </View>
          {other ? (
            <Animated.View entering={FadeIn.duration(260)}>
              <Calendar value={day} onChange={setDay} until={today} />
            </Animated.View>
          ) : null}
          <Label title="Go home, together" onPress={leave} style={s.main} />
        </View>
      </Animated.View>
    </View>
  );
}

/** Waits, over everything, for the moment it happens. */
export function JoinedLayer() {
  const [on, setOn] = useState(false);
  useEffect(() => session.onPaired(() => setOn(true)), []);
  const done = useCallback(() => setOn(false), []);
  return on ? <Joined onDone={done} /> : null;
}

const s = StyleSheet.create({
  blank: { backgroundColor: SHEET },
  over: { overflow: 'hidden' },
  centre: { alignItems: 'center', justifyContent: 'center' },
  two: { flexDirection: 'row', justifyContent: 'center', height: 96, marginTop: -8 },
  left: { marginRight: -20, transform: [{ rotate: '6deg' }] },
  right: { transform: [{ rotate: '-6deg' }] },
  names: { fontSize: 36, lineHeight: 50 },
  dim: { opacity: 0.75 },
  note: { marginTop: 4 },
  sheet: { position: 'absolute', bottom: -60 },
  in: { paddingHorizontal: 22, paddingTop: 10, gap: 16 },
  picks: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', columnGap: 28, rowGap: 8 },
  main: { alignSelf: 'center' },
});
