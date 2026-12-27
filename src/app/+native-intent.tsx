/**
 * Whoever taps a widget or a notification wants to land there, not on Home. On Android the router
 * asks the phone which link opened the app and gives up after 0.15 seconds, which a busy phone
 * often needs. The link is known all the same, so we look it up ourselves. Each one leads
 * somewhere once: an old one must not come back when the app is next opened by its icon.
 */
import { clearInitialURL, getLinkingURL } from 'expo-linking';
import { Platform } from 'react-native';

export function redirectSystemPath({ path, initial }: { path: string; initial: boolean }): string {
  if (Platform.OS !== 'android') return path;
  const link = initial ? getLinkingURL() : undefined;
  clearInitialURL();
  return link ?? path;
}
