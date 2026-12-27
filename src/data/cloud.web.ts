import { initializeApp } from 'firebase/app';
import { browserLocalPersistence, connectAuthEmulator, initializeAuth } from 'firebase/auth';
import { connectFirestoreEmulator, initializeFirestore, memoryLocalCache } from 'firebase/firestore';

import { CLOUD, EMULATOR } from '@/config/cloud';

import type { Cloud } from './session';

export function openCloud(): Cloud | undefined {
  if (!CLOUD) return undefined;
  const app = initializeApp(CLOUD);
  const auth = initializeAuth(app, { persistence: browserLocalPersistence });
  const fs = initializeFirestore(app, { localCache: memoryLocalCache() });
  if (EMULATOR) {
    connectAuthEmulator(auth, `http://${EMULATOR}:9099`, { disableWarnings: true });
    connectFirestoreEmulator(fs, EMULATOR, 8080);
  }
  return { app, auth, fs };
}
