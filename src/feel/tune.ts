/** Music for as long as a page wants it. It comes in and leaves softly, and never stops anybody's own music. */
import { type AudioPlayer, createAudioPlayer, setAudioModeAsync } from 'expo-audio';
import { useEffect } from 'react';

const STEP = 60;

export function useTune(source: number, on: boolean, loud = 0.4) {
  useEffect(() => {
    if (!on) return;
    let p: AudioPlayer | undefined;
    let t: ReturnType<typeof setInterval> | undefined;
    let v = 0;
    const fade = (to: number, ms: number, then?: () => void) => {
      clearInterval(t);
      const by = ((to - v) * STEP) / ms;
      t = setInterval(() => {
        v = by > 0 ? Math.min(to, v + by) : Math.max(to, v + by);
        try {
          if (p) p.volume = v;
        } catch {
          // It is gone already.
        }
        if (v !== to) return;
        clearInterval(t);
        then?.();
      }, STEP);
    };
    try {
      void setAudioModeAsync({ playsInSilentMode: false, interruptionMode: 'mixWithOthers' }).catch(() => {});
      p = createAudioPlayer(source);
      p.loop = true;
      p.volume = 0;
      p.play();
      fade(loud, 1400);
    } catch {
      // Music is a treat, never a reason to fail.
    }
    return () => {
      const old = p;
      fade(0, 500, () => {
        try {
          old?.pause();
          old?.remove();
        } catch {
          // Gone already.
        }
      });
    };
  }, [loud, on, source]);
}
