import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { type ReactNode, useEffect } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { KeyboardProvider } from 'react-native-keyboard-controller';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { Life } from '@/features/Life';
import { JoinedLayer } from '@/features/start/Joined';
import { LockLayer } from '@/features/you/Lock';
import { BurstLayer } from '@/paper/Burst';
import { LiftLayer } from '@/paper/Lift';
import { Over, useIsOpen } from '@/paper/Over';
import { usePaper } from '@/paper/theme';
import { useIsCovered } from '@/scene/clock';
import { FONTS } from '@/theme';

void SplashScreen.preventAutoHideAsync();

/** Opened on any other page, Home still lies underneath. */
export const unstable_settings = { anchor: '(rooms)' };

/**
 * Android takes the page underneath apart as soon as another one covers it, and builds it
 * again on the way back. The sea then turned black for a moment, and going back was a cut
 * instead of a slide. Like this the page underneath stays as it is, and only rests.
 */
const STAYS = Platform.OS === 'android' ? 'containedTransparentModal' : 'card';

/** While something lies on top, a screen reader does not wander about in what is underneath. */
function Under({ children }: { children: ReactNode }) {
  const open = useIsOpen();
  const covered = useIsCovered();
  return (
    <View style={s.fill} importantForAccessibility={open || covered ? 'no-hide-descendants' : 'auto'}>
      {children}
    </View>
  );
}

export default function Root() {
  const [ready] = useFonts(FONTS);
  const t = usePaper();
  useEffect(() => {
    // The first screen takes the opening picture down itself, once it has the
    // same picture underneath. This is only for when that never happens.
    const t = setTimeout(() => void SplashScreen.hideAsync(), 4000);
    return () => clearTimeout(t);
  }, []);
  if (!ready) return null;
  return (
    <GestureHandlerRootView style={s.fill}>
      <SafeAreaProvider>
        <KeyboardProvider>
          <View style={[s.fill, { backgroundColor: t.ground }]}>
            <Under>
              <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: t.ground }, animation: 'ios_from_right', presentation: STAYS }} />
            </Under>
            <Life />
            <LiftLayer />
            <JoinedLayer />
            <Over />
            <BurstLayer />
            <LockLayer />
          </View>
        </KeyboardProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const s = StyleSheet.create({ fill: { flex: 1 } });
