/**
 * What comes to lie on top of a page: a sheet of paper, a slip, a question.
 * Screens call sheet.open(<Thing />), slip({...}) or await ask({...}).
 */
import { type ReactNode, useCallback, useEffect, useMemo, useSyncExternalStore } from 'react';
import { BackHandler, Keyboard, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import { useReanimatedKeyboardAnimation } from 'react-native-keyboard-controller';
import Animated, { FadeIn, FadeOut, useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { scheduleOnRN } from 'react-native-worklets';

import type { Cast } from '@/scene/FeltOtter';
import { SPRING } from '@/theme';

import type { KeepName } from './keep';
import { Fibre, Ink, Keep, Label, rest, Stitched, Tape, Thread, usePaper } from './kit';
import { Portrait } from './portrait';

interface Sheet {
  id: number;
  node: ReactNode;
  closing?: boolean;
}
export interface Slip {
  title: string;
  body?: string;
  /** Whose face, or which keepsake, comes with it. */
  cast?: Cast;
  keep?: KeepName;
  onPress?: () => void;
  ms?: number;
}
export interface Ask {
  title: string;
  body?: string;
  yes: string;
  no?: string;
  keep?: KeepName;
  cast?: Cast;
}

const hub = {
  sheet: undefined as Sheet | undefined,
  slip: undefined as (Slip & { id: number }) | undefined,
  ask: undefined as (Ask & { done: (v: boolean) => void }) | undefined,
  v: 0,
};
let nextId = 1;
const subs = new Set<() => void>();
const bump = () => {
  hub.v++;
  subs.forEach((f) => f());
};
const subscribe = (f: () => void) => {
  subs.add(f);
  return () => subs.delete(f);
};

let waiting: ReactNode;
export const sheet = {
  /** If one is open already, it is put away first, and the new one comes up after it. */
  open(node: ReactNode) {
    if (hub.sheet) {
      waiting = node;
      return this.close();
    }
    hub.sheet = { id: nextId++, node };
    bump();
  },
  close() {
    if (hub.sheet && !hub.sheet.closing) {
      // They leave together. Otherwise the keyboard stays until the sheet is quite gone.
      Keyboard.dismiss();
      hub.sheet = { ...hub.sheet, closing: true };
      bump();
    }
  },
};

/** A sheet or a question is open. Whoever wants to ask something of their own accord waits. */
export const isOpen = () => !!(hub.sheet || hub.ask);
export const useIsOpen = () => useSyncExternalStore(subscribe, isOpen, () => false);

let timer: ReturnType<typeof setTimeout> | undefined;
const hideSlip = () => {
  clearTimeout(timer);
  hub.slip = undefined;
  bump();
};
/** The note has done its work before its time was up. */
export const unslip = () => hub.slip && hideSlip();
export function slip(item: Slip) {
  clearTimeout(timer);
  hub.slip = { ...item, id: nextId++ };
  timer = setTimeout(hideSlip, item.ms ?? 3400);
  bump();
}

export const ask = (item: Ask) =>
  new Promise<boolean>((resolve) => {
    hub.ask = {
      ...item,
      done: (v) => {
        hub.ask = undefined;
        bump();
        resolve(v);
      },
    };
    bump();
  });

/** The torn upper edge of a sheet. The same width always tears the same way. */
export function Torn({ width, height = 15, color, lip }: { width: number; height?: number; color: string; lip: string }) {
  const d = useMemo(() => {
    const y = (x: number) => height * 0.42 + height * 0.14 * Math.sin(x * 0.021 + 0.7) + height * 0.09 * Math.sin(x * 0.19 + Math.sin(x * 0.07) * 2) + height * 0.06 * Math.sin(x * 0.83 + 1);
    const line = (add: number) => `M0 ${height + 1}${Array.from({ length: Math.ceil(width / 2.5) + 1 }, (_, i) => `L${(i * 2.5).toFixed(1)} ${(y(i * 2.5) + add).toFixed(2)}`).join('')}L${width} ${height + 1}Z`;
    return [line(-height * 0.2), line(height * 0.16)];
  }, [height, width]);
  return (
    <Svg width={width} height={height} style={s.torn as never}>
      <Path d={d[0]} fill={lip} />
      <Path d={d[1]} fill={color} />
    </Svg>
  );
}

/** So much of a sheet lies below the screen. */
const HIDDEN = 60;

function SheetView({ item }: { item: Sheet }) {
  const t = usePaper();
  const { width, height } = useWindowDimensions();
  const inset = useSafeAreaInsets();
  const y = useSharedValue(height);
  const kb = useReanimatedKeyboardAnimation();
  const w = Math.min(width, 560);

  const gone = useCallback(() => {
    if (hub.sheet?.id === item.id) {
      hub.sheet = waiting ? { id: nextId++, node: waiting } : undefined;
      waiting = undefined;
      bump();
    }
  }, [item.id]);
  useEffect(() => {
    if (item.closing) y.set(withTiming(height, { duration: 230 }, (ok) => ok && scheduleOnRN(gone)));
    else y.set(withSpring(0, SPRING.gentle));
  }, [gone, height, item.closing, y]);

  const drag = usePanGesture({
    activeOffsetY: 12,
    failOffsetX: [-24, 24],
    onUpdate: (e) => {
      'worklet';
      y.set(Math.max(-14, e.translationY));
    },
    onDeactivate: (e) => {
      'worklet';
      if (e.translationY > 110 || e.velocityY > 900) scheduleOnRN(sheet.close);
      else y.set(withSpring(0, SPRING.gentle));
    },
  });
  // It rests on the keyboard, and never goes up behind the clock: a tall sheet gets shorter
  // instead, and what is in it can be scrolled. (HIDDEN is the part below the screen.)
  const most = Math.round(height * 0.9) + HIDDEN;
  const free = height - inset.top - 10 + HIDDEN;
  const lying = useAnimatedStyle(() => ({ maxHeight: Math.min(most, free + kb.height.get()), transform: [{ translateY: y.get() + kb.height.get() }] }));
  const shade = useAnimatedStyle(() => ({ opacity: 1 - Math.min(1, Math.max(0, y.get() / (height * 0.6))) }));

  return (
    <View style={StyleSheet.absoluteFill} accessibilityViewIsModal>
      <Animated.View style={[StyleSheet.absoluteFill, s.shade, shade]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={sheet.close} accessibilityLabel="Close" accessibilityRole="button" />
      </Animated.View>
      <Animated.View style={[s.sheet, { width: w, left: (width - w) / 2 }, lying]}>
        <Torn width={w} color={t.ground} lip={t.night ? '#5B4A46' : '#FFFDF8'} />
        {/* Longer than the screen, so pulling it up never shows its end. */}
        <View style={[s.sheetIn, { backgroundColor: t.ground, paddingBottom: inset.bottom + 18 + HIDDEN }]}>
          <Fibre />
          <GestureDetector gesture={drag}>
            <View style={s.pull} accessibilityLabel="Pull down to put it away">
              <Thread width={58} />
            </View>
          </GestureDetector>
          {item.node}
        </View>
      </Animated.View>
    </View>
  );
}

function SlipView({ item }: { item: Slip & { id: number } }) {
  const t = usePaper();
  const inset = useSafeAreaInsets();
  const y = useSharedValue(-170);
  useEffect(() => {
    y.set(withSpring(0, SPRING.bouncy));
  }, [y]);
  const swipe = usePanGesture({
    activeOffsetY: [-8, 8],
    onUpdate: (e) => {
      'worklet';
      y.set(Math.min(10, e.translationY));
    },
    onDeactivate: (e) => {
      'worklet';
      if (e.translationY < -20) y.set(withTiming(-190, { duration: 180 }, () => scheduleOnRN(hideSlip)));
      else y.set(withSpring(0, SPRING.bouncy));
    },
  });
  // It hangs from its tape, and swings a little as it arrives.
  const a = useAnimatedStyle(() => ({ transform: [{ translateY: y.get() }, { rotate: `${-1.2 + y.get() * 0.03}deg` }] }));
  return (
    <Animated.View exiting={FadeOut.duration(160)} style={[s.slipWrap, { top: inset.top + 16 }]}>
      <GestureDetector gesture={swipe}>
        <Animated.View style={[s.hang, a]} accessibilityLiveRegion="polite">
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${item.title}. ${item.body ?? ''}`}
            onPress={() => {
              hideSlip();
              item.onPress?.();
            }}
            style={[s.slip, { backgroundColor: t.cream.bg }, rest(t, 3)]}>
            <View style={s.under}>
              <Fibre card strength={0.8} />
            </View>
            {item.cast ? <Portrait cast={item.cast} size={58} /> : item.keep ? <Keep name={item.keep} size={72} style={s.keep} /> : <View style={s.indent} />}
            <View style={s.words}>
              <Ink kind="h3" color={t.cream.ink} numberOfLines={2}>
                {item.title}
              </Ink>
              {item.body ? (
                <Ink color={t.cream.ink} style={s.dim} numberOfLines={3}>
                  {item.body}
                </Ink>
              ) : null}
            </View>
          </Pressable>
          <Tape style={s.tape} tilt={-2} />
        </Animated.View>
      </GestureDetector>
    </Animated.View>
  );
}

/** A card laid on the table in front of you: it comes the last bit of the way, it does not jump. */
const laid = () => {
  'worklet';
  return {
    initialValues: { opacity: 0, transform: [{ translateY: 18 }, { scale: 0.94 }] },
    animations: { opacity: withTiming(1, { duration: 140 }), transform: [{ translateY: withSpring(0, SPRING.squish) }, { scale: withSpring(1, SPRING.squish) }] },
  };
};

function AskView({ item }: { item: NonNullable<typeof hub.ask> }) {
  const t = usePaper();
  return (
    <Animated.View entering={FadeIn.duration(160)} exiting={FadeOut.duration(140)} style={[StyleSheet.absoluteFill, s.shade, s.askWrap]} accessibilityViewIsModal>
      <Pressable style={StyleSheet.absoluteFill} onPress={() => item.done(false)} accessibilityLabel="Cancel" accessibilityRole="button" />
      <Animated.View entering={laid} style={[s.ask, { backgroundColor: t.cream.bg }, rest(t, 3)]}>
        <View style={s.under}>
          <Fibre card strength={0.8} />
        </View>
        {item.cast ? <Portrait cast={item.cast} size={92} /> : item.keep ? <Keep name={item.keep} size={104} style={s.keep} /> : null}
        <Ink kind="h2" center color={t.cream.ink}>
          {item.title}
        </Ink>
        {item.body ? (
          <Ink center color={t.cream.ink} style={s.dim}>
            {item.body}
          </Ink>
        ) : null}
        <Label title={item.yes} onPress={() => item.done(true)} style={s.yes} />
        {item.no !== undefined ? <Stitched title={item.no || 'Not now'} color={t.cream.ink} onPress={() => item.done(false)} style={s.no} /> : null}
      </Animated.View>
    </Animated.View>
  );
}

export function Over() {
  useSyncExternalStore(subscribe, () => hub.v, () => hub.v);
  const { sheet: sh, slip: sl, ask: q } = hub;
  useEffect(() => {
    if (!sh && !q) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (hub.ask) hub.ask.done(false);
      else sheet.close();
      return true;
    });
    return () => sub.remove();
  }, [q, sh]);
  return (
    <>
      {sh ? <SheetView key={sh.id} item={sh} /> : null}
      {q ? <AskView item={q} /> : null}
      {sl ? <SlipView key={sl.id} item={sl} /> : null}
    </>
  );
}

const s = StyleSheet.create({
  shade: { backgroundColor: 'rgba(28,14,12,0.55)' },
  torn: { marginBottom: -1 },
  sheet: { position: 'absolute', bottom: -60 },
  sheetIn: { paddingHorizontal: 22, flexShrink: 1 },
  pull: { alignItems: 'center', paddingTop: 6, paddingBottom: 14, marginHorizontal: -22 },
  slipWrap: { position: 'absolute', left: 18, right: 18, alignItems: 'center', pointerEvents: 'box-none' },
  hang: { width: '100%', maxWidth: 430 },
  slip: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 12, paddingLeft: 8, paddingRight: 20, minHeight: 72 },
  under: { ...StyleSheet.absoluteFill, overflow: 'hidden', pointerEvents: 'none' },
  keep: { marginVertical: -8 },
  indent: { width: 8 },
  words: { flex: 1, gap: 1 },
  dim: { opacity: 0.8 },
  tape: { position: 'absolute', top: -13 },
  askWrap: { alignItems: 'center', justifyContent: 'center', padding: 28 },
  ask: { width: '100%', maxWidth: 380, paddingHorizontal: 26, paddingVertical: 28, alignItems: 'center', gap: 8, transform: [{ rotate: '-0.6deg' }] },
  yes: { alignSelf: 'center', marginTop: 14 },
  no: { alignSelf: 'center', marginTop: 10 },
});
