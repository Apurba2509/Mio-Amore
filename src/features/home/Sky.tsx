/** Words written on the sky: hello, how long, how far. */
import { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { FadeInDown, FadeOutUp } from 'react-native-reanimated';
import Svg, { Circle, Path } from 'react-native-svg';

import { kv, useToday } from '@/data';
import { buzz } from '@/feel';
import { daysBetween, spanBetween, spanText } from '@/lib/dates';
import { Ink } from '@/paper/kit';
import { css, type Light } from '@/scene/light';

const MODES = ['days', 'years', 'weeks', 'hours'] as const;
type Mode = (typeof MODES)[number];

export function useRollUp(target: number, go: boolean, ms = 1300) {
  const [n, setN] = useState(0);
  useEffect(() => {
    if (!go) return;
    const t0 = Date.now();
    let id = 0;
    const step = () => {
      const u = Math.min(1, (Date.now() - t0) / ms);
      setN(Math.round(target * (1 - (1 - u) ** 5)));
      if (u < 1) id = requestAnimationFrame(step);
    };
    step();
    return () => cancelAnimationFrame(id);
  }, [go, ms, target]);
  return n;
}

const glow = (l: Light) => (l.ink[0] < 0.6 ? { textShadowColor: 'rgba(255,244,226,0.55)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 12 } : { textShadowColor: 'rgba(30,22,34,0.34)', textShadowOffset: { width: 0, height: 2 }, textShadowRadius: 14 });

/** `room` is the height of free sky between the greeting and the rooftops. */
export function Together({ since, light, go = true, room = 200, onSky }: { since: string; light: Light; /** Start counting. */ go?: boolean; room?: number; /** There are fireworks today. Beside the number it is the sky one taps. */ onSky?: (x: number, y: number) => void }) {
  // A little less sky, a little smaller. Hardly any, and it goes on one line.
  const k = Math.min(1, room / 158);
  const { width } = useWindowDimensions();
  const low = k < 0.78;
  const today = useToday();
  const [mode, setMode] = useState<Mode>(() => (MODES.includes(kv.get('counter') as Mode) ? (kv.get('counter') as Mode) : 'days'));
  const days = Math.max(0, daysBetween(since, today));
  const span = useMemo(() => spanBetween(since, today), [since, today]);
  const rolled = useRollUp(days, go);
  const c = css(light.ink);
  const sh = glow(light);
  const next = () => {
    const m = MODES[(MODES.indexOf(mode) + 1) % MODES.length];
    kv.set('counter', m);
    buzz('tick');
    setMode(m);
  };
  const huge = (n: string, max = 92) => {
    const size = Math.min(max, n.length > 5 ? 64 : 92) * (low ? Math.min(0.7, room / 130) : k);
    return (
      <Ink kind="huge" color={c} style={[sh, { fontSize: size, lineHeight: size * 1.05 }]}>
        {n}
      </Ink>
    );
  };
  const one = (n: string, unit: string) =>
    low ? (
      <View style={s.line}>
        {huge(n)}
        <Ink kind="h3" color={c} style={sh}>
          {unit.replace(' ', '\n')}
        </Ink>
      </View>
    ) : (
      <>
        {huge(n)}
        <Ink kind="h2" color={c} style={[sh, s.unit]}>
          {unit}
        </Ink>
      </>
    );
  const parts = ([[span.years, 'year'], [span.months, 'month'], [span.days, 'day']] as const).filter(([n], i) => n > 0 || (i === 2 && !span.years && !span.months));
  return (
    <Pressable onPress={(e) => (onSky && Math.abs(e.nativeEvent.pageX - width / 2) > width * 0.27 ? onSky(e.nativeEvent.pageX, e.nativeEvent.pageY) : next())} accessibilityRole="button" accessibilityLabel={`${spanText(span)} together`} accessibilityHint="Shows it in days, years, weeks or hours" style={[s.box, { minHeight: low ? 58 : 124 * k }]}>
      <Animated.View key={mode} entering={FadeInDown.duration(420)} exiting={FadeOutUp.duration(160)} style={s.center}>
        {mode === 'days' ? (days ? one(rolled.toLocaleString('en'), days === 1 ? 'day together' : 'days together') : one('Day one', 'of everything')) : null}
        {mode === 'weeks' ? one(Math.floor(days / 7).toLocaleString('en'), days % 7 ? `weeks and ${days % 7} ${days % 7 === 1 ? 'day' : 'days'}` : 'weeks together') : null}
        {mode === 'hours' ? one((days * 24 + new Date().getHours()).toLocaleString('en'), 'hours together') : null}
        {mode === 'years' ? (
          <View style={s.row}>
            {parts.map(([n, u]) => (
              <View key={u} style={s.center}>
                {huge(String(n), 66)}
                <Ink kind="h3" color={c} style={sh}>
                  {n === 1 ? u : `${u}s`}
                </Ink>
              </View>
            ))}
          </View>
        ) : null}
      </Animated.View>
    </Pressable>
  );
}

/** Two pins and the thread between them. */
export function Apart({ text, light, onPress }: { text: string; light: Light; onPress?: () => void }) {
  const c = css(light.ink);
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={`${text}. Opens the map`} hitSlop={10} style={s.apart}>
      <Svg width={34} height={14}>
        <Circle cx={5} cy={7} r={3.4} fill={c} />
        <Path d="M10 7q6 5 12 0t12 0" stroke={c} strokeWidth={1.5} strokeDasharray="4 3.4" strokeLinecap="round" fill="none" />
      </Svg>
      <Ink kind="bold" color={c} style={glow(light)}>
        {text}
      </Ink>
      <Svg width={34} height={14}>
        <Path d="M0 7q6 -5 12 0t12 0" stroke={c} strokeWidth={1.5} strokeDasharray="4 3.4" strokeLinecap="round" fill="none" />
        <Circle cx={29} cy={7} r={3.4} fill={c} />
      </Svg>
    </Pressable>
  );
}

export const helloAt = (hour: number, rise: number, set: number) => (hour >= rise - 1 && hour < 12 ? 'Buongiorno' : hour >= 12 && hour < set - 1.2 ? 'Ciao' : hour >= set - 1.2 && hour < 22 ? 'Buonasera' : 'Buonanotte');

const s = StyleSheet.create({
  soon: { alignItems: 'center', paddingHorizontal: 26, paddingTop: 12 },
  box: { alignItems: 'center', justifyContent: 'center' },
  center: { alignItems: 'center' },
  row: { flexDirection: 'row', gap: 22, alignItems: 'flex-end' },
  line: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  unit: { marginTop: -2 },
  apart: { flexDirection: 'row', alignItems: 'center', gap: 8, alignSelf: 'center', paddingVertical: 4 },
});
export { glow as skyGlow };

/** While the seat is empty there is nothing to count, and no second name to write down. */
export function Soon({ me, light }: { me: string; light: Light }) {
  const c = css(light.ink);
  const sh = glow(light);
  return (
    <View style={s.soon}>
      <Ink kind="big" color={c} center numberOfLines={1} adjustsFontSizeToFit style={sh}>
        {me}
      </Ink>
      <Ink kind="h3" color={c} style={sh}>
        and a free seat
      </Ink>
    </View>
  );
}
