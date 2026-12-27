/** Pompoms dropped into seven glass tubes. */
import { memo, useEffect } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Defs, Path, RadialGradient, Stop } from 'react-native-svg';

import { buzz } from '@/feel';
import { Fibre, rest, usePaper } from '@/paper/kit';

import { COLS, Four, ROWS } from '../rules';

/** Forty short ends of wool, tied in the middle. */
const FLUFF = Array.from({ length: 40 }, (_, i) => {
  const a = i * 2.39996;
  const r = 17.4 + ((i * 7) % 5) * 0.75;
  return `M${(Math.cos(a) * 10).toFixed(1)} ${(Math.sin(a) * 10).toFixed(1)}L${(Math.cos(a + 0.12) * r).toFixed(1)} ${(Math.sin(a + 0.12) * r).toFixed(1)}`;
}).join('');
export const Pom = memo(function Pom({ size, color, id }: { size: number; color: string; id: string }) {
  return (
    <Svg width={size} height={size} viewBox="-22 -22 44 44">
      <Defs>
        <RadialGradient id={id} cx="38%" cy="30%" r="75%">
          <Stop offset="0" stopColor="#FFFFFF" stopOpacity={0.42} />
          <Stop offset="0.55" stopColor="#FFFFFF" stopOpacity={0} />
          <Stop offset="1" stopColor="#1A0A08" stopOpacity={0.36} />
        </RadialGradient>
      </Defs>
      <Path d={FLUFF} stroke={color} strokeWidth={3.4} strokeLinecap="round" />
      <Circle r={17} fill={color} />
      <Path d={FLUFF} stroke="#FFFFFF" strokeOpacity={0.13} strokeWidth={1.1} strokeLinecap="round" transform="rotate(20)" />
      <Circle r={18.6} fill={`url(#${id})`} />
    </Svg>
  );
});

function Ball({ x, y, size, color, id, fresh, win }: { x: number; y: number; size: number; color: string; id: string; fresh: boolean; win: boolean }) {
  const drop = useSharedValue(fresh ? -y - size : 0);
  const pulse = useSharedValue(1);
  useEffect(() => {
    if (!fresh) return;
    drop.set(withSpring(0, { mass: 1, damping: 11, stiffness: 130 }));
    const t = setTimeout(() => buzz('medium'), 330);
    return () => clearTimeout(t);
  }, [drop, fresh]);
  useEffect(() => {
    if (win) pulse.set(withDelay(500, withRepeat(withSequence(withTiming(1.16, { duration: 420 }), withTiming(1, { duration: 420 })), -1)));
  }, [pulse, win]);
  const a = useAnimatedStyle(() => ({ transform: [{ translateY: drop.get() }, { scale: pulse.get() }] }));
  return (
    <Animated.View style={[{ position: 'absolute', left: x, top: y }, a]}>
      <Pom size={size} color={color} id={id} />
    </Animated.View>
  );
}

export const FourBoard = memo(function FourBoard({ f, width, colours, mine, onPlay }: { f: Four; width: number; colours: Record<string, string>; mine: boolean; onPlay: (col: number) => void }) {
  const t = usePaper();
  const pad = 10;
  const c = (width - pad * 2) / COLS;
  const h = c * ROWS + 26;
  const line = new Set(f.line?.map(([x, y]) => `${x}:${y}`));
  return (
    <View style={[s.shelf, { width, height: h + 24, backgroundColor: t.night ? '#4A3428' : '#C99F6C' }, rest(t, 2)]}>
      <View style={s.under}>
        <Fibre card strength={1} />
      </View>
      {Array.from({ length: COLS }, (_, x) => (
        <Pressable
          key={x}
          accessibilityRole="button"
          accessibilityLabel={`Tube ${x + 1}, ${f.cols[x].length} of ${ROWS}`}
          disabled={!mine}
          onPressIn={() => buzz('tick')}
          onPress={() => onPlay(x)}
          style={({ pressed }) => [s.tube, { left: pad + x * c + 2.5, width: c - 5, height: h, backgroundColor: t.night ? 'rgba(20,12,12,0.55)' : 'rgba(255,250,240,0.55)', borderColor: t.night ? 'rgba(255,240,220,0.22)' : 'rgba(255,255,255,0.8)' }, pressed && s.lit]}
        />
      ))}
      <View style={[StyleSheet.absoluteFill, s.none]}>
        {f.cols.flatMap((col, x) => col.map((by, y) => <Ball key={`${x}:${y}`} id={`p${x}${y}`} x={pad + x * c + 3} y={12 + h - 6 - (y + 1) * c} size={c - 6} color={colours[by]} fresh={f.last?.[0] === x && f.last[1] === y} win={line.has(`${x}:${y}`)} />))}
      </View>
      {/* A shine on the glass, over the wool. */}
      <View style={[StyleSheet.absoluteFill, s.none]}>
        {Array.from({ length: COLS }, (_, x) => <View key={x} style={{ position: 'absolute', left: pad + x * c + 7, top: 20, width: 3, height: h * 0.6, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.22)' }} />)}
      </View>
    </View>
  );
});

const s = StyleSheet.create({
  shelf: { borderRadius: 6, overflow: 'hidden' },
  under: { ...StyleSheet.absoluteFill, pointerEvents: 'none' },
  tube: { position: 'absolute', top: 12, borderBottomLeftRadius: 18, borderBottomRightRadius: 18, borderTopLeftRadius: 5, borderTopRightRadius: 5, borderWidth: 1.4 },
  lit: { backgroundColor: 'rgba(255,240,210,0.35)' },
  none: { pointerEvents: 'none' },
});
