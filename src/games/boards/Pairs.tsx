/** Twenty cards with the faces the two of you can pull. */
import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';

import type { Look } from '@/data/look';
import { FACES } from '@/features/home/casting';
import { buzz } from '@/feel';
import { Fibre, rest, usePaper } from '@/paper/kit';
import { Mark } from '@/paper/Plate';
import { Portrait } from '@/paper/portrait';

import { Pairs, PAIRS } from '../rules';

const SHOWN = ['happy', 'loved', 'silly', 'grumpy', 'sleepy'];

function Card({ size, up, gone, tone, front, onPress, label }: { size: { w: number; h: number }; up: boolean; gone?: string; tone: string; front: React.ReactNode; onPress: () => void; label: string }) {
  const t = usePaper();
  const p = useSharedValue(up ? 1 : 0);
  useEffect(() => {
    p.set(withSpring(up ? 1 : 0, { mass: 0.8, damping: 14, stiffness: 130 }));
  }, [p, up]);
  const a = useAnimatedStyle(() => ({ opacity: p.get() > 0.5 ? 1 : 0, transform: [{ perspective: 600 }, { rotateY: `${180 - p.get() * 180}deg` }] }));
  const b = useAnimatedStyle(() => ({ opacity: p.get() > 0.5 ? 0 : 1, transform: [{ perspective: 600 }, { rotateY: `${-p.get() * 180}deg` }] }));
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={{ width: size.w, height: size.h, opacity: gone ? 0.55 : 1 }}>
      <Animated.View style={[s.face, { backgroundColor: tone, borderColor: gone ?? 'transparent' }, rest(t, 1), a]}>
        <View style={s.under}>
          <Fibre card strength={0.8} />
        </View>
        {front}
      </Animated.View>
      <Animated.View style={[s.face, { backgroundColor: '#8E2036' }, rest(t, 1), b]}>
        <View style={s.under}>
          <Fibre card strength={1} />
        </View>
        <View style={s.rim} />
        <Mark size={size.w * 0.44} hole="#8E2036" colour="#E8B9A8" />
      </Animated.View>
    </Pressable>
  );
}

export const PairsBoard = memo(function PairsBoard({ g, width, colours, looks, mine, onPlay }: { g: Pairs; width: number; colours: Record<string, string>; looks: [Look, Look]; mine: boolean; onPlay: (m: [number, number]) => void }) {
  const t = usePaper();
  const gap = 9;
  const w = (width - gap * 3) / 4;
  const size = useMemo(() => ({ w, h: w * 1.16 }), [w]);
  const [first, setFirst] = useState<number>();
  // The last two stay open for a moment, so both of you can look.
  const [open, setOpen] = useState<[number, number]>();
  const seen = useRef(g.last);
  useEffect(() => {
    if (!g.last || (g.last.a === seen.current?.a && g.last.b === seen.current?.b && g.last.by === seen.current?.by)) return;
    seen.current = g.last;
    setFirst(undefined);
    setOpen([g.last.a, g.last.b]);
    buzz(g.last.ok ? 'success' : 'light');
    const f = setTimeout(() => setOpen(undefined), 1500);
    return () => clearTimeout(f);
  }, [g.last]);
  const tap = (i: number) => {
    if (!mine || open || g.found[i] || i === first) return buzz('tick');
    buzz('light');
    if (first === undefined) setFirst(i);
    else onPlay([first, i]);
  };
  const tones = [t.butter.bg, t.blush.bg, t.sage.bg, t.marina.bg, t.cream.bg];
  return (
    <View style={[s.table, { width, gap }]}>
      {g.cards.map((c, i) => {
        const up = !!g.found[i] || i === first || !!open?.includes(i);
        const face = SHOWN[c % SHOWN.length];
        return <Card key={i} size={size} up={up} gone={g.found[i] ? colours[g.found[i]] : undefined} tone={tones[c % 5]} onPress={() => tap(i)} label={up ? face : `Card ${i + 1}`} front={<Portrait cast={{ ...looks[c < PAIRS / 2 ? 0 : 1], ...FACES[face] }} size={size.w * 0.96} />} />;
      })}
    </View>
  );
});

const s = StyleSheet.create({
  table: { flexDirection: 'row', flexWrap: 'wrap' },
  face: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center', borderRadius: 4, backfaceVisibility: 'hidden', borderWidth: 2.5, borderColor: 'transparent', overflow: 'hidden' },
  under: { ...StyleSheet.absoluteFill, pointerEvents: 'none' },
  rim: { position: 'absolute', left: 5, right: 5, top: 5, bottom: 5, borderWidth: 1.2, borderColor: '#E8B9A8', borderRadius: 3, opacity: 0.6 },
});
