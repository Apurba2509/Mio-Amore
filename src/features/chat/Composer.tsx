/** Where you write. A strip of paper at the bottom: words, a voice, or something out of the drawer. */
import { memo, useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Platform, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import { KeyboardController } from 'react-native-keyboard-controller';
import Animated, { FadeIn, FadeOut, interpolate, useAnimatedStyle, useSharedValue, withRepeat, withSequence, withSpring, withTiming, ZoomIn, ZoomOut } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { scheduleOnRN } from 'react-native-worklets';

import { kv, live, session, type Someone } from '@/data';
import { buzz, feel } from '@/feel';
import { mmss } from '@/lib/peaks';
import { type Give, type Input, PlainField } from '@/paper/forms';
import { Fibre, Ink, Stitched, Thread, usePaper } from '@/paper/kit';
import { slip } from '@/paper/Over';
import { SPRING, TYPE } from '@/theme';

import { gist, type Msg } from './rows';
import { say } from './send';
import { openDrawer } from './Drawer';
import { Stitches } from './Voice';
import { useRecorder } from './voice-box';


/** A sheet of paper, folded into a plane. */
const Plane = ({ color }: { color: string }) => (
  <Svg width={30} height={30} viewBox="0 0 30 30">
    <Path d="M2.6 13.4L27.4 2.8L20.2 25.6L13.2 18.6Z" fill={color} />
    <Path d="M27.4 2.8L13.2 18.6L12.4 27L16.4 21.8Z" fill={color} fillOpacity={0.72} />
    <Path d="M27.4 2.8L13.2 18.6" stroke="#FFF3E2" strokeOpacity={0.65} strokeWidth={1.1} />
  </Svg>
);
const Mic = ({ color }: { color: string }) => (
  <Svg width={26} height={30} viewBox="0 0 26 30">
    <Path d="M13 2.4C9.8 2.4 8.4 4.6 8.4 7.4V14C8.4 16.8 10 18.8 13 18.8S17.6 16.8 17.6 14V7.4C17.6 4.6 16.2 2.4 13 2.4Z" fill={color} />
    <Path d="M4 13.4C4.2 19 7.4 22.6 13 22.6S21.8 19 22 13.4M13 22.8C12.8 24.8 13.1 26.4 13 27.8M8.6 27.9C11 27.5 15 27.6 17.6 27.9" stroke={color} strokeWidth={2.2} strokeLinecap="round" fill="none" />
  </Svg>
);

export const Composer = memo(function Composer({ them, me, re, pen, onRe, onHeight }: { them: Someone; me: Someone; re?: Msg; /** Every new number puts the pen into your hand. */ pen: number; onRe: (m?: Msg) => void; onHeight: (h: number) => void }) {
  const t = usePaper();
  const inset = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  // For this one person. Whoever comes after them must never find a sentence that was begun for somebody else.
  const [place] = useState(() => `draft:${session.state.couple?.id ?? ''}`);
  const [text, setText] = useState(() => kv.get(place) ?? '');
  const [has, setHas] = useState(!!text.trim());
  const input = useRef<Input>(null);
  const told = useRef(0);
  const c = t.night ? '#F08A98' : t.cherry;

  useEffect(() => {
    if (re || pen) input.current?.focus();
    if (!pen) return;
    // Out of the notification shade Android hears only half of it: the cursor is there, the keyboard is not.
    const f = setTimeout(() => {
      if (KeyboardController.isVisible() || !input.current?.isFocused()) return;
      input.current.blur();
      input.current.focus();
    }, 550);
    return () => clearTimeout(f);
  }, [pen, re]);
  // Kept for the next time, but not letter by letter: each time the phone waits for its disk.
  const draft = useRef<{ v: string; f: ReturnType<typeof setTimeout> }>(undefined);
  const keep = useCallback(() => {
    if (!draft.current) return;
    const { f, v } = draft.current;
    draft.current = undefined;
    clearTimeout(f);
    if (v) kv.set(place, v);
    else kv.remove(place);
  }, [place]);
  useEffect(() => {
    const sub = AppState.addEventListener('change', keep);
    return () => {
      sub.remove();
      keep();
    };
  }, [keep]);
  const write = (v: string) => {
    // The field keeps its text itself. For most letters there is nothing to do here, and nothing is
    // drawn again. But when the line fills or empties we have to know it: a voice note takes the
    // place of the field, and the one that comes back afterwards begins with this. A browser wants all of it.
    const full = !!v.trim();
    if (full !== has || Platform.OS === 'web') setText(v);
    setHas(full);
    clearTimeout(draft.current?.f);
    draft.current = { v, f: setTimeout(keep, 600) };
    // They see that something is coming, not what.
    if (v && Date.now() - told.current > 2500) {
      told.current = Date.now();
      live.set({ typing: told.current }, true);
    } else if (!v && told.current) {
      // And that nothing comes after all.
      told.current = 0;
      live.set({ typing: undefined }, true);
    }
  };
  const give = useRef<Give>(null);
  const send = () => give.current?.((x) => {
    if (!x.trim()) return;
    told.current = 0;
    write('');
    onRe(undefined);
    return () => say({ t: 'text', text: x.trim() }, { re: re?.id });
  });

  /* ---------------------------------------------------------- the voice */
  const rec = useRecorder();
  const [locked, setLocked] = useState(false);
  const x = useSharedValue(0);
  const y = useSharedValue(0);
  const down = useSharedValue(0);
  const beat = useSharedValue(1);
  const starting = useRef<Promise<boolean> | undefined>(undefined);
  const begin = useCallback(() => {
    buzz('medium');
    starting.current = rec.start().then((ok) => {
      if (!ok) slip({ keep: 'tins', title: 'I cannot hear you', body: 'Allow the microphone for Mio Amore in the phone’s settings.' });
      return ok;
    }).catch(() => false);
    live.set({ typing: Date.now() }, true);
  }, [rec]);
  const over = useCallback(async (how: 'send' | 'drop') => {
    setLocked(false);
    await starting.current;
    if (how === 'drop') {
      feel.paper();
      live.set({ typing: undefined }, true);
      return rec.drop();
    }
    const voice = await rec.finish();
    if (!voice) live.set({ typing: undefined }, true);
    if (voice) say({ t: 'voice', voice }, { re: re?.id });
    else slip({ keep: 'tins', title: 'Hold it while you speak', body: 'Let go to send. Slide left to throw it away, up to keep it going.' });
    onRe(undefined);
  }, [onRe, re, rec]);
  const lock = useCallback(() => {
    buzz('medium');
    setLocked(true);
  }, []);
  // However long I speak, they see that something is coming.
  useEffect(() => {
    if (!rec.on) return;
    const i = setInterval(() => live.set({ typing: Date.now() }, true), 2500);
    return () => clearInterval(i);
  }, [rec.on]);
  useEffect(() => {
    if (rec.full) void over('send');
  }, [over, rec.full]);
  useEffect(() => {
    if (rec.on) beat.set(withRepeat(withSequence(withTiming(1.25, { duration: 480 }), withTiming(1, { duration: 480 })), -1));
    else beat.set(withSpring(1, SPRING.squish));
  }, [beat, rec.on]);

  const hold = usePanGesture({
    minDistance: 0,
    maxPointers: 1,
    onBegin: () => {
      'worklet';
      down.set(withSpring(1, SPRING.squish));
      scheduleOnRN(begin);
    },
    onUpdate: (e) => {
      'worklet';
      if (y.get() < -900) return;
      x.set(Math.min(0, e.translationX));
      y.set(Math.min(0, e.translationY));
      if (e.translationY < -64) {
        y.set(-999);
        scheduleOnRN(lock);
      }
    },
    onFinalize: () => {
      'worklet';
      const how = y.get() < -900 ? 'locked' : x.get() < -90 ? 'drop' : 'send';
      down.set(withSpring(0, SPRING.bouncy));
      x.set(withSpring(0, SPRING.gentle));
      y.set(0);
      if (how !== 'locked') scheduleOnRN(over, how as 'send' | 'drop');
    },
  });
  const mic = useAnimatedStyle(() => ({ transform: [{ translateX: x.get() * 0.5 }, { scale: 1 + 0.45 * down.get() }] }));
  const throwing = useAnimatedStyle(() => ({ opacity: interpolate(x.get(), [-110, -20], [0.25, 1]), transform: [{ translateX: x.get() * 0.25 }] }));
  const heart = useAnimatedStyle(() => ({ transform: [{ scale: beat.get() }] }));

  return (
    <View onLayout={(e) => onHeight(e.nativeEvent.layout.height)} style={[s.strip, { paddingBottom: Math.max(inset.bottom, 8), backgroundColor: t.night ? '#2C1F1F' : '#FFFAF0', boxShadow: `0px -3px 14px rgba(${t.shade},${t.night ? 0.5 : 0.14})` }]}>
      <View style={[StyleSheet.absoluteFill, s.clip]}>
        <Fibre />
      </View>
      <Thread width={Math.min(width, 620)} style={s.thread} />
      {re && !rec.on ? (
        <Animated.View entering={FadeIn.duration(160)} style={s.re}>
          <View style={[s.bar, { backgroundColor: t.thread }]} />
          <View style={s.reWords}>
            <Ink kind="tiny" soft>
              {re.by === me.uid ? 'To yourself' : `To ${them.name}`}
            </Ink>
            <Ink kind="small" numberOfLines={1}>
              {gist(re)}
            </Ink>
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel="Do not answer this" hitSlop={12} onPress={() => { buzz('tick'); onRe(undefined); }}>
            <Svg width={20} height={20}>
              <Path d="M4 4.4C8 8.2 12 11.8 16 15.8M16 4C12 8 8 11.6 4.2 16" stroke={t.soft} strokeWidth={2.2} strokeLinecap="round" />
            </Svg>
          </Pressable>
        </Animated.View>
      ) : null}
      <View style={s.row}>
        {rec.on ? (
          <Animated.View entering={FadeIn.duration(140)} exiting={FadeOut.duration(100)} style={s.voice}>
            <Animated.View style={heart}>
              <Svg width={20} height={20} viewBox="0 0 20 20">
                <Path d="M10 17.4C4.6 13.4 1.8 10.4 1.8 7.2C1.8 4.6 3.8 2.8 6 2.8C7.8 2.8 9.2 3.8 10 5.4C10.8 3.8 12.2 2.8 14 2.8C16.2 2.8 18.2 4.6 18.2 7.2C18.2 10.4 15.4 13.4 10 17.4Z" fill={c} />
              </Svg>
            </Animated.View>
            <Ink kind="bold" style={s.clock}>
              {mmss(rec.ms)}
            </Ink>
            <View style={s.wave}>
              <Stitches peaks={rec.level} color={t.thread} />
            </View>
            {locked ? (
              <Stitched title="Throw away" color={t.soft} onPress={() => void over('drop')} />
            ) : (
              <Animated.View style={throwing}>
                <Ink kind="small" faint numberOfLines={1}>
                  ‹ throw away
                </Ink>
              </Animated.View>
            )}
          </Animated.View>
        ) : (
          <>
            <Pressable accessibilityRole="button" accessibilityLabel="Photos, faces, drawings, notes" hitSlop={8} onPress={() => { feel.paper(); openDrawer({ them, re: re?.id, onDone: () => onRe(undefined) }); }} onPressIn={() => buzz('light')} style={({ pressed }) => [s.plus, pressed && s.pressed]}>
              <Svg width={32} height={32} viewBox="0 0 32 32">
                <Path d="M16 6.4C15.7 12 16.3 20 16 25.8M6.2 16.2C12 15.8 20 16.3 25.8 15.9" stroke={t.thread} strokeWidth={3.2} strokeLinecap="round" strokeDasharray="5.4 3.6" />
              </Svg>
            </Pressable>
            <View style={s.field}>
              <PlainField
                ref={input}
                give={give}
                value={text}
                onChangeText={write}
                placeholder={them.here ? `to ${them.name}` : 'write it down'}
                placeholderTextColor={t.faint}
                selectionColor={t.cherry}
                cursorColor={t.cherry}
                multiline
                maxLength={4000}
                maxFontSizeMultiplier={1.3}
                accessibilityLabel={them.here ? `Write to ${them.name}` : 'Write something'}
                // With a real keyboard, Enter sends and Shift+Enter starts a new line.
                onKeyPress={Platform.OS === 'web' ? (e) => {
                  const k = e as unknown as KeyboardEvent & { nativeEvent: KeyboardEvent };
                  if (k.nativeEvent.key !== 'Enter' || k.nativeEvent.shiftKey) return;
                  k.preventDefault();
                  send();
                } : undefined}
                style={[TYPE.body, s.input, { color: t.ink }]}
              />
              <View style={[s.rule, { backgroundColor: t.line }]} />
            </View>
          </>
        )}
        {has && !rec.on ? (
          <Animated.View key="send" entering={ZoomIn.springify().mass(0.6).damping(13).stiffness(260)} exiting={ZoomOut.duration(90)}>
            <Pressable accessibilityRole="button" accessibilityLabel="Send" hitSlop={8} onPress={send} onPressIn={() => buzz('light')} style={({ pressed }) => [s.go, pressed && s.pressed]}>
              <Plane color={c} />
            </Pressable>
          </Animated.View>
        ) : locked ? (
          <Pressable accessibilityRole="button" accessibilityLabel="Send the voice note" hitSlop={8} onPress={() => void over('send')} style={s.go}>
            <Plane color={c} />
          </Pressable>
        ) : (
          <GestureDetector gesture={hold}>
            <Animated.View accessible accessibilityRole="button" accessibilityLabel="Hold to record your voice" accessibilityHint="Slide left to throw it away, up to keep recording" style={[s.go, mic]}>
              <Mic color={rec.on ? c : t.soft} />
            </Animated.View>
          </GestureDetector>
        )}
      </View>
      {rec.on && !locked ? (
        <Animated.View entering={FadeIn.duration(200)} exiting={FadeOut.duration(120)} style={s.up}>
          <Svg width={22} height={34}>
            <Path d="M11 30C10.6 22 11.4 14 11 5.6M4.6 12C7 9.6 9 7.4 11.2 4.4C13 7.4 15 9.8 17.6 12" stroke={t.faint} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" fill="none" />
          </Svg>
          <Ink kind="tiny" faint center>
            keep going
          </Ink>
        </Animated.View>
      ) : null}
    </View>
  );
});

const s = StyleSheet.create({
  strip: { paddingTop: 10 },
  clip: { overflow: 'hidden', pointerEvents: 'none' },
  thread: { position: 'absolute', top: 3, alignSelf: 'center' },
  row: { flexDirection: 'row', alignItems: 'flex-end', paddingHorizontal: 10, gap: 6, minHeight: 48, maxWidth: 680, width: '100%', alignSelf: 'center' },
  plus: { width: 40, height: 46, alignItems: 'center', justifyContent: 'center' },
  pressed: { transform: [{ scale: 0.88 }] },
  field: { flex: 1, minHeight: 46, justifyContent: 'center' },
  input: { maxHeight: 128, paddingTop: 10, paddingBottom: 6, paddingHorizontal: 2, textAlignVertical: 'center', ...Platform.select({ web: { outlineStyle: 'none', resize: 'none', fieldSizing: 'content', scrollbarWidth: 'none' } as object }) },
  rule: { height: 1.5 },
  go: { width: 46, height: 46, alignItems: 'center', justifyContent: 'center' },
  re: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 20, paddingTop: 6, paddingBottom: 2, maxWidth: 680, width: '100%', alignSelf: 'center' },
  bar: { width: 2.5, alignSelf: 'stretch', borderRadius: 1 },
  reWords: { flex: 1 },
  voice: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 9, height: 46, paddingLeft: 8 },
  clock: { minWidth: 38 },
  wave: { flex: 1, overflow: 'hidden', alignItems: 'flex-end' },
  up: { position: 'absolute', right: 6, top: -74, width: 56, alignItems: 'center' },
});
