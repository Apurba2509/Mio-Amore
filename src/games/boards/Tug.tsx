/**
 * Tug of war over the harbour. If both of you hold the rope it begins on both phones at once, and the
 * other one's pull arrives a few times a second. Alone one pulls against what the other one has left
 * on the rope, or against the old boat at the end of it.
 */
import { memo, useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { cancelAnimation, Easing, FadeIn, FadeOut, type SharedValue, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withSpring, withTiming, ZoomIn } from 'react-native-reanimated';
import Svg, { Circle, G, Path, Rect } from 'react-native-svg';

import { live, type Someone, useLive, useSession } from '@/data';
import { buzz, feel, play as sound } from '@/feel';
import { burst } from '@/paper/Burst';
import { Fibre, Ink, Label, rest, Thread, usePaper } from '@/paper/kit';
import { Portrait } from '@/paper/portrait';
import { useAwake } from '@/scene/clock';
import type { Cast } from '@/scene/FeltOtter';
import { COATS, css, type RGB } from '@/scene/light';
import { SPRING } from '@/theme';

import { keptBy } from '../table';
import { EVERY, pulled, type Pulls, pullsAt, ROUNDS, rounds, SECONDS, TICKS, total } from '../tug';
import type { Playing } from '../useGame';

/** So often my pull goes over to the other phone. */
const TELL = 260;
const fur = (who: Someone) => css(COATS[who.look.coat].coat.map((v) => v ** 0.4545) as unknown as RGB);

/* ---------------------------------------------------------------- the picture */

const Wave = memo(function Wave({ w, color, seed }: { w: number; color: string; seed: number }) {
  const n = Math.ceil(w / 22) + 3;
  return (
    <Svg width={w + 66} height={70}>
      <Path d={`M0 ${8 + seed}${Array.from({ length: n }, () => 'q5.5 -6 11 0t11 0').join('')}V70H0Z`} fill={color} />
      <Path d={`M0 ${8 + seed}${Array.from({ length: n }, () => 'q5.5 -6 11 0t11 0').join('')}`} stroke="#FFFFFF" strokeOpacity={0.5} strokeWidth={2} strokeLinecap="round" fill="none" />
    </Svg>
  );
});
const Jetty = memo(function Jetty({ w, h, flip }: { w: number; h: number; flip?: boolean }) {
  return (
    <Svg width={w} height={h} style={flip ? s.flip : undefined}>
      <Path d={`M${w * 0.24} 12V${h}M${w * 0.8} 12V${h}`} stroke="#6B452D" strokeWidth={9} strokeLinecap="round" />
      <Rect x={0} y={0} width={w - 3} height={17} rx={3} fill="#C2935F" />
      <Path d={`M0 17H${w - 3}`} stroke="#8A5A36" strokeWidth={3} />
      {[0.2, 0.42, 0.64, 0.86].map((u) => <Path key={u} d={`M${w * u} 1V16`} stroke="#8A5A36" strokeOpacity={0.55} strokeWidth={1.6} />)}
      {[0.1, 0.31, 0.53, 0.75].map((u) => <Circle key={u} cx={w * u} cy={5} r={1.3} fill="#6B452D" />)}
    </Svg>
  );
});
/** Twisted from three strands, with a red ribbon in the middle. */
const Rope = memo(function Rope({ w }: { w: number }) {
  return (
    <Svg width={w} height={46} style={s.rope as never}>
      <Path d={`M0 12Q${w / 2} 20 ${w} 12`} stroke="#1A0A08" strokeOpacity={0.2} strokeWidth={11} fill="none" transform="translate(1 3)" />
      <Path d={`M0 12Q${w / 2} 20 ${w} 12`} stroke="#D8B081" strokeWidth={10} fill="none" />
      <Path d={`M0 12Q${w / 2} 20 ${w} 12`} stroke="#8A5A36" strokeOpacity={0.55} strokeWidth={8} strokeDasharray="2 7" fill="none" />
      <G transform={`translate(${w / 2} 16)`}>
        <Path d="M-2 4L-13 27L-4 22L1 31L6 6ZM1 4L15 25L6 23Z" fill="#B0223C" />
        <Rect x={-6} y={-8} width={12} height={16} rx={2} fill="#C62A44" />
        <Path d="M-6 -2H6M-6 3H6" stroke="#FFFFFF" strokeOpacity={0.4} strokeWidth={1.4} strokeDasharray="2.4 2" />
      </G>
    </Svg>
  );
});
const Paw = ({ color, size }: { color: string; size: number }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24">
    <Path d="M3 10C4 3 20 3 21 10V15C20 22 4 22 3 15Z" fill={color} stroke={color} strokeWidth={2.4} strokeDasharray="1.3 1.8" />
    <Path d="M9 14V19.4M15 14V19.4" stroke="#1A0A08" strokeOpacity={0.35} strokeWidth={1.7} strokeLinecap="round" />
  </Svg>
);

/** Where the rope is, -1 to 1. Up is towards me, and I stand on the left. */
type Knot = SharedValue<number>;
type Face = Pick<Cast, 'eyes' | 'mouth'>;
const [GRIP, SAD, GLAD, CALM]: Face[] = [{ eyes: 'flat_angry', mouth: 'teeth' }, { eyes: 'teary_sad', mouth: 'wavy' }, { eyes: 'happy', mouth: 'open' }, { eyes: 'dot', mouth: 'w' }];

function Puller({ who, side, x, y, knot, jerk, face, size, fell }: { who: Someone; side: 1 | -1; /** Where it stands when nobody pulls. */ x: number; y: number; knot: Knot; /** Every pull is seen. */ jerk: Knot; face: Face; size: number; /** Into the water with it. */ fell: boolean }) {
  const fall = useSharedValue(fell ? 1 : 0);
  useEffect(() => {
    fall.set(fell ? withDelay(260, withTiming(1, { duration: 620, easing: Easing.in(Easing.quad) })) : withTiming(0, { duration: 260 }));
  }, [fall, fell]);
  const bob = useSharedValue(0);
  useEffect(() => {
    bob.set(withRepeat(withTiming(1, { duration: 1500, easing: Easing.inOut(Easing.sin) }), -1, true));
    return () => cancelAnimation(bob);
  }, [bob]);
  const a = useAnimatedStyle(() => {
    const f = fall.get();
    const slip = -knot.get() * size * 0.28;
    // A little arc over the edge, then into the water, where it swims.
    return { transform: [
      { translateX: x + slip + side * f * size * 0.62 },
      { translateY: y - Math.sin(Math.min(1, f) * Math.PI) * size * 0.34 + f * size * 0.72 + (f >= 1 ? bob.get() * 5 : 0) },
      // Leaning back, until somebody is pulled over the edge.
      { rotate: `${-side * (5 + jerk.get() * 7) + side * f * 26 * (f < 1 ? 1 : 0.35) - knot.get() * 4}deg` },
    ] };
  });
  return (
    <Animated.View style={[s.none, { width: size, height: size }, a]}>
      <Portrait cast={{ ...who.look, ...face, blush: 2 }} size={size} />
    </Animated.View>
  );
}

const Scene = memo(function Scene({ width, height, me, them, knot, jerk, pulling, won }: { width: number; height: number; me: Someone; them: Someone; knot: Knot; jerk: Knot; pulling: boolean; /** Who is dry in the end. */ won?: 'me' | 'them' | 'tie' }) {
  const t = usePaper();
  const size = Math.min(120, width * 0.3);
  const plank = width * 0.33;
  const deck = height * 0.64;
  const sway = useSharedValue(0);
  useEffect(() => {
    sway.set(withRepeat(withTiming(1, { duration: 2600, easing: Easing.inOut(Easing.sin) }), -1, true));
    return () => cancelAnimation(sway);
  }, [sway]);
  const far = useAnimatedStyle(() => ({ transform: [{ translateX: -22 + sway.get() * 16 }] }));
  const near = useAnimatedStyle(() => ({ transform: [{ translateX: -8 - sway.get() * 20 }] }));
  const rope = useAnimatedStyle(() => ({ opacity: withTiming(won && won !== 'tie' ? 0 : 1, { duration: 200 }), transform: [{ translateX: -knot.get() * size * 0.28 }, { translateY: jerk.get() * 2 }] }));
  const face = (own: 'me' | 'them') => (won ? (won === 'tie' ? CALM : won === own ? GLAD : SAD) : pulling ? GRIP : CALM);
  const x = [plank * 0.6 - size * 0.5, width - plank * 0.6 - size * 0.5];
  /** Behind the planks, up to the chest. */
  const stands = deck - size * 0.9;
  return (
    <View style={[s.scene, { width, height, backgroundColor: t.night ? '#2B4257' : '#CFE6EA' }, rest(t, 2)]}>
      <Animated.View style={[s.none, { top: deck + 16 }, far]}>
        <Wave w={width} color={t.night ? '#2A5A70' : '#7FB6C6'} seed={0} />
      </Animated.View>
      <Puller who={me} side={1} x={x[0]} y={stands} knot={knot} jerk={jerk} face={face('me')} size={size} fell={won === 'them'} />
      <Puller who={them} side={-1} x={x[1]} y={stands} knot={knot} jerk={jerk} face={face('them')} size={size} fell={won === 'me'} />
      <View style={[s.none, { left: 0, top: deck }]}><Jetty w={plank} h={height - deck} /></View>
      <View style={[s.none, { right: 0, top: deck }]}><Jetty w={plank} h={height - deck} flip /></View>
      <Animated.View style={[s.none, { left: x[0] + size * 0.5, top: deck - size * 0.33 }, rope]}>
        <Rope w={width - (x[0] + size * 0.5) * 2} />
        {[0.02, 0.13].map((u) => <View key={u} style={[s.none, { left: size * u - 6, top: 0 }]}><Paw color={fur(me)} size={25} /></View>)}
        {[0.02, 0.13].map((u) => <View key={u} style={[s.none, { right: size * u - 6, top: 0 }]}><Paw color={fur(them)} size={25} /></View>)}
      </Animated.View>
      <Animated.View style={[s.none, { top: height - 42 }, near]}>
        <Wave w={width} color={t.night ? '#1F4A60' : '#5E9FB4'} seed={2} />
      </Animated.View>
      <View style={s.under}>
        <Fibre card strength={0.7} />
      </View>
    </View>
  );
});

/* ------------------------------------------------------------------ the game */

type Stage = 'rest' | 'ready' | 'count' | 'pull';

export function TugBoard({ p, width, over, onBusy, onShown }: { p: Playing; width: number; over: boolean; /** Somebody holds the rope. */ onBusy: (busy: boolean) => void; /** So many rounds have been seen to their end. */ onShown: (rounds: number) => void }) {
  const t = usePaper();
  const { game, moves, uid, me, them, play } = p;
  const { demo } = useSession();
  const awake = useAwake();
  const { theirs: far, online } = useLive();
  const id = game?.id ?? '';
  const there = !demo && online && far?.at === id;
  const mine = keptBy<Pulls>(moves, uid);
  const theirs = keptBy<Pulls>(moves, them.uid);
  const done = rounds(mine, theirs);
  const round = mine?.r.length ?? 0;
  const [stage, setStage] = useState<Stage>('rest');
  const [left, setLeft] = useState(3);
  const [n, setN] = useState(0);
  const [secs, setSecs] = useState(SECONDS);
  /** The round whose end is on the picture right now. */
  const [told, setTold] = useState(done.length - 1);
  const [showing, setShowing] = useState(false);
  const knot = useSharedValue(0);
  const jerk = useSharedValue(0);
  const cb = useRef(onBusy);
  cb.current = onBusy;

  const state = useRef({ n: 0, side: 0, t0: 0, ticks: [] as number[] });
  const ghost = theirs?.r[round];
  const against = useRef<{ ghost?: number[]; live: boolean }>({ live: false });
  const latest = useRef({ mine, ghost, play });
  latest.current = { mine, ghost, play };
  // Whoever is through a blink earlier says nothing any more. What was pulled stays pulled.
  const farN = useRef(0);
  if (typeof far?.n === 'number' && far.n > 0) farN.current = far.n;
  const farReady = there && far?.n === -1;

  /* ------------------------------------------------------------ it begins */
  const count = useCallback((withThem: boolean) => {
    against.current = { ghost: latest.current.ghost, live: withThem };
    farN.current = 0;
    setLeft(3);
    setStage('count');
    cb.current(true);
  }, []);
  // Both hold the rope: now it counts down, on both phones at the same moment, or nearly.
  useEffect(() => {
    if (stage === 'ready' && farReady) count(true);
  }, [count, farReady, stage]);
  useEffect(() => {
    if (stage !== 'count') return;
    if (left) {
      buzz('medium');
      sound('tock', 0.5);
    }
    const f = setTimeout(() => {
      if (left > 1) return setLeft(left - 1);
      state.current = { n: 0, side: 0, t0: Date.now(), ticks: [] };
      setN(0);
      setSecs(SECONDS);
      knot.set(withTiming(0, { duration: 120 }));
      live.set({ n: 0 }, true);
      setStage('pull');
      buzz('heavy');
      sound('bat', 0.5);
    }, 720);
    return () => clearTimeout(f);
  }, [knot, left, stage]);

  /* --------------------------------------------------------- ten seconds */
  const finish = () => {
    const st = state.current;
    while (st.ticks.length < TICKS) st.ticks.push(st.n);
    setStage('rest');
    live.set({ n: undefined }, true);
    latest.current.play({ r: [...(latest.current.mine?.r ?? []), st.ticks] } satisfies Pulls, true);
    feel.pop();
  };
  const end = useRef(finish);
  end.current = finish;
  useEffect(() => {
    if (stage !== 'pull') return;
    let said = 0;
    const f = setInterval(() => {
      const st = state.current;
      const ms = Date.now() - st.t0;
      while (st.ticks.length < Math.min(TICKS, Math.floor(ms / EVERY))) st.ticks.push(st.n);
      setSecs(Math.max(0, Math.ceil(SECONDS - ms / 1000)));
      const a = against.current;
      // Theirs as it comes in, as it was, or an old boat that gets heavier.
      const other = a.live ? farN.current : a.ghost ? pullsAt(a.ghost, ms) : Math.min(ms / 190, 26 + ms / 420);
      knot.set(withTiming(pulled(st.n, other), { duration: 170, easing: Easing.out(Easing.quad) }));
      if (a.live && ms - said > TELL) {
        said = ms;
        live.set({ n: st.n }, true);
      }
      if (ms >= SECONDS * 1000) {
        clearInterval(f);
        end.current();
      }
    }, 90);
    return () => clearInterval(f);
  }, [knot, stage]);
  // Put away in the middle of it: what was pulled so far counts, or nobody would ever lose.
  useEffect(() => {
    if (!awake && stage === 'pull') end.current();
    if (!awake && (stage === 'ready' || stage === 'count')) {
      setStage('rest');
      live.set({ n: undefined }, true);
      cb.current(false);
    }
  }, [awake, stage]);
  useEffect(() => () => live.set({ n: undefined }), []);

  const pull = (side: 1 | 2) => {
    const st = state.current;
    if (stage !== 'pull') return;
    // Left, right, left, right. Twice the same does nothing.
    if (st.side === side) return buzz('warning');
    st.side = side;
    st.n++;
    setN(st.n);
    buzz('light');
    if (st.n % 3 === 0) sound('tap', 0.22);
    jerk.set(withSequence(withTiming(1, { duration: 45 }), withSpring(0, SPRING.squish)));
  };

  /* --------------------------------------------------------- how it ended */
  const fresh = done.length - 1 > told && stage === 'rest';
  useEffect(() => {
    if (!fresh) return;
    const i = done.length - 1;
    const r = done[i];
    cb.current(true);
    const f = setTimeout(() => {
      setTold(i);
      setShowing(true);
      knot.set(withSpring(r === 'tie' ? 0 : r === 0 ? 1 : -1, { mass: 1, damping: 14, stiffness: 90 }));
      if (r === 'tie') return feel.pop();
      setTimeout(() => {
        sound('splash', 0.7);
        buzz('heavy');
        burst({ kind: 'drops', x: width * (r === 0 ? 0.66 : 0.34), n: 16 });
      }, 820);
    }, 420);
    return () => clearTimeout(f);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fresh]);
  useEffect(() => {
    if (!showing) return;
    const f = setTimeout(() => {
      cb.current(false);
      onShown(told + 1);
    }, 1900);
    return () => clearTimeout(f);
  }, [onShown, showing, told]);
  const begin = () => {
    setShowing(false);
    knot.set(withSpring(0, SPRING.gentle));
    if (there && !ghost) {
      feel.pop();
      setStage('ready');
      cb.current(true);
      live.set({ n: -1 }, true);
      return;
    }
    feel.pop();
    count(false);
  };
  const letGo = () => {
    setStage('rest');
    cb.current(false);
    live.set({ n: undefined }, true);
  };
  if (!game) return null;

  const result = stage === 'rest' && told >= 0 && (showing || over) ? done[told] : undefined;
  const won = result === undefined ? undefined : result === 'tie' ? 'tie' : result === 0 ? 'me' : 'them';
  const waits = stage === 'rest' && round > (theirs?.r.length ?? 0);
  const could = !over && round < ROUNDS && !waits && !fresh;
  const nth = ['first', 'second', 'third'][Math.min(2, round)];
  const says = stage === 'ready' ? `You have the rope. Now ${them.name}.`
    : stage !== 'rest' || fresh ? ' '
    : result !== undefined ? (result === 'tie' ? `Both ${total(mine?.r[told])}. Nobody gets wet.` : `${total(mine?.r[told])} to ${total(theirs?.r[told])}. ${result === 0 ? `${them.name} takes a bath.` : 'You take a bath.'}`)
      : waits ? (there ? `${total(mine?.r[round - 1])} pulls. ${them.name} is still pulling.` : `${total(mine?.r[round - 1])} pulls lie on the rope. Now it is up to ${them.name}.`)
        : ghost ? `${them.name} has left a pull on the rope.` : there ? `${farReady ? `${them.name} holds the rope already.` : 'It begins when both of you have the rope.'}` : demo ? `You pull first, and then ${them.name}.` : `${them.name} is not here. You can pull first, and it stays on the rope.`;
  const pad = (side: 1 | 2, name: string) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Pull ${name}`}
      onPressIn={() => pull(side)}
      style={({ pressed }) => [s.pad, { width: (width - 14) / 2, backgroundColor: t[side === 1 ? 'butter' : 'blush'].bg, transform: [{ translateY: pressed ? 4 : 0 }] }, rest(t, pressed ? 1 : 2)]}>
      <View style={s.under}>
        <Fibre card strength={0.9} />
      </View>
      <Paw color={fur(me)} size={56} />
      <Ink kind="h3" color={t[side === 1 ? 'butter' : 'blush'].ink}>
        {name}
      </Ink>
    </Pressable>
  );
  return (
    <View style={[s.all, { width }]}>
      <View>
        <Scene width={width} height={Math.min(250, width * 0.66)} me={me} them={them} knot={knot} jerk={jerk} pulling={stage === 'pull'} won={won} />
        <View style={s.top}>
          {Array.from({ length: ROUNDS }, (_, i) => (
            <View key={i} style={[s.dot, { borderColor: t.night ? '#FBEBD3' : '#3A2422', backgroundColor: i <= told && done[i] !== undefined ? (done[i] === 'tie' ? t.cream.bg : done[i] === 0 ? '#A9C188' : '#E2817E') : 'transparent' }]} />
          ))}
        </View>
        {stage === 'count' ? (
          <Animated.View key={left} entering={ZoomIn.springify().mass(0.6).damping(11).stiffness(240)} exiting={FadeOut.duration(120)} style={s.center}>
            <Ink kind="huge" color={t.night ? '#FFF1DA' : '#3A2422'} maxFontSizeMultiplier={1}>
              {left}
            </Ink>
          </Animated.View>
        ) : null}
        {stage === 'pull' ? (
          <View style={s.clock}>
            <Ink kind="h1" color={secs <= 3 ? '#B0223C' : t.night ? '#FFF1DA' : '#3A2422'} maxFontSizeMultiplier={1}>
              {secs}
            </Ink>
          </View>
        ) : null}
      </View>
      {stage === 'pull' || stage === 'count' ? (
        <Animated.View entering={FadeIn.duration(140)} style={s.pads}>
          <View style={s.row}>
            {pad(1, 'left')}
            {pad(2, 'right')}
          </View>
          <Ink kind="h2" center>
            {stage === 'pull' ? n : 'left, right, left, right'}
          </Ink>
        </Animated.View>
      ) : (
        <Animated.View key={`${says}`} entering={FadeIn.duration(200)} style={s.talk}>
          <Ink center soft>
            {says}
          </Ink>
          {stage === 'ready' ? <Thread width={90} /> : null}
          {stage === 'ready' ? <Label small tone="cream" title="Let go" onPress={letGo} style={s.mid} /> : could ? <Label title={ghost ? 'Pull back' : there ? 'Take the rope' : `Pull the ${nth} round`} onPress={begin} style={s.mid} /> : null}
        </Animated.View>
      )}
    </View>
  );
}

const LOW = 166;
const s = StyleSheet.create({
  all: { gap: 14, alignItems: 'center' },
  scene: { borderRadius: 4, overflow: 'hidden' },
  under: { ...StyleSheet.absoluteFill, overflow: 'hidden', pointerEvents: 'none' },
  none: { position: 'absolute', pointerEvents: 'none' },
  flip: { transform: [{ scaleX: -1 }] },
  rope: { overflow: 'visible' },
  top: { position: 'absolute', left: 0, right: 0, top: 12, flexDirection: 'row', justifyContent: 'center', gap: 8, pointerEvents: 'none' },
  dot: { width: 13, height: 13, borderRadius: 7, borderWidth: 1.8 },
  center: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center', pointerEvents: 'none' },
  clock: { position: 'absolute', left: 0, right: 0, top: 30, alignItems: 'center', pointerEvents: 'none' },
  // As high as each other, so the harbour does not go up and down.
  pads: { gap: 10, alignItems: 'center', minHeight: LOW },
  row: { flexDirection: 'row', gap: 14 },
  pad: { height: 124, borderRadius: 4, alignItems: 'center', justifyContent: 'center', gap: 2 },
  talk: { gap: 12, alignItems: 'center', minHeight: LOW, paddingHorizontal: 14 },
  mid: { alignSelf: 'center' },
});
