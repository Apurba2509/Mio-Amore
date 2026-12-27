/**
 * A link that nobody has taken. Whoever taps a widget while the app is just starting can hit the
 * blink in which the router has already asked for the first link but does not listen for the next
 * one yet. `+native-intent` wipes away every link the router has seen, so whatever is still there
 * has been missed.
 */
import { clearInitialURL, getLinkingURL } from 'expo-linking';
import { type Href, router } from 'expo-router';
import { useEffect } from 'react';
import { AppState, Platform } from 'react-native';

function takeMissed() {
  const link = getLinkingURL();
  if (!link) return;
  clearInitialURL();
  router.navigate(link.replace(/^[a-z][a-z0-9+.-]*:\/\/\/?/i, '/') as Href);
}

export function useMissedLinks() {
  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const later = [700, 2500].map((ms) => setTimeout(takeMissed, ms));
    const sub = AppState.addEventListener('change', (s) => s === 'active' && later.push(setTimeout(takeMissed, 700)));
    return () => {
      later.forEach(clearTimeout);
      sub.remove();
    };
  }, []);
}
