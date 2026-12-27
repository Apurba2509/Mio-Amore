/**
 * Firebase settings, read from .env at build time. These are public identifiers,
 * not secrets: what protects the data is firestore.rules plus the encryption.
 * With nothing set, the app runs on this phone only.
 */
const projectId = process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID;

export const CLOUD = projectId
  ? {
      projectId,
      apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY ?? 'demo',
      appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID,
      authDomain: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN ?? `${projectId}.firebaseapp.com`,
      messagingSenderId: process.env.EXPO_PUBLIC_FIREBASE_SENDER_ID,
    }
  : undefined;

/** Set to your computer's address to use the local emulators instead. */
export const EMULATOR = process.env.EXPO_PUBLIC_EMULATOR_HOST;
