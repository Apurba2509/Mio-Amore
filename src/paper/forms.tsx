/** Writing on paper: a ruled line, a sheet of letter paper, words to choose from, and a luggage tag that says who it is for. */
import { type ComponentRef, type ReactNode, type Ref, type RefObject, useEffect, useImperativeHandle, useLayoutEffect, useRef, useState } from 'react';
import { Platform, Pressable, StyleSheet, TextInput, type TextInputProps, useWindowDimensions, View } from 'react-native';
import Animated, { interpolate, useAnimatedStyle, useSharedValue, withRepeat, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Path } from 'react-native-svg';

import { buzz } from '@/feel';
import { heard, meant, type Typed, wrote } from '@/lib/typed';
import { SPRING, TYPE } from '@/theme';

import { Fibre, Ink, rest, Thread, usePaper } from './kit';

export type Input = ComponentRef<typeof TextInput>;

/**
 * Somebody pressed Enter, or the button next to it. Whoever takes the text gives back what is to be done
 * with it. First the line becomes empty, then it is done: a line that waits until everything is sent and
 * drawn is still full when the next letter comes. Nothing given back: not taken, the text stays.
 */
export type Take = (text: string) => (() => unknown) | undefined | void | '' | false;
/** Hands over what stands in a field. */
export type Give = (take: Take) => void;

type Plain = Omit<TextInputProps, 'defaultValue' | 'onChange' | 'onSubmitEditing'> & {
  ref?: Ref<Input>;
  /** Enter on the keyboard, with what really stands there. */
  onEnter?: Take;
  /** For a button next to the field that sends it. */
  give?: Ref<Give>;
};

/**
 * How tall a field is with nothing in it. Android measures a field again when somebody types, but not when
 * we empty it ourselves. After a long message the strip to write on stayed as tall as the message had been.
 */
function bare(style: TextInputProps['style'], scale: number) {
  const { fontSize = 14, lineHeight = fontSize * 1.3, padding = 0, paddingVertical = padding, paddingTop = paddingVertical, paddingBottom = paddingVertical } = StyleSheet.flatten(style) ?? {};
  return Math.ceil(Number(paddingTop) + Number(paddingBottom) + lineHeight * scale);
}

/**
 * A text field without any looks. It keeps its text itself, and only tells us about it. If JavaScript
 * writes back every letter it hears, it is a step behind whenever the phone is busy, and then letters
 * get lost or change places. In a password nobody would even see it. So it only writes when somebody
 * else has changed the text: emptied it after sending, or filled it in with a tap.
 *
 * Use this one or `Field`, never a TextInput with `value`.
 */
export function PlainField({ value = '', onChangeText, onEnter, give, ref, ...p }: Plain) {
  const own = useRef<Typed>({ now: value, raw: value });
  /** What stood there a moment ago, and when. */
  const before = useRef(new Map<string, number>());
  /** What we write into it. `ours` as long as nobody has typed since. */
  const [page, setPage] = useState({ text: value, ours: false });

  // Before anything else can happen: an ordinary effect would run after the next letter, and take
  // the letter before it for a change by somebody else.
  useLayoutEffect(() => {
    const k = own.current;
    if (value === k.now) return;
    // Only the echo of something typed just now.
    if (value && Date.now() - (before.current.get(value) ?? 0) < 600) return;
    before.current.clear();
    wrote(k, value);
    setPage({ text: value, ours: true });
  }, [value]);
  const { fontScale } = useWindowDimensions();
  const low = p.multiline && Platform.OS !== 'web' && page.ours && !page.text ? bare(p.style, Math.min(fontScale, p.maxFontSizeMultiplier || 9)) : undefined;
  const mine = useRef<Input>(null);
  useImperativeHandle(ref, () => mine.current!);
  useLayoutEffect(() => {
    if (!page.ours) return;
    own.current.sent = performance.now();
    // What a tap has filled in goes on at its end.
    if (page.text && Platform.OS !== 'web') mine.current?.setSelection(page.text.length, page.text.length);
  }, [page]);

  const hear = (stands: string, at: number) => {
    const k = own.current;
    if (before.current.size > 60) before.current.clear();
    before.current.set(k.now, Date.now());
    const again = heard(k, stands, at);
    const text = k.now;
    setPage((was) => (again ? { text, ours: true } : was.ours ? { text: was.text, ours: false } : was));
    onChangeText?.(text);
  };
  const hand = (take: Take, text: string, stands?: string) => {
    const work = take(text);
    if (typeof work !== 'function') return;
    before.current.clear();
    wrote(own.current, '', stands);
    setPage({ text: '', ours: true });
    // The line empties first, then the work: Android begins a new conversation with the keyboard when a
    // field is emptied, and nothing we do may make that take longer.
    setTimeout(work);
  };
  useImperativeHandle(give, () => (take) => hand(take, own.current.now));

  return (
    <TextInput
      ref={mine}
      {...p}
      style={low ? [p.style, { maxHeight: low }] : p.style}
      {...(Platform.OS === 'web' ? { value } : { value: page.ours ? page.text : undefined, defaultValue: page.text })}
      onChange={(e) => hear(e.nativeEvent.text, e.timeStamp)}
      onSubmitEditing={onEnter && ((e) => hand(onEnter, meant(own.current, e.nativeEvent.text, e.timeStamp), e.nativeEvent.text))}
    />
  );
}

/** One ruled line. Handwriting by default: it is a person writing. */
export function Field({ kind = 'hand', style, focusAfter, field, ...p }: Omit<Plain, 'ref'> & { kind?: 'hand' | 'h2' | 'h1'; /** Puts the cursor here once the page has arrived, so the keyboard does not make it stutter. */ focusAfter?: number; /** To put the cursor here from the field before. */ field?: RefObject<Input | null> }) {
  const t = usePaper();
  const mine = useRef<Input>(null);
  const input = field ?? mine;
  useEffect(() => {
    if (!focusAfter) return;
    const f = setTimeout(() => input.current?.focus(), focusAfter);
    return () => clearTimeout(f);
  }, [focusAfter, input]);
  return (
    <View>
      <PlainField ref={input} placeholderTextColor={t.faint} selectionColor={t.cherry} cursorColor={t.cherry} maxFontSizeMultiplier={1.3} {...p} style={[TYPE[kind], s.field, { color: t.ink }, style]} />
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
  // A small phone begins with a shorter page, so that what comes below it can be seen as well.
  const least = useWindowDimensions().height < 780 ? 3 : 4;
  const [h, setH] = useState(0);
  const rows = Math.max(least, Math.ceil(h / LINE));
  const input = useRef<Input>(null);
  return (
    // Anywhere on the paper is a good place to start writing, not only on the lines.
    <Pressable accessible={false} onPress={() => input.current?.focus()} style={[s.letter, { backgroundColor: t.cream.bg, height: rows * LINE + 26 }, rest(t, 2)]}>
      <View style={s.under}>
        <Fibre card strength={0.8} />
        {Array.from({ length: rows }, (_, i) => <View key={i} style={{ position: 'absolute', left: 16, right: 16, top: 12 + (i + 1) * LINE - 5, height: 1, backgroundColor: t.cream.line }} />)}
      </View>
      <PlainField
        ref={input}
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
    </Pressable>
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
