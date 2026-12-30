/** The night, the word, the kisses, the photos. */
import { Atlas, Circle, createPicture, FilterMode, Group, Image as SkImageView, MipmapMode, Path as SkPathView, Picture, RadialGradient, Rect as SkRect, type SkCanvas, Skia, type SkImage, type SkPaint, type SkPicture, type SkRect as Frame, type SkRSXform, useImage, vec } from '@shopify/react-native-skia';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { type SharedValue, useAnimatedReaction, useAnimatedStyle, useDerivedValue, useSharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { TOUCHES } from '@/content/touches';
import type { Someone } from '@/data';
import type { Photo } from '@/data/types';
import { usePicture } from '@/features/photos';
import { buzz, feel, play } from '@/feel';
import { clock12 } from '@/lib/dates';
import type { Year } from '@/lib/year';
import { burst } from '@/paper/Burst';
import { KEEP } from '@/paper/keep';
import { Fibre, Ink, Keep } from '@/paper/kit';
import { usePortrait } from '@/paper/portrait';
import { Drawn } from '@/scene/Drawn';
import type { Cast } from '@/scene/FeltOtter';
import { useSkImage } from '@/scene/images';
import { TYPE } from '@/theme';

import { many, Placed, Soft, Strip, useEnd } from './scenes1';
import type { SceneProps } from './Show';
import { canCut, Felt, longLine, routeOf, Running, useOutline } from './thread';
import { chance, type Clock, inOut, lands, mix, out, seg, useLands } from './time';
import { Rolling, Words } from './type';

const CREAM = '#FFF6E6';

/* ---------------------------------------------------------------- night */

const STAR = 'M0 -10C1 -2.6 2.6 -1 10 0C2.6 1 1 2.6 0 10C-1 2.6 -2.6 1 -10 0C-2.6 -1 -1 -2.6 0 -10Z';
const MOON = 'M34 -4C34 22 14 42 -10 42C-22 42 -33 37 -41 29C-14 33 10 13 10 -14C10 -24 7 -33 1 -41C20 -38 34 -23 34 -4Z';

const HANDS = 14;
/** Every star is one small picture, which the card lays down as often as it is asked to: that costs next to nothing. */
const DOT = 40;
const SMOOTH = { filter: FilterMode.Linear, mipmap: MipmapMode.None };
const twinkle = (colour: string): SkImage | null => {
  const f = Skia.Surface.Make(DOT, DOT);
  if (!f) return null;
  const p = Skia.Paint();
  p.setAntiAlias(true);
  p.setColor(Skia.Color(colour));
  const c = f.getCanvas();
  c.translate(DOT / 2, DOT / 2);
  c.scale(DOT / 21, DOT / 21);
  c.drawPath(Skia.Path.MakeFromSVGString(STAR)!, p);
  f.flush();
  return f.makeImageSnapshot();
};
/** One star for every message, as long as there are not too many for one sky. They come by the handful, and every handful twinkles by itself. */
function Stars({ n, t, w, h, from }: { n: number; t: Clock; w: number; h: number; /** Below the words they are closer together. */ from: number }) {
  const hands = useMemo(() => {
    const images = ['#FFF6DF', '#FFE1A0', '#F6B7A8', '#CFE3F2'].map(twinkle);
    const all = Math.min(170, n);
    return Array.from({ length: Math.min(HANDS, all) }, (_, k) => {
      const at: SkRSXform[] = [];
      for (let i = k; i < all; i += HANDS) {
        const size = ((0.16 + 0.42 * chance(i + 60) ** 2) * 21) / DOT;
        const x = (0.03 + 0.94 * chance(i * 1.7)) * w;
        const y = i % 4 ? from + (h - from) * chance(i * 2.9 + 3) : from * (0.12 + 0.85 * chance(i * 2.9 + 3));
        at.push(Skia.RSXform(size, 0, x - (size * DOT) / 2, y - (size * DOT) / 2));
      }
      return { at, from: at.map(() => Skia.XYWHRect(0, 0, DOT, DOT)), image: images[k % 3 ? 0 : 1 + ((k / 3) % 3)] };
    });
  }, [from, h, n, w]);
  return <>{hands.map((p, k) => <Handful key={k} {...p} t={t} k={k} />)}</>;
}
function Handful({ image, from, at, t, k }: { image: SkImage | null; from: Frame[]; at: SkRSXform[]; t: Clock; k: number }) {
  const o = useDerivedValue(() => seg(t.get(), 0.8 + k * 0.17, 0.45) * (0.62 + 0.38 * Math.sin(t.get() * (1.3 + 0.16 * k) + k * 2.1)));
  return <Atlas image={image} sprites={from} transforms={at} opacity={o} sampling={SMOOTH} />;
}

export function Night({ t, leave, w, h, top, y }: SceneProps & { y: Year }) {
  const moon = useMemo(() => Skia.Path.MakeFromSVGString(MOON)!, []);
  const [end, measure] = useEnd(top + 250);
  // It hangs below the words, however many lines they need.
  const my = Math.max(h * 0.5, end + 70);
  const hang = useDerivedValue(() => {
    const p = lands(t.get(), 0.5, 5, 3.4);
    return [{ translateX: w * 0.76 }, { translateY: mix(-90, my, p) }, { rotate: (1 - p) * -0.7 + Math.sin(t.get() * 0.8) * 0.03 }, { scale: Math.min(1.35, w / 300) }];
  });
  const cord = useDerivedValue(() => `M${w * 0.76} -10L${w * 0.76} ${mix(-90, my, lands(t.get(), 0.5, 5, 3.4)) - 46}`);
  const cordPath = useDerivedValue(() => Skia.Path.MakeFromSVGString(cord.get())!);
  const ground = h * 0.86;
  const route = useMemo(() => routeOf([[-0.02, 0.815], [0.1, 0.81], [0.24, 0.83], [0.38, 0.852], [0.5, 0.858], [0.62, 0.852], [0.76, 0.83], [0.9, 0.81], [1.02, 0.815]], w, h), [h, w]);
  return (
    <>
      <View style={s.whole}>
        <Drawn width={w} height={h} density={1.8}>
          <Stars n={y.late} t={t} w={w} h={ground - 40} from={end} />
          <SkPathView path={cordPath} style="stroke" strokeWidth={1.4} color="rgba(255,240,214,0.5)" />
          <Group transform={hang}>
            <SkPathView path={moon} color="rgba(0,0,0,0.3)" transform={[{ translateX: 2 }, { translateY: 4 }]} />
            <SkPathView path={moon} color="#F6D98C" />
            <SkPathView path={moon} style="stroke" strokeWidth={1.3} color="#FFF3CF" transform={[{ scale: 0.9 }]} strokeCap="round" />
          </Group>
          <Hills t={t} w={w} h={h} ground={ground} />
          {[0.2, 0.8].map((x, i) => <Window key={x} t={t} x={x * w} y={ground - 8} at={1.4 + i * 1.1} />)}
          <Running route={route} t={t} leave={leave} at={1.2} dur={2.4} color="#F25C70" />
        </Drawn>
      </View>
      <Placed y={top + 22} onLayout={measure}>
        <Rolling t={t} at={0.6} n={y.late} size={118} color="#FFE1A0" dur={2.6} w={w - 60} />
        <Words t={t} at={1.1} kind="h1" color={CREAM}>{y.late === 1 ? 'message after midnight' : 'messages after midnight'}</Words>
        <Soft t={t} at={2.3} style={s.under}>
          <Ink center color="#C5D3E6">{`when everybody else was asleep.${y.hour !== undefined ? ` Most of all you write around ${clock12(`${String(y.hour).padStart(2, '0')}:00`)}.` : ''}`}</Ink>
        </Soft>
      </Placed>
    </>
  );
}
function Hills({ t, w, h, ground }: { t: Clock; w: number; h: number; ground: number }) {
  const [far, near, houses] = useMemo(() => {
    const house = (x: number, k: number) => `M${x - 26 * k} ${ground + 40}V${ground - 34 * k}L${x} ${ground - 62 * k}L${x + 26 * k} ${ground - 34 * k}V${ground + 40}Z`;
    return [
      `M0 ${ground + 8}C${w * 0.25} ${ground - 30} ${w * 0.4} ${ground + 24} ${w * 0.55} ${ground + 10}C${w * 0.75} ${ground - 14} ${w * 0.85} ${ground + 4} ${w} ${ground - 8}V${h + 70}H0Z`,
      `M0 ${ground + 34}C${w * 0.3} ${ground + 12} ${w * 0.6} ${ground + 44} ${w} ${ground + 24}V${h + 70}H0Z`,
      house(w * 0.2, 1.3) + house(w * 0.8, 1.3),
    ].map((d) => Skia.Path.MakeFromSVGString(d)!);
  }, [ground, h, w]);
  const rise = useDerivedValue(() => [{ translateY: (1 - out(seg(t.get(), 0.1, 0.9))) * 60 }]);
  return (
    <Group transform={rise}>
      <SkPathView path={far} color="#0C182B" />
      <SkPathView path={houses} color="#223452" />
      <SkPathView path={houses} style="stroke" strokeWidth={1.4} color="rgba(255,240,214,0.16)" />
      <SkPathView path={near} color="#0A1322" />
    </Group>
  );
}
/** Somebody is still awake there. */
function Window({ t, x, y, at }: { t: Clock; x: number; y: number; at: number }) {
  const on = useDerivedValue(() => seg(t.get(), at, 0.12) * (0.9 + 0.1 * Math.sin(t.get() * 7 + x)));
  const bars = useMemo(() => Skia.Path.MakeFromSVGString(`M${x} ${y - 32}V${y}M${x - 13} ${y - 17}H${x + 13}`)!, [x, y]);
  return (
    <Group opacity={on}>
      <Circle cx={x} cy={y - 16} r={54}>
        <RadialGradient c={vec(x, y - 16)} r={54} colors={['rgba(255,204,118,0.55)', 'rgba(255,190,96,0.16)', 'rgba(255,180,80,0)']} />
      </Circle>
      <SkRect x={x - 13} y={y - 32} width={26} height={32} color="#FFD27F" />
      <SkPathView path={bars} style="stroke" strokeWidth={2.4} color="#8A5A36" />
    </Group>
  );
}

/* ------------------------------------------------------------- the word */

const LEAN = [{ rotate: (-4 * Math.PI) / 180 }];
const NEVER = 1e6;

/** The word runs through the whole picture, line by line, and every second line the other way. */
function Runs({ t, at, word, w, h }: { t: Clock; at: SharedValue<number>; word: string; w: number; h: number }) {
  const size = 58;
  const rows = Math.ceil(h / (size * 1.06)) + 1;
  // Cut out of paper once, as one long line, and then only pushed along. How pale it is belongs to the line itself:
  // a finished picture takes no notice of the opacity of what it lies in.
  const lines = useMemo(() => (canCut(word) ? [longLine(word, size, w * 2.6, 0.2), longLine(word, size, w * 2.6, 0.13)] : undefined), [w, word]);
  return lines ? <>{Array.from({ length: rows }, (_, i) => <CutRow key={i} line={lines[i % 2]} t={t} at={at} i={i} size={size} w={w} />)}</> : null;
}
/** Every line comes from outside, one from the right and the next from the left. */
const rowAt = (x: number, i: number, w: number) => {
  'worklet';
  const p = out(seg(x, i * 0.045, 0.75));
  // A line ends with a whole word, so it is a bit longer than it has to be.
  return (i % 2 ? -1 : 1) * ((1 - p) * (w * 1.95 + 460) + x * 16) - w * 0.7;
};
function CutRow({ line, t, at, i, size, w }: { line: SkPicture; t: Clock; at: SharedValue<number>; i: number; size: number; w: number }) {
  const y = i * size * 1.06 + size * 0.62;
  const move = useDerivedValue(() => [{ translateX: rowAt(Math.max(0, t.get() - at.get()), i, w) }, { translateY: y }]);
  return <Group transform={move}><Picture picture={line} /></Group>;
}
/** A word in an alphabet that is not cut out of felt runs as ordinary text. */
function TextRuns({ t, at, word, w, h }: { t: Clock; at: SharedValue<number>; word: string; w: number; h: number }) {
  const size = 58;
  const row = `${word}   `.repeat(Math.ceil((w * 2.6) / (word.length * size * 0.55 + size * 0.6)));
  return <View style={s.whole}>{Array.from({ length: Math.ceil(h / (size * 1.3)) }, (_, i) => <TextRow key={i} t={t} at={at} i={i} text={row} size={size} w={w} />)}</View>;
}
function TextRow({ t, at, i, text, size, w }: { t: Clock; at: SharedValue<number>; i: number; text: string; size: number; w: number }) {
  const a = useAnimatedStyle(() => {
    const x = Math.max(0, t.get() - at.get());
    return { opacity: out(seg(x, i * 0.045, 0.6)) * (i % 2 ? 0.13 : 0.2), transform: [{ translateX: rowAt(x, i, w) }] };
  });
  return (
    <Animated.View style={[{ position: 'absolute', top: i * size * 1.3 - 8, left: 0, width: w * 4 }, a]}>
      <Ink kind="huge" color={CREAM} numberOfLines={1} maxFontSizeMultiplier={1} style={{ fontSize: size, lineHeight: size * 1.3 }}>{text}</Ink>
    </Animated.View>
  );
}

function Choice({ t, i, text, gone, right, picked, onPick, w }: { t: Clock; i: number; text: string; /** When it was answered. */ gone: SharedValue<number>; right: boolean; picked: boolean; onPick: () => void; w: number }) {
  const falls = useLands(t, 1.1 + i * 0.16, 9, 7);
  const since = useDerivedValue(() => Math.max(0, Math.min(1.8, t.get() - gone.get())));
  const a = useAnimatedStyle(() => {
    const p = falls.get();
    const x = since.get();
    const shake = picked && !right ? Math.sin(x * 38) * 9 * Math.max(0, 1 - x * 2.6) : 0;
    const fall = right ? 0 : Math.max(0, x - (picked ? 0.42 : 0.05));
    const up = right ? inOut(seg(x, 0.5, 0.45)) : 0;
    return {
      opacity: Math.min(1, Math.max(0, p * 3)) * (right ? 1 - seg(x, 0.8, 0.2) : 1),
      transform: [{ translateX: (1 - p) * (i % 2 ? -w : w) * 0.6 + shake }, { translateY: fall * fall * 900 }, { rotate: `${[-1.6, 1.2, -0.8][i] + fall * (i % 2 ? 50 : -42)}deg` }, { scale: 1 + up * 0.5 }],
    };
  });
  return (
    <Animated.View style={a}>
      <Pressable accessibilityRole="button" accessibilityLabel={text} onPress={onPick} style={({ pressed }) => [s.choice, pressed && s.pressed]}>
        <View style={s.whole}><Fibre card strength={0.8} /></View>
        <Ink kind="big" center color="#8E2036" numberOfLines={1} adjustsFontSizeToFit style={{ fontSize: 34, lineHeight: 42 }}>{text}</Ink>
      </Pressable>
    </Animated.View>
  );
}

export function TheWord({ t, leave, w, h, top, live, wait, door, y, them }: SceneProps & { y: Year; them: Someone }) {
  const { word, n } = y.word!;
  const guess = y.others.length === 2;
  const both = n[0] > 0 && n[1] > 0;
  const [picked, setPicked] = useState<string>();
  /** When it is said. Far away as long as nobody has guessed. */
  const at = useSharedValue(guess ? NEVER : 0.5);
  // The right one is never always in the same place, and still in the same one on both phones.
  const choices = useMemo(() => {
    const list = [...y.others];
    list.splice(word.length % 3, 0, word);
    return list;
  }, [word, y.others]);
  const answered = useRef(false);
  const later = useRef<ReturnType<typeof setTimeout>[]>([]);
  /** Nothing: they do not want to guess, and are told. */
  const pick = useCallback((x: string) => {
    if (answered.current) return;
    answered.current = true;
    door(undefined);
    setPicked(x);
    at.set(t.get());
    const ok = x === word;
    if (x) (ok ? feel.yay : feel.oops)();
    later.current = [
      setTimeout(() => {
        play('boom', 0.35);
        buzz('heavy');
        if (ok) burst({ kind: 'confetti' });
      }, 900),
      // From here on the page counts anew, as if it had been said 1.9 seconds ago. Both are set to a number: whoever
      // sets a clock and reads it in the same breath still gets the old time on a phone.
      setTimeout(() => {
        t.set(1.2);
        at.set(1.2 - 1.9);
        wait(false);
      }, 1900),
    ];
  }, [at, door, t, wait, word]);
  useEffect(() => {
    if (!live || !guess) return;
    answered.current = false;
    setPicked(undefined);
    at.set(NEVER);
    wait(true);
    // A tap beside the answers shows it first, and does not go past it.
    door(() => pick(''));
    return () => {
      door(undefined);
      later.current.forEach(clearTimeout);
    };
  }, [at, door, guess, live, pick, wait]);
  // By the clock of the page: a finger that holds everything also holds the question.
  useAnimatedReaction(() => t.get() > 16 && at.get() === NEVER, (due, was) => {
    if (due && !was) scheduleOnRN(pick, '');
  });
  const seen = useDerivedValue(() => at.get() + (guess ? 0.85 : 0));
  const box = useMemo(() => ({ x: w * 0.1, y: h * 0.42, w: w * 0.8, h: h * 0.14 }), [h, w]);
  const outline = useOutline(canCut(word) ? word : '', box);
  const rolls = useDerivedValue(() => lands(t.get(), seen.get(), 8, 6));
  const ribbon = useAnimatedStyle(() => ({ opacity: rolls.get() > 0 ? 1 : 0, transform: [{ rotate: '-4deg' }, { scaleX: Math.max(0.001, rolls.get()) }] }));
  const asked = useDerivedValue(() => seg(t.get(), seen.get() - 0.4, 0.3));
  const asks = useAnimatedStyle(() => ({ opacity: 1 - asked.get(), transform: [{ translateY: -40 * asked.get() }] }));
  const told = useDerivedValue(() => out(seg(t.get(), seen.get() + 1.1, 0.5)));
  const says = useAnimatedStyle(() => ({ opacity: told.get(), transform: [{ translateY: (1 - told.get()) * 20 }] }));
  // The seam begins when the ribbon is there.
  const from = useDerivedValue(() => Math.max(-1, t.get() - seen.get()));
  const route = useMemo(() => routeOf([[-0.02, 0.62], [0.2, 0.655], [0.5, 0.63], [0.8, 0.6], [1.02, 0.62]], w, h), [h, w]);
  const times = !n[0] ? `${them.name} wrote it ${many(n[1], 'time')}.` : !n[1] ? `You wrote it ${many(n[0], 'time')}.` : `You wrote it ${many(n[0], 'time')},\n${them.name} ${many(n[1], 'time')}.`;
  return (
    <>
      {canCut(word) ? <View style={s.whole}><Drawn width={w} height={h} density={1.4}><Runs t={t} at={seen} word={word} w={w} h={h} /></Drawn></View> : <TextRuns t={t} at={seen} word={word} w={w} h={h} />}
      {guess ? (
        <Animated.View style={[s.asks, { top: top + 40 }, asks]}>
          <Words t={t} at={0.4} kind="h1" color={CREAM}>{both ? 'One word belonged\nto you both.' : 'One word was\nalways there.'}</Words>
          <Soft t={t} at={0.95} style={s.under}><Ink center color="#F9D3C6">Which one was it?</Ink></Soft>
        </Animated.View>
      ) : null}
      {guess ? (
        <View style={[s.choices, { top: h * 0.38 }]}>
          {choices.map((c, i) => <Choice key={c} t={t} i={i} text={c} gone={at} right={c === word} picked={c === picked} onPick={() => pick(c)} w={w} />)}
        </View>
      ) : null}
      <Animated.View style={[s.ribbon, { top: box.y - 26, height: box.h + 52 }, ribbon]}>
        <View style={s.whole}><Fibre card strength={0.9} /></View>
        {outline ? null : <Ink kind="huge" center color="#B0223C" numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={1} style={s.big}>{word}</Ink>}
      </Animated.View>
      <View style={s.whole}>
        <Drawn width={w} height={h}>
          {outline ? <Group origin={{ x: w / 2, y: h / 2 }} transform={LEAN}><Felt text={outline} t={from} at={0.25} dur={0.9} color="#B0223C" seam="#7E1429" shade="rgba(60,16,10,0.22)" /></Group> : null}
          <Running route={route} t={from} leave={leave} at={0.4} dur={1.6} color="#FFE1A0" />
        </Drawn>
      </View>
      <Animated.View style={[s.asks, { top: h * 0.7 }, says]}>
        <Ink kind="h2" center color={CREAM}>{times}</Ink>
      </Animated.View>
    </>
  );
}

/* --------------------------------------------------------------- kisses */

/** A line of waves as wide as the page and one wave more, and all the water below it. */
const wave = (w: number, a: number, long: number, deep: number) => {
  let d = 'M0 0';
  for (let x = 0; x < w + long; x += long) d += `q${long / 4} ${-a} ${long / 2} 0t${long / 2} 0`;
  return Skia.Path.MakeFromSVGString(`${d}V${deep}H0Z`)!;
};
function Waves({ t, w, h, y, colour, speed, a, long }: { t: Clock; w: number; h: number; y: number; colour: string; speed: number; a: number; long: number }) {
  const path = useMemo(() => wave(w + long, a, long, h), [a, h, long, w]);
  const move = useDerivedValue(() => [{ translateX: ((((t.get() * speed) % long) + long) % long) - long }, { translateY: y + (1 - out(seg(t.get(), 0.05, 0.8))) * 80 + Math.sin(t.get() * 0.9 + y) * 2.5 }]);
  return <Group transform={move}><SkPathView path={path} color={colour} /></Group>;
}
function Swimmer({ t, x, y, size, face, phase, flip }: { t: Clock; x: number; y: number; size: number; face: Cast; phase: number; flip?: boolean }) {
  const image = useSkImage(usePortrait(face, size));
  const bob = useDerivedValue(() => {
    const now = t.get();
    const p = lands(now, 0.35 + phase * 0.08, 6, 4.6);
    return [{ translateX: x }, { translateY: y + (1 - p) * size * 0.9 + Math.sin(now * 1.5 + phase) * 5 }, { rotate: Math.sin(now * 1.1 + phase * 2) * 0.052 }, { scaleX: flip ? -1 : 1 }];
  });
  return <Group transform={bob}><SkImageView image={image} x={-size / 2} y={-size * 0.52} width={size} height={size} fit="contain" /></Group>;
}
/** They fly from one to the other, and never two in the same way. */
function Flying({ t, n, image, size, from, to, y, h }: { t: Clock; n: number; image: SkImage | null; size: number; from: number; to: number; y: number; h: number }) {
  const paint = useMemo(() => Skia.Paint(), []);
  const flying = Math.min(9, Math.max(2, n));
  const picture = useDerivedValue(() => {
    const now = t.get();
    return createPicture((c) => {
      if (!image) return;
      const iw = image.width();
      const ih = image.height();
      for (let i = 0; i < flying; i++) {
        const x = now * 0.36 + i / flying - 0.35;
        // With only a few of them, each one flies once.
        if (x < 0 || (n < 9 && x > 1)) continue;
        const u = x % 1;
        const back = i % 2;
        const x0 = back ? to - size * 0.16 : from + size * 0.16;
        const x1 = back ? from + size * 0.2 : to - size * 0.2;
        const pop = Math.min(1, u * 7) * Math.min(1, (1 - u) * 9);
        const k = ((size * (0.27 + 0.1 * chance(i))) / iw) * pop;
        paint.setAlphaf(Math.min(1, pop * 1.4));
        c.save();
        c.translate(mix(x0, x1, u), y - 4 * h * (0.1 + 0.12 * chance(i + 4)) * u * (1 - u));
        c.rotate((back ? -1 : 1) * mix(-24, 26, u) + Math.sin(now * 5 + i) * 6, 0, 0);
        c.scale(k, k);
        c.drawImage(image, -iw / 2, -ih / 2, paint);
        c.restore();
      }
    });
  });
  return <Picture picture={picture} />;
}

export function Kisses({ t, leave, w, h, top, y, me, them }: SceneProps & { y: Year; me: Someone; them: Someone }) {
  const sum = (k: string) => (y.touches[k as 'kiss']?.[0] ?? 0) + (y.touches[k as 'kiss']?.[1] ?? 0);
  // Without a single kiss it is about whatever came most often.
  const all = TOUCHES.map((k) => ({ ...k, n: sum(k.id) })).filter((k) => k.n).sort((a, b) => Number(b.id === 'kiss') - Number(a.id === 'kiss') || b.n - a.n);
  const main = all[0];
  const rest = all.slice(1, 5);
  const image = useImage(KEEP[main.keep].day);
  const box = useMemo(() => ({ x: 40, y: top + 16, w: w - 80, h: Math.min(128, h * 0.15) }), [h, top, w]);
  const number = useOutline(main.n.toLocaleString('en'), box);
  const water = h * 0.79;
  const size = Math.min(w * 0.47, 220);
  const [ax, bx, ay] = [w * 0.23, w * 0.77, water - size * 0.32];
  const faces = useMemo((): [Cast, Cast] => [{ ...me.look, eyes: 'happy', mouth: 'kiss', blush: 2 }, { ...them.look, eyes: 'happy', mouth: 'kiss', blush: 2 }], [me.look, them.look]);
  const route = useMemo(() => routeOf([[-0.02, 0.9], [0.2, 0.885], [0.5, 0.9], [0.8, 0.885], [1.02, 0.9]], w, h), [h, w]);
  const words = { kiss: ['kiss flew over the water', 'kisses flew over the water'], hug: ['hug went over the water', 'hugs went over the water'] }[main.id as 'kiss'] ?? [`time ${main.says}`, `times ${main.says}`];
  const n = y.touches[main.id] ?? [0, 0];
  return (
    <>
      <View style={s.whole}>
        <Drawn width={w} height={box.y + box.h + 12}>{number ? <Felt text={number} t={t} at={0.4} color="#B0223C" seam="#FFF3DF" /> : null}</Drawn>
      </View>
      <Strip w={w} y={h * 0.4} high={h * 0.6} density={1.7}>
        <Waves t={t} w={w} h={h} y={water - 22} colour="#8FBBC6" speed={-16} a={11} long={110} />
        <Swimmer t={t} x={ax} y={ay} size={size} face={faces[0]} phase={0} />
        <Swimmer t={t} x={bx} y={ay} size={size} face={faces[1]} phase={1.7} flip />
        <Waves t={t} w={w} h={h} y={water + 14} colour="#5E9DAF" speed={22} a={12} long={140} />
        <Flying t={t} n={main.n} image={image} size={size} from={ax} to={bx} y={ay - size * 0.02} h={h} />
        <Running route={route} t={t} leave={leave} color="#FFF3DF" at={0.6} dur={2.4} />
      </Strip>
      <Placed y={box.y + box.h + 14}>
        <Words t={t} at={1.3} kind="h1" color="#6A1B2A">{main.n === 1 ? words[0] : words[1]}</Words>
        {/* Nobody is told that they gave none. */}
        <Soft t={t} at={2.2} style={s.under}><Ink center color="#85313C">{!n[0] ? `All of them from ${them.name}.` : !n[1] ? 'All of them from you.' : `${n[0].toLocaleString('en')} from you, ${n[1].toLocaleString('en')} from ${them.name}.`}</Ink></Soft>
      </Placed>
      <Placed y={h * 0.915} style={s.others}>
        {rest.map((k, i) => (
          <Soft key={k.id} t={t} at={3 + i * 0.16} dy={40} style={s.other}>
            <Keep name={k.keep} size={48} />
            <Ink kind="bold" color={CREAM}>{k.n.toLocaleString('en')}</Ink>
          </Soft>
        ))}
      </Placed>
    </>
  );
}

/* --------------------------------------------------------------- photos */

/** A print on a peg. It is put together once, and then only swings. */
function Pegged({ t, at, x, y, w, i, photo }: { t: Clock; at: number; x: number; y: number; w: number; i: number; photo: Photo }) {
  const kept = usePicture(photo.blob);
  const source = kept ?? (photo.tiny ? { uri: photo.tiny } : undefined);
  const image = useSkImage(typeof source === 'object' ? source.uri : source);
  const print = useMemo(() => {
    const ratio = Math.max(0.74, Math.min(1.45, photo.w / photo.h || 1));
    const m = w * 0.06;
    const ih = (w - 2 * m) / ratio;
    const high = ih + m + w * 0.17;
    const paint = (c: string, a = 1) => {
      const p = Skia.Paint();
      p.setAntiAlias(true);
      p.setColor(Skia.Color(c));
      p.setAlphaf(a);
      return p;
    };
    const rect = (c: SkCanvas, rx: number, ry: number, rw: number, rh: number, r: number, p: SkPaint) => c.drawRRect(Skia.RRectXY(Skia.XYWHRect(rx, ry, rw, rh), r, r), p);
    return createPicture((c) => {
      for (const [d, alpha] of [[9, 0.05], [6, 0.07], [3, 0.1]]) rect(c, -w / 2 - d * 0.3, d * 0.9, w + d * 0.6, high + d * 0.5, 3, paint('#1E2A14', alpha));
      rect(c, -w / 2, 0, w, high, 1.5, paint('#FFFDF7'));
      if (image) {
        // As much of it as fits into the frame, from the middle.
        const k = Math.max((w - 2 * m) / image.width(), ih / image.height());
        const [sw, sh] = [(w - 2 * m) / k, ih / k];
        c.drawImageRectOptions(image, Skia.XYWHRect((image.width() - sw) / 2, (image.height() - sh) / 2, sw, sh), Skia.XYWHRect(-w / 2 + m, m, w - 2 * m, ih), FilterMode.Linear, MipmapMode.Linear);
      } else rect(c, -w / 2 + m, m, w - 2 * m, ih, 0, paint('#D9CDB8'));
      rect(c, -4.5, -13, 4, 29, 1.6, paint('#D8B081'));
      rect(c, 0.5, -13, 4, 29, 1.6, paint('#C2935F'));
      rect(c, -6, -3, 12, 3.2, 1.4, paint('#9AA5AD'));
    });
  }, [image, photo.h, photo.w, w]);
  const swing = useDerivedValue(() => {
    const now = t.get();
    const z = Math.max(0, now - at);
    // Before its time it is not in the picture at all.
    return [{ translateX: x }, { translateY: z ? y - 3 + (1 - lands(now, at, 7, 5.4)) * -240 : -2000 }, { rotate: ((17 * Math.exp(-1.5 * z) * Math.sin(5.4 * z + i) + 1.7 * Math.sin(now * 1.25 + i * 1.9)) * Math.PI) / 180 }];
  });
  return <Group transform={swing}><Picture picture={print} /></Group>;
}

export function Photos({ t, leave, w, h, top, y }: SceneProps & { y: Year }) {
  const list = y.photos.slice(0, 5);
  const [end, measure] = useEnd(top + 140);
  const a = Math.max(h * 0.32, end + 30);
  const b = a + h * 0.32;
  const route = useMemo(() => routeOf([[-0.02, a / h - 0.012], [0.25, a / h + 0.02], [0.5, a / h + 0.028], [0.75, a / h + 0.02], [1.02, a / h - 0.012]], w, h), [a, h, w]);
  const second = useMemo(() => Skia.Path.MakeFromSVGString(`M-4 ${b - 6}Q${w / 2} ${b + h * 0.06} ${w + 4} ${b - 6}`)!, [b, h, w]);
  const sag = (x: number, base: number) => base + h * 0.028 * Math.sin(Math.PI * Math.max(0, Math.min(1, x / w)));
  // Two above and three below, or fewer and larger.
  const upper = list.length < 3 ? list : list.slice(0, 2);
  const lower = list.slice(upper.length);
  const wide = [0, 0.58, 0.41][upper.length] * w;
  const small = [0, 0.44, 0.36, 0.285][lower.length] * w;
  return (
    <>
      <Strip w={w} y={a - h * 0.06} high={h - a + h * 0.06} density={1.8}>
        {lower.length ? <SkPathView path={second} style="stroke" strokeWidth={2.2} color="rgba(91,70,50,0.75)" /> : null}
        <Running route={route} t={t} leave={leave} at={0.2} dur={1.5} stop={0.97} color="#B0223C" />
        {upper.map((p, i) => {
          const x = w * (upper.length === 1 ? 0.5 : [0.26, 0.74][i]);
          return <Pegged key={p.blob} t={t} at={0.95 + i * 0.22} x={x} y={sag(x, a)} w={wide} i={i} photo={p} />;
        })}
        {lower.map((p, i) => {
          const x = w * (lower.length === 1 ? 0.5 : lower.length === 2 ? [0.28, 0.72][i] : [0.18, 0.5, 0.82][i]);
          return <Pegged key={p.blob} t={t} at={1.6 + i * 0.2} x={x} y={sag(x, b)} w={small} i={i + 2} photo={p} />;
        })}
      </Strip>
      <Placed y={top + 6} onLayout={measure}>
        <Rolling t={t} at={0.4} n={y.prints} size={84} color="#22331B" w={w * 0.6} />
        <Words t={t} at={0.9} kind="h1" color="#22331B" size={Math.min(TYPE.h1.fontSize!, (w - 52) / 12.9)}>{y.prints === 1 ? 'photo' : y.prints > list.length ? 'photos. These are some.' : 'photos'}</Words>
      </Placed>
    </>
  );
}

const s = StyleSheet.create({
  whole: { ...StyleSheet.absoluteFill, pointerEvents: 'none' },
  under: { marginTop: 8, paddingHorizontal: 12 },
  asks: { position: 'absolute', left: 24, right: 24, pointerEvents: 'none' },
  choices: { position: 'absolute', left: 44, right: 44, gap: 20, pointerEvents: 'box-none' },
  choice: { backgroundColor: '#FFF6E6', borderRadius: 3, paddingVertical: 15, paddingHorizontal: 18, boxShadow: '0px 8px 18px rgba(50,6,14,0.34), 0px 2px 3px rgba(50,6,14,0.3)', overflow: 'hidden' },
  pressed: { opacity: 0.86 },
  ribbon: { position: 'absolute', left: -30, right: -30, backgroundColor: '#FFF6E6', justifyContent: 'center', boxShadow: '0px 12px 26px rgba(40,4,12,0.4)', overflow: 'hidden', pointerEvents: 'none' },
  big: { fontSize: 84, lineHeight: 96, paddingHorizontal: 60 },
  others: { flexDirection: 'row', justifyContent: 'center', gap: 16 },
  other: { flexDirection: 'row', alignItems: 'center', gap: 3 },
});
