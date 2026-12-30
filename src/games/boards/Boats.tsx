/**
 * Paper boats on two pieces of sea. The one it is about lies large in front of you: theirs when you
 * throw, yours when they do. Then the two of them change places.
 */
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, { Easing, FadeIn, FadeOut, type SharedValue, useAnimatedStyle, useSharedValue, withDelay, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import Svg, { Circle, G, Path, Rect } from 'react-native-svg';
import { scheduleOnRN } from 'react-native-worklets';

import { buzz, feel, play as sound } from '@/feel';
import { Fibre, Ink, Label, rest, Stitched, usePaper } from '@/paper/kit';
import { SPRING } from '@/theme';

import { type Boat, Boats, cellsOf, fits, FLEET, scatter, SEA, STONES, type Throw } from '../boats';

/* ---------------------------------------------------------------- a boat */

/** Folded from a page of letter paper, seen from above. One square is 40 wide. */
export const PaperBoat = memo(function PaperBoat({ len, u, colour, down, wet }: { len: number; u: number; colour: string; down?: boolean; /** Gone to the bottom. */ wet?: boolean }) {
  const L = len * 40;
  const m = L / 2;
  const hull = `M4 20C${L * 0.12} 5 ${L * 0.24} 4 ${L * 0.34} 4H${L * 0.66}C${L * 0.76} 4 ${L * 0.88} 5 ${L - 4} 20C${L * 0.88} 35 ${L * 0.76} 36 ${L * 0.66} 36H${L * 0.34}C${L * 0.24} 36 ${L * 0.12} 35 4 20Z`;
  const lines = Array.from({ length: Math.round(L / 11) }, (_, i) => `M${L * 0.16 + i * 7.6} 9.5v${2 + ((i * 7) % 3)}M${L * 0.16 + i * 7.6} ${30.5 - ((i * 5) % 3)}v2`).join('');
  return (
    <Svg width={(down ? 1 : len) * u} height={(down ? len : 1) * u} viewBox={down ? `0 0 40 ${L}` : `0 0 ${L} 40`}>
      <G transform={down ? 'rotate(90) translate(0 -40)' : undefined} opacity={wet ? 0.62 : 1}>
        <Path d={hull} fill="#1A2A34" fillOpacity={0.24} transform="translate(1.6 3.4)" />
        <Path d={hull} fill={wet ? '#CDBFA8' : '#FFFBF2'} />
        <Path d={lines} stroke="#8A6A52" strokeOpacity={0.36} strokeWidth={1.2} />
        {/* What is folded inwards lies in the shade. */}
        <Path d={`M${L * 0.13} 20C${L * 0.26} 12 ${L * 0.36} 11 ${m} 11S${L * 0.74} 12 ${L * 0.87} 20C${L * 0.74} 28 ${L * 0.64} 29 ${m} 29S${L * 0.26} 28 ${L * 0.13} 20Z`} fill="#D9C6AC" />
        {/* The creases that run out to both ends. */}
        <Path d={`M8 20H${m - 19}M${m + 19} 20H${L - 8}`} stroke="#A98D7C" strokeWidth={1.4} />
        <Path d={`M${m - 19} 20L${m} 8.5L${m + 19} 20L${m} 31.5Z`} fill={colour} />
        <Path d={`M${m - 19} 20L${m} 8.5L${m + 19} 20Z`} fill="#FFFFFF" fillOpacity={0.3} />
        <Path d={`M${m - 19} 20H${m + 19}`} stroke="#1A0A08" strokeOpacity={0.3} strokeWidth={1.2} />
        <Path d={hull} stroke="#8A6A52" strokeOpacity={0.42} strokeWidth={1.2} fill="none" />
      </G>
    </Svg>
  );
});

/* ----------------------------------------------------------------- the sea */

/** A chart: thin seams for the squares, and a few waves. */
const Chart = memo(function Chart({ size }: { size: number }) {
  const t = usePaper();
  const u = size / SEA;
  const c = t.marina.ink;
  return (
    <Svg width={size} height={size} style={s.none as never}>
      {Array.from({ length: SEA - 1 }, (_, i) => <Path key={i} d={`M${(i + 1) * u} 5V${size - 5}M5 ${(i + 1) * u}H${size - 5}`} stroke={c} strokeOpacity={0.2} strokeWidth={1.1} strokeDasharray="4 4" />)}
      {[[0.7, 0.55], [4.6, 1.5], [2.3, 3.5], [6.2, 4.5], [0.8, 5.6], [4.2, 6.6]].map(([x, y]) => <Path key={x} d={`M${x * u} ${y * u}q${u * 0.12} -${u * 0.12} ${u * 0.24} 0t${u * 0.24} 0t${u * 0.24} 0`} stroke={c} strokeOpacity={0.26} strokeWidth={1.6} strokeLinecap="round" fill="none" />)}
      <Rect x={2.5} y={2.5} width={size - 5} height={size - 5} rx={3} stroke={c} strokeOpacity={0.45} strokeWidth={1.6} strokeDasharray="8 5" strokeLinecap="round" fill="none" />
    </Svg>
  );
});

/** Rings where a stone has gone in, or a torn hole where it has hit. */
const Mark = memo(function Mark({ x, y, u, hit, fresh, calm }: { x: number; y: number; u: number; hit: boolean; fresh: boolean; /** A boat that is gone needs no cross any more. */ calm: boolean }) {
  const p = useSharedValue(fresh ? 0 : 1);
  useEffect(() => {
    if (!fresh) return;
    p.set(withDelay(FALL, withTiming(1, { duration: 520, easing: Easing.out(Easing.cubic) })));
  }, [fresh, p]);
  const a = useAnimatedStyle(() => ({ opacity: Math.min(1, p.get() * 3), transform: [{ scale: 0.35 + 0.65 * p.get() }] }));
  return (
    <Animated.View style={[s.none, { left: x * u, top: y * u }, a]}>
      <Svg width={u} height={u} viewBox="-20 -20 40 40">
        {hit ? (
          <G opacity={calm ? 0.55 : 1}>
            <Path d="M-12 -4L-7 -11L-1 -8L6 -13L11 -5L9 2L13 8L5 12L-2 9L-9 12L-13 4Z" fill="#2B5A78" />
            <Path d="M-7 -7L7 7M7 -7L-7 7" stroke="#E2485D" strokeWidth={5} strokeLinecap="round" />
            <Path d="M-7 -7L7 7M7 -7L-7 7" stroke="#FFFFFF" strokeOpacity={0.4} strokeWidth={1.4} strokeDasharray="3 3" strokeLinecap="round" />
          </G>
        ) : (
          <G>
            <Circle r={3.4} fill="#FFFFFF" />
            <Circle r={8.4} stroke="#FFFFFF" strokeWidth={2} fill="none" />
            <Circle r={14} stroke="#FFFFFF" strokeOpacity={0.6} strokeWidth={1.6} strokeDasharray="6 4" strokeLinecap="round" fill="none" />
          </G>
        )}
      </Svg>
    </Animated.View>
  );
});
/** So long a stone is in the air. */
const FALL = 330;
function Stone({ x, y, u }: { x: number; y: number; u: number }) {
  const p = useSharedValue(0);
  useEffect(() => {
    p.set(withTiming(1, { duration: FALL, easing: Easing.in(Easing.quad) }));
  }, [p]);
  const a = useAnimatedStyle(() => ({ opacity: p.get() >= 1 ? 0 : 1, transform: [{ translateY: (1 - p.get()) * -u * 1.6 }, { scale: 1.9 - 1.3 * p.get() }] }));
  return (
    <Animated.View style={[s.none, { left: x * u, top: y * u, width: u, height: u, alignItems: 'center', justifyContent: 'center' }, a]}>
      <Svg width={u * 0.6} height={u * 0.5} viewBox="0 0 24 20">
        <Path d="M3 12C1 6 7 1 13 2C20 3 24 9 21 14C18 19 6 20 3 12Z" fill="#8D8478" />
        <Path d="M7 7C10 4 14 4 17 6" stroke="#FFFFFF" strokeOpacity={0.6} strokeWidth={2} strokeLinecap="round" fill="none" />
      </Svg>
    </Animated.View>
  );
}

/** One bit of sea with everything one may see of it. */
const Sea = memo(function Sea({ size, boats, hits, sunk, colour, all, last, aim }: { size: number; boats?: Boat[]; hits: ReadonlySet<number>; sunk: (b: Boat) => boolean; colour: string; /** All boats are seen: it is mine, or it is over. */ all: boolean; /** The stone that has just fallen here. */ last?: number; aim?: SharedValue<number> }) {
  const t = usePaper();
  const u = size / SEA;
  const [there] = useState(last);
  const over = useAnimatedStyle(() => {
    const c = aim?.get() ?? -1;
    return { opacity: c < 0 ? 0 : 1, transform: [{ translateX: (c % SEA) * u }, { translateY: Math.floor(Math.max(0, c) / SEA) * u }] };
  });
  return (
    <View style={[s.sea, { width: size, height: size, backgroundColor: t.night ? '#5C8AA6' : '#9CC3D6' }, rest(t, 2)]}>
      <View style={s.under}>
        <Fibre card strength={0.8} />
      </View>
      <Chart size={size} />
      {boats?.map((b) => {
        const gone = sunk(b);
        if (!all && !gone) return null;
        return (
          <Animated.View key={b.at} entering={FadeIn.delay(gone && !all ? FALL + 240 : 0).duration(300)} style={[s.none, { left: (b.at % SEA) * u, top: Math.floor(b.at / SEA) * u }]}>
            <PaperBoat len={b.len} u={u} colour={colour} down={!!b.down} wet={gone} />
          </Animated.View>
        );
      })}
      {[...hits].map((c) => {
        const b = boats?.find((x) => cellsOf(x).includes(c));
        return <Mark key={c} x={c % SEA} y={Math.floor(c / SEA)} u={u} hit={!!b} fresh={c === last && last !== there} calm={!!b && sunk(b)} />;
      })}
      {last !== undefined && last !== there ? <Stone key={last} x={last % SEA} y={Math.floor(last / SEA)} u={u} /> : null}
      {aim ? (
        <Animated.View style={[s.none, over]}>
          <Svg width={u} height={u} viewBox="0 0 40 40">
            <Rect x={2} y={2} width={36} height={36} rx={5} fill="#FFFFFF" fillOpacity={0.35} stroke="#FFFFFF" strokeWidth={3} strokeDasharray="7 5" strokeLinecap="round" />
          </Svg>
        </Animated.View>
      ) : null}
    </View>
  );
});

/* ------------------------------------------------------------ hiding them */

function Lifted({ b, u, colour, dx, dy, bad }: { b: Boat; u: number; colour: string; dx: SharedValue<number>; dy: SharedValue<number>; bad: boolean }) {
  const a = useAnimatedStyle(() => ({ transform: [{ translateX: dx.get() }, { translateY: dy.get() - 5 }, { scale: 1.05 }] }));
  return (
    <Animated.View style={[s.none, { left: (b.at % SEA) * u, top: Math.floor(b.at / SEA) * u, opacity: bad ? 0.6 : 1, zIndex: 5 }, a]}>
      <PaperBoat len={b.len} u={u} colour={colour} down={!!b.down} />
    </Animated.View>
  );
}
function Hiding({ width, colour, name, onDone }: { width: number; colour: string; name: string; onDone: (boats: Boat[]) => void }) {
  const t = usePaper();
  const u = width / SEA;
  const [boats, setBoats] = useState(() => scatter());
  const [held, setHeld] = useState<number>();
  const [n, setN] = useState(0);
  const dx = useSharedValue(0);
  const dy = useSharedValue(0);
  const now = useRef({ boats, held });
  now.current = { boats, held };
  const take = useCallback((x: number, y: number) => {
    const c = Math.floor(x / u) + Math.floor(y / u) * SEA;
    const i = now.current.boats.findIndex((b) => cellsOf(b).includes(c));
    setHeld(i < 0 ? undefined : i);
    now.current.held = i < 0 ? undefined : i;
    if (i >= 0) buzz('light');
  }, [u]);
  const put = useCallback((x: number, y: number, moved: boolean, cx: number, cy: number) => {
    const { boats: all, held: i } = now.current;
    setHeld(undefined);
    dx.set(0);
    dy.set(0);
    if (i === undefined) return;
    const b = all[i];
    const others = all.filter((_, j) => j !== i);
    const set = (next: Boat) => {
      setBoats(all.map((o, j) => (j === i ? next : o)));
      feel.tap();
    };
    if (moved) {
      const [col, row] = [(b.at % SEA) + Math.round(x / u), Math.floor(b.at / SEA) + Math.round(y / u)];
      // Over the edge means at the edge.
      const [w, h] = b.down ? [1, b.len] : [b.len, 1];
      const next = { ...b, at: Math.max(0, Math.min(SEA - w, col)) + Math.max(0, Math.min(SEA - h, row)) * SEA };
      if (fits(next, others)) return set(next);
      return buzz('warning');
    }
    // Turned round the square one has touched, and if there is no room, round any other.
    const touched = Math.floor(cx / u) + Math.floor(cy / u) * SEA;
    const cells = cellsOf(b);
    const order = [cells.indexOf(touched), 0, 1, 2, 3].filter((k, at, a) => k >= 0 && k < b.len && a.indexOf(k) === at);
    for (const k of order) {
      const [col, row] = [cells[k] % SEA, Math.floor(cells[k] / SEA)];
      for (const back of [k, ...Array.from({ length: b.len }, (_, j) => j)]) {
        const [c2, r2] = b.down ? [col - back, row] : [col, row - back];
        const next: Boat = { at: c2 + r2 * SEA, len: b.len, ...(b.down ? {} : { down: 1 as const }) };
        if (c2 >= 0 && r2 >= 0 && c2 < SEA && r2 < SEA && fits(next, others)) return set(next);
      }
    }
    buzz('warning');
  }, [dx, dy, u]);
  const drag = usePanGesture({
    minDistance: 0,
    maxPointers: 1,
    onBegin: (e) => {
      'worklet';
      dx.set(0);
      dy.set(0);
      scheduleOnRN(take, e.x, e.y);
    },
    onUpdate: (e) => {
      'worklet';
      dx.set(e.translationX);
      dy.set(e.translationY);
    },
    onFinalize: (e) => {
      'worklet';
      const moved = Math.abs(dx.get()) > 8 || Math.abs(dy.get()) > 8;
      scheduleOnRN(put, dx.get(), dy.get(), moved, e.x, e.y);
    },
  });
  return (
    <View style={s.hide}>
      <GestureDetector gesture={drag}>
        <View style={[s.sea, { width, height: width, backgroundColor: t.night ? '#5C8AA6' : '#9CC3D6' }, rest(t, 2)]} collapsable={false} accessible accessibilityLabel="Your sea with five boats" accessibilityHint="Drag a boat to move it, tap it to turn it">
          <View style={s.under}>
            <Fibre card strength={0.8} />
          </View>
          <Chart size={width} />
          {boats.map((b, i) => (i === held ? <Lifted key={i} b={b} u={u} colour={colour} dx={dx} dy={dy} bad={false} /> : (
            <Animated.View key={`${i}${n}`} entering={FadeIn.delay(i * 50).duration(200)} style={[s.none, { left: (b.at % SEA) * u, top: Math.floor(b.at / SEA) * u }]}>
              <PaperBoat len={b.len} u={u} colour={colour} down={!!b.down} />
            </Animated.View>
          )))}
        </View>
      </GestureDetector>
      <Ink kind="small" soft center>
        Drag them where you like. Tap one to turn it.
      </Ink>
      <View style={s.acts}>
        <Stitched title="Somewhere else" color={t.soft} onPress={() => { feel.paper(); setN(n + 1); setBoats(scatter()); }} />
        <Label title="Hide them" onPress={() => { feel.send(); onDone(boats); }} />
      </View>
      <Ink kind="small" faint center>
        {name} does not see where they are.
      </Ink>
    </View>
  );
}

/* --------------------------------------------------------------- the board */

/** What is still afloat, as small boats in a row. */
function Afloat({ b, sea, colour }: { b: Boats; sea: string; colour: string }) {
  const t = usePaper();
  // Which one is gone is only told by its length: that is how one counts.
  const gone = (b.fleet[sea] ?? []).filter((x) => b.sunk(sea, x)).map((x) => x.len);
  return (
    <View style={s.fleet} accessible accessibilityLabel={`${FLEET.length - gone.length} of five boats are still afloat`}>
      {FLEET.map((len, i) => {
        const at = gone.indexOf(len);
        if (at >= 0) gone.splice(at, 1);
        return (
          <View key={i} style={at >= 0 && s.lost}>
            <PaperBoat len={len} u={13} colour={at >= 0 ? t.line : colour} wet={at >= 0} />
          </View>
        );
      })}
    </View>
  );
}

const GAP = 12;
const SMALL = 0.44;
export const BoatsBoard = memo(function BoatsBoard({ b, uid, name, width, colours, mine, over, onPlay, onHide, onRest }: { b: Boats; uid: string; name: string; width: number; colours: Record<string, string>; mine: boolean; over: boolean; onPlay: (m: Throw) => void; onHide: (boats: Boat[]) => void; /** The stone has fallen, and it has been seen what it did. */ onRest: () => void }) {
  const them = b.other(uid);
  // While a stone is still in the air the picture stays, and a moment longer, so one sees what it did.
  const [front, setFront] = useState<'theirs' | 'mine'>(b.turn === uid ? 'theirs' : 'mine');
  const want = over ? 'theirs' : b.turn === uid ? 'theirs' : 'mine';
  const stones = b.hit[uid].size + b.hit[them].size;
  const [first] = useState(stones);
  useEffect(() => {
    const f = setTimeout(() => setFront(want), stones === first ? 0 : 1050);
    return () => clearTimeout(f);
  }, [first, stones, want]);
  const p = useSharedValue(front === 'theirs' ? 0 : 1);
  useEffect(() => {
    p.set(withSpring(front === 'theirs' ? 0 : 1, { mass: 1, damping: 20, stiffness: 120 }));
  }, [front, p]);
  // A stone is heard when it lands.
  const { last } = b;
  const flies = useRef(false);
  useEffect(() => {
    if (stones === first || !last) return;
    flies.current = true;
    const g = setTimeout(() => {
      flies.current = false;
      onRest();
    }, last.sea === uid ? 1000 : FALL + 270);
    const f = setTimeout(() => {
      sound(last.ok ? 'tock' : 'plop', last.ok ? 0.6 : 0.4);
      buzz(last.ok ? 'heavy' : 'light');
      if (last.sunk) setTimeout(() => (last.sea === them ? feel.yay : feel.oops)(), 260);
    }, FALL);
    return () => {
      clearTimeout(f);
      clearTimeout(g);
    };
    // Once for every stone.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stones]);
  // Hiding is a move as well, but nothing flies.
  useEffect(() => {
    if (!flies.current) onRest();
  }, [b, onRest]);

  const small = width * SMALL;
  const down = width + GAP;
  /** Large above, or small below: each of the two seas is somewhere between. */
  const lie = (q: number) => {
    'worklet';
    const k = 1 - (1 - SMALL) * q;
    return { zIndex: q < 0.5 ? 2 : 1, transform: [{ translateX: 0 }, { translateY: down * q }, { scale: k }] };
  };
  const theirs = useAnimatedStyle(() => lie(p.get()));
  const ours = useAnimatedStyle(() => lie(1 - p.get()));
  const aim = useSharedValue(-1);
  const can = mine && front === 'theirs';
  const free = useMemo(() => new Set(b.hit[them]), [b, them, stones]); // eslint-disable-line react-hooks/exhaustive-deps
  const throwAt = useCallback((c: number) => {
    if (free.has(c)) return buzz('warning');
    onPlay({ at: c });
  }, [free, onPlay]);
  const u = width / SEA;
  const touch = usePanGesture({
    minDistance: 0,
    maxPointers: 1,
    enabled: can,
    onBegin: (e) => {
      'worklet';
      aim.set(Math.min(SEA - 1, Math.max(0, Math.floor(e.x / u))) + Math.min(SEA - 1, Math.max(0, Math.floor(e.y / u))) * SEA);
      scheduleOnRN(buzz, 'tick');
    },
    onUpdate: (e) => {
      'worklet';
      const c = e.x < -10 || e.y < -10 || e.x > width + 10 || e.y > width + 10 ? -1 : Math.min(SEA - 1, Math.max(0, Math.floor(e.x / u))) + Math.min(SEA - 1, Math.max(0, Math.floor(e.y / u))) * SEA;
      if (c !== aim.get()) {
        aim.set(c);
        scheduleOnRN(buzz, 'tick');
      }
    },
    onFinalize: () => {
      'worklet';
      const c = aim.get();
      aim.set(-1);
      if (c >= 0) scheduleOnRN(throwAt, c);
    },
  });
  const shake = useSharedValue(0);
  useEffect(() => {
    if (last?.sea === uid && last.ok && stones !== first) shake.set(withDelay(FALL, withSequence(withTiming(1, { duration: 50 }), withTiming(-0.7, { duration: 60 }), withSpring(0, SPRING.squish))));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stones]);
  const shaken = useAnimatedStyle(() => ({ transform: [{ translateX: shake.get() * 7 }] }));
  const sunkThere = useCallback((x: Boat) => cellsOf(x).every((c) => b.hit[them].has(c)), [b, them]);
  const sunkHere = useCallback((x: Boat) => cellsOf(x).every((c) => b.hit[uid].has(c)), [b, uid]);

  if (!b.fleet[uid]) return <Hiding width={width} colour={colours[uid]} name={name} onDone={onHide} />;
  if (!b.ready) {
    return (
      <View style={s.hide}>
        <Sea size={width * 0.72} boats={b.fleet[uid]} hits={b.hit[uid]} sunk={sunkHere} colour={colours[uid]} all />
        <Ink kind="h2" center>
          Yours are hidden
        </Ink>
        <Ink soft center style={s.wait}>
          As soon as {name} has hidden the others, the first stone flies.
        </Ink>
      </View>
    );
  }
  const left = over ? 0 : b.stones;
  return (
    <View style={{ width, height: down + small }}>
      <Animated.View style={[s.board, theirs]}>
        <GestureDetector gesture={touch}>
          <View collapsable={false} accessible accessibilityLabel={`${name}’s sea`} accessibilityHint="Tap a square to throw a stone">
            <Sea size={width} boats={b.fleet[them]} hits={b.hit[them]} sunk={sunkThere} colour={colours[them]} all={over} last={last?.sea === them ? last.at : undefined} aim={aim} />
          </View>
        </GestureDetector>
      </Animated.View>
      <Animated.View style={[s.board, ours, s.through]}>
        <Animated.View style={shaken}>
          <Sea size={width} boats={b.fleet[uid]} hits={b.hit[uid]} sunk={sunkHere} colour={colours[uid]} all last={last?.sea === uid ? last.at : undefined} />
        </Animated.View>
      </Animated.View>
      {/* Beside the small one: whose it is, what still swims, and how many stones are left. */}
      <View style={[s.side, { left: small + 14, top: down, height: small }]}>
        <Animated.View key={front} entering={FadeIn.delay(160).duration(220)} exiting={FadeOut.duration(90)} style={s.words}>
          <Ink kind="h3">{front === 'theirs' ? `${name}’s boats` : 'Your boats'}</Ink>
          <Afloat b={b} sea={front === 'theirs' ? them : uid} colour={colours[front === 'theirs' ? them : uid]} />
          {over ? null : (
            <View style={s.stones}>
              {Array.from({ length: STONES }, (_, i) => (
                <Svg key={i} width={24} height={19} viewBox="0 0 24 20" opacity={i < left && want === front ? 1 : 0.22}>
                  <Path d="M3 12C1 6 7 1 13 2C20 3 24 9 21 14C18 19 6 20 3 12Z" fill="#8D8478" />
                  <Path d="M7 7C10 4 14 4 17 6" stroke="#FFFFFF" strokeOpacity={0.6} strokeWidth={2} strokeLinecap="round" fill="none" />
                </Svg>
              ))}
              <Ink kind="small" faint>
                {front === 'theirs' && want === front ? (left === 1 ? 'one stone left' : 'two stones') : ''}
              </Ink>
            </View>
          )}
        </Animated.View>
      </View>
    </View>
  );
});

const s = StyleSheet.create({
  sea: { borderRadius: 5, overflow: 'hidden' },
  under: { ...StyleSheet.absoluteFill, overflow: 'hidden', pointerEvents: 'none' },
  none: { position: 'absolute', pointerEvents: 'none' },
  hide: { alignItems: 'center', gap: 14 },
  acts: { flexDirection: 'row', alignItems: 'center', gap: 26 },
  wait: { paddingHorizontal: 24 },
  board: { position: 'absolute', left: 0, top: 0, transformOrigin: 'left top' },
  through: { pointerEvents: 'none' },
  side: { position: 'absolute', right: 0, justifyContent: 'center', pointerEvents: 'none' },
  words: { gap: 10 },
  fleet: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  lost: { opacity: 0.4 },
  stones: { flexDirection: 'row', alignItems: 'center', gap: 6 },
});
