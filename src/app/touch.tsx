/**
 * Fingertips. Both of you put a finger on the glass, and each sees the other's
 * as a ball of wool. When they meet, both phones beat like one heart.
 */
import { Redirect, router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useDerivedValue, useSharedValue, withRepeat, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Line } from 'react-native-svg';
import { scheduleOnRN } from 'react-native-worklets';

import { live, store, useLive, useMe, useSession, useThem } from '@/data';
import { say as write } from '@/features/chat/send';
import { feel } from '@/feel';
import { Wool } from '@/games/boards/Four';
import { burst } from '@/paper/Burst';
import { Arrow } from '@/paper/Calendar';
import { Fibre, Ink, Stitched, usePaper } from '@/paper/kit';
import { woolFor } from '@/games/colours';

const SIZE = 104;
const RINGS = { w: SIZE * 1.72, h: SIZE + 8 };
/** Often enough to follow, seldom enough for the free plan of any server. */
const EVERY = 230;

export default function Touch() {
  const { status, demo } = useSession();
  const t = usePaper();
  const inset = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const me = useMe();
  const them = useThem();
  const { theirs, online } = useLive();
  const [a, b] = woolFor(me.look.dye, them.look.dye);
  const mine = useSharedValue({ x: 0, y: 0, on: 0 });
  const other = useSharedValue({ x: width / 2, y: height * 0.32 });
  const there = useSharedValue(0);
  const beat = useSharedValue(1);
  const [down, setDown] = useState(false);
  const [close, setClose] = useState(false);
  const [secs, setSecs] = useState(0);

  /* ------------------------------------------------------------- my finger */
  const last = useRef(0);
  const tell = useCallback((x: number, y: number, on: boolean) => {
    if (demo) return;
    if (on && Date.now() - last.current < EVERY) return;
    last.current = Date.now();
    live.set({ tip: on ? [Math.round((x / width) * 1000) / 1000, Math.round((y / height) * 1000) / 1000] : undefined }, true);
  }, [demo, height, width]);
  useEffect(() => () => live.set({ tip: undefined }, true), []);
  const press = useCallback((on: boolean) => {
    setDown(on);
    if (on) feel.pop();
    else feel.tick();
  }, []);
  const pan = usePanGesture({
    minDistance: 0,
    maxPointers: 1,
    onBegin: (e) => {
      'worklet';
      mine.set({ x: e.x, y: e.y, on: 1 });
      scheduleOnRN(press, true);
      scheduleOnRN(tell, e.x, e.y, true);
    },
    onUpdate: (e) => {
      'worklet';
      mine.set({ x: e.x, y: e.y, on: 1 });
      scheduleOnRN(tell, e.x, e.y, true);
    },
    onFinalize: () => {
      'worklet';
      mine.set({ ...mine.get(), on: 0 });
      scheduleOnRN(press, false);
      scheduleOnRN(tell, 0, 0, false);
    },
  });

  /* ---------------------------------------------------------- their finger */
  const tip = theirs?.tip;
  useEffect(() => {
    if (demo) return;
    there.set(withTiming(tip ? 1 : 0, { duration: 220 }));
    if (tip) other.set(withSpring({ x: tip[0] * width, y: tip[1] * height }, { mass: 0.7, damping: 16, stiffness: 110 }) as never);
  }, [demo, height, other, there, tip, width]);
  // The pretend partner is always a little behind, and always finds you.
  useEffect(() => {
    if (!demo) return;
    if (!down) {
      const f = setTimeout(() => there.set(withTiming(0, { duration: 500 })), 900);
      return () => clearTimeout(f);
    }
    there.set(withTiming(1, { duration: 500 }));
    const f = setInterval(() => {
      const m = mine.get();
      other.set(withSpring({ x: m.x + (Math.random() - 0.5) * 26, y: m.y + (Math.random() - 0.5) * 26 }, { mass: 1.6, damping: 15, stiffness: 26 }) as never);
    }, 260);
    return () => clearInterval(f);
  }, [demo, down, mine, other, there]);

  /* --------------------------------------------------------------- meeting */
  const meet = useCallback((on: boolean) => setClose(on), []);
  const near = useSharedValue(false);
  useDerivedValue(() => {
    const [m, o] = [mine.get(), other.get()];
    const d = Math.hypot(m.x - o.x, m.y - o.y);
    const now = m.on > 0 && there.get() > 0.6 && d < (near.get() ? SIZE * 1.05 : SIZE * 0.72);
    if (now !== near.get()) {
      near.set(now);
      scheduleOnRN(meet, now);
    }
  });
  useEffect(() => {
    if (!close) {
      beat.set(withSpring(1));
      return;
    }
    const from = Date.now();
    const m = mine.get();
    burst({ kind: 'hearts', x: m.x, y: m.y, n: 12 });
    feel.heartbeat();
    beat.set(withRepeat(withSequence(withTiming(1.16, { duration: 130 }), withTiming(1, { duration: 150 }), withTiming(1.1, { duration: 120 }), withTiming(1, { duration: 760 })), -1));
    const h = setInterval(() => {
      feel.heartbeat();
      setSecs(Math.round((Date.now() - from) / 1000));
      const p = mine.get();
      burst({ kind: 'hearts', x: p.x, y: p.y, n: 3 });
    }, 1160);
    return () => {
      clearInterval(h);
      const n = Math.round((Date.now() - from) / 1000);
      setSecs(0);
      if (n >= 3) store.put('touch', { k: 'hold', n });
    };
  }, [beat, close, mine]);

  const my = useAnimatedStyle(() => ({ opacity: withTiming(mine.get().on ? 1 : 0, { duration: 160 }), transform: [{ translateX: mine.get().x - SIZE / 2 }, { translateY: mine.get().y - SIZE / 2 }, { scale: beat.get() }] }));
  const its = useAnimatedStyle(() => ({ opacity: there.get(), transform: [{ translateX: other.get().x - SIZE / 2 }, { translateY: other.get().y - SIZE / 2 }, { scale: beat.get() * (0.7 + 0.3 * there.get()) }] }));

  // While nobody touches it: two stitched rings that breathe, one for each of you.
  const breath = useSharedValue(0);
  useEffect(() => {
    breath.set(withRepeat(withTiming(1, { duration: 2400 }), -1, true));
  }, [breath]);
  const rings = useAnimatedStyle(() => ({ opacity: withTiming(mine.get().on || there.get() > 0.5 ? 0 : 1, { duration: 260 }), transform: [{ scale: 0.96 + 0.07 * breath.get() }] }));
  const [asked, setAsked] = useState(false);

  if (status === 'out') return <Redirect href="/" />;
  const say = close ? (secs > 2 ? `${secs} seconds` : 'There you are') : down ? (tip || demo ? 'Closer' : `${them.name} is not at the glass yet`) : tip ? `${them.name} is touching the glass` : online || demo ? 'Put a finger on the glass' : `Ask ${them.name} to open this too`;
  return (
    <View style={[s.fill, { backgroundColor: t.ground }]}>
      <StatusBar style={t.night ? 'light' : 'dark'} animated />
      <Fibre />
      <Svg width={width} height={height} style={s.none as never}>
        {[0.25, 0.5, 0.75].map((u) => <Line key={u} x1={0} x2={width} y1={height * u} y2={height * u} stroke={t.line} strokeWidth={1.2} strokeDasharray="6 8" />)}
      </Svg>
      <Animated.View style={[s.rings, { left: width / 2 - RINGS.w / 2, top: height * 0.44 - RINGS.h / 2 }, rings]}>
        <Svg width={RINGS.w} height={RINGS.h}>
          {([[SIZE / 2 + 4, a], [RINGS.w - SIZE / 2 - 4, b]] as const).map(([cx, c]) => (
            <Circle key={cx} cx={cx} cy={RINGS.h / 2} r={SIZE / 2} stroke={c} strokeOpacity={0.75} strokeWidth={3} strokeDasharray="8 6" strokeLinecap="round" fill="none" />
          ))}
        </Svg>
      </Animated.View>
      <GestureDetector gesture={pan}>
        <View style={StyleSheet.absoluteFill} accessible accessibilityLabel={`Touch ${them.name}’s finger`} accessibilityHint="Rest a finger here">
          <Animated.View style={[s.ball, its]}>
            <Wool size={SIZE} color={b} id="theirs" />
          </Animated.View>
          <Animated.View style={[s.ball, my]}>
            <Wool size={SIZE} color={a} id="mine" />
          </Animated.View>
        </View>
      </GestureDetector>
      <View style={[s.top, { top: inset.top + 10 }]}>
        <Arrow to={-1} label="Back" onPress={() => (router.canGoBack() ? router.back() : router.replace('/together'))} />
      </View>
      <View style={[s.say, { bottom: inset.bottom + 44 }]}>
        <Ink kind="h1" center>
          {say}
        </Ink>
        {!online && !tip && !demo && them.here ? (
          <Stitched
            title={asked ? 'Asked' : `Ask ${them.name}`}
            color={asked ? t.faint : undefined}
            style={s.ask}
            onPress={() => {
              if (asked) return;
              setAsked(true);
              write({ t: 'text', text: 'touch the glass with me? it is under Together, Fingertips' });
            }}
          />
        ) : null}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  none: { position: 'absolute', pointerEvents: 'none' },
  ball: { position: 'absolute', left: 0, top: 0, pointerEvents: 'none' },
  top: { position: 'absolute', left: 16 },
  rings: { position: 'absolute', pointerEvents: 'none' },
  ask: { alignSelf: 'center', marginTop: 10 },
  say: { position: 'absolute', left: 24, right: 24, pointerEvents: 'box-none' },
});
