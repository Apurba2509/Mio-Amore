import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { KeyboardProvider } from 'react-native-keyboard-controller';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { Life } from '@/features/Life';
import { JoinedLayer } from '@/features/start/Joined';
import { LockLayer } from '@/features/you/Lock';
import { BurstLayer } from '@/paper/Burst';
import { LiftLayer } from '@/paper/Lift';
import { Over } from '@/paper/Over';
import { usePaper } from '@/paper/theme';
import { FONTS } from '@/theme';

void SplashScreen.preventAutoHideAsync();

/** Opened on any other page, Home still lies underneath. */
export const unstable_settings = { anchor: '(rooms)' };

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
            <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: t.ground }, animation: 'ios_from_right' }} />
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
