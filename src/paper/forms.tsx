/** Writing on paper: a ruled line, a sheet of letter paper, words to choose from, and a luggage tag that says who it is for. */
import { type ComponentRef, type ReactNode, useEffect, useRef, useState } from 'react';
import { Platform, Pressable, StyleSheet, TextInput, type TextInputProps, View } from 'react-native';
import Animated, { interpolate, useAnimatedStyle, useSharedValue, withRepeat, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Path } from 'react-native-svg';

import { buzz } from '@/feel';
import { SPRING, TYPE } from '@/theme';

import { Fibre, Ink, rest, Thread, usePaper } from './kit';

/** One ruled line. Handwriting by default: it is a person writing. */
export function Field({ kind = 'hand', style, focusAfter, ...p }: TextInputProps & { kind?: 'hand' | 'h2'; /** Puts the cursor here once the page has arrived, so the keyboard does not make it stutter. */ focusAfter?: number }) {
  const t = usePaper();
  const input = useRef<ComponentRef<typeof TextInput>>(null);
  useEffect(() => {
    if (!focusAfter) return;
    const f = setTimeout(() => input.current?.focus(), focusAfter);
    return () => clearTimeout(f);
  }, [focusAfter]);
  return (
    <View>
      <TextInput ref={input} placeholderTextColor={t.faint} selectionColor={t.cherry} cursorColor={t.cherry} maxFontSizeMultiplier={1.3} {...p} style={[TYPE[kind], s.field, { color: t.ink }, style]} />
      <View style={[s.rule, { backgroundColor: t.line }]} />
    </View>
  );
}

const LINE = 34;
/** A short shake of the head: something is still missing here. Add one to `n` to see it. */
export function Shake({ n, children }: { n: number; children: ReactNode }) {
  const x = useSharedValue(0);
  useEffect(() => {
    if (n) x.set(withSequence(withTiming(-9, { duration: 60 }), withRepeat(withSequence(withTiming(8, { duration: 80 }), withTiming(-6, { duration: 80 })), 2), withSpring(0, SPRING.squish)));
  }, [n, x]);
  const a = useAnimatedStyle(() => ({ transform: [{ translateX: x.get() }] }));
  return <Animated.View style={a}>{children}</Animated.View>;
}

/** Letter paper with ruled lines that grows as you write. */
export function LetterPaper({ value, onChange, placeholder, autoFocus, max = 600 }: { value: string; onChange: (s: string) => void; placeholder: string; autoFocus?: boolean; max?: number }) {
  const t = usePaper();
  const [h, setH] = useState(LINE * 4);
  const rows = Math.max(4, Math.ceil(h / LINE));
  return (
    <View style={[s.letter, { backgroundColor: t.cream.bg, height: rows * LINE + 26 }, rest(t, 2)]}>
      <View style={s.under}>
        <Fibre card strength={0.8} />
        {Array.from({ length: rows }, (_, i) => <View key={i} style={{ position: 'absolute', left: 16, right: 16, top: 12 + (i + 1) * LINE - 5, height: 1, backgroundColor: t.cream.line }} />)}
      </View>
      <TextInput
        multiline
        scrollEnabled={false}
        value={value}
        onChangeText={onChange}
        onContentSizeChange={(e) => setH(e.nativeEvent.contentSize.height)}
        autoFocus={autoFocus}
        maxLength={max}
        maxFontSizeMultiplier={1}
        placeholder={placeholder}
        placeholderTextColor="#A98D7C"
        selectionColor="#B0223C"
        cursorColor="#B0223C"
        textAlignVertical="top"
        style={[TYPE.hand, s.writing, { color: t.cream.ink, minHeight: rows * LINE }]}
      />
    </View>
  );
}

/** A word you can choose. Chosen ones are underlined with thread. */
export function Pick({ label, on, onPress }: { label: string; on: boolean; onPress: () => void }) {
  const t = usePaper();
  const [w, setW] = useState(0);
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ checked: on }}
      onPress={() => {
        buzz('tick');
        onPress();
      }}
      hitSlop={6}
      style={s.pick}>
      <View onLayout={(e) => setW(e.nativeEvent.layout.width)}>
        <Ink kind="bold" color={on ? (t.night ? '#F08A98' : t.cherry) : t.soft}>
          {label}
        </Ink>
      </View>
      <View style={{ height: 6, opacity: on ? 1 : 0 }}>
        <Thread width={w} />
      </View>
    </Pressable>
  );
}

const TAG = { w: 214, h: 62 };
/** The shape of a luggage tag: one end cut at an angle, with a hole for the string. */
const tag = `M20 0H${TAG.w - 6}Q${TAG.w} 0 ${TAG.w} 6V${TAG.h - 6}Q${TAG.w} ${TAG.h} ${TAG.w - 6} ${TAG.h}H20L2 ${TAG.h - 17}Q0 ${TAG.h - 19} 0 ${TAG.h - 22}V22Q0 19 2 17Z`;

/** Who is it for? Tap it and it turns over. */
export function ForWhom({ justMe, onChange, them }: { justMe: boolean; onChange: (justMe: boolean) => void; them: string }) {
  const t = usePaper();
  const p = useSharedValue(justMe ? 1 : 0);
  useEffect(() => {
    p.set(withSpring(justMe ? 1 : 0, { mass: 0.9, damping: 14, stiffness: 120 }));
  }, [justMe, p]);
  const front = useAnimatedStyle(() => ({ opacity: p.get() < 0.5 ? 1 : 0, transform: [{ perspective: 700 }, { rotateY: `${p.get() * 180}deg` }, { scale: interpolate(p.get(), [0, 0.5, 1], [1, 1.06, 1]) }] }));
  const back = useAnimatedStyle(() => ({ opacity: p.get() < 0.5 ? 0 : 1, transform: [{ perspective: 700 }, { rotateY: `${p.get() * 180 - 180}deg` }, { scale: interpolate(p.get(), [0, 0.5, 1], [1, 1.06, 1]) }] }));
  const side = (title: string, tone: 'butter' | 'marina') => (
    <>
      <Svg width={TAG.w + 8} height={TAG.h + 8} style={s.abs as never}>
        <Path d={tag} fill={`rgba(${t.shade},${t.night ? 0.5 : 0.22})`} transform={`translate(${t.lean * 2} 3)`} />
        <Path d={tag} fill={t[tone].bg} />
        <Circle cx={17} cy={TAG.h / 2} r={7.5} fill="none" stroke={t[tone].ink} strokeOpacity={0.35} strokeWidth={3} />
        <Circle cx={17} cy={TAG.h / 2} r={5} fill={t.ground} />
      </Svg>
      <Ink kind="h3" color={t[tone].ink}>
        {title}
      </Ink>
    </>
  );
  return (
    <View style={s.whom}>
      <Pressable
        accessibilityRole="switch"
        accessibilityState={{ checked: justMe }}
        accessibilityLabel={justMe ? 'Just me for now' : 'For both of us'}
        accessibilityHint="Turns the tag over"
        onPress={() => {
          buzz('light');
          onChange(!justMe);
        }}
        style={{ width: TAG.w, height: TAG.h }}>
        <Svg width={60} height={70} style={s.string as never}>
          <Path d="M52 37C38 30 30 20 18 24C6 28 4 12 14 6" stroke={t.thread} strokeWidth={2} fill="none" strokeLinecap="round" />
        </Svg>
        <Animated.View style={[s.side, front]}>{side('For both of us', 'butter')}</Animated.View>
        <Animated.View style={[s.side, back]}>{side('Just me for now', 'marina')}</Animated.View>
      </Pressable>
      <Ink kind="small" soft style={s.why}>
        {justMe ? `${them} sees nothing and hears nothing, until you show it.` : 'Tap to turn it over and keep it a surprise.'}
      </Ink>
    </View>
  );
}

const s = StyleSheet.create({
  field: { paddingVertical: Platform.OS === 'ios' ? 6 : 2, paddingHorizontal: 0, ...Platform.select({ web: { outlineStyle: 'none' } as object }) },
  rule: { height: 1.5 },
  letter: { paddingHorizontal: 18, paddingTop: 10, borderRadius: 2 },
  under: { ...StyleSheet.absoluteFill, overflow: 'hidden', pointerEvents: 'none' },
  writing: { position: 'relative', zIndex: 1, lineHeight: LINE, padding: 0, ...Platform.select({ web: { outlineStyle: 'none', resize: 'none' } as object }) },
  pick: { alignSelf: 'flex-start' },
  whom: { gap: 8 },
  side: { ...StyleSheet.absoluteFill, justifyContent: 'center', paddingLeft: 36, backfaceVisibility: 'hidden' },
  abs: { position: 'absolute', left: 0, top: 0 },
  string: { position: 'absolute', left: -36, top: -6 },
  why: { maxWidth: 300 },
});
