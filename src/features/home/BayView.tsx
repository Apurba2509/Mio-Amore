/** The world, listening. Taps ripple, a resting finger reaches out, the sun can be dragged. */
import { memo, type ReactNode, useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState, type Ref } from 'react';
import { StyleSheet, View } from 'react-native';
import { GestureDetector, useExclusiveGestures, useLongPressGesture, usePanGesture, useSimultaneousGestures, useTapGesture } from 'react-native-gesture-handler';
import Animated, { cancelAnimation, type SharedValue, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { feel } from '@/feel';
import { usePaper } from '@/paper/theme';
import { useAwake } from '@/scene/clock';
import { daylight, useDaylight } from '@/scene/daylight';
import type { Cast } from '@/scene/FeltOtter';
import type { Rocket } from '@/scene/Fireworks';
import { loadPictures } from '@/scene/images';
import { type SpriteName, SPRITES } from '@/scene/sprites';
import { useTilt } from '@/scene/tilt';
import { WATER_AT, World } from '@/scene/World';
import { SPRING } from '@/theme';

import { REACT } from './casting';

export interface BayHandle {
  /** Make one of them hop, for a kiss landing. */
  hop(who: 'me' | 'them'): void;
}

/** An arm going out: slowly, through water. */
const REACH = { mass: 1, damping: 15, stiffness: 62 };

export const BayView = memo(function BayView({ ref, width, height, level, time, me, them, apart, theyHold, rockets, onSky, onHold, onHeld, onTapMe, onTapThem, onTogether, onReady, children }: {
  ref?: Ref<BayHandle>;
  width: number;
  height: number;
  level: number;
  time: SharedValue<number>;
  me: Cast;
  them?: Cast;
  /** 0 side by side, 1 the far ends of the bay. */
  apart: number;
  theyHold: boolean;
  /** Fireworks, on days that deserve them. Then a tap on the sky is one more. */
  rockets?: SharedValue<Rocket[]>;
  onSky?: (x: number, y: number) => void;
  onHold?: (on: boolean) => void;
  onHeld?: (seconds: number) => void;
  onTogether?: (on: boolean) => void;
  onTapMe?: () => void;
  onTapThem?: () => void;
  onReady?: () => void;
  children?: ReactNode;
}) {
  const { light } = useDaylight();
  const { ground, fibre, night } = usePaper();
  const page = useMemo(() => ({ ground, fibre, night }), [fibre, ground, night]);
  // Faces for a kiss, a hug or a poke are fetched ahead, so they answer at once.
  useEffect(() => {
    const t = setTimeout(() => void loadPictures(Object.values(REACT).flatMap((f) => [`otter_eyes_${f.eyes}`, `otter_mouth_${f.mouth}`] as SpriteName[]).filter((n) => n in SPRITES)), 1800);
    return () => clearTimeout(t);
  }, []);
  const awake = useAwake();
  const tilt = useTilt(awake);
  const waterY = height * WATER_AT;
  const size = Math.min(width * 0.5, (height - waterY) * 0.98);
  const oy = waterY + (height - waterY) * 0.415;
  // As far as two otters can drift and still be in the picture.
  const reachable = Math.max(0, (width / 2 - size * 0.30) / size - 0.435);

  const [holding, setHolding] = useState(false);
  const together = holding && theyHold && !!them;
  const near = !!them && apart < 0.05;

  const gap = useSharedValue(apart * reachable);
  const reachMe = useSharedValue(0);
  const reachThem = useSharedValue(0);
  const hopMe = useSharedValue(0);
  const hopThem = useSharedValue(0);
  const pokes = useSharedValue<number[]>(Array(16).fill(0));
  const nextPoke = useSharedValue(0);
  const press = useSharedValue(0);
  /** A finger is resting: from then on it can no longer drag the sun. */
  const resting = useSharedValue(false);
  const dragging = useSharedValue(false);
  const finger = useSharedValue({ x: 0, y: 0 });

  useEffect(() => {
    const slow = { damping: 17, stiffness: 46, mass: 1.3 };
    gap.set(withSpring((together || near ? 0 : theyHold || holding ? Math.min(apart, 0.35) : apart) * reachable, slow));
    reachMe.set(withSpring(holding || near ? 1 : 0, REACH));
    reachThem.set(withSpring(theyHold || near ? 1 : 0, REACH));
  }, [apart, gap, holding, near, reachable, reachMe, reachThem, theyHold, together]);

  useImperativeHandle(ref, () => ({
    hop: (who) => {
      const sv = who === 'me' ? hopMe : hopThem;
      sv.set(withSequence(withTiming(1, { duration: 150 }), withSpring(0, SPRING.bouncy)));
    },
  }), [hopMe, hopThem]);

  // One heartbeat, felt on both phones, for as long as it lasts.
  const cb = useRef({ onHeld, onTogether });
  cb.current = { onHeld, onTogether };
  useEffect(() => {
    if (!together) return;
    const from = Date.now();
    cb.current.onTogether?.(true);
    feel.heartbeat();
    const t = setInterval(feel.heartbeat, 1160);
    return () => {
      clearInterval(t);
      cb.current.onTogether?.(false);
      cb.current.onHeld?.(Math.round((Date.now() - from) / 1000));
    };
  }, [together]);

  const down = useRef(false);
  const hold = useCallback((on: boolean) => {
    if (down.current === on) return;
    down.current = on;
    setHolding(on);
    onHold?.(on);
    if (on) feel.pop();
  }, [onHold]);
  const tapped = useCallback((left: boolean) => {
    feel.plop();
    if (left) onTapMe?.();
    else onTapThem?.();
  }, [onTapMe, onTapThem]);

  // Drag the sun or the moon to see the bay at another hour. Let go, and it is now again.
  const hour0 = useRef(0);
  const last = useRef(0);
  const back = useRef<ReturnType<typeof setInterval>>(undefined);
  const scrub = useCallback((dx: number | undefined) => {
    clearInterval(back.current);
    const d = new Date();
    const now = d.getHours() + d.getMinutes() / 60;
    if (dx === undefined) {
      let h = daylight.held() ?? now;
      const gapH = ((now - h + 36) % 24) - 12;
      let i = 0;
      back.current = setInterval(() => {
        i++;
        const u = i / 14;
        if (u >= 1) {
          clearInterval(back.current);
          daylight.hold(undefined);
        } else daylight.hold(h + gapH * (1 - (1 - u) ** 3));
      }, 60);
      h = daylight.held() ?? now;
      return;
    }
    if (dx === 0) {
      hour0.current = now;
      feel.tick();
      return;
    }
    if (Date.now() - last.current < 70) return;
    last.current = Date.now();
    daylight.hold(hour0.current + (dx / width) * 15);
  }, [width]);
  useEffect(() => () => {
    clearInterval(back.current);
    if (daylight.held() !== undefined) daylight.hold(undefined);
  }, []);

  const sky = usePanGesture({
    activeOffsetX: [-10, 10],
    failOffsetY: [-22, 22],
    onActivate: (e) => {
      'worklet';
      dragging.set(!resting.get() && e.y - e.translationY < waterY * 0.94);
      if (dragging.get()) scheduleOnRN(scrub, 0);
    },
    onUpdate: (e) => {
      'worklet';
      if (dragging.get() && Math.abs(e.translationX) > 0.5) scheduleOnRN(scrub, e.translationX);
    },
    onDeactivate: () => {
      'worklet';
      if (dragging.get()) scheduleOnRN(scrub, undefined);
      dragging.set(false);
    },
  });
  const long = useLongPressGesture({
    minDuration: 240,
    // Less than what starts a drag, so a finger does one or the other.
    maxDistance: 9,
    onBegin: (e) => {
      'worklet';
      finger.set({ x: e.x, y: e.y });
      press.set(withDelay(80, withTiming(1, { duration: 280 })));
    },
    onActivate: () => {
      'worklet';
      resting.set(true);
      press.set(withRepeat(withSequence(withTiming(1.14, { duration: 580 }), withTiming(1, { duration: 580 })), -1));
      scheduleOnRN(hold, true);
    },
    onFinalize: () => {
      'worklet';
      resting.set(false);
      cancelAnimation(press);
      press.set(withTiming(0, { duration: 260 }));
      scheduleOnRN(hold, false);
    },
  });
  const tap = useTapGesture({
    maxDuration: 230,
    onDeactivate: (e) => {
      'worklet';
      if (e.canceled) return;
      if (onSky && e.y < waterY * 0.94) return scheduleOnRN(onSky, e.x, e.y);
      if (e.y > waterY) {
        const i = nextPoke.get();
        nextPoke.set((i + 1) % 4);
        pokes.set(pokes.get().map((v, n) => (Math.floor(n / 4) === i ? [e.x, e.y, time.get(), 1][n % 4] : v)));
      }
      if (Math.abs(e.x - width / 2) < size && e.y > oy - size * 0.52 && e.y < oy + size * 0.4) scheduleOnRN(tapped, e.x < width / 2);
    },
  });
  // On a phone, a gesture that waits for a drag to fail waits for as long as the
  // finger lies still. So the drag stands beside the other two, not before them.
  const gesture = useSimultaneousGestures(sky, useExclusiveGestures(tap, long));

  const glow = useAnimatedStyle(() => ({ opacity: Math.min(1, press.get()) * 0.9, transform: [{ translateX: finger.get().x - 48 }, { translateY: finger.get().y - 48 }, { scale: 0.45 + press.get() * 0.55 }] }));

  return (
    <View style={{ width, height }}>
      <World width={width} height={height} level={level} light={light} time={time} tilt={tilt} me={me} them={them} gap={gap} reachMe={reachMe} reachThem={reachThem} hopMe={hopMe} hopThem={hopThem} pokes={pokes} rockets={rockets} page={page} onReady={onReady} />
      <Animated.View style={[s.glow, glow]} />
      <GestureDetector gesture={gesture}>
        <View style={StyleSheet.absoluteFill} accessible accessibilityRole="image" accessibilityLabel={them ? 'Your bay, with the two of you in it' : 'Your bay. The swim ring next to you is kept for someone'} accessibilityHint="Rest a finger here to reach out. Drag across the sky to change the hour." />
      </GestureDetector>
      {children}
    </View>
  );
});

const s = StyleSheet.create({
  glow: { position: 'absolute', width: 96, height: 96, borderRadius: 48, borderWidth: 2.5, borderColor: 'rgba(255,240,214,0.85)', backgroundColor: 'rgba(255,232,190,0.20)', pointerEvents: 'none' },
});
