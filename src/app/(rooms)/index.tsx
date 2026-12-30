import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { Extrapolation, interpolate, useAnimatedReaction, useAnimatedScrollHandler, useAnimatedStyle, useDerivedValue, useSharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';

import { LAB } from '@/config/lab';
import { questionFor } from '@/content/questions';
import { touchOf } from '@/content/touches';
import { gifts, kv, live, store, useHome, useList, useLive, useMe, useSession, useThem, useToday } from '@/data';
import type { TouchKind } from '@/data/types';
import { DEMO } from '@/demo/seed';
import { useAhead, useReminders } from '@/features/ahead';
import { onTouched } from '@/features/arrivals';
import { BayView, type BayHandle } from '@/features/home/BayView';
import { FACES, faceFor, REACT } from '@/features/home/casting';
import { Endpaper } from '@/features/home/Endpaper';
import { Firsts, hasSheet, wasFullOn } from '@/features/home/Firsts';
import { FirstKiss, ForMidnight, LastEvening, Midnight, pretendEve, useFeast, useFireworks, useMidnightLetter, yearNow } from '@/features/home/Feast';
import { Pinned } from '@/features/home/Pinned';
import { Glance } from '@/features/home/Glance';
import { MapScrap } from '@/features/home/MapScrap';
import { onGlance } from '@/features/home/places';
import { Bottle, type Coming, ComingUp, Feelings, Gifts, NextArrival, type OnPage, OnThePage } from '@/features/home/Sections';
import { moodFace, openAnswer, openDate, openMood } from '@/features/home/sheets';
import { Apart, helloAt, skyGlow, Soon, Together } from '@/features/home/Sky';
import { openLetter } from '@/features/memories/Letters';
import { countMoments } from '@/features/moments';
import { NewCards, useNewCards } from '@/features/news/Cards';
import { Opening, played } from '@/features/Opening';
import { Room } from '@/features/Room';
import { Pretend, Seat } from '@/features/start/Seat';
import { Invite } from '@/features/year/Invite';
import { feel, warmSounds } from '@/feel';
import { clock12, dayOf, shortDate, weekday } from '@/lib/dates';
import { apartness, distanceKm, distanceText } from '@/lib/geo';
import { enter } from '@/lib/enter';
import { getSun } from '@/lib/sun';
import { burst } from '@/paper/Burst';
import { DOCK_H } from '@/paper/Dock';
import { Face } from '@/paper/Face';
import type { KeepName } from '@/paper/keep';
import { Fibre, Ink, usePaper } from '@/paper/kit';
import { isOpen, slip, unslip } from '@/paper/Over';
import { usePortrait, warmPortraits } from '@/paper/portrait';
import { type Flight, FlightLayer, toss } from '@/paper/Throw';
import { UnderClock } from '@/paper/UnderClock';
import { isCovered, useAwake, useSceneClock } from '@/scene/clock';
import { daylight, useDaylight } from '@/scene/daylight';
import type { Cast } from '@/scene/FeltOtter';
import { bayLevel } from '@/scene/harbour';
import { css } from '@/scene/light';
import { FOLLOW, HeldEdge, LIP } from '@/scene/Shoreline';
import { WATER_AT } from '@/scene/World';

const Home = memo(function Home() {
  // While building: /?h=18.5 shows the page at that hour, /?eve=20 makes it twenty seconds to midnight, /?young=3 is a new couple with three stamps.
  const { h, back, eve, young } = useLocalSearchParams<{ h?: string; back?: string; eve?: string; young?: string }>();
  useState(() => LAB && eve && pretendEve(Number(eve)));
  useEffect(() => {
    if (LAB && h && Number.isFinite(Number(h))) daylight.hold(Number(h));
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
  const [opened, setOpened] = useState(played.home);
  const awake = useSharedValue(played.home);
  const onPainted = useCallback(() => setPainted(true), []);
  const onBegin = useCallback(() => setBegun(true), []);
  const onOpened = useCallback(() => {
    played.home = true;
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
  /** Free sky between the greeting and the roofs. */
  const room = waterY - width * 0.29 - inset.top - 60;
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
  const [mineThere, theirsThere] = [!!mine.spot, !!theirs?.spot];
  const where = useMemo(() => ({ km, me: mineThere, them: theirsThere }), [km, mineThere, theirsThere]);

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
    // Whatever was said about it: you are doing it now.
    if (on) unslip();
    live.set({ hold: on ? Date.now() : undefined }, true);
    // The pretend partner always reaches back, after a beat.
    clearTimeout(answer.current);
    if (demo) answer.current = setTimeout(() => setAnswering(on), on ? 750 : 250);
  }, [demo]);
  const onTogether = useCallback((on: boolean) => {
    if (on) burst({ kind: 'hearts', x: width / 2, y: waterY + (sceneH - waterY) * 0.42 - scrolled.current * 0.6, n: 14 });
  }, [sceneH, waterY, width]);

  /* ------------------------------------------------- something to celebrate */
  const front = useAwake();
  // The eight stamps of the first weeks. When they are complete, that is a reason as well.
  const [card, setCard] = useState(wasFullOn);
  const [sheeted, setSheeted] = useState(true);
  const pretend = LAB && young ? Number(young) : undefined;
  // One thing at a time: first what is new, then the stamps.
  const { list: fresh, putAway: putCard } = useNewCards(them.here);
  const stamps = them.here && (pretend !== undefined || (!fresh.length && sheeted && !demo && hasSheet(couple?.at, today, card)));
  const { feast, turn } = useFeast({ since: home?.since, mine: me.birthday, theirs: them.birthday, them: them.name, here: them.here, card });
  const { rockets, sky, tryIt } = useFireworks({ feast, turn, front: front && (begun || opened), waterY, width, mine: me, theirs: them, fire: theirs?.fire });
  const midnight = useMidnightLetter(turn);
  const told = yearNow(since, today);
  const kissAtMidnight = useCallback(() => send('kiss', 'kiss', width / 2, height * 0.8), [height, send, width]);
  const firstKiss = useCallback((x: number, y: number) => send('kiss', 'kiss', x, y), [send]);
  const putAway = useCallback(() => setSheeted(false), []);
  const page = useRef<Animated.ScrollView>(null);
  const tryRockets = useCallback(() => {
    page.current?.scrollTo({ y: 0, animated: true });
    if (sky) return sky(width * 0.5, waterY * 0.42);
    tryIt();
    setTimeout(() => {
      if (!isOpen()) slip({ keep: 'heart', title: 'These were only for you', body: `On New Year’s Eve, on birthdays and on your own day ${them.name} sees every one of them, the moment you tap the sky.`, ms: 7000 });
    }, 5200);
  }, [sky, them.name, tryIt, waterY, width]);
  // Somebody wants to see the photos of today: the page rolls there.
  const lies = useRef({ stack: 0, glance: 0 });
  useEffect(() => {
    if (!front || !opened) return;
    onGlance(() => void setTimeout(() => page.current?.scrollTo({ y: sceneH + LIP + lies.current.stack + lies.current.glance - inset.top - 56, animated: true }), 160));
    return () => onGlance(undefined);
  }, [front, inset.top, opened, sceneH]);

  // Nobody finds this by themselves. Said once in a quiet moment, and whenever the other one reaches out first.
  const reaching = !!theirs?.hold;
  const seated = them.here;
  useEffect(() => {
    if (!front || !opened || !seated || kv.get('knows-hands')) return;
    const f = setTimeout(() => {
      if (isOpen() || isCovered() || scrolled.current > 40) return;
      kv.set('knows-hands', '1');
      slip({ keep: 'hug', title: 'You can hold hands here', body: `Hold a finger on the water, and your otter reaches for ${them.name}.`, ms: 7000 });
    }, demo ? 14_000 : 45_000);
    return () => clearTimeout(f);
    // Said once. A change of the name is no reason to begin again.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [front, demo, opened, seated]);
  useEffect(() => {
    if (!front || !reaching || demo) return;
    const f = setTimeout(() => {
      if (live.mine.hold) return;
      kv.set('knows-hands', '1');
      feel.heartbeat();
      slip({ keep: 'hug', title: `${them.name} reaches for you`, body: 'Hold a finger on the water to take the hand.', ms: 5000 });
    }, 900);
    return () => clearTimeout(f);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [front, demo, reaching]);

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
    if (d.k === 'letter') return slip({ keep: 'letter', title: `A letter from ${them.name}`, body: 'It has just opened. Tap to read it.', onPress: () => openLetter(d.id), ms: 12_000 });
    feel.fanfare();
    burst({ kind: 'confetti' });
    slip({ keep: 'proud', title: `${them.name} had a secret`, body: d.k === 'event' ? d.d.title : 'It is in your album now.', ms: 6000 });
  }), [them.name]);

  const loves = useList('react');
  // The two newest photos of your album. Not a secret of mine: somebody might look over my shoulder.
  const prints: OnPage[] = useMemo(() => memories.filter((m) => m.d.photos.length && !m.me).slice(-2).map((m) => ({ id: m.id, caption: m.d.title, photo: m.d.photos[0], loved: loves.some((r) => r.d.on === m.id) })), [loves, memories]);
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
      <Animated.ScrollView ref={page} onScroll={onScroll} onScrollEndDrag={(e) => (scrolled.current = e.nativeEvent.contentOffset.y)} onMomentumScrollEnd={(e) => (scrolled.current = e.nativeEvent.contentOffset.y)} onContentSizeChange={(_, h) => end.set(h - height)} scrollEventThrottle={16} showsVerticalScrollIndicator={false}>
        <Animated.View style={[{ height: sceneH }, sink]}>
          <BayView ref={bay} width={width} height={sceneH} level={level} time={time} me={castMe} them={them.here ? castThem : undefined} apart={turn.phase === 'new' && feast ? 0 : apartness(km)} theyHold={demo ? answering : !!theirs?.hold} onHold={onHold} rockets={rockets} onSky={sky} onTogether={onTogether} onTapThem={hopThem} onTapMe={hopMe} onReady={onPainted} />
          <Animated.View pointerEvents="box-none" style={[s.top, { paddingTop: inset.top + 12 }, words]}>
            <View style={s.hello}>
              <Ink kind="hello" color={ink} style={skyGlow(light)}>
                {feast?.hello ?? helloAt(hour, sun.rise, sun.set)}
              </Ink>
              <Pressable accessibilityRole="button" accessibilityLabel="You and your settings" onPress={() => enter('/you')} style={s.porthole}>
                {me.face ? <Face who={me} size={43} round /> : face ? <Image source={{ uri: face }} style={s.me} /> : null}
              </Pressable>
            </View>
            {!them.here ? <Soon me={me.name} light={light} /> : feast && (turn.phase === 'hour' || turn.phase === 'new') ? <Midnight turn={turn} light={light} room={room} them={them.name} /> : <Together since={since} light={light} go={begun || opened} room={room} onSky={sky} />}
            {feast && turn.phase === 'today' ? <LastEvening turn={turn} light={light} /> : null}
            {/* In the first minutes of a year nobody is far away. */}
            {them.here && !(feast && turn.phase === 'new') && (km !== undefined || theirs?.spot) ? <Apart text={km !== undefined ? distanceText(km) : `${them.name} is on the map`} light={light} onPress={openMap} /> : null}
          </Animated.View>
        </Animated.View>

        <View style={[s.page, { backgroundColor: t.ground }]}>
          <HeldEdge width={width} time={time} light={light} page={t} scroll={scroll} />
          <Fibre />
          <View style={s.stack} onLayout={(e) => (lies.current.stack = e.nativeEvent.layout.y)}>
            {demo ? <Pretend /> : null}
            {fresh.length ? <NewCards list={fresh} them={them.name} putAway={putCard} onRocket={tryRockets} /> : null}
            {feast && turn.phase === 'new' ? <FirstKiss year={turn.year} onSend={kissAtMidnight} /> : null}
            {them.here && midnight ? <ForMidnight them={them.name} year={turn.year} letter={midnight} /> : null}
            {them.here ? <Gifts them={them} onSend={send} /> : <Seat />}
            {stamps ? <Firsts them={them.name} q={q} onKiss={firstKiss} onFull={setCard} onAway={putAway} pretend={pretend} /> : null}
            {them.here && told ? <Invite year={told} them={them.name} /> : null}
            {them.here ? <Pinned width={width - 44} them={them} /> : null}
            {them.here ? <View onLayout={(e) => (lies.current.glance = e.nativeEvent.layout.y)}><Glance them={them} /></View> : null}
            <Feelings me={me} them={them} mine={myFeeling} theirs={theirFeeling} onTell={openMood} onOpenThem={hopThem} />
            {them.here ? <MapScrap width={width - 44} me={me} them={them} where={where} onOpen={openMap} /> : null}
            <Bottle q={q} them={them} iAnswered={answered(uid)} theyAnswered={answered(them.uid)} onOpen={openBottle} />
            <ComingUp list={coming} onOpen={openDate} onAdd={addDate} />
            <OnThePage width={width - 44} title="From your album" prints={prints} onLove={love} />
            <NextArrival moments={moments} level={level} />
          </View>
        </View>
        <Endpaper width={width} below={DOCK_H + inset.bottom} seed={couple?.id ?? uid ?? 'solo'} me={me} them={them} since={since} left={left} />
      </Animated.ScrollView>
      <UnderClock scroll={scroll} from={sceneH - inset.top - 24} />
      {opened ? null : <Opening width={width} height={height} to={sceneH + LIP} ready={painted} time={time} light={light} page={t} onOpen={onBegin} onDone={onOpened} />}
      <FlightLayer onLand={land} />
    </View>
  );
});
export default function Page() {
  return <Room><Home /></Room>;
}

const addDate = () => openDate();
const openMap = () => enter('/map');

const s = StyleSheet.create({
  fill: { flex: 1 },
  top: { position: 'absolute', left: 0, right: 0, top: 0, pointerEvents: 'box-none' },
  hello: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 22 },
  porthole: { width: 46, height: 46, borderRadius: 23, overflow: 'hidden', backgroundColor: '#F2CDC2', borderWidth: 2.5, borderColor: '#FFF6E8', boxShadow: '0px 3px 8px rgba(40,20,20,0.35)' },
  me: { width: 44, height: 44, marginLeft: -1.5, marginTop: -1 },
  page: { zIndex: 2, marginTop: LIP },
  stack: { gap: 40, paddingTop: 2, paddingBottom: 44 },
});
