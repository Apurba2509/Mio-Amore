/**
 * What the two of you talk on. One thing alone decides when this page moves, and this is it.
 *
 * Either it lies at its end. Then it stays there, softly, whatever is said and wherever the keyboard goes.
 * Or a finger has moved it away from there. Then nothing moves it any more but a finger, and the keyboard,
 * by exactly as much as that has grown.
 *
 * Before, four effects and a handful of timers each meant well. Somebody had scrolled up a little, the other
 * one sent two messages, and the page went up and down ten times.
 *
 * All of it happens on the animation thread: a phone that is busy drawing a photo still keeps to this. The
 * twin for browsers is `Held.web.tsx`.
 */
import { type ComponentRef, type Ref, useCallback, useEffect, useMemo } from 'react';
import { type LayoutChangeEvent, type ScrollView, type ScrollViewProps, StyleSheet } from 'react-native';
import { ClippingScrollView, useKeyboardHandler } from 'react-native-keyboard-controller';
import Animated, { type AnimatedRef, cancelAnimation, scrollTo, type SharedValue, useAnimatedProps, useAnimatedReaction, useAnimatedRef, useAnimatedScrollHandler, useAnimatedStyle, useSharedValue, withDelay, withSpring, withTiming } from 'react-native-reanimated';
import { scheduleOnRN, scheduleOnUI } from 'react-native-worklets';

import { SPRING } from '@/theme';

import type { Held, Holding } from './holds';

/** This close to the end still counts as being there. Less than the smallest message. */
const NEAR = 30;
/** Further away than this, a button leads back. */
const FAR = 260;
/** So long after something was added the page goes along softly. Everything else is only put right, at once. */
const SOFT = 450;
/** A new page still finds out how long it really is. That is not for anybody to see. */
const YOUNG = 1600;
/** After sending, the strip gets lower first and the message comes a moment later. Not down and then up again. */
const PATIENCE = 140;
/** After this long somebody looks once more whether it really lies where it should. */
const TWICE = 240;
const GLIDE = { ...SPRING.gentle, overshootClamping: true };

type Values = {
  /** Where it lies, how much of it can be seen, and how long it is. */
  y: SharedValue<number>;
  page: SharedValue<number>;
  size: SharedValue<number>;
  /** How much of its lower end the strip to write on covers. */
  room: SharedValue<number>;
  /** How far the keyboard has pushed it up right now, and the room that was made for that. */
  lift: SharedValue<number>;
  under: SharedValue<number>;
  /** What there really is below the last message. It grows at once, and shrinks when everything lies still. */
  pad: SharedValue<number>;
  /** On the way to its end: what is still missing, and how fast that gets less. */
  going: SharedValue<boolean>;
  gap: SharedValue<number>;
  speed: SharedValue<number>;
  stuck: SharedValue<boolean>;
  /** A finger lies on it. A finger was the last to move it. */
  finger: SharedValue<boolean>;
  byHand: SharedValue<boolean>;
  ready: SharedValue<boolean>;
  young: SharedValue<number>;
  soft: SharedValue<number>;
  twice: SharedValue<number>;
  /** Where it lay, how high the keyboard was, and what was missing to the end when the keyboard began to move. */
  from: SharedValue<number>;
  was: SharedValue<number>;
  rest: SharedValue<number>;
  /** How far the strip sinks behind the keyboard: its lower edge is only there for phones without buttons. */
  sunk: SharedValue<number>;
};
type At = AnimatedRef<Animated.ScrollView>;
type Box = ComponentRef<typeof ScrollView>;

/** Where it lies when it is at its end. */
function end(v: Values) {
  'worklet';
  return Math.max(0, v.size.get() + v.room.get() + v.lift.get() - v.page.get());
}
/** Where it really lies is only heard a picture later. Until then this counts. */
function lay(v: Values, at: At, y: number) {
  'worklet';
  if (!v.page.get()) return;
  v.y.set(y);
  scrollTo(at, 0, y, false);
}
function place(v: Values, at: At) {
  'worklet';
  lay(v, at, Math.max(0, end(v) - v.gap.get()));
}
/** What is missing to the end. A finger may leave it a little above that. If nobody has touched it, it belongs at the end, whatever we have heard. */
function rest(v: Values) {
  'worklet';
  const left = end(v) - v.y.get();
  return v.byHand.get() && left > 0 && left <= NEAR ? left : 0;
}
function fit(v: Values) {
  'worklet';
  v.pad.set(v.room.get() + v.under.get());
}
/** Nobody else has it in hand: then it belongs at its end. */
function hold(v: Values, at: At) {
  'worklet';
  if (v.ready.get() && v.stuck.get() && !v.byHand.get() && !v.finger.get() && !v.going.get()) place(v, at);
}
/**
 * What has only just been added may not be laid out yet, and then a page can not scroll that far. While the
 * app is put aside, Android lays out nothing at all. So once more, a moment later.
 */
function again(v: Values, at: At) {
  'worklet';
  v.twice.set(0);
  v.twice.set(withDelay(TWICE, withTiming(1, { duration: 1 }, (done) => {
    'worklet';
    if (done) hold(v, at);
  })));
}
function glide(v: Values, at: At, gap: number) {
  'worklet';
  const velocity = v.going.get() ? v.speed.get() : 0;
  const way = withSpring(0, { ...GLIDE, velocity }, (done) => {
    'worklet';
    if (!done) return;
    v.going.set(false);
    fit(v);
    again(v, at);
  });
  v.going.set(true);
  v.byHand.set(false);
  v.gap.set(gap);
  v.gap.set(gap < 0 ? withDelay(PATIENCE, way) : way);
}
/** Not on its way any more. Nothing of the way that was left may count later. */
function halt(v: Values) {
  'worklet';
  if (!v.going.get()) return;
  v.going.set(false);
  cancelAnimation(v.gap);
  v.gap.set(0);
}
/** The keyboard goes somewhere. The library's own list takes every change of its height for a keyboard that opens, and jumps by all of it. */
function carry(v: Values, at: At, e: { height: number; progress: number }) {
  'worklet';
  const lift = Math.max(0, e.height - e.progress * v.sunk.get());
  if (lift === v.lift.get()) return;
  v.lift.set(lift);
  if (!v.ready.get()) return;
  if (v.going.get()) place(v, at);
  else if (v.stuck.get()) lay(v, at, Math.max(0, end(v) - v.rest.get()));
  else lay(v, at, Math.min(end(v), Math.max(0, v.from.get() + lift - v.was.get())));
}

export function useHeld({ room: first, sunk: deep, onLow, onStuck }: Holding): Held {
  const at = useAnimatedRef<Animated.ScrollView>();
  const y = useSharedValue(0);
  const page = useSharedValue(0);
  const size = useSharedValue(0);
  const room = useSharedValue(first);
  const lift = useSharedValue(0);
  const under = useSharedValue(0);
  const pad = useSharedValue(first);
  const going = useSharedValue(false);
  const gap = useSharedValue(0);
  const speed = useSharedValue(0);
  const stuck = useSharedValue(true);
  const finger = useSharedValue(false);
  const byHand = useSharedValue(false);
  const ready = useSharedValue(false);
  const young = useSharedValue(0);
  const soft = useSharedValue(0);
  const twice = useSharedValue(0);
  const from = useSharedValue(0);
  const was = useSharedValue(0);
  const left = useSharedValue(0);
  const sunk = useSharedValue(deep);
  const v = useMemo<Values>(() => ({ y, page, size, room, lift, under, pad, going, gap, speed, stuck, finger, byHand, ready, young, soft, twice, from, was, rest: left, sunk }), [byHand, finger, from, gap, going, left, lift, pad, page, ready, room, size, soft, speed, stuck, sunk, twice, under, was, y, young]);
  useEffect(() => sunk.set(deep), [deep, sunk]);

  // Something was said, or the strip has another line.
  useAnimatedReaction(
    // Only these three are named here. If all of `v` were, this would be worked out with every step of a scroll.
    () => ({ size: size.get(), room: room.get(), page: page.get() }),
    (now, old) => {
      if (!old || (now.size === old.size && now.room === old.room && now.page === old.page)) return;
      v.pad.set(Math.max(v.pad.get(), now.room + v.under.get()));
      const before = Math.max(0, old.size + old.room + v.lift.get() - old.page);
      const here = v.going.get() ? before - v.gap.get() : v.byHand.get() ? v.y.get() : before;
      if (!v.ready.get() || !v.stuck.get() || v.finger.get()) {
        if (!v.going.get()) fit(v);
        return;
      }
      if (Date.now() < v.young.get()) {
        halt(v);
        v.gap.set(0);
        fit(v);
        place(v, at);
        again(v, at);
      } else if (now.room !== old.room || Date.now() < v.soft.get()) glide(v, at, end(v) - here);
      // Something further up turned out to be a little taller than it was thought to be.
      else if (v.going.get() || Math.abs(before - here) < 2) {
        place(v, at);
        again(v, at);
      }
    },
  );
  useAnimatedReaction(
    () => gap.get(),
    (now, old) => {
      if (old === null || now === old) return;
      v.speed.set((now - old) * 60);
      if (v.going.get()) place(v, at);
      // The last step of the way.
      else if (!now) hold(v, at);
    },
  );
  useAnimatedReaction(
    () => !v.ready.get() || v.stuck.get() || end(v) - v.y.get() < FAR,
    (low, old) => {
      if (old !== null && low !== old) scheduleOnRN(onLow, low);
    },
  );
  useAnimatedReaction(
    () => stuck.get(),
    (now, old) => {
      if (old !== null && now !== old) scheduleOnRN(onStuck, now);
    },
  );

  return useMemo<Held>(() => {
    const down = (softly = true) => scheduleOnUI(() => {
      'worklet';
      const left = end(v) - (v.going.get() ? end(v) - v.gap.get() : v.y.get());
      v.stuck.set(true);
      v.byHand.set(false);
      if (softly && Math.abs(left) > 1) return glide(v, at, left);
      halt(v);
      v.gap.set(0);
      fit(v);
      place(v, at);
      again(v, at);
    });
    return {
      Scroll: function HeldPage(p) {
        return <Page {...p} v={v} at={at} />;
      },
      begin: () => {
        v.ready.set(true);
        v.young.set(Date.now() + YOUNG);
        down(false);
      },
      down,
      leave: () => {
        scheduleOnUI(() => {
          'worklet';
          halt(v);
          v.byHand.set(false);
          v.stuck.set(false);
        });
      },
      look: () => scheduleOnUI(() => {
        'worklet';
        if (!v.going.get()) v.stuck.set(end(v) - v.y.get() <= NEAR);
      }),
      hold: () => scheduleOnUI(() => {
        'worklet';
        hold(v, at);
        again(v, at);
      }),
      expect: () => v.soft.set(Date.now() + SOFT),
      cover: (h) => v.room.set(h),
    };
  }, [at, v]);
}

const Clip = Animated.createAnimatedComponent(ClippingScrollView);

function Page({ v, at, ref, onLayout, onContentSizeChange, children, ...p }: ScrollViewProps & { v: Values; at: At; ref?: Ref<Box> }) {
  const both = useCallback((it: Animated.ScrollView | null) => {
    if (it) at(it);
    const box = it as Box | null;
    if (typeof ref === 'function') ref(box);
    else if (ref) ref.current = box;
  }, [at, ref]);
  const touch = useAnimatedScrollHandler({
    onBeginDrag: () => {
      v.finger.set(true);
      v.byHand.set(true);
      halt(v);
    },
    onScroll: (e) => {
      v.y.set(e.contentOffset.y);
      if (v.byHand.get() && v.ready.get()) v.stuck.set(end(v) - e.contentOffset.y <= NEAR);
    },
    onEndDrag: () => {
      v.finger.set(false);
      if (!v.going.get()) fit(v);
    },
  });
  useKeyboardHandler(
    {
      onStart: (e) => {
        'worklet';
        v.from.set(v.y.get());
        v.was.set(v.lift.get());
        v.rest.set(rest(v));
        // Room first, or there is nowhere to go.
        const to = Math.max(0, e.height - e.progress * v.sunk.get());
        if (to <= v.under.get()) return;
        v.under.set(to);
        v.pad.set(Math.max(v.pad.get(), v.room.get() + to));
      },
      onMove: (e) => {
        'worklet';
        carry(v, at, e);
      },
      onInteractive: (e) => {
        'worklet';
        carry(v, at, e);
      },
      onEnd: (e) => {
        'worklet';
        carry(v, at, e);
        v.under.set(v.lift.get());
        if (!v.going.get()) fit(v);
      },
    },
    [at, v],
  );
  const { pad, lift, gap } = v;
  const below = useAnimatedProps(() => ({ contentInsetBottom: pad.get() }));
  // Nobody sees this one. A scroll that is asked for up here is carried out together with the next change to
  // the page, so there has to be one, or the words come a picture later than the strip they lie on.
  const along = useAnimatedStyle(() => ({ transform: [{ translateY: lift.get() + gap.get() }] }));
  return (
    <>
      <Clip animatedProps={below} style={s.clip}>
        <Animated.ScrollView
          // It hears everything about scrolling, wherever it is put. Before the rest: the list wants to hear it as well.
          onScrollBeginDrag={touch as never}
          {...p}
          ref={both as never}
          onLayout={(e: LayoutChangeEvent) => {
            v.page.set(e.nativeEvent.layout.height);
            onLayout?.(e);
          }}
          onContentSizeChange={(w: number, h: number) => {
            v.size.set(h);
            onContentSizeChange?.(w, h);
          }}>
          {children}
        </Animated.ScrollView>
      </Clip>
      <Animated.View style={[s.none, along]} />
    </>
  );
}

const s = StyleSheet.create({
  clip: { flexGrow: 1, flexShrink: 1 },
  none: { position: 'absolute', display: 'none' },
});
