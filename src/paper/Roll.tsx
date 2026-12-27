/** What lies on a sheet and may be longer than the screen. */
import { type ReactNode, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedScrollHandler, useAnimatedStyle, useSharedValue } from 'react-native-reanimated';

import { Thread } from './kit';

/**
 * `foot` is always in sight, below what can be scrolled: on a small phone nobody should have to look
 * for the button. As long as something is hidden below, it goes under a seam, as on the dock.
 */
export function Roll({ children, foot, gap = 16 }: { children: ReactNode; foot?: ReactNode; gap?: number }) {
  const [w, setW] = useState(0);
  const y = useSharedValue(0);
  const seen = useSharedValue(0);
  const all = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler((e) => {
    y.set(e.contentOffset.y);
  });
  const seam = useAnimatedStyle(() => ({ opacity: Math.max(0, Math.min(1, (all.get() - seen.get() - y.get() - 8) / 24)) }));
  return (
    <>
      <View style={s.out}>
        <Animated.ScrollView
          onScroll={onScroll}
          scrollEventThrottle={16}
          onLayout={(e) => {
            seen.set(e.nativeEvent.layout.height);
            setW(e.nativeEvent.layout.width);
          }}
          onContentSizeChange={(_, h) => all.set(h)}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[s.in, { gap }]}>
          {children}
        </Animated.ScrollView>
        <Animated.View pointerEvents="none" style={[s.seam, seam]}>
          <Thread width={w} />
        </Animated.View>
      </View>
      {foot ? <View style={s.foot}>{foot}</View> : null}
    </>
  );
}

const s = StyleSheet.create({
  // Out to the edges of the sheet, so nothing that throws a shadow is cut off.
  out: { flexShrink: 1, marginHorizontal: -22 },
  in: { paddingHorizontal: 22, paddingBottom: 22 },
  seam: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  foot: { gap: 12, paddingTop: 14, paddingBottom: 6 },
});
