/** Somebody on the map: their otter in a round paper frame, with a pin through it. */
import { memo, useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { cancelAnimation, useAnimatedStyle, useSharedValue, withRepeat, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Path } from 'react-native-svg';

import type { Someone } from '@/data';
import { usePaper } from '@/paper/kit';
import { Portrait } from '@/paper/portrait';

export const Pin = memo(function Pin({ who, thread, moving, old }: { who: Someone; thread: string; moving?: boolean; /** Not heard of for a while. */ old?: boolean }) {
  const t = usePaper();
  const y = useSharedValue(0);
  useEffect(() => {
    if (moving) y.set(withRepeat(withSequence(withTiming(1, { duration: 230 }), withTiming(0, { duration: 230 })), -1));
    else {
      cancelAnimation(y);
      y.set(withSpring(0));
    }
  }, [moving, y]);
  // On the way somewhere, it waddles.
  const a = useAnimatedStyle(() => ({ transform: [{ translateY: -4 * y.get() }, { rotate: `${(y.get() - 0.5) * (y.get() ? 7 : 0)}deg` }] }));
  return (
    <View style={[s.box, old && s.old]} collapsable={false}>
      <Animated.View style={[s.in, a]}>
        <Svg width={74} height={88} style={s.abs as never}>
          <Path d="M37 85L28 64H46Z" fill={thread} />
          <Circle cx={37} cy={37} r={34} fill={t.photo} stroke={thread} strokeWidth={3.4} strokeDasharray="7 4.4" strokeLinecap="round" />
        </Svg>
        <View style={s.face}>
          <Portrait cast={{ ...who.look, eyes: moving ? 'happy' : 'dot', mouth: 'w', blush: 1 }} size={62} crop="face" />
        </View>
      </Animated.View>
    </View>
  );
});

const s = StyleSheet.create({
  box: { width: 74, height: 88 },
  old: { opacity: 0.6 },
  in: { width: 74, height: 88 },
  abs: { position: 'absolute', left: 0, top: 0 },
  face: { position: 'absolute', left: 6, top: 6, width: 62, height: 62, borderRadius: 31, overflow: 'hidden' },
});
