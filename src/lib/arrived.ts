/** Sliding first, building afterwards. */
import { router, useNavigation } from 'expo-router';
import { useEffect, useState } from 'react';
import { Platform } from 'react-native';

/**
 * True once this page has finished sliding in. Whatever takes long to build (a list, a map,
 * a board) waits for it, so the slide itself never stutters.
 */
export function useArrived() {
  const nav = useNavigation();
  // Nothing slides in a browser, nor when the app opened right on this page.
  const [here, setHere] = useState(() => Platform.OS === 'web' || !router.canGoBack());
  useEffect(() => {
    if (here) return;
    const come = () => setHere(true);
    const off = nav.addListener('transitionEnd' as never, come as never);
    // Whatever happens, nobody waits longer than this.
    const f = setTimeout(come, 600);
    return () => {
      off();
      clearTimeout(f);
    };
  }, [here, nav]);
  return here;
}
