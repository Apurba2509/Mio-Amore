/**
 * Picking a photo up off the page. It is the same print that lay there: it
 * lifts, straightens and comes closer, and when you let go or swipe it away it
 * falls back into its own place. It can be caught at any moment.
 */
import { Image } from 'expo-image';
import { useCallback, useEffect, useSyncExternalStore } from 'react';
import { BackHandler, StyleSheet, useWindowDimensions, View } from 'react-native';
import { GestureDetector, useExclusiveGestures, usePanGesture, useSimultaneousGestures, useTapGesture } from 'react-native-gesture-handler';
import Animated, { interpolate, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { feel } from '@/feel';

import { burst } from './Burst';
import { Ink, Keep, usePaper } from './kit';

export interface Lifted {
  source: number | { uri: string };
  caption?: string;
  /** Width by height of the picture itself. */
  ratio?: number;
  /** Where the print lies now, without its tilt. */
  from: { x: number; y: number; w: number; h: number };
  tilt: number;
  loved?: boolean;
  onLove?: (on: boolean) => void;
  /** It is back in its place: show the one on the page again. */
  onBack: () => void;
}

let held: (Lifted & { id: number; loved: boolean }) | undefined;
let nextId = 1;
const subs = new Set<() => void>();
const tell = () => subs.forEach((f) => f());
const subscribe = (f: () => void) => {
  subs.add(f);
  return () => subs.delete(f);
};
export const lift = (p: Lifted) => {
  held = { ...p, id: nextId++, loved: !!p.loved };
  feel.paper();
  tell();
};

const UP = { mass: 0.9, damping: 17, stiffness: 165 };
const DOWN = { mass: 0.8, damping: 20, stiffness: 210 };

function Held({ item }: { item: NonNullable<typeof held> }) {
  const t = usePaper();
  const { width, height } = useWindowDimensions();
  const ratio = item.ratio ?? 1;
  const w = Math.min(width - 44, 520, (height * 0.62) * ratio);
  const m = w * 0.055;
  const h = m * 2 + (w - m * 2) / ratio + (item.caption ? w * 0.17 : m * 1.6);
  const small = item.from.w / w;
  const [fx, fy] = [item.from.x + item.from.w / 2 - width / 2, item.from.y + (h * small) / 2 - height / 2];

  const p = useSharedValue(0);
  const x = useSharedValue(0);
  const y = useSharedValue(0);
  const gone = useCallback(() => {
    if (held?.id !== item.id) return;
    held = undefined;
    item.onBack();
    tell();
  }, [item]);
  const away = useCallback(() => {
    'worklet';
    x.set(withSpring(0, DOWN));
    y.set(withSpring(0, DOWN));
    p.set(withSpring(0, DOWN, (ok) => ok && scheduleOnRN(gone)));
  }, [gone, p, x, y]);
  useEffect(() => {
    p.set(withSpring(1, UP));
    const back = BackHandler.addEventListener('hardwareBackPress', () => {
      away();
      return true;
    });
    return () => back.remove();
  }, [away, p]);

  const love = useCallback((ax: number, ay: number) => {
    if (!held) return;
    held = { ...held, loved: true };
    item.onLove?.(true);
    feel.kiss();
    burst({ kind: 'hearts', x: ax, y: ay, n: 10 });
    tell();
  }, [item]);

  const drag = usePanGesture({
    minDistance: 6,
    onUpdate: (e) => {
      'worklet';
      x.set(e.translationX);
      y.set(e.translationY);
    },
    onDeactivate: (e) => {
      'worklet';
      if (Math.hypot(e.translationX, e.translationY) > 110 || Math.hypot(e.velocityX, e.velocityY) > 900) away();
      else {
        x.set(withSpring(0, UP));
        y.set(withSpring(0, UP));
      }
    },
  });
  const twice = useTapGesture({
    numberOfTaps: 2,
    maxDelay: 260,
    onDeactivate: (e) => {
      'worklet';
      if (!e.canceled) scheduleOnRN(love, e.absoluteX, e.absoluteY);
    },
  });
  const once = useTapGesture({
    onDeactivate: (e) => {
      'worklet';
      if (!e.canceled) away();
    },
  });
  const taps = useExclusiveGestures(twice, once);
  const gesture = useSimultaneousGestures(drag, taps);

  const shade = useAnimatedStyle(() => ({ opacity: Math.max(0, Math.min(1, p.get())) * interpolate(Math.hypot(x.get(), y.get()), [0, 260], [1, 0.35], 'clamp') }));
  const print = useAnimatedStyle(() => {
    const u = p.get();
    const far = Math.min(1, Math.hypot(x.get(), y.get()) / 420);
    return {
      transform: [
        { translateX: fx * (1 - u) + x.get() },
        { translateY: fy * (1 - u) + y.get() },
        { rotate: `${item.tilt * (1 - u) + x.get() * 0.03}deg` },
        { scale: small + (1 - small) * u * (1 - far * 0.35) },
      ],
    };
  });
  return (
    <GestureDetector gesture={gesture}>
      <View style={[StyleSheet.absoluteFill, s.middle]} accessibilityViewIsModal accessible accessibilityRole="image" accessibilityLabel={item.caption ? `Photo: ${item.caption}` : 'Photo'} accessibilityHint="Swipe away to put it back. Double tap to love it.">
        <Animated.View style={[StyleSheet.absoluteFill, s.shade, shade]} />
        <Animated.View style={[s.print, { width: w, height: h, padding: m, backgroundColor: t.photo }, print]}>
          <Image source={item.source} style={{ width: w - m * 2, height: (w - m * 2) / ratio, pointerEvents: 'none' }} contentFit="cover" />
          {item.caption ? (
            <Ink kind="handBig" color="#3A2422" center numberOfLines={1} adjustsFontSizeToFit style={s.caption}>
              {item.caption}
            </Ink>
          ) : null}
          {item.loved ? <Keep name="heart" size={w * 0.2} style={s.heart} /> : null}
        </Animated.View>
      </View>
    </GestureDetector>
  );
}

export function LiftLayer() {
  const item = useSyncExternalStore(subscribe, () => held, () => held);
  return item ? <Held key={item.id} item={item} /> : null;
}

const s = StyleSheet.create({
  middle: { alignItems: 'center', justifyContent: 'center' },
  shade: { backgroundColor: 'rgba(24,12,10,0.86)' },
  print: { borderRadius: 3, boxShadow: '0px 18px 44px rgba(0,0,0,0.45)' },
  caption: { marginTop: 8 },
  heart: { position: 'absolute', right: '-5%', bottom: '-3%', transform: [{ rotate: '12deg' }] },
});
