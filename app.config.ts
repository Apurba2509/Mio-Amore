import type { ExpoConfig } from 'expo/config';
import { type ConfigPlugin, withAndroidManifest } from 'expo/config-plugins';

import brand from './brand.json';

/** Android refuses plain http. Only a test build that talks to the local server may do it; the real app never can. */
const withLocalServer: ConfigPlugin = (c) =>
  withAndroidManifest(c, (m) => {
    const app = m.modResults.manifest.application?.[0].$ as Record<string, string> | undefined;
    if (app && process.env.EXPO_PUBLIC_EMULATOR_HOST) app['android:usesCleartextTraffic'] = 'true';
    else if (app) delete app['android:usesCleartextTraffic'];
    return m;
  });

const widget = (name: string, displayName: string, description: string, wide = false) => ({
  name, displayName, description,
  ios: { supportedFamilies: wide ? ['systemMedium' as const] : ['systemSmall' as const], contentMarginsDisabled: true, initialLayout: './src/features/out/Widgets.ios.tsx' },
  android: { targetCellWidth: wide ? 4 : 2, targetCellHeight: 2, minWidth: wide ? 250 : 110, minHeight: 110, resizeMode: 'both' as const, initialLayout: './src/features/out/Widgets.android.tsx' },
});

/**
 * Everything native lives here. There are no android/ or ios/ folders in the
 * repo on purpose: `npx expo prebuild` generates them from this file.
 */
const config: ExpoConfig = {
  name: brand.name,
  slug: brand.slug,
  scheme: brand.scheme,
  version: '1.0.0',
  orientation: 'portrait',
  icon: './assets/icon.png',
  userInterfaceStyle: 'automatic',
  ios: {
    bundleIdentifier: brand.id,
    supportsTablet: true,
    infoPlist: {
      UIBackgroundModes: ['location', 'remote-notification', 'processing'],
      ITSAppUsesNonExemptEncryption: false,
    },
  },
  android: {
    package: brand.id,
    adaptiveIcon: {
      backgroundImage: './assets/android-icon-background.png',
      foregroundImage: './assets/android-icon-foreground.png',
      monochromeImage: './assets/android-icon-monochrome.png',
      backgroundColor: '#1C5A68',
    },
    softwareKeyboardLayoutMode: 'resize',
    // Location is only ever shared from a visible foreground service, so the
    // "always allow" permission is never requested.
    blockedPermissions: ['android.permission.ACCESS_BACKGROUND_LOCATION'],
    ...(process.env.GOOGLE_SERVICES_JSON ? { googleServicesFile: process.env.GOOGLE_SERVICES_JSON } : {}),
  },
  // From `npx eas-cli init`. Without it the app works, only without instant notifications.
  ...(process.env.EAS_PROJECT_ID ? { extra: { eas: { projectId: process.env.EAS_PROJECT_ID } } } : {}),
  web: {
    output: 'single',
    bundler: 'metro',
    favicon: './assets/favicon.png',
    name: brand.name,
    themeColor: '#1C5A68',
    backgroundColor: brand.splash.light,
  },
  plugins: [
    'expo-router',
    ['expo-splash-screen', { image: './assets/splash-icon.png', imageWidth: 200, backgroundColor: brand.splash.light, dark: { image: './assets/splash-icon-dark.png', backgroundColor: brand.splash.dark } }],
    [
      'expo-notifications',
      {
        icon: './assets/notification-icon.png',
        color: brand.colour,
        defaultChannel: 'little-things',
        sounds: ['./assets/sfx/note_soft.wav', './assets/sfx/note_kiss.wav', './assets/sfx/note_home.wav'],
        enableBackgroundRemoteNotifications: true,
      },
    ],
    [
      'expo-location',
      {
        locationWhenInUsePermission: 'Only while you choose to share, so your partner can see how far apart you are.',
        locationAlwaysAndWhenInUsePermission: 'So the sharing you switched on goes on while the phone is in your pocket. It stops by itself when the time is up.',
        isAndroidForegroundServiceEnabled: true,
        isIosBackgroundLocationEnabled: true,
      },
    ],
    ['expo-camera', { cameraPermission: 'For taking a photo together and for scanning your partner’s code.', recordAudioAndroid: false }],
    ['expo-image-picker', { photosPermission: 'So you can add photos and videos to your memories.' }],
    ['expo-media-library', { photosPermission: false, savePhotosPermission: 'So you can save a memory back to your phone.' }],
    ['expo-audio', { microphonePermission: 'For recording voice notes to your partner.' }],
    ['expo-local-authentication', { faceIDPermission: 'To keep your space private with a lock.' }],
    ['expo-video', { supportsBackgroundPlayback: false, supportsPictureInPicture: false }],
    'expo-background-task',
    [
      'expo-widgets',
      {
        enableAndroid: true,
        // Only frames: what they show is painted by the app (src/features/out).
        widgets: [
          widget('Days', 'Days together', 'The bay, the two of you, and how long already.'),
          widget('Ticket', 'Countdown', 'A ticket to the next date.', true),
          widget('Stamp', 'How they are', 'A stamp with their mood, and their own words.'),
          widget('Print', 'A photo', 'The newest print from your album.'),
        ],
      },
    ],
    'expo-secure-store',
    'expo-sqlite',
    'expo-font',
    'expo-image',
    'expo-sharing',
    '@maplibre/maplibre-react-native',
    'react-native-compressor',
  ],
};

export default withLocalServer(config);
