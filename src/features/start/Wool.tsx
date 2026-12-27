/** Choosing how your otter looks: wool, something to wear, and its colour. */
import { useRef } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useDerivedValue, withSpring } from 'react-native-reanimated';
import Svg, { Circle, ClipPath, Defs, G, Path, RadialGradient, Stop } from 'react-native-svg';

import { COAT_NAMES, DYE_NAMES, type Look, SUITS, WEAR_NAMES, type Wear } from '@/data/look';
import { buzz } from '@/feel';
import { Ink, usePaper } from '@/paper/kit';
import { Portrait } from '@/paper/portrait';
import { COATS, css, DYES, type RGB } from '@/scene/light';

const WORN: Record<Wear, string> = { none: 'Nothing', bow: 'A bow', scarf: 'A scarf', flower: 'A flower', daisies: 'Daisies', sunhat: 'Sun hat', beret: 'A beret', sailor: 'Sailor hat', hearts: 'Heart glasses', specs: 'Glasses', headphones: 'Headphones', gelato: 'Oh no' };
/** Things that have no colour of their own to choose. */
const PLAIN: Wear[] = ['none'];
const show = (c: readonly number[]) => css(c.map((v) => v ** 0.4545) as RGB);

/** Turns of yarn, one lying over the other: which way they run, and how wide. */
const WOUND = [[-58, 26], [34, 11.5], [-20, 7]] as const;
const STRANDS = Array.from({ length: 15 }, (_, i) => (i - 7) * 3.1);

/** A ball of wool. */
function Ball({ colour, light, label, on, size = 46, onPress }: { colour: string; light?: string; label: string; on: boolean; size?: number; onPress: () => void }) {
  const t = usePaper();
  const p = useDerivedValue(() => withSpring(on ? 1 : 0, { mass: 0.7, damping: 10, stiffness: 200 }));
  const a = useAnimatedStyle(() => ({ transform: [{ translateY: -5 * p.get() }, { scale: 1 + 0.16 * p.get() }, { rotate: `${-14 * p.get()}deg` }] }));
  const id = `w${label.replace(/\W/g, '')}`;
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ checked: on }}
      accessibilityLabel={label}
      onPress={() => {
        buzz('light');
        onPress();
      }}
      style={s.ball}>
      <Animated.View style={a}>
        <Svg width={size + 6} height={size + 4} viewBox="0 0 52 50">
          <Defs>
            <RadialGradient id={id} cx="38%" cy="30%" r="75%">
              <Stop offset="0" stopColor="#FFFFFF" stopOpacity={0.4} />
              <Stop offset="0.5" stopColor="#FFFFFF" stopOpacity={0} />
              <Stop offset="1" stopColor="#1A0A08" stopOpacity={0.42} />
            </RadialGradient>
            <ClipPath id={`${id}c`}>
              <Circle cx={26} cy={23} r={20} />
            </ClipPath>
          </Defs>
          <Circle cx={27} cy={27} r={20} fill={`rgba(${t.shade},0.28)`} />
          {/* The end that has come loose. */}
          <Path d="M38 38C43 42 41 46 46 46C49 46 50 44 49.5 42" stroke={colour} strokeWidth={2.6} fill="none" strokeLinecap="round" />
          <G clipPath={`url(#${id}c)`}>
            <Circle cx={26} cy={23} r={20} fill={colour} />
            {WOUND.map(([turn, tight], n) => (
              <G key={n} transform={`rotate(${turn} 26 23)`}>
                <Path d={`M0 ${23 - tight}Q26 ${13 - tight} 52 ${23 - tight}V${23 + tight}Q26 ${13 + tight} 0 ${23 + tight}Z`} fill={colour} stroke="#1A0A08" strokeOpacity={0.42} strokeWidth={1.5} />
                {STRANDS.filter((y) => Math.abs(y) < tight - 1).map((y) => <Path key={y} d={`M0 ${23 + y}Q26 ${13 + y} 52 ${23 + y}`} stroke={light ?? '#1A0A08'} strokeOpacity={light ? 0.5 : 0.26} strokeWidth={0.9} fill="none" />)}
              </G>
            ))}
            <Circle cx={26} cy={23} r={20} fill={`url(#${id})`} />
          </G>
        </Svg>
      </Animated.View>
      <Ink kind="tiny" center numberOfLines={1} color={on ? (t.night ? '#F08A98' : t.cherry) : t.faint}>
        {label}
      </Ink>
    </Pressable>
  );
}

export function WoolBasket({ look, onChange }: { look: Look; onChange: (l: Look) => void }) {
  const t = usePaper();
  // Until a colour is picked by hand, it follows the wool.
  const picked = useRef(look.dye !== SUITS[look.coat]);
  return (
    <View style={s.all}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.row} contentContainerStyle={s.rowIn} accessibilityRole="radiogroup" accessibilityLabel="Wool">
        {COAT_NAMES.map((c) => <Ball key={c} label={COATS[c].name} colour={show(COATS[c].coat)} on={look.coat === c} onPress={() => onChange({ ...look, coat: c, dye: picked.current ? look.dye : SUITS[c] })} />)}
      </ScrollView>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.row} contentContainerStyle={s.rowIn} accessibilityRole="radiogroup" accessibilityLabel="Something to wear">
        {WEAR_NAMES.map((w) => (
          <Pressable
            key={w}
            accessibilityRole="radio"
            accessibilityState={{ checked: look.wear === w }}
            accessibilityLabel={WORN[w]}
            onPress={() => {
              buzz('light');
              onChange({ ...look, wear: w });
            }}
            style={[s.wear, look.wear === w && { transform: [{ translateY: -4 }] }]}>
            <Portrait cast={{ ...look, wear: w, eyes: 'dot', mouth: 'w', blush: 1 }} size={68} />
            <Ink kind="tiny" center numberOfLines={1} color={look.wear === w ? (t.night ? '#F08A98' : t.cherry) : t.faint}>
              {WORN[w]}
            </Ink>
          </Pressable>
        ))}
      </ScrollView>
      {PLAIN.includes(look.wear) ? null : (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.row} contentContainerStyle={s.rowIn} accessibilityRole="radiogroup" accessibilityLabel="Its colour">
          {DYE_NAMES.map((d) => <Ball key={d} size={38} label={DYES[d].name} colour={show(DYES[d].main)} light={show(DYES[d].second)} on={look.dye === d} onPress={() => { picked.current = true; onChange({ ...look, dye: d }); }} />)}
        </ScrollView>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  all: { gap: 10 },
  row: { marginHorizontal: -22, flexGrow: 0 },
  rowIn: { paddingHorizontal: 16, paddingTop: 8 },
  ball: { width: 62, alignItems: 'center', gap: 1 },
  wear: { width: 78, alignItems: 'center' },
});
