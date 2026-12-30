/** Your room: a passport, and under it everything you can set, like the contents of a book. */
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { type ReactNode, useEffect, useState } from 'react';
import { AppState, Platform, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';

import { VERSION } from '@/config/version';
import { session, useHome, useMe, useSession, useThem } from '@/data';
import { usePrefs } from '@/data/prefs';
import { openNew } from '@/features/news/Page';
import { mayRemind } from '@/features/out/ring';
import { askAboutKeys } from '@/features/you/keys';
import { Passport } from '@/features/you/Passport';
import { breakUp, hourText, openAgain, openBorn, openLock, openLook, openNames, openPhone, openPlace, openPrivate, openQuiet, openRing, openSince, openSmall } from '@/features/you/sheets';
import { openWall } from '@/features/you/Wall';
import { buzz } from '@/feel';
import { dayOf } from '@/lib/dates';
import { Arrow } from '@/paper/Calendar';
import { useIsOpen } from '@/paper/Over';
import { Fibre, Ink, Stitched, usePaper } from '@/paper/kit';
import { UnderClock } from '@/paper/UnderClock';

/** A line in the contents: what it is, a row of dots, and how it stands. */
function Entry({ title, now, onPress }: { title: string; now: string; onPress: () => void }) {
  const t = usePaper();
  const [w, setW] = useState(0);
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${title}: ${now}`} onPress={onPress} onPressIn={() => buzz('tick')} style={({ pressed }) => [s.entry, pressed && s.dim]}>
      <Ink kind="h3">{title}</Ink>
      <View style={s.dots} onLayout={(e) => setW(e.nativeEvent.layout.width)}>
        <Svg width={w} height={5}>
          <Path d={`M3 2.5H${Math.max(3, w - 2)}`} stroke={t.faint} strokeOpacity={0.75} strokeWidth={2.2} strokeDasharray="0.1 7" strokeLinecap="round" />
        </Svg>
      </View>
      <Ink kind="small" soft numberOfLines={1} style={s.now}>
        {now}
      </Ink>
    </Pressable>
  );
}

const Part = ({ title, children }: { title: string; children: ReactNode }) => (
  <View style={s.part}>
    <Ink kind="label" faint>
      {title}
    </Ink>
    {children}
  </View>
);

export default function You() {
  const t = usePaper();
  const inset = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const me = useMe();
  const them = useThem();
  const p = usePrefs();
  const { couple, email, local, needsLogin, handoffLater, demo } = useSession();
  const since = useHome()?.since ?? (couple ? dayOf(couple.at) : undefined);
  const w = Math.min(width - 40, 460);
  const rings = [p.notifyChat, p.notifyTouches, p.notifyTogether, p.notifyDates, p.notifyPiazza, p.questionHour >= 0];
  const n = rings.filter(Boolean).length;
  // All switches can be on, and the phone still says no. Then this line must not say "everything".
  const [may, setMay] = useState(true);
  const open = useIsOpen();
  useEffect(() => {
    if (Platform.OS === 'web') return;
    const look = () => void mayRemind().then(setMay).catch(() => {});
    look();
    const sub = AppState.addEventListener('change', (x) => x === 'active' && look());
    return () => sub.remove();
  }, [open]);
  const [ending, setEnding] = useState(false);
  const feels = [p.sounds && 'sounds', p.haptics && 'touch'].filter(Boolean).join(' and ');
  return (
    <View style={[s.fill, { backgroundColor: t.ground }]}>
      <StatusBar style={t.night ? 'light' : 'dark'} animated />
      <Fibre />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingTop: inset.top + 10, paddingBottom: inset.bottom + 44 }}>
        <View style={s.top}>
          <Arrow to={-1} label="Back" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
        </View>
        <Animated.View entering={FadeInDown.springify().mass(0.9).damping(16).stiffness(180)} style={s.middle}>
          <Passport me={me} them={them} since={them.here ? since : undefined} width={w} onName={openNames} onBirthday={openBorn} onSince={openSince} onLook={openLook} />
        </Animated.View>
        <View style={s.stack}>
          {needsLogin ? (
            <View style={s.again}>
              <Ink kind="h3">Your login has run out</Ink>
              <Ink soft>Everything is here, but nothing travels until you go in again.</Ink>
              <Stitched title="Go in again" onPress={openAgain} />
            </View>
          ) : null}
          {handoffLater ? (
            <View style={s.again}>
              <Ink kind="h3">{them.name} has a new phone</Ink>
              <Ink soft>It cannot open your old letters and photos until you say that it is really them.</Ink>
              <Stitched title="It is them" onPress={() => void askAboutKeys(them.name)} />
            </View>
          ) : null}
          <Part title="On this phone">
            {Platform.OS === 'android' && !demo ? <Entry title="On your home screen" now="six widgets" onPress={openWall} /> : null}
            <Entry title="Notifications" now={!may ? 'not allowed yet' : n === rings.length ? 'all of them' : n ? `${n} of ${rings.length}` : 'none'} onPress={openRing} />
            <Entry title="Quiet at night" now={p.quiet ? `${hourText(p.quietFrom)} to ${hourText(p.quietTo)}` : 'never'} onPress={openQuiet} />
            <Entry title="Light, sound, touch" now={feels || 'silent'} onPress={openPhone} />
            {Platform.OS === 'web' ? null : <Entry title="The lock" now={p.lock ? 'locked' : 'open'} onPress={openLock} />}
          </Part>
          <Part title="Yours">
            {demo ? null : <Entry title="Your place" now={local ? 'only on this phone' : email ?? ''} onPress={openPlace} />}
            <Entry title="Who can see what" now="only you two" onPress={openPrivate} />
            <Entry title="What is new" now={`version ${VERSION}`} onPress={openNew} />
            <Entry title="Small print" now="who made what" onPress={openSmall} />
          </Part>
          {couple && !demo ? (
            <Part title="You two">
              <Entry title="Break up" now={ending ? 'one moment' : `with ${them.name}`} onPress={() => (ending ? undefined : void breakUp(them.name, setEnding))} />
            </Part>
          ) : null}
          {demo ? <Stitched title="Begin for real" onPress={() => void session.endDemo().then(() => router.dismissTo('/'))} style={s.middleSelf} /> : null}
        </View>
      </ScrollView>
      <UnderClock />
    </View>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  dim: { opacity: 0.55 },
  top: { paddingHorizontal: 18, paddingBottom: 14 },
  middle: { alignItems: 'center' },
  middleSelf: { alignSelf: 'center' },
  stack: { gap: 30, paddingHorizontal: 24, paddingTop: 34, width: '100%', maxWidth: 520, alignSelf: 'center' },
  part: { gap: 4 },
  entry: { flexDirection: 'row', alignItems: 'baseline', gap: 6, minHeight: 44, paddingTop: 10 },
  dots: { flex: 1, minWidth: 18 },
  // On a small phone with large letters it gives way, and never runs out of the page.
  now: { maxWidth: '52%', flexShrink: 1 },
  again: { gap: 6 },
});
