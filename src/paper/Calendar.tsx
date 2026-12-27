/** A month on paper. The chosen day is ringed with a red pencil. */
import { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { Easing, FadeInLeft, FadeInRight, useAnimatedProps, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

import type { Day } from '@/data/types';
import { buzz } from '@/feel';
import { dayOf, monthName, pad, weeksOf } from '@/lib/dates';

import { Ink, usePaper } from './kit';

const Drawn = Animated.createAnimatedComponent(Path);
/** Nobody draws a perfect circle. */
const RING = 'M24 3.5C11 3 3 11 3.5 21.5C4 32.5 13 38.5 24.5 38C37 37.5 45 30.5 44.5 20C44 9 34 2 20 4.5C16.5 5.2 13.5 6.8 11 9';
const LONG = 140;

function Ring({ color }: { color: string }) {
  const p = useSharedValue(LONG);
  useEffect(() => {
    p.set(withTiming(0, { duration: 420, easing: Easing.out(Easing.cubic) }));
  }, [p]);
  const a = useAnimatedProps(() => ({ strokeDashoffset: p.get() }));
  return (
    <Svg width={48} height={42} style={s.ring as never}>
      <Drawn d={RING} stroke={color} strokeWidth={2.6} strokeLinecap="round" fill="none" strokeDasharray={LONG} animatedProps={a} />
    </Svg>
  );
}

/** An arrow somebody drew quickly. */
export const Arrow = ({ to, onPress, label, color }: { to: -1 | 1; onPress: () => void; label: string; color?: string }) => {
  const t = usePaper();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} onPressIn={() => buzz('tick')} hitSlop={14} style={({ pressed }) => [s.arrow, pressed && { transform: [{ translateX: to * 3 }] }]}>
      <Svg width={30} height={20}>
        <Path d={to > 0 ? 'M3 10.5C10 9 17 9.5 25 10.2M18.5 4C20.5 7 23 9 26 10.2C23 11.5 20.5 13.5 19 16.5' : 'M27 10.5C20 9 13 9.5 5 10.2M11.5 4C9.5 7 7 9 4 10.2C7 11.5 9.5 13.5 11 16.5'} stroke={color ?? t.ink} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" fill="none" />
      </Svg>
    </Pressable>
  );
};

export function Calendar({ value, onChange, from, until }: { value?: Day; onChange: (d: Day) => void; /** Days before this one are gone. */ from?: Day; /** Days after this one have not come yet. */ until?: Day }) {
  const t = usePaper();
  // A small phone gets a small calendar, but never one a thumb cannot hit.
  const high = useWindowDimensions().height < 820 ? 39 : 44;
  const today = dayOf();
  const [at, setAt] = useState(() => (value ?? today).slice(0, 7));
  const [way, setWay] = useState<-1 | 1>(1);
  // Tapping the name of the month shows the whole year, to go far back quickly.
  const [far, setFar] = useState(false);
  const [y, m] = at.split('-').map(Number);
  const weeks = useMemo(() => weeksOf(at), [at]);
  const off = (d: Day) => (!!from && d < from) || (!!until && d > until);
  const turn = (by: -1 | 1) => {
    setWay(by);
    const d = new Date(y, m - 1 + by * (far ? 12 : 1), 1);
    setAt(`${d.getFullYear()}-${pad(d.getMonth() + 1)}`);
  };
  return (
    <View>
      <View style={s.head}>
        <Arrow to={-1} onPress={() => turn(-1)} label={far ? 'The year before' : 'The month before'} />
        <Pressable accessibilityRole="button" accessibilityLabel={`${monthName(m - 1)} ${y}`} accessibilityHint={far ? 'Shows the days' : 'Shows the whole year'} hitSlop={10} onPress={() => { buzz('tick'); setFar(!far); }}>
          <Ink kind="h2">{far ? y : `${monthName(m - 1)} ${y}`}</Ink>
          <Svg width={14} height={8} style={s.more as never}>
            <Path d={far ? 'M1.5 6C4 3.5 5.5 2.6 7 2C8.5 2.8 10.5 4 12.5 6.2' : 'M1.5 2C4 4.5 5.5 5.4 7 6C8.5 5.2 10.5 4 12.5 1.8'} stroke={t.faint} strokeWidth={1.8} strokeLinecap="round" fill="none" />
          </Svg>
        </Pressable>
        <Arrow to={1} onPress={() => turn(1)} label={far ? 'The next year' : 'The next month'} />
      </View>
      {far ? (
        <Animated.View key={y} entering={(way > 0 ? FadeInRight : FadeInLeft).duration(240)} style={[s.grid, s.year]}>
          {Array.from({ length: 12 }, (_, i) => {
            const first = `${y}-${pad(i + 1)}-01`;
            const gone = (!!until && first > until) || (!!from && `${y}-${pad(i + 1)}-31` < from);
            const on = value?.slice(0, 7) === first.slice(0, 7);
            return (
              <Pressable key={i} disabled={gone} accessibilityRole="button" accessibilityLabel={`${monthName(i)} ${y}`} onPress={() => { buzz('light'); setAt(first.slice(0, 7)); setFar(false); }} style={s.month}>
                <Ink kind="h3" color={gone ? t.line : on ? (t.night ? '#F6A3AF' : t.cherry) : t.ink}>
                  {monthName(i).slice(0, 3)}
                </Ink>
              </Pressable>
            );
          })}
        </Animated.View>
      ) : null}
      {far ? null : (
        <View style={s.week}>
        {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => (
          <Ink key={i} kind="tiny" faint center style={s.cell}>
            {d}
          </Ink>
        ))}
        </View>
      )}
      {far ? null : (
      <Animated.View key={at} entering={(way > 0 ? FadeInRight : FadeInLeft).duration(240)} style={{ minHeight: high * 5 }}>
        {/* A week is a row of its own. Seven times a seventh can be a hair more than the whole width, and then Sunday falls into the next line. */}
        {weeks.map((week, n) => (
          <View key={n} style={s.week}>
            {week.map((d, i) =>
              d ? (
                <Pressable
                  key={d}
                  accessibilityRole="button"
                  accessibilityState={{ selected: d === value, disabled: off(d) }}
                  accessibilityLabel={`${Number(d.slice(8))} ${monthName(m - 1)}`}
                  disabled={off(d)}
                  onPress={() => {
                    buzz('light');
                    onChange(d);
                  }}
                  style={[s.cell, s.day, { height: high }]}>
                  {d === value ? <Ring color={t.night ? '#E8687C' : t.cherry} /> : null}
                  <Ink kind="bold" color={off(d) ? t.line : d === value ? (t.night ? '#F6A3AF' : t.cherry) : t.ink}>
                    {Number(d.slice(8))}
                  </Ink>
                  {d === today ? <View style={[s.today, { backgroundColor: t.faint }]} /> : null}
                </Pressable>
              ) : (
                <View key={`x${i}`} style={s.cell} />
              ),
            )}
          </View>
        ))}
      </Animated.View>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 },
  arrow: { padding: 4 },
  more: { alignSelf: 'center', marginTop: -2 },
  year: { minHeight: 15 + 44 * 5 },
  month: { width: '33.333%', height: 55, alignItems: 'center', justifyContent: 'center' },
  week: { flexDirection: 'row' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', minHeight: 44 * 5 },
  cell: { flex: 1 },
  day: { alignItems: 'center', justifyContent: 'center' },
  ring: { position: 'absolute' },
  today: { position: 'absolute', bottom: 7, width: 14, height: 1.6, borderRadius: 1 },
});
