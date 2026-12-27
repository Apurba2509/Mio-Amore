/** An envelope with a wax seal. It can be opened, slowly, once. */
import { type ReactNode, useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { interpolate, type SharedValue, useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import Svg, { Circle, Defs, G, Path, RadialGradient, Stop } from 'react-native-svg';

import { Fibre, usePaper } from '@/paper/kit';
import { Mark } from '@/paper/Plate';
import type { CardName } from '@/paper/theme';

export const PAPERS: CardName[] = ['cream', 'blush', 'butter', 'sage', 'marina'];
export const WAX = [
  { name: 'Cherry', c: '#B0223C', d: '#7E1429' },
  { name: 'Gold', c: '#C08A2E', d: '#86591A' },
  { name: 'Night', c: '#3A3038', d: '#1E171C' },
  { name: 'Sea', c: '#2F6E88', d: '#1C4659' },
  { name: 'Olive', c: '#5F7A4B', d: '#3D5230' },
];

/** Pressed by hand: never quite round. */
const BLOB = 'M50 6C64 3 74 10 82 18C92 27 97 38 94 51C96 64 89 76 79 84C70 94 57 95 47 93C34 96 23 88 15 78C6 69 3 57 6 45C5 32 13 21 23 14C31 7 41 4 50 6Z';
export function Wax({ size, seal }: { size: number; seal: number }) {
  const w = WAX[seal % WAX.length];
  const id = `wax${seal}`;
  return (
    <View style={{ width: size, height: size }}>
      <Svg width={size} height={size} viewBox="0 0 100 100" style={s.abs as never}>
        <Defs>
          <RadialGradient id={id} cx="36%" cy="28%" r="80%">
            <Stop offset="0" stopColor="#FFFFFF" stopOpacity={0.38} />
            <Stop offset="0.5" stopColor="#FFFFFF" stopOpacity={0} />
            <Stop offset="1" stopColor="#000000" stopOpacity={0.3} />
          </RadialGradient>
        </Defs>
        <G x={1.5} y={4}>
          <Path d={BLOB} fill="rgba(40,14,10,0.35)" />
        </G>
        <Path d={BLOB} fill={w.c} />
        <Path d={BLOB} fill={`url(#${id})`} />
        <Circle cx={50} cy={50} r={33} fill={w.d} fillOpacity={0.55} />
        <Circle cx={50} cy={50} r={33} fill="none" stroke="#FFFFFF" strokeOpacity={0.16} strokeWidth={2} />
      </Svg>
      <View style={s.mark}>
        <Mark size={size * 0.5} hole={w.d} colour={w.c} />
      </View>
    </View>
  );
}

/** What is written on a letter, seen from too far away to read it. */
export const Lines = () => [0.2, 0.36, 0.52].map((y) => <View key={y} style={{ position: 'absolute', left: '9%', right: y > 0.5 ? '42%' : '12%', top: `${y * 100}%`, height: 1.4, backgroundColor: '#C9B49E' }} />);

/** Where the letter lies in its envelope, in parts of the envelope, when it is `out` so far. */
export const letterIn = (w: number, h: number, out: number) => ({ x: w * 0.05, y: h * (0.07 - out * 0.86), w: w * 0.9, h: h * 0.9 });

/**
 * `open` 0 sealed, 1 the flap is up. The letter inside rises with `out`, and with `fall` the
 * envelope sinks away and leaves the letter where it is.
 * Without shared values it simply lies there, sealed or opened.
 */
export function Envelope({ width, paper, seal, opened, open, out, fall, children }: { width: number; paper: number; seal: number; opened?: boolean; open?: SharedValue<number>; out?: SharedValue<number>; fall?: SharedValue<number>; /** What looks out of it. */ children?: ReactNode }) {
  const t = usePaper();
  const c = t[PAPERS[paper % PAPERS.length]];
  const h = Math.round(width * 0.66);
  const none = useSharedValue(opened ? 1 : 0);
  useEffect(() => none.set(opened ? 1 : 0), [none, opened]);
  const p = open ?? none;
  const flap = `M0 0H${width}L${width * 0.55} ${h * 0.56}Q${width / 2} ${h * 0.62} ${width * 0.45} ${h * 0.56}Z`;
  const at = letterIn(width, h, 0);
  const up = useAnimatedStyle(() => {
    const f = fall ? fall.get() : 0;
    return { zIndex: p.get() > 0.5 ? 0 : 3, opacity: 1 - f, transform: [{ translateY: f * h * 0.8 }, { perspective: 900 }, { rotateX: `${p.get() * 180}deg` }] };
  });
  const sink = useAnimatedStyle(() => {
    const f = fall ? fall.get() : 0;
    return { opacity: 1 - f, transform: [{ translateY: f * h * 0.8 }] };
  });
  const wax = useAnimatedStyle(() => ({ opacity: interpolate(p.get(), [0, 0.12], [1, 0], 'clamp'), transform: [{ scale: interpolate(p.get(), [0, 0.12], [1, 1.25], 'clamp') }] }));
  const letter = useAnimatedStyle(() => ({ opacity: p.get() > 0.04 ? 1 : 0, transform: [{ translateY: -(out ? out.get() : p.get() * 0.22) * h * 0.86 }] }));
  const shade = `rgba(${t.shade},${t.night ? 0.42 : 0.2})`;
  return (
    <View style={{ width, height: h }}>
      <Animated.View style={[s.abs, { width, height: h, backgroundColor: c.line, borderRadius: 3, boxShadow: `0px 4px 10px ${shade}` }, sink]} />
      <Animated.View style={[s.abs, s.flap, up]}>
        <Svg width={width} height={h * 0.64}>
          <Path d={flap} fill={c.bg} stroke={c.line} strokeWidth={1.4} />
        </Svg>
      </Animated.View>
      <Animated.View style={[s.letter, { left: at.x, width: at.w, height: at.h, top: at.y, backgroundColor: t.cream.bg }, letter]}>
        <Lines />
        {children}
      </Animated.View>
      <Animated.View style={[s.abs, s.front, sink]}>
        <Svg width={width} height={h}>
          <Path d={`M0 4L${width * 0.46} ${h * 0.56}Q${width / 2} ${h * 0.6} ${width * 0.54} ${h * 0.56}L${width} 4V${h - 3}Q${width} ${h} ${width - 3} ${h}H3Q0 ${h} 0 ${h - 3}Z`} fill={c.bg} />
          <Path d={`M2 ${h - 2}L${width * 0.42} ${h * 0.54}M${width - 2} ${h - 2}L${width * 0.58} ${h * 0.54}`} stroke={c.line} strokeWidth={1.4} />
        </Svg>
        <View style={[StyleSheet.absoluteFill, s.under]}>
          <Fibre card strength={0.6} />
        </View>
      </Animated.View>
      <Animated.View style={[s.wax, { left: width / 2 - width * 0.13, top: h * 0.56 - width * 0.13 }, wax]}>
        <Wax size={width * 0.26} seal={seal} />
      </Animated.View>
    </View>
  );
}

const s = StyleSheet.create({
  abs: { position: 'absolute', left: 0, top: 0 },
  mark: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  flap: { transformOrigin: 'top' },
  letter: { position: 'absolute', zIndex: 1, borderRadius: 2, boxShadow: '0px 1px 3px rgba(60,30,20,0.25)' },
  front: { zIndex: 2, pointerEvents: 'none' },
  under: { overflow: 'hidden', borderRadius: 3 },
  wax: { position: 'absolute', zIndex: 4 },
});
