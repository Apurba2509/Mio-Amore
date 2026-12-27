import './bigstrings';

import Storage from 'expo-sqlite/kv-store';
import { initializeApp } from 'firebase/app';
import * as fbAuth from 'firebase/auth';
import { connectFirestoreEmulator, initializeFirestore, memoryLocalCache } from 'firebase/firestore';

import { CLOUD, EMULATOR } from '@/config/cloud';

import type { Cloud } from './session';

// Exported by the React Native build of firebase/auth, but missing from its types.
const { getReactNativePersistence } = fbAuth as unknown as { getReactNativePersistence: (s: unknown) => fbAuth.Persistence };

export function openCloud(): Cloud | undefined {
  if (!CLOUD) return undefined;
  const app = initializeApp(CLOUD);
  const auth = fbAuth.initializeAuth(app, { persistence: getReactNativePersistence(Storage) });
  // Our own database already keeps everything, so Firestore only needs memory.
  const fs = initializeFirestore(app, { localCache: memoryLocalCache(), experimentalAutoDetectLongPolling: true });
  if (EMULATOR) {
    fbAuth.connectAuthEmulator(auth, `http://${EMULATOR}:9099`, { disableWarnings: true });
    connectFirestoreEmulator(fs, EMULATOR, 8080);
  }
  return { app, auth, fs };
}
