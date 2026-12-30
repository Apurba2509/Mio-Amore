/** Drawings in wool: seen on paper, drawn again stroke by stroke, and the pad they are made on. */
import { memo, type ReactNode, type RefObject, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, { Easing, type SharedValue, useAnimatedProps, useAnimatedStyle, useDerivedValue, useSharedValue, withDelay, withSpring, withTiming } from 'react-native-reanimated';
import Svg, { G, Path } from 'react-native-svg';
import { scheduleOnRN, scheduleOnUI } from 'react-native-worklets';

import { DYE_NAMES, type Dye } from '@/data/look';
import type { Drawing } from '@/data/types';
import { buzz, feel } from '@/feel';
import { line, long, MOST, pack, unpack, weight } from '@/lib/ink';
import { Shake } from '@/paper/forms';
import { Fibre, Ink, Label, rest, Stitched, usePaper } from '@/paper/kit';
import { css, DYES, type RGB } from '@/scene/light';

const APath = Animated.createAnimatedComponent(Path);
export const wool = (c: string) => css((DYES[c as Dye] ?? DYES.cherry).main.map((v) => v ** 0.4545) as unknown as RGB);
const ply = (c: string) => css((DYES[c as Dye] ?? DYES.cherry).second.map((v) => v ** 0.4545) as unknown as RGB);

/** One thread of wool. Two plies twisted round each other are what makes it wool and not a line. */
function Thread({ d, c, b, len, from, to, at }: { d: string; c: string; b: number; len: number; from: number; to: number; at: SharedValue<number> }) {
  const base = useAnimatedProps(() => ({ strokeDashoffset: len * (1 - Math.max(0, Math.min(1, (at.get() - from) / (to - from)))) }));
  const twist = useAnimatedProps(() => ({ strokeOpacity: at.get() >= to ? 0.42 : 0 }));
  return (
    <>
      <APath d={d} stroke={wool(c)} strokeWidth={b} strokeLinecap="round" strokeLinejoin="round" fill="none" strokeDasharray={`${len} ${len + b * 2}`} animatedProps={base} />
      <APath d={d} stroke={ply(c)} strokeWidth={b * 0.34} strokeLinecap="round" fill="none" strokeDasharray={`${b * 0.5} ${b * 0.9}`} animatedProps={twist} />
    </>
  );
}

/** Tap it, and it is drawn again the way it was made. */
export const InkView = memo(function InkView({ ink, width, auto }: { ink: Drawing; width: number; /** Draws itself as soon as it is seen. */ auto?: boolean }) {
  const at = useSharedValue(auto ? 0 : 1);
  const strokes = useMemo(() => {
    const all = ink.s.map((k) => ({ ...k, pts: unpack(k.p) })).map((k) => ({ ...k, d: line(k.pts), len: long(k.pts) + 1 }));
    const total = all.reduce((n, k) => n + k.len, 0);
    let run = 0;
    return all.map((k) => {
      const from = run / total;
      run += k.len;
      return { ...k, from, to: run / total };
    });
  }, [ink]);
  const draw = useCallback(() => {
    at.set(0);
    at.set(withTiming(1, { duration: Math.min(6000, 700 + strokes.length * 260), easing: Easing.inOut(Easing.quad) }));
  }, [at, strokes.length]);
  useEffect(() => {
    if (auto) draw();
  }, [auto, draw]);
  return (
    <Pressable
      accessibilityRole="imagebutton"
      accessibilityLabel="A drawing"
      accessibilityHint="Draws it again"
      onPress={() => {
        buzz('light');
        draw();
      }}>
      <Svg width={width} height={(width * ink.h) / 1000} viewBox={`0 0 1000 ${ink.h}`}>
        {strokes.map((k, i) => <Thread key={i} d={k.d} c={k.c} b={k.b} len={k.len} from={k.from} to={k.to} at={at} />)}
      </Svg>
    </Pressable>
  );
});

/** A stroke that has just come runs over the paper, after the ones that came with it. */
function Stroke({ d, c, b, len, fresh, busy }: { d: string; c: string; b: number; len: number; fresh: boolean; /** Until when the hand is busy with the strokes before this one. */ busy: RefObject<number> }) {
  const at = useSharedValue(fresh ? 0 : 1);
  useEffect(() => {
    if (!fresh) return;
    const takes = Math.max(160, Math.min(900, len * 0.7));
    const wait = Math.max(0, busy.current - Date.now());
    busy.current = Date.now() + wait + takes;
    at.set(withDelay(wait, withTiming(1, { duration: takes, easing: Easing.inOut(Easing.quad) })));
  }, [at, busy, fresh, len]);
  return <Thread d={d} c={c} b={b} len={len} from={0} to={1} at={at} />;
}

/** A drawing somebody is still working on. What was there when I came is there, and what comes is drawn before my eyes. */
export const InkLive = memo(function InkLive({ ink, width }: { ink: Drawing; width: number }) {
  const [before] = useState(ink.s.length);
  const busy = useRef(0);
  const strokes = useMemo(() => ink.s.map((k) => {
    const pts = unpack(k.p);
    return { c: k.c, b: k.b, d: line(pts), len: long(pts) + 1 };
  }), [ink]);
  return (
    <Svg width={width} height={(width * ink.h) / 1000} viewBox={`0 0 1000 ${ink.h}`} accessibilityLabel="A drawing that is still being made">
      {strokes.map((k, i) => <Stroke key={`${i}:${k.d.slice(0, 24)}`} {...k} fresh={i >= before} busy={busy} />)}
    </Svg>
  );
});

const THICK = [12, 24, 44];
const TALL = 1060;

/** A strip that has been folded: what shows of the part above it, and where one may draw over the edge. */
export interface Strip {
  /** How high the sheet is, if it is 1000 wide. */
  tall: number;
  /** So much of the part above can be seen at the top, and so much of this one will be seen by whoever draws the next. */
  peek: number;
  above?: Drawing;
  /** There comes something below it. */
  on: boolean;
  /** As much as fits on it. */
  most: number;
}
export function DoodlePad({ onDone, onChange, start, to, middle, plain, strip, hint = 'with a finger, in wool', button = 'Send it' }: { onDone: (d: Drawing) => void; /** After every stroke. */ onChange?: (d: Drawing) => void; /** To go on where I stopped. */ start?: Drawing; to: string; /** Instead of the button, if there is nothing to send. */ middle?: ReactNode; /** Something else says already what it is for. */ plain?: boolean; strip?: Strip; /** What stands on it as long as it is empty. */ hint?: string; button?: string }) {
  const t = usePaper();
  const win = useWindowDimensions();
  const tall = strip?.tall ?? TALL;
  const w = Math.min(win.width - 44, 516, (win.height * (plain ? 0.46 : 0.5) * 1000) / tall);
  const above = useMemo(() => strip?.above?.s.map((q) => ({ c: q.c, b: q.b, d: line(unpack(q.p)) })), [strip?.above]);
  const [strokes, setStrokes] = useState<(Drawing['s'][number] & { d: string })[]>(() => start?.s.map((k) => ({ ...k, d: line(unpack(k.p)) })) ?? []);
  const [c, setC] = useState<Dye>('cherry');
  const [b, setB] = useState(1);
  const [no, setNo] = useState(0);
  const k = 1000 / w;
  const pts = useSharedValue<number[]>([]);
  /** Which stroke is under the finger. */
  const nth = useSharedValue(0);
  const kept = useRef(0);
  // The line under the finger is drawn on the thread that hears the finger.
  const live = useDerivedValue(() => {
    const p = pts.get();
    if (!p.length) return 'M-99 -99';
    if (p.length < 4) return `M${p[0]} ${p[1]}l0.1 0`;
    let d = `M${p[0]} ${p[1]}`;
    for (let i = 2; i < p.length; i += 2) d += `L${p[i]} ${p[i + 1]}`;
    return d;
  });
  const now = useAnimatedProps(() => ({ d: live.get() }));
  const said = useRef(strokes);
  useEffect(() => {
    if (said.current === strokes) return;
    said.current = strokes;
    onChange?.({ h: tall, s: strokes.map(({ c: col, b: thick, p }) => ({ c: col, b: thick, p })) });
  }, [onChange, strokes, tall]);
  const full = strokes.reduce((n, s) => n + s.p.length, 0) > (strip?.most ?? MOST);
  const keep = (p: number[], n: number) => {
    if (p.length < 2) return;
    const packed = pack(p);
    kept.current = n;
    setStrokes((all) => [...all, { c, b: THICK[b], p: packed, d: line(unpack(packed)) }]);
  };
  // The line under the finger only goes when the finished one lies there, or it would blink. Unless a new one has begun.
  useEffect(() => {
    const n = kept.current;
    const f = requestAnimationFrame(() => scheduleOnUI(() => {
      'worklet';
      if (nth.get() === n) pts.set([]);
    }));
    return () => cancelAnimationFrame(f);
  }, [nth, pts, strokes]);
  const pan = usePanGesture({
    minDistance: 0,
    maxPointers: 1,
    enabled: !full,
    onBegin: (e) => {
      'worklet';
      nth.set(nth.get() + 1);
      pts.set([e.x * k, e.y * k]);
    },
    onUpdate: (e) => {
      'worklet';
      const p = pts.get();
      const [x, y] = [Math.max(0, Math.min(1000, e.x * k)), Math.max(0, Math.min(tall, e.y * k))];
      if (Math.hypot(x - p[p.length - 2], y - p[p.length - 1]) > 5) pts.set([...p, x, y]);
    },
    onFinalize: (e) => {
      'worklet';
      // A quick stroke ends where the finger left the paper, not where it was heard of last.
      const p = pts.get();
      const [x, y] = [Math.max(0, Math.min(1000, e.x * k)), Math.max(0, Math.min(tall, e.y * k))];
      if (!e.canceled && p.length > 1 && Math.hypot(x - p[p.length - 2], y - p[p.length - 1]) > 5) pts.set([...p, x, y]);
      scheduleOnRN(keep, pts.get(), nth.get());
    },
  });
  return (
    <View style={s.pad}>
      {plain ? null : <Ink kind="h2">Draw something for {to}</Ink>}
      <GestureDetector gesture={pan}>
        <View style={[s.sheet, { width: w, height: (w * tall) / 1000, backgroundColor: t.cream.bg }, rest(t, 2)]} accessible accessibilityLabel="Drawing paper">
          <View style={s.under}>
            <Fibre card strength={0.8} />
          </View>
          <Svg width={w} height={(w * tall) / 1000} viewBox={`0 0 1000 ${tall}`}>
            {/* Only the ends of what lies above the fold. */}
            {strip && above ? <G transform={`translate(0 ${strip.peek - tall})`}>{above.map((q, i) => <Path key={i} d={q.d} stroke={wool(q.c)} strokeWidth={q.b} strokeLinecap="round" strokeLinejoin="round" fill="none" />)}</G> : null}
            {strip && above ? <Path d={`M0 ${strip.peek}H1000`} stroke="#B79C8A" strokeWidth={4} strokeDasharray="18 13" strokeLinecap="round" /> : null}
            {strip?.on ? <Path d={`M0 ${tall - strip.peek}H1000`} stroke="#B79C8A" strokeWidth={4} strokeDasharray="18 13" strokeLinecap="round" /> : null}
            {strokes.map((q, i) => (
              <Path key={i} d={q.d} stroke={wool(q.c)} strokeWidth={q.b} strokeLinecap="round" strokeLinejoin="round" fill="none" />
            ))}
            {strokes.map((q, i) => (
              <Path key={`p${i}`} d={q.d} stroke={ply(q.c)} strokeOpacity={0.42} strokeWidth={q.b * 0.34} strokeLinecap="round" strokeDasharray={`${q.b * 0.5} ${q.b * 0.9}`} fill="none" />
            ))}
            <APath animatedProps={now} stroke={wool(c)} strokeWidth={THICK[b]} strokeLinecap="round" strokeLinejoin="round" fill="none" />
          </Svg>
          {strokes.length ? null : (
            <View style={s.empty}>
              <Shake n={no}>
                <Ink kind="hand" color="#B79C8A">
                  {hint}
                </Ink>
              </Shake>
            </View>
          )}
        </View>
      </GestureDetector>
      <View style={s.row} accessibilityRole="radiogroup">
        {DYE_NAMES.map((n) => <Spool key={n} colour={wool(n)} on={c === n} label={DYES[n].name} onPress={() => setC(n)} />)}
        <View style={s.gap} />
        {THICK.map((v, i) => (
          <Pressable key={v} accessibilityRole="radio" accessibilityLabel={['Thin', 'Medium', 'Thick'][i]} accessibilityState={{ checked: b === i }} hitSlop={6} onPress={() => { buzz('tick'); setB(i); }} style={s.thick}>
            <View style={{ width: 7 + i * 7, height: 7 + i * 7, borderRadius: 12, backgroundColor: b === i ? wool(c) : t.line }} />
          </Pressable>
        ))}
      </View>
      <View style={s.end}>
        <Stitched title="Undo" color={strokes.length ? t.soft : t.line} onPress={() => { feel.tap(); setStrokes((a) => a.slice(0, -1)); }} />
        {middle ?? <Label title={button} onPress={() => (strokes.length ? onDone({ h: tall, s: strokes.map(({ c: col, b: thick, p }) => ({ c: col, b: thick, p })) }) : (feel.oops(), setNo(no + 1)))} />}
        <Stitched title="Clear" color={strokes.length ? t.soft : t.line} onPress={() => { feel.tap(); setStrokes([]); }} />
      </View>
      {full ? <Ink soft center>The sheet is full. It is lovely like this.</Ink> : null}
    </View>
  );
}

function Spool({ colour, on, label, onPress }: { colour: string; on: boolean; label: string; onPress: () => void }) {
  const p = useDerivedValue(() => withSpring(on ? 1 : 0, { mass: 0.6, damping: 11, stiffness: 240 }));
  const a = useAnimatedStyle(() => ({ transform: [{ translateY: -5 * p.get() }, { scale: 1 + 0.18 * p.get() }] }));
  return (
    <Pressable accessibilityRole="radio" accessibilityLabel={label} accessibilityState={{ checked: on }} hitSlop={5} onPress={() => { buzz('light'); onPress(); }}>
      <Animated.View style={a}>
        <Svg width={27} height={32} viewBox="0 0 27 32">
          <Path d="M4 2H23Q25 2 25 4.5T23 7H4Q2 7 2 4.5T4 2ZM4 25H23Q25 25 25 27.5T23 30H4Q2 30 2 27.5T4 25Z" fill="#C99F6C" />
          <Path d="M5 7H22V25H5Z" fill={colour} stroke="#FFF1DA" strokeOpacity={0.22} strokeWidth={1} />
          <Path d="M5 10L22 8M5 14L22 12M5 18L22 16M5 22L22 20M7 25L22 24" stroke="#1A0A08" strokeOpacity={0.25} strokeWidth={1.2} />
        </Svg>
      </Animated.View>
    </Pressable>
  );
}

export { weight };

const s = StyleSheet.create({
  pad: { gap: 14, paddingBottom: 12 },
  sheet: { alignSelf: 'center', borderRadius: 2, overflow: 'hidden' },
  under: { ...StyleSheet.absoluteFill, overflow: 'hidden', pointerEvents: 'none' },
  empty: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center', pointerEvents: 'none' },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 11, minHeight: 44 },
  gap: { width: 4 },
  thick: { width: 26, height: 30, alignItems: 'center', justifyContent: 'center' },
  end: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
});
