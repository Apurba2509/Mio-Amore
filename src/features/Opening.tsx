/**
 * From the opening picture into the app without a cut. The paper of the opening
 * picture is the paper of the page: once the bay is painted, the sheet slides
 * down, its torn edge comes to rest exactly where the sea runs out, and the two
 * of them are in the water.
 */
import { Image } from 'expo-image';
import * as SplashScreen from 'expo-splash-screen';
import { memo, useEffect } from 'react';
import { StyleSheet, useColorScheme, View } from 'react-native';
import Animated, { Easing, Extrapolation, interpolate, interpolateColor, type SharedValue, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { SPLASH } from '@/config/brand';
import { Fibre } from '@/paper/kit';
import type { Light } from '@/scene/light';
import { type Page, StillEdge } from '@/scene/Shoreline';

// Underneath lies the same picture, so the native one may simply go.
SplashScreen.setOptions({ fade: true, duration: 120 });

const PICTURE = { light: require('#/assets/splash-icon.png'), dark: require('#/assets/splash-icon-dark.png') };
/** The same size as in app.config.ts, so nothing jumps. */
const SIZE = 200;

/** It plays once each time the app is started, on Home and on the first page. But whoever comes out of the house has seen it. */
export const played = { home: false, start: false };

export const Opening = memo(function Opening({ width, height, to, ready, time, light, page, onOpen, onDone }: {
  width: number;
  height: number;
  /** Where the top of the page is, once it has come to rest. */
  to: number;
  /** The scene behind is painted. */
  ready: boolean;
  time: SharedValue<number>;
  light: Light;
  page: Page;
  onOpen: () => void;
  onDone: () => void;
}) {
  const scheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  const still = useReducedMotion();
  const p = useSharedValue(0);
  const gone = useSharedValue(0);

  useEffect(() => {
    if (!ready) return;
    // One breath, so the scene is really on the glass before it is uncovered.
    const t = setTimeout(() => {
      onOpen();
      const away = withTiming(1, { duration: 280 }, (ok) => ok && scheduleOnRN(onDone));
      if (still) {
        gone.set(away);
        return;
      }
      p.set(withTiming(1, { duration: 920, easing: Easing.bezier(0.62, 0.02, 0.16, 1) }));
      gone.set(withDelay(900, away));
    }, 90);
    return () => clearTimeout(t);
  }, [gone, onDone, onOpen, p, ready, still]);

  const sheet = useAnimatedStyle(() => ({ opacity: 1 - gone.get(), transform: [{ translateY: p.get() * to }] }));
  const colour = useAnimatedStyle(() => ({ backgroundColor: interpolateColor(p.get(), [0, 0.35], [SPLASH[scheme], page.ground]) }));
  const tooth = useAnimatedStyle(() => ({ opacity: interpolate(p.get(), [0, 0.3], [0, 1], Extrapolation.CLAMP) }));
  const picture = useAnimatedStyle(() => ({ opacity: Math.min(1 - gone.get(), interpolate(p.get(), [0.04, 0.36], [1, 0], Extrapolation.CLAMP)), transform: [{ scale: 1 + 0.10 * p.get() }] }));

  return (
    <View style={[StyleSheet.absoluteFill, s.over]} onLayout={() => void SplashScreen.hideAsync()}>
      <Animated.View style={[StyleSheet.absoluteFill, sheet]}>
        <StillEdge width={width} time={time} light={light} page={page} />
        <Animated.View style={[StyleSheet.absoluteFill, colour]} />
        <Animated.View style={[StyleSheet.absoluteFill, tooth]}>
          <Fibre />
        </Animated.View>
      </Animated.View>
      <Animated.View style={[{ position: 'absolute', left: (width - SIZE) / 2, top: (height - SIZE) / 2 }, picture]}>
        <Image source={PICTURE[scheme]} style={{ width: SIZE, height: SIZE }} contentFit="contain" />
      </Animated.View>
    </View>
  );
});

const s = StyleSheet.create({ over: { zIndex: 9, overflow: 'hidden' } });
