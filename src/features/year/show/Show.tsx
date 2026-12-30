/**
 * The player. Pages are sheets of coloured paper that are laid over each other, with a torn edge. They go on by
 * themselves, a tap goes on or back, a finger that rests holds everything, and one can also pull a sheet by hand.
 */
import { createPicture, Picture, Skia } from '@shopify/react-native-skia';
import { memo, type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { type LayoutRectangle, Pressable, StyleSheet, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, { Easing, FadeIn, interpolateColor, makeMutable, type SharedValue, useAnimatedStyle, useDerivedValue, useFrameCallback, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { scheduleOnRN } from 'react-native-worklets';

import { buzz, play } from '@/feel';
import { Fibre } from '@/paper/kit';
import { useIsOpen } from '@/paper/Over';
import { useAwake } from '@/scene/clock';
import { Drawn } from '@/scene/Drawn';

import type { Clock } from './time';

export interface SceneProps {
  t: Clock;
  /** 0 as long as it is here, 1 when the next sheet lies over it. */
  leave: SharedValue<number>;
  /** This is the page one looks at. */
  live: boolean;
  w: number;
  h: number;
  /** Where the bars end, and where the thumb begins. */
  top: number;
  bottom: number;
  /** On to the next one, or all the way back. */
  next: () => void;
  again: () => void;
  /** This page waits for an answer, or not any more. */
  wait: (on: boolean) => void;
  /** Whoever wants to go on from here gets this instead, once: it opens something first, and then calls `next` itself. */
  door: (open: (() => void) | undefined) => void;
}
export interface Page {
  key: string;
  /** Seconds until it goes on by itself. 0: it waits for a tap. */
  secs: number;
  bg: string;
  /** Of the bars above, and of what is written small. */
  ink: string;
  /** Where the sheet comes from. */
  from?: 'right' | 'below' | 'above';
  /** It lies there already when the page before it has opened up. */
  under?: boolean;
  scene: (p: SceneProps) => ReactNode;
}

/** No show has more pages than this. */
const MOST = 20;
const TURN = { duration: 640, easing: Easing.bezier(0.32, 0.02, 0.12, 1) };
/** The sheet below moves as well, but not as far: that makes it lie deeper. */
const SLOW = 0.26;

/** A torn edge that runs down, as long as the sheet is high. */
const torn = (long: number, seed: number) => {
  let d = 'M14 0';
  let y = 0;
  for (let i = 0; y < long; i++) {
    const r = Math.sin((i + seed) * 91.7) * 43758.5;
    y += 5 + (r - Math.floor(r)) * 8;
    const q = Math.sin((i + seed) * 37.3) * 23421.6;
    d += `L${(3 + (q - Math.floor(q)) * 7).toFixed(1)} ${Math.min(long, y).toFixed(1)}`;
  }
  return `${d}L14 ${long}Z`;
};
const Edge = memo(function Edge({ from, w, h, bg }: { from: NonNullable<Page['from']>; w: number; h: number; bg: string }) {
  const long = from === 'right' ? h : w;
  const [lip, body] = useMemo(() => [torn(long, 3), torn(long, 11)], [long]);
  const turn = from === 'right' ? undefined : [{ rotate: from === 'below' ? '90deg' : '-90deg' }];
  // Drawn as a left edge, and laid along the top or the bottom if that is where it comes in.
  const place = from === 'right' ? { left: -46, top: 0 } : from === 'below' ? { left: w / 2 - 30, top: -16 - long / 2 } : { left: w / 2 - 30, bottom: -16 - long / 2 };
  return (
    <View style={[s.edge, { width: 60, height: long }, place, turn && { transform: turn }]}>
      <Svg width={60} height={long}>
        <Defs>
          <LinearGradient id="e" x1="0" y1="0" x2="1" y2="0">
            <Stop offset="0" stopColor="#1E0A08" stopOpacity={0} />
            <Stop offset="1" stopColor="#1E0A08" stopOpacity={0.34} />
          </LinearGradient>
        </Defs>
        <Rect x={0} y={0} width={42} height={long} fill="url(#e)" />
        <Path d={lip} fill="#FFFDF8" transform="translate(30 0)" />
        <Path d={body} fill={bg} transform="translate(34 0)" />
      </Svg>
    </View>
  );
});

const Sheet = memo(function Sheet({ k, page, nextFrom, cam, w, h, children }: { k: number; page: Page; nextFrom: NonNullable<Page['from']>; cam: SharedValue<number>; w: number; h: number; children: ReactNode }) {
  const from = page.from ?? 'right';
  const { under } = page;
  const a = useAnimatedStyle(() => {
    const d = k - cam.get();
    if (d >= 1 || d <= -1) return { transform: [{ translateX: d > 0 ? w * 1.2 : -w * 1.2 }, { translateY: 0 }] };
    if (d > 0) return { transform: [{ translateX: !under && from === 'right' ? d * w : 0 }, { translateY: under || from === 'right' ? 0 : from === 'below' ? d * h : -d * h }] };
    return { transform: [{ translateX: nextFrom === 'right' ? d * w * SLOW : 0 }, { translateY: nextFrom === 'right' ? 0 : nextFrom === 'below' ? d * h * SLOW : -d * h * SLOW }] };
  });
  const shade = useAnimatedStyle(() => ({ opacity: Math.max(0, Math.min(1, cam.get() - k)) * 0.42 }));
  return (
    <Animated.View style={[s.sheet, { width: w, height: h, zIndex: under ? 0 : k + 1 }, a]}>
      {under || !k ? null : <Edge from={from} w={w} h={h} bg={page.bg} />}
      {/* The paper itself never holds a finger back: below it lies what turns the pages. */}
      <View style={[s.paper, { backgroundColor: page.bg }]}>
        <View style={s.none}>
          <Fibre card strength={0.9} />
        </View>
        {children}
      </View>
      <Animated.View style={[StyleSheet.absoluteFill, s.shade, shade]} />
    </Animated.View>
  );
});

const THIN = 3.4;
/** How far one is. Drawn and not made of views: it moves all the time, and a view that moves costs the whole page. */
function Seam({ w, cam, now, waits, clocks, secs, inks }: { waits: SharedValue<number>; w: number; cam: SharedValue<number>; now: SharedValue<number>; clocks: Clock[]; secs: number[]; inks: string[] }) {
  const n = secs.length;
  const long = (w - 5 * (n - 1)) / n;
  const paint = useMemo(() => {
    const p = Skia.Paint();
    p.setAntiAlias(true);
    return p;
  }, []);
  const colours = useMemo(() => inks.map((c) => Skia.Color(c)), [inks]);
  // In steps of half a point. It would be drawn sixty times a second otherwise, for ten steps that one can see.
  const steps = Math.max(1, Math.round(long * 2));
  const step = useDerivedValue(() => {
    const k = now.get();
    if (waits.get()) return 0;
    return secs[k] ? Math.floor(Math.min(1, clocks[k].get() / secs[k]) * steps) : steps;
  });
  const tint = useDerivedValue(() => Math.max(0, Math.min(n - 1, Math.round(cam.get()))));
  const picture = useDerivedValue(() => {
    const k = now.get();
    const here = step.get() / steps;
    const colour = colours[tint.get()];
    return createPicture((c) => {
      paint.setColor(colour);
      for (let i = 0; i < n; i++) {
        const x = i * (long + 5);
        const p = i < k ? 1 : i > k ? 0 : here;
        paint.setAlphaf(0.28);
        c.drawRRect(Skia.RRectXY(Skia.XYWHRect(x, 0, long, THIN), THIN / 2, THIN / 2), paint);
        if (p <= 0) continue;
        paint.setAlphaf(1);
        c.drawRRect(Skia.RRectXY(Skia.XYWHRect(x, 0, Math.max(THIN, long * p), THIN), THIN / 2, THIN / 2), paint);
      }
    });
  });
  return <Drawn width={w} height={THIN + 1}><Picture picture={picture} /></Drawn>;
}

export function Show({ pages, onClose, tools, start = 0 }: { pages: Page[]; onClose: () => void; /** While building: not from the beginning. */ start?: number; /** More for the bar on top. */ tools?: (ink: SharedValue<string>) => ReactNode }) {
  const inset = useSafeAreaInsets();
  const [box, setBox] = useState<LayoutRectangle>();
  const [i, setI] = useState(start);
  const at = useRef(start);
  const awake = useAwake();
  const calm = useReducedMotion();
  const cam = useSharedValue(start);
  const now = useSharedValue(start);
  const held = useSharedValue(0);
  const waits = useSharedValue(0);
  const fired = useSharedValue(-1);
  // One for every page there can be. While the year is still being counted there is only the cover.
  const [clocks] = useState(() => Array.from({ length: MOST }, () => makeMutable(0)));
  const secs = useMemo(() => pages.map((p) => (calm ? 0 : p.secs)), [calm, pages]);
  const last = pages.length - 1;

  const to = useCallback((k: number, how: 'turn' | 'cut' = 'turn') => {
    if (k < 0 || k > last || k === at.current) return cam.set(withTiming(at.current, TURN));
    if (k !== at.current) clocks[k].set(0);
    at.current = k;
    now.set(k);
    waits.set(0);
    setI(k);
    if (how === 'cut') return cam.set(k);
    cam.set(withTiming(k, TURN));
    play('paper', 0.5);
    buzz('light');
  }, [cam, clocks, last, now, waits]);
  const doors = useRef(new Map<number, () => void>());
  const door = useCallback((k: number, open: (() => void) | undefined) => {
    if (open) doors.current.set(k, open);
    else doors.current.delete(k);
  }, []);
  const next = useCallback(() => {
    const open = doors.current.get(at.current);
    if (open) {
      doors.current.delete(at.current);
      cam.set(withTiming(at.current, TURN));
      return open();
    }
    to(at.current + 1, pages[at.current + 1]?.under ? 'cut' : 'turn');
  }, [cam, pages, to]);
  const back = useCallback(() => to(at.current - 1, pages[at.current]?.under ? 'cut' : 'turn'), [pages, to]);
  const again = useCallback(() => to(0, 'cut'), [to]);
  const wait = useCallback((on: boolean) => waits.set(on ? 1 : 0), [waits]);

  const owed = useSharedValue(0);
  const frame = useFrameCallback((f) => {
    'worklet';
    if (held.get()) return;
    // Sixty times a second, also on a screen that could do it twice as often: nobody sees more, and the phone stays cool.
    const ms = owed.get() + Math.min(50, f.timeSincePreviousFrame ?? 16);
    if (ms < 15) return owed.set(ms);
    owed.set(0);
    const k = now.get();
    const x = clocks[k].get() + ms / 1000;
    clocks[k].set(x);
    if (secs[k] && !waits.get() && x >= secs[k] && fired.get() !== k && k < last) {
      fired.set(k);
      scheduleOnRN(next);
    }
    if (fired.get() !== k) fired.set(-1);
  }, false);
  const { setActive } = frame;
  // Whoever writes their wish down does not want to find another page when they are done.
  const writing = useIsOpen();
  useEffect(() => setActive(awake && !!box && !writing), [awake, box, setActive, writing]);

  const pan = usePanGesture({
    activeOffsetX: [-14, 14],
    failOffsetY: [-26, 26],
    onUpdate: (e) => {
      'worklet';
      const w = box?.width ?? 1;
      const k = now.get();
      const d = -e.translationX / w;
      // At both ends it only gives a little.
      cam.set(k + (k + d < 0 || k + d > last ? d * 0.16 : Math.max(-1, Math.min(1, d))));
    },
    onDeactivate: (e) => {
      'worklet';
      const w = box?.width ?? 1;
      const far = -e.translationX / w;
      if (!e.canceled && (far > 0.2 || e.velocityX < -520)) scheduleOnRN(next);
      else if (!e.canceled && (far < -0.2 || e.velocityX > 520)) scheduleOnRN(back);
      else cam.set(withTiming(now.get(), TURN));
    },
  });

  const inks = useMemo(() => pages.map((p) => p.ink), [pages]);
  const steps = useMemo(() => pages.map((_, k) => k), [pages]);
  const ink = useDerivedValue(() => (steps.length > 1 ? interpolateColor(cam.get(), steps, inks) : inks[0]));
  const chrome = useAnimatedStyle(() => ({ opacity: withTiming(held.get() ? 0 : 1, { duration: 160 }) }));
  const cross = useAnimatedStyle(() => ({ backgroundColor: ink.get() }));
  const top = inset.top + 62;
  const bottom = inset.bottom + 26;

  return (
    <View style={[s.fill, { backgroundColor: pages[0].bg }]} onLayout={(e) => setBox(e.nativeEvent.layout)}>
      {box ? (
        <GestureDetector gesture={pan}>
          <View style={s.fill} collapsable={false}>
            {/* Below everything: what nobody else wants to have goes on or back. */}
            <View style={s.hands}>
              <Pressable accessibilityRole="button" accessibilityLabel="One page back" style={s.left} delayLongPress={170} onPress={back} onLongPress={() => held.set(1)} onPressOut={() => held.set(0)} />
              <Pressable accessibilityRole="button" accessibilityLabel="Next page" style={s.right} delayLongPress={170} onPress={next} onLongPress={() => held.set(1)} onPressOut={() => held.set(0)} />
            </View>
            {pages.map((p, k) => (Math.abs(k - i) > 1 ? null : (
              <Sheet key={p.key} k={k} page={p} nextFrom={pages[k + 1]?.from ?? 'right'} cam={cam} w={box.width} h={box.height}>
                <Scene page={p} k={k} live={k === i} cam={cam} clock={clocks[k]} w={box.width} h={box.height} top={top} bottom={bottom} next={next} again={again} wait={wait} door={door} />
              </Sheet>
            )))}
          </View>
        </GestureDetector>
      ) : null}
      <Animated.View style={[s.bar, { top: inset.top + 10 }, chrome]}>
        <View style={s.seam} accessible accessibilityLabel={`Page ${i + 1} of ${pages.length}`}>
          {box && last ? <Animated.View entering={FadeIn.duration(500)}><Seam w={box.width - 32} cam={cam} now={now} waits={waits} clocks={clocks} secs={secs} inks={inks} /></Animated.View> : null}
        </View>
        <View style={s.tools}>
          {tools?.(ink)}
          <Pressable accessibilityRole="button" accessibilityLabel="Close" hitSlop={14} onPress={onClose} style={s.close}>
            <Animated.View style={[s.cross, s.one, cross]} />
            <Animated.View style={[s.cross, s.two, cross]} />
          </Pressable>
        </View>
      </Animated.View>
    </View>
  );
}

/** A page only knows its own clock. It is drawn once, and then everything on it moves without being drawn again. */
const Scene = memo(function Scene({ page, k, cam, clock, door, ...p }: { page: Page; k: number; cam: SharedValue<number>; clock: Clock; door: (k: number, open: (() => void) | undefined) => void } & Omit<SceneProps, 't' | 'leave' | 'door'>) {
  const leave = useDerivedValue(() => Math.max(0, Math.min(1, cam.get() - k)));
  const mine = useCallback((open: (() => void) | undefined) => door(k, open), [door, k]);
  return <>{page.scene({ t: clock, leave, door: mine, ...p })}</>;
});

const s = StyleSheet.create({
  fill: { flex: 1, overflow: 'hidden' },
  sheet: { position: 'absolute', left: 0, top: 0, pointerEvents: 'box-none' },
  none: { ...StyleSheet.absoluteFill, pointerEvents: 'none' },
  paper: { ...StyleSheet.absoluteFill, overflow: 'hidden', pointerEvents: 'box-none' },
  shade: { backgroundColor: '#1A0A0A', pointerEvents: 'none' },
  edge: { position: 'absolute', pointerEvents: 'none' },
  hands: { ...StyleSheet.absoluteFill, flexDirection: 'row' },
  left: { flex: 3 },
  right: { flex: 7 },
  bar: { position: 'absolute', left: 16, right: 16, gap: 8, zIndex: 100, pointerEvents: 'box-none' },
  seam: { height: THIN + 1 },
  tools: { flexDirection: 'row', justifyContent: 'flex-end', alignItems: 'center', gap: 18, pointerEvents: 'box-none' },
  close: { width: 26, height: 26, alignItems: 'center', justifyContent: 'center' },
  cross: { position: 'absolute', width: 20, height: 2.6, borderRadius: 2 },
  one: { transform: [{ rotate: '45deg' }] },
  two: { transform: [{ rotate: '-45deg' }] },
});
