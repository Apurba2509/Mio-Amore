/** One voice at a time: what is playing, how far, how fast. And recording a new one. */
import { type AudioPlayer, createAudioPlayer, RecordingPresets, requestRecordingPermissionsAsync, setAudioModeAsync, useAudioRecorder } from 'expo-audio';
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { cancelAnimation, Easing, makeMutable, withTiming } from 'react-native-reanimated';

import { blobs, bytesOf } from '@/data';
import { DEMO_SOUNDS } from '@/demo/seed';
import { smooth } from '@/lib/peaks';

export interface Voice {
  blob: string;
  ms: number;
  peaks: number[];
}

/* ------------------------------------------------------------ listening */

let player: AudioPlayer | undefined;
let playing: { id: string; on: boolean; rate: number } = { id: '', on: false, rate: 1 };
let after: ((id: string) => { id: string; voice: Voice } | undefined) | undefined;
const subs = new Set<() => void>();
const tell = (p: Partial<typeof playing>) => {
  playing = { ...playing, ...p };
  subs.forEach((f) => f());
};
const subscribe = (f: () => void) => {
  subs.add(f);
  return () => subs.delete(f);
};
export const usePlaying = () => useSyncExternalStore(subscribe, () => playing, () => playing);
/** 0..1, moving on the thread that draws. */
export const heard = makeMutable(0);

const run = (from: number, ms: number, rate: number) => {
  heard.set(from);
  heard.set(withTiming(1, { duration: Math.max(1, (ms * (1 - from)) / rate), easing: Easing.linear }));
};

export async function listen(id: string, voice: Voice) {
  if (playing.id === id && player) {
    if (playing.on) {
      player.pause();
      cancelAnimation(heard);
      return tell({ on: false });
    }
    if (heard.get() >= 1) await player.seekTo(0).catch(() => {});
    player.play();
    run(heard.get() >= 1 ? 0 : heard.get(), voice.ms, playing.rate);
    return tell({ on: true });
  }
  const source = DEMO_SOUNDS[voice.blob] ?? (await blobs.uri(voice.blob).then((uri) => (uri ? { uri } : undefined)));
  if (!source) return;
  // Somebody's voice is heard even when the phone is on silent: you asked for it.
  await setAudioModeAsync({ playsInSilentMode: true, interruptionMode: 'duckOthers' }).catch(() => {});
  if (!player) {
    player = createAudioPlayer(source);
    player.addListener('playbackStatusUpdate', (st) => {
      if (!st.didJustFinish) return;
      heard.set(1);
      const next = after?.(playing.id);
      tell({ on: false });
      if (next) void listen(next.id, next.voice);
      else void setAudioModeAsync({ playsInSilentMode: false, interruptionMode: 'mixWithOthers' }).catch(() => {});
    });
  } else player.replace(source);
  player.setPlaybackRate(playing.rate);
  player.play();
  run(0, voice.ms, playing.rate);
  tell({ id, on: true });
}

export function faster(ms: number) {
  const rate = playing.rate === 1 ? 1.5 : playing.rate === 1.5 ? 2 : 1;
  player?.setPlaybackRate(rate);
  if (playing.on) run(heard.get(), ms, rate);
  tell({ rate });
}
export function hush() {
  if (playing.on) player?.pause();
  cancelAnimation(heard);
  tell({ on: false });
}
/** Several in a row are heard in a row. */
export const thenPlay = (f: typeof after) => {
  after = f;
};

/* ------------------------------------------------------------ recording */

const LONGEST = 5 * 60_000;

export function useRecorder() {
  const rec = useAudioRecorder({ ...RecordingPresets.HIGH_QUALITY, numberOfChannels: 1, bitRate: 56_000, isMeteringEnabled: true });
  const [on, setOn] = useState(false);
  const [ms, setMs] = useState(0);
  const [level, setLevel] = useState<number[]>([]);
  const loud = useRef<number[]>([]);
  const t0 = useRef(0);
  const tick = useRef<ReturnType<typeof setInterval>>(undefined);
  /** The finger may already be gone again while the phone is still getting ready. */
  const wanted = useRef(false);

  const calm = useCallback(() => {
    clearInterval(tick.current);
    setOn(false);
    setMs(0);
    setLevel([]);
  }, []);

  /** False when the microphone may not be used. */
  const start = useCallback(async () => {
    wanted.current = true;
    hush();
    if (!(await requestRecordingPermissionsAsync()).granted) return false;
    await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true, interruptionMode: 'doNotMix' });
    await rec.prepareToRecordAsync();
    if (!wanted.current) return true;
    rec.record();
    loud.current = [];
    t0.current = Date.now();
    setOn(true);
    tick.current = setInterval(() => {
      const db = rec.getStatus().metering ?? -60;
      loud.current.push(Math.round(Math.max(2, Math.min(100, ((db + 52) / 46) * 100))));
      setLevel(loud.current.slice(-44));
      setMs(Date.now() - t0.current);
    }, 90);
    return true;
  }, [rec]);

  const end = useCallback(async () => {
    wanted.current = false;
    if (!on) return undefined;
    const length = Date.now() - t0.current;
    calm();
    await rec.stop().catch(() => {});
    void setAudioModeAsync({ allowsRecording: false, playsInSilentMode: false, interruptionMode: 'mixWithOthers' }).catch(() => {});
    return length;
  }, [calm, on, rec]);

  const finish = useCallback(async (): Promise<Voice | undefined> => {
    const length = await end();
    if (!length || length < 700 || !rec.uri) return undefined;
    const bytes = await bytesOf(rec.uri);
    const ext = rec.uri.startsWith('blob:') || rec.uri.endsWith('.webm') ? 'webm' : 'm4a';
    return { blob: await blobs.put(bytes, ext), ms: length, peaks: smooth(loud.current, 34) };
  }, [end, rec]);
  const drop = useCallback(async () => void (await end()), [end]);

  useEffect(() => () => clearInterval(tick.current), []);
  return { on, ms, level, start, finish, drop, full: ms >= LONGEST };
}
