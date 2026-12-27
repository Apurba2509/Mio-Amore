/**
 * A surprise that is waiting: a small parcel in the couple's own marbled paper,
 * tied with their red thread. You may shake it. It tells you nothing.
 */
import { memo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withRepeat, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import Svg, { G, Path } from 'react-native-svg';

import { useMe, useSession, useThem } from '@/data';
import { buzz } from '@/feel';
import { Fibre, Ink, rest, usePaper } from '@/paper/kit';
import { Marble } from '@/paper/Marble';
import { inksOf } from '@/paper/recipe';
import { SPRING } from '@/theme';

const [W, H] = [148, 92];
const [X, Y] = [50, 44];
const BOW = `M${X} ${Y}c-6 -13 -23 -15 -25 -7c-2 8 13 11 25 7c12 4 27 1 25 -7c-2 -8 -19 -6 -25 7M${X} ${Y}c-4 7 -9 12 -17 16M${X} ${Y}c4 7 8 13 13 19`;

export const Parcel = memo(function Parcel({ from, big, unit, onPress }: { from: string; big: string; unit: string; onPress: () => void }) {
  const t = usePaper();
  const { couple } = useSession();
  const [one, other] = inksOf(useMe(), useThem());
  const r = useSharedValue(0);
  const x = useSharedValue(0);
  const a = useAnimatedStyle(() => ({ transform: [{ translateX: x.get() }, { rotate: `${-1.5 + r.get()}deg` }] }));
  const shake = () => {
    buzz('medium');
    r.set(withSequence(withTiming(-7, { duration: 70 }), withRepeat(withSequence(withTiming(7, { duration: 90 }), withTiming(-6, { duration: 90 })), 3), withSpring(0, SPRING.bouncy)));
    x.set(withSequence(withTiming(-4, { duration: 60 }), withRepeat(withSequence(withTiming(4, { duration: 80 }), withTiming(-4, { duration: 80 })), 3), withSpring(0, SPRING.bouncy)));
    setTimeout(() => buzz('light'), 260);
    setTimeout(() => buzz('light'), 430);
    onPress();
  };
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`A wrapped parcel from ${from}. It opens in ${big} ${unit}`} accessibilityHint="Shakes it" onPress={shake} style={s.place}>
      <Animated.View style={[s.box, rest(t, 2), a]}>
        <View style={s.paper}>
          <Marble seed={couple?.id ?? 'solo'} mine={one} theirs={other} width={W} height={H} scale={44} />
          {/* The folded edge catches a little light. */}
          <View style={s.edge} />
        </View>
        <Svg width={W} height={H} style={s.abs as never}>
          <G x={1.2} y={2}>
            <Path d={`M${X} 0V${H}M0 ${Y}H${W}${BOW}`} stroke="rgba(30,8,8,0.35)" strokeWidth={3.4} fill="none" strokeLinecap="round" />
          </G>
          <Path d={`M${X} 0V${H}M0 ${Y}H${W}${BOW}`} stroke="#C2374F" strokeWidth={2.8} fill="none" strokeLinecap="round" />
          <Path d={`M${X} 0V${H}M0 ${Y}H${W}`} stroke="rgba(255,230,220,0.35)" strokeWidth={0.8} strokeDasharray="2.5 3" fill="none" />
        </Svg>
        <View style={[s.tag, { backgroundColor: t.butter.bg }, rest(t, 1)]}>
          <View style={s.under}>
            <Fibre card strength={0.8} />
          </View>
          <Ink kind="h2" color={t.butter.ink} style={s.big}>
            {big}
          </Ink>
          <Ink kind="tiny" color={t.butter.ink}>
            {unit}
          </Ink>
        </View>
      </Animated.View>
    </Pressable>
  );
});

const s = StyleSheet.create({
  place: { width: W, height: H },
  box: { width: W, height: H, borderRadius: 5 },
  paper: { borderRadius: 5, overflow: 'hidden' },
  edge: { ...StyleSheet.absoluteFill, borderRadius: 5, borderTopWidth: 1.2, borderLeftWidth: 1, borderColor: 'rgba(255,255,255,0.35)', borderRightWidth: 0, borderBottomWidth: 0 },
  abs: { position: 'absolute', left: 0, top: 0 },
  under: { ...StyleSheet.absoluteFill, overflow: 'hidden', pointerEvents: 'none' },
  tag: { position: 'absolute', right: 10, bottom: 9, minWidth: 50, paddingHorizontal: 9, paddingTop: 3, paddingBottom: 5, alignItems: 'center', borderRadius: 3, transform: [{ rotate: '4deg' }] },
  big: { lineHeight: 25 },
});
