/** Twenty-five patches and one thread each. */
import { memo, useEffect, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { GestureDetector, useTapGesture } from 'react-native-gesture-handler';
import Animated, { useAnimatedProps, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { Circle, G, Path, Rect } from 'react-native-svg';
import { scheduleOnRN } from 'react-native-worklets';

import { feel } from '@/feel';
import { Fibre, rest, usePaper } from '@/paper/kit';

import { LYING, QUILT, Quilt } from '../rules';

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

export const QuiltBoard = memo(function QuiltBoard({ q, width, colours, mine, onPlay }: { q: Quilt; width: number; colours: Record<string, string>; mine: boolean; onPlay: (edge: number) => void }) {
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
  const tap = (x: number, y: number) => {
    let best = { e: -1, d: c * 0.42 };
    for (let i = 0; i < LYING * 2; i++) {
      if (q.sewn.has(i)) continue;
      const [x0, y0, x1, y1] = at(i);
      const u = Math.max(0.12, Math.min(0.88, ((x - x0) * (x1 - x0) + (y - y0) * (y1 - y0)) / (c * c)));
      const d = Math.hypot(x - x0 - (x1 - x0) * u, y - y0 - (y1 - y0) * u);
      if (d < best.d) best = { e: i, d };
    }
    if (best.e < 0) return;
    if (!mine) return feel.tick();
    onPlay(best.e);
  };
  const touch = useTapGesture({
    maxDuration: 600,
    onDeactivate: (e) => {
      'worklet';
      if (!e.canceled) scheduleOnRN(tap, e.x, e.y);
    },
  });
  return (
    <GestureDetector gesture={touch}>
    <View accessible accessibilityLabel={`The quilt. ${q.patches.filter(Boolean).length} of 25 patches are sewn`} style={[s.cloth, { width, height: width, backgroundColor: t.cream.bg }, rest(t, 2)]}>
      <View style={s.under}>
        <Fibre card strength={0.9} />
      </View>
      <Svg width={width} height={width} style={s.none}>
        {q.patches.map((p, i) => {
          const [x, y] = [pad + (i % QUILT) * c, pad + Math.floor(i / QUILT) * c];
          return p ? (
            <G key={i} x={x + 5} y={y + 5}>
              <Rect width={c - 10} height={c - 10} rx={3} fill={colours[p]} fillOpacity={0.86} />
              {/* The weave of the cloth, turned with every patch. */}
              <Path d={(i % 2 ? [0.2, 0.4, 0.6, 0.8].map((u) => `M4 ${u * (c - 10)}H${c - 14}`) : [0.2, 0.4, 0.6, 0.8].map((u) => `M${u * (c - 10)} 4V${c - 14}`)).join('')} stroke="#FFFFFF" strokeOpacity={0.3} strokeWidth={2} strokeDasharray="5 4" />
              <Path d="M0 -5.4C-2 -9 -8 -7.6 -7 -2.4C-6.2 1.4 -2.4 4 0 6.4C2.4 4 6.2 1.4 7 -2.4C8 -7.6 2 -9 0 -5.4Z" fill="#FFFFFF" fillOpacity={0.85} transform={`translate(${(c - 10) / 2} ${(c - 10) / 2}) scale(${c / 62})`} />
            </G>
          ) : null;
        })}
        {Array.from({ length: LYING * 2 }, (_, e) => {
          if (q.sewn.has(e)) return null;
          const [x0, y0, x1, y1] = at(e);
          return <Path key={e} d={`M${x0} ${y0}L${x1} ${y1}`} stroke={t.cream.line} strokeWidth={2} strokeDasharray="2 6" strokeLinecap="round" />;
        })}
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
