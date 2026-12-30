/**
 * Right now. Once a day each of you shows the other one what is in front of you, straight from the
 * camera, untidy as it is. Theirs lies under a cloth until yours is there. What was missed is not
 * missed: when the day is over, everything lies open.
 */
import { Image } from 'expo-image';
import { type ComponentRef, memo, type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Path } from 'react-native-svg';

import { blobs, type Someone, store, useDoc, useList, useSession, useToday } from '@/data';
import type { Day, Doc } from '@/data/types';
import { keepPicture, takePhoto, usePicture } from '@/features/photos';
import { feel } from '@/feel';
import { clock, longDate, relativeDay, weekday } from '@/lib/dates';
import { burst } from '@/paper/Burst';
import { Fibre, Ink, Press, rest, Stitched, Tape, usePaper } from '@/paper/kit';
import { lift } from '@/paper/Lift';
import { sheet, slip } from '@/paper/Over';
import { Portrait } from '@/paper/portrait';
import { Roll } from '@/paper/Roll';

/** Width by height of the picture on the print. */
const RATIO = 0.84;
type Glanced = Doc<'glance'>;

/** A print with a white rim. What is on it, is up to the one who lays it down. */
function Frame({ w, tilt, label, words, children, onPress, box }: { w: number; tilt: number; label: string; /** Written on the rim. */ words: string; children: ReactNode; onPress?: () => void; box?: React.RefObject<ComponentRef<typeof View> | null> }) {
  const t = usePaper();
  const m = w * 0.055;
  return (
    <View>
      <View ref={box} collapsable={false}>
        <Press label={label} tilt={tilt} onPress={onPress} style={[{ width: w, backgroundColor: t.photo, padding: m, paddingBottom: 5 }, rest(t, 2), s.print]}>
          <View style={{ width: w - m * 2, height: (w - m * 2) / RATIO, overflow: 'hidden', borderRadius: 1 }}>{children}</View>
          <Ink kind="handSmall" color="#3A2422" center numberOfLines={1} style={s.words}>
            {words}
          </Ink>
        </Press>
      </View>
      <Tape width={66} tilt={tilt - 2} style={{ position: 'absolute', top: -11, left: w / 2 - 34 }} />
    </View>
  );
}

/** Looking through the finder: the corners, and a camera drawn with thread. */
function Finder({ color }: { color: string }) {
  return (
    <Svg width="100%" height="100%" viewBox="0 0 84 100">
      <Path d="M8 22V12Q8 8 12 8H22M62 8H72Q76 8 76 12V22M76 78V88Q76 92 72 92H62M22 92H12Q8 92 8 88V78" stroke={color} strokeWidth={2} strokeDasharray="5 3.4" strokeLinecap="round" fill="none" />
      <Path d="M22 42H30L34 36H50L54 42H62Q65 42 65 45V63Q65 66 62 66H22Q19 66 19 63V45Q19 42 22 42Z" stroke={color} strokeWidth={2.2} strokeDasharray="5 3" strokeLinecap="round" strokeLinejoin="round" fill="none" />
      <Circle cx={42} cy={53.5} r={7.6} stroke={color} strokeWidth={2.2} strokeDasharray="4.4 2.8" strokeLinecap="round" fill="none" />
    </Svg>
  );
}

/** A photo, or only its colours as long as it lies under the cloth. The cloth is pulled away before my eyes. */
function Shown({ g, covered, old }: { g: Glanced; covered: boolean; /** From another day: there is nothing to be curious about. */ old?: boolean }) {
  const { photo } = g.d;
  const source = usePicture(covered ? undefined : photo.blob);
  const [came] = useState(!!old || (!covered && !!source));
  const off = useSharedValue(came ? 1 : 0);
  // Pulled away when there is really something under it.
  const ready = !covered && !!source;
  useEffect(() => {
    if (ready) off.set(withDelay(240, withTiming(1, { duration: 760, easing: Easing.inOut(Easing.cubic) })));
  }, [off, ready]);
  const cloth = useAnimatedStyle(() => ({ opacity: off.get() >= 1 ? 0 : 1, transform: [{ translateY: `${-off.get() * 104}%` }, { rotate: `${off.get() * -5}deg` }] }));
  return (
    <View style={StyleSheet.absoluteFill}>
      {photo.tiny ? <Image source={{ uri: photo.tiny }} style={StyleSheet.absoluteFill} contentFit="cover" blurRadius={3} /> : null}
      {source ? <Image source={source} style={StyleSheet.absoluteFill} contentFit="cover" transition={220} /> : null}
      <Animated.View style={[StyleSheet.absoluteFill, cloth]}>
        <Cloth tiny={photo.tiny} />
      </Animated.View>
    </View>
  );
}
/** Thin cotton with stripes. The colours of what is under it shine through, and nothing else. */
function Cloth({ tiny }: { tiny?: string }) {
  const t = usePaper();
  return (
    <View style={[StyleSheet.absoluteFill, { backgroundColor: t.blush.bg }]}>
      {tiny ? <Image source={{ uri: tiny }} style={[StyleSheet.absoluteFill, s.through]} contentFit="cover" blurRadius={12} /> : null}
      <Svg width="100%" height="100%" viewBox="0 0 84 100" preserveAspectRatio="xMidYMid slice" style={StyleSheet.absoluteFill as never}>
        {Array.from({ length: 9 }, (_, i) => <Path key={i} d={`M${i * 11 - 2} -2C${i * 11 + 2} 30 ${i * 11 - 5} 66 ${i * 11} 104`} stroke="#FFFBF2" strokeOpacity={0.5} strokeWidth={4} fill="none" />)}
        <Path d="M42 62C33 54 29.6 50 31.6 45.4C33.4 41.4 39.6 41.8 42 47C44.4 41.8 50.6 41.4 52.4 45.4C54.4 50 51 54 42 62Z" fill="#B0223C" fillOpacity={0.88} />
      </Svg>
      <Fibre card strength={0.8} />
    </View>
  );
}

/** Taken, but still being made smaller. It is shown from where the camera put it. */
let fresh: { day: Day; uri: string } | undefined;

export const Glance = memo(function Glance({ them }: { them: Someone }) {
  const t = usePaper();
  const today = useToday();
  const { width } = useWindowDimensions();
  const { uid } = useSession();
  const mine = useDoc('glance', uid && `glance:${today}:${uid}`);
  const theirs = useDoc('glance', them.uid && `glance:${today}:${them.uid}`);
  const all = useList('glance');
  const days = useMemo(() => new Set(all.map((g) => g.d.day)).size, [all]);
  const [taken, setTaken] = useState(fresh);
  // Whoever leaves the app open past midnight begins the new day with an empty print.
  const raw = taken?.day === today ? taken.uri : undefined;
  const [w0, box0, box1] = [Math.floor((Math.min(width, 520) - 44 - 22) / 2), useRef<ComponentRef<typeof View>>(null), useRef<ComponentRef<typeof View>>(null)];
  const have = !!mine || !!raw;
  const covered = !!theirs && !have;

  // Both are there now: the cloth comes off, and that may be heard.
  const open = !!theirs && have;
  const was = useRef(open);
  useEffect(() => {
    if (open && !was.current) {
      const f = setTimeout(() => {
        feel.paper();
        burst({ kind: 'sparkles', n: 14 });
      }, 260);
      was.current = true;
      return () => clearTimeout(f);
    }
    was.current = open;
  }, [open]);

  const busy = useRef(false);
  const look = useCallback(async () => {
    if (busy.current) return;
    busy.current = true;
    try {
      const got = await takePhoto();
      if (!got) return slip({ keep: 'camera', title: 'The camera is locked', body: 'You can allow it for Mio Amore in the phone’s settings.' });
      const [p] = got;
      if (!p) return;
      // There at once. The copy that travels is made behind the scenes.
      fresh = { day: today, uri: p.uri };
      setTaken(fresh);
      feel.send();
      const photo = await keepPicture(p.uri, p.width, p.height);
      const id = `glance:${today}:${store.me}`;
      const before = store.get<'glance'>(id)?.d.photo.blob;
      store.put('glance', { day: today, photo }, { id });
      // The one I did not want is nowhere any more, not on the server either.
      if (before) void blobs.drop(before);
    } catch {
      slip({ keep: 'camera', title: 'That did not work', body: 'Try once more.' });
      fresh = undefined;
      setTaken(undefined);
    } finally {
      busy.current = false;
    }
  }, [today]);
  const mineBlob = usePicture(mine?.d.photo.blob);
  const theirBlob = usePicture(open ? theirs?.d.photo.blob : undefined);
  const enlarge = (g: Glanced | undefined, source: number | { uri: string } | undefined, box: typeof box0, tilt: number, words: string) => {
    if (!source) return;
    box.current?.measureInWindow((x, y, w, h) => lift({ source, caption: words, ratio: g ? Math.max(0.6, Math.min(1.5, g.d.photo.w / g.d.photo.h)) : RATIO, from: { x, y, w, h }, tilt, onBack: () => {} }));
  };
  const mySource = raw ? { uri: raw } : mineBlob;
  const myWords = mine ? `you, ${clock(mine.at)}` : raw ? 'you, just now' : 'and you?';
  const theirWords = theirs ? (covered ? 'yours opens it' : `${them.name}, ${clock(theirs.at)}`) : 'not yet';
  return (
    <View>
      <View style={s.head}>
        <Ink kind="h2">Right now</Ink>
        {days > 1 || (days === 1 && !mine && !theirs) ? <Stitched title="All of them" color={t.soft} onPress={() => sheet.open(<Book />)} /> : null}
      </View>
      <View style={s.two}>
        <Frame box={box0} w={w0} tilt={-2.4} words={myWords} label={have ? 'What you showed today' : `Show ${them.name} what you see right now`} onPress={() => (have ? enlarge(mine, mySource, box0, -2.4, myWords) : void look())}>
          {mySource ? <Image source={mySource} style={StyleSheet.absoluteFill} contentFit="cover" /> : (
            <View style={[StyleSheet.absoluteFill, { backgroundColor: t.cream.bg }]}>
              <Finder color="#B0223C" />
            </View>
          )}
        </Frame>
        <Frame box={box1} w={w0} tilt={2} words={theirWords} label={theirs ? (covered ? `${them.name} has shown something. Yours opens it` : `What ${them.name} showed today`) : `${them.name} has not shown anything yet`} onPress={theirs ? () => (covered ? void look() : enlarge(theirs, theirBlob, box1, 2, theirWords)) : undefined}>
          {theirs ? <Shown key={theirs.id} g={theirs} covered={covered} /> : (
            <View style={[StyleSheet.absoluteFill, s.nobody, { backgroundColor: t.marina.bg }]}>
              <Portrait cast={{ ...them.look, eyes: 'sleep', mouth: 'w', blush: 1 }} size={w0 * 0.72} />
            </View>
          )}
        </Frame>
      </View>
      <Ink soft style={s.why}>
        {open ? 'That was in front of you two today.' : have ? `Yours is there. As soon as ${them.name} looks up, both lie open.` : theirs ? `${them.name} has shown you something. Take a photo of whatever is in front of you, and then you see it.` : 'What is in front of you, exactly now? No posing, no tidying up.'}
      </Ink>
      {mine && !theirs ? <Stitched title="Another one instead" color={t.faint} onPress={() => void look()} style={s.redo} /> : null}
    </View>
  );
});

/* ------------------------------------------------------------ all of them */

function Pair({ day, mine, theirs, w, name }: { day: Day; mine?: Glanced; theirs?: Glanced; w: number; name: string }) {
  const one = (g: Glanced | undefined, tilt: number, words: string) => (g ? (
    <Frame w={w} tilt={tilt} words={words} label={words}>
      <Shown g={g} covered={false} old />
    </Frame>
  ) : <View style={{ width: w }} />);
  return (
    <View style={s.pair}>
      <Ink kind="h3">
        {relativeDay(day) === longDate(day) ? longDate(day) : `${weekday(day)}, ${longDate(day)}`}
      </Ink>
      <View style={s.row}>
        {one(mine, -1.6, mine ? `you, ${clock(mine.at)}` : '')}
        {one(theirs, 1.8, theirs ? `${name}, ${clock(theirs.at)}` : '')}
      </View>
    </View>
  );
}
function Book() {
  const { width } = useWindowDimensions();
  const { uid } = useSession();
  const today = useToday();
  const all = useList('glance');
  const them = store.get<'person'>(`person:${all.find((g) => g.by !== uid)?.by ?? ''}`)?.d.name ?? '';
  const days = useMemo(() => {
    const by = new Map<Day, { mine?: Glanced; theirs?: Glanced }>();
    for (const g of all) by.set(g.d.day, { ...by.get(g.d.day), [g.by === uid ? 'mine' : 'theirs']: g });
    return [...by].filter(([day, p]) => day !== today || (p.mine && p.theirs)).sort((a, b) => (a[0] < b[0] ? 1 : -1));
  }, [all, today, uid]);
  const w = Math.floor((Math.min(width, 560) - 44 - 20) / 2);
  return (
    <Roll>
      <Ink kind="h1">What was in front of you</Ink>
      {days.length ? days.slice(0, 60).map(([day, p]) => <Pair key={day} day={day} mine={p.mine} theirs={p.theirs} w={w} name={them} />) : <Ink soft>The first day lies here tomorrow.</Ink>}
    </Roll>
  );
}

const s = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', marginHorizontal: 22, marginBottom: 16 },
  two: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 22 },
  print: { borderRadius: 2 },
  words: { marginTop: 4 },
  through: { opacity: 0.5 },
  nobody: { alignItems: 'center', justifyContent: 'flex-end' },
  why: { marginHorizontal: 22, marginTop: 14 },
  redo: { marginHorizontal: 22, marginTop: 8 },
  pair: { gap: 12, paddingBottom: 8 },
  row: { flexDirection: 'row', justifyContent: 'space-between', paddingTop: 6 },
});
