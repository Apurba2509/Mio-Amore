/** Twenty cards with the faces the two of you can pull. */
import { memo, useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useDerivedValue, useSharedValue, withDelay, withSequence, withSpring, withTiming } from 'react-native-reanimated';

import type { Look } from '@/data/look';
import { FACES } from '@/features/home/casting';
import { buzz } from '@/feel';
import { Fibre, rest, usePaper } from '@/paper/kit';
import { Mark } from '@/paper/Plate';
import { Portrait } from '@/paper/portrait';
import { SPRING } from '@/theme';

import { Pairs, PAIRS } from '../rules';

const SHOWN = ['happy', 'loved', 'silly', 'grumpy', 'sleepy'];

function Card({ size, up, gone, tone, front, onPress, label }: { size: { w: number; h: number }; up: boolean; gone?: string; tone: string; front: React.ReactNode; onPress: () => void; label: string }) {
  const t = usePaper();
  const p = useSharedValue(up ? 1 : 0);
  useEffect(() => {
    p.set(withSpring(up ? 1 : 0, { mass: 0.8, damping: 14, stiffness: 130 }));
  }, [p, up]);
  // Found: it hops, and then belongs to somebody, in a frame of their wool.
  const kept = !!gone;
  const [before] = useState(kept);
  const hop = useDerivedValue(() => (kept ? (before ? 0.9 : withDelay(380, withSequence(withTiming(1.09, { duration: 130 }), withSpring(0.9, SPRING.bouncy)))) : 1));
  const all = useAnimatedStyle(() => ({ transform: [{ scale: hop.get() }] }));
  const a = useAnimatedStyle(() => ({ opacity: p.get() > 0.5 ? 1 : 0, transform: [{ perspective: 600 }, { rotateY: `${180 - p.get() * 180}deg` }] }));
  const b = useAnimatedStyle(() => ({ opacity: p.get() > 0.5 ? 0 : 1, transform: [{ perspective: 600 }, { rotateY: `${-p.get() * 180}deg` }] }));
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress}>
      <Animated.View style={[{ width: size.w, height: size.h }, all]}>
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
      </Animated.View>
    </Pressable>
  );
}

/** Their two cards turn one after the other, as at a real table. Then both lie open, so both of you can look. */
const [ONE, BOTH, DONE] = [1, 2, 3];

export const PairsBoard = memo(function PairsBoard({ g, uid, width, colours, looks, mine, onPlay }: { g: Pairs; uid: string; width: number; colours: Record<string, string>; looks: [Look, Look]; mine: boolean; onPlay: (m: [number, number]) => void }) {
  const t = usePaper();
  const gap = 9;
  // A hair less than a quarter, or the fourth card may slip into the next row.
  const w = Math.floor(((width - gap * 3) / 4) * 10) / 10;
  const size = useMemo(() => ({ w, h: w * 1.16 }), [w]);
  const [first, setFirst] = useState<number>();
  const [turn, setTurn] = useState({ last: g.last, step: DONE });
  if (g.last && (g.last.a !== turn.last?.a || g.last.b !== turn.last.b || g.last.by !== turn.last.by)) {
    setTurn({ last: g.last, step: g.last.by === uid ? BOTH : ONE });
    setFirst(undefined);
  }
  useEffect(() => {
    if (turn.step === DONE || !turn.last) return;
    if (turn.step === BOTH) buzz(turn.last.ok ? 'success' : 'light');
    const f = setTimeout(() => setTurn((x) => ({ ...x, step: x.step + 1 })), turn.step === ONE ? 560 : 1500);
    return () => clearTimeout(f);
  }, [turn]);
  const open = turn.step === DONE || !turn.last ? [] : turn.step === ONE ? [turn.last.a] : [turn.last.a, turn.last.b];
  const closed = turn.step === ONE ? turn.last?.b : undefined;
  const tap = (i: number) => {
    if (!mine || open.length || g.found[i] || i === first) return buzz('tick');
    buzz('light');
    if (first === undefined) setFirst(i);
    else onPlay([first, i]);
  };
  const tones = [t.butter.bg, t.blush.bg, t.sage.bg, t.marina.bg, t.cream.bg];
  return (
    <View style={[s.table, { width, gap }]}>
      {g.cards.map((c, i) => {
        const got = i === closed ? undefined : g.found[i];
        const up = !!got || i === first || open.includes(i);
        const face = SHOWN[c % SHOWN.length];
        return <Card key={i} size={size} up={up} gone={got ? colours[got] : undefined} tone={tones[c % 5]} onPress={() => tap(i)} label={up ? face : `Card ${i + 1}`} front={<Portrait cast={{ ...looks[c < PAIRS / 2 ? 0 : 1], ...FACES[face] }} size={size.w * 0.96} />} />;
      })}
    </View>
  );
});

const s = StyleSheet.create({
  table: { flexDirection: 'row', flexWrap: 'wrap' },
  face: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center', borderRadius: 4, backfaceVisibility: 'hidden', borderWidth: 4, borderColor: 'transparent', overflow: 'hidden' },
  under: { ...StyleSheet.absoluteFill, pointerEvents: 'none' },
  rim: { position: 'absolute', left: 5, right: 5, top: 5, bottom: 5, borderWidth: 1.2, borderColor: '#E8B9A8', borderRadius: 3, opacity: 0.6 },
});
