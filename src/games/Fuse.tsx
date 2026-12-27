/** The clock of a round: a thread that gets shorter. Its end glows, and the last seconds can be felt. */
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withRepeat, withSequence, withTiming } from 'react-native-reanimated';

import { buzz } from '@/feel';
import { Ink, Thread, usePaper } from '@/paper/kit';

import { type Clock, remaining, ROUND } from './scribble';

/** Room for the number at its end. */
const NUMBER = 46;

export function Fuse({ clock, width }: { clock: Clock; width: number }) {
  const t = usePaper();
  const long = width - NUMBER;
  const p = useSharedValue(remaining(clock) / ROUND);
  const glow = useSharedValue(1);
  const [secs, setSecs] = useState(() => Math.ceil(remaining(clock)));
  useEffect(() => {
    const left = remaining(clock);
    const there = withTiming(left / ROUND, { duration: 140 });
    p.set(clock.since ? withSequence(there, withTiming(0, { duration: left * 1000, easing: Easing.linear })) : there);
    const tick = () => setSecs(Math.ceil(remaining(clock)));
    const f = setInterval(tick, clock.since ? 200 : 2000);
    tick();
    return () => clearInterval(f);
  }, [clock, p]);
  const late = secs <= 10;
  useEffect(() => {
    if (clock.since && secs > 0 && secs <= 5) buzz('tick');
  }, [clock.since, secs]);
  useEffect(() => {
    glow.set(late && clock.since ? withRepeat(withSequence(withTiming(1.5, { duration: 260 }), withTiming(1, { duration: 260 })), -1) : withTiming(1));
  }, [clock.since, glow, late]);
  // Only moved, never made narrower: that costs nothing, and the stitches stay where they are.
  const out = useAnimatedStyle(() => ({ transform: [{ translateX: -(1 - p.get()) * long }] }));
  const back = useAnimatedStyle(() => ({ transform: [{ translateX: (1 - p.get()) * long }] }));
  const end = useAnimatedStyle(() => ({ transform: [{ translateX: p.get() * long - 5 }, { scale: glow.get() }] }));
  const color = late ? (t.night ? '#F08A98' : t.cherry) : t.thread;
  return (
    <View style={[s.row, { width }]} accessible accessibilityRole="timer" accessibilityLabel={clock.since ? `${secs} seconds left` : `The clock waits at ${secs} seconds`}>
      <View style={{ width: long, height: 14 }}>
        <Thread width={long} color={t.line} style={s.lies} />
        <View style={[StyleSheet.absoluteFill, s.clip]}>
          <Animated.View style={[StyleSheet.absoluteFill, s.clip, out]}>
            <Animated.View style={[StyleSheet.absoluteFill, back]}>
              <Thread width={long} color={color} style={s.lies} />
            </Animated.View>
          </Animated.View>
        </View>
        <Animated.View style={[s.end, { backgroundColor: color }, end]} />
      </View>
      <Ink kind="h3" center color={late ? color : undefined} soft={!clock.since} style={s.number} maxFontSizeMultiplier={1.1}>
        {secs}
      </Ink>
    </View>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', height: 26 },
  clip: { overflow: 'hidden' },
  lies: { position: 'absolute', left: 0, top: 4 },
  end: { position: 'absolute', left: 0, top: 2, width: 10, height: 10, borderRadius: 5 },
  number: { width: NUMBER },
});
