/** On or off: a button that is pushed through its buttonhole from one end to the other, and turns on the way. */
import { useId } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { interpolate, useAnimatedStyle, useDerivedValue, withSpring } from 'react-native-reanimated';
import Svg, { Circle, Defs, G, Path, RadialGradient, Stop } from 'react-native-svg';

import { feel } from '@/feel';

import { Ink, usePaper } from './kit';

const W = 62;
const H = 34;
const B = 30;
const GO = W - B;

/** Four holes, and the thread that holds it. */
function Knob({ colour, thread }: { colour: string; thread: string }) {
  const id = useId().replace(/\W/g, '');
  return (
    <Svg width={B} height={B} viewBox="0 0 30 30">
      <Defs>
        <RadialGradient id={id} cx="36%" cy="28%" r="80%">
          <Stop offset="0" stopColor="#FFFFFF" stopOpacity={0.42} />
          <Stop offset="0.55" stopColor="#FFFFFF" stopOpacity={0} />
          <Stop offset="1" stopColor="#1A0A08" stopOpacity={0.4} />
        </RadialGradient>
      </Defs>
      <Circle cx={15} cy={15} r={14} fill={colour} />
      <Circle cx={15} cy={15} r={14} fill={`url(#${id})`} />
      <Circle cx={15} cy={15} r={10} fill="none" stroke="#1A0A08" strokeOpacity={0.26} strokeWidth={1.6} />
      <Circle cx={15} cy={15.7} r={10} fill="none" stroke="#FFFFFF" strokeOpacity={0.28} strokeWidth={0.9} />
      <G fill="#1A0A08" fillOpacity={0.66}>
        {[[12, 12], [18, 12], [12, 18], [18, 18]].map(([x, y]) => <Circle key={`${x}${y}`} cx={x} cy={y} r={1.7} />)}
      </G>
      <Path d="M12 12L18 18M18 12L12 18" stroke={thread} strokeWidth={1.5} strokeLinecap="round" />
    </Svg>
  );
}

export function Sewn({ label, note, on, onChange }: { label: string; note?: string; on: boolean; onChange: (on: boolean) => void }) {
  const t = usePaper();
  const p = useDerivedValue(() => withSpring(on ? 1 : 0, { mass: 0.7, damping: 13, stiffness: 190 }));
  const slide = useAnimatedStyle(() => ({ transform: [{ translateX: GO * p.get() }, { rotate: `${interpolate(p.get(), [0, 1], [0, 270])}deg` }, { scale: interpolate(p.get(), [0, 0.5, 1], [1, 0.9, 1]) }] }));
  const lit = useAnimatedStyle(() => ({ opacity: Math.min(1, Math.max(0, p.get())) }));
  const hole = `M9 ${H / 2 - 5}H${W - 9}A5 5 0 0 1 ${W - 9} ${H / 2 + 5}H9A5 5 0 0 1 9 ${H / 2 - 5}Z`;
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityState={{ checked: on }}
      onPress={() => {
        feel.tick();
        onChange(!on);
      }}
      style={s.row}>
      <View style={s.words}>
        <Ink kind="bold">{label}</Ink>
        {note ? (
          <Ink kind="small" faint>
            {note}
          </Ink>
        ) : null}
      </View>
      <View style={s.slot}>
        <Svg width={W} height={H} style={s.abs as never}>
          <Path d={hole} fill={`rgba(${t.shade},${t.night ? 0.55 : 0.2})`} />
          <Path d={hole} fill="none" stroke={t.line} strokeWidth={2.4} strokeDasharray="2.4 2.2" />
        </Svg>
        <Animated.View style={[s.abs, lit]}>
          <Svg width={W} height={H}>
            <Path d={hole} fill="none" stroke={t.thread} strokeWidth={2.6} strokeDasharray="2.4 2.2" />
          </Svg>
        </Animated.View>
        <Animated.View style={[s.knob, { boxShadow: `${t.lean}px 2.5px 4px rgba(${t.shade},${t.night ? 0.6 : 0.34})` }, slide]}>
          <Knob colour={t.night ? '#8D7566' : '#C3AC98'} thread={t.ground} />
          <Animated.View style={[s.abs, lit]}>
            <Knob colour={t.cherry} thread={t.onCherry} />
          </Animated.View>
        </Animated.View>
      </View>
    </Pressable>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 16, minHeight: 44 },
  words: { flex: 1 },
  slot: { width: W, height: H, justifyContent: 'center' },
  abs: { position: 'absolute', left: 0, top: 0 },
  knob: { width: B, height: B, borderRadius: B / 2, marginTop: 0 },
});
