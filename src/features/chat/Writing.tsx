/**
 * They are writing: a scrap of their paper looks out from behind the strip, with a pencil that has not made
 * up its mind. It never lies on the page itself. People write, stop and think, and each time the whole
 * conversation went up and down with it.
 */
import { memo, useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { cancelAnimation, Easing, useAnimatedProps, useAnimatedStyle, useSharedValue, withRepeat, withSpring, withTiming } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

import { Fibre, usePaper } from '@/paper/kit';
import type { CardName } from '@/paper/theme';
import { SPRING } from '@/theme';

const Line = Animated.createAnimatedComponent(Path);
const SCRIBBLE = 'M4 15C7 5 11 5 11 13C11 19 16 17 18 11C20 5 24 7 23 13C22 19 28 18 30 11C32 4 37 7 35 13C34 19 41 18 43 12C45 6 49 8 48 13C47 18 54 17 58 12';
const LONG = 116;
/** How tall the scrap is, and how much of it stays behind the strip. */
const TALL = 48;
const HID = 17;

export const Writing = memo(function Writing({ on, tone }: { on: boolean; tone: CardName }) {
  const t = usePaper();
  const c = t[tone];
  const p = useSharedValue(0);
  const pen = useSharedValue(0);
  useEffect(() => {
    if (on) {
      p.set(withSpring(1, SPRING.bouncy));
      pen.set(0);
      pen.set(withRepeat(withTiming(2, { duration: 2300, easing: Easing.inOut(Easing.quad) }), -1));
    } else {
      p.set(withTiming(0, { duration: 170, easing: Easing.in(Easing.quad) }, (done) => {
        'worklet';
        if (done) cancelAnimation(pen);
      }));
    }
  }, [on, p, pen]);
  const out = useAnimatedStyle(() => ({ opacity: p.get() > 0.02 ? 1 : 0, transform: [{ translateY: TALL * (1 - p.get()) }, { rotate: `${-1.6 + 5 * (1 - p.get())}deg` }] }));
  // Written, then rubbed out from the beginning.
  const line = useAnimatedProps(() => ({ strokeDashoffset: pen.get() <= 1 ? LONG * (1 - pen.get()) : -LONG * (pen.get() - 1) }));
  return (
    <Animated.View style={[s.scrap, { backgroundColor: c.bg, boxShadow: `0px 2px 5px rgba(${t.shade},${t.night ? 0.42 : 0.14})` }, out]} accessible={on} accessibilityElementsHidden={!on} importantForAccessibility={on ? 'yes' : 'no-hide-descendants'} accessibilityLabel="Writing">
      <View style={s.under}>
        <Fibre card strength={0.75} />
      </View>
      <Svg width={62} height={22}>
        <Line d={SCRIBBLE} animatedProps={line} stroke={c.ink} strokeOpacity={0.7} strokeWidth={2} strokeLinecap="round" fill="none" strokeDasharray={`${LONG} ${LONG}`} />
      </Svg>
    </Animated.View>
  );
});

const s = StyleSheet.create({
  // Next to the time under their last message, not on top of it.
  scrap: { position: 'absolute', left: 84, bottom: -HID, height: TALL, paddingHorizontal: 12, paddingTop: 6, borderRadius: 3, pointerEvents: 'none' },
  under: { ...StyleSheet.absoluteFill, overflow: 'hidden', borderRadius: 3, pointerEvents: 'none' },
});
