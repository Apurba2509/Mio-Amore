/**
 * Two tins and a string: the top of the chat. The string hangs still while
 * nobody speaks. It trembles while they are writing, and every message runs
 * along it, from you to them or from them to you.
 */
import { router } from 'expo-router';
import { memo, useEffect } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { cancelAnimation, Easing, useAnimatedProps, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';

import { type Someone, useLive } from '@/data';
import { feel } from '@/feel';
import { ago } from '@/lib/dates';
import { Arrow } from '@/paper/Calendar';
import { Face } from '@/paper/Face';
import { Fibre, Ink, usePaper } from '@/paper/kit';
import { SPRING } from '@/theme';

const String_ = Animated.createAnimatedComponent(Path);
const TALL = 26;

/** Where they are, in words. Never a red dot, never a reproach. */
export function whereabouts(them: Someone, live: Pick<ReturnType<typeof useLive>, 'theirs' | 'online'>, now = Date.now()): { text: string; writing: boolean } {
  const { theirs, online } = live;
  if (!them.here) return { text: '', writing: false };
  if (theirs?.typing && now - theirs.typing < 6500) return { text: 'is writing', writing: true };
  if (online) return { text: 'here now', writing: false };
  if (!theirs?.seen) return { text: '', writing: false };
  const hour = new Date(now + ((theirs.tz ?? -new Date().getTimezoneOffset()) + new Date().getTimezoneOffset()) * 60_000).getHours();
  if ((hour >= 23 || hour < 7) && now - theirs.seen > 45 * 60_000) return { text: 'asleep, probably', writing: false };
  return { text: `here ${ago(theirs.seen, now)}`, writing: false };
}

export const Strung = memo(function Strung({ them, sent, came }: { them: Someone; /** Counts up with every message that leaves. */ sent: number; /** And with every one that arrives. */ came: number }) {
  const t = usePaper();
  const inset = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const still = useReducedMotion();
  const live = useLive();
  const { text, writing } = whereabouts(them, live);

  const shake = useSharedValue(0);
  const phase = useSharedValue(0);
  const pulse = useSharedValue(-1);
  const nod = useSharedValue(0);
  useEffect(() => {
    if (still) return;
    if (writing) {
      phase.set(0);
      phase.set(withRepeat(withTiming(Math.PI * 2, { duration: 520, easing: Easing.linear }), -1));
    }
    shake.set(withTiming(writing ? 1 : 0, { duration: 380 }, (ok) => {
      'worklet';
      if (ok && !writing) cancelAnimation(phase);
    }));
  }, [phase, shake, still, writing]);
  // A message is a bump that runs along the string: from my end, or from theirs.
  useEffect(() => {
    if (!sent || still) return;
    pulse.set(0);
    pulse.set(withTiming(1, { duration: 620, easing: Easing.out(Easing.quad) }, (ok) => {
      'worklet';
      if (ok) pulse.set(-1);
    }));
    nod.set(withSequence(withTiming(0, { duration: 430 }), withTiming(1, { duration: 90 }), withSpring(0, SPRING.bouncy)));
  }, [nod, pulse, sent, still]);
  useEffect(() => {
    if (!came || still) return;
    nod.set(withSequence(withTiming(1, { duration: 90 }), withSpring(0, SPRING.bouncy)));
    pulse.set(1);
    pulse.set(withTiming(0, { duration: 560, easing: Easing.out(Easing.quad) }, (ok) => {
      'worklet';
      if (ok) pulse.set(-1);
    }));
  }, [came, nod, pulse, still]);

  const n = 44;
  const w = width;
  const line = useAnimatedProps(() => {
    const [a, ph, at] = [shake.get(), phase.get(), pulse.get()];
    let d = '';
    for (let i = 0; i <= n; i++) {
      const u = i / n;
      const ends = Math.sin(Math.PI * u);
      let y = 6 + 7.5 * ends + a * ends * 2.6 * Math.sin(u * 34 - ph);
      if (at >= 0) y -= 9 * Math.exp(-(((u - at) * 11) ** 2)) * Math.min(1, ends * 4);
      d += `${i ? 'L' : 'M'}${(u * w).toFixed(1)} ${y.toFixed(2)}`;
    }
    return { d };
  }, [w]);
  const face = useAnimatedStyle(() => ({ transform: [{ translateY: -4 * nod.get() }, { rotate: `${-7 * nod.get()}deg` }, { scale: 1 + 0.06 * nod.get() }] }));
  return (
    <View style={[s.head, { paddingTop: inset.top + 4, backgroundColor: t.night ? '#2C1F1F' : '#FFFAF0' }]}>
      <View style={[StyleSheet.absoluteFill, s.clip]}>
        <Fibre />
      </View>
      <View style={s.row}>
        <View style={s.back}>
          <Arrow to={-1} label="Back" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={them.here ? `${them.name}, ${text}` : 'Nobody yet'}
          onPress={() => {
            feel.tap();
            nod.set(withSequence(withTiming(1, { duration: 90 }), withSpring(0, SPRING.bouncy)));
          }}
          style={s.who}>
          {/* No face and no name while nobody holds the other tin. After a break-up it would look as if somebody were still there. */}
          {them.here ? (
            <Animated.View style={face}>
              <Face who={them} size={50} tilt={-3} eyes={writing ? 'happy' : 'dot'} />
            </Animated.View>
          ) : null}
          <View style={s.words}>
            <Ink kind="h2" numberOfLines={1}>
              {them.here ? them.name : 'Nobody yet'}
            </Ink>
            {text ? (
              <Ink kind="small" color={writing ? (t.night ? '#F08A98' : t.cherry) : t.faint} numberOfLines={1} style={s.status}>
                {text}
              </Ink>
            ) : null}
          </View>
        </Pressable>
      </View>
      <Svg width={w} height={TALL} style={s.string as never}>
        <Path d={`M0 0H${w}V6Q${w / 2} 21 0 6Z`} fill={t.night ? '#2C1F1F' : '#FFFAF0'} />
        <String_ animatedProps={line} stroke={`rgba(${t.shade},${t.night ? 0.5 : 0.22})`} strokeWidth={2.2} fill="none" transform="translate(0 2.4)" />
        <String_ animatedProps={line} stroke={t.thread} strokeWidth={2.2} strokeLinecap="round" fill="none" />
      </Svg>
    </View>
  );
});

const s = StyleSheet.create({
  head: { zIndex: 3, paddingBottom: 4 },
  clip: { overflow: 'hidden', pointerEvents: 'none' },
  row: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, minHeight: 56, gap: 4 },
  back: { width: 40, height: 44, alignItems: 'center', justifyContent: 'center' },
  who: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 },
  words: { flex: 1 },
  status: { marginTop: -2 },
  string: { position: 'absolute', left: 0, bottom: -20, pointerEvents: 'none' },
});
