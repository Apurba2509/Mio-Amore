/** The cover, the days, the first words, the messages. */
import { createPicture, Group, Image as SkImageView, Path as SkPathView, Picture, RadialGradient, Rect as SkRectView, type SkCanvas, Skia, type SkPath, type SkPicture, vec } from '@shopify/react-native-skia';
import { type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { type LayoutChangeEvent, Pressable, StyleSheet, View } from 'react-native';
import Animated, { Easing, type SharedValue, useAnimatedStyle, useDerivedValue, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { scheduleOnRN } from 'react-native-worklets';

import type { Someone } from '@/data';
import { buzz, play } from '@/feel';
import { longDate, monthName, weeksOf } from '@/lib/dates';
import type { Said, Year } from '@/lib/year';
import { Fibre, Ink, Tape } from '@/paper/kit';
import { Portrait, usePortrait } from '@/paper/portrait';
import { Drawn } from '@/scene/Drawn';
import type { Cast } from '@/scene/FeltOtter';
import { useSkImage } from '@/scene/images';

import type { SceneProps } from './Show';
import { cutWords, Felt, routeOf, Running, useOutline } from './thread';
import { chance, type Clock, inOut, lands, mix, out, seg, useLands, useSeg, useWhile } from './time';
import { Rolling, Words, Written } from './type';

export const day = (d: string) => longDate(d).replace(/ \d{4}$/, '');
export const many = (n: number, one: string, more = `${one}s`) => `${n.toLocaleString('en')} ${n === 1 ? one : more}`;
/** Lies where it is put, and is moved by the clock of the page. */
export const Placed = ({ x, y, w, children, style, onLayout }: { x?: number; y: number; w?: number; children: ReactNode; style?: object; onLayout?: (e: LayoutChangeEvent) => void }) => <View onLayout={onLayout} style={[s.placed, { left: x ?? 24, right: x === undefined ? 24 : undefined, top: y, width: w }, style]}>{children}</View>;

/**
 * Where a heading ends, once it has been laid out. What stands below goes by that and not by a share of the screen:
 * phones are 640 to 1000 points high, and a line more or less is a third of the difference. A page is there one page
 * before it is seen, so nobody sees it find its place.
 */
export function useEnd(guess: number): [number, (e: LayoutChangeEvent) => void] {
  const [end, setEnd] = useState(guess);
  const measure = useCallback((e: LayoutChangeEvent) => setEnd(Math.round(e.nativeEvent.layout.y + e.nativeEvent.layout.height)), []);
  return [end, measure];
}

/** A canvas that is only as high as what is drawn on it. Everything on it is still told where it lies on the page. */
export const Strip = ({ w, y, high, density, children }: { w: number; y: number; high: number; density?: number; children: ReactNode }) => (
  <View style={[s.placed, { left: 0, top: y, width: w, height: high }]}>
    <Drawn width={w} height={high} density={density}>
      <Group transform={[{ translateY: -y }]}>{children}</Group>
    </Drawn>
  </View>
);

/** Comes in softly, from a little below. */
export function Soft({ t, at, children, style, dy = 16 }: { t: Clock; at: number; children: ReactNode; style?: object; dy?: number }) {
  const u = useSeg(t, at, 0.55);
  const a = useAnimatedStyle(() => {
    const p = out(u.get());
    return { opacity: p, transform: [{ translateY: (1 - p) * dy }] };
  });
  return <Animated.View style={[style, a]}>{children}</Animated.View>;
}

/* ---------------------------------------------------------------- cover */

const GOLD = '#F1CE86';

/** Gold dust in a dark room. When the book opens, it all flies out of it. */
function Dust({ t, w, h, open }: { t: Clock; w: number; h: number; open: SharedValue<number> }) {
  const paint = useMemo(() => {
    const p = Skia.Paint();
    p.setAntiAlias(true);
    return p;
  }, []);
  const gold = useMemo(() => [Skia.Color('#FFE6A8'), Skia.Color('#F1CE86'), Skia.Color('#FFF6DF')], []);
  const picture = useDerivedValue(() => {
    const x = t.get();
    const o = open.get();
    return createPicture((c) => {
      for (let i = 0; i < 64; i++) {
        const [a, b] = [chance(i), chance(i + 90)];
        const up = (x * (0.018 + 0.03 * chance(i + 40)) + b) % 1;
        const blow = o * o * (0.5 + 1.4 * chance(i + 7));
        const px = w * (a + 0.03 * Math.sin(x * 0.7 + i)) + (a - 0.5) * w * 2.2 * blow;
        const py = h * (1.04 - up * 1.1) + (b - 0.45) * h * 1.6 * blow;
        paint.setColor(gold[i % 3]);
        paint.setAlphaf((0.25 + 0.6 * Math.abs(Math.sin(x * (0.6 + a) + i * 2.1))) * Math.min(1, up * 6) * (1 - o * 0.6));
        c.drawCircle(px, py, (0.8 + 2 * chance(i + 21)) * (1 + o * 1.6), paint);
      }
    });
  });
  return <Picture picture={picture} />;
}

export function Cover({ t, w, h, live, next, door, year, names, inside, ready }: SceneProps & { year: number; names: string; /** Everything behind it is counted. */ ready: boolean; /** The colour of the page one falls into. */ inside: string }) {
  const bw = Math.min(w * 0.6, 262);
  const bh = bw * 1.36;
  const open = useSharedValue(0);
  // Somebody's finger was quicker than the counting. Then it opens by itself, as soon as it can.
  const early = useRef(false);
  const [late, setLate] = useState(false);
  useEffect(() => {
    if (!live) return;
    // Also when somebody comes back to it: then it is closed again.
    open.set(0);
    if (!ready) door(() => {
      early.current = true;
      setLate(true);
      buzz('light');
    });
    else door(() => {
      play('paper', 0.7);
      buzz('medium');
      setTimeout(() => play('sparkle', 0.5), 420);
      open.set(withTiming(1, { duration: 1750, easing: Easing.linear }, (ok) => {
        'worklet';
        if (ok) scheduleOnRN(next);
      }));
    });
    if (ready && early.current) {
      early.current = false;
      next();
    }
    return () => door(undefined);
  }, [door, live, next, open, ready]);
  const zoom = Math.max(w / bw, h / bh) * 1.34;
  const book = useAnimatedStyle(() => {
    const x = t.get();
    const o = open.get();
    const fall = lands(x, 0.25, 7.5, 5);
    const quiet = 1 - out(seg(o, 0, 0.3));
    const z = inOut(seg(o, 0.42, 0.58));
    // Half a book to the side while the cover swings round, and back to the middle while one falls in.
    const side = Math.sin(Math.PI * Math.min(1, inOut(seg(o, 0, 0.5)) * 0.5 + inOut(seg(o, 0.42, 0.45)) * 0.5)) * bw * 0.42;
    return {
      opacity: Math.min(1, x * 5),
      transform: [
        { perspective: 1100 }, { translateX: side }, { translateY: (fall - 1) * h * 0.62 + Math.sin(x * 1.3) * 5 * quiet },
        { rotateX: `${Math.sin(x * 0.9) * 3 * quiet}deg` }, { rotateY: `${Math.sin(x * 0.7) * 9 * quiet}deg` }, { rotate: `${(-3 + (1 - fall) * 14) * quiet}deg` }, { scale: 1 + (zoom - 1) * z },
      ],
    };
  });
  const lid = useAnimatedStyle(() => ({ transform: [{ perspective: 1300 }, { rotateY: `${-174 * inOut(seg(open.get(), 0.02, 0.56))}deg` }] }));
  const front = useAnimatedStyle(() => ({ opacity: inOut(seg(open.get(), 0.02, 0.56)) < 0.5 ? 1 : 0 }));
  const back = useAnimatedStyle(() => ({ opacity: inOut(seg(open.get(), 0.02, 0.56)) < 0.5 ? 0 : 1 }));
  const gleam = useDerivedValue(() => Math.min(1, ((t.get() + 1.7) % 4.4) / 1.5));
  const shine = useAnimatedStyle(() => ({ transform: [{ translateX: mix(-bw * 1.1, bw * 1.5, gleam.get()) }, { rotate: '18deg' }] }));
  const under = useAnimatedStyle(() => ({ opacity: Math.min(1, Math.max(0, t.get() - 0.9) * 2) * (1 - seg(open.get(), 0, 0.12)) * (0.72 + 0.28 * Math.sin(t.get() * 2.6)) }));
  const glow = useDerivedValue(() => 0.75 + 0.1 * Math.sin(t.get() * 1.1) + open.get() * 0.6);
  return (
    <>
      <View style={s.whole}>
        <Drawn width={w} height={h} density={1.5}>
          <Group opacity={glow}>
            <SkRectView x={0} y={0} width={w} height={h}>
              <RadialGradient c={vec(w / 2, h * 0.44)} r={h * 0.55} colors={['rgba(120,150,168,0.62)', 'rgba(60,92,114,0.34)', 'rgba(21,43,60,0)']} />
            </SkRectView>
          </Group>
          <Dust t={t} w={w} h={h} open={open} />
        </Drawn>
      </View>
      <View style={[s.placed, { left: (w - bw) / 2, top: h * 0.44 - bh / 2, width: bw, height: bh }]}>
        <Animated.View style={[StyleSheet.absoluteFill, book]}>
          <View style={[s.leaves, { right: -5, bottom: -5 }]} />
          <View style={[s.block, { backgroundColor: '#8E2036', right: -3, bottom: -7 }]} />
          <View style={[s.block, { backgroundColor: inside, left: 3, top: 3, right: 2, bottom: 2 }]}>
            <View style={s.whole}><Fibre card strength={0.9} /></View>
          </View>
          <Animated.View style={[StyleSheet.absoluteFill, s.hinge, lid]}>
            <Animated.View style={[s.block, s.cover, front]}>
              <View style={s.whole}><Fibre card strength={0.9} /></View>
              <View style={[s.spine, { width: bw * 0.085 }]} />
              <View style={[s.rim, { left: bw * 0.15, right: bw * 0.07, top: bw * 0.08, bottom: bw * 0.08 }]} />
              <View style={[s.title, { left: bw * 0.09 }]}>
                <Ink kind="hello" center color={GOLD} maxFontSizeMultiplier={1} style={{ fontSize: bw * 0.21, lineHeight: bw * 0.3 }}>Our</Ink>
                <Ink kind="big" center color={GOLD} maxFontSizeMultiplier={1} style={{ fontSize: bw * 0.29, lineHeight: bw * 0.34 }}>{year}</Ink>
                <Ink kind="handSmall" center color="#F4D3C6" maxFontSizeMultiplier={1} style={{ marginTop: bw * 0.05, fontSize: bw * 0.085, lineHeight: bw * 0.115 }}>{names}</Ink>
              </View>
              <Animated.View style={[s.shine, { width: bw * 0.34, height: bh * 1.5, top: -bh * 0.25 }, shine]} />
            </Animated.View>
            <Animated.View style={[s.block, { backgroundColor: '#F0D9C4' }, back]}>
              <View style={s.whole}><Fibre card strength={0.9} /></View>
            </Animated.View>
          </Animated.View>
        </Animated.View>
      </View>
      <Placed y={h * 0.44 + bh / 2 + 46}>
        <Animated.View style={under}>
          <Ink kind="h3" center color="#F6E7CF">{late && !ready ? 'One moment. So much happened' : 'Tap to open it'}</Ink>
        </Animated.View>
      </Placed>
      <Pressable accessibilityRole="button" accessibilityLabel={`Our ${year}, ${names}. Open it`} style={StyleSheet.absoluteFill} onPress={next} />
    </>
  );
}

/* ----------------------------------------------------------------- days */

const MONTHS = 'JFMAMJJASOND';

const DYES = ['rgba(122,72,20,0.42)', '#E48A7C', '#B0223C', '#7E1429'];

/** A day, where it lies, and how much there was of the two of you: -1 is before you. */
interface Stitch {
  x: number;
  y: number;
  v: number;
}
/**
 * Days in cross-stitch. The more there was of the two of you, the redder it is. Every colour is one long seam that was
 * laid out before, and only its end moves: five lines for a picture instead of 365.
 *
 * A whole year of them (`rows`) lies there finished and is only uncovered, row by row. A seam that grows has to be
 * worked out anew for every picture, and with seven hundred stitches in it that halved what the phone could show.
 */
function Crosses({ days, arm, t, at, dur, thick = 1, rows }: { days: Stitch[]; /** Half as wide as a cross is. */ arm: number; t: Clock; at: number; dur: number; thick?: number; /** How far they are from each other, if there are many. */ rows?: { cell: number; row: number } }) {
  const made = useMemo(() => {
    const seams = ['', '', '', ''];
    const sum = [0, 0, 0, 0];
    /** How much of each seam is sewn on which day. */
    const upTo: number[][] = [[], [], [], []];
    let [holes, gold] = ['', ''];
    for (const { x, y, v } of days) {
      if (v < 0) holes += `M${x.toFixed(1)} ${y.toFixed(1)}h0.01`;
      else {
        const a = arm * (v > 1 ? 1.12 : 0.92);
        seams[v] += `M${(x - a).toFixed(1)} ${(y - a).toFixed(1)}l${(2 * a).toFixed(1)} ${(2 * a).toFixed(1)}M${(x + a).toFixed(1)} ${(y - a).toFixed(1)}l${(-2 * a).toFixed(1)} ${(2 * a).toFixed(1)}`;
        sum[v]++;
        if (v === 3) gold += `M${x.toFixed(1)} ${y.toFixed(1)}h0.01`;
      }
      for (let k = 0; k < 4; k++) upTo[k].push(sum[k]);
    }
    const path = (d: string) => (d ? Skia.Path.MakeFromSVGString(d)! : undefined);
    return { seams: seams.map(path), holes: path(holes), gold: path(gold), upTo: upTo.map((l, k) => l.map((n) => n / Math.max(1, sum[k]))) };
  }, [arm, days]);
  const sewn = useDerivedValue(() => seg(t.get(), at, dur));
  const shines = useDerivedValue(() => seg(t.get(), at + dur, 0.7));
  const [xs, ys, n] = useMemo(() => [days.map((d) => d.x), days.map((d) => d.y), days.length], [days]);
  const { cell, row } = rows ?? { cell: 0, row: 0 };
  const above = useDerivedValue(() => {
    const u = sewn.get();
    return Skia.XYWHRect(0, 0, 3000, u >= 1 ? 3000 : Math.max(0, ys[Math.min(n - 1, Math.floor(u * n))] - row / 2));
  });
  const line = useDerivedValue(() => {
    const u = sewn.get() * n;
    const i = Math.min(n - 1, Math.floor(u));
    return u <= 0 || u >= n ? Skia.XYWHRect(0, 0, 0, 0) : Skia.XYWHRect(0, ys[i] - row / 2, xs[i] - cell / 2 + (u - i) * cell, row);
  });
  if (rows) {
    const all = made.seams.map((p, v) => (p ? <SkPathView key={v} path={p} style="stroke" strokeWidth={v > 1 ? 2.7 : 2.1} strokeCap="round" color={DYES[v]} /> : null));
    return (
      <Group>
        {made.holes ? <SkPathView path={made.holes} style="stroke" strokeWidth={1.8} strokeCap="round" color="rgba(90,52,12,0.22)" /> : null}
        <Group clip={above}>{all}</Group>
        <Group clip={line}>{all}</Group>
        {made.gold ? <SkPathView path={made.gold} style="stroke" strokeWidth={2.7} strokeCap="round" color="#FFF3D0" opacity={shines} /> : null}
      </Group>
    );
  }
  return (
    <Group>
      {made.holes ? <SkPathView path={made.holes} style="stroke" strokeWidth={1.8 * thick} strokeCap="round" color="rgba(90,52,12,0.22)" /> : null}
      {made.seams.map((p, v) => (p ? <Seam key={v} path={p} color={DYES[v]} width={(v > 1 ? 2.7 : 2.1) * thick} sewn={sewn} upTo={made.upTo[v]} /> : null))}
      {/* The best days get a stitch of gold when everything is there. */}
      {made.gold ? <SkPathView path={made.gold} style="stroke" strokeWidth={2.7 * thick} strokeCap="round" color="#FFF3D0" opacity={shines} /> : null}
    </Group>
  );
}
function Seam({ path, color, width, sewn, upTo }: { path: SkPath; color: string; width: number; sewn: SharedValue<number>; upTo: number[] }) {
  const end = useDerivedValue(() => {
    const u = sewn.get() * upTo.length;
    if (u <= 0) return 0;
    if (u >= upTo.length) return 1;
    const i = Math.floor(u);
    const from = i ? upTo[i - 1] : 0;
    return from + (upTo[i] - from) * (u - i);
  });
  const there = useDerivedValue(() => (end.get() > 0 ? 1 : 0));
  return <SkPathView path={path} style="stroke" strokeWidth={width} strokeCap="round" color={color} start={0} end={end} opacity={there} />;
}

const HEAD = 46;
const WEEK = 26;
/**
 * A leaf of a calendar, for two who have not had more than a month or two of this year. On a map of the whole year their
 * few days would look lost, and here they are what it is all about.
 */
function Leaf({ t, at, x, y, w, cell, month, days, tilt, sew, dur }: { t: Clock; at: number; x: number; y: number; w: number; cell: number; /** "2026-12". */ month: string; /** What was on each of its days. */ days: number[]; tilt: number; /** When the first cross is sewn. */ sew: number; dur: number }) {
  const cells = useMemo(() => weeksOf(month).flat(), [month]);
  const side = (w - 7 * cell) / 2;
  const high = HEAD + WEEK + (cells.length / 7) * cell + 12;
  const spots = useMemo(() => cells.flatMap((d, i) => (d && days[Number(d.slice(8)) - 1] >= 0 ? [{ x: side + (i % 7) * cell + cell / 2, y: HEAD + WEEK + Math.floor(i / 7) * cell + cell / 2, v: Math.max(1, days[Number(d.slice(8)) - 1]) }] : [])), [cell, cells, days, side]);
  const falls = useLands(t, at, 7, 5);
  const hang = useAnimatedStyle(() => {
    const p = falls.get();
    return { opacity: Math.min(1, Math.max(0, p * 4)), transform: [{ translateY: (1 - p) * -90 }, { rotate: `${tilt + (1 - p) * 9}deg` }] };
  });
  return (
    <Animated.View style={[s.placed, s.leaf, { left: x, top: y, width: w, height: high }, hang]}>
      <View style={s.whole}><Fibre card strength={0.8} /></View>
      <View style={s.head}>
        <View style={s.whole}><Fibre card strength={0.8} /></View>
        <Ink kind={w > 200 ? 'h2' : 'h3'} center color="#FFF3DF" maxFontSizeMultiplier={1}>{monthName(Number(month.slice(5)) - 1)}</Ink>
      </View>
      {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => <Ink key={i} kind="tiny" center color="#A2764A" maxFontSizeMultiplier={1} style={[s.placed, { left: side + i * cell, width: cell, top: HEAD + 9 }]}>{d}</Ink>)}
      {cells.map((d, i) => (d ? <Ink key={d} kind={cell > 32 ? 'body' : 'tiny'} center color={days[Number(d.slice(8)) - 1] >= 0 ? '#6A431A' : '#CDB491'} maxFontSizeMultiplier={1} style={[s.placed, { left: side + (i % 7) * cell, width: cell, top: HEAD + WEEK + Math.floor(i / 7) * cell + cell / 2 - (cell > 32 ? 11 : 8) }]}>{Number(d.slice(8))}</Ink> : null))}
      <View style={s.whole}>
        <Drawn width={w} height={high}><Crosses days={spots} arm={cell * 0.31} t={t} at={sew} dur={dur} thick={cell > 32 ? 1.7 : 1.15} /></Drawn>
      </View>
    </Animated.View>
  );
}

export function Days({ t, leave, w, h, top, bottom, y }: SceneProps & { y: Year }) {
  const full = y.days >= 365;
  const one = top + 18;
  const box = useMemo(() => ({ x: 34, y: one, w: w - 68, h: Math.min(150, h * 0.18) }), [h, one, w]);
  const number = useOutline(y.days.toLocaleString('en'), box);
  const words = one + box.h + 18;
  const grid = words + (y.began ? 142 : 92);
  const high = Math.min(h - bottom - grid - 30, w * 1.02);
  const route = useMemo(() => routeOf([[-0.02, (grid - 14) / h], [0.2, (grid - 22) / h], [0.5, (grid - 10) / h], [0.8, (grid - 24) / h], [1.02, (grid - 16) / h]], w, h), [grid, h, w]);
  const left = 40;
  // Each month of it, and what was on its days.
  const months = useMemo(() => {
    const long = Array.from({ length: 12 }, (_, m) => new Date(y.year, m + 1, 0).getDate());
    let from = 0;
    return long.map((n, m) => ({ month: `${y.year}-${String(m + 1).padStart(2, '0')}`, days: y.map.slice(from, (from += n)) }));
  }, [y.map, y.year]);
  const ours = months.filter((m) => m.days.some((v) => v >= 0));
  const leaves = y.began && ours.length < 3 ? ours : [];
  const [cell, row] = [(w - left - 24) / 31, high / 12];
  const rows = useMemo(() => ({ cell, row }), [cell, row]);
  const stitches = useMemo(() => months.flatMap((m, k) => m.days.map((v, d) => ({ x: left + (d + 0.5) * cell, y: grid + (k + 0.5) * row, v }))), [cell, grid, months, row]);
  const lw = leaves.length > 1 ? (w - 52) / 2 : Math.min(w - 72, 360);
  const lc = Math.min((lw - (leaves.length > 1 ? 14 : 30)) / 7, (h - bottom - grid - HEAD - WEEK - 24) / 6);
  return (
    <>
      <View style={s.whole}>
        <Drawn width={w} height={h}>
          {number ? <Felt text={number} t={t} at={0.45} color="#B0223C" seam="#FFE9BE" /> : null}
          {leaves.length ? null : <Crosses days={stitches} arm={Math.min(cell, row) * 0.36} rows={rows} t={t} at={1.25} dur={full || y.days > 120 ? 2.6 : 1.6} />}
          <Running route={route} t={t} leave={leave} at={0.3} dur={2.2} stop={0.9} color="#B0223C" />
        </Drawn>
      </View>
      <Placed y={words}>
        <Words t={t} at={1.5} kind="h1" color="#4A2A0C">{full ? 'days, and all of them ours' : y.days === 1 ? 'day of it was ours' : 'days of it were ours'}</Words>
        {y.began ? <Soft t={t} at={2.4} style={s.under}><Ink center color="#6A431A">{`It began on ${day(y.began)}.${y.days < 40 ? '\nA short chapter, and a good one.' : ''}`}</Ink></Soft> : null}
      </Placed>
      {leaves.map((m, k) => <Leaf key={m.month} t={t} at={1.1 + k * 0.25} x={leaves.length > 1 ? 20 + k * (lw + 12) : (w - lw) / 2} y={grid + (leaves.length > 1 ? k * 16 : 0)} w={lw} cell={lc} {...m} tilt={k ? 1.6 : -1.4} sew={2.2 + k * 1.3} dur={Math.min(2.4, 0.5 + 0.09 * m.days.filter((v) => v >= 0).length)} />)}
      {leaves.length ? null : [...MONTHS].map((m, i) => (
        <Placed key={i} x={14} y={grid + (i + 0.5) * row - 8} w={18}>
          <Ink kind="tiny" center color="#7A5220" maxFontSizeMultiplier={1}>{m}</Ink>
        </Placed>
      ))}
    </>
  );
}

/* ---------------------------------------------------------- first words */

/** Handwriting on a note: large if there is little of it. */
const hand = (text: string) => (text.length < 26 ? 42 : text.length < 60 ? 34 : 27);
const cut = (text: string, most: number) => (text.length > most ? `${text.slice(0, most - 2).trimEnd()}…` : text);
/** About as high as such a note gets. */
const tall = (text: string, size: number, wide: number) => Math.ceil((text.length * size * 0.46) / (wide - 44)) * size * 1.36 + 48;

/** Somebody looks over the edge of a note, and it is written while one watches. */
function Note({ t, at, x, y, w, text, size, per, color, tilt, who, said, look, slim }: { /** A smaller note with less paper around it. */ slim?: boolean; t: Clock; at: number; x: number; y: number; w: number; text: string; size: number; per: number; color: string; tilt: number; who: Someone; said: string; look: Partial<Cast> }) {
  const ends = at + 0.95 + text.length * per;
  const falls = useLands(t, at, 8, 6);
  const note = useAnimatedStyle(() => {
    const p = falls.get();
    return { opacity: Math.min(1, Math.max(0, p * 3)), transform: [{ perspective: 900 }, { translateY: (1 - p) * 70 }, { rotateX: `${(1 - p) * -68}deg` }, { rotate: `${tilt + (1 - p) * 5}deg` }] };
  });
  // Nods as long as it is being written.
  const nods = ends - at;
  const looks = useWhile(t, at + 0.6, nods);
  const head = useAnimatedStyle(() => {
    const z = looks.get();
    return { transform: [{ translateY: (1 - lands(z, 0, 9, 6)) * 150 }, { rotate: `${Math.sin(z * 4.4) * 2.6 * Math.max(0, Math.min(1, (nods - 0.4 - z) * 2))}deg` }] };
  });
  const face = w * 0.46;
  return (
    <>
      <View style={[s.placed, s.clip, { left: x + (w - face) / 2, top: y - face * 0.72, width: face, height: face * 0.76 }]}>
        <Animated.View style={head}><Portrait cast={{ ...who.look, eyes: 'happy', mouth: 'open', blush: 1, ...look }} size={face} /></Animated.View>
      </View>
      <View style={[s.placed, { left: x, top: y, width: w }]}>
        <Animated.View style={[s.note, slim && s.slim, note]}>
          <View style={s.whole}><Fibre card strength={0.8} /></View>
          <Tape width={w * 0.19} tilt={-4} style={s.tape} />
          <Written t={t} at={at + 0.95} per={per} size={size} color={color}>{text}</Written>
        </Animated.View>
        <Words t={t} at={ends + 0.3} kind="h2" color="#3A1A1C" style={s.said}>{said}</Words>
      </View>
    </>
  );
}

export function First({ t, leave, w, h, top, bottom, first, reply, began, me, them }: SceneProps & { first: Said; reply?: Said; began: boolean; me: Someone; them: Someone }) {
  const text = cut(first.text, 130);
  const size = hand(text);
  const nw = Math.min(w - 48, 400);
  const per = Math.min(0.05, 2.6 / text.length);
  // The answer hangs below it, smaller and to the side, if there is room for it.
  const rw = nw * 0.72;
  const back = reply ? cut(reply.text, 60) : '';
  const small = Math.min(32, h * 0.035, hand(back) * 0.8);
  const y = h * 0.415;
  const low = y + tall(text, size, nw) + 46 + rw * 0.36;
  const both = !!reply && low + tall(back, small, rw) + 24 < h - bottom;
  const then = 0.4 + 0.95 + text.length * per + 1.1;
  const says = (by: string) => (by === me.uid ? 'said you' : `said ${them.name}`);
  const who = (by: string) => (by === me.uid ? me : them);
  // In a bow between the date and the head below it, whatever the phone is like.
  const bow = (top + 113) / h;
  const route = useMemo(() => routeOf([[-0.02, bow + 0.115], [0.14, bow + 0.092], [0.28, bow + 0.034], [0.5, bow], [0.72, bow + 0.034], [0.86, bow + 0.096], [1.02, bow + 0.115]], w, h), [bow, h, w]);
  return (
    <>
      <View style={s.whole}>
        <Svg width={w} height={h}>
          {Array.from({ length: Math.ceil(h / 34) }, (_, i) => <Path key={i} d={`M0 ${i * 34 + 20}H${w}`} stroke="#8FB4C1" strokeOpacity={0.34} strokeWidth={1.2} />)}
          <Path d={`M34 0V${h}`} stroke="#D9707A" strokeOpacity={0.5} strokeWidth={1.4} />
        </Svg>
      </View>
      <Strip w={w} y={(bow - 0.03) * h} high={h * 0.19}><Running route={route} t={t} leave={leave} dur={1.9} /></Strip>
      <Placed y={top + 26}>
        <Words t={t} at={0.35} kind="h1" color="#3A1A1C">{began ? 'The very first words' : 'The first words of the year'}</Words>
        <Soft t={t} at={0.9} style={s.under}><Ink center color="#7A5A50">{`on ${day(first.day)}`}</Ink></Soft>
      </Placed>
      <Note t={t} at={0.4} x={(w - nw) / 2} y={both ? y : h * 0.47} w={nw} text={text} size={size} per={per} color="#2B3F78" tilt={-1.6} who={who(first.by)} said={says(first.by)} look={{}} />
      {both ? <Note t={t} at={then} x={w - rw - 22} y={low} w={rw} text={back} size={small} per={Math.min(0.05, 1.6 / Math.max(1, back.length))} color="#8E2036" tilt={2.2} who={who(reply.by)} said={says(reply.by)} look={{ mouth: 'smile' }} slim /> : null}
    </>
  );
}

/* ------------------------------------------------------------- messages */

/**
 * Two towers of folded notes. Every one of them falls from above, and they are as high as the two of you wrote. What
 * lies there already is one picture, uncovered from below. Only what is still falling is drawn by itself.
 */
function Towers({ n, dyes, faces, t, at, w, base, from, most, slip }: { /** Whoever sits on top. */ faces: [Cast, Cast]; /** So high they begin to fall. */ from: number;  n: [number, number]; dyes: [string, string]; t: Clock; at: number; w: number; base: number; /** So many slips in the higher one. */ most: number; /** How thick one is. */ slip: number }) {
  const made = useMemo(() => {
    const top = Math.max(1, ...n);
    const wide = Math.min(118, w * 0.29);
    const paint = (c: string) => {
      const p = Skia.Paint();
      p.setAntiAlias(true);
      p.setColor(Skia.Color(c));
      return p;
    };
    const [shade, line] = [paint('rgba(8,28,38,0.3)'), paint('rgba(60,20,16,0.24)')];
    const one = (k: number, i: number) => {
      const face = paint(i % 3 === 1 ? '#FFF9EC' : dyes[k]);
      return createPicture((c: SkCanvas) => {
        c.drawRRect(Skia.RRectXY(Skia.XYWHRect(-wide / 2, 2, wide, slip + 1.4), 1.6, 1.6), shade);
        c.drawRRect(Skia.RRectXY(Skia.XYWHRect(-wide / 2, 0, wide, slip), 1.6, 1.6), face);
        c.drawRect(Skia.XYWHRect(-wide / 2 + 5, slip * 0.46, wide - 10, 0.9), line);
      });
    };
    return ([0, 1] as const).map((k) => {
      const all = Math.max(n[k] ? 1 : 0, Math.round((n[k] / top) * most));
      const slips = Array.from({ length: all }, (_, i) => one(k, i));
      const xs = slips.map((_, i) => (chance(i * 3 + k) - 0.5) * 13);
      const turns = slips.map((_, i) => (chance(i * 5 + k) - 0.5) * 5);
      const pile = createPicture((c: SkCanvas) => {
        slips.forEach((p, i) => {
          c.save();
          c.translate(xs[i], -(i + 1) * slip);
          c.rotate(turns[i], 0, 0);
          c.drawPicture(p);
          c.restore();
        });
      });
      return { all, slips, xs, turns, pile, from: slips.map((_, i) => at + (i / most) * 2.3 + chance(i + k * 50) * 0.05), spin: slips.map((_, i) => (chance(i + 9) - 0.5) * 70) };
    });
  }, [at, dyes, most, n, slip, w]);
  return <>{made.map((m, k) => <Tower key={k} {...m} face={faces[k]} n={n[k]} at={at} rise={(m.all / most) * 2.3 + 0.4} t={t} x={w * (k ? 0.72 : 0.28)} base={base} above={base - from} slip={slip} phase={k * 2} w={w} />)}</>;
}
const RIDER = 76;
function Tower({ all, slips, xs, turns, pile, from, spin, face, n, at, rise, t, x, base, above, slip, phase, w }: { above: number;  face: Cast; n: number; at: number; /** So long the tower grows. */ rise: number; all: number; slips: SkPicture[]; xs: number[]; turns: number[]; pile: SkPicture; from: number[]; spin: number[]; t: Clock; x: number; base: number; slip: number; phase: number; w: number }) {
  const picture = useDerivedValue(() => {
    const now = t.get();
    let lies = 0;
    while (lies < all && now >= from[lies] + 0.42) lies++;
    return createPicture((c) => {
      if (lies === all) return c.drawPicture(pile);
      if (lies) {
        c.save();
        // A little more than the last one, because none of them lies quite straight.
        c.clipRect(Skia.XYWHRect(-w, -lies * slip - 3, w * 2, lies * slip + 40), 1, false);
        c.drawPicture(pile);
        c.restore();
      }
      for (let i = lies; i < all; i++) {
        const u = (now - from[i]) / 0.42;
        if (u <= 0) break;
        const fall = Math.min(1, u * u);
        c.save();
        c.translate(xs[i], (1 - fall) * -above + fall * -(i + 1) * slip);
        c.rotate(turns[i] + (1 - fall) * spin[i], 0, 0);
        c.drawPicture(slips[i]);
        c.restore();
      }
    });
  });
  // The whole tower leans a little, now to one side and now to the other.
  const sway = useDerivedValue(() => [{ translateX: x }, { translateY: base }, { skewX: Math.sin(t.get() * 1.1 + phase) * -0.02 }]);
  // Goes up with it, a little hop for every note, and knows how many there are.
  const image = useSkImage(usePortrait(face, RIDER * 2));
  const count = useMemo(() => cutWords(n.toLocaleString('en'), 21, '#FFF6E6'), [n]);
  const sits = useDerivedValue(() => {
    const p = seg(t.get(), at + 0.3, rise);
    const pops = Math.max(0.001, lands(t.get(), at, 9, 7));
    return [{ translateY: -all * slip * p - (p > 0 && p < 1 ? Math.abs(Math.sin(t.get() * 9)) * 5 : 0) }, { scale: pops }];
  });
  return (
    <Group transform={sway}>
      <Picture picture={picture} />
      <Group transform={sits}>
        <SkImageView image={image} x={-RIDER / 2} y={-RIDER * 0.86} width={RIDER} height={RIDER} fit="contain" />
        <Group transform={[{ translateY: -RIDER * 0.92 }]}><Picture picture={count} /></Group>
      </Group>
    </Group>
  );
}

export function Messages({ t, leave, w, h, top, bottom, y, me, them, dyes }: SceneProps & { y: Year; me: Someone; them: Someone; dyes: [string, string] }) {
  const total = y.messages[0] + y.messages[1];
  const base = h - bottom - 74;
  const more = [y.busiest && y.busiest.n > 9 && y.days > 3 ? `Most of them on ${day(y.busiest.day)}: ${y.busiest.n} in one day.` : ''].filter(Boolean).join(' ');
  const [end, measure] = useEnd(top + 184 + (more ? 32 : 0));
  // Between the thread and the names, and whoever sits on top needs a place as well.
  const room = base - end - 156;
  // Many thin ones, or a few thick ones: the higher tower always fills its place, or nearly.
  const most = Math.max(4, Math.min(46, Math.floor(room / 7), Math.max(...y.messages)));
  const slip = Math.min(19, room / most);
  const route = useMemo(() => routeOf([[-0.02, 22], [0.12, 18], [0.32, 40], [0.5, 48], [0.68, 40], [0.88, 18], [1.02, 22]].map(([a, b]) => [a, (end + b) / h]), w, h), [end, h, w]);
  const faces = useMemo((): [Cast, Cast] => [{ ...me.look, eyes: 'happy', mouth: 'w', blush: 1 }, { ...them.look, eyes: 'happy', mouth: 'w', blush: 1 }], [me.look, them.look]);
  return (
    <>
      <Strip w={w} y={end} high={h - end} density={1.7}>
        <Running route={route} t={t} leave={leave} color="#F6B7A8" />
        <Towers n={y.messages} faces={faces} dyes={dyes} t={t} at={0.9} w={w} base={base} from={end - 24} most={most} slip={slip} />
      </Strip>
      <Placed y={top + 20} onLayout={measure}>
        <Rolling t={t} at={0.5} n={total} size={112} color="#FFF6E6" dur={2.4} w={w - 56} />
        <Words t={t} at={1} kind="h1" color="#FFF6E6">{total === 1 ? 'message' : 'messages'}</Words>
        {more ? <Soft t={t} at={3.9} style={s.under}><Ink center color="#D6EAF0">{more}</Ink></Soft> : null}
      </Placed>
      {['You', them.name].map((name, k) => (
        <Placed key={name} x={w * (k ? 0.72 : 0.28) - w * 0.2} y={base + 12} w={w * 0.4}>
          <Soft t={t} at={0.9 + k * 0.12}><Ink kind="h2" center color="#FFF6E6" numberOfLines={1}>{name}</Ink></Soft>
        </Placed>
      ))}
    </>
  );
}
const s = StyleSheet.create({
  whole: { ...StyleSheet.absoluteFill, pointerEvents: 'none' },
  placed: { position: 'absolute', pointerEvents: 'none' },
  under: { marginTop: 8, paddingHorizontal: 12 },
  clip: { overflow: 'hidden' },
  // The book.
  block: { ...StyleSheet.absoluteFill, borderRadius: 4, borderTopRightRadius: 8, borderBottomRightRadius: 8, overflow: 'hidden' },
  leaves: { position: 'absolute', left: 4, top: 4, backgroundColor: '#EAD9BE', borderRadius: 6 },
  cover: { backgroundColor: '#9C2039' },
  hinge: { transformOrigin: 'left center' },
  spine: { position: 'absolute', left: 0, top: 0, bottom: 0, backgroundColor: '#6E1629', opacity: 0.9 },
  rim: { position: 'absolute', borderWidth: 1.8, borderColor: GOLD, borderStyle: 'dashed', borderRadius: 4, opacity: 0.8 },
  title: { position: 'absolute', right: 0, top: 0, bottom: 0, justifyContent: 'center' },
  shine: { position: 'absolute', left: 0, backgroundColor: 'rgba(255,240,210,0.13)' },
  // The note.
  note: { backgroundColor: '#FFFDF6', paddingHorizontal: 22, paddingTop: 30, paddingBottom: 26, borderRadius: 2, boxShadow: '0px 10px 24px rgba(60,30,20,0.22), 0px 2px 4px rgba(60,30,20,0.16)' },
  slim: { paddingTop: 24, paddingBottom: 18 },
  tape: { position: 'absolute', top: -11, right: 30 },
  said: { marginTop: 20 },
  leaf: { backgroundColor: '#FFFAEC', borderRadius: 3, boxShadow: '0px 12px 24px rgba(74,42,12,0.26), 0px 2px 4px rgba(74,42,12,0.18)' },
  head: { height: 46, backgroundColor: '#B0223C', borderTopLeftRadius: 3, borderTopRightRadius: 3, justifyContent: 'center' },
});
