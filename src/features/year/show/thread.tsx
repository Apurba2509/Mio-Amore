/**
 * One red thread runs through the whole show, and a needle pulls it. On every page it comes in at the left where it
 * went out on the page before, sews something, and waits. When the page is turned it is off again. And letters
 * of felt that are sewn on: first the seam runs around them, then the felt lies there.
 */
import { createPicture, DashPathEffect, Group, LinearGradient, Path, Skia, type SkPath, type SkPicture, type Transforms3d, vec } from '@shopify/react-native-skia';
import { useMemo } from 'react';
import { type SharedValue, useDerivedValue } from 'react-native-reanimated';

import { GLYPHS } from './glyphs';
import { type Clock, inOut, lands, out, seg } from './time';

export interface Route {
  path: SkPath;
  xs: number[];
  ys: number[];
  /** Which way it runs there, in radians. */
  as: number[];
}
const N = 168;

/** A soft line through all these points, given as parts of the width and of the height, and cut into equal steps. */
export function routeOf(points: readonly (readonly [number, number])[], w: number, h: number): Route {
  const p = points.map(([x, y]) => [x * w, y * h] as const);
  const at = (i: number) => p[Math.max(0, Math.min(p.length - 1, i))];
  const fine: [number, number][] = [];
  for (let i = 0; i < p.length - 1; i++) {
    const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    for (let k = 0; k < 24; k++) {
      const u = k / 24;
      const f = (q: 0 | 1) => 0.5 * (2 * b[q] + (c[q] - a[q]) * u + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * u * u + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * u ** 3);
      fine.push([f(0), f(1)]);
    }
  }
  fine.push([...at(p.length - 1)]);
  const far = [0];
  for (let i = 1; i < fine.length; i++) far.push(far[i - 1] + Math.hypot(fine[i][0] - fine[i - 1][0], fine[i][1] - fine[i - 1][1]));
  const long = far[far.length - 1];
  const [xs, ys]: [number[], number[]] = [[], []];
  let j = 1;
  for (let i = 0; i <= N; i++) {
    const want = (long * i) / N;
    while (j < fine.length - 1 && far[j] < want) j++;
    const u = (want - far[j - 1]) / Math.max(1e-6, far[j] - far[j - 1]);
    xs.push(fine[j - 1][0] + (fine[j][0] - fine[j - 1][0]) * u);
    ys.push(fine[j - 1][1] + (fine[j][1] - fine[j - 1][1]) * u);
  }
  const as = xs.map((_, i) => {
    const [a, b] = [Math.max(0, i - 1), Math.min(N, i + 1)];
    return Math.atan2(ys[b] - ys[a], xs[b] - xs[a]);
  });
  const path = Skia.Path.MakeFromSVGString(xs.map((x, i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${ys[i].toFixed(1)}`).join(''))!;
  return { path, xs, ys, as };
}

const NEEDLE = Skia.Path.MakeFromSVGString('M1 -2.5C14 -3 36 -1.8 54 0C36 1.8 14 3 1 2.5C-3.4 2 -3.4 -2 1 -2.5Z')!;
const EYE = Skia.Path.MakeFromSVGString('M3 -0.9H12C13.2 -0.9 13.2 0.9 12 0.9H3C1.8 0.9 1.8 -0.9 3 -0.9Z')!;

/** The thread of a page. `stop`: so far it runs by itself, as a part of the way. When the page leaves, it runs on. */
export function Running({ route, t, at = 0.25, dur = 1.7, stop = 0.86, leave, color = '#C2374F', width = 3.4 }: { route: Route; t: Clock; at?: number; dur?: number; stop?: number; leave: SharedValue<number>; color?: string; width?: number }) {
  const { path, xs, ys, as } = route;
  const q = useDerivedValue(() => {
    const here = stop * inOut(seg(t.get(), at, dur));
    return here + (1.12 - here) * out(Math.min(1, leave.get() * 1.7));
  });
  const sewn = useDerivedValue(() => Math.max(0, Math.min(1, q.get() - 0.035)));
  const loose = useDerivedValue(() => Math.max(0, Math.min(1, q.get())));
  const needle = useDerivedValue((): Transforms3d => {
    const u = Math.max(0, q.get()) * N;
    const i = Math.min(N - 1, Math.floor(u));
    const f = Math.min(1, u - i);
    const over = Math.max(0, u - N) * 9;
    const x = xs[i] + (xs[i + 1] - xs[i]) * f;
    const y = ys[i] + (ys[i + 1] - ys[i]) * f;
    const a = as[i];
    return [{ translateX: x + Math.cos(a) * over }, { translateY: y + Math.sin(a) * over }, { rotate: a }];
  });
  const there = useDerivedValue(() => (q.get() > 0.004 ? 1 : 0));
  return (
    <Group>
      <Path path={path} style="stroke" strokeWidth={width} strokeCap="round" color="rgba(40,12,8,0.22)" start={0} end={sewn} transform={[{ translateY: 2 }]}>
        <DashPathEffect intervals={[width * 3.1, width * 2.2]} />
      </Path>
      <Path path={path} style="stroke" strokeWidth={width} strokeCap="round" color={color} start={0} end={sewn}>
        <DashPathEffect intervals={[width * 3.1, width * 2.2]} />
      </Path>
      <Path path={path} style="stroke" strokeWidth={width * 0.62} strokeCap="round" color={color} start={sewn} end={loose} opacity={there} />
      <Group transform={needle} opacity={there}>
        <Path path={NEEDLE} color="rgba(30,10,8,0.28)" transform={[{ translateX: 2 }, { translateY: 4 }]} />
        <Path path={NEEDLE}>
          <LinearGradient start={vec(0, -3)} end={vec(0, 3)} colors={['#FBFDFE', '#C9D2D9', '#7F8B95']} />
        </Path>
        <Path path={EYE} color="#4B5660" />
      </Group>
    </Group>
  );
}

const cut = new Map<string, { path: SkPath; wide: number } | undefined>();
const letter = (c: string) => {
  if (!cut.has(c)) {
    const g = GLYPHS[c];
    cut.set(c, g && { path: Skia.Path.MakeFromSVGString(g[1])!, wide: g[0] });
  }
  return cut.get(c);
};
/** Can this be cut out of felt, or are there letters in it that our font does not have? */
export const canCut = (text: string) => [...text].every((c) => c === ' ' || c in GLYPHS);

export interface Outline {
  letters: { path: SkPath; x: number }[];
  place: Transforms3d;
  k: number;
  w: number;
  h: number;
}
/** Every letter of it, and how large and where it lies so that it fills the box. */
export function useOutline(text: string, box: { x: number; y: number; w: number; h: number }): Outline | undefined {
  const { x, y, w, h } = box;
  return useMemo(() => {
    const letters: Outline['letters'] = [];
    let [at, x0, x1, y0, y1] = [0, 1e9, -1e9, 1e9, -1e9];
    for (const c of text) {
      const g = letter(c);
      if (!g) {
        at += 300;
        continue;
      }
      const b = g.path.getBounds();
      [x0, x1, y0, y1] = [Math.min(x0, at + b.x), Math.max(x1, at + b.x + b.width), Math.min(y0, b.y), Math.max(y1, b.y + b.height)];
      letters.push({ path: g.path, x: at });
      at += g.wide;
    }
    if (!letters.length) return undefined;
    const k = Math.min(w / (x1 - x0), h / (y1 - y0));
    return { letters, k, place: [{ translateX: x + w / 2 }, { translateY: y + h / 2 }, { scale: k }, { translateX: -(x0 + x1) / 2 }, { translateY: -(y0 + y1) / 2 }], w: (x1 - x0) * k, h: (y1 - y0) * k };
  }, [h, text, w, x, y]);
}

function One({ path, x, k, t, at, dur, color, seam, shade }: { path: SkPath; x: number; k: number; t: Clock; at: number; dur: number; color: string; seam: string; shade: string }) {
  const b = useMemo(() => path.getBounds(), [path]);
  const run = useDerivedValue(() => inOut(seg(t.get(), at, dur)));
  const felt = useDerivedValue(() => Math.min(1, seg(t.get(), at + dur * 0.7, 0.24) * 1.2));
  const press = useDerivedValue((): Transforms3d => {
    const z = 0.86 + 0.14 * lands(t.get(), at + dur * 0.7, 13, 7.5);
    const [cx, cy] = [b.x + b.width / 2, b.y + b.height / 2];
    return [{ translateX: cx }, { translateY: cy }, { scale: z }, { translateX: -cx }, { translateY: -cy }];
  });
  return (
    <Group transform={[{ translateX: x }]}>
      <Group transform={press} opacity={felt}>
        <Path path={path} color={shade} transform={[{ translateX: 1.5 / k }, { translateY: 4.5 / k }]} />
        <Path path={path} color={color} />
      </Group>
      <Path path={path} style="stroke" strokeWidth={2.3 / k} strokeCap="round" strokeJoin="round" color={seam} start={0} end={run}>
        <DashPathEffect intervals={[7 / k, 5.4 / k]} />
      </Path>
    </Group>
  );
}

/** Letters of felt. The seam runs around each of them first, then the felt is pressed on. */
export function Felt({ text, t, at, dur = 1.1, color, seam, shade = 'rgba(50,16,8,0.3)' }: { text: Outline; t: Clock; at: number; dur?: number; color: string; seam: string; shade?: string }) {
  return (
    <Group transform={text.place}>
      {text.letters.map((l, i) => <One key={i} path={l.path} x={l.x} k={text.k} t={t} at={at + i * 0.13} dur={dur} color={color} seam={seam} shade={shade} />)}
    </Group>
  );
}

/** The same word again and again on one line, at least `long` points of it. The line it stands on is at 0. */
export function longLine(word: string, size: number, long: number, alpha: number): SkPicture {
  const k = size / 1000;
  const paint = Skia.Paint();
  paint.setAntiAlias(true);
  paint.setColor(Skia.Color('#FFF6E6'));
  paint.setAlphaf(alpha);
  return createPicture((c) => {
    c.scale(k, k);
    let x = 0;
    while (x * k < long) {
      for (const ch of `${word} `) {
        const g = letter(ch);
        if (g) {
          c.save();
          c.translate(x, 0);
          c.drawPath(g.path, paint);
          c.restore();
        }
        x += g?.wide ?? 420;
      }
    }
  });
}

/** A few letters as one picture, `size` high, with its middle at 0 and standing on 0. */
export function cutWords(text: string, size: number, color: string): SkPicture {
  const k = size / 1000;
  const paint = Skia.Paint();
  paint.setAntiAlias(true);
  paint.setColor(Skia.Color(color));
  let wide = 0;
  for (const ch of text) wide += letter(ch)?.wide ?? 300;
  return createPicture((c) => {
    c.scale(k, k);
    c.translate(-wide / 2, 0);
    for (const ch of text) {
      const g = letter(ch);
      if (g) c.drawPath(g.path, paint);
      c.translate(g?.wide ?? 300, 0);
    }
  });
}
