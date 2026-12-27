/** The code that makes two people a couple: to give away, and to enter. */
import * as Clipboard from 'expo-clipboard';
import { type ComponentRef, useEffect, useRef, useState } from 'react';
import { Platform, Pressable, Share, StyleSheet, TextInput, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring, ZoomIn } from 'react-native-reanimated';
import Svg, { Circle, G, Path } from 'react-native-svg';

import { BRAND } from '@/config/brand';
import { cleanCode, CODE_LENGTH, prettyCode } from '@/data/crypto';
import { buzz, feel } from '@/feel';
import { Fibre, Ink, usePaper } from '@/paper/kit';
import { slip } from '@/paper/Over';
import { SPRING } from '@/theme';

const [W, H] = [306, 104];
/** A luggage tag, large enough to read across a table. */
const TAG = `M30 0H${W - 8}Q${W} 0 ${W} 8V${H - 8}Q${W} ${H} ${W - 8} ${H}H30L3 ${H - 27}Q0 ${H - 30} 0 ${H - 34}V34Q0 30 3 27Z`;

export function CodeTag({ code, onPress }: { code?: string; onPress?: () => void }) {
  const t = usePaper();
  const p = useSharedValue(0);
  const swing = useAnimatedStyle(() => ({ transform: [{ rotate: `${-1.5 + 2.4 * p.get()}deg` }, { scale: 1 + 0.02 * p.get() }] }));
  const copy = async () => {
    if (!code) return;
    onPress?.();
    await Clipboard.setStringAsync(prettyCode(code)).catch(() => {});
    feel.paper();
    slip({ keep: 'letter', title: 'Copied', body: 'Paste it wherever you two are talking.' });
  };
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={code ? `Your code: ${prettyCode(code).split('').join(' ')}` : 'Your code is being written'} accessibilityHint="Copies it" onPress={copy} onPressIn={() => p.set(withSpring(1, SPRING.squish))} onPressOut={() => p.set(withSpring(0, SPRING.bouncy))} style={s.tagPlace}>
      <Svg width={70} height={110} style={s.string as never}>
        <Path d="M64 56C40 44 30 22 14 30C0 37 -2 14 10 4" stroke={t.thread} strokeWidth={2.4} fill="none" strokeLinecap="round" />
      </Svg>
      <Animated.View style={[s.tag, swing]}>
        <Svg width={W + 8} height={H + 10} style={s.abs as never}>
          <G x={t.lean * 3} y={4.5}>
            <Path d={TAG} fill={`rgba(${t.shade},${t.night ? 0.55 : 0.24})`} />
          </G>
          <Path d={TAG} fill={t.butter.bg} />
          <G x={7} y={7}>
            <Path d={`M27 0H${W - 20}Q${W - 14} 0 ${W - 14} 6V${H - 20}Q${W - 14} ${H - 14} ${W - 20} ${H - 14}H27L3 ${H - 38}V24Z`} fill="none" stroke={t.butter.ink} strokeOpacity={0.3} strokeWidth={1} />
          </G>
          <Circle cx={24} cy={H / 2} r={10} fill="none" stroke={t.butter.ink} strokeOpacity={0.35} strokeWidth={4} />
          <Circle cx={24} cy={H / 2} r={6.5} fill={t.ground} />
        </Svg>
        <View style={s.tooth}>
          <Fibre card strength={0.8} />
        </View>
        <View style={s.tagWords}>
          <Ink kind="tiny" color={t.butter.ink} style={s.dim}>
            for the one who belongs here
          </Ink>
          <Ink kind="big" color={t.butter.ink} style={s.letters} numberOfLines={1} adjustsFontSizeToFit>
            {code ? `${code.slice(0, 4)} ${code.slice(4)}` : '· · · ·  · · · ·'}
          </Ink>
        </View>
      </Animated.View>
    </Pressable>
  );
}

export async function shareCode(code: string) {
  const text = `I kept a seat for you in ${BRAND.name}. My code is ${prettyCode(code)}`;
  try {
    if (Platform.OS === 'web') {
      await Clipboard.setStringAsync(text);
      slip({ keep: 'letter', title: 'Copied', body: 'Paste it wherever you two are talking.' });
    } else await Share.share({ message: text });
  } catch {
    // They closed the sheet again. Fine.
  }
}

/** Eight places on a ticket. Every letter is stamped in. */
export function CodeInput({ value, onChange, busy }: { value: string; onChange: (code: string) => void; busy?: boolean }) {
  const t = usePaper();
  const input = useRef<ComponentRef<typeof TextInput>>(null);
  const [focus, setFocus] = useState(false);
  useEffect(() => {
    const f = setTimeout(() => input.current?.focus(), 420);
    return () => clearTimeout(f);
  }, []);
  const place = (i: number) => {
    const letter = value[i];
    const here = focus && !busy && i === value.length;
    return (
      <View key={i} style={[s.place, { borderBottomColor: here ? t.cherry : t.cream.line }]}>
        {letter ? (
          <Animated.View key={letter + i} entering={ZoomIn.springify().mass(0.6).damping(13).stiffness(320)} style={{ transform: [{ rotate: `${((i * 37) % 9) - 4}deg` }] }}>
            <Ink kind="big" color="#8E2036" style={s.stamped}>
              {letter}
            </Ink>
          </Animated.View>
        ) : null}
      </View>
    );
  };
  return (
    <Pressable accessibilityLabel="The code they gave you" onPress={() => input.current?.focus()} style={[s.ticket, { backgroundColor: t.cream.bg, boxShadow: `0px 4px 10px rgba(${t.shade},${t.night ? 0.5 : 0.2})` }]}>
      <View style={s.under}>
        <Fibre card strength={0.8} />
      </View>
      <View style={s.group}>{[0, 1, 2, 3].map(place)}</View>
      <Ink kind="h2" color="#A98D7C">
        –
      </Ink>
      <View style={s.group}>{[4, 5, 6, 7].map(place)}</View>
      <TextInput
        ref={input}
        value={value}
        editable={!busy}
        onChangeText={(v) => {
          const next = cleanCode(v);
          if (next.length > value.length) feel.pop();
          else if (next !== value) buzz('tick');
          onChange(next);
        }}
        onFocus={() => setFocus(true)}
        onBlur={() => setFocus(false)}
        autoCapitalize="characters"
        autoCorrect={false}
        autoComplete="off"
        caretHidden
        // Long enough to paste a whole message with the code in it.
        maxLength={value.length >= CODE_LENGTH ? CODE_LENGTH : 200}
        accessibilityLabel="The code they gave you"
        style={s.hidden}
      />
    </Pressable>
  );
}

const s = StyleSheet.create({
  tagPlace: { alignSelf: 'center', width: W, height: H },
  tag: { width: W, height: H },
  string: { position: 'absolute', left: -42, top: -6 },
  abs: { position: 'absolute', left: 0, top: 0 },
  tooth: { position: 'absolute', left: 34, right: 4, top: 4, bottom: 4, overflow: 'hidden', pointerEvents: 'none' },
  tagWords: { position: 'absolute', left: 44, right: 14, top: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' },
  letters: { fontSize: 34, lineHeight: 44, letterSpacing: 2 },
  dim: { opacity: 0.75 },
  ticket: { alignSelf: 'center', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 14, height: 84, borderRadius: 3, maxWidth: '100%' },
  under: { ...StyleSheet.absoluteFill, overflow: 'hidden', pointerEvents: 'none' },
  group: { flexDirection: 'row', gap: 5 },
  place: { width: 32, height: 52, alignItems: 'center', justifyContent: 'center', borderBottomWidth: 2 },
  stamped: { fontSize: 34, lineHeight: 42 },
  hidden: { ...StyleSheet.absoluteFill, opacity: 0.011, color: 'transparent', zIndex: 2 },
});
