/** Twenty-five patches and one thread each. */
import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, { useAnimatedProps, useAnimatedStyle, useSharedValue, withDelay, withSpring, withTiming } from 'react-native-reanimated';
import Svg, { Circle, G, Path, Rect } from 'react-native-svg';
import { scheduleOnRN } from 'react-native-worklets';

import { buzz, play as sound } from '@/feel';
import { Fibre, rest, usePaper } from '@/paper/kit';
import { SPRING } from '@/theme';

import { edgesOf, LYING, QUILT, Quilt } from '../rules';
import { HEART } from '../shapes';

const Line = Animated.createAnimatedComponent(Path);
/** A thread goes in and out of the cloth, it does not appear. */
function Sewn({ x0, y0, x1, y1, color, fresh }: { x0: number; y0: number; x1: number; y1: number; color: string; fresh: boolean }) {
  const len = Math.hypot(x1 - x0, y1 - y0);
  const p = useSharedValue(fresh ? 0 : 1);
  useEffect(() => {
    p.set(withTiming(1, { duration: 360 }));
  }, [p]);
  const a = useAnimatedProps(() => ({ d: `M${x0} ${y0}L${x0 + (x1 - x0) * p.get()} ${y0 + (y1 - y0) * p.get()}` }));
  return <Line animatedProps={a} stroke={color} strokeWidth={5} strokeLinecap="round" strokeDasharray={`${len / 6} ${len / 9}`} fill="none" />;
}

/** Once the last thread is through, the patch lies down between the four. */
const Patch = memo(function Patch({ i, x, y, size, color, fresh }: { i: number; x: number; y: number; size: number; color: string; fresh: boolean }) {
  const p = useSharedValue(fresh ? 0 : 1);
  useEffect(() => {
    if (!fresh) return;
    p.set(withDelay(320, withSpring(1, SPRING.bouncy)));
    const f = setTimeout(() => {
      buzz('success');
      sound('scoop', 0.4);
    }, 330);
    return () => clearTimeout(f);
  }, [fresh, p]);
  const a = useAnimatedStyle(() => ({ opacity: Math.min(1, p.get() * 2.4), transform: [{ scale: 0.45 + 0.55 * p.get() }, { rotate: `${(1 - p.get()) * (i % 2 ? 16 : -16)}deg` }] }));
  return (
    <Animated.View style={[{ position: 'absolute', left: x, top: y, width: size, height: size }, a]}>
      <Svg width={size} height={size}>
        <Rect width={size} height={size} rx={3} fill={color} fillOpacity={0.86} />
        {/* The weave of the cloth, turned with every patch. */}
        <Path d={[0.2, 0.4, 0.6, 0.8].map((u) => (i % 2 ? `M4 ${u * size}H${size - 4}` : `M${u * size} 4V${size - 4}`)).join('')} stroke="#FFFFFF" strokeOpacity={0.3} strokeWidth={2} strokeDasharray="5 4" />
        <Path d={HEART} fill="#FFFFFF" fillOpacity={0.85} transform={`translate(${size / 2} ${size / 2}) scale(${(size + 10) / 62})`} />
      </Svg>
    </Animated.View>
  );
});

export const QuiltBoard = memo(function QuiltBoard({ q, width, colours, me, mine, onPlay }: { q: Quilt; width: number; colours: Record<string, string>; /** The colour of my own thread. */ me: string; mine: boolean; onPlay: (edge: number) => void }) {
  const t = usePaper();
  const pad = 20;
  const c = (width - pad * 2) / QUILT;
  const at = useMemo(() => (e: number) => {
    if (e < LYING) {
      const [x, y] = [e % QUILT, Math.floor(e / QUILT)];
      return [pad + x * c, pad + y * c, pad + (x + 1) * c, pad + y * c];
    }
    const k = e - LYING;
    const [x, y] = [k % (QUILT + 1), Math.floor(k / (QUILT + 1))];
    return [pad + x * c, pad + y * c, pad + x * c, pad + (y + 1) * c];
  }, [c]);
  /** The thread closest to the finger that is still free. */
  const near = (x: number, y: number) => {
    let best = { e: -1, d: c * 0.62 };
    for (let i = 0; i < LYING * 2; i++) {
      if (q.sewn.has(i)) continue;
      const [x0, y0, x1, y1] = at(i);
      const u = Math.max(0.12, Math.min(0.88, ((x - x0) * (x1 - x0) + (y - y0) * (y1 - y0)) / (c * c)));
      const d = Math.hypot(x - x0 - (x1 - x0) * u, y - y0 - (y1 - y0) * u);
      if (d < best.d) best = { e: i, d };
    }
    return best.e;
  };
  // Under a finger one sees little. So the thread is shown first, one can slide to another, and it is sewn when the finger lifts.
  const [aim, setAim] = useState(-1);
  const last = useRef(-1);
  const look = (x: number, y: number) => {
    const e = near(x, y);
    if (e === last.current) return;
    last.current = e;
    setAim(e);
    if (e >= 0) buzz('tick');
  };
  const sew = (ok: boolean) => {
    const e = last.current;
    last.current = -1;
    setAim(-1);
    if (ok && e >= 0) onPlay(e);
  };
  const touch = usePanGesture({
    minDistance: 0,
    maxPointers: 1,
    enabled: mine,
    onBegin: (e) => {
      'worklet';
      scheduleOnRN(look, e.x, e.y);
    },
    onUpdate: (e) => {
      'worklet';
      scheduleOnRN(look, e.x, e.y);
    },
    onFinalize: (e) => {
      'worklet';
      // Pulled off the cloth: changed my mind.
      scheduleOnRN(sew, e.x > -14 && e.y > -14 && e.x < width + 14 && e.y < width + 14);
    },
  });
  return (
    <GestureDetector gesture={touch}>
    <View accessible accessibilityLabel={`The quilt. ${q.patches.filter(Boolean).length} of 25 patches are sewn`} style={[s.cloth, { width, height: width, backgroundColor: t.cream.bg }, rest(t, 2)]}>
      <View style={s.under}>
        <Fibre card strength={0.9} />
      </View>
      {q.patches.map((by, i) => (by ? <Patch key={i} i={i} x={pad + (i % QUILT) * c + 5} y={pad + Math.floor(i / QUILT) * c + 5} size={c - 10} color={colours[by]} fresh={q.last !== undefined && edgesOf(i).includes(q.last)} /> : null))}
      <Svg width={width} height={width} style={s.none}>
        {Array.from({ length: LYING * 2 }, (_, e) => {
          if (q.sewn.has(e)) return null;
          const [x0, y0, x1, y1] = at(e);
          return <Path key={e} d={`M${x0} ${y0}L${x1} ${y1}`} stroke={t.cream.line} strokeWidth={2} strokeDasharray="2 6" strokeLinecap="round" />;
        })}
        {aim >= 0 ? <Path d={`M${at(aim)[0]} ${at(aim)[1]}L${at(aim)[2]} ${at(aim)[3]}`} stroke={me} strokeOpacity={0.5} strokeWidth={7} strokeLinecap="round" /> : null}
        {[...q.sewn].map(([e, by]) => {
          const [x0, y0, x1, y1] = at(e);
          return <Sewn key={e} x0={x0} y0={y0} x1={x1} y1={y1} color={colours[by]} fresh={e === q.last} />;
        })}
        {Array.from({ length: (QUILT + 1) ** 2 }, (_, i) => {
          const [x, y] = [pad + (i % (QUILT + 1)) * c, pad + Math.floor(i / (QUILT + 1)) * c];
          return (
            <G key={i} x={x} y={y}>
              <Circle cx={0.6} cy={1.4} r={6.4} fill="rgba(60,30,20,0.3)" />
              <Circle r={6.2} fill="#FFFBF2" stroke="#D9C0A2" strokeWidth={1} />
              <Circle cx={-1.7} r={1} fill="#8A6A52" />
              <Circle cx={1.7} r={1} fill="#8A6A52" />
            </G>
          );
        })}
      </Svg>
    </View>
    </GestureDetector>
  );
});

const s = StyleSheet.create({ cloth: { borderRadius: 4 }, under: { ...StyleSheet.absoluteFill, overflow: 'hidden', borderRadius: 4, pointerEvents: 'none' }, none: { pointerEvents: 'none' } as never });
