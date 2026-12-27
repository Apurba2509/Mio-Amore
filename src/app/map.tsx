/** Where the two of you are, how far that is, and the way to each other. */
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Linking, Platform, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { FadeIn, useAnimatedStyle, useDerivedValue, withSpring } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';

import { useLive, useMe, useSession, useThem } from '@/data';
import { stroll } from '@/demo/partner';
import { say } from '@/features/chat/send';
import { findWay, FURTHEST_KM } from '@/features/map/find';
import { PaperMap } from '@/features/map/PaperMap';
import { Pin } from '@/features/map/Pin';
import { isFindable, isSharing, shareSpot, stopSharing, until, untilText, watchHere } from '@/features/map/spots';
import { CREDIT } from '@/features/map/style';
import type { PaperHandle } from '@/features/map/types';
import { useGlide } from '@/features/map/useGlide';
import { buzz, feel } from '@/feel';
import { useArrived } from '@/lib/arrived';
import { ago, dateOf, dayOf } from '@/lib/dates';
import { distanceKm, distanceText } from '@/lib/geo';
import { metersOf, pickUp } from '@/lib/pickup';
import type { Mode, Place, Way } from '@/lib/ways';
import { burst } from '@/paper/Burst';
import { Arrow } from '@/paper/Calendar';
import { Fibre, Ink, Label, rest, Stitched, usePaper } from '@/paper/kit';
import { sheet, slip, Torn } from '@/paper/Over';
import { SPRING } from '@/theme';

/** Until the way is known: people do not walk in straight lines. */
const guess = (km: number, mode: Mode): Pick<Way, 'meters' | 'seconds'> => {
  const meters = km * 1000 * 1.28;
  return { meters, seconds: mode === 'foot' ? meters / 1.32 : meters / (km > 25 ? 19 : km > 6 ? 11 : 7) };
};
const time = (s: number) => {
  const m = Math.max(1, Math.round(s / 60));
  return m < 60 ? `${m} min` : m < 600 ? `${Math.floor(m / 60)} h ${m % 60 ? `${m % 60} min` : ''}`.trim() : m < 2880 ? `${Math.round(m / 60)} h` : `${Math.round(m / 1440).toLocaleString('en')} days`;
};
const far = (m: number) => (m < 950 ? `${Math.max(10, Math.round(m / 10) * 10)} m` : m < 20_000 ? `${(m / 1000).toFixed(1)} km` : `${Math.round(m / 1000).toLocaleString('en')} km`);

function HowLong({ them }: { them: string }) {
  const start = async (to: number) => {
    sheet.close();
    if (!(await isFindable())) return slip({ keep: 'miss', title: 'Location is switched off', body: 'Pull down the top of your screen to switch it on, then try again.', ms: 5200 });
    const r = await shareSpot(to, them).catch(() => 'refused' as const);
    if (r === 'refused') return slip({ keep: 'miss', title: 'The phone will not tell me where you are', body: 'You can allow it in the phone’s settings.', ms: 5000 });
    feel.pop();
    slip({ keep: 'miss', title: `${them} can see you now`, body: `${untilText(to).replace(/^u/, 'U')}${r === 'open' ? ', while the app is open' : ''}.`, ms: 4600 });
  };
  const tonight = () => {
    const d = dateOf(dayOf());
    const t = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 23, 59).getTime();
    return t - Date.now() < 30 * 60_000 ? t + 8 * 3_600_000 : t;
  };
  return (
    <View style={s.how}>
      <Ink kind="h1">For how long?</Ink>
      <Ink soft>Only {them} can see it, nobody else, not even we.</Ink>
      <Label title="For an hour" onPress={() => void start(Date.now() + 3_600_000)} style={s.middle} />
      <Label title="Until tonight" tone="butter" onPress={() => void start(tonight())} style={s.middle} />
      <Stitched title="Until I switch it off" onPress={() => void start(-1)} style={s.middle} />
    </View>
  );
}

const Foot = ({ color }: { color: string }) => (
  <Svg width={26} height={26} viewBox="0 0 26 26">
    <Path d="M8 3.6C5.4 3.8 4.4 7 5 10.2C5.4 12.4 6 13.4 6 15.2C8 15.8 9.8 15.4 11 14.6C10.8 12.6 11.6 11.4 11.6 8.6C11.6 5.6 10.2 3.4 8 3.6ZM6.4 17.2C6.6 19.4 7.6 20.6 9 20.4C10.4 20.2 11 18.6 10.8 16.6C9.4 17.4 7.8 17.6 6.4 17.2Z" fill={color} />
    <Path d="M18.4 6.6C16.2 6.4 14.8 8.6 14.8 11.6C14.8 14.4 15.6 15.6 15.4 17.6C16.6 18.4 18.4 18.8 20.4 18.2C20.4 16.4 21 15.4 21.4 13.2C22 10 21 6.8 18.4 6.6ZM15.6 19.6C15.4 21.6 16 23.2 17.4 23.4C18.8 23.6 19.8 22.4 20 20.2C18.6 20.6 17 20.4 15.6 19.6Z" fill={color} transform="translate(0 -1)" />
  </Svg>
);
const Car = ({ color }: { color: string }) => (
  <Svg width={30} height={26} viewBox="0 0 30 26">
    <Path d="M3 14.6C3 12.6 4.2 12 6 11.6L9.2 6.8C10 5.6 11 5.2 12.4 5.2H17.8C19.2 5.2 20.2 5.6 21 6.6L24.4 11.4C26.2 11.8 27.2 12.6 27.2 14.6V18.4H24.8M8.4 18.4H21M5.4 18.4H3V14.6" stroke={color} strokeWidth={2.2} strokeLinejoin="round" strokeLinecap="round" fill="none" />
    <Path d="M8.6 18.2A2.6 2.6 0 1 0 8.6 18.3ZM10.2 11.2L12.2 7.8H14.4V11.2ZM16.4 11.2V7.8H17.8C18.4 7.8 18.8 8 19.2 8.6L21 11.2ZM24.6 18.2A2.6 2.6 0 1 0 24.6 18.3Z" fill={color} />
  </Svg>
);

function ModeTicket({ mode, on, way, sure, onPress }: { mode: Mode; on: boolean; way: Pick<Way, 'meters' | 'seconds'>; sure: boolean; onPress: () => void }) {
  const t = usePaper();
  const c = on ? t.butter : t.cream;
  const p = useDerivedValue(() => withSpring(on ? 1 : 0, SPRING.bouncy));
  const a = useAnimatedStyle(() => ({ transform: [{ translateY: -5 * p.get() }, { rotate: `${(mode === 'foot' ? -1 : 1) * p.get()}deg` }] }));
  return (
    <Animated.View style={[s.ticket, a]}>
      <Pressable accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={`${mode === 'foot' ? 'On foot' : 'By car'}, ${time(way.seconds)}, ${far(way.meters)}`} onPress={onPress} style={[s.ticketIn, { backgroundColor: c.bg }, rest(t, on ? 2 : 1)]}>
        <View style={s.under}>
          <Fibre card strength={0.8} />
        </View>
        {mode === 'foot' ? <Foot color={c.ink} /> : <Car color={c.ink} />}
        <View>
          <Ink kind="h2" color={c.ink}>
            {time(way.seconds)}
          </Ink>
          <Ink kind="tiny" color={c.ink} style={s.dim}>
            {sure ? '' : 'about '}
            {far(way.meters)}
          </Ink>
        </View>
      </Pressable>
    </Animated.View>
  );
}

export default function MapPage() {
  const t = usePaper();
  const inset = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { demo } = useSession();
  const me = useMe();
  const them = useThem();
  const { mine, theirs } = useLive();
  const [near, setNear] = useState<Place | undefined>(mine.spot);
  const [mode, setMode] = useState<Mode>('foot');
  const [ways, setWays] = useState<Partial<Record<Mode, Way>>>({});
  const [looking, setLooking] = useState(false);
  const [paper, setPaper] = useState(250);
  const map = useRef<PaperHandle>(null);
  const sharing = demo || isSharing();

  // Once more as soon as I show myself: only then the phone may have said yes to being asked.
  useEffect(() => {
    if (demo) return;
    let stop = () => {};
    let gone = false;
    void watchHere(setNear).then((f) => (gone ? f() : (stop = f))).catch(() => {});
    return () => {
      gone = true;
      stop();
    };
  }, [demo, sharing]);
  // The pretend partner sets off to meet you.
  useEffect(() => (demo ? stroll() : undefined), [demo]);
  const a = demo ? mine.spot : near ?? mine.spot;
  const b = theirs?.spot;
  const [ga, gb] = [useGlide(a), useGlide(b)];
  const km = a && b ? distanceKm(a, b) : undefined;

  /* --------------------------------------------------------- the way there */
  const asked = useRef<{ a: Place; b: Place; mode: Mode; at: number }>(undefined);
  const search = useRef(0);
  const [nudge, setNudge] = useState(0);
  useEffect(() => () => {
    search.current = -1;
  }, []);
  useEffect(() => {
    if (!a || !b || km === undefined || km > FURTHEST_KM || km < 0.05) return;
    const again = (ms: number) => {
      const f = setTimeout(() => setNudge((n) => n + 1), ms);
      return () => clearTimeout(f);
    };
    const l = asked.current;
    if (l && l.mode === mode) {
      // Only when somebody has really moved, and not more than every few seconds. But then for
      // certain: maybe nobody moves again.
      if (Math.max(distanceKm(l.a, a), distanceKm(l.b, b)) < 0.045) return;
      const wait = 7000 - (Date.now() - l.at);
      if (wait > 0) return again(wait);
    }
    asked.current = { a, b, mode, at: Date.now() };
    const mySearch = ++search.current;
    setLooking(true);
    // Somebody may take a step while it is being looked for. The answer is still good.
    findWay(a, b, mode)
      .then((w) => search.current >= 0 && setWays((all) => ({ ...all, [mode]: w })))
      .catch(() => {
        if (search.current !== mySearch) return;
        asked.current = undefined;
        again(5000);
      })
      .finally(() => search.current === mySearch && setLooking(false));
    // `nudge` only means: look once more.
  }, [a, b, km, mode, nudge]);
  const way = ways[mode];

  const both = useMemo(() => [ga, gb].filter((p): p is Place => !!p), [ga, gb]);
  const shown = useRef(0);
  useEffect(() => {
    if (both.length > shown.current) map.current?.show(both, shown.current ? 1100 : 0);
    shown.current = both.length;
  }, [both]);
  useEffect(() => {
    if (way) map.current?.show(way.line.map(([lng, lat]) => ({ lng, lat })), 1000);
    // Only when a new kind of way is chosen, not at every step.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, !!way]);

  // It follows whoever is there, one or two, until a finger says otherwise.
  const [free, setFree] = useState(false);
  const framed = useRef<{ a?: Place; b?: Place; at: number }>(undefined);
  const frame = useCallback((ms: number) => {
    const here = [a, b].filter((p): p is Place => !!p);
    if (!here.length) return;
    framed.current = { a, b, at: Date.now() };
    map.current?.show(way && a ? [a, ...way.line.map(([lng, lat]) => ({ lng, lat })), ...(b ? [b] : [])] : here, ms);
  }, [a, b, way]);
  useEffect(() => {
    if (free || (!a && !b)) return;
    const l = framed.current;
    // Somebody new on the map has just been brought into the picture.
    if (!l || (a && !l.a) || (b && !l.b)) return void (framed.current = { a, b, at: Date.now() });
    const moved = Math.max(a && l.a ? distanceKm(l.a, a) : 0, b && l.b ? distanceKm(l.b, b) : 0);
    if (moved <= (a && b ? Math.max(0.025, distanceKm(a, b) * 0.09) : 0.04)) return;
    // Not at every step, but in the end for certain: the first place a phone tells can be an old
    // one, somewhere else, and after the right one maybe nobody moves again.
    const f = setTimeout(() => frame(1300), Math.max(0, 2500 - (Date.now() - l.at)));
    return () => clearTimeout(f);
  }, [a, b, frame, free]);

  // You found each other.
  const met = useRef(false);
  useEffect(() => {
    if (km === undefined) return;
    if (km > 0.2) met.current = false;
    if (km < 0.04 && !met.current) {
      met.current = true;
      feel.fanfare();
      burst({ kind: 'confetti' });
      slip({ keep: 'hug', title: 'You found each other', body: 'Put the phones away now.', ms: 7000 });
    }
  }, [km]);

  // The thread begins and ends at the two of you, and what lies behind is gone. So are its minutes.
  const line = useMemo<[number, number][] | undefined>(() => (a && b ? (way ? pickUp(way.line, ga ?? a, gb ?? b) : [[a.lng, a.lat], [b.lng, b.lat]]) : undefined), [a, b, ga, gb, way]);
  const left = useMemo(() => {
    if (!way || !line) return undefined;
    const meters = Math.min(way.meters, metersOf(line));
    return { ...way, meters, seconds: way.meters ? (way.seconds * meters) / way.meters : way.seconds };
  }, [line, way]);
  const pins = useMemo(() => [
    ...(gb ? [{ id: 'them', at: gb, what: <Pin who={them} thread={t.thread} moving={(theirs?.spot?.speed ?? 0) > 0.6} old={Date.now() - (theirs?.spot?.at ?? 0) > 10 * 60_000} /> }] : []),
    ...(ga ? [{ id: 'me', at: ga, what: <Pin who={me} thread={t.butter.bg} moving={false} /> }] : []),
  ], [ga, gb, me, t, theirs, them]);

  const openMaps = useCallback(() => {
    if (!b) return;
    const to = `${b.lat},${b.lng}`;
    void Linking.openURL(Platform.OS === 'ios' ? `http://maps.apple.com/?daddr=${to}&dirflg=${mode === 'foot' ? 'w' : 'd'}` : `https://www.google.com/maps/dir/?api=1&destination=${to}&travelmode=${mode === 'foot' ? 'walking' : 'driving'}`).catch(() => {});
  }, [b, mode]);
  const w = Math.min(width, 560);
  const arrived = useArrived();
  return (
    <View style={[s.fill, { backgroundColor: t.ground }]}>
      <StatusBar style={t.night ? 'light' : 'dark'} animated />
      {both.length ? (arrived ? (
        <PaperMap ref={map} night={t.night} room={{ top: inset.top + 130, bottom: paper + 40 }} start={both} pins={pins} line={line} loose={!way} thread={t.thread} shade={`rgb(${t.shade})`} onMoved={() => free || setFree(true)} />
      ) : <Fibre />) : (
        <View style={[s.nobody, { paddingBottom: paper }]}>
          <Fibre />
          <Ink kind="h1" center>
            Two dots on one map
          </Ink>
          <Ink soft center>
            Show {them.name} where you are, and ask where {them.name} is. Then you see the way to each other here.
          </Ink>
        </View>
      )}
      <View style={[s.top, { top: inset.top + 10 }]}>
        <View style={[s.tag, { backgroundColor: t.cream.bg }, rest(t, 2)]}>
          <View style={s.under}>
            <Fibre card strength={0.8} />
          </View>
          <View>
            <Arrow to={-1} label="Back" color={t.cream.ink} onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
          </View>
          <Ink kind="h3" color={t.cream.ink}>
            {km !== undefined ? distanceText(km) : 'Where are we?'}
          </Ink>
        </View>
      </View>
      {free && both.length ? (
        <Animated.View entering={FadeIn.duration(220)} style={[s.again, { bottom: paper + 14 }]}>
          <Label small tone="cream" title={both.length > 1 ? 'Both of us' : 'Back to me'} onPress={() => { setFree(false); frame(900); }} style={s.both} />
        </Animated.View>
      ) : null}
      <View style={[s.sheet, { width: w, left: (width - w) / 2 }]} onLayout={(e) => setPaper(e.nativeEvent.layout.height)}>
        <Torn width={w} color={t.ground} lip={t.night ? '#5B4A46' : '#FFFDF8'} />
        <View style={[s.in, { backgroundColor: t.ground, paddingBottom: inset.bottom + 16 }]}>
          <Fibre />
          {km !== undefined && km > 0.05 ? (
            <Animated.View entering={FadeIn.duration(240)} style={s.tickets}>
              {(['foot', 'car'] as Mode[]).map((k) => <ModeTicket key={k} mode={k} on={mode === k} way={(mode === k && left) || ways[k] || guess(km, k)} sure={!!ways[k]} onPress={() => { if (mode !== k) { buzz('light'); setMode(k); } }} />)}
            </Animated.View>
          ) : null}
          {b ? (
            <Ink soft>
              {them.name} was here {ago(theirs?.spot?.at ?? 0)}.{looking && !way ? ' Looking for the way.' : !way && km !== undefined && km > FURTHEST_KM ? ' Too far to draw every street, but your maps app knows the way.' : ''}
            </Ink>
          ) : (
            <Ink soft>{them.here ? `${them.name} is not showing where they are right now.` : `${them.name} is not here yet.`}</Ink>
          )}
          <View style={s.acts}>
            {b ? <Stitched title="Take me there" onPress={openMaps} /> : them.here ? <Stitched title={`Ask ${them.name}`} onPress={() => { say({ t: 'text', text: 'where are you? show me on the map' }); slip({ keep: 'miss', title: 'Asked' }); }} /> : null}
            {sharing ? (
              <Stitched
                title="Stop showing me"
                color={t.soft}
                onPress={async () => {
                  if (demo) return slip({ keep: 'miss', title: 'Only pretending', body: 'Nobody can see where you are.' });
                  // One tap, no questions.
                  await stopSharing();
                  feel.paper();
                  slip({ keep: 'miss', title: `${them.name} no longer sees you`, body: 'You can show yourself again whenever you like.' });
                }}
              />
            ) : (
              <Stitched title={`Show ${them.name} where I am`} color={b ? t.soft : undefined} onPress={() => sheet.open(<HowLong them={them.name} />)} />
            )}
          </View>
          {sharing && !demo ? (
            <Ink kind="tiny" faint>
              {them.name} can see you {untilText(until())}.
            </Ink>
          ) : null}
          <Ink kind="tiny" faint style={s.credit}>
            {CREDIT}
          </Ink>
        </View>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  again: { position: 'absolute', left: 0, right: 0, pointerEvents: 'box-none' },
  both: { alignSelf: 'center' },
  fill: { flex: 1 },
  nobody: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 40, gap: 10 },
  top: { position: 'absolute', left: 16, right: 16, alignItems: 'flex-start' },
  tag: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 9, paddingLeft: 10, paddingRight: 18, borderRadius: 3, transform: [{ rotate: '-0.6deg' }] },

  under: { ...StyleSheet.absoluteFill, overflow: 'hidden', pointerEvents: 'none' },
  sheet: { position: 'absolute', bottom: 0 },
  in: { paddingHorizontal: 22, paddingTop: 8, gap: 12 },
  tickets: { flexDirection: 'row', gap: 14, paddingTop: 6 },
  ticket: { flex: 1 },
  ticketIn: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, paddingHorizontal: 14, borderRadius: 3, minHeight: 62 },
  dim: { opacity: 0.8 },
  acts: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 26, rowGap: 12 },
  credit: { opacity: 0.8 },
  how: { gap: 14, paddingBottom: 14 },
  middle: { alignSelf: 'center' },
});
