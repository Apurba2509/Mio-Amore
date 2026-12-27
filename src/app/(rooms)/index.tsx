import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { Extrapolation, interpolate, useAnimatedReaction, useAnimatedScrollHandler, useAnimatedStyle, useDerivedValue, useSharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';

import { LAB } from '@/config/lab';
import { questionFor } from '@/content/questions';
import { touchOf } from '@/content/touches';
import { gifts, live, store, useHome, useList, useLive, useMe, useSession, useThem, useToday } from '@/data';
import type { TouchKind } from '@/data/types';
import { DEMO, DEMO_PHOTOS } from '@/demo/seed';
import { useAhead, useReminders } from '@/features/ahead';
import { onTouched } from '@/features/arrivals';
import { BayView, type BayHandle } from '@/features/home/BayView';
import { FACES, faceFor, REACT } from '@/features/home/casting';
import { Endpaper } from '@/features/home/Endpaper';
import { Bottle, type Coming, ComingUp, Feelings, Gifts, NextArrival, type OnPage, OnThePage } from '@/features/home/Sections';
import { Apart, helloAt, skyGlow, Soon, Together } from '@/features/home/Sky';
import { moodFace, openAnswer, openDate, openMood } from '@/features/home/sheets';
import { countMoments } from '@/features/moments';
import { Opening } from '@/features/Opening';
import { Pretend, Seat } from '@/features/start/Seat';
import { feel, warmSounds } from '@/feel';
import { clock12, dayOf, shortDate, weekday } from '@/lib/dates';
import { apartness, distanceKm, distanceText } from '@/lib/geo';
import { getSun } from '@/lib/sun';
import { burst } from '@/paper/Burst';
import { slip } from '@/paper/Over';
import { DOCK_H } from '@/paper/Dock';
import type { KeepName } from '@/paper/keep';
import { Fibre, Ink, usePaper } from '@/paper/kit';
import { usePortrait, warmPortraits } from '@/paper/portrait';
import { type Flight, FlightLayer, toss } from '@/paper/Throw';
import { useSceneClock } from '@/scene/clock';
import { daylight, useDaylight } from '@/scene/daylight';
import type { Cast } from '@/scene/FeltOtter';
import { bayLevel } from '@/scene/harbour';
import { css } from '@/scene/light';
import { FOLLOW, HeldEdge, LIP } from '@/scene/Shoreline';
import { WATER_AT } from '@/scene/World';

/** The opening plays once each time the app is started, not each time Home is shown. */
let wasOpened = false;

export default function Home() {
  // While building: /?h=18.5 shows the page at that hour.
  const { h, back } = useLocalSearchParams<{ h?: string; back?: string }>();
  useEffect(() => {
    if (LAB && h) daylight.hold(Number(h));
  }, [h]);
  const { width, height } = useWindowDimensions();
  const sceneH = Math.round(Math.min(height * 0.672, width * 1.5));
  const inset = useSafeAreaInsets();
  const t = usePaper();
  const { light, hour } = useDaylight();
  // The sea rests while the page is moving over it, and when it is out of sight.
  const scroll = useSharedValue(0);
  const movedAt = useSharedValue(0);
  // The first second: the opening picture turns into this page.
  const [painted, setPainted] = useState(false);
  const [begun, setBegun] = useState(false);
  const [opened, setOpened] = useState(wasOpened);
  const awake = useSharedValue(wasOpened);
  const onPainted = useCallback(() => setPainted(true), []);
  const onBegin = useCallback(() => setBegun(true), []);
  const onOpened = useCallback(() => {
    wasOpened = true;
    awake.set(true);
    setOpened(true);
  }, [awake]);
  useEffect(() => {
    // Whatever happens, nobody waits longer than this.
    const t = setTimeout(onPainted, 2600);
    return () => clearTimeout(t);
  }, [onPainted]);
  const time = useSceneClock(() => {
    'worklet';
    return !awake.get() || Date.now() - movedAt.get() < 130 || scroll.get() > sceneH + LIP;
  });
  const today = useToday();
  const { couple, uid } = useSession();
  const me = useMe();
  const them = useThem();
  const home = useHome();
  const { theirs, mine } = useLive();
  const moods = useList('mood');
  const memories = useList('memory');
  useList('reason');
  useList('answer');

  const waterY = sceneH * WATER_AT;
  const since = home?.since ?? dayOf(couple?.at ?? Date.now());
  const moments = countMoments(store);
  const level = Math.max(home?.bay ?? 0, bayLevel(moments));

  const theirMood = useMemo(() => moods.findLast((m) => m.by === them.uid), [moods, them.uid]);
  const myMood = useMemo(() => moods.findLast((m) => m.by === uid && dayOf(m.at) === today), [moods, today, uid]);

  // Whoever was just kissed shows it for a moment.
  const [react, setReact] = useState<string>();
  const calm = useRef<ReturnType<typeof setTimeout>>(undefined);
  const castThem: Cast = useMemo(() => ({ ...them.look, ...(react ? REACT[react] : faceFor(theirMood?.d.m)) }), [react, theirMood, them.look]);

  const km = mine.spot && theirs?.spot ? distanceKm(mine.spot, theirs.spot) : undefined;

  /* ------------------------------------------------ sending small things */
  const bay = useRef<BayHandle>(null);
  const scrolled = useRef(0);
  const send = useCallback((k: TouchKind, keep: KeepName, x: number, y: number) => {
    const to = { x: width / 2 + Math.min(width * 0.5, sceneH * 0.39) * 0.45, y: Math.max(inset.top + 90, waterY + (sceneH - waterY) * 0.26 - scrolled.current * 0.6) };
    toss({ keep, from: { x, y }, to });
    feel.send();
    store.put('touch', { k, n: 1 });
  }, [inset.top, sceneH, waterY, width]);
  // "Kiss back" on a notification leads here, and you see it fly.
  const ready = opened && them.here;
  useEffect(() => {
    const what = back ? touchOf(back as TouchKind) : undefined;
    if (!what || !ready) return;
    const t = setTimeout(() => {
      send(what.id, what.keep, width / 2, height * 0.82);
      router.setParams({ back: undefined });
    }, 700);
    return () => clearTimeout(t);
    // Once for every tap, not again because something moved.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [back, ready]);
  const land = useCallback((f: Flight) => {
    bay.current?.hop('them');
    setReact(f.keep);
    clearTimeout(calm.current);
    calm.current = setTimeout(() => setReact(undefined), 2600);
    if (f.keep === 'kiss') feel.kiss();
    else feel.pop();
    burst({ kind: 'hearts', x: f.to.x, y: f.to.y, n: f.keep === 'kiss' || f.keep === 'hug' ? 9 : 5 });
  }, []);

  // A kiss from the other phone lands on my own otter.
  const [felt, setFelt] = useState<string>();
  useEffect(() => {
    let calmer: ReturnType<typeof setTimeout>;
    const off = onTouched((k, n) => {
      const keep = touchOf(k)?.keep;
      bay.current?.hop('me');
      setFelt(keep);
      clearTimeout(calmer);
      calmer = setTimeout(() => setFelt(undefined), 2800);
      burst({ kind: 'hearts', x: width / 2 - Math.min(width * 0.5, sceneH * 0.39) * 0.45, y: Math.max(inset.top + 90, waterY + (sceneH - waterY) * 0.26 - scrolled.current * 0.6), n: Math.min(14, 6 + n * 2) });
    });
    return () => {
      off();
      clearTimeout(calmer);
    };
  }, [inset.top, sceneH, waterY, width]);

  const castMe: Cast = useMemo(() => ({ ...me.look, ...(felt ? REACT[felt] : faceFor(myMood?.d.m)) }), [felt, me.look, myMood]);

  /* --------------------------------------------------------- holding hands */
  const demo = couple?.id === DEMO.couple;
  const [answering, setAnswering] = useState(false);
  const answer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const onHold = useCallback((on: boolean) => {
    live.set({ hold: on ? Date.now() : undefined }, true);
    // The pretend partner always reaches back, after a beat.
    clearTimeout(answer.current);
    if (demo) answer.current = setTimeout(() => setAnswering(on), on ? 750 : 250);
  }, [demo]);
  const onTogether = useCallback((on: boolean) => {
    if (on) burst({ kind: 'hearts', x: width / 2, y: waterY + (sceneH - waterY) * 0.42 - scrolled.current * 0.6, n: 14 });
  }, [sceneH, waterY, width]);

  /* -------------------------------------------------------------- the page */
  const onScroll = useAnimatedScrollHandler((e) => {
    scroll.set(e.contentOffset.y);
    movedAt.set(Date.now());
  });
  const sink = useAnimatedStyle(() => {
    const y = scroll.get();
    // Pulled down past the top (iPhone), the scene grows to fill the space.
    return { transform: [{ translateY: y > 0 ? y * FOLLOW : y / 2 }, { scale: y < 0 ? 1 - y / sceneH : 1 }] };
  });
  // How much of the page is still below: the last of it is marbled by scrolling.
  const end = useSharedValue(1e6);
  const left = useDerivedValue(() => end.get() - scroll.get());
  // The clock and battery are read against the sky, then against the page.
  const [onPage, setOnPage] = useState(false);
  useAnimatedReaction(() => scroll.get() > sceneH + LIP - inset.top * 0.6, (now, was) => {
    if (now !== was) scheduleOnRN(setOnPage, now);
  });
  const words = useAnimatedStyle(() => ({ opacity: interpolate(scroll.get(), [0, sceneH * 0.32], [1, 0], Extrapolation.CLAMP) }));

  const q = useMemo(() => questionFor(today, couple?.id ?? 'solo'), [couple?.id, today]);
  const answered = (who?: string) => !!who && !!store.get(`answer:${q.id}:${who}`);
  const dates = useAhead();
  useReminders(dates);
  const coming: Coming[] = useMemo(() => dates.map((d) => ({
    id: d.id, title: d.title, secret: d.secret, parcel: d.kind === 'gift' ? them.name : undefined, big: d.inDays ? String(d.inDays) : 'Oggi', unit: d.inDays === 1 ? 'day' : d.inDays ? 'days' : 'today',
    sub: d.kind === 'event' ? `${weekday(d.day)}${d.time ? `, ${clock12(d.time)}` : ''}` : `${weekday(d.day)}, ${shortDate(d.day)}`,
  })), [dates, them.name]);

  const myFeeling = useMemo(() => myMood && { ...myMood.d, at: myMood.at }, [myMood]);
  const theirFeeling = useMemo(() => theirMood && { ...theirMood.d, at: theirMood.at }, [theirMood]);
  const hopThem = useCallback(() => bay.current?.hop('them'), []);
  const hopMe = useCallback(() => bay.current?.hop('me'), []);
  const openBottle = useCallback(() => openAnswer(q), [q]);

  // Something from the other person has just opened by itself.
  useEffect(() => gifts.onOpened((d) => {
    feel.fanfare();
    burst({ kind: 'confetti' });
    slip({ keep: 'proud', title: `${them.name} had a secret`, body: d.k === 'event' ? d.d.title : 'It is in your album now.', ms: 6000 });
  }), [them.name]);

  const loves = useList('react');
  const prints: OnPage[] = useMemo(() => memories.slice(-2).map((m) => ({ id: m.id, caption: m.d.title, source: DEMO_PHOTOS[m.id], loved: loves.some((r) => r.d.on === m.id) })).filter((p) => p.source), [loves, memories]);
  const love = useCallback((id: string) => void store.put('react', { on: id, e: 'heart' }, { id: `react:${id}:${store.me}` }), []);

  // The twenty moods, wearing my own face, ready before I ask how I am.
  const { look } = me;
  useEffect(() => {
    if (!opened) return;
    const t = setTimeout(() => {
      warmSounds();
      void warmPortraits(Object.values(FACES).map((f) => ({ ...look, ...f })), moodFace(width));
    }, 1500);
    return () => clearTimeout(t);
  }, [look, opened, width]);
  const face = usePortrait(castMe, 44, 'face');
  const sun = getSun();
  const ink = css(light.ink);

  return (
    <View style={[s.fill, { backgroundColor: t.ground }]}>
      <StatusBar style={(onPage ? t.night : light.ink[0] > 0.6) ? 'light' : 'dark'} animated />
      <Animated.ScrollView onScroll={onScroll} onScrollEndDrag={(e) => (scrolled.current = e.nativeEvent.contentOffset.y)} onMomentumScrollEnd={(e) => (scrolled.current = e.nativeEvent.contentOffset.y)} onContentSizeChange={(_, h) => end.set(h - height)} scrollEventThrottle={16} showsVerticalScrollIndicator={false}>
        <Animated.View style={[{ height: sceneH }, sink]}>
          <BayView ref={bay} width={width} height={sceneH} level={level} time={time} me={castMe} them={them.here ? castThem : undefined} apart={apartness(km)} theyHold={demo ? answering : !!theirs?.hold} onHold={onHold} onTogether={onTogether} onTapThem={hopThem} onTapMe={hopMe} onReady={onPainted} />
          <Animated.View style={[s.top, { paddingTop: inset.top + 12 }, words]}>
            <View style={s.hello}>
              <Ink kind="hello" color={ink} style={skyGlow(light)}>
                {helloAt(hour, sun.rise, sun.set)}
              </Ink>
              <Pressable accessibilityRole="button" accessibilityLabel="You and your settings" onPress={() => router.push('/you')} style={s.porthole}>
                {face ? <Image source={{ uri: face }} style={s.me} /> : null}
              </Pressable>
            </View>
            {them.here ? <Together since={since} light={light} go={begun || opened} room={waterY - width * 0.29 - inset.top - 60} /> : <Soon me={me.name} them={them.name} light={light} />}
            {km !== undefined ? <Apart text={distanceText(km)} light={light} onPress={() => router.push('/map')} /> : null}
          </Animated.View>
        </Animated.View>

        <View style={[s.page, { backgroundColor: t.ground }]}>
          <HeldEdge width={width} time={time} light={light} page={t} scroll={scroll} />
          <Fibre />
          <View style={s.stack}>
            {demo ? <Pretend /> : null}
            {them.here ? <Gifts them={them} onSend={send} /> : <Seat />}
            <Feelings me={me} them={them} mine={myFeeling} theirs={theirFeeling} onTell={openMood} onOpenThem={hopThem} />
            <Bottle q={q} them={them} iAnswered={answered(uid)} theyAnswered={answered(them.uid)} onOpen={openBottle} />
            <ComingUp list={coming} onOpen={openDate} onAdd={addDate} />
            <OnThePage width={width - 44} title="From your album" prints={prints} onLove={love} />
            <NextArrival moments={moments} level={level} />
          </View>
        </View>
        <Endpaper width={width} below={DOCK_H + inset.bottom} seed={couple?.id ?? 'solo'} me={me} them={them} since={since} left={left} />
      </Animated.ScrollView>
      {opened ? null : <Opening width={width} height={height} to={sceneH + LIP} ready={painted} time={time} light={light} page={t} onOpen={onBegin} onDone={onOpened} />}
      <FlightLayer onLand={land} />
    </View>
  );
}

const addDate = () => openDate();

const s = StyleSheet.create({
  fill: { flex: 1 },
  top: { position: 'absolute', left: 0, right: 0, top: 0, pointerEvents: 'box-none' },
  hello: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 22 },
  porthole: { width: 46, height: 46, borderRadius: 23, overflow: 'hidden', backgroundColor: '#F2CDC2', borderWidth: 2.5, borderColor: '#FFF6E8', boxShadow: '0px 3px 8px rgba(40,20,20,0.35)' },
  me: { width: 44, height: 44, marginLeft: -1.5, marginTop: -1 },
  page: { zIndex: 2, marginTop: LIP },
  stack: { gap: 40, paddingTop: 2, paddingBottom: 44 },
});
