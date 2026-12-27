/** A small passport of the bay: who you are, when you were born, and since when you belong together. */
import { Image } from 'expo-image';
import { memo, useMemo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import type { Someone } from '@/data';
import { buzz } from '@/feel';
import { longDate, shortDate } from '@/lib/dates';
import { STUDIO } from '@/paper/Face';
import { Fibre, Ink, Postmark, rest, usePaper } from '@/paper/kit';
import { Portrait } from '@/paper/portrait';

/** The fine loops that make a passport hard to copy. Three turns of one curve. */
const LOOPS = [0, 1.05, 2.1].map((turn) => {
  const pts = Array.from({ length: 361 }, (_, i) => {
    const a = (i / 360) * Math.PI * 2;
    const r = 60 + 22 * Math.cos(9 * a + turn) + 7 * Math.sin(18 * a - turn);
    return `${(100 + r * Math.cos(a)).toFixed(1)} ${(90 + r * Math.sin(a)).toFixed(1)}`;
  });
  return `M${pts.join('L')}Z`;
});

/** Two lines at the foot that only a machine could love. */
const strip = (s: string) => s.normalize('NFD').toUpperCase().replace(/[^A-Z0-9]+/g, '<').replace(/^<|<$/g, '');
const fill = (s: string, n: number) => (s + '<'.repeat(n)).slice(0, n);

function Line({ label, value, onPress, big }: { label: string; value: string; onPress: () => void; big?: boolean }) {
  const t = usePaper();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${label}: ${value}. Change it`} onPress={onPress} onPressIn={() => buzz('tick')} hitSlop={4} style={({ pressed }) => [s.line, { borderColor: t.cream.line }, pressed && s.dim]}>
      <Ink kind="tiny" color={t.cream.ink} style={s.what}>
        {label}
      </Ink>
      <Ink kind={big ? 'hand' : 'handSmall'} color={t.cream.ink} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>
        {value}
      </Ink>
    </Pressable>
  );
}

export const Passport = memo(function Passport({ me, them, since, width, onName, onBirthday, onSince, onLook }: { me: Someone; them: Someone; /** Undefined while there is nobody yet. */ since?: string; width: number; onName: () => void; onBirthday: () => void; onSince: () => void; onLook: () => void }) {
  const t = usePaper();
  const photo = Math.round(width * 0.34);
  const foot = useMemo(() => [fill(`MIO<AMORE<${strip(me.name) || 'YOU'}`, 30), fill(since ? `${since.replace(/-/g, '')}<<${strip(them.name) || 'AMORE'}<2` : '00000000<<1', 30)], [me.name, since, them.name]);
  return (
    <View style={[s.card, { width, backgroundColor: t.cream.bg }, rest(t, 3)]}>
      <View style={s.under}>
        <Fibre card strength={0.9} />
        <Svg width={width} height={width * 0.78} viewBox="0 0 200 156" preserveAspectRatio="xMidYMid slice" style={s.abs as never}>
          {LOOPS.map((d, i) => <Path key={i} d={d} fill="none" stroke={['#C9503F', '#3E8A92', '#C79A3E'][i]} strokeOpacity={0.2} strokeWidth={0.55} />)}
        </Svg>
      </View>
      <Ink kind="label" color={t.cream.ink} style={s.title}>
        Passport of the bay
      </Ink>
      <View style={s.row}>
        <Pressable accessibilityRole="button" accessibilityLabel="Your picture. Change it" onPress={onLook} onPressIn={() => buzz('light')} style={({ pressed }) => [s.photo, { width: photo, height: photo * 1.22 }, pressed && s.dim]}>
          <View style={[s.under, { alignItems: 'center', justifyContent: 'flex-end', backgroundColor: STUDIO }]}>
            {me.face ? <Image source={{ uri: me.face.big }} style={StyleSheet.absoluteFill} contentFit="cover" transition={200} /> : <Portrait cast={{ ...me.look, eyes: 'dot', mouth: 'w', blush: 1 }} size={photo * 1.08} />}
          </View>
          {since ? <Postmark text={shortDate(since, '2000-01-01')} size={photo * 0.5} style={{ right: -photo * 0.13, bottom: -photo * 0.13 }} /> : null}
        </Pressable>
        <View style={s.lines}>
          <Line label="Name" value={me.name} onPress={onName} big />
          <Line label="Born" value={me.birthday ? longDate(me.birthday) : 'tell the sea'} onPress={onBirthday} />
          {since ? <Line label={`With ${them.name} since`} value={longDate(since)} onPress={onSince} /> : <Line label="Travelling with" value="a free seat" onPress={onName} />}
        </View>
      </View>
      <View style={[s.foot, { borderColor: t.cream.line }]} accessible={false} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
        {foot.map((f) => (
          <Ink key={f} kind="label" color={t.cream.ink} numberOfLines={1} ellipsizeMode="clip" allowFontScaling={false} style={s.code}>
            {f}
          </Ink>
        ))}
      </View>
    </View>
  );
});

const s = StyleSheet.create({
  dim: { opacity: 0.6 },
  card: { borderRadius: 6, paddingTop: 14, paddingHorizontal: 16, paddingBottom: 10 },
  under: { ...StyleSheet.absoluteFill, overflow: 'hidden', borderRadius: 6 },
  abs: { position: 'absolute', left: 0, top: 0 },
  title: { letterSpacing: 1.1, opacity: 0.62, marginBottom: 10 },
  row: { flexDirection: 'row', gap: 16 },
  photo: { borderRadius: 3, borderWidth: 4, borderColor: '#FFFDF6', boxShadow: '0px 1px 3px rgba(60,30,20,0.35)' },
  lines: { flex: 1, justifyContent: 'space-between' },
  line: { borderBottomWidth: 1, paddingBottom: 1 },
  what: { opacity: 0.55 },
  foot: { marginTop: 14, borderTopWidth: 1, paddingTop: 7, overflow: 'hidden' },
  code: { letterSpacing: 2.6, opacity: 0.5 },
});
