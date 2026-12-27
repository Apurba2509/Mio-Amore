// On the web Skia needs its engine (CanvasKit) before anything is drawn.
import '@expo/metro-runtime';
import { LoadSkiaWeb } from '@shopify/react-native-skia/lib/module/web';
import { App } from 'expo-router/build/qualified-entry';
import { renderRootComponent } from 'expo-router/build/renderRootComponent';

LoadSkiaWeb({ locateFile: (file: string) => `/${file}` }).then(() => renderRootComponent(App));
