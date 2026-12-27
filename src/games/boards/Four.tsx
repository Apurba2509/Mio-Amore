/** Four in a row, with wool dropped into seven glass tubes. */
import { memo, useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { Easing, FadeIn, useAnimatedStyle, useDerivedValue, useSharedValue, withDelay, withRepeat, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Defs, Path, RadialGradient, Stop } from 'react-native-svg';

import { buzz, play as sound } from '@/feel';
import { Fibre, rest, usePaper } from '@/paper/kit';
import { SPRING } from '@/theme';

import { COLS, Four, ROWS } from '../rules';
import { FLUFF } from '../shapes';

export const Wool = memo(function Wool({ size, color, id }: { size: number; color: string; id: string }) {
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

const UP = Easing.out(Easing.quad);
const DOWN = Easing.in(Easing.quad);

/** It falls as things fall, lands on the glass and bounces, softly, for it is wool. */
function Ball({ x, y, size, color, id, fresh, win, lost }: { x: number; y: number; size: number; color: string; id: string; fresh: boolean; /** Its place among the four that won. */ win?: number; /** It is over, and it was not one of them. */ lost: boolean }) {
  const drop = useSharedValue(fresh ? -y - size : 0);
  const flat = useSharedValue(0);
  useEffect(() => {
    if (!fresh) return;
    const far = y + size;
    const time = (way: number) => 135 * Math.sqrt(way / size);
    const hop = (way: number) => [withTiming(-way, { duration: time(way), easing: UP }), withTiming(0, { duration: time(way), easing: DOWN })];
    drop.set(withSequence(withTiming(0, { duration: time(far), easing: DOWN }), ...hop(far * 0.065), ...hop(far * 0.012)));
    flat.set(withDelay(time(far) - 15, withSequence(withTiming(1, { duration: 55 }), withSpring(0, SPRING.squish))));
    const f = setTimeout(() => {
      buzz('medium');
      sound('plop', 0.34);
    }, time(far));
    return () => clearTimeout(f);
  }, [drop, flat, fresh, size, y]);
  useEffect(() => {
    if (win === undefined) return;
    // One after the other they jump for joy, wait a moment, and begin again. After a while they have calmed down.
    drop.set(withDelay(820 + win * 105, withRepeat(withSequence(withTiming(-size * 0.3, { duration: 165, easing: UP }), withTiming(0, { duration: 165, easing: DOWN }), withTiming(0, { duration: 1250 })), 6)));
  }, [drop, size, win]);
  // The others step back, so one sees at a glance which four it was.
  const back = useDerivedValue(() => withDelay(lost ? 700 : 0, withTiming(lost ? 0.34 : 1, { duration: 420 })));
  const a = useAnimatedStyle(() => ({ opacity: back.get(), transform: [{ translateY: drop.get() }, { scaleX: 1 + 0.1 * flat.get() }, { scaleY: 1 - 0.15 * flat.get() }] }));
  return (
    <Animated.View style={[{ position: 'absolute', left: x, top: y, transformOrigin: 'bottom', zIndex: win === undefined ? 0 : 1 }, a]}>
      <Wool size={size} color={color} id={id} />
    </Animated.View>
  );
}

export const FourBoard = memo(function FourBoard({ f, width, colours, me, mine, onPlay }: { f: Four; width: number; colours: Record<string, string>; /** The colour of my own wool. */ me: string; mine: boolean; onPlay: (col: number) => void }) {
  const t = usePaper();
  const pad = 10;
  const c = (width - pad * 2) / COLS;
  const h = c * ROWS + 26;
  const line = new Map(f.line?.map(([x, y], i) => [`${x}:${y}`, i]));
  const [over, setOver] = useState(-1);
  const at = (x: number, y: number) => ({ left: pad + x * c + 3, top: 12 + h - 6 - (y + 1) * c });
  return (
    <View style={[s.shelf, { width, height: h + 24, backgroundColor: t.night ? '#7C5437' : '#C99F6C' }, rest(t, 2)]}>
      <View style={s.under}>
        <Fibre card strength={1} />
      </View>
      {Array.from({ length: COLS }, (_, x) => (
        <Pressable
          key={x}
          accessibilityRole="button"
          accessibilityLabel={`Tube ${x + 1}, ${f.cols[x].length} of ${ROWS}`}
          disabled={!mine}
          onPressIn={() => {
            buzz('tick');
            setOver(x);
          }}
          onPressOut={() => setOver(-1)}
          onPress={() => onPlay(x)}
          style={({ pressed }) => [s.tube, { left: pad + x * c + 2.5, width: c - 5, height: h, backgroundColor: t.night ? (pressed ? 'rgba(66,42,32,0.62)' : 'rgba(26,15,14,0.62)') : `rgba(255,250,240,${pressed ? 0.8 : 0.55})`, borderColor: t.night ? 'rgba(255,236,210,0.4)' : 'rgba(255,255,255,0.8)' }]}
        />
      ))}
      <View style={[StyleSheet.absoluteFill, s.none]}>
        {/* Where mine would land, while the finger is still down. */}
        {mine && over >= 0 && f.cols[over].length < ROWS ? (
          <View style={[s.ghost, at(over, f.cols[over].length)]}>
            <Wool size={c - 6} color={me} id="ghost" />
          </View>
        ) : null}
        {f.cols.flatMap((col, x) => col.map((by, y) => <Ball key={`${x}:${y}`} id={`p${x}${y}`} x={pad + x * c + 3} y={12 + h - 6 - (y + 1) * c} size={c - 6} color={colours[by]} fresh={f.last?.[0] === x && f.last[1] === y} win={line.get(`${x}:${y}`)} lost={!!f.line && !line.has(`${x}:${y}`)} />))}
      </View>
      {/* The last one, for whoever has just come back to the table. */}
      {f.last && !f.over ? (
        <Animated.View key={f.last.join()} entering={FadeIn.delay(460).duration(180)} style={[s.ring, { left: at(...f.last).left - 2, top: at(...f.last).top - 2 }]}>
          <Svg width={c - 2} height={c - 2}>
            <Circle cx={(c - 2) / 2} cy={(c - 2) / 2} r={(c - 2) / 2 - 2} stroke="#FFFDF6" strokeWidth={2.4} strokeDasharray="5 4.4" strokeLinecap="round" fill="none" />
          </Svg>
        </Animated.View>
      ) : null}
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
  none: { pointerEvents: 'none' },
  ghost: { position: 'absolute', opacity: 0.42, pointerEvents: 'none' },
  ring: { position: 'absolute', pointerEvents: 'none' },
});
