/**
 * One more scoop. It swings over the pile, a tap lets it fall. What lies crooked makes the whole
 * pile sway, and what lies perfectly calms it down again. A little flag shows how high the other
 * one got, and while they are at it too, how high they are right now.
 *
 * Everything that moves is worked out on the thread that draws. There are only fourteen scoops:
 * the lowest one, long out of sight, becomes the next one on top. So nothing is ever built while
 * playing, and it stays smooth at a hundred scoops.
 */
import { memo, type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { GestureDetector, useTapGesture } from 'react-native-gesture-handler';
import Animated, { FadeIn, FadeOut, type SharedValue, useAnimatedStyle, useFrameCallback, useSharedValue, withTiming, ZoomIn } from 'react-native-reanimated';
import Svg, { Circle, Defs, G, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { scheduleOnRN } from 'react-native-worklets';

import { live, type Someone, useLive } from '@/data';
import { buzz, feel, play as sound } from '@/feel';
import { Fibre, Ink, Label, rest, usePaper } from '@/paper/kit';
import { Portrait } from '@/paper/portrait';
import { useAwake } from '@/scene/clock';

import { type Cones, CONES, highest, landing } from '../rules';
import { keptBy } from '../table';
import type { Playing } from '../useGame';

/** In the order they come. Twice seven fit into the slots, so a scoop never has to change its colour. */
const FLAVOURS = [
  { name: 'fragola', c: '#EFA3A0', d: '#D67B7C' },
  { name: 'limone', c: '#F6E49A', d: '#DFC25C' },
  { name: 'pistacchio', c: '#B4C68E', d: '#8FA566' },
  { name: 'stracciatella', c: '#FFF7E8', d: '#E2D0B2', chips: true },
  { name: 'cioccolato', c: '#8C5C40', d: '#694231' },
  { name: 'mirtillo', c: '#A698CF', d: '#8172B0' },
  { name: 'arancia', c: '#F1AC68', d: '#D68A41' },
];
const SLOTS = FLAVOURS.length * 2;
/** From one scoop to the next, in radii. */
const STEP = 1.16;
/** The lowest one sits in the cone this high above its rim. */
const SEAT = 0.42;
const [SWING, FALL, MISS, TIP, REST] = [0, 1, 2, 3, 4];

const Scoop = memo(function Scoop({ i, r }: { i: number; r: number }) {
  const f = FLAVOURS[i % FLAVOURS.length];
  const w = r * 2.5;
  // Turned a little, so two of the same flavour never look the same.
  const turn = ((i * 53) % 9) - 4;
  return (
    <Svg width={w} height={w * 0.84} viewBox="-50 -46 100 84">
      <Defs>
        <LinearGradient id={`sc${i}`} x1="0.36" y1="0" x2="0.6" y2="1">
          <Stop offset="0" stopColor="#FFFFFF" stopOpacity={0.26} />
          <Stop offset="0.42" stopColor="#FFFFFF" stopOpacity={0} />
          <Stop offset="1" stopColor="#4A2414" stopOpacity={0.24} />
        </LinearGradient>
      </Defs>
      {/* Loose ends of wool all round it */}
      <Path d={DOME} fill={f.c} stroke={f.c} strokeWidth={5.4} strokeDasharray="1.7 3" strokeLinecap="round" />
      <Path d={DOME} fill={`url(#sc${i})`} />
      {/* The way the spoon went through it */}
      <G transform={`rotate(${turn})`}>
        <Path d="M-21 -31Q-2 -39 19 -32M-31 -21Q-4 -32 29 -22M-36 -10Q-6 -21 35 -11M-37 1Q-8 -9 37 0" stroke={f.d} strokeOpacity={0.42} strokeWidth={2.3} strokeDasharray="9 4 5 5 13 4" strokeLinecap="round" fill="none" />
        <Path d="M-17 -34Q0 -40 15 -35M-28 -24Q-4 -34 24 -26M-33 -13Q-6 -23 30 -15" stroke="#FFFFFF" strokeOpacity={0.4} strokeWidth={1.7} strokeDasharray="6 7 11 5" strokeLinecap="round" fill="none" />
      </G>
      <Path d="M-37 9C-31 14 -23 12 -16 9C-9 14 -2 14 5 9C12 14 20 15 27 9C31 11 35 11 38 8" stroke={f.d} strokeOpacity={0.7} strokeWidth={2.4} strokeLinecap="round" fill="none" />
      {f.chips ? <Path d="M-17 -16l6 3M11 -25l6 4M21 -7l-7 2M-3 -5l6 -3M-27 -2l5 2M-1 -32l5 1M4 2l5 2" stroke="#5B3626" strokeWidth={3.4} strokeLinecap="round" /> : null}
    </Svg>
  );
});
/** A dome of wool with a skirt that has begun to melt. One radius is 40. */
const DOME = 'M-40 8C-44 -22 -26 -41 0 -41S44 -22 40 8C43 17 33 23 27 15C22 24 11 25 7 16C2 25 -9 25 -13 16C-18 25 -29 23 -32 14C-37 20 -43 15 -40 8Z';

const Cone = memo(function Cone({ r }: { r: number }) {
  return (
    <Svg width={r * 2.4} height={r * 3.2} viewBox="-48 -8 96 128">
      <Path d="M-37 2H37L6 112Q0 120 -6 112Z" fill="#DDA75F" />
      <Path d="M-30 26L10 104M-20 4L20 82M6 4L30 44M30 26L-10 104M20 4L-20 82M-6 4L-30 44" stroke="#B67F3E" strokeWidth={3} strokeDasharray="7 4.5" strokeLinecap="round" />
      <Path d="M-37 2H-20L-3 116Q-6 117 -6 112Z" fill="#FFFFFF" fillOpacity={0.16} />
      <Rect x={-42} y={-6} width={84} height={15} rx={6} fill="#E9BC7A" />
      <Path d="M-36 1.6H36" stroke="#FFF1DA" strokeOpacity={0.7} strokeWidth={2} strokeDasharray="6 4.5" strokeLinecap="round" />
    </Svg>
  );
});

/** One of the fourteen. Which number of the pile it is, follows from how many lie there already. */
function Slot({ i, w, r, k: { count, xs, theta, cam, sx, sy, spin, since, now }, rim }: { i: number; w: number; r: number; rim: number; k: World }) {
  const a = useAnimatedStyle(() => {
    const n = count.get();
    const me = n - ((((n - i) % SLOTS) + SLOTS) % SLOTS);
    if (me < 0) return { opacity: 0, zIndex: 0, transform: [{ translateX: 0 }, { translateY: 0 }, { rotate: '0rad' }, { scaleX: 1 }, { scaleY: 1 }] };
    const t = now.get() - since.get();
    if (me === n) {
      // The one that swings or falls.
      const s = Math.min(1, 0.3 + t * 5);
      return { opacity: 1, zIndex: 500 + me, transform: [{ translateX: sx.get() - r * 1.25 }, { translateY: sy.get() - r * 1.15 }, { rotate: `${spin.get()}rad` }, { scaleX: s }, { scaleY: s }] };
    }
    const h = (SEAT + me * STEP) * r;
    const [q, x] = [theta.get(), xs.get()[me] ?? 0];
    // The last two give way a little when something lands on them.
    const give = me >= n - 2 && t < 0.9 ? 0.17 * Math.exp(-t * 7) * Math.cos(t * 24) * (me === n - 1 ? 1 : 0.5) : 0;
    return {
      opacity: 1, zIndex: 100 + me,
      transform: [{ translateX: w / 2 + x * Math.cos(q) + h * Math.sin(q) - r * 1.25 }, { translateY: rim + cam.get() - h * Math.cos(q) + x * Math.sin(q) - r * 1.15 + give * r }, { rotate: `${q}rad` }, { scaleX: 1 + give }, { scaleY: 1 - give }],
    };
  });
  return (
    <Animated.View style={[s.abs, a]}>
      <Scoop i={i} r={r} />
    </Animated.View>
  );
}
interface World {
  count: SharedValue<number>;
  xs: SharedValue<number[]>;
  theta: SharedValue<number>;
  cam: SharedValue<number>;
  sx: SharedValue<number>;
  sy: SharedValue<number>;
  spin: SharedValue<number>;
  /** When the last one landed, and the time now, in seconds of playing. */
  since: SharedValue<number>;
  now: SharedValue<number>;
}

/* Cut out of paper. Each is a small picture of its own: one sky as tall as the tallest pile would be too much for some phones. */
const Cloud = memo(function Cloud({ size, c = '#FFFDF6' }: { size: number; c?: string }) {
  return (
    <Svg width={size} height={size * 0.6} viewBox="-6 0 96 56">
      <Path d="M8 38C-6 36 -4 18 12 20C14 4 38 0 46 14C58 6 76 14 72 28C86 28 86 42 72 42H12Z" fill="#5B3A2E" fillOpacity={0.12} transform="translate(1.5 4)" />
      <Path d="M8 38C-6 36 -4 18 12 20C14 4 38 0 46 14C58 6 76 14 72 28C86 28 86 42 72 42H12Z" fill={c} />
      <Path d="M14 35H70" stroke="#C9B49E" strokeOpacity={0.6} strokeWidth={1.6} strokeDasharray="5 4" strokeLinecap="round" />
    </Svg>
  );
});
const Balloon = memo(function Balloon() {
  return (
    <Svg width={66} height={98} viewBox="-33 -37 66 98">
      <Path d="M0 -34C22 -34 30 -18 28 -2C26 12 12 22 8 30H-8C-12 22 -26 12 -28 -2C-30 -18 -22 -34 0 -34Z" fill="#FFF6E6" />
      <Path d="M0 -34C-9 -26 -11 -10 -10 4C-9 16 -5 24 -3.4 30H3.4C5 24 9 16 10 4C11 -10 9 -26 0 -34ZM-28 -2C-26 12 -12 22 -8 30H-6C-9 22 -20 8 -20 -10C-20 -20 -16 -28 -12 -31C-24 -28 -29.6 -15 -28 -2ZM28 -2C26 12 12 22 8 30H6C9 22 20 8 20 -10C20 -20 16 -28 12 -31C24 -28 29.6 -15 28 -2Z" fill="#C62A44" />
      <Path d="M-6 31L-5 42M6 31L5 42" stroke="#8A6A52" strokeWidth={1.6} />
      <Rect x={-7} y={42} width={14} height={10} rx={2} fill="#C99F6C" />
    </Svg>
  );
});
const Sun = memo(function Sun() {
  return (
    <Svg width={80} height={80}>
      <Circle cx={40} cy={40} r={29} fill="#F0C258" />
      <Circle cx={40} cy={40} r={36} fill="none" stroke="#F0C258" strokeWidth={3} strokeDasharray="4 7" strokeLinecap="round" />
    </Svg>
  );
});
const Moon = memo(function Moon() {
  return (
    <Svg width={64} height={72} viewBox="-34 -4 64 72">
      <Path d="M6 2A31 31 0 1 0 26 48A25 25 0 1 1 6 2Z" fill="#F6DFA4" />
    </Svg>
  );
});
const Gulls = memo(function Gulls() {
  return (
    <Svg width={90} height={60}>
      <Path d="M50 16q8 -9 15 0q7 -9 15 0M6 44q6 -7 11 0q5 -7 11 0" stroke="#FFFDF6" strokeWidth={3} strokeLinecap="round" fill="none" />
    </Svg>
  );
});
const Stars = memo(function Stars({ w, seed }: { w: number; seed: number }) {
  return (
    <Svg width={w} height={220}>
      {Array.from({ length: 13 }, (_, i) => <Circle key={i} cx={(((i * 37 + seed * 13) % 100) / 100) * w} cy={((i * 61 + seed * 29) % 100) * 2.1 + 5} r={1.2 + (i % 3) * 0.7} fill="#FFF3D6" fillOpacity={0.85} />)}
    </Svg>
  );
});

/** Further away than the pile, so it moves half as fast. The day ends on the way up. */
function Sky({ w, r, cam }: { w: number; r: number; cam: SharedValue<number> }) {
  const up = STEP * r;
  const slow = useAnimatedStyle(() => ({ transform: [{ translateY: cam.get() / 2 }] }));
  const from = (n: number, over: number) => {
    'worklet';
    return { opacity: Math.max(0, Math.min(1, (cam.get() / up - n) / over)) };
  };
  const dusk = useAnimatedStyle(() => from(3, 5));
  // Between peach and night there is a moment of rose. Without it the two make mud.
  const rose = useAnimatedStyle(() => from(9, 5));
  const night = useAnimatedStyle(() => from(15, 7));
  /** Comes into view when the pile is `n` scoops higher than the first screen. */
  const at = (n: number, left: number, top: number) => [s.abs, { left, top: top - (n * up) / 2 }];
  return (
    <>
      <View style={[StyleSheet.absoluteFill, { backgroundColor: '#C4E0E4' }]} />
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: '#F2C39E' }, dusk]} />
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: '#C48AA0' }, rose]} />
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: '#2A3557' }, night]} />
      <Animated.View style={[StyleSheet.absoluteFill, slow]}>
        <View style={at(0, w * 0.84 - 40, 24)}><Sun /></View>
        <View style={at(0, w * 0.05, 84)}><Cloud size={86} /></View>
        <View style={at(9, w * 0.62, 40)}><Cloud size={78} /></View>
        <View style={at(17, w * 0.1, 20)}><Balloon /></View>
        <View style={at(26, w * 0.56, 40)}><Cloud size={96} c="#FFEBD6" /></View>
        <View style={at(33, w * 0.62, 0)}><Gulls /></View>
        <View style={at(40, w * 0.05, 20)}><Cloud size={78} c="#E9D9E4" /></View>
        {[34, 44, 54, 64, 74].map((n, i) => <View key={n} style={at(n, 0, 0)}><Stars w={w} seed={i} /></View>)}
        <View style={at(50, w * 0.72, 0)}><Moon /></View>
        <View style={at(66, w * 0.12, 0)}><Balloon /></View>
      </Animated.View>
    </>
  );
}

/** A paper flag on a stick, as high as somebody has come. */
function Flag({ n, name, color, w, r, rim, cam, side }: { n: number; name: string; color: string; w: number; r: number; rim: number; cam: SharedValue<number>; side: 'left' | 'right' }) {
  const at = useSharedValue(n);
  useEffect(() => {
    at.set(withTiming(n, { duration: 420 }));
  }, [at, n]);
  const a = useAnimatedStyle(() => ({ transform: [{ translateY: rim + cam.get() - (SEAT + (at.get() - 1) * STEP + 0.92) * r - 13 }] }));
  if (n < 1) return null;
  return (
    <Animated.View style={[s.flag, side === 'left' ? { left: 6 } : { right: 6 }, a, { maxWidth: w * 0.34 }]}>
      <View style={[s.cloth, { backgroundColor: color }]}>
        <Ink kind="tiny" color="#FFFDF6" numberOfLines={1}>
          {name} {n}
        </Ink>
      </View>
      <View style={[s.thread, { borderColor: color, width: w * 0.12 }, side === 'left' ? { left: '100%' } : { right: '100%' }]} />
    </Animated.View>
  );
}

export function GelatoBoard({ p, width, height, colours, end, auto = 0 }: { p: Playing; width: number; height: number; colours: Record<string, string>; /** What comes after the last cone. */ end?: ReactNode; /** Only in the lab: so many scoops it stacks by itself. */ auto?: number }) {
  const t = usePaper();
  const { game, moves, uid, me, them, play } = p;
  const mine = keptBy<Cones>(moves, uid);
  const theirs = keptBy<Cones>(moves, them.uid);
  const used = mine?.tries.length ?? 0;
  const [best, record] = [highest(mine), highest(theirs)];
  const other = useLive().theirs;
  const theyNow = other?.on && other.at === game?.id ? (other.n ?? 0) : 0;
  const awake = useAwake();

  const r = Math.min(39, width * 0.1);
  const rim = height - r * 2.7;
  /** It swings this high over the pile, or as high as there is room. */
  const reach = height * 0.46;
  const hang = r * 1.9;
  const [n, setN] = useState(0);
  const [state, setState] = useState<'ready' | 'play' | 'over'>('ready');
  const [mood, setMood] = useState<'up' | 'perfect' | 'worry' | 'sad'>('up');
  const [word, setWord] = useState<{ id: number; text: string }>();

  const count = useSharedValue(0);
  const xs = useSharedValue<number[]>([]);
  const theta = useSharedValue(0);
  const cam = useSharedValue(0);
  const sx = useSharedValue(width / 2);
  const sy = useSharedValue(hang);
  const spin = useSharedValue(0);
  const since = useSharedValue(0);
  const now = useSharedValue(0);
  const mode = useSharedValue(REST);
  const phase = useSharedValue(0);
  const speed = useSharedValue(0);
  const wild = useSharedValue(0);
  const world = useMemo((): World => ({ count, xs, theta, cam, sx, sy, spin, since, now }), [cam, count, now, since, spin, sx, sy, theta, xs]);

  const calm = useRef<ReturnType<typeof setTimeout>>(undefined);
  const landed = useCallback((k: number, how: 'perfect' | 'on', crooked: boolean) => {
    setN(k);
    setWord({ id: k, text: how === 'perfect' ? 'perfetto' : FLAVOURS[(k - 1) % FLAVOURS.length].name });
    if (how === 'perfect') {
      buzz('success');
      sound('sparkle', 0.4);
    } else {
      buzz('medium');
      sound('scoop', 0.45);
    }
    setMood(how === 'perfect' ? 'perfect' : crooked ? 'worry' : 'up');
    clearTimeout(calm.current);
    if (how === 'perfect') calm.current = setTimeout(() => setMood('up'), 750);
    // Past the other one's flag: that has to be felt.
    if (record && k === record + 1) feel.yay();
    live.set({ at: game?.id, n: k }, true);
  }, [game?.id, record]);
  const over = useCallback((k: number) => {
    clearTimeout(calm.current);
    setState('over');
    setMood('sad');
    feel.oops();
    live.set({ n: 0 }, true);
    play({ tries: [...(mine?.tries ?? []), k].slice(0, CONES) } satisfies Cones, true);
  }, [mine?.tries, play]);
  useEffect(() => () => {
    clearTimeout(calm.current);
    live.set({ n: undefined });
  }, []);

  const frame = useFrameCallback((f) => {
    'worklet';
    const dt = Math.min(0.034, (f.timeSincePreviousFrame ?? 16) / 1000);
    const m = mode.get();
    now.set(now.get() + dt);
    const k = count.get();
    const top = xs.get()[k - 1] ?? 0;
    // The higher and the more crooked, the more it sways.
    if (m === TIP) {
      speed.set(speed.get() + Math.sign(theta.get() || top) * (2.4 + 6 * Math.abs(theta.get())) * dt);
      theta.set(theta.get() + speed.get() * dt);
      if (Math.abs(theta.get()) > 1.3) {
        mode.set(REST);
        scheduleOnRN(over, k);
      }
    } else {
      const want = k < 2 ? 0 : Math.min(0.055, 0.0035 + k * 0.0008 + (Math.abs(top) / r) * 0.0075);
      wild.set(wild.get() + (want - wild.get()) * Math.min(1, dt * 2));
      theta.set(wild.get() * Math.sin(now.get() * 1.75) + (top / r) * 0.006);
    }
    const goal = Math.max(0, height * 0.5 - (rim - (SEAT + k * STEP) * r));
    cam.set(cam.get() + (goal - cam.get()) * Math.min(1, dt * 5.5));
    if (m === SWING) {
      phase.set(phase.get() + dt * (1.55 + Math.min(2.2, k * 0.075)));
      sx.set(width / 2 + (width / 2 - r * 1.35) * Math.sin(phase.get()));
      sy.set(Math.max(hang, rim + cam.get() - (SEAT + k * STEP) * r - reach) + r * 0.24 * Math.cos(phase.get() * 2));
      spin.set(-0.1 * Math.cos(phase.get()));
      // In the lab it plays by itself, to look at what lies far up.
      if (k < auto && now.get() - since.get() > 0.3 && Math.abs(sx.get() - (width / 2 + top + (SEAT + k * STEP) * r * Math.sin(theta.get()))) < r * (k % 4 === 3 ? 0.34 : 0.1)) {
        speed.set(60);
        mode.set(FALL);
      }
    } else if (m === FALL || m === MISS) {
      speed.set(speed.get() + 2700 * dt);
      sy.set(sy.get() + speed.get() * dt);
      if (m === MISS) spin.set(spin.get() + dt * 5 * (sx.get() > width / 2 ? 1 : -1));
      const h = (SEAT + k * STEP) * r;
      const q = theta.get();
      const [lx, ly] = [width / 2 + top * Math.cos(q) + h * Math.sin(q), rim + cam.get() - h * Math.cos(q) + top * Math.sin(q)];
      if (m === FALL && sy.get() >= ly) {
        const off = sx.get() - lx;
        // The first one falls into the cone, and the cone is wide.
        const how = k ? landing(off / r) : Math.abs(off) < r * 1.5 ? (Math.abs(off) < r * 0.2 ? 'perfect' : 'on') : 'miss';
        if (how === 'miss') mode.set(MISS);
        else {
          // What lies perfectly lies exactly, and takes some of the swaying with it.
          const x = !k || how === 'perfect' ? top : top + off;
          xs.set([...xs.get(), x]);
          count.set(k + 1);
          since.set(now.get());
          wild.set(how === 'perfect' ? wild.get() * 0.35 : wild.get() + (Math.abs(off) / r) * 0.012);
          speed.set(0);
          spin.set(0);
          sy.set(Math.max(hang, rim + cam.get() - (SEAT + (k + 1) * STEP) * r - reach));
          // The next one comes in from the side.
          phase.set((k % 2 ? 1 : -1) * (Math.PI / 2));
          const crooked = Math.abs(x) > r * 1.35;
          mode.set(Math.abs(x) > r * 2.05 ? TIP : SWING);
          scheduleOnRN(landed, k + 1, how, crooked);
        }
      } else if (sy.get() > height + r * 2) {
        mode.set(REST);
        scheduleOnRN(over, k);
      }
    }
  }, false);
  const { setActive } = frame;
  useEffect(() => {
    setActive(awake && state === 'play');
    return () => setActive(false);
  }, [awake, setActive, state]);

  const begin = () => {
    feel.pop();
    count.set(0);
    xs.set([]);
    theta.set(0);
    wild.set(0);
    speed.set(0);
    spin.set(0);
    now.set(0);
    since.set(0);
    cam.set(withTiming(0, { duration: 380 }));
    sy.set(rim - SEAT * r - reach);
    phase.set(-Math.PI / 2);
    mode.set(SWING);
    setN(0);
    setWord(undefined);
    setMood('up');
    setState('play');
    live.set({ at: game?.id, n: 0 }, true);
  };
  const tap = useTapGesture({
    maxDuration: 60_000,
    enabled: state === 'play',
    // On the way down, not up: here every blink counts.
    onBegin: () => {
      'worklet';
      if (mode.get() !== SWING) return;
      speed.set(60);
      mode.set(FALL);
      scheduleOnRN(buzz, 'tick');
    },
  });
  const ground = useAnimatedStyle(() => ({ transform: [{ translateY: cam.get() }] }));
  const cone = useAnimatedStyle(() => ({ transform: [{ translateY: cam.get() }] }));

  const quiet = state === 'play';
  const talk = useAnimatedStyle(() => ({ opacity: withTiming(quiet ? 0 : 1, { duration: quiet ? 120 : 240 }) }));

  if (!game) return null;
  const faces = { up: { eyes: 'wide_up', mouth: 'o' }, perfect: { eyes: 'sparkle', mouth: 'open' }, worry: { eyes: 'wide', mouth: 'wavy' }, sad: { eyes: 'teary_sad', mouth: 'frown' } } as const;
  // While it goes on they feel the same about the pile. At the end not any more.
  const watch = (who: Someone, better: boolean) => ({ ...who.look, ...faces[end ? (better ? 'perfect' : 'sad') : mood], blush: 1 as const });
  const face = r * 3.5;
  /** Up there it is evening, and dark letters can not be read any more. */
  const late = n >= 17;
  const left = CONES - used;
  return (
    <View style={[s.frame, { width, height, backgroundColor: t.cream.bg }, rest(t, 2)]}>
      <GestureDetector gesture={tap}>
        <View style={[s.window, { width, height }]} collapsable={false} accessible accessibilityRole="button" accessibilityLabel={state === 'play' ? `${n} scoops. Tap to let the next one fall` : 'The gelato'}>
          <Sky w={width} r={r} cam={cam} />
          <Animated.View style={[StyleSheet.absoluteFill, ground]}>
            <Svg width={width} height={height} style={s.abs as never}>
              <Path d={`M-4 ${height - r * 0.9}C${width * 0.2} ${height - r * 1.15} ${width * 0.45} ${height - r * 0.7} ${width * 0.7} ${height - r * 0.95}S${width * 0.95} ${height - r * 0.8} ${width + 4} ${height - r * 0.95}V${height + 4}H-4Z`} fill="#3F8794" />
              <Path d={`M10 ${height - r * 0.44}q8 -5 16 0t16 0M${width * 0.72} ${height - r * 0.4}q8 -5 16 0t16 0`} stroke="#A9DADF" strokeWidth={2.4} fill="none" strokeLinecap="round" />
            </Svg>
            <View style={[s.abs, { left: width / 2 - r * 1.05 - face, top: height - face * 0.8 }]}>
              <Portrait cast={watch(me, best >= record)} size={face} />
            </View>
            <View style={[s.abs, { left: width / 2 + r * 1.05, top: height - face * 0.8 }]}>
              <Portrait cast={watch(them, record >= best)} size={face} />
            </View>
          </Animated.View>
          <Animated.View style={[s.abs, { left: width / 2 - r * 1.2, top: rim - r * 0.2 }, cone]}>
            <Cone r={r} />
          </Animated.View>
          <Flag n={best} name="You" color={colours[uid]} w={width} r={r} rim={rim} cam={cam} side="left" />
          <Flag n={Math.max(theyNow, record)} name={them.name} color={colours[them.uid ?? 'nobody']} w={width} r={r} rim={rim} cam={cam} side="right" />
          <View style={[StyleSheet.absoluteFill, state === 'ready' && s.hidden]}>
            {Array.from({ length: SLOTS }, (_, i) => <Slot key={i} i={i} w={width} r={r} rim={rim} k={world} />)}
          </View>
          <View style={s.grain}>
            <Fibre card strength={0.7} />
          </View>
          {state === 'play' && n === 0 ? (
            <Animated.View entering={FadeIn.duration(200)} exiting={FadeOut.duration(160)} style={s.hint}>
              <Ink kind="handBig" center color="#5E3A2A" style={s.glow}>
                tap, and it falls
              </Ink>
            </Animated.View>
          ) : null}
          {n && state !== 'ready' ? (
            <View style={s.score}>
              <Animated.View key={n} entering={ZoomIn.springify().mass(0.6).damping(11).stiffness(260)}>
                <Ink kind="huge" color={late ? '#FFF3DC' : '#3A2422'} style={late ? s.lamp : s.glow}>
                  {n}
                </Ink>
              </Animated.View>
              {word && state === 'play' ? (
                <Animated.View key={`w${word.id}`} entering={FadeIn.duration(90)} exiting={FadeOut.duration(220)}>
                  <Ink kind="hand" color={late ? '#FFE3C2' : word.text === 'perfetto' ? '#B0223C' : '#5E3A2A'} style={late ? s.lamp : s.glow}>
                    {word.text}
                  </Ink>
                </Animated.View>
              ) : null}
            </View>
          ) : null}
          {/* Lies ready while playing, unseen. Built only at the end, its button would come a moment late. */}
          <Animated.View style={[s.middle, talk, { pointerEvents: state === 'play' ? 'none' : 'auto' }]}>
            <View style={[s.card, { backgroundColor: t.cream.bg }, rest(t, 2)]}>
              <View style={s.under}>
                <Fibre card strength={0.8} />
              </View>
              <Ink kind="h1" center color={t.cream.ink}>
                {end ? `${best} to ${record}` : state === 'over' ? (n === 0 ? 'Oh no, the first one' : `${n} ${n === 1 ? 'scoop' : 'scoops'}`) : left === CONES ? 'As high as you can' : `Your best: ${best}`}
              </Ink>
              <Ink center color={t.cream.ink} style={s.dim}>
                {end ? (best === record ? 'Exactly as high as each other.' : best > record ? `Higher than ${them.name}.` : `${them.name} got higher.`) : state === 'over' && record && n > record ? `Higher than ${them.name}.` : left ? (record ? `${them.name} got to ${record}. ${left === 1 ? 'One cone left' : `${left} cones left`}.` : `${left === 1 ? 'One cone left' : `${left} cones left`}. The highest one counts.`) : theirs && theirs.tries.length >= CONES ? 'That was the last cone.' : `Now it is up to ${them.name}.`}
              </Ink>
              {left && !game.d.over ? <Label title={used ? 'Another cone' : 'Begin'} onPress={begin} style={s.go} /> : null}
              {end ? <View style={s.end}>{end}</View> : null}
            </View>
          </Animated.View>
        </View>
      </GestureDetector>
    </View>
  );
}

const s = StyleSheet.create({
  abs: { position: 'absolute', left: 0, top: 0 },
  frame: { borderRadius: 5, padding: 0 },
  window: { borderRadius: 5, overflow: 'hidden' },
  hidden: { opacity: 0 },
  grain: { ...StyleSheet.absoluteFill, pointerEvents: 'none', opacity: 0.8 },
  // Below the one that swings, and beside the pile.
  score: { position: 'absolute', left: 14, top: '21%', pointerEvents: 'none' },
  lamp: { textShadowColor: 'rgba(20,16,40,0.7)', textShadowRadius: 8 },
  hint: { position: 'absolute', left: 0, right: 0, top: '13%', pointerEvents: 'none' },
  glow: { textShadowColor: 'rgba(255,250,240,0.85)', textShadowRadius: 8 },
  middle: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center', padding: 22, paddingBottom: 90, zIndex: 900 },
  card: { paddingHorizontal: 24, paddingVertical: 18, borderRadius: 3, gap: 6, alignItems: 'center', maxWidth: 300, transform: [{ rotate: '-1.2deg' }] },
  under: { ...StyleSheet.absoluteFill, overflow: 'hidden', pointerEvents: 'none' },
  dim: { opacity: 0.8 },
  go: { marginTop: 8, alignSelf: 'center' },
  end: { marginTop: 6, gap: 8, alignItems: 'center' },
  flag: { position: 'absolute', top: 0, pointerEvents: 'none' },
  cloth: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 2 },
  thread: { position: 'absolute', top: '50%', borderTopWidth: 2.4, borderStyle: 'dashed' },
});
