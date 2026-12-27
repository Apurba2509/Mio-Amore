/** The book, closed. In front of everything while the app is locked, also in the list of open apps. */
import * as LocalAuthentication from 'expo-local-authentication';
import * as ScreenCapture from 'expo-screen-capture';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, BackHandler, Platform, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { FadeOut } from 'react-native-reanimated';

import { BRAND } from '@/config/brand';
import { LAB } from '@/config/lab';
import { useMe, useSession, useThem } from '@/data';
import { prefs, usePrefs } from '@/data/prefs';
import { feel } from '@/feel';
import { Ink, Label } from '@/paper/kit';
import { Marble } from '@/paper/Marble';
import { slip } from '@/paper/Over';
import { Plate } from '@/paper/Plate';
import { inksOf } from '@/paper/recipe';
import { useCover } from '@/scene/clock';

/** Looking up an address or answering a call should not lock you out. */
const GRACE = 25_000;

export function LockLayer() {
  const { lock } = usePrefs();
  const { status, demo, couple } = useSession();
  const me = useMe();
  const them = useThem();
  const { width, height } = useWindowDimensions();
  const on = lock && status === 'in' && !demo && Platform.OS !== 'web';
  // Turned on while you are reading: you are in the book already, so it stays open for now.
  const [shut, setShut] = useState(lock);
  const left = useRef(0);
  const asking = useRef(false);

  const open = useCallback(async () => {
    if (asking.current) return;
    asking.current = true;
    // The phone has no code any more. Only somebody who knew it could take it away, so this is you.
    // Without it there is nothing to open this with, and you would stand outside for ever.
    if ((await LocalAuthentication.getEnrolledLevelAsync().catch(() => undefined)) === LocalAuthentication.SecurityLevel.NONE) {
      asking.current = false;
      prefs.set({ lock: false });
      setShut(false);
      return slip({ keep: 'letter', title: 'The lock is off', body: 'Your phone has no code any more, and this lock uses that one.', ms: 7000 });
    }
    const r = await LocalAuthentication.authenticateAsync({ promptMessage: `Open ${BRAND.name}`, cancelLabel: 'Not now' }).catch(() => undefined);
    // The question itself puts the app aside for a moment. That does not count as leaving.
    left.current = 0;
    asking.current = false;
    if (r?.success) {
      feel.paper();
      setShut(false);
    }
  }, []);

  useEffect(() => {
    // In a test build the lock can be filmed, to see whether it is well made.
    if (!on || LAB) return;
    void ScreenCapture.preventScreenCaptureAsync('lock').catch(() => {});
    if (Platform.OS === 'ios') void ScreenCapture.enableAppSwitcherProtectionAsync(1).catch(() => {});
    return () => {
      void ScreenCapture.allowScreenCaptureAsync('lock').catch(() => {});
      if (Platform.OS === 'ios') void ScreenCapture.disableAppSwitcherProtectionAsync().catch(() => {});
    };
  }, [on]);

  useEffect(() => {
    if (!on) return;
    if (shut) void open();
    const sub = AppState.addEventListener('change', (state) => {
      if (asking.current) return;
      if (state === 'background') left.current = Date.now();
      else if (state === 'active' && left.current) {
        const away = Date.now() - left.current;
        left.current = 0;
        if (away > GRACE) setShut(true);
      }
    });
    return () => sub.remove();
  }, [on, open, shut]);

  const closed = on && shut;
  useCover(closed);
  useEffect(() => {
    if (!closed) return;
    const back = BackHandler.addEventListener('hardwareBackPress', () => {
      BackHandler.exitApp();
      return true;
    });
    return () => back.remove();
  }, [closed]);

  if (!closed) return null;
  const [mine, theirs] = inksOf(me, them);
  const w = Math.min(width * 0.72, 300);
  return (
    <Animated.View exiting={FadeOut.duration(260)} style={s.all} accessibilityViewIsModal>
      <Marble fades width={width} height={height} seed={couple?.id ?? 'solo'} mine={mine} theirs={theirs} />
      <View style={s.middle}>
        <Plate width={w} height={w * 0.72}>
          <Ink kind="logo" center color="#3A2422" style={s.name}>
            {BRAND.name}
          </Ink>
          <Ink kind="small" center color="#3A2422" style={s.soft}>
            for {me.name}
          </Ink>
        </Plate>
        <Label title="Open it" onPress={() => void open()} style={s.button} />
      </View>
    </Animated.View>
  );
}

const s = StyleSheet.create({
  all: { ...StyleSheet.absoluteFill, zIndex: 100, backgroundColor: '#211718' },
  middle: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center', gap: 34 },
  name: { fontSize: 36, lineHeight: 48 },
  soft: { opacity: 0.7 },
  button: { alignSelf: 'center' },
});
