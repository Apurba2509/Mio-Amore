/** Games, moods, the small things, midnight in the harbour, and the poster. */
import { Group, Path as SkPathView, Skia } from '@shopify/react-native-skia';
import { Image } from 'expo-image';
import * as Sharing from 'expo-sharing';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedReaction, useAnimatedStyle, useDerivedValue, useSharedValue } from 'react-native-reanimated';
import Svg, { Defs, LinearGradient, Path, RadialGradient, Rect, Stop } from 'react-native-svg';
import { scheduleOnRN } from 'react-native-worklets';

import { gameOf, type GameId } from '@/content/games';
import { moodOf } from '@/content/moods';
import { type Someone, store } from '@/data';
import { FACES } from '@/features/home/casting';
import { WriteSheet } from '@/features/memories/Letters';
import { countMoments } from '@/features/moments';
import { Cover as BoxCover } from '@/features/together/Covers';
import { buzz, feel, play } from '@/feel';
import type { Year } from '@/lib/year';
import type { KeepName } from '@/paper/keep';
import { Fibre, Ink, Keep, Label, Stitched } from '@/paper/kit';
import { sheet, slip } from '@/paper/Over';
import { Portrait } from '@/paper/portrait';
import { useSceneClock } from '@/scene/clock';
import { Drawn } from '@/scene/Drawn';
import { GOLD, type Rocket } from '@/scene/Fireworks';
import { bayLevel } from '@/scene/harbour';
import { lightAt } from '@/scene/light';
import { useStillTilt, World } from '@/scene/World';
import { TYPE } from '@/theme';

import { HIGH, makePoster, WIDE } from './poster';
import { Placed, Soft, Strip, useEnd } from './scenes1';
import type { SceneProps } from './Show';
import { routeOf, Running } from './thread';
import { type Clock, inOut, lands, out, outExpo, seg, useLands, useSeg, useWhile } from './time';
import { Rolling, Words } from './type';

const CREAM = '#FFF6E6';

/* ---------------------------------------------------------------- games */

const CROWN = 'M4 40L0 8L16 23L30 0L44 23L60 8L56 40Q30 46 4 40Z';

function Step({ t, x, w, base, high, wins, best, who, name, dye, any }: { t: Clock; x: number; w: number; base: number; high: number; wins: number; /** Wears the crown, alone or together. */ best: boolean; who: Someone; name: string; dye: string; any: boolean }) {
  const size = w * 1.02;
  const rises = useLands(t, 0.9 + (x > 200 ? 0.18 : 0), 6.5, 5.2);
  const up = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - rises.get()) * (high + size + 40) }] }));
  // Whoever wears the crown hops for joy, and then has to catch some breath.
  const joy = useWhile(t, 3.1, best ? 2.42 : 0);
  const hop = useAnimatedStyle(() => {
    const z = joy.get();
    return { transform: [{ translateY: -Math.abs(Math.sin(z * 5.2)) * 26 * Math.exp(-0.62 * z) * Math.min(1, (2.42 - z) * 3) }, { rotate: `${Math.sin(z * 2.6) * 3}deg` }] };
  });
  const drops = useLands(t, 2.55, 10, 6.5);
  const crown = useAnimatedStyle(() => {
    const p = drops.get();
    return { opacity: Math.min(1, Math.max(0, p * 3)), transform: [{ translateY: (1 - p) * -210 }, { rotate: `${-7 + (1 - p) * 46}deg` }] };
  });
  return (
    <Animated.View style={[s.at, { left: x - w / 2, top: base - high - size * 0.92, width: w, height: high + size * 0.92 }, up]}>
      <Animated.View style={[{ alignItems: 'center', height: size * 0.92 }, hop]}>
        <Portrait cast={{ ...who.look, eyes: best ? 'sparkle' : 'happy', mouth: best ? 'open' : 'w', blush: 1 }} size={size} />
        {best ? (
          <Animated.View style={[s.crown, { left: w / 2 - w * 0.2, top: -w * 0.07 }, crown]}>
            <Svg width={w * 0.4} height={w * 0.31} viewBox="-2 -2 64 50">
              <Path d={CROWN} fill="#7A4A12" fillOpacity={0.35} transform="translate(1.5 3)" />
              <Path d={CROWN} fill="#F4C64F" />
              <Path d="M7 36Q30 41.5 53 36" stroke="#FFF3CF" strokeWidth={2} strokeDasharray="4 3" strokeLinecap="round" fill="none" />
            </Svg>
          </Animated.View>
        ) : null}
      </Animated.View>
      <View style={[s.step, { height: high }]}>
        <View style={s.whole}><Fibre card strength={0.9} /></View>
        <View style={s.board} />
        <View style={[s.band, { backgroundColor: dye }]} />
        {any ? <Rolling t={t} at={1.5} n={wins} size={Math.min(64, high * 0.42)} color={CREAM} w={w - 20} /> : null}
        <Ink kind="h3" center color="#FFE9C9" numberOfLines={1}>{name}</Ink>
      </View>
    </Animated.View>
  );
}

export function Games({ t, leave, w, h, top, bottom, y, me, them, dyes }: SceneProps & { y: Year; me: Someone; them: Someone; dyes: [string, string] }) {
  const [a, b] = y.games.won;
  const most = Math.max(1, a, b);
  const g = y.games.most && gameOf(y.games.most.g);
  const [end, measure] = useEnd(top + 250);
  // A step, whoever stands on it, and a crown: all of that below the thread.
  const room = Math.max(h * 0.18, Math.min(h * 0.28, h - bottom + 30 - end - 64 - w * 0.36));
  const high = (n: number) => room * (0.46 + 0.54 * (n / most));
  const route = useMemo(() => routeOf([[-0.02, 18], [0.2, 38], [0.5, 26], [0.8, 42], [1.02, 18]].map(([p, q]) => [p, (end + q) / h]), w, h), [end, h, w]);
  const comes = useLands(t, 1, 8, 5.4);
  const box = useAnimatedStyle(() => {
    const p = comes.get();
    return { opacity: Math.min(1, Math.max(0, p * 3)), transform: [{ translateX: (1 - p) * -w * 0.5 }, { rotate: `${-4 + (1 - p) * -60}deg` }] };
  });
  return (
    <>
      <Strip w={w} y={end} high={70}><Running route={route} t={t} leave={leave} color="#8E2036" /></Strip>
      <Step t={t} x={w * 0.28} w={w * 0.36} base={h - bottom + 30} high={high(a)} wins={a} best={a >= b && a > 0} who={me} name="You" dye={dyes[0]} any={a + b > 0} />
      <Step t={t} x={w * 0.72} w={w * 0.36} base={h - bottom + 30} high={high(b)} wins={b} best={b >= a && b > 0} who={them} name={them.name} dye={dyes[1]} any={a + b > 0} />
      <Placed y={top + 10} onLayout={measure}>
        <Rolling t={t} at={0.45} n={y.games.n} size={96} color="#43200A" w={w - 60} />
        <Words t={t} at={0.95} kind="h1" color="#43200A">{y.games.n === 1 ? 'game' : 'games'}</Words>
        {g && y.games.n > 1 ? (
          <View style={s.often}>
            <Animated.View style={[s.box, box]}>
              <View style={s.whole}><Fibre card strength={0.8} /></View>
              <BoxCover id={g.id as GameId} size={66} />
            </Animated.View>
            <Soft t={t} at={1.35}>
              <Ink kind="small" color="#6B3A14">Most often</Ink>
              <Ink kind="h2" color="#43200A">{g.name}</Ink>
            </Soft>
          </View>
        ) : null}
      </Placed>
      {a && a === b ? <Placed y={end + 58}><Soft t={t} at={3.4}><Ink center color="#6B3A14">And nobody is better than the other one.</Ink></Soft></Placed> : null}
    </>
  );
}

/* ---------------------------------------------------------------- moods */

const REEL = ['happy', 'silly', 'sleepy', 'excited', 'hungry', 'shy', 'calm', 'cozy'];

/** Faces run past like on a slot machine, and stop at the one that was there most often. */
function Reel({ t, at, dur, who, mood, size, live }: { t: Clock; at: number; dur: number; who: Someone; mood: string; size: number; live: boolean }) {
  const list = useMemo(() => [...REEL.filter((m) => m !== mood).slice(0, 7), mood], [mood]);
  const n = list.length - 1;
  const u = useSeg(t, at, dur);
  const run = useAnimatedStyle(() => {
    const p = u.get();
    // It runs a little too far and falls back into its place.
    const q = p >= 1 ? 1 : outExpo(p * 0.94) + 0.035 * Math.sin(Math.min(1, p * 1.05) * Math.PI) * p ** 5;
    return { transform: [{ translateY: -q * n * size }] };
  });
  const tick = useCallback(() => {
    buzz('tick');
    play('tap', 0.16);
  }, []);
  useAnimatedReaction(() => Math.round(outExpo(u.get() * 0.94) * n * 2), (now, was) => {
    if (live && was !== null && now !== was && now > 0) scheduleOnRN(tick);
  });
  return (
    // Inside its frame exactly as high as one face, or the feet of the one before would show.
    <View style={[s.window, { width: size + 12, height: size + 10 }]}>
      <Animated.View style={run}>
        {list.map((m) => (
          <View key={m} style={{ height: size, alignItems: 'center' }}>
            <Portrait cast={{ ...who.look, ...FACES[m] }} size={size} />
          </View>
        ))}
      </Animated.View>
      <View style={s.glass} />
    </View>
  );
}

export function Moods({ t, leave, w, h, top, live, y, me, them }: SceneProps & { y: Year; me: Someone; them: Someone }) {
  const [mine, theirs] = y.moods.map((m) => moodOf(m));
  const one = !mine || !theirs;
  const size = Math.min(one ? w * 0.62 : w * 0.41, h * 0.26);
  const rays = useMemo(() => Skia.Path.MakeFromSVGString(Array.from({ length: 14 }, (_, i) => {
    const [a, b] = [(i / 14) * Math.PI * 2, ((i + 0.5) / 14) * Math.PI * 2];
    return `M0 0L${1200 * Math.cos(a)} ${1200 * Math.sin(a)}L${1200 * Math.cos(b)} ${1200 * Math.sin(b)}Z`;
  }).join(''))!, []);
  const mid = h * 0.46;
  const turn = useDerivedValue(() => [{ translateX: w / 2 }, { translateY: mid }, { rotate: t.get() * 0.1 }]);
  const glow = useDerivedValue(() => seg(t.get(), 0.1, 0.8));
  const route = useMemo(() => routeOf([[-0.02, 0.77], [0.2, 0.8], [0.5, 0.78], [0.8, 0.8], [1.02, 0.77]], w, h), [h, w]);
  const all = [mine && { who: me, m: y.moods[0]!, name: 'You', label: mine.label, at: 0.7, dur: 2.3 }, theirs && { who: them, m: y.moods[1]!, name: them.name, label: theirs.label, at: 0.9, dur: 3.1 }].filter((x) => !!x);
  return (
    <>
      <View style={s.whole}>
        <Drawn width={w} height={h} density={1.3}>
          <Group transform={turn} opacity={glow}><SkPathView path={rays} color="rgba(255,246,224,0.1)" /></Group>
          <Running route={route} t={t} leave={leave} color="#F6B7A8" />
        </Drawn>
      </View>
      <Placed y={top + 34}>
        <Words t={t} at={0.35} kind="h1" color={CREAM}>{'How you felt\nmost often'}</Words>
      </Placed>
      <View style={[s.reels, { top: mid - size / 2 - 6 }]}>
        {all.map((x) => (
          <View key={x.name} style={s.reel}>
            <Reel t={t} at={x.at} dur={x.dur} who={x.who} mood={x.m} size={size} live={live} />
            <Soft t={t} at={0.6}><Ink kind="bold" center color="#CFE4D8">{x.name}</Ink></Soft>
            <Words t={t} at={x.at + x.dur - 0.15} kind="h1" color="#FFD98A" size={x.label.length > 9 ? 23 : 30}>{x.label}</Words>
          </View>
        ))}
      </View>
    </>
  );
}

/* ----------------------------------------------------- the small things */

function Dropped({ t, at, x, y, name, size, tilt }: { t: Clock; at: number; x: number; y: number; name: KeepName; size: number; tilt: number }) {
  const since = useWhile(t, at, 1.1);
  const a = useAnimatedStyle(() => {
    const z = since.get();
    // Falls, and bounces twice.
    const f = z < 0.42 ? 1 - (z / 0.42) ** 2 : z < 0.78 ? 0.2 * (1 - (2 * ((z - 0.42) / 0.36) - 1) ** 2) : z < 1 ? 0.06 * (1 - (2 * ((z - 0.78) / 0.22) - 1) ** 2) : 0;
    return { opacity: z > 0 ? 1 : 0, transform: [{ translateY: -f * (y + size) }, { rotate: `${tilt + (z < 0.42 ? (1 - z / 0.42) * 70 : 0)}deg` }] };
  });
  return <Animated.View style={[s.at, { left: x, top: y }, a]}><Keep name={name} size={size} /></Animated.View>;
}

export function Small({ t, leave, w, h, top, bottom, y }: SceneProps & { y: Year }) {
  const letters = y.letters[0] + y.letters[1];
  const list = [
    letters && { n: letters, keep: 'letter' as KeepName, words: letters === 1 ? 'letter' : 'letters' },
    y.answers && { n: y.answers, keep: 'bottle' as KeepName, words: `${y.answers === 1 ? 'question' : 'questions'}\nyou both answered` },
    y.wishes && { n: y.wishes, keep: 'proud' as KeepName, words: `${y.wishes === 1 ? 'wish' : 'wishes'}\nthat came true` },
  ].filter((x) => !!x);
  const [end, measure] = useEnd(top + 60);
  const from = end + 40;
  const room = (h - from - bottom - 30) / list.length;
  const size = Math.min(w * 0.42, room * 0.86);
  const route = useMemo(() => routeOf([[-0.02, 18], [0.3, 30], [0.6, 12], [1.02, 26]].map(([p, q]) => [p, (end + q) / h]), w, h), [end, h, w]);
  return (
    <>
      <Strip w={w} y={end - 6} high={54}><Running route={route} t={t} leave={leave} /></Strip>
      <Placed y={top + 18} onLayout={measure}><Words t={t} at={0.35} kind="h1" color="#1C3F50">And also</Words></Placed>
      {list.map((x, i) => {
        const right = i % 2 === 1;
        const at = 0.75 + i * 0.75;
        const yy = from + i * room + (room - size) / 2;
        return (
          <View key={x.keep} style={s.whole}>
            <Dropped t={t} at={at} x={right ? w - size - 26 : 26} y={yy} name={x.keep} size={size} tilt={right ? 6 : -7} />
            <View style={[s.at, s.side, { top: from + i * room, height: room, left: right ? 24 : size + 38, right: right ? size + 38 : 24, alignItems: right ? 'flex-end' : 'flex-start' }]}>
              <Rolling t={t} at={at + 0.4} n={x.n} size={Math.min(74, room * 0.36)} color="#1C3F50" dur={1.2} w={w - size - 80} side={right ? 'right' : 'left'} />
              <Words t={t} at={at + 0.6} kind="h2" color="#1C3F50" size={Math.min(TYPE.h2.fontSize!, room * 0.12)} side={right ? 'right' : 'left'}>{x.words}</Words>
            </View>
          </View>
        );
      })}
    </>
  );
}

/* --------------------------------------------------------------- finale */

const NIGHT = lightAt(23.4, { rise: 6.2, set: 17.1 });
const SHOTS = [[0.24, 0.36, 1, 0, 1.15], [0.76, 0.3, 1, 1, 1.15], [0.5, 0.52, 1, 2, 1.35], [0.16, 0.6, 0, 1, 0.9], [0.84, 0.56, 3, 0, 1], [0.36, 0.4, 2, 2, 0.95], [0.66, 0.44, 0, 0, 1.05], [0.5, 0.3, 3, 1, 1.1], [0.2, 0.34, 0, 2, 1], [0.8, 0.38, 1, 0, 1], [0.44, 0.5, 0, 1, 1.1], [0.6, 0.34, 1, 2, 1.5]] as const;

export function Finale({ t, leave, w, h, top, bottom, live, y, me, them, shoots, over, wrote }: SceneProps & { y: Year; me: Someone; them: Someone; /** Whose rocket has which colour. */ shoots: [number, number]; over: boolean; wrote: boolean }) {
  const level = useMemo(() => Math.max(4, bayLevel(countMoments(store))), []);
  const tilt = useStillTilt();
  // The sea sleeps until it is its turn, and again when the poster hangs in front of it.
  const time = useSceneClock(() => {
    'worklet';
    return t.get() === 0 || leave.get() >= 1;
  });
  const gap = useSharedValue(0);
  const reach = useDerivedValue(() => inOut(seg(t.get(), 0.9, 1.1)));
  const still = useSharedValue(0);
  const pokes = useSharedValue<number[]>(Array(16).fill(0));
  const rockets = useSharedValue<Rocket[]>([]);
  // As high as Home, and below it the night goes on.
  const sh = Math.round(Math.min(h, w * 1.86));
  useEffect(() => {
    if (!live) return;
    const all: Rocket[] = [];
    const fs = SHOTS.map(([x, yy, shape, whose, big], i) => setTimeout(() => {
      all.push({ t0: Date.now(), x, y: yy, shape, c: whose === 2 ? GOLD : shoots[whose], seed: 40 + i * 7, big });
      rockets.set(all.slice(-7));
      play('rocket', 0.14);
      setTimeout(() => {
        play('boom', 0.26);
        buzz('tick');
      }, 920);
    }, 900 + i * 720));
    return () => {
      fs.forEach(clearTimeout);
      rockets.set([]);
    };
  }, [live, rockets, shoots]);
  const next = y.year + 1;
  const near = useSeg(t, 0, 2.6);
  const zoom = useAnimatedStyle(() => ({ transform: [{ scale: 1.16 - 0.16 * out(near.get()) }] }));
  return (
    <>
      <Animated.View style={[s.at, { left: 0, top: 0 }, zoom]}>
        <World width={w} height={sh} level={level} light={NIGHT} time={time} tilt={tilt} me={{ ...me.look, eyes: 'happy', mouth: 'smile', blush: 2 }} them={{ ...them.look, eyes: 'happy', mouth: 'w', blush: 2 }} gap={gap} reachMe={reach} reachThem={reach} hopMe={still} hopThem={still} pokes={pokes} rockets={rockets} />
        {/* The water gets deeper and deeper, down to the end of the page. */}
        <Svg width={w} height={h - sh + 170} style={[s.at, { left: 0, top: sh - 170 }]}>
          <Defs>
            <LinearGradient id="deep" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor="#08202C" stopOpacity={0} />
              <Stop offset={164 / (h - sh + 170)} stopColor="#08202C" stopOpacity={1} />
              <Stop offset="1" stopColor="#061722" stopOpacity={1} />
            </LinearGradient>
          </Defs>
          <Rect width={w} height={h - sh + 170} fill="url(#deep)" />
        </Svg>
      </Animated.View>
      {/* Rockets are brighter than letters, so behind the words the night is a little darker. */}
      <Soft t={t} at={0.5} dy={0} style={[s.at, { left: 0, top: top - 30, pointerEvents: 'none' }]}>
        <Svg width={w} height={250}>
          <Defs>
            <RadialGradient id="hush" cx="50%" cy="50%" rx="50%" ry="50%">
              <Stop offset="0" stopColor="#081A28" stopOpacity={0.72} />
              <Stop offset="0.55" stopColor="#081A28" stopOpacity={0.5} />
              <Stop offset="1" stopColor="#081A28" stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Rect width={w} height={250} fill="url(#hush)" />
        </Svg>
      </Soft>
      <Placed y={top + 30}>
        <Words t={t} at={0.7} kind="h1" color="#FFF1DA" size={34}>{`That was ${y.year}.`}</Words>
        <Words t={t} at={2.6} kind="big" color="#FFE1A0" size={50} style={s.gap}>{over ? `And now ${next}.` : `And ${next}?`}</Words>
      </Placed>
      <View style={[s.foot, { bottom: bottom + 26 }]}>
        <Soft t={t} at={3.6} style={s.lines}>
          <Ink kind="bold" center color="#FFF1DA" style={s.shade}>{over ? 'The next one is being written right now.' : wrote ? `What you wish for is sealed. ${them.name} reads it at midnight.` : `Tell ${them.name} what you wish for.\nIt opens at midnight, when the year turns.`}</Ink>
          {over || wrote ? null : <Label title="Write it down" onPress={() => sheet.open(<WriteSheet midnight={{ day: `${next}-01-01`, year: next }} />)} style={s.mid} />}
        </Soft>
      </View>
    </>
  );
}

/* --------------------------------------------------------------- poster */

export function Poster({ t, w, h, top, bottom, again, y, me, them, onClose, until }: SceneProps & { y: Year; me: Someone; them: Someone; onClose: () => void; /** The year is not over yet: so far it is counted. */ until?: string }) {
  const [uri, setUri] = useState<string>();
  const busy = useRef(false);
  useEffect(() => {
    let on = true;
    makePoster(y, me, them).then((u) => on && setUri(u), () => {});
    return () => {
      on = false;
    };
    // Painted once: nobody changes their name while they look at it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const room = h - top - bottom - 176;
  const pw = Math.min(w * 0.76, (room * WIDE) / HIGH);
  const ph = (pw * HIGH) / WIDE;
  // It swings on its nail for a while, and then hangs still.
  const swings = useWhile(t, 0.3, 7);
  const hang = useAnimatedStyle(() => {
    const x = swings.get();
    const q = lands(x, 0, 6.5, 4.8);
    const less = Math.max(0, 1 - x / 7) ** 1.4;
    return { transform: [{ perspective: 1000 }, { translateY: (1 - q) * -h * 0.8 }, { rotateY: `${Math.sin(x * 1.5) * 9 * less}deg` }, { rotateX: `${Math.sin(x * 1.1 + 1) * 4 * less}deg` }, { rotate: `${(1 - q) * 13 - 1}deg` }] };
  });
  const gleam = useDerivedValue(() => Math.min(1, ((t.get() + 1.4) % 5) / 1.5));
  const shine = useAnimatedStyle(() => ({ transform: [{ translateX: (gleam.get() * 2.2 - 0.9) * pw }, { rotate: '20deg' }] }));
  const share = async () => {
    if (!uri || busy.current) return;
    busy.current = true;
    feel.send();
    try {
      if (!(await Sharing.isAvailableAsync())) return slip({ keep: 'camera', title: 'This phone cannot share it', body: 'Take a screenshot instead.' });
      await Sharing.shareAsync(uri, { mimeType: 'image/jpeg', dialogTitle: `Our ${y.year}` });
    } catch {
      // Closed again without sending it.
    } finally {
      busy.current = false;
    }
  };
  return (
    <>
      <View style={[s.at, { left: (w - pw) / 2, top: top + 4, width: pw, height: ph }]}>
        <Animated.View style={[s.poster, hang]}>
          {/* Always read afresh: tomorrow it has the same name, and other numbers on it. */}
          {uri ? <Image source={{ uri }} cachePolicy="none" style={StyleSheet.absoluteFill} contentFit="cover" transition={200} accessibilityLabel={`Our ${y.year}, as a picture`} /> : null}
          <Animated.View style={[s.shine, { width: pw * 0.26, height: ph * 1.4, top: -ph * 0.2 }, shine]} />
        </Animated.View>
      </View>
      <View style={[s.foot, { bottom: bottom + 8 }]}>
        <Soft t={t} at={1.2} style={s.lines}>
          <Label title="Share it" onPress={() => void share()} style={s.mid} />
          <View style={s.acts}>
            <Stitched title="Once more" color="#3A1A1C" onPress={again} />
            <Stitched title="Close it" color="#3A1A1C" onPress={onClose} />
          </View>
          <Ink kind="small" center color="#7A5A50">{until ?? 'Only numbers are on it, nothing that you wrote.'}</Ink>
        </Soft>
      </View>
    </>
  );
}

const s = StyleSheet.create({
  whole: { ...StyleSheet.absoluteFill, pointerEvents: 'none' },
  at: { position: 'absolute', pointerEvents: 'none' },
  // Games.
  step: { backgroundColor: '#A8703F', borderTopLeftRadius: 4, borderTopRightRadius: 4, alignItems: 'center', justifyContent: 'center', gap: 2, paddingTop: 8, overflow: 'hidden', boxShadow: '0px -2px 14px rgba(60,26,6,0.3)' },
  board: { position: 'absolute', left: 0, right: 0, top: 0, height: 9, backgroundColor: '#D8B081' },
  band: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 26, opacity: 0.85 },
  crown: { position: 'absolute' },
  often: { marginTop: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 16 },
  box: { width: 82, height: 88, borderRadius: 3, backgroundColor: '#F3D99A', alignItems: 'center', justifyContent: 'center', boxShadow: '0px 6px 14px rgba(60,26,6,0.32)' },
  // Moods.
  reels: { position: 'absolute', left: 0, right: 0, flexDirection: 'row', justifyContent: 'space-evenly', pointerEvents: 'none' },
  reel: { alignItems: 'center', gap: 8 },
  window: { backgroundColor: '#F6E9D2', borderRadius: 8, borderWidth: 5, borderColor: '#E9C77C', overflow: 'hidden', alignItems: 'center', boxShadow: '0px 10px 22px rgba(6,28,22,0.42)' },
  glass: { ...StyleSheet.absoluteFill, boxShadow: 'inset 0px 12px 18px rgba(40,20,8,0.4), inset 0px -12px 18px rgba(40,20,8,0.4)' },
  // Small things.
  side: { justifyContent: 'center' },
  // The end.
  gap: { marginTop: 6 },
  foot: { position: 'absolute', left: 24, right: 24, pointerEvents: 'box-none' },
  lines: { gap: 14 },
  mid: { alignSelf: 'center' },
  shade: { textShadowColor: 'rgba(4,18,28,0.9)', textShadowRadius: 10, textShadowOffset: { width: 0, height: 1 } },
  poster: { flex: 1, borderRadius: 6, overflow: 'hidden', backgroundColor: '#8E2036', boxShadow: '0px 16px 36px rgba(60,20,10,0.42)' },
  shine: { position: 'absolute', backgroundColor: 'rgba(255,244,220,0.12)' },
  acts: { flexDirection: 'row', justifyContent: 'center', gap: 34 },
});
