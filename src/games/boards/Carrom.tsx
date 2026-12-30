/**
 * Carrom on embroidered wood, with buttons for men. Slide the striker along your line, pull back
 * anywhere on the board and let go. The wood itself lives in games/carrom.ts and runs on the thread
 * that draws. A strike of the other one runs before my eyes the same way as it did before theirs.
 */
import { createPicture, FilterMode, MipmapMode, PaintStyle, Picture, Skia, type SkImage, StrokeCap } from '@shopify/react-native-skia';
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, { FadeIn, FadeOut, type SharedValue, useAnimatedStyle, useDerivedValue, useFrameCallback, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Defs, G, Path, RadialGradient, Rect, Stop } from 'react-native-svg';
import { scheduleOnRN } from 'react-native-worklets';

import { buzz, feel, play as sound } from '@/feel';
import { Fibre, Ink, rest, usePaper } from '@/paper/kit';
import { Drawn, SHARP } from '@/scene/Drawn';
import { useTexture } from '@/scene/texture';
import { SPRING } from '@/theme';

import { BASE, type Carrom, CORNER, FROM, HARDEST, HOLE, type Lie, lieOf, MAN, MEN, QUEEN, RATE, roomAt, sight, step, still, type Strike, STRIKER, struck, TO, WOOD, type World } from '../carrom';
import { HEART } from '../shapes';
import { GOLD, paintMan, paintStriker } from './men';

/** The frame round the wood. */
const FRAME = 20;

/* --------------------------------------------------------------- the men */

/** A button, sewn with two stitches. The queen is made of brass and has a heart. */
export const Man = memo(function Man({ size, color, queen, id }: { size: number; color: string; queen?: boolean; id: string }) {
  return (
    <Svg width={size} height={size} viewBox="-26 -26 52 52">
      <Defs>
        <RadialGradient id={id} cx="36%" cy="28%" r="78%">
          <Stop offset="0" stopColor="#FFFFFF" stopOpacity={0.4} />
          <Stop offset="0.5" stopColor="#FFFFFF" stopOpacity={0} />
          <Stop offset="1" stopColor="#1A0A08" stopOpacity={0.34} />
        </RadialGradient>
      </Defs>
      <Circle cx={1.4} cy={2.6} r={24} fill="#1A0A08" fillOpacity={0.26} />
      <Circle r={24} fill={color} />
      <Circle r={24} fill={`url(#${id})`} />
      <Circle r={17} stroke="#1A0A08" strokeOpacity={0.24} strokeWidth={2} fill="none" />
      <Circle r={15.6} stroke="#FFFFFF" strokeOpacity={0.3} strokeWidth={1.4} fill="none" />
      {queen ? <Path d={HEART} fill="#B0223C" transform="scale(1.7) translate(0 1)" /> : (
        <G>
          {[[-5, -5], [5, -5], [-5, 5], [5, 5]].map(([x, y]) => <Circle key={`${x}${y}`} cx={x} cy={y} r={2.8} fill="#1A0A08" fillOpacity={0.55} />)}
          <Path d="M-5 -5L5 5M5 -5L-5 5" stroke="#FFF6E6" strokeWidth={2.6} strokeLinecap="round" />
        </G>
      )}
    </Svg>
  );
});
const Striker = memo(function Striker({ size, color }: { size: number; color: string }) {
  return (
    <Svg width={size} height={size} viewBox="-34 -34 68 68">
      <Circle cx={1.8} cy={3.4} r={32} fill="#1A0A08" fillOpacity={0.3} />
      <Circle r={32} fill="#FFFBF2" />
      <Circle r={31} stroke="#C9B08E" strokeWidth={2} fill="none" />
      <Circle r={23} stroke={color} strokeWidth={4} strokeDasharray="7 4.4" strokeLinecap="round" fill="none" />
      <Path d={HEART} fill={color} transform="scale(1.7) translate(0 1)" />
      <Path d="M-20 -17C-14 -24 -5 -28 4 -27" stroke="#FFFFFF" strokeWidth={4} strokeLinecap="round" fill="none" />
    </Svg>
  );
});

/* ---------------------------------------------------------- what moves */

/** Room for the shadow round each of them, in radii. */
const ROOM = 1.18;
interface Aim {
  x: number;
  y: number;
  /** How far it is drawn back, 0 to 1. */
  p: number;
}
/**
 * All men and the striker in one drawing. As twenty views of their own the emulator showed 37 pictures a
 * second, like this it is 55 to 60. They are painted once, and then only copied.
 */
const Rolling = memo(function Rolling({ inner, k, flip, side, colours, pos, here, lie, slide, aim, theirs, out, free, rolling }: {
  inner: number; k: number; flip: boolean; side: 0 | 1;
  /** Whoever began, the other one, and whoever has the striker. */
  colours: [string, string, string];
  pos: SharedValue<number[]>;
  /** 1 lies on the wood, 0 has gone through the hole. */
  here: SharedValue<number[]>;
  lie: SharedValue<Lie>; slide: SharedValue<number>; aim: SharedValue<Aim>; out: SharedValue<number>;
  /** Where the other one has laid the striker, on their own line. */
  theirs: SharedValue<number>;
  /** The striker lies on my line, and I may move it. */
  free: boolean;
  /** It is where it rolls, or on the line of whoever is on turn. Said together with the colour, or for a moment theirs would lie on my line. */
  rolling: boolean;
}) {
  const [a, b, c0] = colours;
  const [m, s0] = [Math.ceil(MAN * k * ROOM * 2 * SHARP), Math.ceil(STRIKER * k * ROOM * 2 * SHARP)];
  const size = useMemo(() => ({ width: m * 3 + s0, height: Math.max(m, s0) }), [m, s0]);
  const sheet = useMemo(() => createPicture((c) => {
    paintMan(c, m * 0.5, m / 2, m / 2 / ROOM, a);
    paintMan(c, m * 1.5, m / 2, m / 2 / ROOM, b);
    paintMan(c, m * 2.5, m / 2, m / 2 / ROOM, GOLD, true);
    paintStriker(c, m * 3 + s0 / 2, s0 / 2, s0 / 2 / ROOM, c0);
  }), [a, b, c0, m, s0]);
  const texture = useTexture(sheet, size) as SharedValue<SkImage | null>;
  const from = useMemo(() => [0, 1, 2, 3].map((i) => Skia.XYWHRect(i * m, 0, i === 3 ? s0 : m, i === 3 ? s0 : m)), [m, s0]);
  const [LINE, ROUND, SOFT, NONE] = [PaintStyle.Stroke, StrokeCap.Round, FilterMode.Linear, MipmapMode.None];
  const picture = useDerivedValue(() => {
    const p = pos.get();
    const h = here.get();
    const image = texture.get();
    const pull = aim.get();
    const u = slide.get();
    const o = out.get();
    const laid = theirs.get();
    const men = lie.get();
    return createPicture((c) => {
      const paint = Skia.Paint();
      const sx = flip ? WOOD - p[MEN * 2] : p[MEN * 2];
      const sy = flip ? WOOD - p[MEN * 2 + 1] : p[MEN * 2 + 1];
      const mx = FROM + (TO - FROM) * u;
      const my = WOOD - BASE;
      if (free && pull.p >= 0.07 && pull.y <= -0.06) {
        // Where it would go: stitches to the first thing in the way, and which way that would jump off.
        const seen = sight(men, side, flip ? WOOD - mx : mx, flip ? -pull.x : pull.x, flip ? -pull.y : pull.y);
        const ex = (flip ? WOOD - seen.x : seen.x) * k;
        const ey = (flip ? WOOD - seen.y : seen.y) * k;
        const line = Skia.Paint();
        line.setAntiAlias(true);
        line.setStyle(LINE);
        line.setStrokeCap(ROUND);
        line.setColor(Skia.Color('#5B4338'));
        line.setAlphaf(0.62);
        line.setStrokeWidth(5 * k);
        line.setPathEffect(Skia.PathEffect.MakeDash([4 * k, 15 * k], 0));
        c.drawLine((mx + pull.x * STRIKER) * k, (my + pull.y * STRIKER) * k, ex, ey, line);
        line.setPathEffect(Skia.PathEffect.MakeDash([13 * k, 9 * k], 0));
        line.setColor(Skia.Color(seen.hit === -2 ? '#B0223C' : '#5B4338'));
        line.setAlphaf(0.75);
        c.drawCircle(ex, ey, STRIKER * k, line);
        line.setColor(Skia.Color('#B0223C'));
        if (seen.hit >= 0) {
          const ox = flip ? -seen.ox : seen.ox;
          const oy = flip ? -seen.oy : seen.oy;
          const near = (STRIKER + MAN * 2) * k;
          const far = near + (60 + 90 * pull.p) * k;
          line.setStrokeWidth(6 * k);
          line.setPathEffect(Skia.PathEffect.MakeDash([16 * k, 10 * k], 0));
          c.drawLine(ex + ox * near, ey + oy * near, ex + ox * far, ey + oy * far, line);
        }
        // The rubber band, thicker the harder it is pulled.
        line.setPathEffect(null);
        line.setAlphaf(0.78);
        line.setStrokeWidth((9 + 15 * pull.p) * k);
        const back = 40 + pull.p * 190;
        c.drawLine((mx - pull.x * STRIKER) * k, (my - pull.y * STRIKER) * k, (mx - pull.x * back) * k, (my - pull.y * back) * k, line);
      }
      if (!image) return;
      for (let i = 0; i <= MEN; i++) {
        const last = i === MEN;
        let x = flip ? WOOD - p[i * 2] : p[i * 2];
        let y = flip ? WOOD - p[i * 2 + 1] : p[i * 2 + 1];
        let there = h[i];
        if (last && !rolling) {
          // On my line where I have put it, on theirs where they have.
          x = free ? mx : flip ? WOOD - laid : laid;
          y = free ? my : BASE;
          there = o;
          if (free && !roomAt(men, side, flip ? WOOD - x : x)) there *= 0.45;
        } else if (last) {
          x = sx;
          y = sy;
        }
        if (there <= 0.02) continue;
        const grow = last && !rolling ? 0.85 + 0.15 * o : 0.55 + 0.45 * there;
        const r = (last ? STRIKER : MAN) * k * ROOM * grow;
        paint.setAlphaf(Math.min(1, there * (last && !rolling ? 1 : 1.7)));
        const which = last ? 3 : i === QUEEN ? 2 : i <= 9 ? 0 : 1;
        c.drawImageRectOptions(image, from[which], Skia.XYWHRect(x * k - r, y * k - r, r * 2, r * 2), SOFT, NONE, paint);
      }
    });
  });
  return (
    <Drawn width={inner} height={inner}>
      <Picture picture={picture} />
    </Drawn>
  );
});

/* -------------------------------------------------------------- the wood */

/** Everything that is embroidered on it. Drawn once. */
const Wood = memo(function Wood({ size, night }: { size: number; night: boolean }) {
  const [red, dark] = night ? ['#A5303F', '#4C3A33'] : ['#B0223C', '#5B4338'];
  const ends = [FROM - 8, TO + 8];
  /** The two lines one strikes from, with a red dot at each end. */
  const base = (
    <G>
      {[-MAN, MAN].map((d) => <Path key={d} d={`M${ends[0]} ${WOOD - BASE + d}H${ends[1]}`} stroke={dark} strokeWidth={5} strokeDasharray="17 9" strokeLinecap="round" />)}
      {ends.map((x) => (
        <G key={x}>
          <Circle cx={x} cy={WOOD - BASE} r={MAN} fill={red} />
          <Circle cx={x} cy={WOOD - BASE} r={MAN - 7} stroke="#FFF1DA" strokeOpacity={0.75} strokeWidth={3} strokeDasharray="8 6" fill="none" />
        </G>
      ))}
    </G>
  );
  const corner = (
    <G>
      <Path d="M150 150L372 372" stroke={dark} strokeWidth={4.5} strokeDasharray="15 9" strokeLinecap="round" />
      <Path d="M352 306C382 312 402 340 396 372C390 398 362 406 344 390C330 376 334 354 350 348" stroke={red} strokeWidth={5} strokeDasharray="13 8" strokeLinecap="round" fill="none" />
      <Path d="M132 170L128 128L170 132" stroke={red} strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </G>
  );
  return (
    <Svg width={size} height={size} viewBox={`0 0 ${WOOD} ${WOOD}`}>
      {/* The grain runs across. */}
      <Path d="M0 90C240 70 420 118 1000 84M0 236C300 262 560 214 1000 246M0 402C260 380 640 430 1000 396M0 588C330 612 610 566 1000 596M0 760C280 742 700 786 1000 752M0 918C360 936 600 896 1000 922" stroke="#8A5A36" strokeOpacity={0.13} strokeWidth={7} fill="none" />
      {[0, 90, 180, 270].map((a) => <G key={a} transform={`rotate(${a} 500 500)`}>{corner}{base}</G>)}
      <Circle cx={500} cy={500} r={136} stroke={dark} strokeWidth={5} strokeDasharray="17 9" strokeLinecap="round" fill="none" />
      <Circle cx={500} cy={500} r={122} stroke={red} strokeWidth={4} strokeDasharray="4 10" strokeLinecap="round" fill="none" />
      {Array.from({ length: 8 }, (_, i) => <Path key={i} d={HEART} fill={i % 2 ? dark : red} fillOpacity={0.85} transform={`translate(500 500) rotate(${i * 45}) translate(0 -72) scale(4.4)`} />)}
      <Circle cx={500} cy={500} r={MAN + 3} fill={red} />
      {[CORNER, WOOD - CORNER].flatMap((x) => [CORNER, WOOD - CORNER].map((y) => (
        <G key={`${x}${y}`}>
          <Circle cx={x} cy={y} r={HOLE + 7} fill="#7A5033" />
          <Circle cx={x} cy={y} r={HOLE} fill="#1F1110" />
          <Path d={`M${x - 30} ${y - 30}L${x + 30} ${y + 30}M${x + 30} ${y - 30}L${x - 30} ${y + 30}M${x - 43} ${y}H${x + 43}M${x} ${y - 43}V${y + 43}`} stroke="#C99F6C" strokeOpacity={0.28} strokeWidth={3} />
          <Circle cx={x} cy={y} r={24} stroke="#C99F6C" strokeOpacity={0.28} strokeWidth={3} fill="none" />
          <Circle cx={x} cy={y} r={HOLE + 3} stroke="#F0D2A4" strokeWidth={4} strokeDasharray="11 8" strokeLinecap="round" fill="none" />
        </G>
      )))}
    </Svg>
  );
});

/** What has been put away, in two rows of nine little buttonholes, and whose the queen is. */
function Put({ c, uid, colours, width }: { c: Carrom; uid: string; colours: Record<string, string>; width: number }) {
  const t = usePaper();
  const size = Math.min(15, (width - 60) / 20);
  const row = (u: string, back: boolean) => (
    <View style={[s.put, back && s.turned]} accessible accessibilityLabel={`${u === uid ? 'You have' : 'They have'} put away ${c.count(u)} of nine${c.queen === u ? ', and the queen' : ''}`}>
      {Array.from({ length: 9 }, (_, i) => (i < c.count(u) ? <Animated.View key={i} entering={FadeIn.duration(200)}><Man size={size} color={colours[u]} id={`put${back ? 'b' : 'a'}${i}`} /></Animated.View> : <View key={i} style={{ width: size, height: size, borderRadius: size, borderWidth: 1.2, borderColor: t.line }} />))}
      {c.queen === u ? <Man size={size + 3} color={GOLD} queen id={`put${back ? 'b' : 'a'}q`} /> : null}
    </View>
  );
  return (
    <View style={[s.away, { width }]}>
      {row(uid, false)}
      {row(c.who[0] === uid ? c.who[1] : c.who[0], true)}
    </View>
  );
}

const start = (lie: Lie) => lie.map((v) => (v < 0 ? CORNER : v));
const hereIn = (lie: Lie) => [...Array.from({ length: MEN }, (_, i) => (lie[i * 2] < 0 ? 0 : 1)), 1];

export const CarromBoard = memo(function CarromBoard({ c, uid, name, width, colours, mine, over, onPlay, onBusy, onRest }: { c: Carrom; uid: string; /** Of the other one. */ name: string; width: number; colours: Record<string, string>; mine: boolean; over: boolean; onPlay: (m: Strike) => void; /** My own strike is rolling. It becomes a move when it lies still. */ onBusy: (busy: boolean) => void; /** The last move lies as it should: now the next one may come. */ onRest: () => void }) {
  const t = usePaper();
  const inner = width - FRAME * 2;
  const k = inner / WOOD;
  const side = c.side(uid);
  const flip = side === 1;
  /** Whose strike is still rolling. */
  const [rolling, setRolling] = useState<'me' | 'them' | false>(false);

  /** Where everything is drawn: x, y, x, y, and the striker at the end. */
  const pos = useSharedValue<number[]>([...start(c.lie), WOOD / 2, WOOD - BASE]);
  const lie = useSharedValue<Lie>(c.lie);
  const here = useSharedValue<number[]>(hereIn(c.lie));
  const world = useSharedValue<World | undefined>(undefined);
  const owed = useSharedValue(0);
  const heard = useSharedValue(0);
  /** The striker on my line, from my left to my right. */
  const slide = useSharedValue(0.5);
  const aim = useSharedValue<Aim>({ x: 0, y: 0, p: 0 });
  const theirs = useSharedValue(WOOD / 2);
  /** The table as it lies there now. What still rolls does not count yet. */
  const [lies, setLies] = useState(c);
  /** They are laying the striker down, or it is rolling already. True from the first picture on. */
  const waits = c.strikes !== lies.strikes && c.last?.by !== uid;
  /** What to do when everything lies still. */
  const then = useRef<(end: Lie, got: number[]) => void>(undefined);
  const shown = useRef(c.lie);

  const knock = useCallback((loud: number) => {
    sound('tock', Math.min(0.75, 0.1 + loud / 2600));
    if (loud > 500) buzz(loud > 1500 ? 'medium' : 'light');
    else buzz('tick');
  }, []);
  const fell = useCallback((list: number[]) => {
    sound('drop', 0.6);
    if (list.includes(MEN)) buzz('warning');
    else buzz('success');
  }, []);
  const done = useCallback((end: Lie, got: number[]) => then.current?.(end, got), []);
  const nope = useCallback(() => feel.oops(), []);
  const active = useRef<(on: boolean) => void>(undefined);
  const rests = useCallback(() => active.current?.(false), []);

  const frame = useFrameCallback((f) => {
    'worklet';
    const ms = Math.min(50, f.timeSincePreviousFrame ?? 16);
    const w = world.get();
    if (w) {
      let n = owed.get() + (ms / 1000) * RATE;
      const before = w.got.length;
      let loud = 0;
      for (; n >= 1; n--) {
        if (still(w)) break;
        const l = step(w);
        if (l > loud) loud = l;
      }
      owed.set(n % 1);
      const p: number[] = [];
      for (let i = 0; i <= MEN; i++) p.push(w.x[i], w.y[i]);
      pos.set(p);
      if (loud > 70 && f.timestamp - heard.get() > 42) {
        heard.set(f.timestamp);
        scheduleOnRN(knock, loud);
      }
      if (w.got.length > before) scheduleOnRN(fell, w.got.slice(before));
      // Down into the net.
      const h = here.get();
      let falls = false;
      for (let i = 0; i <= MEN; i++) if (!w.on[i] && h[i] > 0) falls = true;
      if (falls) here.set(h.map((v, i) => (w.on[i] ? v : Math.max(0, v - ms / 190))));
      if (!falls && still(w)) {
        world.set(undefined);
        scheduleOnRN(done, lieOf(w), w.got);
      }
      return;
    }
    // What was put back comes from above.
    const h = here.get();
    const men = lie.get();
    let lands = false;
    for (let i = 0; i < MEN; i++) if (men[i * 2] >= 0 && h[i] < 1) lands = true;
    if (lands) here.set(h.map((v, i) => (i < MEN && men[i * 2] >= 0 ? Math.min(1, v + ms / 260) : v)));
    else scheduleOnRN(rests);
  }, false);
  const { setActive } = frame;
  useEffect(() => {
    active.current = setActive;
  }, [setActive]);

  const go = useCallback((m: Pick<Strike, 'x' | 'v'>, of: 0 | 1, who: 'me' | 'them', after: NonNullable<typeof then.current>) => {
    then.current = after;
    const w = struck(shown.current, of, m.x, m.v);
    owed.set(0);
    const was = pos.get();
    pos.set(w.x.flatMap((x, i) => [w.on[i] ? x : was[i * 2], w.on[i] ? w.y[i] : was[i * 2 + 1]]));
    here.set([...hereIn(shown.current)]);
    world.set(w);
    setRolling(who);
    active.current?.(true);
    if (who === 'me') onBusy(true);
    buzz('medium');
    sound('tock', 0.4);
  }, [here, onBusy, owed, pos, world]);

  /** Everything where the table says it lies. What had to come back is put into the middle. */
  const settle = useCallback((x: Carrom) => {
    shown.current = x.lie;
    setLies(x);
    lie.set(x.lie);
    const was = pos.get();
    pos.set([...x.lie.map((v, i) => (v < 0 ? was[i] : v)), was[MEN * 2], was[MEN * 2 + 1]]);
    // Those that were put back are not there yet: they come down now.
    here.set(here.get().map((v, i) => (i === MEN ? 1 : x.lie[i * 2] < 0 ? 0 : v)));
    theirs.set(WOOD / 2);
    setRolling(false);
    active.current?.(true);
    onRest();
  }, [here, lie, onRest, pos, theirs]);

  // A new picture on the table. If it was my own strike I have just seen it, if it was theirs it runs now.
  const seen = useRef(c.strikes);
  const own = useRef(-1);
  const laying = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => {
    if (c.strikes === seen.current) return;
    seen.current = c.strikes;
    if (own.current === c.strikes || !c.last) return settle(c);
    const { by, strike: m } = c.last;
    // First one sees them slide it into place.
    theirs.set(withTiming(m.x, { duration: 330 }));
    // Not taken back when the next strike has come in the meantime: this one still has to be seen.
    laying.current = setTimeout(() => {
      go(m, c.side(by), 'them', () => settle(c));
    }, 480);
  }, [c, go, settle, theirs]);
  useEffect(() => () => clearTimeout(laying.current), []);

  const strike = useCallback((x: number, dx: number, dy: number, p: number) => {
    const hard = HARDEST * (0.1 + 0.9 * p ** 1.3);
    const m = { x: Math.round(x * 10) / 10, v: [Math.round(dx * hard * 10) / 10, Math.round(dy * hard * 10) / 10] as [number, number] };
    go(m, side, 'me', (end, got) => {
      own.current = seen.current + 1;
      // Quiet again, as far as the table is concerned: it can take this strike and lay out the new picture.
      onBusy(false);
      onPlay({ ...m, got, end });
    });
  }, [go, onBusy, onPlay, side]);

  /* -------------------------------------------------------------- aiming */
  const can = mine && !rolling && !waits;
  const strikes = rolling === 'me' ? uid : rolling || waits ? c.who[side ? 0 : 1] : c.turn;
  const paints = useMemo((): [string, string, string] => [colours[c.who[0]], colours[c.who[1]], colours[strikes]], [c.who, colours, strikes]);
  // My striker lies on my line whenever it is my turn, theirs on theirs. While something rolls it is where it rolls.
  const turn = c.side(c.turn);
  const out = useSharedValue(1);
  useEffect(() => {
    if (rolling) return;
    out.set(0);
    if (!over) out.set(withSpring(1, SPRING.bouncy));
  }, [out, over, rolling, turn]);
  const from = useSharedValue({ x: 0, y: 0, slide: 0.5, way: 0, step: 0 });
  const board = usePanGesture({
    minDistance: 0,
    maxPointers: 1,
    enabled: can,
    onBegin: (e) => {
      'worklet';
      // Close to the striker one may also push it along its line.
      const near = Math.abs(e.y - (WOOD - BASE) * k) < 30 && Math.abs(e.x - (FROM + (TO - FROM) * slide.get()) * k) < 34;
      from.set({ x: e.x, y: e.y, slide: slide.get(), way: near ? 0 : 2, step: 0 });
      scheduleOnRN(buzz, 'tick');
    },
    onUpdate: (e) => {
      'worklet';
      const f = from.get();
      const [dx, dy] = [e.x - f.x, e.y - f.y];
      let { way } = f;
      if (!way) {
        if (Math.abs(dx) < 7 && Math.abs(dy) < 7) return;
        way = Math.abs(dx) > Math.abs(dy) * 1.4 ? 1 : 2;
        from.set({ ...f, way });
      }
      if (way === 1) return slide.set(Math.max(0, Math.min(1, f.slide + dx / ((TO - FROM) * k))));
      const long = Math.sqrt(dx * dx + dy * dy);
      const p = Math.min(1, long / (inner * 0.46));
      // Drawn back means struck forwards.
      aim.set(long < 1 ? { x: 0, y: 0, p: 0 } : { x: -dx / long, y: -dy / long, p });
      const now = Math.floor(p * 9);
      if (now !== f.step) {
        from.set({ ...f, way, step: now });
        scheduleOnRN(buzz, 'tick');
      }
    },
    onFinalize: () => {
      'worklet';
      const a = aim.get();
      aim.set({ x: 0, y: 0, p: 0 });
      if (from.get().way !== 2 || a.p < 0.07 || a.y > -0.06) return;
      const x = FROM + (TO - FROM) * slide.get();
      const wx = flip ? WOOD - x : x;
      if (!roomAt(lie.get(), side, wx)) return scheduleOnRN(nope);
      scheduleOnRN(strike, wx, flip ? -a.x : a.x, flip ? -a.y : a.y, a.p);
    },
  });
  const rail = usePanGesture({
    minDistance: 0,
    enabled: can,
    onBegin: (e) => {
      'worklet';
      slide.set(withTiming(Math.max(0, Math.min(1, (e.x - KNOB / 2) / (inner * 0.7 - KNOB))), { duration: 90 }));
      scheduleOnRN(buzz, 'tick');
    },
    onUpdate: (e) => {
      'worklet';
      slide.set(Math.max(0, Math.min(1, (e.x - KNOB / 2) / (inner * 0.7 - KNOB))));
    },
  });

  const knob = useAnimatedStyle(() => ({ transform: [{ translateX: slide.get() * (inner * 0.7 - KNOB) }] }));

  /* ------------------------------------------------------- what was said */
  const l = c.last;
  const who = l?.by === uid;
  const says = rolling || waits || !l ? undefined : {
    foul: who ? (l.back.length ? 'Your striker fell in. One of yours comes back.' : 'Your striker fell in.') : `${name}’s striker fell in.`,
    queen: who ? 'The queen! Now one of yours has to follow.' : `The queen! Now ${name} has to cover her.`,
    covered: who ? 'She is yours.' : `The queen is ${name}’s.`,
    uncovered: who ? 'Not covered. The queen goes back.' : `${name} has not covered her. She goes back.`,
    early: who ? 'Not before the queen has fallen.' : `${name} needs the queen first.`,
    own: undefined, theirs: who ? `That one was ${name}’s.` : 'That one was yours.', none: undefined,
  }[l.said];
  const hint = says ?? (can && !c.count(uid) ? 'pull back, and let go' : undefined);

  return (
    <View style={s.all}>
      <View style={[s.frame, { width, height: width, backgroundColor: t.night ? '#6B452D' : '#94643F' }, rest(t, 2)]}>
        <View style={s.under}>
          <Fibre card strength={1} />
        </View>
        <Svg width={width} height={width} style={s.none as never}>
          <Rect x={5} y={5} width={width - 10} height={width - 10} rx={7} stroke="#F0D2A4" strokeOpacity={0.5} strokeWidth={1.6} strokeDasharray="8 5" strokeLinecap="round" fill="none" />
        </Svg>
        <View style={[s.wood, { left: FRAME, top: FRAME, width: inner, height: inner, backgroundColor: t.night ? '#D9BE92' : '#F1DFBC' }]}>
          <View style={s.under}>
            <Fibre card strength={0.8} />
          </View>
          <Wood size={inner} night={t.night} />
          <GestureDetector gesture={board}>
            <View style={StyleSheet.absoluteFill} collapsable={false} accessible accessibilityLabel={`The carrom board. You have put away ${lies.count(uid)} of nine`} accessibilityHint="Pull back and let go to strike">
              <Rolling inner={inner} k={k} flip={flip} side={side} colours={paints} pos={pos} here={here} lie={lie} slide={slide} aim={aim} out={out} theirs={theirs} free={turn === side && !waits} rolling={!!rolling} />
            </View>
          </GestureDetector>
        </View>
      </View>
      <Put c={lies} uid={uid} colours={colours} width={width} />
      <GestureDetector gesture={rail}>
        <View style={[s.rail, { width: inner * 0.7, opacity: can ? 1 : 0.35 }]} accessible accessibilityRole="adjustable" accessibilityLabel="Where the striker lies on your line">
          <Svg width={inner * 0.7} height={10} style={s.thread as never}>
            <Path d={`M${KNOB / 2} 5H${inner * 0.7 - KNOB / 2}`} stroke={t.thread} strokeWidth={3} strokeDasharray="9 6" strokeLinecap="round" />
          </Svg>
          <Animated.View style={[s.knob, knob]}>
            <Striker size={KNOB} color={colours[uid]} />
          </Animated.View>
        </View>
      </GestureDetector>
      <View style={s.says}>
        {hint ? (
          <Animated.View key={hint} entering={FadeIn.duration(180)} exiting={FadeOut.duration(140)}>
            <Ink kind="small" center soft={!!says} faint={!says}>
              {hint}
            </Ink>
          </Animated.View>
        ) : null}
      </View>
    </View>
  );
});
const KNOB = 34;

const s = StyleSheet.create({
  all: { alignItems: 'center', gap: 10 },
  frame: { borderRadius: 10 },
  under: { ...StyleSheet.absoluteFill, overflow: 'hidden', borderRadius: 8, pointerEvents: 'none' },
  none: { position: 'absolute', left: 0, top: 0, pointerEvents: 'none' },
  wood: { position: 'absolute', borderRadius: 3, overflow: 'hidden', boxShadow: 'inset 0px 3px 7px rgba(50,24,14,0.45)' },
  away: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 6 },
  put: { flexDirection: 'row', alignItems: 'center', gap: 2.5, height: 20 },
  turned: { flexDirection: 'row-reverse' },
  rail: { height: 40, justifyContent: 'center' },
  thread: { position: 'absolute', left: 0 },
  knob: { position: 'absolute', left: 0 },
  // As high with words as without, so nothing jumps.
  says: { height: 22, justifyContent: 'center' },
});
