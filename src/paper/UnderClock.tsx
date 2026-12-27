/**
 * A strip of the page's own paper behind the clock and the battery. Whatever
 * scrolls goes under it, softly, instead of running through the numbers.
 */
import { useId } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { type SharedValue, useAnimatedStyle } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import { Fibre, usePaper } from './kit';

const SOFT = 12;

/** `from`: on a page that begins with a picture, the strip only comes when the paper has reached the top. */
export function UnderClock({ scroll, from = 0 }: { scroll?: SharedValue<number>; from?: number }) {
  const t = usePaper();
  const { top } = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const id = useId().replace(/\W/g, '');
  const come = useAnimatedStyle(() => ({ opacity: scroll ? Math.min(1, Math.max(0, (scroll.get() - from) / 24)) : 1 }));
  if (top < 8) return null;
  return (
    <Animated.View style={[s.all, { height: top + SOFT }, come]}>
      <View style={[s.strip, { height: top, backgroundColor: t.ground }]}>
        <Fibre />
      </View>
      <Svg width={width} height={SOFT}>
        <Defs>
          <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={t.ground} stopOpacity={1} />
            <Stop offset="1" stopColor={t.ground} stopOpacity={0} />
          </LinearGradient>
        </Defs>
        <Rect width={width} height={SOFT} fill={`url(#${id})`} />
      </Svg>
    </Animated.View>
  );
}

const s = StyleSheet.create({
  all: { position: 'absolute', left: 0, right: 0, top: 0, pointerEvents: 'none' },
  strip: { overflow: 'hidden' },
});
