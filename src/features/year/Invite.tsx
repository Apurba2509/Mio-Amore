/** Lies on Home in the last two weeks of December and the first two of January: your year is ready to be looked at. */
import { memo, useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { cancelAnimation, Easing, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Defs, Path, RadialGradient, Rect, Stop } from 'react-native-svg';

import { enter } from '@/lib/enter';
import { Fibre, Ink, Press, rest, usePaper } from '@/paper/kit';
import { useAwake } from '@/scene/clock';

import { Book } from './Book';

const DUST = Array.from({ length: 26 }, (_, i) => ({ x: ((i * 61) % 100) / 100, y: ((i * 37 + 13) % 100) / 100, r: 0.7 + ((i * 29) % 10) / 9, o: 0.35 + ((i * 17) % 10) / 18 }));
const LONG = 'M-6 13C40 4 80 21 126 12C168 3 214 20 262 11C300 5 330 15 420 10';

export const Invite = memo(function Invite({ year, them }: { year: number; them: string }) {
  const t = usePaper();
  const awake = useAwake();
  // The book moves now and then, as if something in it wanted to get out.
  const p = useSharedValue(0);
  useEffect(() => {
    if (!awake) return cancelAnimation(p);
    const go = (to: number, duration: number) => withTiming(to, { duration, easing: Easing.inOut(Easing.quad) });
    p.set(0);
    p.set(withDelay(900, withRepeat(withSequence(go(1, 120), go(-1, 150), go(0.7, 140), go(-0.5, 130), go(0, 160), withDelay(3400, go(0, 10))), -1)));
    return () => cancelAnimation(p);
  }, [awake, p]);
  const wob = useAnimatedStyle(() => ({ transform: [{ rotate: `${-5 + p.get() * 4.5}deg` }, { translateY: -Math.abs(p.get()) * 5 }] }));
  return (
    <Press label={`Our ${year}. Your year as a little show`} onPress={() => enter(`/year?y=${year}`)} style={[s.card, rest(t, 2)]}>
      <View style={s.under}>
        <Svg width="100%" height="100%" preserveAspectRatio="none">
          <Defs>
            <RadialGradient id="g" cx="24%" cy="46%" r="62%">
              <Stop offset="0" stopColor="#5B7F96" stopOpacity={0.75} />
              <Stop offset="1" stopColor="#152B3C" stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Rect width="100%" height="100%" fill="#152B3C" />
          <Rect width="100%" height="100%" fill="url(#g)" />
          {DUST.map((d, i) => <Circle key={i} cx={`${d.x * 100}%`} cy={`${d.y * 100}%`} r={d.r} fill="#F1CE86" fillOpacity={d.o} />)}
        </Svg>
        <Fibre card strength={0.8} />
      </View>
      <View style={s.row}>
        <Animated.View style={wob}>
          <Book year={year} w={92} />
        </Animated.View>
        <View style={s.words}>
          <Ink kind="h1" color="#FFF3DF">
            Our {year}
          </Ink>
          <Ink color="#D5E0E8">Every kiss, every word, every game of it. Best seen together with {them}.</Ink>
        </View>
      </View>
      <View style={s.foot}>
        <Svg width="100%" height={24} viewBox="0 0 330 24" preserveAspectRatio="xMidYMid slice">
          <Path d={LONG} stroke="#E4506A" strokeWidth={2.6} strokeDasharray="9 6.5" strokeLinecap="round" fill="none" />
        </Svg>
      </View>
      <View style={s.play}>
        <Ink kind="h3" color="#4A2A0C">
          Watch it
        </Ink>
        <Svg width={13} height={14} viewBox="0 0 13 14">
          <Path d="M1.5 1.6Q1.5 0.4 2.6 1L11.4 6.1Q12.4 6.8 11.4 7.5L2.6 12.9Q1.5 13.5 1.5 12.3Z" fill="#4A2A0C" />
        </Svg>
      </View>
    </Press>
  );
});

const s = StyleSheet.create({
  card: { marginHorizontal: 22, borderRadius: 5, paddingTop: 22, paddingBottom: 18, paddingHorizontal: 20 },
  under: { ...StyleSheet.absoluteFill, borderRadius: 5, overflow: 'hidden', pointerEvents: 'none' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 22 },
  words: { flex: 1, gap: 4 },
  foot: { height: 24, marginHorizontal: -20, marginTop: 14, overflow: 'hidden' },
  play: { position: 'absolute', right: 20, bottom: 14, flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#F1CE86', borderRadius: 3, paddingHorizontal: 16, paddingTop: 7, paddingBottom: 9, transform: [{ rotate: '-1.4deg' }], boxShadow: '0px 4px 10px rgba(4,14,22,0.5)' },
});
