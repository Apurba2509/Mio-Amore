/**
 * Ludo, sewn on cotton. The pieces are the two of you: your otter on a button in your colour. Tap the
 * die, and if there is only one thing to do it does it by itself.
 */
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { Easing, FadeIn, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import Svg, { Circle, G, Path, Rect } from 'react-native-svg';

import type { Look } from '@/data/look';
import { buzz, feel, play as sound } from '@/feel';
import { Fibre, Ink, rest, usePaper } from '@/paper/kit';
import { Portrait } from '@/paper/portrait';
import { SPRING } from '@/theme';

import { GOAL, Ludo, MEN, placeOf, SAFE, type Step, WAY, YARD } from '../ludo';
import { HEART } from '../shapes';

/** How long the die rolls, and how long one square takes. */
const [ROLL, SQUARE] = [620, 165];

/* --------------------------------------------------------------- the cloth */

const STAR = 'M0 -7L1.9 -2.3L6.9 -2.1L3 1.1L4.3 6L0 3.2L-4.3 6L-3 1.1L-6.9 -2.1L-1.9 -2.3Z';
/** 15 squares of 20. Whoever sits here has the yard at the bottom left. */
const Field = memo(function Field({ size, mine, theirs, night }: { size: number; mine: string; theirs: string; night: boolean }) {
  const u = 20;
  const [paper, seam, still] = night ? ['#EADBC3', '#C2A98A', '#D8C6A8'] : ['#FFFBF2', '#D0BA99', '#E3D0AE'];
  const square = (x: number, y: number, fill: string, key: string) => <Rect key={key} x={x * u + 0.8} y={y * u + 0.8} width={u - 1.6} height={u - 1.6} rx={2} fill={fill} stroke={seam} strokeWidth={0.8} />;
  const yard = (x: number, y: number, c: string, own: boolean) => (
    <G key={`${x}${y}`} transform={`translate(${x * u} ${y * u})`}>
      <Rect x={3} y={3} width={6 * u - 6} height={6 * u - 6} rx={5} fill={c} fillOpacity={own ? 1 : 0.6} />
      <Rect x={9} y={9} width={6 * u - 18} height={6 * u - 18} rx={4} stroke="#FFFFFF" strokeOpacity={0.6} strokeWidth={1.8} strokeDasharray="6 4.4" strokeLinecap="round" fill="none" />
      {own ? (
        <G>
          <Rect x={20} y={36} width={6 * u - 40} height={48} rx={10} fill={paper} />
          {Array.from({ length: MEN }, (_, i) => <Circle key={i} cx={44 + i * 32} cy={60} r={13} stroke={c} strokeWidth={1.8} strokeDasharray="4 3" fill="none" />)}
        </G>
      ) : <Path d={HEART} fill="#FFFFFF" fillOpacity={0.55} transform="translate(60 60) scale(3)" />}
    </G>
  );
  return (
    <Svg width={size} height={size} viewBox="0 0 300 300">
      {yard(0, 9, mine, true)}
      {yard(9, 0, theirs, true)}
      {yard(0, 0, still, false)}
      {yard(9, 9, still, false)}
      {WAY.map(([x, y], i) => square(x, y, i === 0 ? mine : i === 26 ? theirs : paper, `w${i}`))}
      {[1, 2, 3, 4, 5].map((i) => square(7, 14 - i, mine, `m${i}`))}
      {[1, 2, 3, 4, 5].map((i) => square(7, i, theirs, `t${i}`))}
      {[1, 2, 3, 4, 5].flatMap((i) => [square(i, 7, still, `l${i}`), square(14 - i, 7, still, `r${i}`)])}
      {[...SAFE].map((i) => {
        const [x, y] = WAY[i];
        const on = i === 0 || i === 26;
        return <Path key={i} d={STAR} fill={on ? '#FFFFFF' : 'none'} fillOpacity={0.75} stroke={on ? 'none' : '#B98A2E'} strokeWidth={1.3} strokeLinejoin="round" transform={`translate(${x * u + 10} ${y * u + 10.4})`} />;
      })}
      <G transform="translate(120 120)">
        <Path d="M0 60L30 30L60 60Z" fill={mine} />
        <Path d="M0 0L30 30L60 0Z" fill={theirs} />
        <Path d="M0 0L30 30L0 60ZM60 0L30 30L60 60Z" fill={still} />
        <Path d="M0 0L60 60M60 0L0 60" stroke="#FFFFFF" strokeWidth={1.6} strokeDasharray="4 3" strokeLinecap="round" />
        <Path d={HEART} fill="#B0223C" stroke="#FFFBF2" strokeWidth={1.2} transform="translate(30 30) scale(1.5)" />
      </G>
    </Svg>
  );
});

/* ---------------------------------------------------------------- a piece */

type At = [number, number];
/** Walks from square to square, with a little hop each time. Whoever is sent home flies. */
const Piece = memo(function Piece({ look, colour, u, at, walk, wait, can, small, onPress, label }: { look: Look; colour: string; u: number; /** Where it is in the end. */ at: At; /** The squares it goes over, and where it began. */ walk: At[]; /** Before it sets out. */ wait: number; can: boolean; /** It shares its square with another one. */ small: number; onPress: () => void; label: string }) {
  const size = u * 1.5;
  const t = useSharedValue(1);
  const path = useSharedValue<At[]>([at, at]);
  const jump = useSharedValue(0);
  const squeeze = useSharedValue(small ? 1 : 0);
  const key = walk.join(';');
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return path.set([at, at]);
    }
    if (walk.length < 2) return path.set([at, at]);
    const far = Math.hypot(walk[1][0] - walk[0][0], walk[1][1] - walk[0][1]) > 1.6;
    path.set(walk);
    jump.set(far ? 2.4 : 0.42);
    t.set(0);
    const n = walk.length - 1;
    t.set(withDelay(wait, withTiming(n, { duration: far ? 460 : n * SQUARE, easing: far ? Easing.inOut(Easing.quad) : Easing.linear })));
    const steps = far ? [] : Array.from({ length: n }, (_, i) => setTimeout(() => {
      buzz('tick');
      if (i === n - 1) sound('tock', 0.22);
    }, wait + (i + 1) * SQUARE));
    return () => steps.forEach(clearTimeout);
    // Only when it has been moved. Everything else about it is only how it looks.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  useEffect(() => {
    squeeze.set(withSpring(small ? 1 : 0, SPRING.bouncy));
  }, [small, squeeze]);
  const hop = useSharedValue(0);
  useEffect(() => {
    hop.set(can ? withRepeat(withSequence(withTiming(1, { duration: 260, easing: Easing.out(Easing.quad) }), withTiming(0, { duration: 240, easing: Easing.in(Easing.quad) }), withTiming(0, { duration: 160 })), -1) : withTiming(0));
  }, [can, hop]);
  const a = useAnimatedStyle(() => {
    const p = path.get();
    const v = Math.max(0, Math.min(p.length - 1, t.get()));
    const i = Math.min(p.length - 2, Math.floor(v));
    const f = v - i;
    const [x, y] = [p[i][0] + (p[i + 1][0] - p[i][0]) * f, p[i][1] + (p[i + 1][1] - p[i][1]) * f];
    const q = squeeze.get();
    return { zIndex: Math.round(10 + y), transform: [{ translateX: (x + 0.5 + small * 0.24 * q) * u - size / 2 }, { translateY: (y + 0.5) * u - size / 2 - (Math.sin(Math.PI * f) * jump.get() + hop.get() * 0.34) * u }, { scale: 1 - 0.2 * q }] };
  });
  return (
    <Animated.View style={[s.piece, a]}>
      <Pressable accessibilityRole="button" accessibilityLabel={label} disabled={!can} hitSlop={6} onPress={onPress} style={{ width: size, height: size }}>
        <Svg width={size} height={size} viewBox="-25 -25 50 50" style={s.none as never}>
          <Circle cx={1} cy={4} r={20} fill="#1A0A08" fillOpacity={0.28} />
          <Circle r={20} fill={colour} />
          <Circle r={20} stroke="#1A0A08" strokeOpacity={0.22} strokeWidth={1.6} fill="none" />
          <Circle r={16.6} fill="#FFF6E6" />
          <Circle r={18.4} stroke="#FFFFFF" strokeOpacity={0.55} strokeWidth={1.4} strokeDasharray="3.4 3" fill="none" />
        </Svg>
        <View style={[s.face, { left: size * 0.17, top: size * 0.15, width: size * 0.66, height: size * 0.66, borderRadius: size * 0.33 }]}>
          <Portrait cast={{ ...look, eyes: can ? 'happy' : 'dot', mouth: can ? 'open' : 'w', blush: 1 }} size={size * 0.72} />
        </View>
      </Pressable>
    </Animated.View>
  );
});

/* ----------------------------------------------------------------- the die */

const PIPS: Record<number, [number, number][]> = {
  1: [[0, 0]], 2: [[-1, -1], [1, 1]], 3: [[-1, -1], [0, 0], [1, 1]], 4: [[-1, -1], [1, -1], [-1, 1], [1, 1]], 5: [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]], 6: [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]],
};
/** Add one to `n` and it rolls. */
export function Die({ value, n, size, colour, wants, onPress }: { value: number; n: number; size: number; colour: string; /** It waits to be thrown. */ wants: boolean; onPress?: () => void }) {
  const t = usePaper();
  const [face, setFace] = useState(value);
  const p = useSharedValue(1);
  const nod = useSharedValue(0);
  const was = useRef(n);
  useEffect(() => {
    if (was.current === n) return setFace(value);
    was.current = n;
    p.set(0);
    p.set(withTiming(1, { duration: ROLL, easing: Easing.out(Easing.quad) }));
    let i = 0;
    const f = setInterval(() => {
      i++;
      // It tumbles over its edges, and each edge can be heard.
      setFace((x) => ((x + i * 2) % 6) + 1);
      buzz('tick');
      if (i % 2) sound('tock', 0.3 - i * 0.02);
    }, 78);
    const g = setTimeout(() => {
      clearInterval(f);
      setFace(value);
      buzz('medium');
      sound('tock', 0.5);
    }, ROLL);
    return () => {
      clearInterval(f);
      clearTimeout(g);
    };
  }, [n, p, value]);
  useEffect(() => {
    nod.set(wants ? withRepeat(withSequence(withTiming(1, { duration: 420 }), withTiming(-1, { duration: 520 }), withTiming(0, { duration: 260 }), withTiming(0, { duration: 900 })), -1) : withTiming(0));
  }, [nod, wants]);
  const a = useAnimatedStyle(() => {
    const q = p.get();
    return { transform: [{ translateY: -Math.abs(Math.sin(q * Math.PI * 2.5)) * (1 - q) * size * 0.8 }, { rotate: `${(1 - q) * -430 + nod.get() * 7}deg` }, { scale: 1 + (1 - q) * 0.12 + Math.abs(nod.get()) * 0.03 }] };
  });
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={wants ? 'Roll the die' : `The die shows ${value}`} disabled={!onPress} hitSlop={16} onPress={onPress}>
      <Animated.View style={[{ width: size, height: size, borderRadius: size * 0.2, backgroundColor: '#FFFBF2', borderWidth: 2, borderColor: colour }, rest(t, 2), a]}>
        <Svg width={size - 4} height={size - 4} viewBox="-22 -22 44 44">
          <Rect x={-18.4} y={-18.4} width={36.8} height={36.8} rx={6} stroke={colour} strokeOpacity={0.4} strokeWidth={1.4} strokeDasharray="4 3" strokeLinecap="round" fill="none" />
          {(PIPS[face] ?? PIPS[1]).map(([x, y]) => <Circle key={`${x}${y}`} cx={x * 9.6} cy={y * 9.6} r={3.9} fill={colour} />)}
        </Svg>
      </Animated.View>
    </Pressable>
  );
}

/* ---------------------------------------------------------------- the board */

const FRAME = 9;
export const LudoBoard = memo(function LudoBoard({ l, uid, name, width, colours, looks, mine, onPlay, onRest }: { l: Ludo; uid: string; name: string; width: number; colours: Record<string, string>; /** Whoever began first. */ looks: [Look, Look]; mine: boolean; onPlay: (m: Step) => void; /** The throw has been shown to its end. */ onRest: () => void }) {
  const t = usePaper();
  const inner = width - FRAME * 2;
  const u = inner / 15;
  const me = l.side(uid);
  const { last } = l;
  const seen = useCallback((side: 0 | 1, p: number, i: number): At => {
    const [x, y] = placeOf(side, p, i);
    return me ? [14 - x, 14 - y] : [x, y];
  }, [me]);

  /** Which throw I have already seen. Before that the die is only waiting. */
  const [thrown, setThrown] = useState(-1);
  const [ready, setReady] = useState(-1);
  const now = l.rolls;
  const can = useMemo(() => (mine && ready === now ? l.options() : []), [l, mine, now, ready]);
  const go = useRef(onPlay);
  go.current = onPlay;
  const roll = () => {
    if (!mine || thrown === now) return;
    setThrown(now);
    setTimeout(() => setReady(now), ROLL + 60);
  };
  // Nothing to do, or only one thing: nobody has to tap for that.
  useEffect(() => {
    if (!mine || ready !== now) return;
    const free = l.options();
    if (free.length > 1 && !(l.at[me][free[0]] === l.at[me][free[1]])) return void feel.pop();
    const f = setTimeout(() => go.current({ p: free[0] ?? -1 }), free.length ? 260 : 1050);
    return () => clearTimeout(f);
  }, [l, me, mine, now, ready]);

  // What has just happened, in the order it is seen: the die, the way, and whoever is sent home.
  const theirs = !!last && last.side !== me;
  const before = theirs ? ROLL + 120 : 0;
  const way = last && last.p >= 0 ? (last.from === YARD ? 1 : last.to - last.from) : 0;
  const lasts = last ? before + way * SQUARE + (last.sent === undefined ? 0 : 460) : 0;
  const [first] = useState(now);
  /** Which throw has been shown to its end. The one after it is still walking, and that from the first picture on. */
  const [walked, setWalked] = useState(now);
  const walks = walked !== now;
  useEffect(() => {
    if (now === first) return;
    const fs = [setTimeout(() => {
      setWalked(now);
      onRest();
    }, lasts + 80)];
    if (last?.sent !== undefined) fs.push(setTimeout(theirs ? feel.oops : feel.yay, before + way * SQUARE));
    else if (last?.to === GOAL) fs.push(setTimeout(feel.yay, before + way * SQUARE));
    return () => fs.forEach(clearTimeout);
    // Once for every throw.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [now]);

  const pieces = ([0, 1] as const).flatMap((side) => l.at[side].map((p, i) => {
    const moved = last && last.side === side && last.p === i && now !== first;
    const sent = last && last.side !== side && last.sent !== undefined && now !== first && p === YARD && last.sent === i;
    const at = seen(side, p, i);
    const walk: At[] = moved ? (last.from === YARD ? [seen(side, YARD, i), at] : Array.from({ length: last.to - last.from + 1 }, (_, k) => seen(side, last.from + k, i)))
      : sent ? [seen(last.side, last.to, 0), at] : [at];
    return { side, i, p, at, walk, wait: moved ? before : sent ? before + way * SQUARE : 0 };
  }));
  const shared = (x: (typeof pieces)[number]) => (x.p === YARD || x.p === GOAL ? 0 : pieces.some((o) => o !== x && o.at.join() === x.at.join()) ? (pieces.findIndex((o) => o.at.join() === x.at.join()) === pieces.indexOf(x) ? -1 : 1) : 0);

  const turnMine = l.turn === uid;
  const showsMine = turnMine && thrown === now;
  const value = showsMine ? l.value : last?.value ?? 1;
  // My throw is number `now`. Theirs is seen when their move has come.
  const count = showsMine ? now + 1 : now;
  const enough = turnMine && ready === now && !l.options().length;
  const says = l.over || walks ? undefined : mine
    ? thrown !== now ? (last?.again && last.side === me ? 'once more' : 'tap the die')
      : enough ? (l.value === 6 && l.sixes >= 2 ? 'Three sixes. That is enough.' : 'Nothing to move.')
        : can.length > 1 ? 'Which one?' : undefined
    : !turnMine && last && last.side !== me && last.again ? `${name} goes once more` : undefined;

  return (
    <View style={s.all}>
      <View style={[s.cloth, { width, height: width, backgroundColor: t.night ? '#D8C6A8' : t.cream.bg }, rest(t, 2)]}>
        <View style={s.under}>
          <Fibre card strength={0.9} />
        </View>
        <View style={{ position: 'absolute', left: FRAME, top: FRAME, width: inner, height: inner }}>
          <Field size={inner} mine={colours[uid]} theirs={colours[l.who[me ? 0 : 1]]} night={t.night} />
          {pieces.map((x) => (
            <Piece key={`${x.side}${x.i}`} look={looks[x.side]} colour={colours[l.who[x.side]]} u={u} at={x.at} walk={x.walk} wait={x.wait} small={shared(x)} can={x.side === me && can.length > 1 && can.includes(x.i)} onPress={() => { feel.tap(); onPlay({ p: x.i }); }} label={`${x.side === me ? 'Your' : `${name}’s`} piece ${x.i + 1}, ${x.p === YARD ? 'in the yard' : x.p === GOAL ? 'in the middle' : `on square ${x.p}`}`} />
          ))}
        </View>
      </View>
      <View style={s.below}>
        <Die value={value} n={count} size={58} colour={colours[walks && last && !showsMine ? l.who[last.side] : l.turn]} wants={mine && thrown !== now} onPress={mine && thrown !== now ? roll : undefined} />
        <View style={s.says}>
          {says ? (
            <Animated.View key={says} entering={FadeIn.duration(180)}>
              <Ink kind="small" center soft>
                {says}
              </Ink>
            </Animated.View>
          ) : null}
        </View>
      </View>
    </View>
  );
});

const s = StyleSheet.create({
  all: { alignItems: 'center', gap: 16 },
  cloth: { borderRadius: 5 },
  under: { ...StyleSheet.absoluteFill, overflow: 'hidden', borderRadius: 5, pointerEvents: 'none' },
  piece: { position: 'absolute', left: 0, top: 0 },
  none: { position: 'absolute', left: 0, top: 0, pointerEvents: 'none' },
  face: { position: 'absolute', overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  below: { alignItems: 'center', gap: 8 },
  says: { height: 22, justifyContent: 'center' },
});
